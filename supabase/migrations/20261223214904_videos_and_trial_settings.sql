-- ============================================================
-- Vidéos verticales, interactions anonymes, essai gratuit paramétrable
-- ============================================================

-- 1. Vidéo de présentation sur les annonces
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS video_url text;

-- 2. Prix de départ calculé (filtrage et tri fiables toutes catégories)
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS price_from numeric(12,2)
  GENERATED ALWAYS AS (LEAST(price_hour, price_day, price_night, price_week, price_month, price_sejour)) STORED;
CREATE INDEX IF NOT EXISTS listings_price_from_idx ON public.listings (price_from);

-- 3. Paramètre d'activation de l'essai gratuit
INSERT INTO public.platform_settings (key, value) VALUES ('trial_enabled', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 4. Création de l'abonnement d'essai pilotée par les paramètres plateforme
CREATE OR REPLACE FUNCTION public.create_trial_subscription() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  days integer;
  enabled boolean;
BEGIN
  SELECT (value)::text::boolean INTO enabled FROM public.platform_settings WHERE key = 'trial_enabled';
  IF enabled IS NULL THEN
    enabled := true;
  END IF;

  SELECT (value)::text::integer INTO days FROM public.platform_settings WHERE key = 'trial_days';
  IF days IS NULL OR days < 0 THEN
    SELECT COALESCE(MIN(trial_days), 7) INTO days
    FROM public.subscription_plans
    WHERE account_type = NEW.account_type AND is_active;
  END IF;
  days := COALESCE(days, 7);

  IF NOT enabled OR days <= 0 THEN
    INSERT INTO public.subscriptions (business_id, owner_id, status, started_at, expires_at)
    VALUES (NEW.id, NEW.owner_id, 'expired', now(), now());
  ELSE
    INSERT INTO public.subscriptions (business_id, owner_id, status, started_at, expires_at)
    VALUES (NEW.id, NEW.owner_id, 'trial', now(), now() + make_interval(days => days));
  END IF;
  RETURN NEW;
END;
$$;

-- 5. Expiration automatique des essais arrivés à échéance
CREATE OR REPLACE FUNCTION public.refresh_subscription_statuses() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE updated integer;
BEGIN
  UPDATE public.subscriptions
  SET status = 'expired', updated_at = now()
  WHERE status = 'trial' AND expires_at <= now();
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated;
END;
$$;
GRANT EXECUTE ON FUNCTION public.refresh_subscription_statuses() TO authenticated;

-- 6. Table des vidéos verticales (une vidéo par annonce)
CREATE TABLE IF NOT EXISTS public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL UNIQUE REFERENCES public.listings(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_url text NOT NULL,
  thumbnail_url text,
  caption text,
  like_count integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  share_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS videos_feed_idx ON public.videos (is_active, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_owner_idx ON public.videos (owner_id);

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public reads active videos" ON public.videos
  FOR SELECT TO anon, authenticated
  USING (is_active AND public.listing_is_public(listing_id));
CREATE POLICY "Owners read own videos" ON public.videos
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());
CREATE POLICY "Owners insert own videos" ON public.videos
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());
CREATE POLICY "Owners update own videos" ON public.videos
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());
CREATE POLICY "Owners delete own videos" ON public.videos
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

-- 7. Mentions J'aime (visiteurs identifiés par un jeton local)
CREATE TABLE IF NOT EXISTS public.video_likes (
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  visitor_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, visitor_id)
);
CREATE INDEX IF NOT EXISTS video_likes_visitor_idx ON public.video_likes (visitor_id, created_at DESC);
ALTER TABLE public.video_likes ENABLE ROW LEVEL SECURITY;

-- 8. Commentaires publics
CREATE TABLE IF NOT EXISTS public.video_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  visitor_id text NOT NULL,
  author_name text NOT NULL DEFAULT 'Visiteur',
  content text NOT NULL,
  is_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS video_comments_video_idx ON public.video_comments (video_id, created_at DESC);
CREATE INDEX IF NOT EXISTS video_comments_visitor_idx ON public.video_comments (visitor_id, created_at DESC);
ALTER TABLE public.video_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public reads visible comments" ON public.video_comments
  FOR SELECT TO anon, authenticated
  USING (is_visible);
CREATE POLICY "Admins moderate comments" ON public.video_comments
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete comments" ON public.video_comments
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 9. Synchronisation annonce -> vidéo du fil
CREATE OR REPLACE FUNCTION public.sync_listing_video() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE thumb text;
BEGIN
  IF NEW.video_url IS NULL OR btrim(NEW.video_url) = '' THEN
    DELETE FROM public.videos WHERE listing_id = NEW.id;
    RETURN NEW;
  END IF;

  SELECT url INTO thumb FROM public.listing_images
  WHERE listing_id = NEW.id
  ORDER BY sort_order ASC
  LIMIT 1;

  INSERT INTO public.videos (listing_id, business_id, owner_id, video_url, thumbnail_url, caption, is_active)
  VALUES (NEW.id, NEW.business_id, NEW.owner_id, btrim(NEW.video_url), thumb, NEW.title, NEW.status = 'published')
  ON CONFLICT (listing_id) DO UPDATE
    SET video_url = EXCLUDED.video_url,
        thumbnail_url = COALESCE(EXCLUDED.thumbnail_url, public.videos.thumbnail_url),
        caption = EXCLUDED.caption,
        is_active = EXCLUDED.is_active,
        updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS listings_sync_video ON public.listings;
CREATE TRIGGER listings_sync_video
  AFTER INSERT OR UPDATE OF video_url, status, title ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.sync_listing_video();

-- 10. Interactions anonymes sécurisées
CREATE OR REPLACE FUNCTION public.toggle_video_like(p_video_id uuid, p_visitor_id text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_visitor text := left(btrim(coalesce(p_visitor_id, '')), 64);
  v_exists boolean;
  v_recent integer;
  v_count integer;
BEGIN
  IF v_visitor = '' THEN
    RAISE EXCEPTION 'Identifiant visiteur requis';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.videos WHERE id = p_video_id AND is_active) THEN
    RAISE EXCEPTION 'Vidéo indisponible';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.video_likes WHERE video_id = p_video_id AND visitor_id = v_visitor
  ) INTO v_exists;

  IF v_exists THEN
    DELETE FROM public.video_likes WHERE video_id = p_video_id AND visitor_id = v_visitor;
  ELSE
    SELECT count(*) INTO v_recent FROM public.video_likes
    WHERE visitor_id = v_visitor AND created_at > now() - interval '1 hour';
    IF v_recent >= 60 THEN
      RAISE EXCEPTION 'Trop de mentions J''aime envoyées. Réessayez plus tard.';
    END IF;
    INSERT INTO public.video_likes (video_id, visitor_id)
    VALUES (p_video_id, v_visitor)
    ON CONFLICT DO NOTHING;
  END IF;

  SELECT count(*) INTO v_count FROM public.video_likes WHERE video_id = p_video_id;
  UPDATE public.videos SET like_count = v_count, updated_at = now() WHERE id = p_video_id;

  RETURN jsonb_build_object('liked', NOT v_exists, 'like_count', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.add_video_comment(
  p_video_id uuid,
  p_visitor_id text,
  p_author_name text,
  p_content text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_visitor text := left(btrim(coalesce(p_visitor_id, '')), 64);
  v_name text := left(btrim(coalesce(p_author_name, '')), 40);
  v_content text := left(btrim(coalesce(p_content, '')), 500);
  v_recent integer;
  v_id uuid;
  v_count integer;
BEGIN
  IF v_visitor = '' THEN
    RAISE EXCEPTION 'Identifiant visiteur requis';
  END IF;
  IF length(v_content) < 2 THEN
    RAISE EXCEPTION 'Votre commentaire est trop court.';
  END IF;
  IF v_name = '' THEN
    v_name := 'Visiteur';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.videos WHERE id = p_video_id AND is_active) THEN
    RAISE EXCEPTION 'Vidéo indisponible';
  END IF;

  SELECT count(*) INTO v_recent FROM public.video_comments
  WHERE visitor_id = v_visitor AND created_at > now() - interval '10 minutes';
  IF v_recent >= 5 THEN
    RAISE EXCEPTION 'Trop de commentaires envoyés. Patientez quelques minutes.';
  END IF;

  INSERT INTO public.video_comments (video_id, visitor_id, author_name, content)
  VALUES (p_video_id, v_visitor, v_name, v_content)
  RETURNING id INTO v_id;

  SELECT count(*) INTO v_count FROM public.video_comments
  WHERE video_id = p_video_id AND is_visible;
  UPDATE public.videos SET comment_count = v_count, updated_at = now() WHERE id = p_video_id;

  RETURN jsonb_build_object(
    'id', v_id,
    'author_name', v_name,
    'content', v_content,
    'created_at', now(),
    'comment_count', v_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_video_comments(p_video_id uuid)
RETURNS TABLE (id uuid, author_name text, content text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.author_name, c.content, c.created_at
  FROM public.video_comments c
  WHERE c.video_id = p_video_id AND c.is_visible
  ORDER BY c.created_at DESC
  LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.track_video_share(p_video_id uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  UPDATE public.videos SET share_count = share_count + 1, updated_at = now()
  WHERE id = p_video_id AND is_active
  RETURNING share_count INTO v_count;
  RETURN COALESCE(v_count, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_video_comment(uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_video_comments(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_video_share(uuid) TO anon, authenticated;

-- 11. Vidéos de démonstration rattachées aux annonces existantes
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
WHERE title = 'Grand Hôtel Horizon';
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
WHERE title = 'Suite Junior Horizon — Vue Piscine';
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
WHERE title = 'Studio Cosy Bacongo';
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
WHERE title = 'Appartement Lumineux Vue Canal';
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
WHERE title = 'Le Bistro Gourmand — Cuisine Locale';
UPDATE public.listings SET video_url = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4'
WHERE title = 'SUV Hyundai Tucson (2023)';

UPDATE public.videos SET sort_order = 0 WHERE caption = 'Grand Hôtel Horizon';
UPDATE public.videos SET sort_order = 1 WHERE caption = 'Suite Junior Horizon — Vue Piscine';
UPDATE public.videos SET sort_order = 2 WHERE caption = 'Studio Cosy Bacongo';
UPDATE public.videos SET sort_order = 3 WHERE caption = 'Appartement Lumineux Vue Canal';
UPDATE public.videos SET sort_order = 4 WHERE caption = 'Le Bistro Gourmand — Cuisine Locale';
UPDATE public.videos SET sort_order = 5 WHERE caption = 'SUV Hyundai Tucson (2023)';
