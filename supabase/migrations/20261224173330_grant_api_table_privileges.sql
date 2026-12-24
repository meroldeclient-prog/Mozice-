-- Restore the API-role table privileges required for PostgREST to evaluate RLS.
-- Anonymous users receive only the public reads and anonymous inserts already
-- authorized by the existing row-level policies.
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON TABLE
  public.businesses,
  public.cities,
  public.districts,
  public.listing_images,
  public.listings,
  public.platform_settings,
  public.restaurant_dishes,
  public.reviews,
  public.subscription_plans,
  public.video_comments,
  public.videos
TO anon;

GRANT INSERT ON TABLE
  public.listing_events,
  public.reviews
TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.admin_logs,
  public.businesses,
  public.cities,
  public.conversations,
  public.districts,
  public.favorites,
  public.listing_events,
  public.listing_images,
  public.listings,
  public.messages,
  public.notifications,
  public.payments,
  public.platform_settings,
  public.profiles,
  public.reports,
  public.restaurant_dishes,
  public.reviews,
  public.subscription_plans,
  public.subscriptions,
  public.user_licenses,
  public.video_comments,
  public.video_likes,
  public.videos
TO authenticated;
