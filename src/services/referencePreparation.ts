import { ShotSizeId, VisualReference } from '../types/project';

export interface NormalizedCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function clampNormalizedCropRect(rect: NormalizedCropRect): NormalizedCropRect {
  const width = Math.max(0.15, Math.min(1, Number.isFinite(rect.width) ? rect.width : 0.7));
  const height = Math.max(0.15, Math.min(1, Number.isFinite(rect.height) ? rect.height : 0.7));
  const x = Math.max(0, Math.min(1 - width, Number.isFinite(rect.x) ? rect.x : 0.15));
  const y = Math.max(0, Math.min(1 - height, Number.isFinite(rect.y) ? rect.y : 0.1));
  return { x, y, width, height };
}

export function getRecommendedCropRectForShotSize(shotSize: ShotSizeId): {
  labelEs: string;
  rect: NormalizedCropRect;
} {
  switch (shotSize) {
    case 'extreme_close_up':
      return {
        labelEs: 'Recorte macro / primerísimo plano (ECU)',
        rect: { x: 0.25, y: 0.12, width: 0.5, height: 0.42 },
      };
    case 'close_up':
      return {
        labelEs: 'Recorte primer plano (CU)',
        rect: { x: 0.18, y: 0.08, width: 0.64, height: 0.52 },
      };
    case 'medium_close_up':
      return {
        labelEs: 'Recorte plano medio corto (MCU)',
        rect: { x: 0.12, y: 0.06, width: 0.76, height: 0.64 },
      };
    default:
      return {
        labelEs: 'Recorte encuadre central',
        rect: { x: 0.08, y: 0.08, width: 0.84, height: 0.84 },
      };
  }
}

export async function renderCroppedReferenceDataUrl(
  sourceDataUrl: string,
  cropRect: NormalizedCropRect
): Promise<string> {
  const safe = clampNormalizedCropRect(cropRect);
  return await new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const sx = Math.round(safe.x * w);
        const sy = Math.round(safe.y * h);
        const sw = Math.max(1, Math.round(safe.width * w));
        const sh = Math.max(1, Math.round(safe.height * h));

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceDataUrl);
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('No se pudo cargar la imagen para recortar.'));
    img.src = sourceDataUrl;
  });
}

export function buildDerivedReferenceRecord(
  sourceRef: VisualReference,
  cropRect: NormalizedCropRect,
  targetShotSize: ShotSizeId,
  croppedDataUrl: string
): VisualReference {
  const safe = clampNormalizedCropRect(cropRect);
  const tagMap: Partial<Record<ShotSizeId, VisualReference['sourceFramingTag']>> = {
    extreme_close_up: 'extreme_close_up',
    close_up: 'close_up',
    medium_close_up: 'medium_close_up',
    medium_shot: 'medium_shot',
    medium_wide: 'medium_wide',
    full_shot: 'full_shot',
    wide_shot: 'wide_shot',
    extreme_wide: 'extreme_wide',
  };

  return {
    id: `ref_crop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category: sourceRef.category,
    role: sourceRef.role,
    name: `${sourceRef.name} (Recorte ${targetShotSize.toUpperCase()})`,
    description: sourceRef.description,
    priority: sourceRef.priority,
    dataUrl: croppedDataUrl,
    fileName: `crop_${sourceRef.fileName}`,
    mimeType: 'image/jpeg',
    uploadedAt: Date.now(),
    derivedFromReferenceId: sourceRef.id,
    derivedCropRect: safe,
    sourceFramingTag: tagMap[targetShotSize] ?? 'close_up',
    taxonomyCategory: sourceRef.taxonomyCategory,
  };
}
