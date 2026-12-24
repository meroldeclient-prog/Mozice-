import { Bell, Megaphone, RefreshCw, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  broadcastNotification,
  fetchAdminLogs,
  fetchPlatformSettings,
  logAdminAction,
  updatePlatformSetting,
} from '@/services/api';

interface AdminLogRow {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  created_at: string;
}

export default function AdminNotificationsPage() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [logs, setLogs] = useState<AdminLogRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, adminLogs] = await Promise.all([fetchPlatformSettings(), fetchAdminLogs()]);
      setEnabled(settings.notifications_enabled !== false);
      setLogs((adminLogs ?? []) as AdminLogRow[]);
    } catch (loadError) {
      toast.error((loadError as Error).message || 'Le chargement des notifications a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async (value: boolean) => {
    setEnabled(value);
    setSaving(true);
    try {
      await updatePlatformSetting('notifications_enabled', value);
      toast.success(value ? 'Notifications activées.' : 'Notifications désactivées.');
    } catch (saveError) {
      setEnabled(!value);
      toast.error((saveError as Error).message || 'La mise à jour a échoué.');
    } finally {
      setSaving(false);
    }
  };

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3 || body.trim().length < 5) {
      toast.error('Renseignez un titre et un message suffisamment détaillés.');
      return;
    }
    setSending(true);
    try {
      const count = await broadcastNotification(title.trim(), body.trim(), link.trim() || undefined);
      if (user) {
        await logAdminAction({
          adminId: user.id,
          action: 'notification.broadcast',
          targetType: 'notification',
          details: { title: title.trim(), recipients: count },
        });
      }
      toast.success(`Notification envoyée à ${count} utilisateur(s).`);
      setTitle('');
      setBody('');
      setLink('');
      setLogs((await fetchAdminLogs()) as AdminLogRow[]);
    } catch (sendError) {
      toast.error((sendError as Error).message || 'L’envoi de la notification a échoué.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Notifications</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Activez les alertes de la plateforme et adressez une annonce à tous les professionnels.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="shrink-0 gap-2">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualiser
        </Button>
      </div>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-primary" />
            Alertes automatiques
          </CardTitle>
          <CardDescription>
            Notifications d’expiration d’essai, de validation d’annonce et de nouveau message.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Notifications système</p>
              <p className="text-xs text-pretty text-muted-foreground">
                Envoi automatique des alertes aux professionnels et aux clients.
              </p>
            </div>
            <Switch checked={enabled} disabled={saving} onCheckedChange={(value) => void toggleEnabled(value)} aria-label="Activer les notifications" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="h-4 w-4 text-primary" />
            Annonce aux utilisateurs
          </CardTitle>
          <CardDescription>Le message apparaît dans l’espace notifications de chaque professionnel.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={send} className="space-y-3">
            <div>
              <Label htmlFor="notif-title" className="mb-1 block text-xs text-muted-foreground">
                Titre
              </Label>
              <Input
                id="notif-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ex. Nouvelle formule d’abonnement disponible"
                maxLength={120}
                className="min-h-11"
              />
            </div>
            <div>
              <Label htmlFor="notif-body" className="mb-1 block text-xs text-muted-foreground">
                Message
              </Label>
              <Textarea
                id="notif-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                placeholder="Décrivez l’information à transmettre…"
                className="resize-none"
              />
            </div>
            <div>
              <Label htmlFor="notif-link" className="mb-1 block text-xs text-muted-foreground">
                Lien (facultatif)
              </Label>
              <Input
                id="notif-link"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="/pro/subscription"
                className="min-h-11"
              />
            </div>
            <Button type="submit" disabled={sending} className="min-h-11 gap-2">
              <Send className="h-4 w-4" />
              {sending ? 'Envoi…' : 'Envoyer l’annonce'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Dernières actions d’administration</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aucune action enregistrée pour le moment.</p>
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
                  {logs.slice(0, 12).map((row) => (
                    <tr key={row.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">{row.action}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {row.target_type ?? '—'}
                      </td>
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
