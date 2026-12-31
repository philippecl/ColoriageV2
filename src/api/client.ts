import type {
  ApiResponse,
  BootstrapData,
  Drawing,
  DrawingMetadataInput,
  ImageDataResponse,
  Kid,
  Lang,
  LogPrintResponse,
  ParentData,
  PublicSettings,
  SearchImagesResponse,
  UploadPayload,
  VerifyPinResponse,
} from '../types';

export class ApiError extends Error {
  code: string;
  retryAfterSeconds?: number;

  constructor(code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function createApiClient(baseUrl: string) {
  const cleanUrl = baseUrl.trim();

  async function requestGet<T>(params: Record<string, string>): Promise<T> {
    const url = new URL(cleanUrl);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    let res: Response;
    try {
      res = await fetch(url.toString(), { method: 'GET' });
    } catch (err) {
      throw new ApiError('NETWORK_ERROR', err instanceof Error ? err.message : 'Network error');
    }

    const json = (await res.json()) as ApiResponse<T>;
    if (!json.ok) {
      throw new ApiError(json.error.code, json.error.message, json.error.retry_after_seconds);
    }
    return json.data;
  }

  async function requestPost<T>(body: Record<string, unknown>): Promise<T> {
    let res: Response;
    try {
      res = await fetch(cleanUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw new ApiError('NETWORK_ERROR', err instanceof Error ? err.message : 'Network error');
    }

    const json = (await res.json()) as ApiResponse<T>;
    if (!json.ok) {
      throw new ApiError(json.error.code, json.error.message, json.error.retry_after_seconds);
    }
    return json.data;
  }

  return {
    bootstrap: () => requestGet<BootstrapData>({ action: 'bootstrap' }),
    getImageData: (driveFileId: string) =>
      requestGet<ImageDataResponse>({ action: 'getImageData', drive_file_id: driveFileId }),
    verifyPin: (pin: string) => requestPost<VerifyPinResponse>({ action: 'verifyPin', pin }),
    logPrint: (payload: {
      kid_id: string;
      drawing_id: string;
      override_by_parent?: boolean;
      pin?: string;
    }) => requestPost<LogPrintResponse>({ action: 'logPrint', ...payload }),
    getParentData: (pin: string) => requestPost<ParentData>({ action: 'getParentData', pin }),
    syncDriveFolder: (pin: string) =>
      requestPost<{ added: number }>({ action: 'syncDriveFolder', pin }),
    searchImages: (pin: string, query: string, lang: Lang, count: number = 20) =>
      requestPost<SearchImagesResponse>({ action: 'searchImages', pin, query, lang, count }),
    addDrawingFromUrl: (pin: string, imageUrl: string, metadata: DrawingMetadataInput) =>
      requestPost<Partial<Drawing>>({
        action: 'addDrawingFromUrl',
        pin,
        image_url: imageUrl,
        metadata,
      }),
    addDrawingUpload: (pin: string, payload: UploadPayload, metadata: DrawingMetadataInput) =>
      requestPost<Partial<Drawing>>({
        action: 'addDrawingUpload',
        pin,
        ...payload,
        metadata,
      }),
    updateDrawing: (pin: string, id: string, metadata: Partial<DrawingMetadataInput>) =>
      requestPost<{ id: string }>({ action: 'updateDrawing', pin, id, metadata }),
    deleteDrawing: (pin: string, id: string) =>
      requestPost<{ deleted: string }>({ action: 'deleteDrawing', pin, id }),
    upsertKid: (pin: string, kid: Partial<Kid>) =>
      requestPost<{ id: string }>({ action: 'upsertKid', pin, kid }),
    resetCooldown: (pin: string, kidId: string) =>
      requestPost<{ cooldown: { last_timestamp: string; event_type: 'reset' } }>({
        action: 'resetCooldown',
        pin,
        kid_id: kidId,
      }),
    updateSettings: (pin: string, settings: Partial<PublicSettings>) =>
      requestPost<PublicSettings>({ action: 'updateSettings', pin, settings }),
    changePin: (pin: string, newPin: string) =>
      requestPost<{ changed: boolean }>({ action: 'changePin', pin, new_pin: newPin }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
