import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { json, preflight } from '../_shared/cors.ts';

interface ChariowLicenseResponse {
  valid?: boolean;
  status?: string;
  expires_at?: string;
  expiry?: string;
  product_id?: string;
  plan_id?: string;
  message?: string;
}

function addPeriod(from: Date, period: string): Date {
  const next = new Date(from);
  if (period === 'yearly') next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

/** Confirme une licence auprès de Chariow puis active l'abonnement en une transaction DB. */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const apiKey = Deno.env.get('CHARIOW_API_KEY');
  const apiBase = Deno.env.get('CHARIOW_API_BASE_URL') ?? 'https://api.chariow.dev/v1';

  if (!supabaseUrl || !serviceKey || !anonKey) {
    return json({ error: 'SERVER_MISCONFIGURED', message: 'Configuration serveur incomplète.' }, 500);
  }
  if (!apiKey) {
    return json({ error: 'CHARIOW_NOT_CONFIGURED', message: "La validation Chariow n'est pas configurée côté serveur." }, 503);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'UNAUTHORIZED', message: 'Authentification requise.' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return json({ error: 'UNAUTHORIZED', message: 'Session invalide.' }, 401);
  }
  const user = userData.user;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return json({ error: 'INVALID_BODY', message: 'Corps de requête invalide.' }, 400);
  }
  if (!rawBody || typeof rawBody !== 'object') {
    return json({ error: 'INVALID_BODY', message: 'Corps de requête invalide.' }, 400);
  }
  const payload = rawBody as { businessId?: unknown; licenseKey?: unknown };
  const businessId = typeof payload.businessId === 'string' ? payload.businessId.trim() : '';
  const licenseKey = typeof payload.licenseKey === 'string' ? payload.licenseKey.trim() : '';
  if (!businessId || !licenseKey || licenseKey.length > 250) {
    return json({ error: 'MISSING_PARAMS', message: 'Établissement et clé de licence valide requis.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('id, owner_id, account_type')
    .eq('id', businessId)
    .maybeSingle();
  if (businessError) {
    console.error('Chariow business lookup failed', businessError.code ?? 'unknown');
    return json({ error: 'BUSINESS_LOOKUP_FAILED', message: 'La vérification de l’établissement a échoué.' }, 500);
  }
  if (!business) return json({ error: 'BUSINESS_NOT_FOUND', message: 'Établissement introuvable.' }, 404);
  if (business.owner_id !== user.id) {
    return json({ error: 'FORBIDDEN', message: "Vous n'êtes pas propriétaire de cet établissement." }, 403);
  }

  const { data: licenseRow, error: licenseLookupError } = await admin
    .from('user_licenses')
    .select('id, plan_id, status')
    .eq('license_key', licenseKey)
    .eq('business_id', business.id)
    .maybeSingle();
  if (licenseLookupError) {
    console.error('Chariow license lookup failed', licenseLookupError.code ?? 'unknown');
    return json({ error: 'LICENSE_LOOKUP_FAILED', message: 'La vérification de la licence a échoué.' }, 500);
  }

  let chariow: ChariowLicenseResponse;
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/licenses/validate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ license_key: licenseKey }),
    });
    if (!response.ok) {
      console.error('Chariow rejected a license', response.status);
      return json({ error: 'CHARIOW_REJECTED', message: "Chariow n'a pas pu valider cette licence. Vérifiez la clé et réessayez." }, 402);
    }
    chariow = (await response.json()) as ChariowLicenseResponse;
  } catch {
    console.error('Chariow validation request failed');
    return json({ error: 'CHARIOW_UNREACHABLE', message: 'Service Chariow indisponible. Réessayez dans quelques instants.' }, 502);
  }

  const isValid = chariow.valid === true || chariow.status?.toLowerCase() === 'active';
  if (!isValid) {
    if (licenseRow) {
      const { error: invalidationError } = await admin
        .from('user_licenses')
        .update({ status: 'invalid' })
        .eq('id', licenseRow.id);
      if (invalidationError) {
        console.error('Chariow license invalidation failed', invalidationError.code ?? 'unknown');
        return json({ error: 'LICENSE_UPDATE_FAILED', message: 'La mise à jour de la licence a échoué.' }, 500);
      }
    }
    return json({ error: 'LICENSE_INVALID', message: chariow.message ?? 'Licence invalide ou expirée.' }, 402);
  }

  const planId = licenseRow?.plan_id ?? null;
  if (!planId) {
    return json({ error: 'PLAN_NOT_FOUND', message: 'Aucune formule valide n’est associée à cette licence.' }, 409);
  }
  const { data: plan, error: planError } = await admin
    .from('subscription_plans')
    .select('id, name, billing_period, price, currency, is_active, account_type')
    .eq('id', planId)
    .maybeSingle();
  if (planError) {
    console.error('Chariow plan lookup failed', planError.code ?? 'unknown');
    return json({ error: 'PLAN_LOOKUP_FAILED', message: 'La vérification de la formule a échoué.' }, 500);
  }
  if (!plan || !plan.is_active || plan.account_type !== business.account_type) {
    return json({ error: 'PLAN_NOT_AVAILABLE', message: 'La formule liée à cette licence n’est pas disponible.' }, 409);
  }

  const now = new Date();
  const expiryValue = chariow.expires_at ?? chariow.expiry;
  const expiresAt = expiryValue ? new Date(expiryValue) : addPeriod(now, plan.billing_period);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now) {
    return json({ error: 'INVALID_EXPIRY', message: 'La date de validité Chariow est absente, invalide ou déjà échue.' }, 402);
  }

  const { data: subscriptionId, error: activationError } = await admin.rpc('activate_chariow_license', {
    p_business_id: business.id,
    p_owner_id: user.id,
    p_plan_id: plan.id,
    p_license_key: licenseKey,
    p_expires_at: expiresAt.toISOString(),
    p_amount: plan.price,
    p_currency: plan.currency,
    p_now: now.toISOString(),
  });
  if (activationError || !subscriptionId) {
    console.error('Atomic Chariow activation failed', activationError?.code ?? 'unknown');
    return json({ error: 'ACTIVATION_FAILED', message: 'La confirmation a été reçue mais l’activation doit être réessayée.' }, 500);
  }

  return json({
    status: 'active',
    planName: plan.name,
    expiresAt: expiresAt.toISOString(),
    subscriptionId,
  });
});
