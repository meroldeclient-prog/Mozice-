import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Gauge,
  ImageOff,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  PlayCircle,
  SearchX,
  Send,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import PageMeta from '@/components/common/PageMeta';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { ImageLightbox } from '@/components/public/ImageLightbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { CATEGORY_LABEL, CATEGORY_PATH } from '@/lib/constants';
import {
  formatCurrency,
  formatDate,
  mapsDirectionsEmbedUrl,
  mapsEmbedUrl,
  primaryPrice,
  whatsappLink,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { createReview, fetchListingDetail, startConversation, trackListingEvent } from '@/services/api';
import type { Dish, ListingDetail } from '@/types/types';

const PRICE_FIELDS = [
  { key: 'price_hour', label: 'Par heure' },
  { key: 'price_day', label: 'Par jour' },
  { key: 'price_night', label: 'Par nuit' },
  { key: 'price_week', label: 'Par semaine' },
  { key: 'price_month', label: 'Par mois' },
  { key: 'price_sejour', label: 'Par séjour' },
] as const;

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('flex items-center gap-0.5', className)} aria-label={`Note ${value.toFixed(1)} sur 5`}>
      {[1, 2, 3, 4, 5].map((index) => (
        <Star
          key={index}
          className={cn(
            'h-3.5 w-3.5',
            index <= Math.round(value) ? 'fill-warning text-warning' : 'text-muted-foreground/40',
          )}
        />
      ))}
    </span>
  );
}

function RatingInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Votre note">
      {[1, 2, 3, 4, 5].map((index) => (
        <button
          key={index}
          type="button"
          onClick={() => onChange(index)}
          aria-label={`${index} étoile${index > 1 ? 's' : ''}`}
          aria-pressed={value === index}
          className="flex h-11 w-11 items-center justify-center rounded-md transition-colors hover:bg-muted"
        >
          <Star className={cn('h-5 w-5', index <= value ? 'fill-warning text-warning' : 'text-muted-foreground')} />
        </button>
      ))}
    </div>
  );
}

function InfoTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/40 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}

function TextRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-sm text-pretty">{value}</p>
      </div>
    </div>
  );
}

function ChipList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant="secondary" className="rounded-md px-2.5 py-1 text-xs font-normal">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function MenuBlock({ dishes, currency }: { dishes: Dish[]; currency: string }) {
  const groups = useMemo(() => {
    const map = new Map<string, Dish[]>();
    dishes.forEach((dish) => {
      const key = dish.category?.trim() || 'Autres';
      const list = map.get(key) ?? [];
      list.push(dish);
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [dishes]);

  if (dishes.length === 0) {
    return <p className="text-sm text-muted-foreground">Le menu n’est pas encore renseigné par l’établissement.</p>;
  }

  return (
    <div className="space-y-5">
      {groups.map(([category, items]) => (
        <div key={category}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{category}</h4>
          <ul className="mt-2 divide-y divide-border">
            {items.map((dish) => (
              <li key={dish.id} className="flex items-start gap-3 py-3">
                {dish.image_url && (
                  <img
                    src={dish.image_url}
                    alt={dish.name}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{dish.name}</p>
                  {dish.description && (
                    <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{dish.description}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold text-primary">
                  {formatCurrency(dish.price, currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function StayBlock({ listing }: { listing: ListingDetail }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <InfoTile icon={BedDouble} label="Chambres" value={listing.bedrooms ? String(listing.bedrooms) : '—'} />
        <InfoTile icon={Bath} label="Salles de bain" value={listing.bathrooms ? String(listing.bathrooms) : '—'} />
      </div>
      {listing.conditions && <TextRow icon={FileText} label="Conditions" value={listing.conditions} />}
      {listing.opening_hours && <TextRow icon={Clock} label="Horaires d’ouverture" value={listing.opening_hours} />}
    </div>
  );
}

function CarBlock({ listing }: { listing: ListingDetail }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <InfoTile icon={Car} label="Marque" value={listing.vehicle_brand ?? '—'} />
        <InfoTile icon={Car} label="Modèle" value={listing.vehicle_model ?? '—'} />
        <InfoTile icon={Calendar} label="Année" value={listing.vehicle_year ? String(listing.vehicle_year) : '—'} />
        <InfoTile icon={Users} label="Places" value={listing.seats ? String(listing.seats) : '—'} />
        <InfoTile icon={Gauge} label="Transmission" value={listing.transmission ?? '—'} />
        <InfoTile icon={UserCheck} label="Avec chauffeur" value={listing.with_driver ? 'Oui' : 'Non'} />
      </div>
      {listing.conditions && <TextRow icon={FileText} label="Conditions de location" value={listing.conditions} />}
    </div>
  );
}

function PriceGrid({ listing }: { listing: ListingDetail }) {
  const rows = PRICE_FIELDS.filter((field) => listing[field.key] !== null && listing[field.key] !== undefined);
  if (rows.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold">Tarifs</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {rows.map((field) => (
          <div key={field.key} className="rounded-md border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground">{field.label}</p>
            <p className="tabular mt-0.5 text-sm font-semibold">
              {formatCurrency(listing[field.key], listing.currency)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Gallery({ images, title, onOpen }: { images: string[]; title: string; onOpen: (index: number) => void }) {
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted text-sm text-muted-foreground">
        <ImageOff className="h-6 w-6" />
        Photos à venir
      </div>
    );
  }

  const [main, ...rest] = images;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onOpen(0)}
        onDoubleClick={() => onOpen(0)}
        className="block w-full overflow-hidden rounded-lg border border-border bg-muted"
        aria-label="Agrandir la photo principale"
      >
        <img
          src={main}
          alt={title}
          className="aspect-[16/10] w-full object-cover transition-transform duration-500 hover:scale-[1.01] md:aspect-[21/9]"
        />
      </button>
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {rest.slice(0, 4).map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => onOpen(index + 1)}
              onDoubleClick={() => onOpen(index + 1)}
              className="overflow-hidden rounded-md border border-border bg-muted"
              aria-label={`Agrandir la photo ${index + 2}`}
            >
              <img
                src={url}
                alt={`${title} — photo ${index + 2}`}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [lightbox, setLightbox] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewName, setReviewName] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState<{ lat: number; lng: number } | string | null>(null);
  const [manualOrigin, setManualOrigin] = useState('');
  const [manualOpen, setManualOpen] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const data = await fetchListingDetail(id);
        if (!data) {
          setListing(null);
          setNotFound(true);
          return;
        }
        setListing(data);
      } catch (loadError) {
        setError((loadError as Error).message || 'Le chargement de l’annonce a échoué.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (id) void trackListingEvent(id, 'listing_view');
  }, [id]);

  const images = useMemo(() => (listing ? listing.images.map((image) => image.url) : []), [listing]);

  const clientName = useMemo(() => {
    const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
    return fullName || user?.email || 'Client Mozice';
  }, [profile, user]);

  const handleSendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !listing || !message.trim()) return;
    setSending(true);
    try {
      await startConversation({
        listingId: listing.id,
        businessId: listing.business_id,
        ownerId: listing.owner_id,
        clientId: user.id,
        clientName,
        clientEmail: user.email ?? undefined,
        clientPhone: profile?.phone ?? undefined,
        firstMessage: message.trim(),
      });
      setMessage('');
      toast.success('Votre message a été envoyé au professionnel.');
    } catch (sendError) {
      toast.error((sendError as Error).message || 'L’envoi du message a échoué.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!listing) return;
    const authorName = (user ? clientName : reviewName).trim();
    if (authorName.length < 2) {
      toast.error('Indiquez votre nom (2 caractères minimum).');
      return;
    }
    if (reviewComment.trim().length < 5) {
      toast.error('Votre commentaire est trop court (5 caractères minimum).');
      return;
    }
    setSubmittingReview(true);
    try {
      const result = await createReview({
        listingId: listing.id,
        authorId: user?.id ?? null,
        authorName,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      setReviewRating(5);
      toast.success(
        result.published
          ? 'Merci, votre avis a été publié.'
          : 'Merci, votre avis sera publié après validation par l’équipe Mozice.',
      );
      await load(true);
    } catch (reviewError) {
      toast.error((reviewError as Error).message || 'La publication de votre avis a échoué.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDirections = () => {
    if (!listing) return;
    if (routeOrigin) {
      setRouteOrigin(null);
      setManualOpen(false);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setManualOpen(true);
      toast.info('Indiquez votre point de départ pour afficher l’itinéraire.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setManualOpen(false);
        setRouteOrigin({ lat: position.coords.latitude, lng: position.coords.longitude });
        toast.success('Itinéraire affiché sur la carte.');
      },
      () => {
        setLocating(false);
        setManualOpen(true);
        toast.info('Localisation refusée : saisissez votre point de départ ci-dessous.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleManualRoute = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = manualOrigin.trim();
    if (value.length < 3) {
      toast.error('Indiquez un point de départ valide.');
      return;
    }
    setRouteOrigin(value);
    setManualOpen(false);
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="mt-4 h-8 w-3/4" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <Skeleton className="mt-5 aspect-[16/10] w-full rounded-lg md:aspect-[21/9]" />
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-3 md:col-span-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-10/12" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
        <EmptyState
          title="Annonce introuvable"
          description="Cette annonce n’existe plus ou n’est pas encore publiée."
          icon={SearchX}
          action={
            <Button asChild>
              <Link to="/">Retour à l’accueil</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
        <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">
            Impossible de charger cette annonce. {error ?? 'Veuillez réessayer.'}
          </p>
          <Button variant="outline" onClick={() => void load()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  const price = primaryPrice(listing);
  const phone = listing.phone ?? listing.business?.phone ?? null;
  const whatsapp = listing.whatsapp ?? listing.business?.whatsapp ?? null;
  const locationText =
    [listing.district, listing.city].filter(Boolean).join(', ') || 'Localisation à confirmer';
  const addressText =
    listing.address ??
    ([listing.street, listing.district, listing.city].filter(Boolean).join(', ') || 'Adresse communiquée sur demande');
  const mapQuery =
    [listing.address, listing.district, listing.city].filter(Boolean).join(', ') || listing.title;

  const seoTitle = `${listing.title} — ${CATEGORY_LABEL[listing.category]} à ${locationText} | Mozice`;
  const seoDescription =
    (listing.description ?? '').replace(/\s+/g, ' ').trim().slice(0, 155) ||
    `Découvrez ${listing.title} sur Mozice : photos, tarifs, avis et contact direct du professionnel.`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <PageMeta title={seoTitle} description={seoDescription} />
      <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Accueil
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <Link to={CATEGORY_PATH[listing.category]} className="hover:text-foreground">
          {CATEGORY_LABEL[listing.category]}
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span className="min-w-0 truncate text-foreground">{listing.title}</span>
      </nav>

      <div className="mt-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-balance md:text-3xl">{listing.title}</h1>
          {listing.is_verified && (
            <Badge className="shrink-0 gap-1 bg-primary/10 text-primary">
              <BadgeCheck className="h-3.5 w-3.5" />
              Vérifié
            </Badge>
          )}
          {listing.is_sponsored && (
            <Badge variant="secondary" className="shrink-0">
              Sponsorisé
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-warning text-warning" />
            <span className="font-semibold text-foreground">{listing.rating_avg.toFixed(1)}</span>
            <span>({listing.reviews_count} avis)</span>
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{locationText}</span>
          </span>
          <span className="flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {listing.views_count} vues
          </span>
          {price.amount !== null && (
            <span className="font-semibold text-primary">
              {formatCurrency(price.amount, listing.currency)}
              <span className="font-normal text-muted-foreground"> {price.unit}</span>
            </span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <Gallery images={images} title={listing.title} onOpen={(index) => setLightbox(index)} />
      </div>

      {listing.video_url && (
        <section className="mt-4 overflow-hidden rounded-lg border border-border bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 md:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <PlayCircle className="h-5 w-5 shrink-0 text-primary" />
              Vidéo de présentation
            </h2>
            <Badge variant="secondary" className="shrink-0">
              Vidéo
            </Badge>
          </div>
          <video
            src={listing.video_url}
            poster={images[0]}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full border-t border-border bg-black"
          >
            Votre navigateur ne prend pas en charge la lecture vidéo.
          </video>
        </section>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="min-w-0 space-y-6 md:col-span-2">
          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <h2 className="text-lg font-bold">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-pretty text-muted-foreground">
              {listing.description?.trim() || 'Le professionnel n’a pas encore ajouté de description.'}
            </p>

            <div className="mt-5 space-y-4">
              <ChipList title="Équipements" items={listing.amenities ?? []} />
              <ChipList title="Services" items={listing.services ?? []} />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <h2 className="text-lg font-bold">
              {listing.category === 'restaurant'
                ? 'Le menu'
                : listing.category === 'car_rental'
                  ? 'Le véhicule'
                  : 'L’hébergement'}
            </h2>
            <div className="mt-3">
              {listing.category === 'restaurant' ? (
                <MenuBlock dishes={listing.dishes} currency={listing.currency} />
              ) : listing.category === 'car_rental' ? (
                <CarBlock listing={listing} />
              ) : (
                <StayBlock listing={listing} />
              )}
            </div>
            <Separator className="my-5" />
            <PriceGrid listing={listing} />
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
            <div className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between md:p-6">
              <div className="min-w-0">
                <h2 className="text-lg font-bold">Localisation</h2>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-pretty text-muted-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0">{addressText}</span>
                </p>
              </div>
              <Button
                type="button"
                onClick={handleDirections}
                disabled={locating}
                variant={routeOrigin ? 'outline' : 'default'}
                className="min-h-11 shrink-0 gap-2"
              >
                {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                {locating ? 'Localisation…' : routeOrigin ? 'Masquer l’itinéraire' : 'Itinéraire'}
              </Button>
            </div>
            {routeOrigin && (
              <p className="flex items-center gap-1.5 border-t border-border bg-primary/5 px-4 py-2 text-xs font-medium text-primary md:px-6">
                <Navigation className="h-3.5 w-3.5 shrink-0" />
                Itinéraire calculé depuis votre position jusqu’à l’établissement.
              </p>
            )}
            {manualOpen && !routeOrigin && (
              <form
                onSubmit={handleManualRoute}
                className="flex flex-col gap-2 border-t border-border bg-muted/40 p-4 md:flex-row md:items-center md:px-6"
              >
                <Input
                  value={manualOrigin}
                  onChange={(event) => setManualOrigin(event.target.value)}
                  placeholder="Votre point de départ (ex. Aéroport de Maya-Maya)"
                  aria-label="Point de départ"
                  className="min-h-11 bg-card"
                />
                <Button type="submit" className="min-h-11 shrink-0">
                  Afficher l’itinéraire
                </Button>
              </form>
            )}
            <iframe
              key={routeOrigin ? 'route' : 'place'}
              title={`Carte — ${listing.title}`}
              src={
                routeOrigin
                  ? mapsDirectionsEmbedUrl(routeOrigin, {
                      lat: listing.latitude,
                      lng: listing.longitude,
                      query: mapQuery,
                    })
                  : mapsEmbedUrl(listing.latitude, listing.longitude, mapQuery)
              }
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full border-t border-border md:h-80"
            />
          </section>

          <section className="rounded-lg border border-border bg-card p-4 shadow-card md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Avis clients</h2>
              <div className="flex items-center gap-2">
                <Stars value={listing.rating_avg} />
                <span className="text-sm font-semibold">{listing.rating_avg.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">({listing.reviews_count} avis)</span>
              </div>
            </div>

            {listing.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Aucun avis pour le moment. Soyez le premier à partager votre expérience.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {listing.reviews.map((review) => (
                  <li key={review.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-semibold">{review.author_name}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatDate(review.created_at)}</span>
                    </div>
                    <Stars value={review.rating} className="mt-1" />
                    {review.comment && (
                      <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{review.comment}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <Separator className="my-4" />

            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Laisser un avis</h3>
                <span className="text-xs text-muted-foreground">Sans compte, en 30 secondes</span>
              </div>
              {!user && (
                <div>
                  <Label htmlFor="review-name" className="mb-1 block text-xs text-muted-foreground">
                    Votre nom
                  </Label>
                  <Input
                    id="review-name"
                    value={reviewName}
                    onChange={(event) => setReviewName(event.target.value)}
                    placeholder="Ex. Marie K."
                    maxLength={60}
                    autoComplete="name"
                    className="min-h-11"
                  />
                </div>
              )}
              <div>
                <Label className="mb-1 block text-xs text-muted-foreground">Votre note</Label>
                <RatingInput value={reviewRating} onChange={setReviewRating} />
              </div>
              <div>
                <Label htmlFor="review-comment" className="mb-1 block text-xs text-muted-foreground">
                  Votre commentaire
                </Label>
                <Textarea
                  id="review-comment"
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  rows={3}
                  placeholder="Partagez votre expérience…"
                  className="resize-none"
                />
              </div>
              <Button type="submit" disabled={submittingReview} className="min-h-12 gap-2">
                {submittingReview ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                Publier mon avis
              </Button>
            </form>
          </section>
        </div>

        <aside className="min-w-0 md:col-span-1">
          <div className="space-y-4 md:sticky md:top-20">
            <Card className="border-border bg-card shadow-card">
              <CardContent className="p-4 md:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">À partir de</p>
                    <p className="text-xl font-bold text-primary md:text-2xl">
                      {price.amount !== null ? formatCurrency(price.amount, listing.currency) : 'Prix sur demande'}
                      {price.amount !== null && (
                        <span className="text-xs font-normal text-muted-foreground"> {price.unit}</span>
                      )}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {CATEGORY_LABEL[listing.category]}
                  </Badge>
                </div>

                <div className="mt-4 space-y-2">
                  {phone && (
                    <Button asChild className="min-h-12 w-full gap-2">
                      <a href={`tel:${phone}`} onClick={() => void trackListingEvent(listing.id, 'phone_click')}>
                        <Phone className="h-4 w-4" />
                        Appeler
                      </a>
                    </Button>
                  )}
                  {whatsapp && (
                    <Button asChild variant="outline" className="min-h-12 w-full gap-2">
                      <a
                        href={whatsappLink(whatsapp, `Bonjour, je suis intéressé par « ${listing.title} » sur Mozice.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void trackListingEvent(listing.id, 'whatsapp_click')}
                      >
                        <WhatsAppIcon className="h-5 w-5" />
                        WhatsApp
                      </a>
                    </Button>
                  )}
                  {!phone && !whatsapp && (
                    <p className="rounded-md bg-muted px-3 py-2 text-xs text-pretty text-muted-foreground">
                      Ce professionnel n’a pas publié de numéro. Utilisez la messagerie ci-dessous.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-md bg-muted/60 p-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 text-xs">
                    <p className="truncate font-medium text-foreground">
                      {listing.business?.name ?? 'Professionnel Mozice'}
                    </p>
                    <p className="mt-0.5 text-pretty text-muted-foreground">{addressText}</p>
                  </div>
                </div>

                <Separator className="my-4" />

                {user ? (
                  <form onSubmit={handleSendMessage} className="space-y-2">
                    <Label htmlFor="contact-message" className="text-xs text-muted-foreground">
                      Votre message
                    </Label>
                    <Textarea
                      id="contact-message"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      rows={3}
                      placeholder="Bonjour, je souhaite connaître les disponibilités…"
                      className="resize-none"
                    />
                    <Button
                      type="submit"
                      disabled={sending || !message.trim()}
                      className="min-h-12 w-full gap-2"
                    >
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Envoyer un message
                    </Button>
                  </form>
                ) : (
                  <Button asChild className="min-h-12 w-full">
                    <Link to="/login">Connectez-vous pour envoyer un message</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>

      <ImageLightbox
        images={images}
        title={listing.title}
        index={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={setLightbox}
      />
    </div>
  );
}
