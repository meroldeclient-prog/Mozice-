import { Loader2, VideoOff, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CommentsPanel } from '@/components/videos/CommentsPanel';
import { VideoCard } from '@/components/videos/VideoCard';
import { getVisitorId } from '@/lib/visitor';
import { fetchVideoFeed, toggleVideoLike } from '@/services/api';
import type { VideoFeedItem } from '@/types/types';

const LIKED_KEY = 'mozice_liked_videos';

function readLiked(): Set<string> {
  try {
    const raw = window.localStorage.getItem(LIKED_KEY);
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set<string>();
  }
}

function writeLiked(values: Set<string>) {
  try {
    window.localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(values)));
  } catch {
    /* stockage indisponible */
  }
}

interface VideoFeedProps {
  onClose?: () => void;
  title?: string;
}

export function VideoFeed({ onClose, title = 'Vidéos' }: VideoFeedProps) {
  const [videos, setVideos] = useState<VideoFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [liked, setLiked] = useState<Set<string>>(() => readLiked());
  const [commentsFor, setCommentsFor] = useState<VideoFeedItem | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchVideoFeed(20);
      setVideos(rows);
    } catch (loadError) {
      setError((loadError as Error).message || 'Le chargement des vidéos a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (videos.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const target =
        event.key === 'ArrowDown'
          ? Math.min(activeIndex + 1, videos.length - 1)
          : Math.max(activeIndex - 1, 0);
      itemRefs.current[target]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, videos.length]);

  useEffect(() => {
    if (videos.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const index = Number((entry.target as HTMLElement).dataset.index ?? '0');
            setActiveIndex(index);
          }
        });
      },
      { threshold: [0.6] },
    );
    itemRefs.current.forEach((element) => {
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [videos]);

  const handleToggleLike = async (video: VideoFeedItem) => {
    const next = new Set(liked);
    const wasLiked = next.has(video.id);
    if (wasLiked) next.delete(video.id);
    else next.add(video.id);
    setLiked(next);
    writeLiked(next);

    try {
      const result = await toggleVideoLike(video.id, getVisitorId());
      setVideos((previous) =>
        previous.map((item) => (item.id === video.id ? { ...item, like_count: result.like_count } : item)),
      );
      const confirmed = new Set(liked);
      if (result.liked) confirmed.add(video.id);
      else confirmed.delete(video.id);
      setLiked(confirmed);
      writeLiked(confirmed);
    } catch (likeError) {
      const reverted = new Set(liked);
      setLiked(reverted);
      writeLiked(reverted);
      toast.error((likeError as Error).message || 'Impossible d’enregistrer votre mention J’aime.');
    }
  };

  const handleCommentAdded = (videoId: string, count: number) => {
    setVideos((previous) =>
      previous.map((item) => (item.id === videoId ? { ...item, comment_count: count } : item)),
    );
    setCommentsFor((current) => (current && current.id === videoId ? { ...current, comment_count: count } : current));
  };

  const handleShareCount = (videoId: string, count: number) => {
    setVideos((previous) =>
      previous.map((item) => (item.id === videoId ? { ...item, share_count: count } : item)),
    );
  };

  return (
    <div className="relative h-full w-full bg-black">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent px-4 pb-6 pt-3">
        <p className="pointer-events-auto text-sm font-semibold text-white">{title}</p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
            aria-label="Fermer les vidéos"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-white/70" />
        </div>
      ) : error ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <VideoOff className="h-8 w-8 text-white/60" />
          <p className="text-sm text-pretty text-white/80">{error}</p>
          <Button variant="secondary" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      ) : videos.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <VideoOff className="h-8 w-8 text-white/60" />
          <p className="text-sm font-semibold text-white">Aucune vidéo pour le moment.</p>
          <p className="max-w-xs text-xs text-pretty text-white/70">
            Les professionnels publient bientôt leurs vidéos de présentation.
          </p>
          <Button asChild variant="secondary">
            <Link to="/">Retour à l’accueil</Link>
          </Button>
        </div>
      ) : (
        <div className="snap-feed h-full w-full overflow-y-auto">
          {videos.map((video, index) => (
            <div
              key={video.id}
              data-index={index}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              className="h-full w-full"
            >
              <VideoCard
                video={video}
                active={index === activeIndex}
                liked={liked.has(video.id)}
                onToggleLike={(item) => void handleToggleLike(item)}
                onOpenComments={setCommentsFor}
                onShareCount={handleShareCount}
              />
            </div>
          ))}
        </div>
      )}

      <CommentsPanel
        video={commentsFor}
        onClose={() => setCommentsFor(null)}
        onCommentAdded={handleCommentAdded}
      />
    </div>
  );
}
