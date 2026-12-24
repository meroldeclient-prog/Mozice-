import { supabase } from '@/db/supabase';
import type { Json } from '@/types/database.types';
import type {
  AccountType,
  AdminStats,
  Business,
  BusinessStats,
  Conversation,
  Dish,
  Listing,
  ListingCardData,
  ListingDetail,
  ListingEventType,
  ListingImage,
  ListingStatus,
  Message,
  Notification,
  Payment,
  PlatformSetting,
  Profile,
  Review,
  SearchFilters,
  Subscription,
  SubscriptionPlan,
  TablesInsert,
  TablesUpdate,
  TrialOverview,
  TrialSettings,
  UserLicense,
  VideoComment,
  VideoFeedItem,
} from '@/types/types';

const CARD_COLUMNS = `
  id, business_id, title, category, city, district,
  price_hour, price_day, price_night, price_week, price_month, price_sejour, currency,
  rating_avg, reviews_count, views_count, is_verified, is_sponsored,
  bedrooms, bathrooms, seats, transmission, vehicle_brand, vehicle_model, vehicle_year, created_at,
  businesses!listings_business_id_fkey(name),
  listing_images!listing_images_listing_id_fkey(url, sort_order)
`;

type RawCard = Record<string, unknown> & {
  businesses?: { name: string } | null;
  listing_images?: { url: string; sort_order: number }[] | null;
};

function toCard(row: RawCard): ListingCardData {
  const images = Array.isArray(row.listing_images) ? [...row.listing_images] : [];
  images.sort((a, b) => a.sort_order - b.sort_order);
  return {
    id: row.id as string,
    business_id: row.business_id as string,
    title: row.title as string,
    category: row.category as AccountType,
    city: (row.city as string) ?? null,
    district: (row.district as string) ?? null,
    price_hour: row.price_hour as number | null,
    price_day: row.price_day as number | null,
    price_night: row.price_night as number | null,
    price_week: row.price_week as number | null,
    price_month: row.price_month as number | null,
    price_sejour: row.price_sejour as number | null,
    currency: (row.currency as string) ?? 'XAF',
    rating_avg: Number(row.rating_avg ?? 0),
    reviews_count: Number(row.reviews_count ?? 0),
    views_count: Number(row.views_count ?? 0),
    is_verified: Boolean(row.is_verified),
    is_sponsored: Boolean(row.is_sponsored),
    bedrooms: row.bedrooms as number | null,
    bathrooms: row.bathrooms as number | null,
    seats: row.seats as number | null,
    transmission: (row.transmission as string) ?? null,
    vehicle_brand: (row.vehicle_brand as string) ?? null,
    vehicle_model: (row.vehicle_model as string) ?? null,
    vehicle_year: row.vehicle_year as number | null,
    created_at: row.created_at as string,
    business_name: row.businesses?.name ?? null,
    image_url: images[0]?.url ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export async function fetchPlatformSettings(): Promise<Record<string, Json>> {
  const { data, error } = await supabase.from('platform_settings').select('key, value').order('key').limit(100);
  if (error) throw error;
  const map: Record<string, Json> = {};
  (data ?? []).forEach((row: Pick<PlatformSetting, 'key' | 'value'>) => {
    map[row.key] = row.value;
  });
  return map;
}

export async function updatePlatformSetting(key: string, value: Json): Promise<void> {
  const { error } = await supabase
    .from('platform_settings')
    .upsert({ key, value: value as NonNullable<Json>, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}

export async function fetchCities() {
  const { data, error } = await supabase.from('cities').select('id, name, country').eq('is_active', true).order('name').limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function fetchDistricts(cityName?: string) {
  let query = supabase.from('districts').select('id, name, city_id, cities!districts_city_id_fkey(name)').order('name').limit(300);
  if (cityName) query = query.eq('cities.name', cityName);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------------ */
/* Public listings                                                     */
/* ------------------------------------------------------------------ */

export async function searchListings(filters: SearchFilters = {}): Promise<ListingCardData[]> {
  const limit = filters.limit ?? 12;
  const offset = filters.offset ?? 0;
  let query = supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published');

  if (filters.category) query = query.eq('category', filters.category);
  if (filters.city) query = query.eq('city', filters.city);
  if (filters.district) query = query.eq('district', filters.district);
  if (filters.query) {
    const term = filters.query.replace(/[%,()*]/g, ' ').trim();
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%,district.ilike.%${term}%`,
      );
    }
  }
  if (filters.minRating) query = query.gte('rating_avg', filters.minRating);
  if (filters.minPrice !== undefined) query = query.gte('price_from', filters.minPrice);
  if (filters.maxPrice !== undefined) query = query.lte('price_from', filters.maxPrice);
  if (filters.verifiedOnly) query = query.eq('is_verified', true);

  switch (filters.sort) {
    case 'price_asc':
      query = query.order('price_from', { ascending: true, nullsFirst: false });
      break;
    case 'price_desc':
      query = query.order('price_from', { ascending: false, nullsFirst: false });
      break;
    case 'popularity':
      query = query.order('views_count', { ascending: false });
      break;
    case 'recent':
      query = query.order('created_at', { ascending: false });
      break;
    default:
      query = query.order('is_sponsored', { ascending: false }).order('rating_avg', { ascending: false });
  }

  const { data, error } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []).map((row) => toCard(row as unknown as RawCard));
}

export async function fetchHomeSections() {
  const [sponsored, recent, topRated, verified] = await Promise.all([
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').eq('is_sponsored', true).order('rating_avg', { ascending: false }).limit(4),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').order('created_at', { ascending: false }).limit(8),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').order('rating_avg', { ascending: false }).limit(8),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').eq('is_verified', true).order('views_count', { ascending: false }).limit(8),
  ]);
  const errors = [sponsored.error, recent.error, topRated.error, verified.error].filter(Boolean);
  if (errors.length) throw errors[0];
  return {
    sponsored: (sponsored.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    recent: (recent.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    topRated: (topRated.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    verified: (verified.data ?? []).map((r) => toCard(r as unknown as RawCard)),
  };
}

export async function fetchCategoryCounts(): Promise<Record<AccountType, number>> {
  const counts: Record<AccountType, number> = { hotel: 0, apartment: 0, restaurant: 0, car_rental: 0 };
  const results = await Promise.all(
    (Object.keys(counts) as AccountType[]).map((category) =>
      supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('category', category),
    ),
  );
  (Object.keys(counts) as AccountType[]).forEach((category, index) => {
    counts[category] = results[index].count ?? 0;
  });
  return counts;
}

export async function fetchListingDetail(id: string): Promise<ListingDetail | null> {
  const { data, error } = await supabase
    .from('listings')
    .select('*, businesses!listings_business_id_fkey(*), listing_images!listing_images_listing_id_fkey(*), restaurant_dishes!restaurant_dishes_listing_id_fkey(*), reviews!reviews_listing_id_fkey(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as Listing & {
    businesses: Business | null;
    listing_images: ListingImage[] | null;
    restaurant_dishes: Dish[] | null;
    reviews: Review[] | null;
  };
  return {
    ...row,
    business: row.businesses ?? null,
    images: [...(row.listing_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    dishes: [...(row.restaurant_dishes ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    reviews: [...(row.reviews ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function fetchPublicBusinessProfile(id: string) {
  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id, name, description, account_type, city, district, street, address, phone, whatsapp, latitude, longitude, maps_url, opening_hours, logo_url, banner_url, is_verified, created_at')
    .eq('id', id)
    .maybeSingle();
  if (businessError) throw businessError;
  if (!business) return null;

  const { data: listings, error: listingError } = await supabase
    .from('listings')
    .select(CARD_COLUMNS)
    .eq('business_id', id)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(100);
  if (listingError) throw listingError;

  return {
    business,
    listings: (listings ?? []).map((row) => toCard(row as unknown as RawCard)),
  };
}

export async function trackListingEvent(listingId: string, eventType: ListingEventType): Promise<void> {
  const { error } = await supabase.rpc('track_listing_event', { p_listing_id: listingId, p_event_type: eventType });
  if (error) console.error('track_listing_event failed', error.message);
}

export async function createReview(input: {
  listingId: string;
  authorId: string | null;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<{ published: boolean }> {
  const { data, error } = await supabase.rpc('submit_review', {
    p_listing_id: input.listingId,
    p_author_name: input.authorName.trim(),
    p_rating: input.rating,
    p_comment: input.comment.trim(),
    p_author_id: input.authorId,
  });
  if (error) throw error;
  return { published: data === true };
}

export async function fetchListingReviews(listingId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('listing_id', listingId)
    .eq('is_approved', true)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------------ */
/* Favorites                                                           */
/* ------------------------------------------------------------------ */

export async function fetchFavorites(userId: string): Promise<ListingCardData[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select(`listing_id, listings!favorites_listing_id_fkey(${CARD_COLUMNS})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? [])
    .map((row) => (row as unknown as { listings: RawCard | null }).listings)
    .filter((row): row is RawCard => Boolean(row))
    .map(toCard);
}

export async function fetchFavoriteIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('listing_id').eq('user_id', userId).limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => row.listing_id);
}

export async function toggleFavorite(userId: string, listingId: string, isFavorite: boolean): Promise<void> {
  if (isFavorite) {
    const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('listing_id', listingId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('favorites').insert({ user_id: userId, listing_id: listingId });
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Profile & business                                                  */
/* ------------------------------------------------------------------ */

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}

export async function fetchMyBusiness(userId: string): Promise<Business | null> {
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createBusiness(input: {
  ownerId: string;
  name: string;
  accountType: AccountType;
  city?: string;
  phone?: string;
}): Promise<Business> {
  const { data, error } = await supabase
    .from('businesses')
    .insert({
      owner_id: input.ownerId,
      name: input.name,
      account_type: input.accountType,
      city: input.city ?? null,
      phone: input.phone ?? null,
    })
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('La création de la fiche professionnelle a échoué.');
  return data;
}

export async function updateBusiness(id: string, patch: Partial<Business>): Promise<void> {
  const { error } = await supabase.from('businesses').update(patch).eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Professional listings                                               */
/* ------------------------------------------------------------------ */

export async function fetchMyListings(userId: string): Promise<Listing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function fetchListingById(id: string): Promise<Listing | null> {
  const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function createListing(payload: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase
    .from('listings')
    .insert(payload as TablesInsert<'listings'>)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("L'annonce n'a pas pu être créée.");
  return data.id;
}

export async function updateListing(id: string, patch: Record<string, unknown>): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update(patch as TablesUpdate<'listings'>)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', id);
  if (error) throw error;
}

export async function setListingStatus(id: string, status: ListingStatus, reason?: string): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({ status, rejection_reason: reason ?? null })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchListingImages(listingId: string): Promise<ListingImage[]> {
  const { data, error } = await supabase
    .from('listing_images')
    .select('*')
    .eq('listing_id', listingId)
    .order('sort_order')
    .limit(40);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMyImages(userId: string): Promise<(ListingImage & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('listing_images')
    .select('*, listings!listing_images_listing_id_fkey(title)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(120);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...image } = row as unknown as ListingImage & { listings: { title: string } | null };
    return { ...image, listing_title: listings?.title ?? null };
  });
}

export async function addListingImage(listingId: string, url: string, sortOrder: number): Promise<void> {
  const { error } = await supabase.from('listing_images').insert({ listing_id: listingId, url, sort_order: sortOrder });
  if (error) throw error;
}

export async function deleteListingImage(id: string): Promise<void> {
  const { error } = await supabase.from('listing_images').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchDishes(listingId: string): Promise<Dish[]> {
  const { data, error } = await supabase
    .from('restaurant_dishes')
    .select('*')
    .eq('listing_id', listingId)
    .order('sort_order')
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function createDish(payload: {
  listingId: string;
  category: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
}): Promise<string> {
  const { data, error } = await supabase.from('restaurant_dishes').insert({
    listing_id: payload.listingId,
    category: payload.category,
    name: payload.name,
    description: payload.description ?? null,
    price: payload.price,
    image_url: payload.imageUrl ?? null,
  }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function updateDish(id: string, patch: Partial<Dish>): Promise<void> {
  const { error } = await supabase.from('restaurant_dishes').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteDish(id: string): Promise<void> {
  const { error } = await supabase.from('restaurant_dishes').delete().eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

export async function fetchConversations(userId: string): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .or(`owner_id.eq.${userId},client_id.eq.${userId}`)
    .order('last_message_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  senderRole: 'client' | 'owner';
  body: string;
  imageUrl?: string;
}): Promise<void> {
  const { error } = await supabase.from('messages').insert({
    conversation_id: input.conversationId,
    sender_id: input.senderId,
    sender_role: input.senderRole,
    body: input.body,
    image_url: input.imageUrl ?? null,
  });
  if (error) throw error;
}

export async function startConversation(input: {
  listingId: string;
  businessId: string;
  ownerId: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  firstMessage: string;
}): Promise<string> {
  const { data: existing, error: findError } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', input.listingId)
    .eq('client_id', input.clientId)
    .maybeSingle();
  if (findError) throw findError;

  let conversationId = existing?.id;
  if (!conversationId) {
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        listing_id: input.listingId,
        business_id: input.businessId,
        owner_id: input.ownerId,
        client_id: input.clientId,
        client_name: input.clientName,
        client_email: input.clientEmail ?? null,
        client_phone: input.clientPhone ?? null,
      })
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('La conversation n’a pas pu être créée.');
    conversationId = data.id;
  }

  await sendMessage({
    conversationId,
    senderId: input.clientId,
    senderRole: 'client',
    body: input.firstMessage,
  });
  return conversationId;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.from('messages').update({ is_read: true }).eq('conversation_id', conversationId).eq('is_read', false);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Reviews & stats                                                     */
/* ------------------------------------------------------------------ */

export async function fetchBusinessReviews(businessId: string): Promise<(Review & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, listings!reviews_listing_id_fkey(title, business_id)')
    .eq('listings.business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...review } = row as unknown as Review & { listings: { title: string } | null };
    return { ...review, listing_title: listings?.title ?? null };
  });
}

export async function fetchBusinessStats(businessId: string): Promise<BusinessStats> {
  const since = new Date(Date.now() - 29 * 86400000).toISOString();
  const [events, listings, conversations, reviews] = await Promise.all([
    supabase.from('listing_events').select('event_type, created_at').eq('business_id', businessId).gte('created_at', since).limit(5000),
    supabase.from('listings').select('id, views_count, phone_clicks, whatsapp_clicks, rating_avg, reviews_count').eq('business_id', businessId).limit(100),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    supabase.from('reviews').select('rating, listings!reviews_listing_id_fkey!inner(business_id)').eq('listings.business_id', businessId).limit(500),
  ]);
  if (events.error) throw events.error;
  if (listings.error) throw listings.error;

  const rows = events.data ?? [];
  const listingRows = listings.data ?? [];
  const reviewRows = (reviews.data ?? []) as unknown as { rating: number }[];

  const dailyMap = new Map<string, { views: number; clicks: number }>();
  for (let i = 29; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, clicks: 0 });
  }
  rows.forEach((row) => {
    const key = row.created_at.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) return;
    if (row.event_type === 'listing_view' || row.event_type === 'profile_view') bucket.views += 1;
    if (row.event_type === 'phone_click' || row.event_type === 'whatsapp_click') bucket.clicks += 1;
  });

  const listingViews = listingRows.reduce((sum, row) => sum + Number(row.views_count ?? 0), 0);
  const phoneClicks = listingRows.reduce((sum, row) => sum + Number(row.phone_clicks ?? 0), 0);
  const whatsappClicks = listingRows.reduce((sum, row) => sum + Number(row.whatsapp_clicks ?? 0), 0);
  const ratingAvg = reviewRows.length
    ? reviewRows.reduce((sum, row) => sum + row.rating, 0) / reviewRows.length
    : listingRows.reduce((sum, row) => sum + Number(row.rating_avg ?? 0), 0) / Math.max(listingRows.length, 1);

  const totalEvents = rows.length;
  const visibilityScore = Math.min(100, Math.round((totalEvents / 300) * 100));

  return {
    profileViews: rows.filter((row) => row.event_type === 'profile_view').length,
    listingViews,
    phoneClicks,
    whatsappClicks,
    messages: conversations.count ?? 0,
    reviews: reviewRows.length,
    ratingAvg: Number(ratingAvg.toFixed(2)),
    visibilityScore,
    daily: Array.from(dailyMap.entries()).map(([date, value]) => ({ date, ...value })),
  };
}

/* ------------------------------------------------------------------ */
/* Subscriptions & payments                                            */
/* ------------------------------------------------------------------ */

export async function fetchPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('is_active', true)
    .order('account_type')
    .order('price')
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase.from('subscription_plans').select('*').order('account_type').order('price').limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function fetchSubscription(businessId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchPayments(ownerId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data ?? [];
}

export async function fetchLicenses(businessId: string): Promise<UserLicense[]> {
  const { data, error } = await supabase
    .from('user_licenses')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function fetchAdminStats(): Promise<AdminStats> {
  const [profiles, listings, pending, subs, payments] = await Promise.all([
    supabase.from('profiles').select('id, account_type, role').limit(5000),
    supabase.from('listings').select('id, category').limit(5000),
    supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('subscriptions').select('status, expires_at').limit(5000),
    supabase.from('payments').select('amount, status, paid_at').limit(5000),
  ]);
  if (profiles.error) throw profiles.error;
  if (listings.error) throw listings.error;
  if (subs.error) throw subs.error;
  if (payments.error) throw payments.error;

  const profileRows = profiles.data ?? [];
  const listingRows = listings.data ?? [];
  const subRows = subs.data ?? [];
  const paymentRows = payments.data ?? [];
  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();

  return {
    totalUsers: profileRows.filter((row) => row.role !== 'admin').length,
    hotels: profileRows.filter((row) => row.account_type === 'hotel').length,
    apartments: profileRows.filter((row) => row.account_type === 'apartment').length,
    restaurants: profileRows.filter((row) => row.account_type === 'restaurant').length,
    carRentals: profileRows.filter((row) => row.account_type === 'car_rental').length,
    totalListings: listingRows.length,
    pendingListings: pending.count ?? 0,
    activeSubscriptions: subRows.filter((row) => row.status === 'active' && new Date(row.expires_at).getTime() > now).length,
    expiredSubscriptions: subRows.filter((row) => new Date(row.expires_at).getTime() <= now).length,
    trialUsers: subRows.filter((row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now).length,
    monthlyRevenue: paymentRows
      .filter((row) => row.status === 'succeeded' && row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
      .reduce((sum, row) => sum + Number(row.amount), 0),
    yearlyRevenue: paymentRows
      .filter((row) => row.status === 'succeeded' && row.paid_at && new Date(row.paid_at).getTime() >= yearStart)
      .reduce((sum, row) => sum + Number(row.amount), 0),
    succeededPayments: paymentRows.filter((row) => row.status === 'succeeded').length,
    failedPayments: paymentRows.filter((row) => row.status === 'failed').length,
  };
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllListings(): Promise<(Listing & { business_name: string | null })[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*, businesses!listings_business_id_fkey(name)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, ...listing } = row as unknown as Listing & { businesses: { name: string } | null };
    return { ...listing, business_name: businesses?.name ?? null };
  });
}

export async function fetchAllSubscriptions(): Promise<(Subscription & { business_name: string | null; plan_name: string | null })[]> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, businesses!subscriptions_business_id_fkey(name), subscription_plans!subscriptions_plan_id_fkey(name)')
    .order('expires_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, subscription_plans, ...sub } = row as unknown as Subscription & {
      businesses: { name: string } | null;
      subscription_plans: { name: string } | null;
    };
    return { ...sub, business_name: businesses?.name ?? null, plan_name: subscription_plans?.name ?? null };
  });
}

export async function fetchAllPayments(): Promise<(Payment & { business_name: string | null })[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, businesses!payments_business_id_fkey(name)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, ...payment } = row as unknown as Payment & { businesses: { name: string } | null };
    return { ...payment, business_name: businesses?.name ?? null };
  });
}

export async function setUserSuspended(userId: string, suspended: boolean): Promise<void> {
  const { error } = await supabase.from('profiles').update({ is_suspended: suspended }).eq('id', userId);
  if (error) throw error;
}

export async function logAdminAction(input: {
  adminId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Json;
}): Promise<void> {
  const { error } = await supabase.from('admin_logs').insert({
    admin_id: input.adminId,
    action: input.action,
    target_type: input.targetType ?? null,
    target_id: input.targetId ?? null,
    details: input.details ?? null,
  });
  if (error) console.error('logAdminAction failed', error.message);
}

export async function fetchAdminLogs() {
  const { data, error } = await supabase.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function grantFreePeriod(businessId: string, ownerId: string, days: number): Promise<void> {
  const { data: current, error: readError } = await supabase
    .from('subscriptions')
    .select('id, expires_at')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) throw readError;

  const base = current && new Date(current.expires_at).getTime() > Date.now() ? new Date(current.expires_at) : new Date();
  const expiresAt = new Date(base.getTime() + days * 86400000).toISOString();

  if (current) {
    const { error } = await supabase
      .from('subscriptions')
      .update({ status: 'active', expires_at: expiresAt })
      .eq('id', current.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('subscriptions').insert({
    business_id: businessId,
    owner_id: ownerId,
    status: 'active',
    expires_at: expiresAt,
  });
  if (error) throw error;
}

export async function suspendSubscription(id: string): Promise<void> {
  const { error } = await supabase.from('subscriptions').update({ status: 'suspended' }).eq('id', id);
  if (error) throw error;
}

export async function updatePlan(id: string, patch: Partial<SubscriptionPlan>): Promise<void> {
  const { error } = await supabase.from('subscription_plans').update(patch).eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Storage upload                                                      */
/* ------------------------------------------------------------------ */

const toHex = (value: string) =>
  Array.from(new TextEncoder().encode(value), (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function uploadImage(file: File, userId: string): Promise<string> {
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Cette image dépasse la limite de 2 Mo. Choisissez une image plus légère.');
  }
  const dot = file.name.lastIndexOf('.');
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
  const ext = dot > 0 ? file.name.slice(dot) : '';
  const safeName = `${toHex(stem)}${ext}`;
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { data, error } = await supabase.storage.from('images').upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('images').getPublicUrl(data.path);
  return urlData.publicUrl;
}


/* ------------------------------------------------------------------ */
/* Professional dashboard                                              */
/* ------------------------------------------------------------------ */

export interface ListingEventRow {
  id: string;
  event_type: ListingEventType;
  listing_id: string | null;
  created_at: string;
}

export interface ProStatsRange {
  profileViews: number;
  listingViews: number;
  phoneClicks: number;
  whatsappClicks: number;
  messages: number;
  reviews: number;
  ratingAvg: number;
  daily: { date: string; views: number; clicks: number }[];
  perListing: { listing_id: string; title: string; views: number }[];
  totals: { listingViews: number; phoneClicks: number; whatsappClicks: number };
}

export async function fetchRecentListingEvents(
  businessId: string,
  limit = 8,
): Promise<(ListingEventRow & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('listing_events')
    .select('id, event_type, listing_id, created_at, listings!listing_events_listing_id_fkey(title)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...event } = row as unknown as ListingEventRow & { listings: { title: string } | null };
    return { ...event, listing_title: listings?.title ?? null };
  });
}

export async function fetchBusinessStatsRange(businessId: string, days = 30): Promise<ProStatsRange> {
  const span = Math.min(Math.max(Math.round(days), 1), 365);
  const since = new Date(Date.now() - (span - 1) * 86400000).toISOString();
  const [events, listings, conversations, reviews] = await Promise.all([
    supabase
      .from('listing_events')
      .select('event_type, listing_id, created_at')
      .eq('business_id', businessId)
      .gte('created_at', since)
      .limit(10000),
    supabase
      .from('listings')
      .select('id, title, views_count, phone_clicks, whatsapp_clicks, rating_avg')
      .eq('business_id', businessId)
      .limit(200),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    supabase
      .from('reviews')
      .select('rating, listings!reviews_listing_id_fkey!inner(business_id)')
      .eq('listings.business_id', businessId)
      .limit(1000),
  ]);
  if (events.error) throw events.error;
  if (listings.error) throw listings.error;

  const rows = events.data ?? [];
  const listingRows = listings.data ?? [];
  const reviewRows = (reviews.data ?? []) as unknown as { rating: number }[];

  const dailyMap = new Map<string, { views: number; clicks: number }>();
  for (let i = span - 1; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, clicks: 0 });
  }

  const perListingMap = new Map<string, number>();
  rows.forEach((row) => {
    const bucket = dailyMap.get(row.created_at.slice(0, 10));
    if (bucket) {
      if (row.event_type === 'listing_view' || row.event_type === 'profile_view') bucket.views += 1;
      if (row.event_type === 'phone_click' || row.event_type === 'whatsapp_click') bucket.clicks += 1;
    }
    if (row.event_type === 'listing_view' && row.listing_id) {
      perListingMap.set(row.listing_id, (perListingMap.get(row.listing_id) ?? 0) + 1);
    }
  });

  const titleById = new Map(listingRows.map((row) => [row.id, row.title]));
  const perListing = perListingMap.size
    ? Array.from(perListingMap.entries())
        .map(([listingId, views]) => ({
          listing_id: listingId,
          title: titleById.get(listingId) ?? 'Annonce supprimée',
          views,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 6)
    : [...listingRows]
        .map((row) => ({ listing_id: row.id, title: row.title, views: Number(row.views_count ?? 0) }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

  const ratingAvg = reviewRows.length
    ? reviewRows.reduce((sum, row) => sum + row.rating, 0) / reviewRows.length
    : listingRows.reduce((sum, row) => sum + Number(row.rating_avg ?? 0), 0) / Math.max(listingRows.length, 1);

  return {
    profileViews: rows.filter((row) => row.event_type === 'profile_view').length,
    listingViews: rows.filter((row) => row.event_type === 'listing_view').length,
    phoneClicks: rows.filter((row) => row.event_type === 'phone_click').length,
    whatsappClicks: rows.filter((row) => row.event_type === 'whatsapp_click').length,
    messages: conversations.count ?? 0,
    reviews: reviewRows.length,
    ratingAvg: Number(ratingAvg.toFixed(2)),
    daily: Array.from(dailyMap.entries()).map(([date, value]) => ({ date, ...value })),
    perListing,
    totals: {
      listingViews: listingRows.reduce((sum, row) => sum + Number(row.views_count ?? 0), 0),
      phoneClicks: listingRows.reduce((sum, row) => sum + Number(row.phone_clicks ?? 0), 0),
      whatsappClicks: listingRows.reduce((sum, row) => sum + Number(row.whatsapp_clicks ?? 0), 0),
    },
  };
}

export async function fetchSubscriptionWithPlan(
  businessId: string,
): Promise<(Subscription & { plan_name: string | null }) | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, subscription_plans!subscriptions_plan_id_fkey(name)')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { subscription_plans, ...subscription } = data as unknown as Subscription & {
    subscription_plans: { name: string } | null;
  };
  return { ...subscription, plan_name: subscription_plans?.name ?? null };
}

export async function fetchPlansForAccountType(accountType: AccountType): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('account_type', accountType)
    .eq('is_active', true)
    .order('price')
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function fetchPaymentsWithPlan(
  ownerId: string,
): Promise<(Payment & { plan_name: string | null; billing_period: string | null })[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, subscription_plans!payments_plan_id_fkey(name, billing_period)')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { subscription_plans, ...payment } = row as unknown as Payment & {
      subscription_plans: { name: string; billing_period: string } | null;
    };
    return {
      ...payment,
      plan_name: subscription_plans?.name ?? null,
      billing_period: subscription_plans?.billing_period ?? null,
    };
  });
}

export async function fetchMessagesForConversations(conversationIds: string[], limit = 400): Promise<Message[]> {
  if (!conversationIds.length) return [];
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .in('conversation_id', conversationIds)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function replaceListingImages(listingId: string, urls: string[]): Promise<void> {
  const { error: deleteError } = await supabase.from('listing_images').delete().eq('listing_id', listingId);
  if (deleteError) throw deleteError;
  if (!urls.length) return;
  const { error } = await supabase
    .from('listing_images')
    .insert(urls.map((url, index) => ({ listing_id: listingId, url, sort_order: index })));
  if (error) throw error;
}

export async function deleteListingCascade(listingId: string): Promise<void> {
  const { error: imageError } = await supabase.from('listing_images').delete().eq('listing_id', listingId);
  if (imageError) throw imageError;
  const { error: dishError } = await supabase.from('restaurant_dishes').delete().eq('listing_id', listingId);
  if (dishError) throw dishError;
  const { error } = await supabase.from('listings').delete().eq('id', listingId);
  if (error) throw error;
}

export async function setPrimaryListingImage(listingId: string, imageId: string): Promise<void> {
  const images = await fetchListingImages(listingId);
  const ordered = [...images].sort((a, b) => {
    if (a.id === imageId) return -1;
    if (b.id === imageId) return 1;
    return a.sort_order - b.sort_order;
  });
  const results = await Promise.all(
    ordered.map((image, index) => supabase.from('listing_images').update({ sort_order: index }).eq('id', image.id)),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;
}

export async function removeStorageImage(url: string): Promise<void> {
  const marker = '/storage/v1/object/public/images/';
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
  if (!path) return;
  const { error } = await supabase.storage.from('images').remove([path]);
  if (error) console.error('removeStorageImage failed', error.message);
}

/* ------------------------------------------------------------------ */
/* Vidéos verticales                                                   */
/* ------------------------------------------------------------------ */

const VIDEO_COLUMNS = `
  id, listing_id, business_id, owner_id, video_url, thumbnail_url, caption,
  like_count, comment_count, share_count, sort_order, created_at,
  listings!videos_listing_id_fkey(title, category, city),
  businesses!videos_business_id_fkey(name, logo_url)
`;

type RawVideo = Record<string, unknown> & {
  listings?: { title: string; category: AccountType; city: string | null } | null;
  businesses?: { name: string; logo_url: string | null } | null;
};

function toVideoFeedItem(row: RawVideo): VideoFeedItem {
  return {
    id: String(row.id),
    listing_id: String(row.listing_id),
    business_id: String(row.business_id),
    owner_id: String(row.owner_id),
    video_url: String(row.video_url),
    thumbnail_url: (row.thumbnail_url as string | null) ?? null,
    caption: (row.caption as string | null) ?? null,
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    share_count: Number(row.share_count ?? 0),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at),
    listing_title: row.listings?.title ?? 'Annonce Mozice',
    listing_category: (row.listings?.category ?? 'hotel') as AccountType,
    listing_city: row.listings?.city ?? null,
    business_name: row.businesses?.name ?? null,
    business_logo: row.businesses?.logo_url ?? null,
  };
}

export async function fetchVideoFeed(limit = 12): Promise<VideoFeedItem[]> {
  const { data, error } = await supabase
    .from('videos')
    .select(VIDEO_COLUMNS)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => toVideoFeedItem(row as unknown as RawVideo));
}

export async function toggleVideoLike(
  videoId: string,
  visitorId: string,
): Promise<{ liked: boolean; like_count: number }> {
  const { data, error } = await supabase.rpc('toggle_video_like', {
    p_video_id: videoId,
    p_visitor_id: visitorId,
  });
  if (error) throw error;
  const payload = (data ?? {}) as { liked?: boolean; like_count?: number };
  return { liked: Boolean(payload.liked), like_count: Number(payload.like_count ?? 0) };
}

export async function addVideoComment(
  videoId: string,
  visitorId: string,
  authorName: string,
  content: string,
): Promise<{ id: string; author_name: string; content: string; created_at: string; comment_count: number }> {
  const { data, error } = await supabase.rpc('add_video_comment', {
    p_video_id: videoId,
    p_visitor_id: visitorId,
    p_author_name: authorName,
    p_content: content,
  });
  if (error) throw error;
  const payload = (data ?? {}) as Record<string, unknown>;
  return {
    id: String(payload.id ?? ''),
    author_name: String(payload.author_name ?? 'Visiteur'),
    content: String(payload.content ?? content),
    created_at: String(payload.created_at ?? new Date().toISOString()),
    comment_count: Number(payload.comment_count ?? 0),
  };
}

export async function fetchVideoComments(videoId: string): Promise<VideoComment[]> {
  const { data, error } = await supabase.rpc('list_video_comments', { p_video_id: videoId });
  if (error) throw error;
  return ((data ?? []) as VideoComment[]).map((row) => ({
    id: row.id,
    author_name: row.author_name,
    content: row.content,
    created_at: row.created_at,
  }));
}

export async function trackVideoShare(videoId: string): Promise<number> {
  const { data, error } = await supabase.rpc('track_video_share', { p_video_id: videoId });
  if (error) throw error;
  return Number(data ?? 0);
}

/* ------------------------------------------------------------------ */
/* Période d'essai gratuit                                             */
/* ------------------------------------------------------------------ */

export async function fetchTrialSettings(): Promise<TrialSettings> {
  const { data, error } = await supabase.rpc('get_public_trial_settings');
  if (error) throw error;
  const settings = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const rawEnabled = settings.enabled;
  const rawDays = settings.days;
  const enabled = rawEnabled === undefined ? true : rawEnabled === true || rawEnabled === 'true';
  const days = Number(rawDays ?? 7);
  return { enabled, days: Number.isFinite(days) ? days : 7 };
}

export async function updateTrialSettings(settings: TrialSettings): Promise<void> {
  await updatePlatformSetting('trial_enabled', settings.enabled);
  await updatePlatformSetting('trial_days', Math.max(0, Math.round(settings.days)));
}

export async function refreshSubscriptionStatuses(): Promise<number> {
  const { data, error } = await supabase.rpc('refresh_subscription_statuses');
  if (error) throw error;
  return Number(data ?? 0);
}

export async function fetchTrialOverview(): Promise<TrialOverview> {
  const nowIso = new Date().toISOString();
  const soonIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const [trials, active, expired, paid, soon] = await Promise.all([
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'trial'),
    supabase
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'trial')
      .gt('expires_at', nowIso),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'expired'),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'trial')
      .gt('expires_at', nowIso)
      .lte('expires_at', soonIso),
  ]);
  return {
    trialUsers: trials.count ?? 0,
    activeTrials: active.count ?? 0,
    expiredTrials: expired.count ?? 0,
    paidSubscriptions: paid.count ?? 0,
    expiringSoon: soon.count ?? 0,
  };
}

/* ------------------------------------------------------------------ */
/* Administration : avis, établissements, statistiques, paramètres     */
/* ------------------------------------------------------------------ */

export interface AdminReviewRow extends Review {
  listing_title: string | null;
  business_name: string | null;
}

export async function fetchAllReviews(): Promise<AdminReviewRow[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, listings!reviews_listing_id_fkey(title, businesses!listings_business_id_fkey(name))')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...review } = row as unknown as Review & {
      listings: { title: string; businesses: { name: string } | null } | null;
    };
    return {
      ...review,
      listing_title: listings?.title ?? null,
      business_name: listings?.businesses?.name ?? null,
    };
  });
}

export async function setReviewApproved(id: string, approved: boolean): Promise<void> {
  const { error } = await supabase.from('reviews').update({ is_approved: approved }).eq('id', id);
  if (error) throw error;
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) throw error;
}

export interface AdminBusinessRow extends Business {
  owner_email: string | null;
  listings_count: number;
  subscription_status: string | null;
  subscription_expires_at: string | null;
}

export async function fetchAllBusinesses(): Promise<AdminBusinessRow[]> {
  const [businesses, subscriptions] = await Promise.all([
    supabase
      .from('businesses')
      .select('*, profiles!businesses_owner_id_fkey(email), listings(id)')
      .order('created_at', { ascending: false })
      .limit(300),
    supabase.from('subscriptions').select('business_id, status, expires_at').limit(1000),
  ]);
  if (businesses.error) throw businesses.error;
  if (subscriptions.error) throw subscriptions.error;

  const subByBusiness = new Map<string, { status: string; expires_at: string }>();
  (subscriptions.data ?? []).forEach((row) => {
    const current = subByBusiness.get(row.business_id);
    if (!current || new Date(row.expires_at).getTime() > new Date(current.expires_at).getTime()) {
      subByBusiness.set(row.business_id, { status: row.status, expires_at: row.expires_at });
    }
  });

  return (businesses.data ?? []).map((row) => {
    const { profiles, listings, ...business } = row as unknown as Business & {
      profiles: { email: string | null } | null;
      listings: { id: string }[];
    };
    const sub = subByBusiness.get(business.id);
    return {
      ...business,
      owner_email: profiles?.email ?? null,
      listings_count: listings?.length ?? 0,
      subscription_status: sub?.status ?? null,
      subscription_expires_at: sub?.expires_at ?? null,
    };
  });
}

export async function setBusinessVerified(id: string, verified: boolean): Promise<void> {
  const { error } = await supabase.from('businesses').update({ is_verified: verified }).eq('id', id);
  if (error) throw error;
}

export async function deleteBusinessCascade(id: string): Promise<void> {
  const { data: listings, error: readError } = await supabase.from('listings').select('id').eq('business_id', id);
  if (readError) throw readError;
  const ids = (listings ?? []).map((row) => row.id);
  if (ids.length) {
    const { error: imageError } = await supabase.from('listing_images').delete().in('listing_id', ids);
    if (imageError) throw imageError;
    const { error: dishError } = await supabase.from('restaurant_dishes').delete().in('listing_id', ids);
    if (dishError) throw dishError;
    const { error: reviewError } = await supabase.from('reviews').delete().in('listing_id', ids);
    if (reviewError) throw reviewError;
    const { error: listingError } = await supabase.from('listings').delete().in('id', ids);
    if (listingError) throw listingError;
  }
  const { error: subError } = await supabase.from('subscriptions').delete().eq('business_id', id);
  if (subError) throw subError;
  const { error } = await supabase.from('businesses').delete().eq('id', id);
  if (error) throw error;
}

export interface SiteOverview {
  users: number;
  suspendedUsers: number;
  businesses: number;
  verifiedBusinesses: number;
  listings: number;
  publishedListings: number;
  pendingListings: number;
  reviews: number;
  pendingReviews: number;
  videos: number;
  favorites: number;
  conversations: number;
  messages: number;
  totalViews: number;
  whatsappClicks: number;
  phoneClicks: number;
  revenue: number;
  monthlyRevenue: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  expiredSubscriptions: number;
  byCategory: { category: AccountType; count: number }[];
  topListings: { id: string; title: string; views_count: number; rating_avg: number }[];
}

export async function fetchSiteOverview(): Promise<SiteOverview> {
  const [profiles, businesses, listings, reviews, videos, favorites, conversations, messages, payments, subs] =
    await Promise.all([
      supabase.from('profiles').select('id, role, is_suspended').limit(5000),
      supabase.from('businesses').select('id, is_verified').limit(5000),
      supabase.from('listings').select('id, category, status, views_count, whatsapp_clicks, phone_clicks, title, rating_avg').limit(5000),
      supabase.from('reviews').select('id, is_approved').limit(5000),
      supabase.from('videos').select('id').limit(5000),
      supabase.from('favorites').select('id').limit(5000),
      supabase.from('conversations').select('id').limit(5000),
      supabase.from('messages').select('id').limit(5000),
      supabase.from('payments').select('amount, status, paid_at').limit(5000),
      supabase.from('subscriptions').select('status, expires_at').limit(5000),
    ]);

  const firstError = [profiles, businesses, listings, reviews, videos, favorites, conversations, messages, payments, subs]
    .map((result) => result.error)
    .find(Boolean);
  if (firstError) throw firstError;

  const profileRows = profiles.data ?? [];
  const businessRows = businesses.data ?? [];
  const listingRows = listings.data ?? [];
  const reviewRows = reviews.data ?? [];
  const paymentRows = payments.data ?? [];
  const subRows = subs.data ?? [];
  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();

  const categories: AccountType[] = ['hotel', 'apartment', 'restaurant', 'car_rental'];

  return {
    users: profileRows.filter((row) => row.role !== 'admin').length,
    suspendedUsers: profileRows.filter((row) => row.is_suspended).length,
    businesses: businessRows.length,
    verifiedBusinesses: businessRows.filter((row) => row.is_verified).length,
    listings: listingRows.length,
    publishedListings: listingRows.filter((row) => row.status === 'published').length,
    pendingListings: listingRows.filter((row) => row.status === 'pending').length,
    reviews: reviewRows.length,
    pendingReviews: reviewRows.filter((row) => !row.is_approved).length,
    videos: (videos.data ?? []).length,
    favorites: (favorites.data ?? []).length,
    conversations: (conversations.data ?? []).length,
    messages: (messages.data ?? []).length,
    totalViews: listingRows.reduce((sum, row) => sum + Number(row.views_count ?? 0), 0),
    whatsappClicks: listingRows.reduce((sum, row) => sum + Number(row.whatsapp_clicks ?? 0), 0),
    phoneClicks: listingRows.reduce((sum, row) => sum + Number(row.phone_clicks ?? 0), 0),
    revenue: paymentRows
      .filter((row) => row.status === 'succeeded')
      .reduce((sum, row) => sum + Number(row.amount), 0),
    monthlyRevenue: paymentRows
      .filter((row) => row.status === 'succeeded' && row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
      .reduce((sum, row) => sum + Number(row.amount), 0),
    activeSubscriptions: subRows.filter((row) => row.status === 'active' && new Date(row.expires_at).getTime() > now).length,
    trialSubscriptions: subRows.filter((row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now).length,
    expiredSubscriptions: subRows.filter((row) => new Date(row.expires_at).getTime() <= now).length,
    byCategory: categories.map((category) => ({
      category,
      count: listingRows.filter((row) => row.category === category).length,
    })),
    topListings: [...listingRows]
      .sort((a, b) => Number(b.views_count ?? 0) - Number(a.views_count ?? 0))
      .slice(0, 5)
      .map((row) => ({
        id: row.id,
        title: row.title,
        views_count: Number(row.views_count ?? 0),
        rating_avg: Number(row.rating_avg ?? 0),
      })),
  };
}

export type PlatformMode = 'free' | 'paid';

export async function fetchPlatformMode(): Promise<PlatformMode> {
  const settings = await fetchPlatformSettings();
  return settings.platform_mode === 'free' ? 'free' : 'paid';
}

export async function setPlatformMode(mode: PlatformMode): Promise<void> {
  await updatePlatformSetting('platform_mode', mode);
}

export interface ExpiredTrialRow extends Subscription {
  business_name: string | null;
  owner_email: string | null;
}

export async function fetchExpiredTrials(): Promise<ExpiredTrialRow[]> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, businesses!subscriptions_business_id_fkey(name, profiles!businesses_owner_id_fkey(email))')
    .in('status', ['trial', 'expired'])
    .lte('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, ...subscription } = row as unknown as Subscription & {
      businesses: { name: string; profiles: { email: string | null } | null } | null;
    };
    return {
      ...subscription,
      business_name: businesses?.name ?? null,
      owner_email: businesses?.profiles?.email ?? null,
    };
  });
}

export async function extendSubscription(subscriptionId: string, days: number): Promise<void> {
  const { data, error: readError } = await supabase
    .from('subscriptions')
    .select('expires_at')
    .eq('id', subscriptionId)
    .maybeSingle();
  if (readError) throw readError;
  const base = data && new Date(data.expires_at).getTime() > Date.now() ? new Date(data.expires_at) : new Date();
  const expiresAt = new Date(base.getTime() + Math.max(1, Math.round(days)) * 86400000).toISOString();
  const { error } = await supabase
    .from('subscriptions')
    .update({ status: 'trial', expires_at: expiresAt })
    .eq('id', subscriptionId);
  if (error) throw error;
}

export async function broadcastNotification(title: string, body: string, link?: string): Promise<number> {
  const { data, error } = await supabase.from('profiles').select('id, role').limit(2000);
  if (error) throw error;
  const targets = (data ?? []).filter((row) => row.role !== 'admin');
  if (!targets.length) return 0;
  const { error: insertError } = await supabase.from('notifications').insert(
    targets.map((row) => ({
      user_id: row.id,
      title,
      body,
      type: 'announcement',
      link: link ?? null,
    })),
  );
  if (insertError) throw insertError;
  return targets.length;
}

export async function fetchMySubscription(ownerId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('owner_id', ownerId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}
