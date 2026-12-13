const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim() || '';
const UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim() || '';
const API_KEY = (import.meta.env.VITE_CLOUDINARY_API_KEY as string | undefined)?.trim() || '';

export const isCloudinaryConfigured = Boolean(CLOUD_NAME && UPLOAD_PRESET);

/**
 * Injects Cloudinary f_auto,q_auto (and optional width limit) on delivery URLs
 * without altering non-Cloudinary, local, or data URLs.
 */
export function optimizeCloudinaryUrl(
  url?: string | null,
  options?: { width?: number }
): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  const marker = '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;
  const after = url.slice(idx + marker.length);
  if (/^(?:f_|q_|w_|c_|dpr_|ar_)/.test(after) || /^[^/]*,[^/]*\//.test(after)) {
    return url;
  }
  const transforms = ['f_auto', 'q_auto'];
  if (options?.width) {
    transforms.push(`w_${Math.round(options.width)}`, 'c_limit');
  }
  return `${url.slice(0, idx + marker.length)}${transforms.join(',')}/${after}`;
}

/**
 * Client-side Canvas image compression before uploading to Cloudinary.
 * Preserves PNG format when requested (e.g. transparent stickers/doodles) and uses JPEG for photos.
 */
export async function compressImage(
  file: File | Blob,
  maxWidth = 1440,
  maxHeight = 1440,
  quality = 0.84
): Promise<{ blob: Blob; ext: string }> {
  const isPng = file.type === 'image/png';
  const outputMime = isPng ? 'image/png' : 'image/jpeg';
  const ext = isPng ? 'png' : 'jpg';

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: file, ext });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({ blob, ext });
            } else {
              resolve({ blob: file, ext });
            }
          },
          outputMime,
          isPng ? undefined : quality
        );
      };
      img.onerror = () => reject(new Error('Failed to decode image for compression'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to convert media to data URL'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Compresses image via Canvas and uploads to Cloudinary (`secure_url`).
 * Falls back gracefully to a compressed data URL only if Cloudinary env vars are unset.
 */
export async function uploadImageToCloudinary(
  file: File | Blob,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<string> {
  const { blob: compressed, ext } = await compressImage(
    file,
    options?.maxWidth ?? 1440,
    options?.maxHeight ?? 1440,
    options?.quality ?? 0.84
  );

  if (!isCloudinaryConfigured) {
    return blobToDataUrl(compressed);
  }

  const formData = new FormData();
  formData.append('file', compressed, `upload.${ext}`);
  formData.append('upload_preset', UPLOAD_PRESET);
  if (API_KEY) {
    formData.append('api_key', API_KEY);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary image upload failed: ${errText || response.statusText}`);
  }

  const data = await response.json();
  if (!data?.secure_url) {
    throw new Error('Cloudinary did not return a secure_url for image');
  }
  return data.secure_url as string;
}

function getAudioFilename(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('aac') || lower.includes('m4a')) {
    return 'voice-note.mp4';
  }
  if (lower.includes('ogg')) {
    return 'voice-note.ogg';
  }
  if (lower.includes('wav')) {
    return 'voice-note.wav';
  }
  return 'voice-note.webm';
}

async function postAudioToCloudinaryEndpoint(
  endpointType: 'video' | 'auto',
  audioBlob: Blob,
  filename: string
): Promise<string> {
  const formData = new FormData();
  formData.append('file', audioBlob, filename);
  formData.append('upload_preset', UPLOAD_PRESET);
  if (API_KEY) {
    formData.append('api_key', API_KEY);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/${endpointType}/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || response.statusText);
  }

  const data = await response.json();
  if (!data?.secure_url) {
    throw new Error('Missing secure_url from Cloudinary audio response');
  }
  return data.secure_url as string;
}

/**
 * Uploads voice note audio blobs to Cloudinary (`video/upload`, then `auto/upload`),
 * or falls back to a local data URL when Cloudinary isn't configured yet.
 */
export async function uploadAudioToCloudinary(audioBlob: Blob): Promise<string> {
  if (!isCloudinaryConfigured) {
    return blobToDataUrl(audioBlob);
  }

  const filename = getAudioFilename(audioBlob.type || 'audio/webm');

  try {
    return await postAudioToCloudinaryEndpoint('video', audioBlob, filename);
  } catch {
    try {
      return await postAudioToCloudinaryEndpoint('auto', audioBlob, filename);
    } catch {
      // Preserve voice note usability even if container/preset settings reject audio
      return blobToDataUrl(audioBlob);
    }
  }
}
