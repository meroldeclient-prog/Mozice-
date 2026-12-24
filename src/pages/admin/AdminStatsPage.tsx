import { BarChart3, Eye, Heart, MessageSquare, RefreshCw, Star, TrendingUp, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CATEGORY_LABEL } from '@/lib/constants';
import { formatCompact, formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { fetchSiteOverview, type SiteOverview } from '@/services/api';

export default function AdminStatsPage() {
  const [overview, setOverview] = useState<SiteOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOverview(await fetchSiteOverview());
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des statistiques a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const maxCategory = overview ? Math.max(...overview.byCategory.map((row) => row.count), 1) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Statistiques du site</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Fréquentation, engagement et performance commerciale de la plateforme Mozice.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
            <Skeleton key={index} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      ) : error || !overview ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">{error ?? 'Statistiques indisponibles.'}</p>
          <Button variant="outline" onClick={() => void load()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Utilisateurs" value={overview.users} hint={`${overview.suspendedUsers} suspendu(s)`} icon={Users} tone="primary" />
            <StatCard label="Établissements" value={overview.businesses} hint={`${overview.verifiedBusinesses} vérifiés`} icon={BarChart3} />
            <StatCard label="Annonces publiées" value={overview.publishedListings} hint={`${overview.pendingListings} en attente`} icon={TrendingUp} />
            <StatCard label="Vues cumulées" value={formatCompact(overview.totalViews)} icon={Eye} />
            <StatCard label="Clics WhatsApp" value={formatCompact(overview.whatsappClicks)} icon={MessageSquare} />
            <StatCard label="Avis clients" value={overview.reviews} hint={`${overview.pendingReviews} à modérer`} icon={Star} />
            <StatCard label="Favoris" value={overview.favorites} icon={Heart} />
            <StatCard label="Revenus" value={formatCurrency(overview.revenue)} hint={`${formatCurrency(overview.monthlyRevenue)} ce mois`} icon={TrendingUp} tone="primary" />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="border-border shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Répartition des annonces</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {overview.byCategory.map((row) => (
                  <div key={row.category}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{CATEGORY_LABEL[row.category]}</span>
                      <span className="shrink-0 tabular text-muted-foreground">{row.count}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((row.count / maxCategory) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Activité de la plateforme</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {[
                  { label: 'Conversations', value: overview.conversations },
                  { label: 'Messages échangés', value: overview.messages },
                  { label: 'Vidéos publiées', value: overview.videos },
                  { label: 'Abonnements actifs', value: overview.activeSubscriptions },
                  { label: 'Essais en cours', value: overview.trialSubscriptions },
                  { label: 'Abonnements expirés', value: overview.expiredSubscriptions },
                  { label: 'Clics téléphone', value: overview.phoneClicks },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 border-b border-border py-1.5 last:border-0">
                    <span className="min-w-0 truncate text-muted-foreground">{row.label}</span>
                    <span className="shrink-0 font-semibold tabular">{row.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Annonces les plus consultées</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Annonce</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Vues</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.topListings.map((row) => (
                      <tr key={row.id} className="border-b border-border last:border-0">
                        <td className="max-w-md truncate px-4 py-2.5 font-medium">{row.title}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 tabular">{row.views_count}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 tabular">{row.rating_avg.toFixed(1)}/5</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
