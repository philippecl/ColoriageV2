export type Lang = 'fr' | 'nl';
export type ThemeMode = 'light' | 'dark';
export type Orientation = 'portrait' | 'landscape';

export interface Kid {
  id: string;
  name: string;
  birthdate: string; // YYYY-MM
  preferred_characters: string; // comma-separated
  avatar_emoji: string;
  accent_color: string;
  active: boolean;
  sort_order: number;
}

export interface Drawing {
  id: string;
  drive_file_id: string;
  drive_url: string;
  min_age: number;
  max_age: number;
  character_fr: string;
  character_nl: string;
  subject_fr: string;
  subject_nl: string;
  orientation: Orientation;
  width: number;
  height: number;
  source_url: string;
  source_type: 'search' | 'upload' | 'url';
  added_at: string;
  active: boolean;
  assigned_kids?: string[];
}

export interface CooldownEntry {
  last_timestamp: string;
  event_type: 'print' | 'reset';
}

export interface PublicSettings {
  cooldown_minutes: number;
  default_language: Lang;
  printer_setup_done: boolean;
  printer_note: string;
}

export interface SearchQuota {
  used: number;
  cap: number;
  remaining: number;
  date: string;
}

export interface BootstrapData {
  kids: Kid[];
  drawings: Drawing[];
  cooldowns: Record<string, CooldownEntry>;
  settings: PublicSettings;
  server_time: string;
}

export interface ParentData extends BootstrapData {
  print_counts: Record<string, number>;
  sheet_url: string;
  drive_folder_url: string;
  search_quota: SearchQuota;
  pin_is_default: boolean;
}

export interface SearchResult {
  title: string;
  image_url: string;
  thumbnail_url: string;
  width: number;
  height: number;
  source_domain: string;
}

export interface DrawingMetadataInput {
  min_age: number;
  max_age: number;
  character_fr: string;
  character_nl: string;
  subject_fr: string;
  subject_nl: string;
  orientation: Orientation;
  width?: number;
  height?: number;
  source_url?: string;
  active?: boolean;
}

export interface UploadPayload {
  filename: string;
  mime_type: string;
  base64_data: string;
  width: number;
  height: number;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; retry_after_seconds?: number } };

export interface ImageDataResponse {
  mime_type: string;
  data_url: string;
}

export interface VerifyPinResponse {
  valid: boolean;
  pin_is_default: boolean;
}

export interface LogPrintResponse {
  print_id: string;
  cooldown: CooldownEntry;
  server_time: string;
}

export interface SearchImagesResponse {
  results: SearchResult[];
  search_quota: SearchQuota;
}
