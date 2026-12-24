import { BadgeCheck, Building2, MapPin, RefreshCw, Search, ShieldOff, Store, Trash2 } from 'lucide-react';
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
import { ACCOUNT_TYPES, CATEGORY_LABEL, SUBSCRIPTION_STATUS_LABEL } from '@/lib/constants';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  type AdminBusinessRow,
  deleteBusinessCascade,
  fetchAllBusinesses,
  logAdminAction,
  setBusinessVerified,
} from '@/services/api';

export default function AdminBusinessesPage() {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<AdminBusinessRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [verified, setVerified] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AdminBusinessRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBusinesses(await fetchAllBusinesses());
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des établissements a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const now = Date.now();
    return {
      total: businesses.length,
      verified: businesses.filter((row) => row.is_verified).length,
      active: businesses.filter(
        (row) =>
          (row.subscription_status === 'active' || row.subscription_status === 'trial') &&
          row.subscription_expires_at !== null &&
          new Date(row.subscription_expires_at).getTime() > now,
      ).length,
      expired: businesses.filter(
        (row) => !row.subscription_expires_at || new Date(row.subscription_expires_at).getTime() <= now,
      ).length,
    };
  }, [businesses]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return businesses.filter((row) => {
      if (category !== 'all' && row.account_type !== category) return false;
      if (verified === 'yes' && !row.is_verified) return false;
      if (verified === 'no' && row.is_verified) return false;
      if (!term) return true;
      return [row.name, row.city, row.district, row.owner_email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [businesses, search, category, verified]);

  const toggleVerified = async (row: AdminBusinessRow) => {
    setBusyId(row.id);
    try {
      await setBusinessVerified(row.id, !row.is_verified);
      setBusinesses((current) =>
        current.map((item) => (item.id === row.id ? { ...item, is_verified: !item.is_verified } : item)),
      );
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: row.is_verified ? 'business.unverify' : 'business.verify',
          targetType: 'business',
          targetId: row.id,
        });
      }
      toast.success(row.is_verified ? 'Badge vérifié retiré.' : 'Établissement vérifié.');
    } catch (actionError) {
      toast.error((actionError as Error).message || 'La mise à jour a échoué.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try {
      await deleteBusinessCascade(toDelete.id);
      setBusinesses((current) => current.filter((item) => item.id !== toDelete.id));
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: 'business.delete',
          targetType: 'business',
          targetId: toDelete.id,
        });
      }
      toast.success('Établissement supprimé.');
      setToDelete(null);
    } catch (deleteError) {
      toast.error((deleteError as Error).message || 'La suppression a échoué.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Établissements</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Hôtels, appartements, restaurants et agences de location : vérifiez, contrôlez et nettoyez l’annuaire.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Établissements" value={stats.total} icon={Store} tone="primary" />
        <StatCard label="Vérifiés" value={stats.verified} icon={BadgeCheck} />
        <StatCard label="Abonnements actifs" value={stats.active} icon={Building2} />
        <StatCard label="Sans abonnement" value={stats.expired} icon={ShieldOff} tone="warning" />
      </div>

      <Card className="border-border shadow-card">
        <CardContent className="p-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un établissement, une ville, un propriétaire…"
                className="min-h-11 pl-8"
                aria-label="Rechercher un établissement"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="min-h-11 md:w-48" aria-label="Filtrer par catégorie">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes catégories</SelectItem>
                {ACCOUNT_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={verified} onValueChange={setVerified}>
              <SelectTrigger className="min-h-11 md:w-40" aria-label="Filtrer par vérification">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous</SelectItem>
                <SelectItem value="yes">Vérifiés</SelectItem>
                <SelectItem value="no">Non vérifiés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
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
        <EmptyState title="Aucun établissement" description="Aucun établissement ne correspond à vos filtres." icon={Store} />
      ) : (
        <Card className="min-w-0 border-border shadow-card">
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Établissement</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Catégorie</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Propriétaire</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Localisation</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Annonces</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Abonnement</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Statut</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="max-w-56 truncate font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">Créé le {formatDate(row.created_at)}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant="secondary">{CATEGORY_LABEL[row.account_type]}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{row.owner_email ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {[row.district, row.city].filter(Boolean).join(', ') || '—'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">{row.listings_count}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.subscription_status ? (
                        <div>
                          <p className="font-medium">
                            {SUBSCRIPTION_STATUS_LABEL[
                              row.subscription_status as keyof typeof SUBSCRIPTION_STATUS_LABEL
                            ] ?? row.subscription_status}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.subscription_expires_at ? `Jusqu’au ${formatDate(row.subscription_expires_at)}` : '—'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Aucun</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={row.is_verified ? 'secondary' : 'outline'} className="gap-1">
                        {row.is_verified ? <BadgeCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                        {row.is_verified ? 'Vérifié' : 'Non vérifié'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => void toggleVerified(row)}
                          className="gap-1"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {row.is_verified ? 'Retirer' : 'Vérifier'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busyId === row.id}
                          onClick={() => setToDelete(row)}
                          aria-label="Supprimer l’établissement"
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
            <AlertDialogTitle>Supprimer « {toDelete?.name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les {toDelete?.listings_count ?? 0} annonce(s), photos, menus, avis et l’abonnement associés seront
              définitivement supprimés. Cette action est irréversible.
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
