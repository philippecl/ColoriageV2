import { describe, it, expect } from 'vitest';
import {
  deriveOrientation,
  isLowResolution,
  validateUploadFile,
  MAX_UPLOAD_BYTES,
} from '../lib/imageMeta';

describe('imageMeta', () => {
  it('derives portrait and landscape orientation', () => {
    expect(deriveOrientation(1200, 800)).toBe('landscape');
    expect(deriveOrientation(800, 1200)).toBe('portrait');
  });

  it('flags low resolution images under 600px shortest side', () => {
    expect(isLowResolution(599, 900)).toBe(true);
    expect(isLowResolution(600, 900)).toBe(false);
    expect(isLowResolution(0, 0)).toBe(false);
  });

  it('rejects unsupported MIME types and oversized files', () => {
    expect(() => validateUploadFile({ type: 'image/svg+xml', size: 1000 })).toThrow(
      'INVALID_MIME_TYPE'
    );
    expect(() => validateUploadFile({ type: 'image/png', size: MAX_UPLOAD_BYTES + 1 })).toThrow(
      'FILE_TOO_LARGE'
    );
    expect(() => validateUploadFile({ type: 'image/png', size: 1024 })).not.toThrow();
  });
});
