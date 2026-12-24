import {
  Building2,
  CalendarClock,
  CreditCard,
  History,
  Home,
  KeyRound,
  Palette,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { formatDateTime } from '@/lib/format';
import {
  fetchAdminLogs,
  fetchPlatformSettings,
  fetchTrialOverview,
  logAdminAction,
  refreshSubscriptionStatuses,
  updatePlatformSetting,
} from '@/services/api';
import type { Json } from '@/types/database.types';
import type { AdminLog, TrialOverview } from '@/types/types';

const ACTION_LABEL: Record<string, string> = {
  'listing.approved': 'Annonce validée',
  'listing.rejected': 'Annonce rejetée',
  'listing.suspended': 'Annonce suspendue',
  'listing.deleted': 'Annonce supprimée',
  'listing.sponsorship_changed': 'Sponsorisation modifiée',
  'user.updated': 'Profil modifié',
  'user.suspended': 'Compte suspendu',
  'user.reactivated': 'Compte réactivé',
  'plan.created': 'Formule créée',
  'plan.updated': 'Formule modifiée',
  'subscription.free_period_granted': 'Période gratuite accordée',
  'subscription.suspended': 'Abonnement suspendu',
  'city.created': 'Ville ajoutée',
  'city.deleted': 'Ville supprimée',
  'district.created': 'Quartier ajouté',
  'district.deleted': 'Quartier supprimé',
  'settings.identity_updated': 'Identité mise à jour',
  'settings.home_updated': "Page d'accueil mise à jour",
  'settings.payment_updated': 'Paramètres de paiement mis à jour',
  'settings.legal_updated': 'Documents légaux mis à jour',
};

function asString(value: Json | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

interface IdentityForm {
  site_name: string;
  tagline: string;
  logo_url: string;
  primary_color: string;
  support_email: string;
  support_phone: string;
}

interface HomeForm {
  hero_title: string;
  hero_subtitle: string;
  banner_url: string;
}

interface PaymentForm {
  maps_api_key: string;
  chariow_checkout_url: string;
  trial_days: string;
  trial_enabled: boolean;
}

interface LegalForm {
  terms: string;
  privacy: string;
}

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingTab, setSavingTab] = useState<string | null>(null);

  const [identity, setIdentity] = useState<IdentityForm>({
    site_name: '',
    tagline: '',
    logo_url: '',
    primary_color: '#0f766e',
    support_email: '',
    support_phone: '',
  });
  const [home, setHome] = useState<HomeForm>({ hero_title: '', hero_subtitle: '', banner_url: '' });
  const [payment, setPayment] = useState<PaymentForm>({
    maps_api_key: '',
    chariow_checkout_url: '',
    trial_days: '14',
    trial_enabled: true,
  });
  const [trialOverview, setTrialOverview] = useState<TrialOverview | null>(null);
  const [refreshingTrials, setRefreshingTrials] = useState(false);
  const [legal, setLegal] = useState<LegalForm>({ terms: '', privacy: '' });
  const [hasMapsKey, setHasMapsKey] = useState(false);

  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [adminNames, setAdminNames] = useState<Map<string, string>>(new Map());
  const [logsLoading, setLogsLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = await fetchPlatformSettings();
      setIdentity({
        site_name: asString(settings.site_name),
        tagline: asString(settings.tagline),
        logo_url: asString(settings.logo_url),
        primary_color: asString(settings.primary_color) || '#0f766e',
        support_email: asString(settings.support_email),
        support_phone: asString(settings.support_phone),
      });
      setHome({
        hero_title: asString(settings.hero_title),
        hero_subtitle: asString(settings.hero_subtitle),
        banner_url: asString(settings.banner_url),
      });
      setPayment({
        maps_api_key: '',
        chariow_checkout_url: asString(settings.chariow_checkout_url),
        trial_days: asString(settings.trial_days) || '14',
        trial_enabled:
          settings.trial_enabled === undefined
            ? true
            : settings.trial_enabled === true || settings.trial_enabled === 'true',
      });
      setLegal({
        terms: asString(settings.terms),
        privacy: asString(settings.privacy),
      });
      setHasMapsKey(Boolean(asString(settings.maps_api_key)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const rows = await fetchAdminLogs();
      const list = Array.isArray(rows) ? rows.slice(0, 30) : [];
      setLogs(list);

      const adminIds = Array.from(
        new Set(list.map((row) => row.admin_id).filter((value): value is string => Boolean(value))),
      );
      if (adminIds.length) {
        const { data, error: profileError } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, email')
          .in('id', adminIds);
        if (profileError) throw profileError;
        const map = new Map<string, string>();
        (Array.isArray(data) ? data : []).forEach((profile) => {
          const name = `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim();
          map.set(profile.id, name || profile.email || 'Administrateur');
        });
        setAdminNames(map);
      } else {
        setAdminNames(new Map());
      }
    } catch (err) {
      toast.error(`Journal d'audit indisponible : ${(err as Error).message}`);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadLogs();
  }, [loadSettings, loadLogs]);

  const logAction = useCallback(
    async (action: string, details: Json) => {
      if (!user?.id) return;
      await logAdminAction({
        adminId: user.id,
        action,
        targetType: 'platform_settings',
        targetId: undefined,
        details,
      });
    },
    [user],
  );

  const saveIdentity = async () => {
    setSavingTab('identity');
    try {
      await Promise.all([
        updatePlatformSetting('site_name', identity.site_name.trim()),
        updatePlatformSetting('tagline', identity.tagline.trim()),
        updatePlatformSetting('logo_url', identity.logo_url.trim()),
        updatePlatformSetting('primary_color', identity.primary_color.trim()),
        updatePlatformSetting('support_email', identity.support_email.trim()),
        updatePlatformSetting('support_phone', identity.support_phone.trim()),
      ]);
      await logAction('settings.identity_updated', {
        site_name: identity.site_name.trim(),
        support_email: identity.support_email.trim(),
      });
      toast.success('Identité de la plateforme enregistrée.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const saveHome = async () => {
    setSavingTab('home');
    try {
      await Promise.all([
        updatePlatformSetting('hero_title', home.hero_title.trim()),
        updatePlatformSetting('hero_subtitle', home.hero_subtitle.trim()),
        updatePlatformSetting('banner_url', home.banner_url.trim()),
      ]);
      await logAction('settings.home_updated', { hero_title: home.hero_title.trim() });
      toast.success("Page d'accueil mise à jour.");
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const savePayment = async () => {
    const trialDays = Number(payment.trial_days);
    if (!Number.isFinite(trialDays) || trialDays < 0) {
      toast.error("Le nombre de jours d'essai doit être un nombre positif.");
      return;
    }
    setSavingTab('payment');
    try {
      const tasks: Promise<void>[] = [
        updatePlatformSetting('chariow_checkout_url', payment.chariow_checkout_url.trim()),
        updatePlatformSetting('trial_days', trialDays),
        updatePlatformSetting('trial_enabled', payment.trial_enabled),
      ];
      const newKey = payment.maps_api_key.trim();
      if (newKey) tasks.push(updatePlatformSetting('maps_api_key', newKey));
      await Promise.all(tasks);
      await logAction('settings.payment_updated', {
        chariow_checkout_url: payment.chariow_checkout_url.trim(),
        trial_days: trialDays,
        trial_enabled: payment.trial_enabled,
        maps_api_key_updated: Boolean(newKey),
      });
      if (newKey) {
        setHasMapsKey(true);
        setPayment((form) => ({ ...form, maps_api_key: '' }));
      }
      toast.success('Paramètres de paiement enregistrés.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const loadTrialOverview = useCallback(async () => {
    try {
      setTrialOverview(await fetchTrialOverview());
    } catch {
      setTrialOverview(null);
    }
  }, []);

  useEffect(() => {
    void loadTrialOverview();
  }, [loadTrialOverview]);

  const handleRefreshStatuses = async () => {
    setRefreshingTrials(true);
    try {
      const updated = await refreshSubscriptionStatuses();
      await loadTrialOverview();
      toast.success(
        updated > 0
          ? `${updated} essai(s) arrivé(s) à échéance ont été marqués comme expirés.`
          : 'Aucun essai à expirer pour le moment.',
      );
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setRefreshingTrials(false);
    }
  };

  const saveLegal = async () => {
    setSavingTab('legal');
    try {
      await Promise.all([
        updatePlatformSetting('terms', legal.terms),
        updatePlatformSetting('privacy', legal.privacy),
      ]);
      await logAction('settings.legal_updated', {
        terms_length: legal.terms.length,
        privacy_length: legal.privacy.length,
      });
      toast.success('Documents légaux enregistrés.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const colorValue = useMemo(
    () => (/^#[0-9a-fA-F]{6}$/.test(identity.primary_color) ? identity.primary_color : '#0f766e'),
    [identity.primary_color],
  );

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Paramètres de la plateforme</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Configurez l'identité du site, la page d'accueil, les moyens de paiement et les documents légaux.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className="bg-primary/12 text-primary">
            <ShieldCheck className="mr-1 h-3 w-3" />
            Accès super administrateur
          </Badge>
          <Button variant="outline" onClick={() => void loadSettings()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Recharger
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les paramètres.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void loadSettings()}>
            Réessayer
          </Button>
        </div>
      )}

      <Tabs defaultValue="identity">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="identity" className="shrink-0">
            <Building2 className="mr-1.5 h-3.5 w-3.5" />
            Identité
          </TabsTrigger>
          <TabsTrigger value="home" className="shrink-0">
            <Home className="mr-1.5 h-3.5 w-3.5" />
            Page d'accueil
          </TabsTrigger>
          <TabsTrigger value="payment" className="shrink-0">
            <CreditCard className="mr-1.5 h-3.5 w-3.5" />
            Cartes & paiement
          </TabsTrigger>
          <TabsTrigger value="legal" className="shrink-0">
            <Scale className="mr-1.5 h-3.5 w-3.5" />
            Légal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="identity" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Identité de la plateforme</CardTitle>
              <CardDescription className="text-pretty">
                Ces informations apparaissent dans l'en-tête, le pied de page et les e-mails transactionnels.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="site-name">Nom du site</Label>
                  <Input
                    id="site-name"
                    value={identity.site_name}
                    onChange={(event) => setIdentity((form) => ({ ...form, site_name: event.target.value }))}
                    placeholder="Mozice"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tagline">Accroche</Label>
                  <Input
                    id="tagline"
                    value={identity.tagline}
                    onChange={(event) => setIdentity((form) => ({ ...form, tagline: event.target.value }))}
                    placeholder="Hôtels, appartements, restaurants et voitures"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="logo-url">URL du logo</Label>
                <Input
                  id="logo-url"
                  value={identity.logo_url}
                  onChange={(event) => setIdentity((form) => ({ ...form, logo_url: event.target.value }))}
                  placeholder="https://…"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="primary-color">Couleur principale</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="primary-color-picker"
                    type="color"
                    value={colorValue}
                    onChange={(event) => setIdentity((form) => ({ ...form, primary_color: event.target.value }))}
                    className="h-10 w-14 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1"
                    aria-label="Sélecteur de couleur"
                  />
                  <Input
                    id="primary-color"
                    value={identity.primary_color}
                    onChange={(event) => setIdentity((form) => ({ ...form, primary_color: event.target.value }))}
                    placeholder="#0f766e"
                    className="font-mono"
                  />
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border"
                    style={{ backgroundColor: colorValue }}
                    aria-hidden="true"
                  >
                    <Palette className="h-4 w-4 text-primary-foreground" />
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">Format hexadécimal attendu : #RRGGBB.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="support-email">E-mail de support</Label>
                  <Input
                    id="support-email"
                    type="email"
                    value={identity.support_email}
                    onChange={(event) => setIdentity((form) => ({ ...form, support_email: event.target.value }))}
                    placeholder="support@mozice.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-phone">Téléphone de support</Label>
                  <Input
                    id="support-phone"
                    value={identity.support_phone}
                    onChange={(event) => setIdentity((form) => ({ ...form, support_phone: event.target.value }))}
                    placeholder="+242 06 000 00 00"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'identity'} onClick={() => void saveIdentity()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'identity' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="home" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Page d'accueil</CardTitle>
              <CardDescription className="text-pretty">
                Textes et visuel de la bannière principale affichée aux visiteurs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="hero-title">Titre principal</Label>
                <Input
                  id="hero-title"
                  value={home.hero_title}
                  onChange={(event) => setHome((form) => ({ ...form, hero_title: event.target.value }))}
                  placeholder="Trouvez le meilleur de Brazzaville"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hero-subtitle">Sous-titre</Label>
                <Textarea
                  id="hero-subtitle"
                  value={home.hero_subtitle}
                  onChange={(event) => setHome((form) => ({ ...form, hero_subtitle: event.target.value }))}
                  placeholder="Hôtels, appartements, restaurants et location de voitures en un seul endroit."
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="banner-url">URL de la bannière</Label>
                <Input
                  id="banner-url"
                  value={home.banner_url}
                  onChange={(event) => setHome((form) => ({ ...form, banner_url: event.target.value }))}
                  placeholder="https://…"
                />
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'home'} onClick={() => void saveHome()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'home' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Cartes & paiement</CardTitle>
              <CardDescription className="text-pretty">
                Clés d'intégration et paramètres de facturation utilisés par la plateforme.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="maps-api-key">Clé API Google Maps</Label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="maps-api-key"
                    type="password"
                    autoComplete="new-password"
                    value={payment.maps_api_key}
                    onChange={(event) => setPayment((form) => ({ ...form, maps_api_key: event.target.value }))}
                    placeholder={hasMapsKey ? 'Clé enregistrée — saisir une nouvelle valeur' : 'Aucune clé enregistrée'}
                    className="pl-9 font-mono"
                  />
                </div>
                <p className="text-[11px] text-pretty text-muted-foreground">
                  Clé stockée côté serveur : la valeur existante n'est jamais affichée en clair. Laissez le champ vide
                  pour la conserver.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="chariow-url">URL de paiement Chariow</Label>
                <Input
                  id="chariow-url"
                  value={payment.chariow_checkout_url}
                  onChange={(event) =>
                    setPayment((form) => ({ ...form, chariow_checkout_url: event.target.value }))
                  }
                  placeholder="https://checkout.chariow.com/…"
                />
              </div>
              <div className="space-y-1.5 md:max-w-xs">
                <Label htmlFor="trial-days">Jours d'essai gratuit</Label>
                <Input
                  id="trial-days"
                  type="number"
                  min="0"
                  value={payment.trial_days}
                  onChange={(event) => setPayment((form) => ({ ...form, trial_days: event.target.value }))}
                />
                <p className="text-[11px] text-muted-foreground">
                  Durée appliquée par défaut aux nouveaux comptes professionnels.
                </p>
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'payment'} onClick={() => void savePayment()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'payment' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="mt-3 min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 shrink-0 text-primary" />
                Période d’essai gratuit
              </CardTitle>
              <CardDescription className="text-pretty">
                Activez ou désactivez l’essai, ajustez sa durée et suivez son application aux nouveaux comptes
                professionnels.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label
                htmlFor="trial-enabled"
                className="flex min-h-12 cursor-pointer items-start gap-3 rounded-md border border-border bg-muted/40 p-3"
              >
                <Checkbox
                  id="trial-enabled"
                  checked={payment.trial_enabled}
                  onCheckedChange={(checked) =>
                    setPayment((form) => ({ ...form, trial_enabled: checked === true }))
                  }
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">Appliquer automatiquement l’essai gratuit</span>
                  <span className="mt-0.5 block text-xs text-pretty text-muted-foreground">
                    Lorsque l’option est désactivée, les nouveaux comptes professionnels démarrent sans visibilité
                    publique jusqu’au paiement d’un abonnement.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {[
                  { label: 'Essais en cours', value: trialOverview?.activeTrials },
                  { label: 'Expirent sous 3 jours', value: trialOverview?.expiringSoon },
                  { label: 'Essais expirés', value: trialOverview?.expiredTrials },
                  { label: 'Abonnements payants', value: trialOverview?.paidSubscriptions },
                ].map((tile) => (
                  <div key={tile.label} className="rounded-md border border-border bg-card p-3">
                    <p className="text-xs text-muted-foreground">{tile.label}</p>
                    <p className="tabular mt-1 text-lg font-bold">
                      {tile.value === undefined ? '—' : tile.value}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-pretty text-muted-foreground">
                La date de début correspond à la création du compte professionnel. À l’échéance, l’abonnement passe
                automatiquement au statut « expiré » et les annonces ne sont plus visibles publiquement.
              </p>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleRefreshStatuses()}
                  disabled={refreshingTrials}
                  className="gap-2"
                >
                  <RefreshCw className={refreshingTrials ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                  Mettre à jour les statuts
                </Button>
                <Button disabled={savingTab === 'payment'} onClick={() => void savePayment()} className="gap-2">
                  <Save className="h-4 w-4" />
                  {savingTab === 'payment' ? 'Enregistrement…' : 'Enregistrer l’essai'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="legal" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Documents légaux</CardTitle>
              <CardDescription className="text-pretty">
                Ces textes sont affichés sur les pages Conditions d'utilisation et Politique de confidentialité.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="terms">Conditions d'utilisation</Label>
                <Textarea
                  id="terms"
                  value={legal.terms}
                  onChange={(event) => setLegal((form) => ({ ...form, terms: event.target.value }))}
                  placeholder="Rédigez ici les conditions générales d'utilisation de la plateforme…"
                  rows={10}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="privacy">Politique de confidentialité</Label>
                <Textarea
                  id="privacy"
                  value={legal.privacy}
                  onChange={(event) => setLegal((form) => ({ ...form, privacy: event.target.value }))}
                  placeholder="Rédigez ici la politique de confidentialité et de traitement des données…"
                  rows={10}
                />
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'legal'} onClick={() => void saveLegal()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'legal' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" />
              Journal d'audit
            </CardTitle>
            <CardDescription className="mt-1 text-pretty">
              Les 30 dernières actions administratives enregistrées.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" disabled={logsLoading} onClick={() => void loadLogs()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Actualiser
          </Button>
        </CardHeader>
        <CardContent className="min-w-0 p-0 pb-2">
          {logsLoading ? (
            <div className="space-y-2 px-4 pb-4">
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-10 w-full" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                title="Aucune action enregistrée"
                description="Les actions de modération et de configuration apparaîtront ici."
                icon={History}
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Action</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Cible</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Administrateur</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-2">
                        <span className="font-medium">{ACTION_LABEL[log.action] ?? log.action}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {log.target_type ?? '—'}
                        {log.target_id ? ` · ${log.target_id.slice(0, 8)}` : ''}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {log.admin_id ? adminNames.get(log.admin_id) ?? 'Administrateur' : 'Système'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {formatDateTime(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
