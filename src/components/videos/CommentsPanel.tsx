import { Loader2, Send, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format';
import { getVisitorId, getVisitorName, setVisitorName } from '@/lib/visitor';
import { addVideoComment, fetchVideoComments } from '@/services/api';
import type { VideoComment, VideoFeedItem } from '@/types/types';

interface CommentsPanelProps {
  video: VideoFeedItem | null;
  onClose: () => void;
  onCommentAdded: (videoId: string, count: number) => void;
}

export function CommentsPanel({ video, onClose, onCommentAdded }: CommentsPanelProps) {
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [content, setContent] = useState('');
  const [authorName, setAuthorName] = useState(() => getVisitorName());
  const [sending, setSending] = useState(false);

  const load = useCallback(async (videoId: string) => {
    setLoading(true);
    try {
      const rows = await fetchVideoComments(videoId);
      setComments(rows);
    } catch {
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!video) return;
    void load(video.id);
  }, [video, load]);

  useEffect(() => {
    if (!video) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video, onClose]);

  if (!video) return null;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const value = content.trim();
    if (value.length < 2) {
      toast.error('Votre commentaire est trop court.');
      return;
    }
    setSending(true);
    try {
      const created = await addVideoComment(video.id, getVisitorId(), authorName.trim() || 'Visiteur', value);
      setVisitorName(authorName.trim());
      setComments((previous) => [
        { id: created.id, author_name: created.author_name, content: created.content, created_at: created.created_at },
        ...previous,
      ]);
      setContent('');
      onCommentAdded(video.id, created.comment_count);
      toast.success('Votre commentaire est publié.');
    } catch (error) {
      toast.error((error as Error).message || 'La publication du commentaire a échoué.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 md:items-center" role="dialog" aria-modal="true" aria-label="Commentaires">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Fermer les commentaires" />
      <div className="relative flex max-h-[85dvh] w-full flex-col rounded-t-xl border border-border bg-card md:max-w-lg md:rounded-xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{video.comment_count} commentaires</p>
            <p className="truncate text-xs text-muted-foreground">{video.listing_title}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : comments.length === 0 ? (
            <p className="py-8 text-center text-sm text-pretty text-muted-foreground">
              Aucun commentaire pour le moment. Soyez le premier à réagir.
            </p>
          ) : (
            <ul className="space-y-3">
              {comments.map((comment) => (
                <li key={comment.id} className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                    {comment.author_name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="truncate text-sm font-semibold">{comment.author_name}</p>
                      <span className="text-xs text-muted-foreground">{formatDate(comment.created_at)}</span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-line break-words text-sm text-pretty text-muted-foreground">
                      {comment.content}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={submit} className="space-y-2 border-t border-border p-4">
          <div className="space-y-1.5">
            <Label htmlFor="comment-name" className="text-xs text-muted-foreground">
              Votre nom (facultatif)
            </Label>
            <Input
              id="comment-name"
              value={authorName}
              onChange={(event) => setAuthorName(event.target.value)}
              placeholder="Visiteur"
              maxLength={40}
              className="min-h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comment-content" className="text-xs text-muted-foreground">
              Votre commentaire
            </Label>
            <Textarea
              id="comment-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Partagez votre avis…"
              rows={2}
              maxLength={500}
              className="resize-none"
            />
          </div>
          <Button type="submit" disabled={sending} className="min-h-11 w-full gap-2">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Publier
          </Button>
          <p className="text-center text-[11px] text-muted-foreground">
            Aucun compte requis. Les commentaires abusifs peuvent être signalés et supprimés.
          </p>
        </form>
      </div>
    </div>
  );
}
