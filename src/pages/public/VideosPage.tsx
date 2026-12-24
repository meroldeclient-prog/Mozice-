import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VideoFeed } from '@/components/videos/VideoFeed';

export default function VideosPage() {
  return (
    <div className="fixed inset-0 z-50 bg-black">
      <Link
        to="/"
        className="absolute left-3 top-3 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
        aria-label="Retour à l’accueil"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <VideoFeed title="Vidéos Mozice" />
    </div>
  );
}
