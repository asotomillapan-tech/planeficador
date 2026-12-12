export const MAX_AVATAR_DATA_URL_BYTES = 160 * 1024; // ~160 KB safe cap
export const MAX_LOGO_DATA_URL_BYTES = 200 * 1024; // ~200 KB safe cap

const SAFE_IMAGE_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Pure server-and-client validator for uploaded profile photos and institutional logos.
 * Strictly blocks SVG, HTML, or arbitrary external URLs to prevent script injection.
 */
export function isValidSafeImageDataUrl(
  raw: unknown,
  maxBytes = MAX_AVATAR_DATA_URL_BYTES
): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxBytes) return false;
  return SAFE_IMAGE_DATA_URL_PATTERN.test(trimmed);
}

/**
 * Client-side canvas resizer & compressor for profile photos (square) and
 * institutional logos (landscape-preserving) so uploads are crisp and lightweight.
 */
export async function processImageFileToDataUrl(
  file: File,
  options: {
    mode: 'avatar' | 'logo';
    maxDim?: number;
    quality?: number;
  }
): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Selecciona una imagen JPG, PNG o WebP válida.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('La imagen supera los 6 MB. Elige un archivo más liviano.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
      el.src = bitmapUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no permite procesar la imagen.');
    }

    if (options.mode === 'avatar') {
      const size = options.maxDim ?? 256;
      canvas.width = size;
      canvas.height = size;
      const minSide = Math.min(img.width, img.height);
      const sx = Math.floor((img.width - minSide) / 2);
      const sy = Math.floor((img.height - minSide) / 2);
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      const result = canvas.toDataURL('image/jpeg', options.quality ?? 0.84);
      if (!isValidSafeImageDataUrl(result, MAX_AVATAR_DATA_URL_BYTES)) {
        const smaller = canvas.toDataURL('image/jpeg', 0.68);
        if (!isValidSafeImageDataUrl(smaller, MAX_AVATAR_DATA_URL_BYTES)) {
          throw new Error('La imagen comprimida sigue siendo demasiado pesada.');
        }
        return smaller;
      }
      return result;
    } else {
      const maxW = options.maxDim ?? 320;
      const maxH = 140;
      const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = Math.max(24, Math.round(img.width * ratio));
      const h = Math.max(24, Math.round(img.height * ratio));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let result = canvas.toDataURL('image/png');
      if (!isValidSafeImageDataUrl(result, MAX_LOGO_DATA_URL_BYTES)) {
        result = canvas.toDataURL('image/webp', 0.82);
      }
      if (!isValidSafeImageDataUrl(result, MAX_LOGO_DATA_URL_BYTES)) {
        result = canvas.toDataURL('image/jpeg', 0.78);
      }
      if (!isValidSafeImageDataUrl(result, MAX_LOGO_DATA_URL_BYTES)) {
        throw new Error('El logo es demasiado pesado. Prueba con una imagen más simple.');
      }
      return result;
    }
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
