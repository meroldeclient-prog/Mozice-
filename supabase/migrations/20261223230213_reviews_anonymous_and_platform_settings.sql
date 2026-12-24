-- ============================================================
-- Avis anonymes, modération et paramètres de la plateforme
-- ============================================================

-- 1. Modération des avis clients
ALTER TABLE public.reviews ADD COLUMN is_approved boolean NOT NULL DEFAULT true;

DROP POLICY "Public reads reviews of public listings" ON public.reviews;

CREATE POLICY "Public reads approved reviews of public listings"
  ON public.reviews
  FOR SELECT
  TO anon, authenticated
  USING (is_approved AND public.listing_is_public(listing_id));

CREATE POLICY "Visitors create reviews"
  ON public.reviews
  FOR INSERT
  TO anon
  WITH CHECK (
    author_id IS NULL
    AND public.listing_is_public(listing_id)
    AND rating BETWEEN 1 AND 5
    AND char_length(btrim(author_name)) BETWEEN 2 AND 60
  );

CREATE OR REPLACE FUNCTION public.sync_listing_rating()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE lid uuid;
BEGIN
  lid := COALESCE(NEW.listing_id, OLD.listing_id);
  UPDATE public.listings l SET
    rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM public.reviews r WHERE r.listing_id = lid AND r.is_approved), 0),
    reviews_count = (SELECT COUNT(*) FROM public.reviews r WHERE r.listing_id = lid AND r.is_approved)
  WHERE l.id = lid;
  RETURN NULL;
END;
$function$;

-- 2. Paramètres de la plateforme
INSERT INTO public.platform_settings (key, value) VALUES
  ('platform_mode', '"paid"'::jsonb),
  ('reviews_auto_publish', 'true'::jsonb),
  ('notifications_enabled', 'true'::jsonb),
  ('maintenance_mode', 'false'::jsonb),
  ('site_description', '"Mozice — hôtels, appartements, restaurants et location de voitures au Congo."'::jsonb),
  ('seo_keywords', '"Mozice, hôtel Congo, appartement Brazzaville, restaurant Pointe-Noire, location voiture Congo"'::jsonb),
  ('security_min_password_length', '8'::jsonb),
  ('security_login_alerts', 'true'::jsonb),
  ('security_require_2fa', 'false'::jsonb);

-- 3. Mode gratuit : les fiches restent visibles sans abonnement actif
CREATE OR REPLACE FUNCTION public.business_is_visible(bid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    COALESCE((SELECT s.value #>> '{}' = 'free' FROM public.platform_settings s WHERE s.key = 'platform_mode'), false)
    OR EXISTS (
      SELECT 1 FROM public.subscriptions sub
      WHERE sub.business_id = bid
        AND sub.status IN ('trial', 'active')
        AND sub.expires_at > now()
    );
$function$;

-- 4. Compte super administrateur principal
INSERT INTO public.profiles (id, email, first_name, last_name, username, city, role)
SELECT u.id, u.email, 'Idriss', 'Immocongo', 'immocongo', 'Brazzaville', 'admin'::public.user_role
FROM auth.users u
WHERE u.email = 'immocongo@idriss.com'
ON CONFLICT (id) DO UPDATE
SET role = 'admin'::public.user_role,
    first_name = 'Idriss',
    last_name = 'Immocongo',
    username = 'immocongo',
    city = 'Brazzaville';
