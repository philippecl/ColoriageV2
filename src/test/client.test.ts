import { describe, it, expect, vi, afterEach } from 'vitest';
import { createApiClient, ApiError } from '../api/client';

describe('API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends POST with text/plain content type and JSON stringified body', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ ok: true, data: { valid: true, pin_is_default: true } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = createApiClient('https://script.google.com/macros/s/test/exec');
    const res = await client.verifyPin('1234');

    expect(res.valid).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://script.google.com/macros/s/test/exec',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'verifyPin', pin: '1234' }),
      })
    );
  });

  it('throws ApiError with retryAfterSeconds on LOCKED_OUT', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({
          ok: false,
          error: { code: 'LOCKED_OUT', message: 'Locked', retry_after_seconds: 900 },
        }),
      })
    );

    const client = createApiClient('https://script.google.com/macros/s/test/exec');
    await expect(client.verifyPin('0000')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'LOCKED_OUT',
      retryAfterSeconds: 900,
    });
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const client = createApiClient('https://script.google.com/macros/s/test/exec');
    await expect(client.bootstrap()).rejects.toBeInstanceOf(ApiError);
    await expect(client.bootstrap()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
