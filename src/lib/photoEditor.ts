export type PhotoFilterPresetId =
  | 'original'
  | 'vivid'
  | 'sunset'
  | 'noir'
  | 'retro'
  | 'mint'
  | 'fade';

export type PhotoAspectRatio = 'original' | '4:5' | '1:1' | '16:9';

export interface PhotoEditSettings {
  preset: PhotoFilterPresetId;
  brightness: number; // -40 to +40
  contrast: number; // -40 to +40
  saturation: number; // -60 to +60
  warmth: number; // -30 to +30
  aspect: PhotoAspectRatio;
}

export const DEFAULT_PHOTO_EDIT: PhotoEditSettings = {
  preset: 'original',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  aspect: '4:5',
};

export interface PhotoFilterPreset {
  id: PhotoFilterPresetId;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  grayscale: number;
  hueRotate: number;
}

export const PHOTO_FILTER_PRESETS: PhotoFilterPreset[] = [
  { id: 'original', label: 'Normal', brightness: 100, contrast: 100, saturation: 100, sepia: 0, grayscale: 0, hueRotate: 0 },
  { id: 'vivid', label: 'Vivid', brightness: 105, contrast: 116, saturation: 132, sepia: 0, grayscale: 0, hueRotate: 0 },
  { id: 'sunset', label: 'Sunset', brightness: 104, contrast: 108, saturation: 122, sepia: 24, grayscale: 0, hueRotate: -6 },
  { id: 'noir', label: 'Noir', brightness: 102, contrast: 128, saturation: 0, sepia: 0, grayscale: 100, hueRotate: 0 },
  { id: 'retro', label: 'Retro', brightness: 98, contrast: 94, saturation: 85, sepia: 32, grayscale: 0, hueRotate: 4 },
  { id: 'mint', label: 'Cool Mint', brightness: 104, contrast: 106, saturation: 108, sepia: 0, grayscale: 0, hueRotate: 14 },
  { id: 'fade', label: 'Fade', brightness: 108, contrast: 84, saturation: 82, sepia: 10, grayscale: 0, hueRotate: 0 },
];

export function buildCssFilterString(settings: PhotoEditSettings): string {
  const base = PHOTO_FILTER_PRESETS.find((p) => p.id === settings.preset) || PHOTO_FILTER_PRESETS[0];
  const brightness = Math.max(40, Math.min(180, base.brightness + settings.brightness));
  const contrast = Math.max(40, Math.min(180, base.contrast + settings.contrast));
  const saturation = Math.max(0, Math.min(220, base.saturation + settings.saturation));
  const warmthSepia = settings.warmth > 0 ? Math.min(60, base.sepia + settings.warmth) : base.sepia;
  const coolHue = settings.warmth < 0 ? base.hueRotate + settings.warmth * 0.7 : base.hueRotate;

  const parts = [
    `brightness(${brightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturation}%)`,
  ];
  if (base.grayscale > 0) parts.push(`grayscale(${base.grayscale}%)`);
  if (warmthSepia > 0) parts.push(`sepia(${warmthSepia}%)`);
  if (coolHue !== 0) parts.push(`hue-rotate(${Math.round(coolHue)}deg)`);
  return parts.join(' ');
}

export function hasCustomPhotoEdits(settings: PhotoEditSettings): boolean {
  return (
    settings.preset !== 'original' ||
    settings.brightness !== 0 ||
    settings.contrast !== 0 ||
    settings.saturation !== 0 ||
    settings.warmth !== 0 ||
    settings.aspect !== 'original'
  );
}

export async function renderEditedPhotoBlob(
  sourceUrl: string,
  settings: PhotoEditSettings
): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode photo for editing'));
    el.src = sourceUrl;
  });

  const srcW = img.naturalWidth || img.width || 1080;
  const srcH = img.naturalHeight || img.height || 1080;

  let cropW = srcW;
  let cropH = srcH;
  if (settings.aspect !== 'original') {
    const targetRatio =
      settings.aspect === '1:1' ? 1 : settings.aspect === '4:5' ? 4 / 5 : 16 / 9;
    const currentRatio = srcW / srcH;
    if (currentRatio > targetRatio) {
      cropH = srcH;
      cropW = Math.round(srcH * targetRatio);
    } else {
      cropW = srcW;
      cropH = Math.round(srcW / targetRatio);
    }
  }
  const sx = Math.max(0, Math.round((srcW - cropW) / 2));
  const sy = Math.max(0, Math.round((srcH - cropH) / 2));

  const maxSide = 1440;
  const scale = Math.min(1, maxSide / Math.max(cropW, cropH));
  const outW = Math.max(1, Math.round(cropW * scale));
  const outH = Math.max(1, Math.round(cropH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.filter = buildCssFilterString(settings);
  ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export edited photo'));
      },
      'image/jpeg',
      0.88
    );
  });
}
