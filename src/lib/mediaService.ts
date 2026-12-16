import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export const ACCEPTED_MEDIA_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export type AcceptedMediaMimeType = (typeof ACCEPTED_MEDIA_MIME_TYPES)[number];

export interface UploadedMediaAsset {
  id: string;
  mediaRef: string;
  ownerId: string;
  mimeType: AcceptedMediaMimeType;
  fileName: string;
  dataUrl: string;
  sizeBytes: number;
  createdAtMs: number;
}

const MAX_DATA_URL_LENGTH = 900000;
const mediaCache = new Map<string, string>();
const inflightLookups = new Map<string, Promise<string>>();

function generateMediaId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `med_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function isMediaRef(url: string): boolean {
  return url.startsWith('media://');
}

export function extractMediaId(url: string): string {
  return url.slice('media://'.length).replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getCachedMediaUrl(url: string): string | null {
  if (!isMediaRef(url)) return url || null;
  const id = extractMediaId(url);
  return mediaCache.get(id) ?? null;
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read local image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

async function compressStaticImage(
  file: File
): Promise<{ dataUrl: string; mimeType: AcceptedMediaMimeType }> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (rawDataUrl.length <= 420000 && ACCEPTED_MEDIA_MIME_TYPES.includes(file.type as AcceptedMediaMimeType)) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type as AcceptedMediaMimeType,
    };
  }

  const img = await loadImageElement(rawDataUrl);
  const attempts: Array<{ maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
    { maxDim: 1600, quality: 0.86, mime: 'image/webp' },
    { maxDim: 1400, quality: 0.78, mime: 'image/webp' },
    { maxDim: 1100, quality: 0.72, mime: 'image/jpeg' },
    { maxDim: 860, quality: 0.66, mime: 'image/jpeg' },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas unavailable for image optimization.');
  }

  for (const step of attempts) {
    const scale = Math.min(1, step.maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const encoded = canvas.toDataURL(step.mime, step.quality);
    if (encoded.length <= MAX_DATA_URL_LENGTH && encoded.startsWith(`data:${step.mime}`)) {
      return { dataUrl: encoded, mimeType: step.mime };
    }
  }

  throw new Error('This image is too large even after compression. Please choose a smaller file.');
}

async function prepareMediaPayload(file: File): Promise<{
  dataUrl: string;
  mimeType: AcceptedMediaMimeType;
}> {
  const type = file.type as AcceptedMediaMimeType;
  if (!ACCEPTED_MEDIA_MIME_TYPES.includes(type)) {
    throw new Error('Unsupported format. Please select a PNG, JPG, WebP, or animated GIF.');
  }

  if (type === 'image/gif') {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      const approxKb = Math.round(file.size / 1024);
      throw new Error(
        `This GIF is ${approxKb.toLocaleString()} KB. Animated GIFs must be under 675 KB to sync cleanly, or you can paste a hosted GIF URL.`
      );
    }
    return { dataUrl, mimeType: 'image/gif' };
  }

  return compressStaticImage(file);
}

export async function uploadLocalMedia(
  file: File,
  ownerId: string
): Promise<UploadedMediaAsset> {
  const { dataUrl, mimeType } = await prepareMediaPayload(file);
  const mediaId = generateMediaId();
  const path = `media/${mediaId}`;
  const cleanFileName = (file.name || 'image').trim().slice(0, 140) || 'image';

  try {
    await setDoc(doc(db, 'media', mediaId), {
      ownerId,
      mimeType,
      fileName: cleanFileName,
      dataUrl,
      sizeBytes: dataUrl.length,
      createdAt: serverTimestamp(),
    });

    mediaCache.set(mediaId, dataUrl);

    return {
      id: mediaId,
      mediaRef: `media://${mediaId}`,
      ownerId,
      mimeType,
      fileName: cleanFileName,
      dataUrl,
      sizeBytes: dataUrl.length,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveMediaUrl(url: string): Promise<string> {
  if (!url) return '';
  if (!isMediaRef(url)) return url;

  const mediaId = extractMediaId(url);
  if (!mediaId) return '';

  const cached = mediaCache.get(mediaId);
  if (cached) return cached;

  const existingPromise = inflightLookups.get(mediaId);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    const path = `media/${mediaId}`;
    try {
      const snap = await getDoc(doc(db, 'media', mediaId));
      if (!snap.exists()) return '';
      const dataUrl = String(snap.data().dataUrl || '');
      if (dataUrl) {
        mediaCache.set(mediaId, dataUrl);
      }
      return dataUrl;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    } finally {
      inflightLookups.delete(mediaId);
    }
  })();

  inflightLookups.set(mediaId, promise);
  return promise;
}

export async function listRecentMedia(ownerId: string): Promise<UploadedMediaAsset[]> {
  const path = 'media';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(16));
    const snap = await getDocs(q);
    const items: UploadedMediaAsset[] = snap.docs.map((d) => {
      const data = d.data();
      const dataUrl = String(data.dataUrl || '');
      if (dataUrl) {
        mediaCache.set(d.id, dataUrl);
      }
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        mediaRef: `media://${d.id}`,
        ownerId: String(data.ownerId || ownerId),
        mimeType: (data.mimeType as AcceptedMediaMimeType) || 'image/png',
        fileName: String(data.fileName || 'image'),
        dataUrl,
        sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : dataUrl.length,
        createdAtMs: ts,
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteMediaAsset(mediaId: string): Promise<void> {
  const path = `media/${mediaId}`;
  try {
    await deleteDoc(doc(db, 'media', mediaId));
    mediaCache.delete(mediaId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
