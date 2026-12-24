import { CheckCircle2, EyeOff, MessageSquareQuote, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type AdminReviewRow, deleteReview, fetchAllReviews, logAdminAction, setReviewApproved } from '@/services/api';

type StatusFilter = 'all' | 'published' | 'pending';

export default function AdminReviewsPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [rating, setRating] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AdminReviewRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReviews(await fetchAllReviews());
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des avis a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const published = reviews.filter((row) => row.is_approved).length;
    const average = reviews.length
      ? reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length
      : 0;
    return {
      total: reviews.length,
      published,
      pending: reviews.length - published,
      average: average.toFixed(2),
    };
  }, [reviews]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reviews.filter((row) => {
      if (status === 'published' && !row.is_approved) return false;
      if (status === 'pending' && row.is_approved) return false;
      if (rating !== 'all' && row.rating !== Number(rating)) return false;
      if (!term) return true;
      return [row.author_name, row.comment, row.listing_title, row.business_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [reviews, search, status, rating]);

  const toggleApproval = async (row: AdminReviewRow) => {
    setBusyId(row.id);
    try {
      await setReviewApproved(row.id, !row.is_approved);
      setReviews((current) =>
        current.map((item) => (item.id === row.id ? { ...item, is_approved: !item.is_approved } : item)),
      );
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: row.is_approved ? 'review.hide' : 'review.publish',
          targetType: 'review',
          targetId: row.id,
        });
      }
      toast.success(row.is_approved ? 'Avis masqué du site.' : 'Avis publié.');
    } catch (actionError) {
      toast.error((actionError as Error).message || 'La mise à jour de l’avis a échoué.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try {
      await deleteReview(toDelete.id);
      setReviews((current) => current.filter((item) => item.id !== toDelete.id));
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: 'review.delete',
          targetType: 'review',
          targetId: toDelete.id,
        });
      }
      toast.success('Avis supprimé.');
      setToDelete(null);
    } catch (deleteError) {
      toast.error((deleteError as Error).message || 'La suppression de l’avis a échoué.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Avis clients</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Modérez les avis déposés par les visiteurs, connectés ou non, et gardez la qualité des fiches.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Avis reçus" value={stats.total} icon={MessageSquareQuote} tone="primary" />
        <StatCard label="Publiés" value={stats.published} icon={CheckCircle2} />
        <StatCard label="En attente" value={stats.pending} icon={EyeOff} tone="warning" />
        <StatCard label="Note moyenne" value={stats.average} hint="Sur 5 étoiles" icon={Star} />
      </div>

      <Card className="border-border shadow-card">
        <CardContent className="p-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un auteur, une annonce, un commentaire…"
                className="min-h-11 pl-8"
                aria-label="Rechercher un avis"
              />
            </div>
            <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <SelectTrigger className="min-h-11 md:w-44" aria-label="Filtrer par statut">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="published">Publiés</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
              </SelectContent>
            </Select>
            <Select value={rating} onValueChange={setRating}>
              <SelectTrigger className="min-h-11 md:w-36" aria-label="Filtrer par note">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes notes</SelectItem>
                {[5, 4, 3, 2, 1].map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value} étoile{value > 1 ? 's' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">{error}</p>
          <Button variant="outline" onClick={() => void load()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Aucun avis trouvé"
          description="Aucun avis ne correspond à vos filtres pour le moment."
          icon={MessageSquareQuote}
        />
      ) : (
        <Card className="min-w-0 border-border shadow-card">
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Auteur</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Note</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Commentaire</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Annonce</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Date</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Statut</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium">{row.author_name}</p>
                      <p className="text-xs text-muted-foreground">{row.author_id ? 'Compte Mozice' : 'Visiteur'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                        {row.rating}/5
                      </span>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="line-clamp-2 text-pretty text-muted-foreground">{row.comment || '—'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="max-w-56 truncate font-medium">{row.listing_title ?? 'Annonce supprimée'}</p>
                      <p className="max-w-56 truncate text-xs text-muted-foreground">{row.business_name ?? '—'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(row.created_at)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={row.is_approved ? 'secondary' : 'outline'} className="gap-1">
                        {row.is_approved ? <CheckCircle2 className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {row.is_approved ? 'Publié' : 'En attente'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => void toggleApproval(row)}
                          className="gap-1"
                        >
                          {row.is_approved ? <EyeOff className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          {row.is_approved ? 'Masquer' : 'Publier'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busyId === row.id}
                          onClick={() => setToDelete(row)}
                          aria-label="Supprimer l’avis"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <AlertDialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cet avis ?</AlertDialogTitle>
            <AlertDialogDescription>
              L’avis de {toDelete?.author_name} sera définitivement supprimé et la note de l’annonce recalculée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
