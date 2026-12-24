-- The source archive contained a demo Google Maps API key. Keep the setting empty
-- until the project owner supplies and restricts their own key.
WITH target AS (
  SELECT key
  FROM public.platform_settings
  WHERE key = 'maps_api_key'
  LIMIT 1
)
UPDATE public.platform_settings
SET value = '""'::jsonb
WHERE key IN (SELECT key FROM target);
