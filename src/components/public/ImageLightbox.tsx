import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface ImageLightboxProps {
  images: string[];
  title: string;
  index: number | null;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

/**
 * Visionneuse plein écran : glissement tactile, flèches clavier, bouton de fermeture.
 */
export function ImageLightbox({ images, title, index, onClose, onIndexChange }: ImageLightboxProps) {
  const open = index !== null && images.length > 0;
  const touchStartX = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const go = useCallback(
    (direction: 1 | -1) => {
      if (index === null) return;
      const next = (index + direction + images.length) % images.length;
      onIndexChange(next);
    },
    [images.length, index, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, go, onClose]);

  if (!open || index === null) return null;

  const current = images[index];

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/95"
      role="dialog"
      aria-modal="true"
      aria-label={`Galerie photos — ${title}`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <span className="tabular text-sm font-medium">
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          aria-label="Fermer la galerie"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 pb-4"
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchMove={(event) => {
          if (touchStartX.current === null) return;
          const delta = (event.touches[0]?.clientX ?? 0) - touchStartX.current;
          setDragOffset(delta);
        }}
        onTouchEnd={() => {
          if (Math.abs(dragOffset) > 60) go(dragOffset < 0 ? 1 : -1);
          setDragOffset(0);
          touchStartX.current = null;
        }}
      >
        <img
          src={current}
          alt={`${title} — photo ${index + 1}`}
          className="max-h-full max-w-full select-none object-contain transition-transform duration-150"
          style={{ transform: `translateX(${dragOffset * 0.35}px)` }}
          draggable={false}
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 md:flex"
              aria-label="Photo précédente"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 md:flex"
              aria-label="Photo suivante"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-4">
          {images.map((url, thumbIndex) => (
            <button
              key={`${url}-${thumbIndex}`}
              type="button"
              onClick={() => onIndexChange(thumbIndex)}
              className={cn(
                'h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 transition-opacity',
                thumbIndex === index ? 'border-white opacity-100' : 'border-transparent opacity-60 hover:opacity-90',
              )}
              aria-label={`Afficher la photo ${thumbIndex + 1}`}
              aria-current={thumbIndex === index}
            >
              <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
