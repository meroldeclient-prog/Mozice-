import { supabase } from '@/db/supabase';

const BUCKET = 'listing-videos';
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function validateVideo(file: File): void {
  if (file.type && !file.type.toLowerCase().startsWith('video/')) {
    throw new Error('Le fichier sélectionné n’est pas reconnu comme une vidéo. Choisissez un fichier vidéo depuis la galerie.');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('La vidéo ne peut pas dépasser 50 Mio.');
  }
}

function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'video';
}

export async function uploadListingVideo(file: File, userId: string): Promise<string> {
  validateVideo(file);
  if (!userId) {
    throw new Error('Identifiant utilisateur manquant pour envoyer la vidéo.');
  }

  const objectPath = `${userId}/${Date.now()}-${safeFileName(file.name)}`;
  const contentType = file.type || 'video/*';
  const { error } = await supabase.storage.from(BUCKET).upload(objectPath, file, {
    contentType,
    upsert: false,
  });
  if (error) {
    throw new Error(`Échec de l’envoi de la vidéo : ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

export async function removeListingVideo(url: string): Promise<void> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return;
  }

  const publicPathPrefix = `/storage/v1/object/public/${BUCKET}/`;
  const prefixIndex = parsedUrl.pathname.indexOf(publicPathPrefix);
  if (prefixIndex < 0) return;

  const encodedObjectPath = parsedUrl.pathname.slice(prefixIndex + publicPathPrefix.length);
  if (!encodedObjectPath) return;

  let objectPath: string;
  try {
    objectPath = decodeURIComponent(encodedObjectPath);
  } catch {
    return;
  }
  if (!objectPath || objectPath.startsWith('/') || objectPath.split('/')[0] === '..') return;

  const { error } = await supabase.storage.from(BUCKET).remove([objectPath]);
  if (error) {
    throw new Error(`Échec de la suppression de la vidéo : ${error.message}`);
  }
}
