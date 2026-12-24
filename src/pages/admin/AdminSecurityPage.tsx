import { KeyRound, Lock, RefreshCw, ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  fetchAdminLogs,
  fetchAllProfiles,
  fetchPlatformSettings,
  logAdminAction,
  updatePlatformSetting,
} from '@/services/api';

interface AdminLogRow {
  id: string;
  action: string;
  target_type: string | null;
  created_at: string;
}

export default function AdminSecurityPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [require2fa, setRequire2fa] = useState(false);
  const [minLength, setMinLength] = useState('8');
  const [logs, setLogs] = useState<AdminLogRow[]>([]);
  const [suspended, setSuspended] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, adminLogs, profiles] = await Promise.all([
        fetchPlatformSettings(),
        fetchAdminLogs(),
        fetchAllProfiles(),
      ]);
      setMaintenance(settings.maintenance_mode === true);
      setLoginAlerts(settings.security_login_alerts !== false);
      setRequire2fa(settings.security_require_2fa === true);
      setMinLength(String(settings.security_min_password_length ?? 8));
      setLogs((adminLogs ?? []) as AdminLogRow[]);
      setSuspended(profiles.filter((row) => row.is_suspended).length);
    } catch (loadError) {
      toast.error((loadError as Error).message || 'Le chargement des paramètres de sécurité a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (key: string, value: boolean | number, label: string) => {
    setSaving(true);
    try {
      await updatePlatformSetting(key, value);
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: 'security.update',
          targetType: 'platform_settings',
          targetId: key,
          details: { value },
        });
      }
      toast.success(`${label} mis à jour.`);
    } catch (saveError) {
      toast.error((saveError as Error).message || 'La mise à jour a échoué.');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const savePasswordLength = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(minLength);
    if (!Number.isFinite(value) || value < 6 || value > 32) {
      toast.error('La longueur doit être comprise entre 6 et 32 caractères.');
      return;
    }
    await save('security_min_password_length', Math.round(value), 'Longueur minimale du mot de passe');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Sécurité</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Paramètres de protection des comptes, mode maintenance et journal des actions sensibles.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard label="Comptes suspendus" value={suspended} icon={UserX} tone="warning" />
        <StatCard label="Actions journalisées" value={logs.length} icon={ShieldCheck} tone="primary" />
        <StatCard label="Mode maintenance" value={maintenance ? 'Actif' : 'Inactif'} icon={ShieldAlert} tone={maintenance ? 'destructive' : 'default'} />
      </div>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-primary" />
            Protection des comptes
          </CardTitle>
          <CardDescription>Règles appliquées à l’ensemble des comptes professionnels.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Alertes de connexion</p>
              <p className="text-xs text-pretty text-muted-foreground">Notifier l’utilisateur lors d’une connexion inhabituelle.</p>
            </div>
            <Switch
              checked={loginAlerts}
              disabled={saving || loading}
              onCheckedChange={(value) => {
                setLoginAlerts(value);
                void save('security_login_alerts', value, 'Alertes de connexion');
              }}
              aria-label="Alertes de connexion"
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Double authentification obligatoire</p>
              <p className="text-xs text-pretty text-muted-foreground">Exiger un second facteur pour les comptes administrateurs.</p>
            </div>
            <Switch
              checked={require2fa}
              disabled={saving || loading}
              onCheckedChange={(value) => {
                setRequire2fa(value);
                void save('security_require_2fa', value, 'Double authentification');
              }}
              aria-label="Double authentification obligatoire"
            />
          </div>
          <form onSubmit={savePasswordLength} className="flex flex-col gap-2 rounded-md border border-border p-3 md:flex-row md:items-end">
            <div className="min-w-0 flex-1">
              <Label htmlFor="min-length" className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <KeyRound className="h-3.5 w-3.5" />
                Longueur minimale du mot de passe
              </Label>
              <Input
                id="min-length"
                type="number"
                min={6}
                max={32}
                value={minLength}
                onChange={(event) => setMinLength(event.target.value)}
                className="min-h-11 md:max-w-32"
              />
            </div>
            <Button type="submit" disabled={saving} className="min-h-11 shrink-0">
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Mode maintenance
          </CardTitle>
          <CardDescription>Suspend temporairement l’accès public pour effectuer une intervention.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Activer le mode maintenance</p>
              <p className="text-xs text-pretty text-muted-foreground">Les visiteurs voient une page d’information.</p>
            </div>
            <Switch
              checked={maintenance}
              disabled={saving || loading}
              onCheckedChange={(value) => {
                setMaintenance(value);
                void save('maintenance_mode', value, 'Mode maintenance');
              }}
              aria-label="Mode maintenance"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Journal des actions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aucune action enregistrée.</p>
          ) : (
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Action</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Cible</th>
                    <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.slice(0, 20).map((row) => (
                    <tr key={row.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">{row.action}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{row.target_type ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{formatDateTime(row.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
