import type { Orientation, UploadPayload } from '../types';

export const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function deriveOrientation(width: number, height: number): Orientation {
  if (width > height) return 'landscape';
  return 'portrait';
}

export function isLowResolution(width: number, height: number): boolean {
  const minSide = Math.min(width, height);
  return minSide > 0 && minSide < 600;
}

export function driveThumbnailUrl(driveFileId: string, size: number = 600): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveFileId)}&sz=w${size}`;
}

export function validateUploadFile(file: { type: string; size: number }): void {
  if (!ACCEPTED_MIME_TYPES.includes(file.type as (typeof ACCEPTED_MIME_TYPES)[number])) {
    throw new Error('INVALID_MIME_TYPE');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }
}

export async function measureRemoteImage(
  url: string
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function readFileAsUploadPayload(file: File): Promise<UploadPayload> {
  validateUploadFile(file);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });

  const dims = await measureRemoteImage(dataUrl);
  const commaIdx = dataUrl.indexOf(',');
  const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    filename: file.name,
    mime_type: file.type,
    base64_data: base64Data,
    width: dims?.width ?? 0,
    height: dims?.height ?? 0,
  };
}
