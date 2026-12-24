import {
  ArrowUpRight,
  Copy,
  Facebook,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CATEGORY_LABEL } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { trackVideoShare } from '@/services/api';
import type { VideoFeedItem } from '@/types/types';

interface VideoCardProps {
  video: VideoFeedItem;
  active: boolean;
  liked: boolean;
  onToggleLike: (video: VideoFeedItem) => void;
  onOpenComments: (video: VideoFeedItem) => void;
  onShareCount: (videoId: string, count: number) => void;
}

export function VideoCard({ video, active, liked, onToggleLike, onOpenComments, onShareCount }: VideoCardProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (active) {
      const promise = element.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          /* lecture automatique bloquée : l'utilisateur peut lancer la vidéo manuellement */
        });
      }
    } else {
      element.pause();
      element.currentTime = 0;
    }
  }, [active]);

  const listingUrl = `${window.location.origin}/listing/${video.listing_id}`;
  const shareText = video.caption ?? video.listing_title;

  const registerShare = async () => {
    try {
      const count = await trackVideoShare(video.id);
      onShareCount(video.id, count);
    } catch {
      /* le compteur de partage n'est pas bloquant */
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: shareText, text: shareText, url: listingUrl });
        await registerShare();
        return;
      } catch {
        /* partage annulé par le visiteur */
      }
    }
    try {
      await navigator.clipboard.writeText(listingUrl);
      toast.success('Lien copié dans le presse-papiers.');
      await registerShare();
    } catch {
      toast.error('Le partage n’est pas disponible sur cet appareil.');
    }
  };

  const openExternal = async (network: 'whatsapp' | 'facebook') => {
    const url =
      network === 'whatsapp'
        ? `https://wa.me/?text=${encodeURIComponent(`${shareText} ${listingUrl}`)}`
        : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(listingUrl)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    await registerShare();
  };

  return (
    <article className="snap-item relative h-full w-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={video.video_url}
        poster={video.thumbnail_url ?? undefined}
        className="absolute inset-0 h-full w-full object-cover"
        playsInline
        loop
        muted={muted}
        preload="metadata"
        onLoadedData={() => setReady(true)}
        onClick={() => {
          const element = videoRef.current;
          if (!element) return;
          if (element.paused) void element.play();
          else element.pause();
        }}
      />

      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        </div>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/40"
      />

      <div className="absolute right-3 top-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMuted((value) => !value)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          aria-pressed={!muted}
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 pb-6">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate(`/listing/${video.listing_id}`)}
            className="flex max-w-full items-center gap-2.5 text-left"
            aria-label={`Voir l’annonce ${video.listing_title}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/40 bg-white/15 text-sm font-semibold text-white">
              {video.business_logo ? (
                <img src={video.business_logo} alt="" className="h-full w-full object-cover" />
              ) : (
                (video.business_name ?? 'M').slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">
                {video.business_name ?? 'Professionnel Mozice'}
              </span>
              <span className="flex items-center gap-1 text-xs text-white/70">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {[video.listing_city, CATEGORY_LABEL[video.listing_category]].filter(Boolean).join(' · ')}
                </span>
              </span>
            </span>
          </button>

          <p className="mt-2.5 line-clamp-3 text-pretty text-sm leading-relaxed text-white/90">
            {video.caption ?? video.listing_title}
          </p>

          <button
            type="button"
            onClick={() => navigate(`/listing/${video.listing_id}`)}
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/25"
          >
            Voir l’annonce
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-4 pb-1">
          <button
            type="button"
            onClick={() => onToggleLike(video)}
            className="flex flex-col items-center gap-1"
            aria-label={liked ? 'Retirer ma mention J’aime' : 'Aimer cette vidéo'}
            aria-pressed={liked}
          >
            <span
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-full backdrop-blur transition-colors',
                liked ? 'bg-rose-500 text-white' : 'bg-black/45 text-white hover:bg-black/65',
              )}
            >
              <Heart className={cn('h-5 w-5', liked && 'fill-current')} />
            </span>
            <span className="tabular text-xs font-semibold text-white">{video.like_count}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(video)}
            className="flex flex-col items-center gap-1"
            aria-label="Ouvrir les commentaires"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="tabular text-xs font-semibold text-white">{video.comment_count}</span>
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex flex-col items-center gap-1" aria-label="Partager la vidéo">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65">
                  <Share2 className="h-5 w-5" />
                </span>
                <span className="tabular text-xs font-semibold text-white">{video.share_count}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => void handleNativeShare()}>
                <Share2 className="mr-2 h-4 w-4" /> Partager…
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void openExternal('whatsapp')}>
                <WhatsAppIcon className="mr-2 h-4 w-4" /> WhatsApp
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void openExternal('facebook')}>
                <Facebook className="mr-2 h-4 w-4" /> Facebook
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  void navigator.clipboard
                    .writeText(listingUrl)
                    .then(() => toast.success('Lien copié.'))
                    .catch(() => toast.error('Copie impossible sur cet appareil.'));
                }}
              >
                <Copy className="mr-2 h-4 w-4" /> Copier le lien
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur"
                aria-label="Plus d’options"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => navigate(`/listing/${video.listing_id}`)}>
                <ArrowUpRight className="mr-2 h-4 w-4" /> Ouvrir l’annonce
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate(`/listing/${video.listing_id}`)}>
                <MapPin className="mr-2 h-4 w-4" /> Voir la localisation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  );
}
