import type { ImageFilterMode } from '../types/document';

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh để xử lý.'));
    img.src = src;
  });
}

/**
 * Resizes, rotates, and applies document enhancement filters (original,
 * high-contrast document whitening, or crisp black-and-white ink) on an
 * HTMLCanvasElement completely offline in the browser.
 */
export async function processScanImage(
  sourceDataUrl: string,
  options: {
    rotation?: number;
    filter?: ImageFilterMode;
    maxDimension?: number;
  } = {}
): Promise<string> {
  const { rotation = 0, filter = 'original', maxDimension = 1800 } = options;
  const img = await loadImageElement(sourceDataUrl);

  const normalizedRot = ((rotation % 360) + 360) % 360;
  const swapDims = normalizedRot === 90 || normalizedRot === 270;

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  const largest = Math.max(targetW, targetH);
  if (largest > maxDimension) {
    const scale = maxDimension / largest;
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = swapDims ? targetH : targetW;
  canvas.height = swapDims ? targetW : targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceDataUrl;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((normalizedRot * Math.PI) / 180);
  ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
  ctx.restore();

  if (filter !== 'original') {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    if (filter === 'document') {
      // Enhance paper whiteness and ink contrast for cleaner OCR
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const boost = lum > 175 ? 1.16 : 0.88;
        data[i] = Math.min(255, Math.max(0, (r - 128) * 1.28 + 128 * boost));
        data[i + 1] = Math.min(255, Math.max(0, (g - 128) * 1.28 + 128 * boost));
        data[i + 2] = Math.min(255, Math.max(0, (b - 128) * 1.28 + 128 * boost));
      }
    } else if (filter === 'bw') {
      // Crisp grayscale with adaptive high-contrast ink darkening
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const enhanced = lum > 162 ? 255 : lum < 95 ? 18 : Math.round(((lum - 95) / 67) * 237 + 18);
        data[i] = enhanced;
        data[i + 1] = enhanced;
        data[i + 2] = enhanced;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

export async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const img = await loadImageElement(url);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas không khả dụng.');
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.9);
}
