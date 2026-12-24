import { supabase } from '@/db/supabase';

const BUCKET = 'listing-videos';
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function validateVideo(file: File): void {
  const extensionType: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
  };
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = file.type || extensionType[extension] || '';
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Format vidéo non pris en charge. Veuillez choisir un fichier MP4, WebM ou QuickTime.');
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
  const contentType = file.type || (file.name.toLowerCase().endsWith('.mov') ? 'video/quicktime' : file.name.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4');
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
