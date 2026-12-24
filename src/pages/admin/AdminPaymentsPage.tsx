import { CreditCard, RefreshCw, Search, TrendingUp, Wallet, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { fetchAllPayments } from '@/services/api';
import type { Payment } from '@/types/types';

const STATUS_LABEL: Record<string, string> = {
  succeeded: 'Réussi',
  failed: 'Échoué',
  pending: 'En attente',
  refunded: 'Remboursé',
};

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<(Payment & { business_name: string | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPayments(await fetchAllPayments());
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des paiements a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const succeeded = payments.filter((row) => row.status === 'succeeded');
    return {
      revenue: succeeded.reduce((sum, row) => sum + Number(row.amount), 0),
      monthly: succeeded
        .filter((row) => row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
        .reduce((sum, row) => sum + Number(row.amount), 0),
      succeeded: succeeded.length,
      failed: payments.filter((row) => row.status === 'failed').length,
    };
  }, [payments]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return payments.filter((row) => {
      if (status !== 'all' && row.status !== status) return false;
      if (!term) return true;
      return [row.reference, row.business_name, row.provider]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [payments, search, status]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Paiements</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Suivez les transactions, les revenus et les échecs de paiement de la plateforme.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Revenus totaux" value={formatCurrency(stats.revenue)} icon={Wallet} tone="primary" />
        <StatCard label="Ce mois" value={formatCurrency(stats.monthly)} icon={TrendingUp} />
        <StatCard label="Transactions réussies" value={stats.succeeded} icon={CreditCard} />
        <StatCard label="Échecs" value={stats.failed} icon={XCircle} tone="destructive" />
      </div>

      <Card className="border-border shadow-card">
        <CardContent className="p-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher une référence, un établissement…"
                className="min-h-11 pl-8"
                aria-label="Rechercher un paiement"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="min-h-11 md:w-44" aria-label="Filtrer par statut">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="succeeded">Réussis</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="failed">Échoués</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-14 w-full rounded-lg" />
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
        <EmptyState title="Aucun paiement" description="Aucune transaction ne correspond à vos filtres." icon={CreditCard} />
      ) : (
        <Card className="min-w-0 border-border shadow-card">
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Référence</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Établissement</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Montant</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Fournisseur</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Statut</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{row.reference ?? row.id.slice(0, 8)}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{row.business_name ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatCurrency(Number(row.amount), row.currency)}</td>
                    <td className="whitespace-nowrap px-4 py-3 capitalize text-muted-foreground">{row.provider}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={row.status === 'succeeded' ? 'secondary' : row.status === 'failed' ? 'destructive' : 'outline'}>
                        {STATUS_LABEL[row.status] ?? row.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatDateTime(row.paid_at ?? row.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
