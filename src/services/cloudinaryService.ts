const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim() || '';
const UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim() || '';
const API_KEY = (import.meta.env.VITE_CLOUDINARY_API_KEY as string | undefined)?.trim() || '163764664438986';

export const isCloudinaryConfigured = Boolean(CLOUD_NAME && UPLOAD_PRESET);

/**
 * Client-side Canvas image compression before uploading to Cloudinary.
 */
export async function compressImage(
  file: File | Blob,
  maxWidth = 1440,
  maxHeight = 1440,
  quality = 0.84
): Promise<Blob> {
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
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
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
  const compressed = await compressImage(
    file,
    options?.maxWidth ?? 1440,
    options?.maxHeight ?? 1440,
    options?.quality ?? 0.84
  );

  if (!isCloudinaryConfigured) {
    // Allow local testing when Cloudinary Cloud Name / Upload Preset are not yet configured
    return blobToDataUrl(compressed);
  }

  const formData = new FormData();
  formData.append('file', compressed, 'upload.jpg');
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('api_key', API_KEY);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary upload failed: ${errText || response.statusText}`);
  }

  const data = await response.json();
  return data.secure_url as string;
}

/**
 * Uploads voice note audio blobs to Cloudinary (video/auto resource type) or data URL fallback.
 */
export async function uploadAudioToCloudinary(audioBlob: Blob): Promise<string> {
  if (!isCloudinaryConfigured) {
    return blobToDataUrl(audioBlob);
  }

  const formData = new FormData();
  formData.append('file', audioBlob, 'voice-note.webm');
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('api_key', API_KEY);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    // Fallback to raw/auto if video endpoint rejects container
    return blobToDataUrl(audioBlob);
  }

  const data = await response.json();
  return data.secure_url as string;
}
