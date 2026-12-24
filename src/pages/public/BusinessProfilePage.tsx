import { BadgeCheck, Building2, Clock3, ImageOff, MapPin, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import PageMeta from '@/components/common/PageMeta';
import { ListingCard } from '@/components/public/ListingCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CATEGORY_LABEL } from '@/lib/constants';
import { formatDate, mapsEmbedUrl, whatsappLink } from '@/lib/format';
import { fetchPublicBusinessProfile } from '@/services/api';

type PublicProfile = NonNullable<Awaited<ReturnType<typeof fetchPublicBusinessProfile>>>;

export default function BusinessProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!id) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetchPublicBusinessProfile(id)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((loadError) => {
        if (active) setError((loadError as Error).message || 'Le profil est indisponible.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 md:px-6 md:py-8">
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
        <EmptyState
          title={error ? 'Profil indisponible' : 'Établissement introuvable'}
          description={error ?? 'Cette fiche n’existe plus ou ne possède aucune annonce publique actuellement.'}
          icon={Building2}
          action={<Button asChild variant="outline"><Link to="/">Retour à l’accueil</Link></Button>}
        />
      </div>
    );
  }

  const { business, listings } = profile;
  const location = [business.address ?? business.street, business.district, business.city].filter(Boolean).join(', ');
  const mapQuery = location || business.name;
  const title = `${business.name} | Mozice`;
  const description = business.description?.trim().slice(0, 155) ||
    `${business.name}, ${CATEGORY_LABEL[business.account_type]}${business.city ? ` à ${business.city}` : ''}. Coordonnées, localisation et annonces sur Mozice.`;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <PageMeta title={title} description={description} />
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="relative h-44 bg-muted md:h-64">
          {business.banner_url ? (
            <img src={business.banner_url} alt={`Bannière de ${business.name}`} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-8 w-8" /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        </div>
        <div className="relative flex flex-col gap-4 p-4 md:flex-row md:items-end md:justify-between md:px-6 md:pb-6">
          <div className="flex min-w-0 items-end gap-3 md:-mt-12">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border-4 border-card bg-muted shadow-sm md:h-24 md:w-24">
              {business.logo_url ? <img src={business.logo_url} alt={`Logo de ${business.name}`} className="h-full w-full object-cover" /> : <Building2 className="m-5 h-10 w-10 text-muted-foreground" />}
            </div>
            <div className="min-w-0 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-balance md:text-3xl">{business.name}</h1>
                {business.is_verified && <Badge className="gap-1"><BadgeCheck className="h-3.5 w-3.5" />Vérifié</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {CATEGORY_LABEL[business.account_type]}{business.city ? ` · ${business.city}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {business.phone && <Button asChild variant="outline" className="min-h-11 gap-2"><a href={`tel:${business.phone}`}><Phone className="h-4 w-4" />Appeler</a></Button>}
            {business.whatsapp && <Button asChild className="min-h-11 gap-2"><a href={whatsappLink(business.whatsapp, `Bonjour, je vous contacte via votre fiche ${business.name} sur Mozice.`)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="h-4 w-4" />WhatsApp</a></Button>}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <section className="min-w-0 space-y-5 md:col-span-2">
          <div className="rounded-xl border border-border bg-card p-4 shadow-card md:p-6">
            <h2 className="text-lg font-bold">À propos</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-pretty text-muted-foreground">
              {business.description?.trim() || 'Cet établissement n’a pas encore ajouté de présentation.'}
            </p>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{location}</span>}
              {business.opening_hours && <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{business.opening_hours}</span>}
              <span>Sur Mozice depuis {formatDate(business.created_at)}</span>
            </p>
          </div>

          {business.latitude !== null && business.longitude !== null || location ? (
            <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
              <h2 className="px-4 pt-4 text-lg font-bold md:px-6 md:pt-6">Localisation</h2>
              {location && <p className="px-4 pt-1 text-sm text-muted-foreground md:px-6">{location}</p>}
              <iframe title={`Carte — ${business.name}`} src={mapsEmbedUrl(business.latitude, business.longitude, mapQuery)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-4 h-64 w-full border-t border-border md:h-80" />
            </section>
          ) : null}
        </section>

        <aside className="min-w-0">
          <div className="rounded-xl border border-border bg-card p-4 shadow-card md:p-5">
            <h2 className="text-lg font-bold">Coordonnées</h2>
            <div className="mt-3 space-y-3 text-sm">
              {business.phone && <a className="flex min-h-11 items-center gap-2 text-primary hover:underline" href={`tel:${business.phone}`}><Phone className="h-4 w-4" />{business.phone}</a>}
              {business.whatsapp && <a className="flex min-h-11 items-center gap-2 text-primary hover:underline" href={whatsappLink(business.whatsapp)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="h-4 w-4" />Contacter sur WhatsApp</a>}
              {!business.phone && !business.whatsapp && <p className="text-muted-foreground">Aucun moyen de contact direct n’est renseigné.</p>}
            </div>
          </div>
        </aside>
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold md:text-2xl">Annonces de {business.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{listings.length} annonce{listings.length === 1 ? '' : 's'} publiée{listings.length === 1 ? '' : 's'}</p>
          </div>
        </div>
        {listings.length ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Aucune annonce publiée pour le moment.</p>
        )}
      </section>
    </main>
  );
}
