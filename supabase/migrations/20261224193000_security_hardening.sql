-- Hardening additive : conserver l’historique déjà appliqué et verrouiller les chemins critiques.

-- Les paramètres de plateforme ne sont pas des données publiques. Les admins
-- gardent l’accès via la policy « Admins manage settings ».
DROP POLICY IF EXISTS "Public reads settings" ON public.platform_settings;

-- L’inscription publique ne reçoit que la configuration d’essai, jamais les clés
-- de paiement, paramètres de sécurité ou autres valeurs confidentielles.
CREATE OR REPLACE FUNCTION public.get_public_trial_settings()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_enabled boolean;
  v_days integer;
BEGIN
  SELECT (s.value #>> '{}')::boolean INTO v_enabled
  FROM public.platform_settings s WHERE s.key = 'trial_enabled';
  SELECT (s.value #>> '{}')::integer INTO v_days
  FROM public.platform_settings s WHERE s.key = 'trial_days';
  RETURN jsonb_build_object(
    'enabled', COALESCE(v_enabled, true),
    'days', GREATEST(0, LEAST(365, COALESCE(v_days, 7)))
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_public_trial_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_trial_settings() TO anon, authenticated;

-- Les avis anonymes passent par une fonction serveur : les champs de modération
-- ne sont plus fournis directement par le navigateur.
DROP POLICY IF EXISTS "Visitors create reviews" ON public.reviews;
DROP POLICY IF EXISTS "Authenticated create reviews" ON public.reviews;
DROP POLICY IF EXISTS "Authors update own reviews" ON public.reviews;

CREATE OR REPLACE FUNCTION public.submit_review(
  p_listing_id uuid,
  p_author_name text,
  p_rating integer,
  p_comment text,
  p_author_id uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text := btrim(COALESCE(p_author_name, ''));
  v_comment text := btrim(COALESCE(p_comment, ''));
  v_published boolean := true;
BEGIN
  IF auth.uid() IS NULL AND p_author_id IS NOT NULL THEN
    RAISE EXCEPTION 'Identité auteur invalide.' USING ERRCODE = '42501';
  ELSIF auth.uid() IS NOT NULL AND p_author_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Identité auteur invalide.' USING ERRCODE = '42501';
  END IF;

  IF p_listing_id IS NULL OR NOT public.listing_is_public(p_listing_id) THEN
    RAISE EXCEPTION 'Cette annonce ne reçoit pas de nouveaux avis.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 60 THEN
    RAISE EXCEPTION 'Le nom doit contenir entre 2 et 60 caractères.' USING ERRCODE = '22023';
  END IF;
  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'La note doit être comprise entre 1 et 5.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_comment) NOT BETWEEN 5 AND 1500 THEN
    RAISE EXCEPTION 'Le commentaire doit contenir entre 5 et 1500 caractères.' USING ERRCODE = '22023';
  END IF;

  -- Limite simple contre les soumissions répétées identiques sur une annonce.
  IF EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.listing_id = p_listing_id
      AND lower(btrim(r.author_name)) = lower(v_name)
      AND r.created_at > now() - interval '10 minutes'
  ) THEN
    RAISE EXCEPTION 'Un avis récent existe déjà pour ce nom sur cette annonce.' USING ERRCODE = '23505';
  END IF;

  SELECT COALESCE((
    SELECT (s.value #>> '{}')::boolean
    FROM public.platform_settings s
    WHERE s.key = 'reviews_auto_publish'
  ), true) INTO v_published;

  INSERT INTO public.reviews (listing_id, author_id, author_name, rating, comment, is_approved)
  VALUES (p_listing_id, p_author_id, v_name, p_rating, v_comment, v_published);

  RETURN v_published;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_review(uuid, text, integer, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid, text, integer, text, uuid) TO anon, authenticated;

-- Propriétaires : seules les transitions de brouillon/soumission/retrait sont
-- permises. Publication, vérification, sponsoring et statistiques restent admin/système.
CREATE OR REPLACE FUNCTION public.validate_listing_owner_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_owner uuid;
  v_account_type public.account_type;
BEGIN
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  SELECT b.owner_id, b.account_type INTO v_business_owner, v_account_type
  FROM public.businesses b WHERE b.id = NEW.business_id;
  IF NOT FOUND
     OR auth.uid() IS NULL
     OR NEW.owner_id IS DISTINCT FROM auth.uid()
     OR v_business_owner IS DISTINCT FROM auth.uid()
     OR NEW.category IS DISTINCT FROM v_account_type THEN
    RAISE EXCEPTION 'Annonce, propriétaire ou catégorie invalide.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' AND (
    NEW.status IS NULL OR NEW.status NOT IN ('draft', 'pending')
    OR NEW.is_verified IS DISTINCT FROM false
    OR NEW.is_sponsored IS DISTINCT FROM false
    OR NEW.views_count IS DISTINCT FROM 0
    OR NEW.phone_clicks IS DISTINCT FROM 0
    OR NEW.whatsapp_clicks IS DISTINCT FROM 0
    OR NEW.rating_avg IS DISTINCT FROM 0
    OR NEW.reviews_count IS DISTINCT FROM 0
  ) THEN
    RAISE EXCEPTION 'Les champs de publication, de vérification et de statistiques sont réservés à l’administration.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_listing_owner_link ON public.listings;
CREATE TRIGGER validate_listing_owner_link
BEFORE INSERT OR UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.validate_listing_owner_link();

CREATE OR REPLACE FUNCTION public.guard_listing_owner_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Accès propriétaire invalide.' USING ERRCODE = '42501';
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id
     OR NEW.business_id IS DISTINCT FROM OLD.business_id
     OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.is_sponsored IS DISTINCT FROM OLD.is_sponsored
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
     OR NEW.views_count IS DISTINCT FROM OLD.views_count
     OR NEW.phone_clicks IS DISTINCT FROM OLD.phone_clicks
     OR NEW.whatsapp_clicks IS DISTINCT FROM OLD.whatsapp_clicks
     OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg
     OR NEW.reviews_count IS DISTINCT FROM OLD.reviews_count THEN
    RAISE EXCEPTION 'Un champ de modération ou de statistiques ne peut pas être modifié.' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (
       (NEW.status = 'draft' AND OLD.status IN ('draft', 'pending', 'published', 'rejected'))
       OR (NEW.status = 'pending' AND OLD.status IN ('draft', 'pending', 'rejected'))
     ) THEN
    RAISE EXCEPTION 'Transition de statut réservée à l’administration.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_listing_owner_updates ON public.listings;
CREATE TRIGGER guard_listing_owner_updates
BEFORE UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.guard_listing_owner_updates();

CREATE OR REPLACE FUNCTION public.guard_business_owner_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS DISTINCT FROM OLD.owner_id
     OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
     OR NEW.account_type IS DISTINCT FROM OLD.account_type
     OR NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    RAISE EXCEPTION 'Propriétaire et vérification réservés à l’administration.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_business_owner_updates ON public.businesses;
CREATE TRIGGER guard_business_owner_updates
BEFORE UPDATE ON public.businesses
FOR EACH ROW EXECUTE FUNCTION public.guard_business_owner_updates();

-- Une conversation authentifiée doit correspondre à une annonce réellement
-- publique et à son propriétaire ; ses identifiants ne peuvent ensuite changer.
CREATE OR REPLACE FUNCTION public.guard_conversation_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_listing record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL OR NEW.client_id IS DISTINCT FROM auth.uid() OR NEW.listing_id IS NULL THEN
      RAISE EXCEPTION 'Authentification et annonce requises.' USING ERRCODE = '42501';
    END IF;
    SELECT l.business_id, l.owner_id INTO v_listing
    FROM public.listings l
    WHERE l.id = NEW.listing_id AND l.status = 'published';
    IF NOT FOUND OR NOT public.listing_is_public(NEW.listing_id)
       OR NEW.business_id IS DISTINCT FROM v_listing.business_id
       OR NEW.owner_id IS DISTINCT FROM v_listing.owner_id THEN
      RAISE EXCEPTION 'Annonce ou destinataire invalide.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.listing_id IS DISTINCT FROM OLD.listing_id
       OR NEW.business_id IS DISTINCT FROM OLD.business_id
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
       OR NEW.client_id IS DISTINCT FROM OLD.client_id THEN
      RAISE EXCEPTION 'Les participants et l’annonce sont immuables.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_conversation_integrity ON public.conversations;
CREATE TRIGGER guard_conversation_integrity
BEFORE INSERT OR UPDATE ON public.conversations
FOR EACH ROW EXECUTE FUNCTION public.guard_conversation_integrity();

-- Valider l’expéditeur réel et empêcher l’édition rétroactive du contenu.
CREATE OR REPLACE FUNCTION public.guard_message_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_client uuid;
  v_expected_role text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL OR NEW.sender_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Expéditeur invalide.' USING ERRCODE = '42501';
    END IF;
    SELECT c.owner_id, c.client_id INTO v_owner, v_client
    FROM public.conversations c WHERE c.id = NEW.conversation_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Conversation introuvable.' USING ERRCODE = '22023';
    END IF;
    IF v_owner = auth.uid() THEN
      v_expected_role := 'owner';
    ELSIF v_client = auth.uid() THEN
      v_expected_role := 'client';
    ELSE
      RAISE EXCEPTION 'Vous ne participez pas à cette conversation.' USING ERRCODE = '42501';
    END IF;
    IF NEW.sender_role IS DISTINCT FROM v_expected_role
       OR (char_length(btrim(COALESCE(NEW.body, ''))) = 0 AND NEW.image_url IS NULL)
       OR char_length(COALESCE(NEW.body, '')) > 3000 THEN
      RAISE EXCEPTION 'Contenu ou rôle du message invalide.' USING ERRCODE = '22023';
    END IF;
  ELSE
    IF NOT public.is_admin() AND (
      NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
      OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
      OR NEW.sender_role IS DISTINCT FROM OLD.sender_role
      OR NEW.body IS DISTINCT FROM OLD.body
      OR NEW.image_url IS DISTINCT FROM OLD.image_url
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
      RAISE EXCEPTION 'Les messages envoyés ne peuvent pas être modifiés.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_message_integrity ON public.messages;
CREATE TRIGGER guard_message_integrity
BEFORE INSERT OR UPDATE ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.guard_message_integrity();

-- Expose uniquement les deux valeurs d’essai nécessaires au client public.
CREATE OR REPLACE FUNCTION public.get_public_trial_settings()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'enabled', COALESCE((SELECT (s.value #>> '{}')::boolean FROM public.platform_settings s WHERE s.key = 'trial_enabled'), true),
    'days', COALESCE((SELECT (s.value #>> '{}')::integer FROM public.platform_settings s WHERE s.key = 'trial_days'), 7)
  );
$$;
REVOKE ALL ON FUNCTION public.get_public_trial_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_trial_settings() TO anon, authenticated;
