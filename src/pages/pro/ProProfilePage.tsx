import { Building2, Loader2, MapPin, Save } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/common/ImageUploader';
import { GeolocationPicker } from '@/components/common/GeolocationPicker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { ACCOUNT_TYPES, CATEGORY_LABEL } from '@/lib/constants';
import { createBusiness, fetchCities, fetchDistricts, fetchMyBusiness, updateBusiness } from '@/services/api';
import type { AccountType, Business } from '@/types/types';

interface FormState {
  name: string;
  description: string;
  address: string;
  city: string;
  district: string;
  street: string;
  phone: string;
  whatsapp: string;
  latitude: string;
  longitude: string;
  openingHours: string;
  accountType: AccountType;
  logoUrl: string;
  bannerUrl: string;
}

type DraftStatus = 'idle' | 'local' | 'offline' | 'syncing' | 'saved' | 'error';

interface StoredProfileDraft {
  form: FormState;
  coordinatesConfirmed: boolean;
  savedAt: number;
  path: string;
  stage: 'profile';
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  address: '',
  city: '',
  district: '',
  street: '',
  phone: '',
  whatsapp: '',
  latitude: '',
  longitude: '',
  openingHours: '',
  accountType: 'hotel',
  logoUrl: '',
  bannerUrl: '',
};

function toForm(business: Business): FormState {
  return {
    name: business.name ?? '',
    description: business.description ?? '',
    address: business.address ?? '',
    city: business.city ?? '',
    district: business.district ?? '',
    street: business.street ?? '',
    phone: business.phone ?? '',
    whatsapp: business.whatsapp ?? '',
    latitude: business.latitude === null ? '' : String(business.latitude),
    longitude: business.longitude === null ? '' : String(business.longitude),
    openingHours: business.opening_hours ?? '',
    accountType: business.account_type,
    logoUrl: business.logo_url ?? '',
    bannerUrl: business.banner_url ?? '',
  };
}

export default function ProProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [cities, setCities] = useState<{ id: string; name: string; country: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [coordinatesConfirmed, setCoordinatesConfirmed] = useState(false);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>('idle');
  const [isDirty, setIsDirty] = useState(false);
  const formRef = useRef(form);
  const businessRef = useRef<Business | null>(null);
  const coordinatesConfirmedRef = useRef(false);
  const dirtyRef = useRef(false);
  const versionRef = useRef(0);
  const syncInProgressRef = useRef(false);
  const syncDraftRef = useRef<() => void>(() => undefined);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [biz, cityRows] = await Promise.all([fetchMyBusiness(user.id), fetchCities()]);
      setCities(Array.isArray(cityRows) ? cityRows : []);
      setBusiness(biz);
      businessRef.current = biz;
      const serverForm = biz
        ? toForm(biz)
        : {
          ...EMPTY_FORM,
          accountType: profile?.account_type ?? 'hotel',
          phone: profile?.phone ?? '',
          city: profile?.city ?? '',
        };
      let restoredForm = serverForm;
      let restored = false;
      const draftKey = `mozice:pro-profile-draft:${user.id}`;
      try {
        const rawDraft = localStorage.getItem(draftKey);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft) as StoredProfileDraft;
          const serverTime = biz ? new Date(biz.updated_at).getTime() : 0;
          if (draft.path === '/pro/profile' && draft.stage === 'profile' && draft.form && Number.isFinite(draft.savedAt) && draft.savedAt > serverTime) {
            restoredForm = { ...serverForm, ...draft.form };
            coordinatesConfirmedRef.current = Boolean(draft.coordinatesConfirmed);
            setCoordinatesConfirmed(coordinatesConfirmedRef.current);
            restored = true;
          } else {
            localStorage.removeItem(draftKey);
          }
        }
      } catch {
        localStorage.removeItem(draftKey);
      }
      formRef.current = restoredForm;
      setForm(restoredForm);
      dirtyRef.current = restored;
      setIsDirty(restored);
      if (!restored) {
        coordinatesConfirmedRef.current = Boolean(biz?.latitude !== null && biz?.latitude !== undefined && biz?.longitude !== null && biz?.longitude !== undefined);
        setCoordinatesConfirmed(coordinatesConfirmedRef.current);
      } else {
        setDraftStatus(navigator.onLine ? 'local' : 'offline');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user, profile?.account_type, profile?.phone, profile?.city]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const persistLocalDraft = (next: FormState, confirmed: boolean) => {
    if (!user) return;
    try {
      const draft: StoredProfileDraft = {
        form: next,
        coordinatesConfirmed: confirmed,
        savedAt: Date.now(),
        path: '/pro/profile',
        stage: 'profile',
      };
      localStorage.setItem(`mozice:pro-profile-draft:${user.id}`, JSON.stringify(draft));
      setDraftStatus(navigator.onLine ? 'local' : 'offline');
    } catch {
      setDraftStatus('error');
    }
  };

  const markChanged = (next: FormState, confirmed = coordinatesConfirmedRef.current) => {
    versionRef.current += 1;
    formRef.current = next;
    dirtyRef.current = true;
    setForm(next);
    setIsDirty(true);
    coordinatesConfirmedRef.current = confirmed;
    setCoordinatesConfirmed(confirmed);
    persistLocalDraft(next, confirmed);
  };

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    markChanged({ ...formRef.current, [key]: value });
  };

  const updateCoordinates = (latitude: string, longitude: string, confirmed: boolean) => {
    markChanged({ ...formRef.current, latitude, longitude }, confirmed);
  };

  const saveToServer = useCallback(async (manual = false): Promise<boolean> => {
    if (!user) return false;
    const snapshot = formRef.current;
    if (!snapshot.name.trim()) {
      setDraftStatus('local');
      if (manual) toast.info('Le brouillon est conservé sur cet appareil. Ajoutez le nom de l’établissement pour le synchroniser.');
      return false;
    }
    const hasLatitude = Boolean(snapshot.latitude.trim());
    const hasLongitude = Boolean(snapshot.longitude.trim());
    const latitude = hasLatitude ? Number(snapshot.latitude.replace(',', '.')) : null;
    const longitude = hasLongitude ? Number(snapshot.longitude.replace(',', '.')) : null;
    if (
      hasLatitude !== hasLongitude ||
      (hasLatitude && (!coordinatesConfirmedRef.current || !Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude! < -90 || latitude! > 90 || longitude! < -180 || longitude! > 180))
    ) {
      setDraftStatus('local');
      if (manual) toast.error('Confirmez la position sur la carte avant d’enregistrer les coordonnées.');
      return false;
    }
    if (!navigator.onLine) {
      setDraftStatus('offline');
      if (manual) toast.info('Brouillon enregistré sur cet appareil ; synchronisation dès le retour du réseau.');
      return false;
    }
    if (syncInProgressRef.current) return false;
    syncInProgressRef.current = true;
    const savedVersion = versionRef.current;
    if (manual) setSaving(true);
    setDraftStatus('syncing');
    try {
      let currentBusiness = businessRef.current;
      if (!currentBusiness) currentBusiness = await fetchMyBusiness(user.id);
      if (!currentBusiness) {
        currentBusiness = await createBusiness({
          ownerId: user.id,
          name: snapshot.name.trim(),
          accountType: snapshot.accountType,
          city: snapshot.city || undefined,
          phone: snapshot.phone.trim() || undefined,
        });
        businessRef.current = currentBusiness;
        setBusiness(currentBusiness);
      }
      const payload = {
        name: snapshot.name.trim(),
        description: snapshot.description.trim() || null,
        address: snapshot.address.trim() || null,
        city: snapshot.city || null,
        district: snapshot.district || null,
        street: snapshot.street.trim() || null,
        phone: snapshot.phone.trim() || null,
        whatsapp: snapshot.whatsapp.trim() || null,
        latitude,
        longitude,
        opening_hours: snapshot.openingHours.trim() || null,
        logo_url: snapshot.logoUrl || null,
        banner_url: snapshot.bannerUrl || null,
      };
      await updateBusiness(currentBusiness.id, payload);
      if (savedVersion === versionRef.current) {
        dirtyRef.current = false;
        setIsDirty(false);
        try {
          localStorage.removeItem(`mozice:pro-profile-draft:${user.id}`);
        } catch {
          // The server write succeeded; a storage cleanup failure must not mark it as unsaved.
        }
        setDraftStatus('saved');
        try {
          await refreshProfile();
        } catch (refreshError) {
          console.warn('Profile refresh after save failed', refreshError);
        }
        if (manual) toast.success('Profil professionnel enregistré.');
      } else {
        setDraftStatus('local');
      }
      return true;
    } catch (err) {
      setDraftStatus('error');
      if (manual) toast.error(`Enregistrement impossible : ${(err as Error).message}`);
      return false;
    } finally {
      syncInProgressRef.current = false;
      if (manual) setSaving(false);
      if (dirtyRef.current && savedVersion !== versionRef.current) {
        window.setTimeout(() => syncDraftRef.current(), 500);
      }
    }
  }, [user, refreshProfile]);

  useEffect(() => {
    syncDraftRef.current = () => { void saveToServer(); };
  }, [saveToServer]);

  useEffect(() => {
    if (!isDirty || loading) return;
    const timer = window.setTimeout(() => {
      if (navigator.onLine) void saveToServer();
      else setDraftStatus('offline');
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [form, coordinatesConfirmed, isDirty, loading, saveToServer]);

  useEffect(() => {
    const onOnline = () => syncDraftRef.current();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formRef.current.name.trim()) {
      setNameError('Le nom professionnel est obligatoire.');
      return;
    }
    setNameError(null);
    await saveToServer(true);
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const accountTypeLocked = Boolean(business) || Boolean(profile?.account_type);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Mon profil professionnel</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Ces informations apparaissent sur vos annonces et aident vos clients à vous contacter.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button type="submit" form="pro-profile-form" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
        {draftStatus === 'offline' && 'Brouillon enregistré sur cet appareil ; synchronisation en attente du réseau.'}
        {draftStatus === 'local' && 'Brouillon sauvegardé localement. Synchronisation automatique en cours…'}
        {draftStatus === 'syncing' && 'Synchronisation du profil…'}
        {draftStatus === 'saved' && 'Profil synchronisé.'}
        {draftStatus === 'error' && 'Sauvegarde locale ou synchronisation indisponible. Vos modifications restent affichées ; réessayez lorsque le réseau est disponible.'}
        {draftStatus === 'idle' && 'Vos modifications sont sauvegardées automatiquement sur cet appareil.'}
      </p>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger votre profil.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      )}

      {!business && (
        <div className="rounded-lg border border-primary/30 bg-primary/10 p-4">
          <p className="text-sm font-semibold text-balance">Votre fiche professionnelle n'existe pas encore</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">
            Remplissez le formulaire ci-dessous : la fiche sera créée automatiquement à l'enregistrement.
          </p>
        </div>
      )}

      <form id="pro-profile-form" onSubmit={handleSubmit} className="space-y-4">
        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              Identité de l'établissement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>Logo</Label>
                <ImageUploader
                  userId={user?.id ?? ''}
                  images={form.logoUrl ? [form.logoUrl] : []}
                  onChange={(images) => update('logoUrl', images[0] ?? '')}
                  max={1}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label>Bannière</Label>
                <ImageUploader
                  userId={user?.id ?? ''}
                  images={form.bannerUrl ? [form.bannerUrl] : []}
                  onChange={(images) => update('bannerUrl', images[0] ?? '')}
                  max={1}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-name">Nom professionnel *</Label>
              <Input
                id="pro-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Ex. Hôtel Brazza Riviera"
                aria-invalid={Boolean(nameError)}
                className={nameError ? 'border-destructive' : undefined}
              />
              {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-description">Description</Label>
              <Textarea
                id="pro-description"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                rows={5}
                placeholder="Présentez votre établissement, vos points forts et ce qui vous distingue."
              />
              <p className="text-[11px] text-muted-foreground">{form.description.length} caractère(s)</p>
            </div>

            <div className="space-y-2">
              <Label>Type de compte</Label>
              {accountTypeLocked ? (
                <div className="flex h-9 items-center rounded-md border border-border bg-muted px-3 text-sm text-muted-foreground">
                  {CATEGORY_LABEL[form.accountType]}
                </div>
              ) : (
                <Select value={form.accountType} onValueChange={(value) => update('accountType', value as AccountType)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir un type de compte" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="text-[11px] text-muted-foreground">
                Le type de compte détermine les catégories d'annonces disponibles. Il ne peut plus être modifié après
                la création de la fiche.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-primary" />
              Localisation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pro-address">Adresse</Label>
              <Input
                id="pro-address"
                value={form.address}
                onChange={(event) => update('address', event.target.value)}
                placeholder="Ex. 12 avenue de la Paix"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>Ville</Label>
                <Select
                  value={form.city || 'none'}
                  onValueChange={(value) => {
                    update('city', value === 'none' ? '' : value);
                    update('district', '');
                  }}
                >
                  <SelectTrigger>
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

            <div className="space-y-2">
              <Label htmlFor="pro-street">Nom de la ruelle</Label>
              <Input
                id="pro-street"
                value={form.street}
                onChange={(event) => update('street', event.target.value)}
                placeholder="Ex. ruelle des Manguiers"
              />
            </div>

            <p className="text-sm text-pretty text-muted-foreground">
              Pour obtenir une position précise, rendez-vous dans votre établissement et autorisez l’accès à la position
              de votre téléphone. Vérifiez le repère sur la carte, puis confirmez-le avant l’enregistrement.
            </p>
            <GeolocationPicker
              latitude={form.latitude}
              longitude={form.longitude}
              confirmed={coordinatesConfirmed}
              query={[form.name, form.address, form.street, form.district, form.city].filter(Boolean).join(', ')}
              onChange={updateCoordinates}
            />
          </CardContent>
        </Card>

        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Contact et horaires</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-phone">Téléphone</Label>
                <Input
                  id="pro-phone"
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  placeholder="+242 06 000 00 00"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pro-whatsapp">WhatsApp</Label>
                <Input
                  id="pro-whatsapp"
                  value={form.whatsapp}
                  onChange={(event) => update('whatsapp', event.target.value)}
                  placeholder="+242 06 000 00 00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pro-hours">Horaires d'ouverture</Label>
              <Textarea
                id="pro-hours"
                value={form.openingHours}
                onChange={(event) => update('openingHours', event.target.value)}
                rows={3}
                placeholder="Ex. Lundi au samedi : 08h00 – 20h00 · Dimanche : 10h00 – 16h00"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </Button>
        </div>
      </form>
    </div>
  );
}
