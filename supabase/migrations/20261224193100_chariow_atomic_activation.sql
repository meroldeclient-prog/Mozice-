-- Activation atomique et idempotente après confirmation serveur de Chariow.
CREATE OR REPLACE FUNCTION public.activate_chariow_license(
  p_business_id uuid,
  p_owner_id uuid,
  p_plan_id uuid,
  p_license_key text,
  p_expires_at timestamptz,
  p_amount numeric,
  p_currency text,
  p_now timestamptz
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription_id uuid;
  v_license_id uuid;
  v_payment_exists boolean;
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required.' USING ERRCODE = '42501';
  END IF;
  IF p_business_id IS NULL OR p_owner_id IS NULL OR p_plan_id IS NULL
     OR p_license_key IS NULL OR char_length(p_license_key) NOT BETWEEN 1 AND 250
     OR p_expires_at IS NULL OR p_expires_at <= p_now THEN
    RAISE EXCEPTION 'Invalid activation payload.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b WHERE b.id = p_business_id AND b.owner_id = p_owner_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.subscription_plans p WHERE p.id = p_plan_id AND p.is_active
  ) THEN
    RAISE EXCEPTION 'Business owner or plan mismatch.' USING ERRCODE = '42501';
  END IF;

  -- Sérialise les validations simultanées du même établissement.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_business_id::text, 0));

  SELECT ul.id INTO v_license_id
  FROM public.user_licenses ul
  WHERE ul.license_key = p_license_key
  FOR UPDATE;
  IF v_license_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.user_licenses ul
      WHERE ul.id = v_license_id AND ul.business_id = p_business_id AND ul.owner_id = p_owner_id
    ) THEN
      RAISE EXCEPTION 'License is assigned to another business.' USING ERRCODE = '23505';
    END IF;
    UPDATE public.user_licenses
    SET status = 'active', plan_id = p_plan_id, validated_at = p_now, expires_at = p_expires_at
    WHERE id = v_license_id;
  ELSE
    INSERT INTO public.user_licenses (
      business_id, owner_id, license_key, plan_id, status, validated_at, expires_at
    ) VALUES (
      p_business_id, p_owner_id, p_license_key, p_plan_id, 'active', p_now, p_expires_at
    );
  END IF;

  SELECT s.id INTO v_subscription_id
  FROM public.subscriptions s
  WHERE s.business_id = p_business_id
  ORDER BY s.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_subscription_id IS NULL THEN
    INSERT INTO public.subscriptions (
      business_id, owner_id, plan_id, status, started_at, expires_at, updated_at
    ) VALUES (
      p_business_id, p_owner_id, p_plan_id, 'active', p_now, p_expires_at, p_now
    ) RETURNING id INTO v_subscription_id;
  ELSE
    UPDATE public.subscriptions
    SET owner_id = p_owner_id,
        plan_id = p_plan_id,
        status = 'active',
        started_at = p_now,
        expires_at = p_expires_at,
        updated_at = p_now
    WHERE id = v_subscription_id;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.payments pay
    WHERE pay.provider = 'chariow' AND pay.reference = p_license_key
  ) INTO v_payment_exists;

  IF NOT v_payment_exists THEN
    INSERT INTO public.payments (
      business_id, owner_id, subscription_id, plan_id, amount, currency,
      status, provider, reference, paid_at
    ) VALUES (
      p_business_id, p_owner_id, v_subscription_id, p_plan_id, p_amount,
      COALESCE(NULLIF(p_currency, ''), 'XAF'), 'succeeded', 'chariow', p_license_key, p_now
    );

    INSERT INTO public.notifications (user_id, title, body, type)
    VALUES (
      p_owner_id,
      'Abonnement activé',
      'Votre abonnement est actif jusqu’au ' || to_char(p_expires_at AT TIME ZONE 'UTC', 'DD/MM/YYYY') || '.',
      'subscription'
    );

    INSERT INTO public.admin_logs (admin_id, action, target_type, target_id, details)
    VALUES (
      p_owner_id,
      'chariow.license_validated',
      'business',
      p_business_id,
      jsonb_build_object('plan_id', p_plan_id, 'expires_at', p_expires_at)
    );
  END IF;

  RETURN v_subscription_id;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_chariow_license(uuid, uuid, uuid, text, timestamptz, numeric, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_chariow_license(uuid, uuid, uuid, text, timestamptz, numeric, text, timestamptz) TO service_role;
