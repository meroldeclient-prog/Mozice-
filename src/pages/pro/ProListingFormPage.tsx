import { ArrowLeft, Loader2, Pencil, Plus, Save, Trash2, UtensilsCrossed } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { ImageUploader } from '@/components/common/ImageUploader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { ACCOUNT_TYPES, AMENITY_OPTIONS, CATEGORY_LABEL, SERVICE_OPTIONS, TRANSMISSION_OPTIONS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import {
  createDish,
  createListing,
  deleteDish,
  fetchCities,
  fetchDishes,
  fetchDistricts,
  fetchListingById,
  fetchListingImages,
  fetchMyBusiness,
  replaceListingImages,
  updateDish,
  updateListing,
} from '@/services/api';
import { removeListingVideo, uploadListingVideo } from '@/services/videoStorage';
import type { AccountType, Business, Dish, Listing } from '@/types/types';

interface FormState {
  title: string;
  category: AccountType;
  description: string;
  videoUrl: string;
  city: string;
  district: string;
  street: string;
  address: string;
  phone: string;
  whatsapp: string;
  latitude: string;
  longitude: string;
  priceHour: string;
  priceDay: string;
  priceNight: string;
  priceWeek: string;
  priceMonth: string;
  priceSejour: string;
  currency: string;
  bedrooms: string;
  bathrooms: string;
  seats: string;
  amenities: string[];
  services: string[];
  conditions: string;
  openingHours: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleYear: string;
  transmission: string;
  withDriver: boolean;
  driverPrice: string;
  isActive: boolean;
}

type DraftStatus = 'saved' | 'offline' | 'syncing' | 'synced' | 'error';

interface LocalListingDraft {
  form: FormState;
  images: string[];
  dishDrafts: DishDraft[];
  removedDishIds: string[];
  videoUrl: string;
  pathname: string;
  step: 'details';
  timestamp: number;
  serverId: string | null;
}

interface DishDraft {
  id?: string;
  name: string;
  category: string;
  description: string;
  price: string;
  imageUrl: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  category: 'hotel',
  description: '',
  videoUrl: '',
  city: '',
  district: '',
  street: '',
  address: '',
  phone: '',
  whatsapp: '',
  latitude: '',
  longitude: '',
  priceHour: '',
  priceDay: '',
  priceNight: '',
  priceWeek: '',
  priceMonth: '',
  priceSejour: '',
  currency: 'XOF',
  bedrooms: '',
  bathrooms: '',
  seats: '',
  amenities: [],
  services: [],
  conditions: '',
  openingHours: '',
  vehicleBrand: '',
  vehicleModel: '',
  vehicleYear: '',
  transmission: '',
  withDriver: false,
  driverPrice: '',
  isActive: true,
};

const EMPTY_DISH: DishDraft = { name: '', category: '', description: '', price: '', imageUrl: '' };

const DRIVER_LINE = /^supplément chauffeur\s*:\s*([\d\s.,]+)/i;

function splitDriverPrice(conditions: string | null): { text: string; price: string } {
  const lines = (conditions ?? '').split('\n');
  let price = '';
  const kept = lines.filter((line) => {
    const match = line.trim().match(DRIVER_LINE);
    if (match) {
      price = match[1].replace(/[^\d]/g, '');
      return false;
    }
    return true;
  });
  return { text: kept.join('\n').trim(), price };
}

function toNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function toInt(value: string): number | null {
  const parsed = toNumber(value);
  return parsed === null ? null : Math.round(parsed);
}

function fromListing(listing: Listing): FormState {
  const conditions = splitDriverPrice(listing.conditions);
  return {
    title: listing.title ?? '',
    category: listing.category,
    description: listing.description ?? '',
    city: listing.city ?? '',
    district: listing.district ?? '',
    street: listing.street ?? '',
    address: listing.address ?? '',
    phone: listing.phone ?? '',
    whatsapp: listing.whatsapp ?? '',
    latitude: listing.latitude === null ? '' : String(listing.latitude),
    longitude: listing.longitude === null ? '' : String(listing.longitude),
    priceHour: listing.price_hour === null ? '' : String(listing.price_hour),
    priceDay: listing.price_day === null ? '' : String(listing.price_day),
    videoUrl: listing.video_url ?? '',
    priceNight: listing.price_night === null ? '' : String(listing.price_night),
    priceWeek: listing.price_week === null ? '' : String(listing.price_week),
    priceMonth: listing.price_month === null ? '' : String(listing.price_month),
    priceSejour: listing.price_sejour === null ? '' : String(listing.price_sejour),
    currency: listing.currency || 'XOF',
    bedrooms: listing.bedrooms === null ? '' : String(listing.bedrooms),
    bathrooms: listing.bathrooms === null ? '' : String(listing.bathrooms),
    seats: listing.seats === null ? '' : String(listing.seats),
    amenities: Array.isArray(listing.amenities) ? listing.amenities : [],
    services: Array.isArray(listing.services) ? listing.services : [],
    conditions: conditions.text,
    openingHours: listing.opening_hours ?? '',
    vehicleBrand: listing.vehicle_brand ?? '',
    vehicleModel: listing.vehicle_model ?? '',
    vehicleYear: listing.vehicle_year === null ? '' : String(listing.vehicle_year),
    transmission: listing.transmission ?? '',
    withDriver: Boolean(listing.with_driver),
    driverPrice: conditions.price,
    isActive: listing.status === 'published' || listing.status === 'pending',
  };
}

function ChipGroup({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() => onToggle(option)}
            aria-pressed={active}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              active
                ? 'border-primary bg-primary/10 font-medium text-primary'
                : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground',
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

export default function ProListingFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const isEdit = Boolean(id);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [images, setImages] = useState<string[]>([]);
  const [dishDrafts, setDishDrafts] = useState<DishDraft[]>([]);
  const [removedDishIds, setRemovedDishIds] = useState<string[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [cities, setCities] = useState<{ id: string; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [videoConfirmed, setVideoConfirmed] = useState(false);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>('saved');
  const [draftError, setDraftError] = useState('');
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoUploadBusyRef = useRef(false);
  const originalVideoUrlRef = useRef('');
  const listingIdRef = useRef<string | null>(id ?? null);
  const dirtyRef = useRef(false);
  const draftRevisionRef = useRef(0);
  const restoredRef = useRef(false);
  const saveLockRef = useRef(false);
  const syncDraftRef = useRef<(() => Promise<void>) | null>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dishDialogOpen, setDishDialogOpen] = useState(false);
  const [dishIndex, setDishIndex] = useState<number | null>(null);
  const [dishForm, setDishForm] = useState<DishDraft>(EMPTY_DISH);
  const [dishError, setDishError] = useState<string | null>(null);

  const draftKey = user?.id ? `mozice:listing-draft:${user.id}:${id ?? 'new'}` : '';

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setNotFound(false);
    try {
      const [biz, cityRows] = await Promise.all([fetchMyBusiness(user.id), fetchCities()]);
      setBusiness(biz);
      setCities(Array.isArray(cityRows) ? cityRows : []);

      if (id) {
        const listing = await fetchListingById(id);
        if (!listing || listing.owner_id !== user.id) {
          setNotFound(true);
          return;
        }
        listingIdRef.current = listing.id;
        const serverUpdatedAt = Date.parse(String(listing.updated_at ?? listing.created_at ?? '')) || 0;
        let localDraft: LocalListingDraft | null = null;
        try {
          const raw = localStorage.getItem(`mozice:listing-draft:${user.id}:${id}`);
          if (raw) localDraft = JSON.parse(raw) as LocalListingDraft;
        } catch { /* Ignore malformed or unavailable local storage. */ }
        setForm(localDraft && localDraft.timestamp > serverUpdatedAt ? localDraft.form : fromListing(listing));
        if (localDraft && localDraft.timestamp > serverUpdatedAt) {
          setImages(localDraft.images ?? []);
          setDishDrafts(localDraft.dishDrafts ?? []);
          setRemovedDishIds(localDraft.removedDishIds ?? []);
          listingIdRef.current = localDraft.serverId ?? listing.id;
          dirtyRef.current = true;
          setDraftStatus('saved');
        }
        originalVideoUrlRef.current = listing.video_url ?? '';
        const [imageRows, dishRows] = await Promise.all([
          fetchListingImages(id),
          listing.category === 'restaurant' ? fetchDishes(id) : Promise.resolve<Dish[]>([]),
        ]);
        const serverImages = (Array.isArray(imageRows) ? imageRows : []).map((image) => image.url);
        const serverDishes = (Array.isArray(dishRows) ? dishRows : []).map((dish) => ({
            id: dish.id,
            name: dish.name,
            category: dish.category,
            description: dish.description ?? '',
            price: String(dish.price ?? ''),
            imageUrl: dish.image_url ?? '',
          }));
        if (!localDraft || localDraft.timestamp <= serverUpdatedAt) {
          setImages(serverImages);
          setDishDrafts(serverDishes);
          setRemovedDishIds([]);
        }
      } else {
        listingIdRef.current = null;
        let localDraft: LocalListingDraft | null = null;
        try {
          const raw = localStorage.getItem(`mozice:listing-draft:${user.id}:new`);
          if (raw) localDraft = JSON.parse(raw) as LocalListingDraft;
        } catch { /* Ignore malformed or unavailable local storage. */ }
        originalVideoUrlRef.current = '';
        const category = biz?.account_type ?? profile?.account_type ?? 'hotel';
        const initialForm = {
          ...EMPTY_FORM,
          category,
          phone: biz?.phone ?? profile?.phone ?? '',
          whatsapp: biz?.whatsapp ?? '',
          city: biz?.city ?? profile?.city ?? '',
          district: biz?.district ?? '',
          street: biz?.street ?? '',
          address: biz?.address ?? '',
          latitude: biz?.latitude === null || biz?.latitude === undefined ? '' : String(biz.latitude),
          longitude: biz?.longitude === null || biz?.longitude === undefined ? '' : String(biz.longitude),
          openingHours: biz?.opening_hours ?? '',
        };
        setForm(localDraft?.form ? { ...initialForm, ...localDraft.form } : initialForm);
        if (localDraft) {
          setImages(localDraft.images ?? []);
          setDishDrafts(localDraft.dishDrafts ?? []);
          setRemovedDishIds(localDraft.removedDishIds ?? []);
          listingIdRef.current = localDraft.serverId;
          dirtyRef.current = true;
          setDraftStatus('saved');
        }
      }
    } catch (err) {
      toast.error(`Chargement impossible : ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [user, id, profile?.account_type, profile?.phone, profile?.city]);

  useEffect(() => {
    restoredRef.current = false;
    dirtyRef.current = false;
    listingIdRef.current = id ?? null;
    void load().finally(() => { restoredRef.current = true; });
  }, [load, id]);

  useEffect(() => {
    let active = true;
    if (!form.city) {
      setDistricts([]);
      return () => {
        active = false;
      };
    }
    fetchDistricts(form.city)
      .then((rows) => {
        if (active) setDistricts(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [form.city]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    dirtyRef.current = true;
    draftRevisionRef.current += 1;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const selectVideo = (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.toLowerCase().startsWith('video/')) {
      setVideoError('Fichier non reconnu comme une vidéo. Choisissez un fichier vidéo depuis la galerie.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setVideoError('La vidéo ne peut pas dépasser 50 Mio.');
      return;
    }
    setVideoError(null);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setVideoConfirmed(false);
  };

  const uploadConfirmedVideo = useCallback(async () => {
    if (!videoFile || !user?.id || !navigator.onLine || videoUploadBusyRef.current) return;
    videoUploadBusyRef.current = true;
    setVideoUploading(true);
    setVideoError(null);
    try {
      const url = await uploadListingVideo(videoFile, user.id);
      dirtyRef.current = true;
      draftRevisionRef.current += 1;
      setForm((current) => ({ ...current, videoUrl: url }));
      setVideoFile(null);
      setVideoConfirmed(false);
      setVideoPreviewUrl('');
      toast.success('Vidéo envoyée et ajoutée à votre annonce.');
    } catch (error) {
      setVideoError((error as Error).message);
    } finally {
      videoUploadBusyRef.current = false;
      setVideoUploading(false);
    }
  }, [videoFile, user?.id]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (videoConfirmed) void uploadConfirmedVideo();
      if (dirtyRef.current) void syncDraftRef.current?.();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [videoConfirmed, uploadConfirmedVideo]);

  useEffect(() => {
    if (!videoPreviewUrl) return;
    return () => URL.revokeObjectURL(videoPreviewUrl);
  }, [videoPreviewUrl]);

  const toggleIn = (key: 'amenities' | 'services', option: string) => {
    dirtyRef.current = true;
    draftRevisionRef.current += 1;
    setForm((current) => {
      const list = current[key];
      return {
        ...current,
        [key]: list.includes(option) ? list.filter((item) => item !== option) : [...list, option],
      };
    });
  };

  const categoryLocked = !isEdit && Boolean(business?.account_type ?? profile?.account_type);
  const isLodging = form.category === 'hotel' || form.category === 'apartment';
  const isRestaurant = form.category === 'restaurant';
  const isCarRental = form.category === 'car_rental';

  const priceFields = useMemo(
    () =>
      [
        { key: 'priceHour' as const, label: 'Prix par heure' },
        { key: 'priceDay' as const, label: 'Prix par jour' },
        { key: 'priceNight' as const, label: 'Prix par nuitée' },
        { key: 'priceWeek' as const, label: 'Prix par semaine' },
        { key: 'priceMonth' as const, label: 'Prix par mois' },
        { key: 'priceSejour' as const, label: 'Prix par séjour' },
      ] satisfies { key: keyof FormState; label: string }[],
    [],
  );

  const openAddDish = () => {
    setDishForm(EMPTY_DISH);
    setDishIndex(null);
    setDishError(null);
    setDishDialogOpen(true);
  };

  const openEditDish = (index: number) => {
    setDishForm(dishDrafts[index]);
    setDishIndex(index);
    setDishError(null);
    setDishDialogOpen(true);
  };

  const saveDishDraft = () => {
    if (saveLockRef.current) {
      toast.info('Attendez la fin de la synchronisation avant de modifier les plats.');
      return;
    }
    if (!dishForm.name.trim()) {
      setDishError('Le nom du plat est obligatoire.');
      return;
    }
    if (!dishForm.price.trim() || toNumber(dishForm.price) === null) {
      setDishError('Indiquez un prix valide.');
      return;
    }
    dirtyRef.current = true;
    draftRevisionRef.current += 1;
    setDishDrafts((current) => {
      if (dishIndex === null) return [...current, dishForm];
      return current.map((dish, index) => (index === dishIndex ? dishForm : dish));
    });
    setDishDialogOpen(false);
  };

  const removeDishDraft = (index: number) => {
    if (saveLockRef.current) {
      toast.info('Attendez la fin de la synchronisation avant de modifier les plats.');
      return;
    }
    dirtyRef.current = true;
    draftRevisionRef.current += 1;
    const target = dishDrafts[index];
    if (target?.id) setRemovedDishIds((current) => [...current, target.id as string]);
    setDishDrafts((current) => current.filter((_, position) => position !== index));
  };

  const buildPayload = useCallback((status: 'draft' | 'pending') => {
    const driverLine = isCarRental && form.withDriver && form.driverPrice.trim()
      ? `Supplément chauffeur : ${form.driverPrice.trim()} ${form.currency} / jour` : '';
    const conditions = [form.conditions.trim(), driverLine].filter(Boolean).join('\n');
    return {
      business_id: business?.id ?? '', owner_id: user?.id ?? '', title: form.title.trim(), category: form.category,
      description: form.description.trim(), video_url: form.videoUrl.trim() || null, city: form.city || null,
      district: form.district || null, street: form.street.trim() || null, address: form.address.trim() || null,
      phone: form.phone.trim() || null, whatsapp: form.whatsapp.trim() || null, latitude: toNumber(form.latitude),
      longitude: toNumber(form.longitude), price_hour: toNumber(form.priceHour), price_day: toNumber(form.priceDay),
      price_night: toNumber(form.priceNight), price_week: toNumber(form.priceWeek), price_month: toNumber(form.priceMonth),
      price_sejour: toNumber(form.priceSejour), currency: form.currency,
      bedrooms: isLodging ? toInt(form.bedrooms) : null, bathrooms: isLodging ? toInt(form.bathrooms) : null,
      seats: isRestaurant || isCarRental ? toInt(form.seats) : null,
      amenities: isLodging ? form.amenities : [], services: isLodging ? form.services : [], conditions: conditions || null,
      opening_hours: isRestaurant ? form.openingHours.trim() || null : null,
      vehicle_brand: isCarRental ? form.vehicleBrand.trim() || null : null,
      vehicle_model: isCarRental ? form.vehicleModel.trim() || null : null,
      vehicle_year: isCarRental ? toInt(form.vehicleYear) : null, transmission: isCarRental ? form.transmission || null : null,
      with_driver: isCarRental ? form.withDriver : null, status,
    };
  }, [business?.id, user?.id, form, isCarRental, isLodging, isRestaurant]);

  const syncDraft = useCallback(async () => {
    if (!user || !business || !navigator.onLine || !dirtyRef.current || saveLockRef.current) return;
    saveLockRef.current = true;
    const revisionAtStart = draftRevisionRef.current;
    setDraftStatus('syncing');
    setDraftError('');
    try {
      let listingId = listingIdRef.current;
      if (listingId) await updateListing(listingId, buildPayload('draft'));
      else {
        listingId = await createListing(buildPayload('draft'));
        listingIdRef.current = listingId;
        try {
          const raw = localStorage.getItem(draftKey);
          const savedDraft = raw ? JSON.parse(raw) as LocalListingDraft : null;
          localStorage.setItem(draftKey, JSON.stringify({
            ...(savedDraft ?? { form, images, dishDrafts, removedDishIds, videoUrl: form.videoUrl,
              pathname: window.location.pathname, step: 'details' as const, timestamp: Date.now() }),
            serverId: listingId,
          }));
        } catch { /* The in-memory id still prevents duplicate creates during this session. */ }
      }
      await replaceListingImages(listingId, images);
      for (const removedId of removedDishIds) await deleteDish(removedId);
      const syncedDishDrafts = [...dishDrafts];
      for (const [index, draft] of dishDrafts.entries()) {
        if (!draft.name.trim()) continue;
        const dishPayload = { category: draft.category.trim() || 'Plats', name: draft.name.trim(), description: draft.description.trim() || null, price: toNumber(draft.price) ?? 0, image_url: draft.imageUrl || null };
        if (draft.id) await updateDish(draft.id, dishPayload);
        else {
          const dishId = await createDish({ listingId, category: dishPayload.category, name: dishPayload.name, description: dishPayload.description ?? undefined, price: dishPayload.price, imageUrl: dishPayload.image_url ?? undefined });
          syncedDishDrafts[index] = { ...draft, id: dishId };
          setDishDrafts((current) => current.map((dish, currentIndex) =>
            currentIndex === index ? { ...dish, id: dish.id ?? dishId } : dish,
          ));
          try {
            const raw = localStorage.getItem(draftKey);
            const savedDraft = raw ? JSON.parse(raw) as LocalListingDraft : null;
            localStorage.setItem(draftKey, JSON.stringify({
              ...(savedDraft ?? { form, images, removedDishIds, videoUrl: form.videoUrl,
                pathname: window.location.pathname, step: 'details' as const, timestamp: Date.now() }),
              dishDrafts: syncedDishDrafts,
              serverId: listingId,
            }));
          } catch { /* A later autosave will persist the dish ID if storage is unavailable. */ }
        }
      }
      if (syncedDishDrafts.some((dish, index) => dish.id !== dishDrafts[index]?.id)) {
        setDishDrafts((current) => current.map((dish, index) => ({ ...dish, id: dish.id ?? syncedDishDrafts[index]?.id })));
      }
      dirtyRef.current = draftRevisionRef.current !== revisionAtStart;
      if (!dirtyRef.current) setRemovedDishIds([]);
      setDraftStatus(dirtyRef.current ? 'saved' : 'synced');
      if (!dirtyRef.current) {
        const syncedDraft: LocalListingDraft = { form, images, dishDrafts: syncedDishDrafts, removedDishIds: [],
          videoUrl: form.videoUrl, pathname: window.location.pathname, step: 'details', timestamp: Date.now(), serverId: listingId };
        try { localStorage.setItem(draftKey, JSON.stringify(syncedDraft)); } catch { /* Keep the in-memory state if storage is unavailable. */ }
      }
    } catch (error) {
      setDraftError((error as Error).message);
      setDraftStatus('error');
    } finally { saveLockRef.current = false; }
  }, [user, business, buildPayload, draftKey, images, removedDishIds, dishDrafts]);

  syncDraftRef.current = syncDraft;

  useEffect(() => {
    if (!user || !restoredRef.current || !dirtyRef.current) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      const localDraft: LocalListingDraft = { form, images, dishDrafts, removedDishIds, videoUrl: form.videoUrl,
        pathname: window.location.pathname, step: 'details', timestamp: Date.now(), serverId: listingIdRef.current };
      try { localStorage.setItem(draftKey, JSON.stringify(localDraft)); setDraftStatus(navigator.onLine ? 'saved' : 'offline'); }
      catch (error) { setDraftError((error as Error).message); setDraftStatus('error'); }
      if (navigator.onLine) void syncDraft();
    }, 350);
    return () => { if (draftTimerRef.current) clearTimeout(draftTimerRef.current); };
  }, [user, form, images, dishDrafts, removedDishIds, draftKey, syncDraft]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;

    const nextErrors: Record<string, string> = {};
    if (!form.title.trim()) nextErrors.title = 'Le titre est obligatoire.';
    if (!form.description.trim()) nextErrors.description = 'La description est obligatoire.';
    if (!form.city) nextErrors.city = 'La ville est obligatoire.';
    const hasPrice = priceFields.some((field) => String(form[field.key]).trim() !== '');
    if (!hasPrice) nextErrors.price = 'Renseignez au moins un tarif.';
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error('Veuillez corriger les champs signalés.');
      return;
    }
    if (!business) {
      toast.error('Complétez d’abord votre profil professionnel avant de publier une annonce.');
      return;
    }
    if (saveLockRef.current) {
      toast.info('Une synchronisation du brouillon est en cours. Réessayez dans un instant.');
      return;
    }

    saveLockRef.current = true;
    setSaving(true);
    try {
      const payload = buildPayload(form.isActive ? 'pending' : 'draft');

      let listingId = listingIdRef.current ?? id ?? '';
      if (listingId) {
        await updateListing(listingId, payload);
      } else {
        listingId = await createListing(payload);
        listingIdRef.current = listingId;
      }

      await replaceListingImages(listingId, images);

      for (const removedId of removedDishIds) {
        await deleteDish(removedId);
      }
      const submittedDishDrafts = [...dishDrafts];
      for (const [index, draft] of dishDrafts.entries()) {
        if (!draft.name.trim()) continue;
        const dishPayload = {
          category: draft.category.trim() || 'Plats',
          name: draft.name.trim(),
          description: draft.description.trim() || null,
          price: toNumber(draft.price) ?? 0,
          image_url: draft.imageUrl || null,
        };
        if (draft.id) {
          await updateDish(draft.id, dishPayload);
        } else {
          const dishId = await createDish({
            listingId,
            category: dishPayload.category,
            name: dishPayload.name,
            description: dishPayload.description ?? undefined,
            price: dishPayload.price,
            imageUrl: dishPayload.image_url ?? undefined,
          });
          submittedDishDrafts[index] = { ...draft, id: dishId };
          setDishDrafts((current) => current.map((dish, currentIndex) =>
            currentIndex === index ? { ...dish, id: dish.id ?? dishId } : dish,
          ));
          try {
            const raw = localStorage.getItem(draftKey);
            const savedDraft = raw ? JSON.parse(raw) as LocalListingDraft : null;
            localStorage.setItem(draftKey, JSON.stringify({
              ...(savedDraft ?? { form, images, removedDishIds, videoUrl: form.videoUrl,
                pathname: window.location.pathname, step: 'details' as const, timestamp: Date.now() }),
              dishDrafts: submittedDishDrafts,
              serverId: listingId,
            }));
          } catch { /* A later autosave will persist the dish ID if storage is unavailable. */ }
        }
      }
      setDishDrafts(submittedDishDrafts);

      if (originalVideoUrlRef.current && originalVideoUrlRef.current !== form.videoUrl) {
        await removeListingVideo(originalVideoUrlRef.current);
      }
      originalVideoUrlRef.current = form.videoUrl;

      try { localStorage.removeItem(draftKey); } catch { /* Ignore storage failures. */ }
      dirtyRef.current = false;
      toast.success(form.isActive ? 'Annonce soumise à validation.' : 'Annonce enregistrée en brouillon.');
      navigate('/pro/listings');
    } catch (err) {
      toast.error(`Enregistrement impossible : ${(err as Error).message}`);
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-5">
        <h1 className="text-xl font-bold md:text-2xl">Annonce introuvable</h1>
        <EmptyState
          title="Cette annonce n'existe pas ou ne vous appartient pas"
          description="Vérifiez le lien utilisé ou revenez à la liste de vos annonces."
          action={
            <Button asChild>
              <Link to="/pro/listings">Retour à mes annonces</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">
            {isEdit ? "Modifier l'annonce" : 'Nouvelle annonce'}
          </h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            {isEdit
              ? 'Mettez à jour les informations de votre annonce. Toute modification repasse par la validation.'
              : 'Décrivez votre offre avec précision pour attirer les bons clients.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/listings">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Annuler
            </Link>
          </Button>
          <Button type="submit" form="pro-listing-form" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : "Publier l'annonce"}
          </Button>
        </div>
      </div>

      {!business && (
        <div className="rounded-lg border border-warning/40 bg-warning/15 p-4">
          <p className="text-sm font-semibold text-balance">Profil professionnel requis</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            Créez d'abord votre fiche professionnelle pour rattacher vos annonces à votre établissement.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link to="/pro/profile">Compléter mon profil</Link>
          </Button>
        </div>
      )}

      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{draftStatus === 'offline' ? 'Brouillon enregistré localement ; en attente hors ligne.' : draftStatus === 'syncing' ? 'Synchronisation du brouillon…' : draftStatus === 'synced' ? 'Brouillon synchronisé.' : draftStatus === 'error' ? `Erreur de synchronisation : ${draftError}` : 'Modifications enregistrées localement.'}</p>
      <form id="pro-listing-form" onSubmit={handleSubmit} className="space-y-4">
        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Informations générales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="listing-title">Titre de l'annonce *</Label>
              <Input
                id="listing-title"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                placeholder="Ex. Suite vue fleuve avec petit-déjeuner"
                aria-invalid={Boolean(errors.title)}
                className={errors.title ? 'border-destructive' : undefined}
              />
              {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
            </div>

            <div className="space-y-2">
              <Label>Catégorie *</Label>
              <Select
                value={form.category}
                onValueChange={(value) => update('category', value as AccountType)}
                disabled={categoryLocked}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir une catégorie" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {categoryLocked
                  ? 'La catégorie est imposée par le type de votre compte professionnel.'
                  : 'La catégorie détermine les champs spécifiques affichés plus bas.'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="listing-description">Description *</Label>
              <Textarea
                id="listing-description"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                rows={6}
                placeholder="Décrivez votre offre, l'ambiance, les points forts et les informations pratiques."
                aria-invalid={Boolean(errors.description)}
                className={errors.description ? 'border-destructive' : undefined}
              />
              {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Photos</CardTitle>
          </CardHeader>
          <CardContent>
            <ImageUploader userId={user?.id ?? ''} images={images} onChange={(next) => { dirtyRef.current = true; draftRevisionRef.current += 1; setImages(next); }} max={8} />
            <p className="mt-2 text-[11px] text-pretty text-muted-foreground">
              La première photo sert de photo de couverture dans les résultats de recherche.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Vidéo de présentation (facultatif)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-pretty text-muted-foreground">
              Choisissez une vidéo dans la galerie de votre téléphone, quel que soit son format vidéo · 50 Mio maximum.
              Prévisualisez-la avant de confirmer son envoi ; une connexion est nécessaire pour la synchroniser.
            </p>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(event) => {
                selectVideo(event.target.files?.[0]);
                event.currentTarget.value = '';
              }}
            />
            <Button type="button" variant="outline" onClick={() => videoInputRef.current?.click()} disabled={videoUploading}>
              Choisir une vidéo depuis la galerie
            </Button>
            {videoError && <p role="alert" className="text-sm text-destructive">{videoError}</p>}
            {videoFile && videoPreviewUrl ? (
              <div className="space-y-3">
                <video
                  src={videoPreviewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[9/16] w-full max-w-56 rounded-md border border-border bg-black"
                />
                <p className="text-xs text-muted-foreground">{videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(1)} Mio</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={videoUploading}
                    onClick={() => {
                      if (!videoConfirmed) {
                        setVideoConfirmed(true);
                        if (isOnline) void uploadConfirmedVideo();
                        else toast.info('Vidéo conservée en attente ; son envoi reprendra dès la reconnexion.');
                      } else if (isOnline) {
                        void uploadConfirmedVideo();
                      }
                    }}
                  >
                    {videoUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {videoUploading
                      ? 'Envoi…'
                      : videoConfirmed && !isOnline
                        ? 'En attente de réseau…'
                        : videoConfirmed
                          ? 'Réessayer l’envoi'
                          : 'Confirmer la vidéo et l’envoyer'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setVideoFile(null);
                      setVideoPreviewUrl('');
                      setVideoConfirmed(false);
                      setVideoError(null);
                    }}
                  >
                    Annuler la sélection
                  </Button>
                </div>
                {!isOnline && <p role="status" className="text-xs text-muted-foreground">Hors ligne : la vidéo attendra votre confirmation puis le retour du réseau.</p>}
              </div>
            ) : form.videoUrl.trim() ? (
              <div className="space-y-2">
                <video
                  src={form.videoUrl.trim()}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[9/16] w-full max-w-56 rounded-md border border-border bg-black"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => update('videoUrl', '')} className="gap-2">
                  <Trash2 className="h-4 w-4" />
                  Retirer la vidéo
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Localisation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>Ville *</Label>
                <Select
                  value={form.city || 'none'}
                  onValueChange={(value) => {
                    update('city', value === 'none' ? '' : value);
                    update('district', '');
                  }}
                >
                  <SelectTrigger className={errors.city ? 'border-destructive' : undefined}>
                    <SelectValue placeholder="Choisir une ville" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non précisée</SelectItem>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.name}>
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.city && <p className="text-xs text-destructive">{errors.city}</p>}
              </div>

              <div className="min-w-0 space-y-2">
                <Label>Quartier</Label>
                <Select
                  value={form.district || 'none'}
                  onValueChange={(value) => update('district', value === 'none' ? '' : value)}
                  disabled={!form.city || districts.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={form.city ? 'Choisir un quartier' : 'Choisissez d’abord une ville'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non précisé</SelectItem>
                    {districts.map((district) => (
                      <SelectItem key={district.id} value={district.name}>
                        {district.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="listing-street">Nom de la ruelle</Label>
                <Input
                  id="listing-street"
                  value={form.street}
                  onChange={(event) => update('street', event.target.value)}
                  placeholder="Ex. ruelle des Manguiers"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="listing-address">Adresse</Label>
                <Input
                  id="listing-address"
                  value={form.address}
                  onChange={(event) => update('address', event.target.value)}
                  placeholder="Ex. 12 avenue de la Paix"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="listing-lat">Latitude</Label>
                <Input
                  id="listing-lat"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={form.latitude}
                  onChange={(event) => update('latitude', event.target.value)}
                  placeholder="-4.2634"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="listing-lng">Longitude</Label>
                <Input
                  id="listing-lng"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={form.longitude}
                  onChange={(event) => update('longitude', event.target.value)}
                  placeholder="15.2429"
                />
              </div>
            </div>
            <p className="text-[11px] text-pretty text-muted-foreground">
              Coordonnées issues de Google Maps (clic droit sur le lieu → « Copier les coordonnées »).
            </p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Contact</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="listing-phone">Téléphone</Label>
              <Input
                id="listing-phone"
                value={form.phone}
                onChange={(event) => update('phone', event.target.value)}
                placeholder="+242 06 000 00 00"
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="listing-whatsapp">WhatsApp</Label>
              <Input
                id="listing-whatsapp"
                value={form.whatsapp}
                onChange={(event) => update('whatsapp', event.target.value)}
                placeholder="+242 06 000 00 00"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tarifs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              {priceFields.map((field) => (
                <div key={field.key} className="min-w-0 space-y-2">
                  <Label htmlFor={`listing-${field.key}`}>{field.label}</Label>
                  <Input
                    id={`listing-${field.key}`}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={String(form[field.key])}
                    onChange={(event) => update(field.key, event.target.value)}
                    placeholder="0"
                  />
                </div>
              ))}
              <div className="min-w-0 space-y-2">
                <Label>Devise</Label>
                <Select value={form.currency} onValueChange={(value) => update('currency', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Devise" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="XOF">XOF</SelectItem>
                    <SelectItem value="XAF">XAF</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {errors.price ? (
              <p className="text-xs text-destructive">{errors.price}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Tous les tarifs sont facultatifs, mais au moins un doit être renseigné.
              </p>
            )}
          </CardContent>
        </Card>

        {isLodging && (
          <Card className="border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Hébergement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-bedrooms">Chambres</Label>
                  <Input
                    id="listing-bedrooms"
                    type="number"
                    min="0"
                    value={form.bedrooms}
                    onChange={(event) => update('bedrooms', event.target.value)}
                    placeholder="2"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-bathrooms">Salles de bains</Label>
                  <Input
                    id="listing-bathrooms"
                    type="number"
                    min="0"
                    value={form.bathrooms}
                    onChange={(event) => update('bathrooms', event.target.value)}
                    placeholder="1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Équipements</Label>
                <ChipGroup
                  options={AMENITY_OPTIONS}
                  selected={form.amenities}
                  onToggle={(option) => toggleIn('amenities', option)}
                />
              </div>

              <div className="space-y-2">
                <Label>Services</Label>
                <ChipGroup
                  options={SERVICE_OPTIONS}
                  selected={form.services}
                  onToggle={(option) => toggleIn('services', option)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="listing-conditions">Conditions de location</Label>
                <Textarea
                  id="listing-conditions"
                  value={form.conditions}
                  onChange={(event) => update('conditions', event.target.value)}
                  rows={3}
                  placeholder="Ex. Caution d'un mois, arrivée à partir de 14h, départ avant 11h."
                />
              </div>
            </CardContent>
          </Card>
        )}

        {isRestaurant && (
          <Card className="border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Restauration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-hours">Horaires d'ouverture</Label>
                  <Input
                    id="listing-hours"
                    value={form.openingHours}
                    onChange={(event) => update('openingHours', event.target.value)}
                    placeholder="Ex. Tous les jours de 11h à 23h"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-seats">Nombre de couverts</Label>
                  <Input
                    id="listing-seats"
                    type="number"
                    min="0"
                    value={form.seats}
                    onChange={(event) => update('seats', event.target.value)}
                    placeholder="40"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Menu</p>
                    <p className="text-[11px] text-muted-foreground">
                      {isEdit
                        ? 'Les plats sont enregistrés avec l’annonce.'
                        : 'Les plats seront créés en même temps que l’annonce.'}
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={openAddDish}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Ajouter un plat
                  </Button>
                </div>

                {dishDrafts.length === 0 ? (
                  <EmptyState
                    title="Aucun plat au menu"
                    description="Ajoutez vos plats, boissons et desserts pour donner envie à vos clients."
                    icon={UtensilsCrossed}
                    action={
                      <Button type="button" size="sm" onClick={openAddDish}>
                        Ajouter un plat
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {dishDrafts.map((dish, index) => (
                      <li key={dish.id ?? `draft-${index}`} className="flex items-center gap-3 p-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
                          {dish.imageUrl ? (
                            <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <UtensilsCrossed className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{dish.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {dish.category || 'Sans catégorie'} · {dish.price} {form.currency}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button type="button" variant="ghost" size="icon" onClick={() => openEditDish(index)}>
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="sr-only">Modifier le plat</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => removeDishDraft(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="sr-only">Supprimer le plat</span>
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {isCarRental && (
          <Card className="border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Véhicule</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-brand">Marque</Label>
                  <Input
                    id="listing-brand"
                    value={form.vehicleBrand}
                    onChange={(event) => update('vehicleBrand', event.target.value)}
                    placeholder="Ex. Toyota"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-model">Modèle</Label>
                  <Input
                    id="listing-model"
                    value={form.vehicleModel}
                    onChange={(event) => update('vehicleModel', event.target.value)}
                    placeholder="Ex. Corolla"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-year">Année</Label>
                  <Input
                    id="listing-year"
                    type="number"
                    min="1950"
                    max="2100"
                    value={form.vehicleYear}
                    onChange={(event) => update('vehicleYear', event.target.value)}
                    placeholder="2022"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-seats-car">Places</Label>
                  <Input
                    id="listing-seats-car"
                    type="number"
                    min="1"
                    value={form.seats}
                    onChange={(event) => update('seats', event.target.value)}
                    placeholder="5"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label>Transmission</Label>
                  <Select
                    value={form.transmission || 'none'}
                    onValueChange={(value) => update('transmission', value === 'none' ? '' : value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Non précisée</SelectItem>
                      {TRANSMISSION_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Avec chauffeur</p>
                  <p className="text-[11px] text-muted-foreground">Proposez la location avec un conducteur.</p>
                </div>
                <Switch
                  checked={form.withDriver}
                  onCheckedChange={(checked) => update('withDriver', checked)}
                  aria-label="Location avec chauffeur"
                />
              </div>

              {form.withDriver && (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="listing-driver-price">Prix avec chauffeur (par jour)</Label>
                  <Input
                    id="listing-driver-price"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={form.driverPrice}
                    onChange={(event) => update('driverPrice', event.target.value)}
                    placeholder="0"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Ce supplément est ajouté aux conditions de location de l'annonce.
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="listing-conditions-car">Conditions de location</Label>
                <Textarea
                  id="listing-conditions-car"
                  value={form.conditions}
                  onChange={(event) => update('conditions', event.target.value)}
                  rows={3}
                  placeholder="Ex. Permis de plus de 2 ans, caution, kilométrage inclus."
                />
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Publication</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Soumettre l'annonce à la validation</p>
                <p className="text-[11px] text-pretty text-muted-foreground">
                  Une annonce validée devient visible publiquement. Désactivez pour conserver un brouillon.
                </p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) => update('isActive', checked)}
                aria-label="Soumettre l'annonce à la validation"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <Badge className="bg-muted text-muted-foreground">Catégorie : {CATEGORY_LABEL[form.category]}</Badge>
              <span>{images.length} photo(s)</span>
              {isRestaurant && <span>· {dishDrafts.length} plat(s)</span>}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2 md:flex-row md:justify-end">
          <Button asChild variant="outline">
            <Link to="/pro/listings">Annuler</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : "Publier l'annonce"}
          </Button>
        </div>
      </form>

      <Dialog open={dishDialogOpen} onOpenChange={setDishDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dishIndex === null ? 'Ajouter un plat' : 'Modifier le plat'}</DialogTitle>
            <DialogDescription className="text-pretty">
              Renseignez le nom, la catégorie et le prix du plat. La photo est facultative.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="dish-name">Nom du plat *</Label>
              <Input
                id="dish-name"
                value={dishForm.name}
                onChange={(event) => setDishForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Ex. Poulet braisé"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="dish-category">Catégorie</Label>
                <Input
                  id="dish-category"
                  value={dishForm.category}
                  onChange={(event) => setDishForm((current) => ({ ...current, category: event.target.value }))}
                  placeholder="Ex. Plats principaux"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="dish-price">Prix *</Label>
                <Input
                  id="dish-price"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={dishForm.price}
                  onChange={(event) => setDishForm((current) => ({ ...current, price: event.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dish-description">Description</Label>
              <Textarea
                id="dish-description"
                value={dishForm.description}
                onChange={(event) => setDishForm((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                placeholder="Ingrédients, accompagnement, allergènes…"
              />
            </div>
            <div className="space-y-2">
              <Label>Photo du plat</Label>
              <ImageUploader
                userId={user?.id ?? ''}
                images={dishForm.imageUrl ? [dishForm.imageUrl] : []}
                onChange={(next) => { dirtyRef.current = true; draftRevisionRef.current += 1; setDishForm((current) => ({ ...current, imageUrl: next[0] ?? '' })); }}
                max={1}
              />
            </div>
            {dishError && <p className="text-xs text-destructive">{dishError}</p>}
          </div>

          <DialogFooter className="flex-col gap-2 md:flex-row">
            <Button type="button" variant="outline" onClick={() => setDishDialogOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={saveDishDraft}>
              {dishIndex === null ? 'Ajouter au menu' : 'Enregistrer le plat'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
