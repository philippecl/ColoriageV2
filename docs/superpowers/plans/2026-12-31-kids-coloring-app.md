# Kids Coloring & Painting Print App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a bilingual (`fr`/`nl`), light/dark-mode iPad PWA where Sasha, Eliott, and Stijn pick from 15 age- and preference-matched coloring sheets with per-child print cooldowns, backed by a Google Apps Script JSON API, Google Drive image folder, Google Sheet database, Serper.dev image search, and GitHub Pages hosting.

**Architecture:** Option B separates a static React 19 + TypeScript + Vite + Tailwind v4 PWA (hosted on GitHub Pages with `base: './'` and hash routing `#/`, `#/kid/:kidId`, `#/parent`) from a single bound Google Apps Script Web App (`apps-script/Code.gs`, deployed `Execute as: Me`, `Access: Anyone`) using `text/plain` POST requests to avoid CORS preflights, `LockService` around Sheet writes, and `ScriptProperties` for secrets. All progress is logged step-by-step in `reference-progress.md` as each task completes.

**Tech Stack:** Vite 6, React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `vite-plugin-pwa`, Vitest + `@testing-library/react` + `jsdom`, Playwright, Google Apps Script (`Code.gs`), Serper.dev Images API, GitHub Actions (GitHub Pages).

**Spec:** [reference-specification.md](../../../reference-specification.md) · **Architecture:** [reference-architecture.md](../../../reference-architecture.md) · **Progress Tracker:** [reference-progress.md](../../../reference-progress.md)

## Global Constraints

- **Target devices:** iPad (iPadOS Safari & Chrome, PWA Add-to-Home-Screen friendly); strict `5 × 3` grid on iPad landscape (`1024×768`, `1194×834`, `1366×1024`), clean reflow (e.g. `3 × 5`) on portrait.
- **Languages:** 100% of visible UI translated in French (`fr`, initial default) and Dutch (`nl`); global toggle persists in `localStorage`.
- **Theme:** Light (`#FFFBF5` canvas, `#FFFFFF` cards, `#1E293B` ink) and Dark (`#0F172A` canvas, `#1E293B` cards, `#F8FAFC` ink); coloring sheet images ALWAYS sit on a `#F8FAFC` paper frame in Dark mode; `@media print` ALWAYS forces pure white background, black lines, zero UI chrome, A4 size, matched portrait/landscape `@page` orientation.
- **Typography & touch targets:** `Fredoka` display headings + `Nunito` UI body with rounded system fallbacks; minimum `48×48 px` touch targets; Kid Picker cards `>= 220×240 px`.
- **No Cloudflare in v1:** Zero Cloudflare Workers, KV, R2, or Pages.
- **Backend contract:** All POST requests MUST use `Content-Type: text/plain;charset=utf-8` with JSON-stringified body; responses follow `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.
- **Security:** Never embed API keys or shared secrets in frontend code. `SEARCH_API_KEY`, `DRIVE_FOLDER_ID`, `SEARCH_PROVIDER="serper"`, `SEARCH_DAILY_CAP=30` live only in Apps Script `ScriptProperties`. Parent PIN is `4–8` numeric digits (default `1234`, stored as SHA-256 hash, flagged `pin_is_default = TRUE`) with 5 consecutive failed attempts → 15-minute lockout server-side.
- **Image constraints:** Accepted MIME types `image/png`, `image/jpeg`, `image/webp`; max size `10 MB`; low-res warning `< 600 px` shortest side; ID format `drw_YYYYMMDD_<8-hex>` and `prt_YYYYMMDD_<8-hex>`; deleting a drawing trashes the Drive file and removes the `Drawings` row while keeping `PrintLog` rows intact.
- **Offline scope (v1):** Precache app shell only; cache metadata/settings/kids in `localStorage`; show bilingual offline banner and disable Print while offline.
- **Dynamic ages:** Always computed from `YYYY-MM` birthdate against current date (`floor(months_between / 12)`), never hardcoded.
- **Character matching:** Case-insensitive, accent-insensitive (`NFD` diacritic stripping), trimmed, punctuation-collapsed; matches `character_fr` OR `character_nl`; empty characters = general age-appropriate drawing.
- **API URL precedence:** `localStorage["kids_coloring_api_url"] || import.meta.env.VITE_APPS_SCRIPT_URL || ""`.
- **Progress tracking:** After every completed task, update [reference-progress.md](../../../reference-progress.md) with status, verification output, and any notes.

## Review Focus

1. **Arbitrary Drive file read via `getImageData`:** Passing a valid Google Drive file ID that is NOT in the `Drawings` sheet must return `{ ok: false, error: { code: "NOT_FOUND" } }` rather than leaking unrelated Drive files. *(Tested in Task 4 review checks & Task 5 API error handling tests.)*
2. **Brute-force PIN guessing & lockout recovery:** Five consecutive wrong PINs trigger a 15-minute lockout (`LOCKED_OUT` with `retry_after_seconds`); a correct PIN submitted during lockout must still be rejected until expiry, and a correct PIN after expiry resets the counter to `0`. *(Tested in Task 4 & Task 6 `PinModal` test.)*
3. **Cooldown integrity across devices & deleted drawings:** If a kid's latest `PrintLog` row references a drawing that was later deleted from `Drawings`, the cooldown must still remain active until expiry (or a `reset` row). If a device clock is skewed behind the server's `server_time`, cooldown display must stay non-negative and bounded. *(Tested in Task 2 `cooldown.test.ts`.)*
4. **Small or empty drawing pools & shuffle edge case:** When a kid matches `0`, `1`, or `7` drawings (`< 15`), `GalleryPage` must render without duplicating tiles or crashing and show a friendly bilingual empty/small-pool notice; when `eligible.length > 15`, Shuffle must exclude previous batch IDs first. *(Tested in Task 2 `selection.test.ts` & Task 8 `GalleryPage.test.tsx`.)*
5. **Dark-mode printing & unready high-res image:** Tapping Print while Dark mode is active and while the `sz=w2000` image falls back to `getImageData` base64 must wait until `img.complete && img.naturalWidth > 0`, never apply dark filters to `.print-sheet`, and always render white background + A4 orientation matching `drawing.orientation`. *(Tested in Task 9 `PrintPreviewModal.test.tsx` & Task 12 Playwright `app.spec.ts`.)*

---

## File Structure Map

| File(s) | Responsibility |
|---|---|
| `vite.config.ts`, `tsconfig.json`, `index.html`, `src/index.css`, `public/icons/*`, `.env.example` | Build, GitHub Pages `base: './'`, PWA shell, fonts, theme tokens, `@media print` baseline |
| `src/types/index.ts` | Shared TypeScript domain & API envelope interfaces |
| `src/lib/age.ts`, `normalize.ts`, `selection.ts`, `cooldown.ts`, `cache.ts`, `imageMeta.ts` | Pure, testable domain utilities |
| `src/i18n/fr.ts`, `src/i18n/nl.ts`, `src/i18n/index.tsx`, `src/lib/theme.tsx` | Typed FR/NL translations and Light/Dark theme context |
| `apps-script/Code.gs`, `apps-script/appsscript.json`, `apps-script/SETUP.md` | Bound Apps Script API, Sheet/Drive/Serper helpers, PIN lockout, binary dimension fallback |
| `src/api/client.ts`, `src/components/SetupUrlCard.tsx` | `text/plain` POST client, error normalization, first-launch `/exec` URL setup |
| `src/components/TopBar.tsx`, `OfflineBanner.tsx`, `CooldownRing.tsx`, `PinModal.tsx` | Shared touch-first chrome, offline banner, countdown ring, PIN keypad |
| `src/pages/KidPickerPage.tsx` | Screen 1: large kid cards, live ages & per-child cooldown badges |
| `src/pages/GalleryPage.tsx` | Screen 2: strict 5×3 landscape grid, Shuffle, thumbnail fallback |
| `src/components/PrintPreviewModal.tsx`, `src/components/PrintSheet.tsx` | Screen 3: preview, high-res preload + fallback, A4 print sheet, one-time AirPrint setup |
| `src/components/TaggingModal.tsx`, `src/components/parent/ParentDiscoverTab.tsx` | Shared ingest/edit tagging modal, Serper search, upload, paste URL |
| `src/components/parent/ParentLibraryTab.tsx`, `ParentKidsTab.tsx`, `ParentSettingsTab.tsx`, `src/pages/ParentPage.tsx` | Screen 4: PIN-gated parent portal with 4 tabs |
| `src/App.tsx`, `.github/workflows/deploy.yml`, `playwright.config.ts`, `e2e/app.spec.ts` | Hash routing, state sync, CI deployment, E2E viewport/theme/print tests |

---

### Task 1: Project Scaffold, Tooling, Theme Tokens & PWA Shell

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `.env.example`, `.gitignore`, `public/icons/icon-180.png`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `src/test/setup.ts`

**Interfaces:**
- Produces: runnable Vite + React 19 + TypeScript + Tailwind v4 + `vite-plugin-pwa` + Vitest setup, CSS variables `--color-canvas`, `--color-surface`, `--color-ink`, `--color-muted`, `--color-border`, `.paper-frame`, and `.print-sheet`.

- [ ] **Step 1: Initialize `package.json` and install dependencies**
  Install `react@^19`, `react-dom@^19`, `lucide-react` and dev deps `vite@^6`, `@vitejs/plugin-react`, `typescript`, `tailwindcss@^4`, `@tailwindcss/vite`, `vite-plugin-pwa`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@types/react`, `@types/react-dom`.
- [ ] **Step 2: Configure `vite.config.ts`, `tsconfig.json`, `.env.example`, `.gitignore`**
  Set `base: './'`, configure `VitePWA` with `registerType: 'autoUpdate'`, `manifest` (`name: "Coloriages / Kleurplaten"`, `short_name: "Coloriages"`, `display: "standalone"`, `background_color: "#FFFBF5"`, `theme_color: "#FFFBF5"`), `workbox.globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}']` (app shell only — no runtime image caching), and `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }`.
- [ ] **Step 3: Create `index.html`, `src/index.css`, and PWA icons**
  Add iPad meta tags (`viewport-fit=cover`, `apple-mobile-web-app-capable="yes"`, `apple-mobile-web-app-status-bar-style="default"`, `apple-touch-icon` pointing to `./icons/icon-180.png`), Google Fonts `Fredoka` and `Nunito`, Tailwind v4 import, Light/Dark CSS tokens (`:root` and `[data-theme="dark"]`), `.paper-frame { background-color: #F8FAFC; }`, and baseline `@media print` rules matching architecture §4.2 (explicitly resetting `filter: none` on `.print-sheet`, optional `.print-sheet.is-crisp img { filter: grayscale(100%) contrast(115%); }`). Generate simple valid SVG→PNG icons in `public/icons/`.
- [ ] **Step 4: Add smoke test `src/test/smoke.test.tsx` rendering minimal `src/App.tsx`**
  Assert the root renders without throwing.
- [ ] **Step 5: Verify build and test runner**
  Run: `npm test -- --run && npm run build`
  Expected: `PASS` and `dist/` built cleanly with `manifest.webmanifest` and relative asset paths.
- [ ] **Step 6: Update `reference-progress.md` Task 1 status and commit**

---

### Task 2: Shared Domain Types & Pure Logic

**Files:**
- Create: `src/types/index.ts`, `src/lib/age.ts`, `src/lib/normalize.ts`, `src/lib/selection.ts`, `src/lib/cooldown.ts`, `src/lib/cache.ts`, `src/lib/imageMeta.ts`
- Test: `src/test/age.test.ts`, `src/test/normalize.test.ts`, `src/test/selection.test.ts`, `src/test/cooldown.test.ts`, `src/test/cache.test.ts`, `src/test/imageMeta.test.ts`

**Interfaces:**
- Produces:
  - Types in `src/types/index.ts`: `Lang = 'fr' | 'nl'`, `ThemeMode = 'light' | 'dark'`, `Orientation = 'portrait' | 'landscape'`, `Kid`, `Drawing`, `CooldownEntry { last_timestamp: string; event_type: 'print' | 'reset' }`, `PublicSettings`, `BootstrapData`, `SearchQuota`, `ParentData`, `SearchResult`, `DrawingMetadataInput`, `ApiResponse<T>`.
  - `computeAge(birthdateYYYYMM: string, now?: Date): number`
  - `normalizeTag(input: string): string`
  - `parsePreferredCharacters(raw: string): string[]`
  - `formatPreferredCharacters(list: string[]): string`
  - `getEligibleDrawings(drawings: Drawing[], kid: Kid, now?: Date): Drawing[]`
  - `pickRandomBatch(eligible: Drawing[], count?: number, previousIds?: string[], rng?: () => number): Drawing[]`
  - `getCooldownStatus(entry: CooldownEntry | undefined, cooldownMinutes: number, nowMs: number): { active: boolean; remainingMs: number; totalMs: number; progressRatio: number }`
  - `formatRemaining(ms: number): string` (returns `MM:SS`, clamped at `00:00`)
  - `cache.ts`: `getApiUrl()`, `setApiUrl(url)`, `getStoredLang()`, `setStoredLang(lang)`, `getStoredTheme()`, `setStoredTheme(theme)`, `getPrintCrisp()`, `setPrintCrisp(v)`, `getBootstrapCache()`, `setBootstrapCache(data)`
  - `imageMeta.ts`: `ACCEPTED_MIME_TYPES`, `MAX_UPLOAD_BYTES = 10 * 1024 * 1024`, `deriveOrientation(w: number, h: number): Orientation`, `isLowResolution(w: number, h: number): boolean` (`min(w, h) > 0 && min(w, h) < 600`), `readFileAsUploadPayload(file: File): Promise<{ filename: string; mime_type: string; base64_data: string; width: number; height: number }>`, `measureRemoteImage(url: string): Promise<{ width: number; height: number } | null>`.

- [ ] **Step 1: Write failing unit tests for all pure modules**
  Include explicit assertions:
  - `age.test.ts`: Eliott (`2021-12`) is `4` on `2026-11-30` and `5` on `2026-12-01`; Stijn (`2023-12`) is `3` on `2026-12-31`; Sasha (`2018-07`) is `8` on `2026-12-31`; future birthdate clamps to `0`.
  - `normalize.test.ts`: `normalizeTag("Pat' Patrouille") === "pat patrouille"`, `normalizeTag("Pokémon!") === "pokemon"`, `normalizeTag("  Héllo—World  ") === "hello world"`.
  - `selection.test.ts`: excludes `active: false`; enforces `min_age <= age <= max_age`; matches either `character_fr` OR `character_nl`; keeps general drawings (both characters empty); `eligible.length === 0` returns `[]`; `eligible.length === 7` returns 7 unique items; `eligible.length === 20` with 15 `previousIds` puts all 5 unseen items first in the returned batch of 15.
  - `cooldown.test.ts`: `event_type === 'reset'` → `active: false`; `cooldownMinutes === 0` → `active: false`; deleted drawing referenced by latest print still keeps `active: true`; clock skew where `nowMs < lastMs` clamps `remainingMs <= totalMs` and `progressRatio` within `[0, 1]`; `formatRemaining(65_000) === '01:05'`, `formatRemaining(-500) === '00:00'`.
  - `cache.test.ts`: URL precedence `localStorage > env > ''`; corrupt JSON in `localStorage` returns `null` safely.
  - `imageMeta.test.ts`: rejects `image/svg+xml` and `> 10 MB`; `deriveOrientation(1200, 800) === 'landscape'`, `deriveOrientation(800, 1200) === 'portrait'`; `isLowResolution(599, 900) === true`, `isLowResolution(600, 900) === false`, `isLowResolution(0, 0) === false`.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm test -- --run src/test/`
  Expected: FAIL (modules not found).
- [ ] **Step 3: Implement `src/types/index.ts` and the 6 `src/lib/*.ts` modules**
  Use deterministic `rng` injection in `pickRandomBatch` (default `Math.random`) and Fisher-Yates shuffle.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm test -- --run src/test/`
  Expected: PASS (all unit tests green).
- [ ] **Step 5: Update `reference-progress.md` Task 2 status and commit**

---

### Task 3: Bilingual i18n Layer (`fr`/`nl`) & Theme Context

**Files:**
- Create: `src/i18n/fr.ts`, `src/i18n/nl.ts`, `src/i18n/index.tsx`, `src/lib/theme.tsx`
- Test: `src/test/i18n.test.ts`

**Interfaces:**
- Produces:
  - `I18nProvider` & `useI18n(): { lang: Lang; setLang: (l: Lang) => void; t: Translations }`
  - `ThemeProvider` & `useTheme(): { theme: ThemeMode; setTheme: (m: ThemeMode) => void; toggleTheme: () => void }`
  - Complete translation groups: `app`, `setup`, `topBar`, `offline`, `kidPicker`, `gallery`, `preview`, `pin`, `parent`, `discover`, `library`, `kidsTab`, `settings`, `tagging`, `errors`.

- [ ] **Step 1: Write failing parity test `src/test/i18n.test.ts`**
  Recursively collect leaf key paths from `fr` and `nl`, assert exact equality (`Object.keys` match deeply) and assert no leaf string is empty or whitespace-only.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/i18n.test.ts`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/i18n/fr.ts`, `src/i18n/nl.ts`, `src/i18n/index.tsx`, `src/lib/theme.tsx`**
  Default language: `getStoredLang() ?? defaultLanguage ?? 'fr'`. Default theme: `getStoredTheme() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')`. Sync `<html lang={lang}>` and `document.documentElement.dataset.theme = theme`.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/i18n.test.ts`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 3 status and commit**

---

### Task 4: Google Apps Script Backend (`apps-script/`)

**Files:**
- Create: `apps-script/Code.gs`, `apps-script/appsscript.json`, `apps-script/SETUP.md`

**Interfaces:**
- Implements every endpoint documented in `reference-architecture.md` §5.3:
  - `GET ?action=bootstrap`
  - `GET ?action=getImageData&drive_file_id=...` *(validates `drive_file_id` exists in `Drawings` tab!)*
  - `POST verifyPin`, `logPrint`, `getParentData`, `searchImages`, `addDrawingFromUrl`, `addDrawingUpload`, `updateDrawing`, `deleteDrawing`, `upsertKid`, `resetCooldown`, `updateSettings`, `changePin`
  - One-click `setupSheet()` function creating `Kids`, `Drawings`, `PrintLog`, `Settings` headers + Sasha/Eliott/Stijn seed rows + SHA-256(`1234`) default PIN.

- [ ] **Step 1: Write `apps-script/appsscript.json`**
  Configure V8 runtime, timezone `Europe/Brussels`, `webapp: { executeAs: "USER_DEPLOYING", access: "ANYONE_ANONYMOUS" }`, and explicit OAuth scopes (`spreadsheets`, `drive`, `script.external_request`).
- [ ] **Step 2: Write `apps-script/Code.gs`**
  Include:
  - `jsonResponse(payload)` helper via `ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON)`.
  - `withLock_(fn)` wrapping `LockService.getScriptLock().waitLock(10000)` in `try/finally`.
  - `sha256Hex_(str)` using `Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8)`.
  - `checkPinWithLockout_(pin)` storing `PIN_FAIL_COUNT` and `PIN_LOCKED_UNTIL` in `ScriptProperties`; 5 consecutive failures → 15-minute lock returning `{ code: 'LOCKED_OUT', retry_after_seconds }`; valid PIN during active lock is still rejected; valid PIN after expiry resets counter.
  - `generateId_(prefix)` returning `${prefix}_${yyyyMMdd}_${8hex}`.
  - `detectImageDimensions_(bytes, mimeType)` lightweight PNG (`IHDR`), JPEG (`SOF0`/`SOF2`), WebP (`VP8 `/`VP8L`/`VP8X`) header parser with safe `try/catch` returning `{ width: 0, height: 0 }` fallback.
  - `searchImages` calling `https://google.serper.dev/images` with `X-API-KEY`, `{ q, num: Math.min(count || 20, 20), gl: lang === 'nl' ? 'be' : 'fr', hl: lang || 'fr', safe: 'active' }`, enforcing `SEARCH_DAILY_CAP` (default `30`) using UTC counter `SEARCH_COUNT_YYYY_MM_DD`.
  - `addDrawingFromUrl` verifying HTTP 200, MIME type in `['image/png','image/jpeg','image/webp']`, size `<= 10485760`, saving `{id}_{slug}.{ext}` to `DRIVE_FOLDER_ID`.
  - `deleteDrawing` calling `DriveApp.getFileById(fileId).setTrashed(true)` (ignoring already-trashed errors), deleting the `Drawings` row, and leaving `PrintLog` rows untouched.
  - `getImageData` verifying `drive_file_id` exists in `Drawings` sheet before returning `{ mime_type, data_url }`.
  - `getParentData` returning ALL `kids`, ALL `drawings`, `print_counts` (sum of `event_type === 'print'` rows per `drawing_id`), `sheet_url`, `drive_folder_url`, `settings` (excluding `parent_pin_hash`), `cooldowns`, `search_quota`, `server_time`.
- [ ] **Step 3: Write `apps-script/SETUP.md`**
  Concise 5-minute walkthrough: create Drive folder (`Anyone with the link can view`), create Sheet, paste `Code.gs` & `appsscript.json`, run `setupSheet()`, set `ScriptProperties` (`DRIVE_FOLDER_ID`, `SEARCH_PROVIDER=serper`, `SEARCH_API_KEY`, `SEARCH_DAILY_CAP=30`), deploy Web App, copy `/exec` URL.
- [ ] **Step 4: Syntax-check `Code.gs` and cross-check every action name & field against `src/types/index.ts`**
  Run: `node --input-type=module -e "import fs from 'node:fs'; new Function(fs.readFileSync('apps-script/Code.gs','utf8')); console.log('Code.gs syntax OK');"`
  Expected: `Code.gs syntax OK`.
- [ ] **Step 5: Update `reference-progress.md` Task 4 status and commit**

---

### Task 5: Frontend API Client & First-Launch Setup Screen

**Files:**
- Create: `src/api/client.ts`, `src/components/SetupUrlCard.tsx`
- Test: `src/test/client.test.ts`

**Interfaces:**
- Consumes: `src/types/index.ts`, `src/lib/cache.ts`, `src/i18n/index.tsx`.
- Produces:
  - `ApiError` class (`code: string`, `message: string`, `retryAfterSeconds?: number`)
  - `createApiClient(baseUrl: string)` exposing typed methods matching all 14 backend actions (`bootstrap`, `getImageData`, `verifyPin`, `logPrint`, `getParentData`, `searchImages`, `addDrawingFromUrl`, `addDrawingUpload`, `updateDrawing`, `deleteDrawing`, `upsertKid`, `resetCooldown`, `updateSettings`, `changePin`).
  - `SetupUrlCard({ onConnected: (url: string, data: BootstrapData) => void })`.

- [ ] **Step 1: Write failing tests in `src/test/client.test.ts`**
  Assert: POST sends `Content-Type: text/plain;charset=utf-8` (not `application/json`), body contains JSON-stringified `{ action, ... }`, `{ ok: false, error: { code: 'LOCKED_OUT', ... } }` throws `ApiError` with `code === 'LOCKED_OUT'`, `fetch` rejection throws `ApiError` with `code === 'NETWORK_ERROR'`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/client.test.ts`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/api/client.ts` and `src/components/SetupUrlCard.tsx`**
  `SetupUrlCard` validates `https://script.google.com/` prefix, calls `bootstrap()` to test connectivity, persists URL via `setApiUrl(url)` on success, and renders bilingual error feedback on failure.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/client.test.ts`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 5 status and commit**

---

### Task 6: Shared Shell Components

**Files:**
- Create: `src/components/TopBar.tsx`, `src/components/OfflineBanner.tsx`, `src/components/CooldownRing.tsx`, `src/components/PinModal.tsx`
- Test: `src/test/sharedComponents.test.tsx`

**Interfaces:**
- Produces:
  - `TopBar({ title: string; onBack?: () => void; onOpenParent?: () => void; centerSlot?: ReactNode })`
  - `OfflineBanner({ isOffline: boolean })`
  - `CooldownRing({ remainingMs: number; totalMs: number; size?: number })`
  - `PinModal({ open: boolean; title: string; onClose: () => void; onVerify: (pin: string) => Promise<{ ok: true } | { ok: false; code: string; retryAfterSeconds?: number }> })`

- [ ] **Step 1: Write failing tests in `src/test/sharedComponents.test.tsx`**
  Test: toggling FR/NL in `TopBar` translates labels; `OfflineBanner` hides when online and renders bilingual message when offline; `CooldownRing` renders `MM:SS` text; `PinModal` keypad enters 4–8 digits, submits, and displays lockout message on `LOCKED_OUT`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/sharedComponents.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement all 4 components**
  Keep all buttons `>= min-h-12 min-w-12` (`48×48 px`), crisp focus rings, accessible `aria-label`s, and playful rounded corners.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/sharedComponents.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 6 status and commit**

---

### Task 7: Kid Picker Page (`#/`)

**Files:**
- Create: `src/pages/KidPickerPage.tsx`
- Test: `src/test/KidPickerPage.test.tsx`

**Interfaces:**
- Consumes: `TopBar`, `CooldownRing`, `computeAge`, `getCooldownStatus`, `formatRemaining`.
- Produces: `KidPickerPage({ kids: Kid[]; cooldowns: Record<string, CooldownEntry>; cooldownMinutes: number; nowMs: number; activeDrawingCount: number; onSelectKid: (kidId: string) => void; onOpenParent: () => void })`.

- [ ] **Step 1: Write failing tests in `src/test/KidPickerPage.test.tsx`**
  Assert Sasha (`8 ans`), Eliott (`5 ans`), Stijn (`3 ans`) render in `sort_order`, inactive kids are hidden, Sasha on cooldown shows countdown badge while Eliott and Stijn show Ready badge, tapping a kid invokes `onSelectKid(kid.id)`, and `activeDrawingCount === 0` displays the subtle first-setup notice.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/KidPickerPage.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/pages/KidPickerPage.tsx`**
  Large responsive touch cards (`min-h-[240px] min-w-[220px]`), tinted subtly with `kid.accent_color`, emoji avatar, bold `Fredoka` name, dynamic age, Ready/Cooldown pill.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/KidPickerPage.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 7 status and commit**

---

### Task 8: Drawing Gallery Page (`#/kid/:kidId`)

**Files:**
- Create: `src/pages/GalleryPage.tsx`
- Test: `src/test/GalleryPage.test.tsx`

**Interfaces:**
- Consumes: `TopBar`, `getEligibleDrawings`, `pickRandomBatch`, `computeAge`, `driveThumbnailUrl`.
- Produces: `GalleryPage({ kid: Kid; drawings: Drawing[]; cooldownEntry?: CooldownEntry; cooldownMinutes: number; nowMs: number; onBack: () => void; onOpenParent: () => void; onSelectDrawing: (drawing: Drawing) => void; fetchImageFallback: (driveFileId: string) => Promise<string | null> })`.

- [ ] **Step 1: Write failing tests in `src/test/GalleryPage.test.tsx`**
  Assert: 20 eligible drawings → renders 15 tiles; tapping Shuffle requests a new batch excluding previous 15 first; 6 eligible drawings → renders 6 tiles (no duplicates) with subtle small-pool notice; 0 eligible drawings → bilingual empty state + Parent shortcut button; image `onError` triggers `fetchImageFallback` and swaps `src`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/GalleryPage.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/pages/GalleryPage.tsx`**
  Strict `grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4` sized to fit iPad landscape (`1024×768` / `1194×834`) in one viewport height; `.paper-frame` around every thumbnail; eager `<img>` loading with shimmer skeleton; subtle localized character/subject caption only on hover/secondary label so thumbnails stay clean.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/GalleryPage.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 8 status and commit**

---

### Task 9: Print Preview Modal, A4 Print Sheet & One-Time AirPrint Setup

**Files:**
- Create: `src/components/PrintSheet.tsx`, `src/components/PrintPreviewModal.tsx`
- Test: `src/test/PrintPreviewModal.test.tsx`

**Interfaces:**
- Produces:
  - `PrintSheet({ imageSrc: string | null; orientation: Orientation; crisp: boolean })`
  - `PrintPreviewModal({ drawing: Drawing | null; kid: Kid; cooldownEntry?: CooldownEntry; cooldownMinutes: number; nowMs: number; isOffline: boolean; printerSetupDone: boolean; printerNote: string; onClose: () => void; onRequestPrint: (opts: { drawing: Drawing; imageSrc: string; overridePin?: string }) => Promise<void>; onVerifyOverridePin: (pin: string) => Promise<{ ok: true } | { ok: false; code: string; retryAfterSeconds?: number }>; onConfirmPrinterSetup: (note: string) => Promise<void>; fetchImageFallback: (driveFileId: string) => Promise<string | null> })`.

- [ ] **Step 1: Write failing tests in `src/test/PrintPreviewModal.test.tsx`**
  Assert: active cooldown hides active Print button and renders `CooldownRing` + Parent Override trigger; offline disables Print; successful `onVerifyOverridePin` triggers `onRequestPrint` with `overridePin`; `!printerSetupDone` shows one-time AirPrint walkthrough; `PrintSheet` injects `<style>@page { size: A4 landscape; margin: 0; }</style>` when `orientation === 'landscape'` and never applies `invert()`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/PrintPreviewModal.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/components/PrintSheet.tsx` and `src/components/PrintPreviewModal.tsx`**
  Preload `https://drive.google.com/thumbnail?id=${drive_file_id}&sz=w2000`; fall back to `fetchImageFallback` on error. Keep crisp grayscale/contrast toggle persisted via `getPrintCrisp`/`setPrintCrisp`. Before invoking `window.print()`, wait for image readiness (`complete && naturalWidth > 0`) on a next animation frame.
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/PrintPreviewModal.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 9 status and commit**

---

### Task 10: Parent Tagging Modal & Discover Tab

**Files:**
- Create: `src/components/TaggingModal.tsx`, `src/components/parent/ParentDiscoverTab.tsx`
- Test: `src/test/TaggingModal.test.tsx`

**Interfaces:**
- Produces:
  - `TaggingModal`: handles `create-url`, `create-upload`, and `edit` modes with fields `min_age`, `max_age`, `character_fr`, `character_nl`, `subject_fr` (req), `subject_nl` (req), `orientation` (auto-detected, editable), `active` (in edit mode), autocomplete `<datalist>` from existing library tags, low-res `< 600 px` warning, and hotlink-failure error message prompting upload.
  - `ParentDiscoverTab`: Serper.dev search bar, quick-fill chips (kid preferred characters + common subjects), printable line-art query helper toggle, daily quota pill, results grid (preview, dimensions, source domain, Add button), plus **Upload from device** and **Paste Image URL** controls feeding the same `TaggingModal`.

- [ ] **Step 1: Write failing tests in `src/test/TaggingModal.test.tsx`**
  Assert: blocks submit when `subject_fr` or `subject_nl` is empty or `min_age > max_age`; shows low-resolution warning when `width: 400, height: 500`; calls `onSave` with exact normalized payload on valid input; renders hotlink fallback copy when `onSave` throws `HOTLINK_BLOCKED`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/TaggingModal.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement `src/components/TaggingModal.tsx` and `src/components/parent/ParentDiscoverTab.tsx`**
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/TaggingModal.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 10 status and commit**

---

### Task 11: Parent Library, Kids, Settings Tabs & Page Shell

**Files:**
- Create: `src/components/parent/ParentLibraryTab.tsx`, `src/components/parent/ParentKidsTab.tsx`, `src/components/parent/ParentSettingsTab.tsx`, `src/pages/ParentPage.tsx`
- Test: `src/test/ParentPage.test.tsx`

**Interfaces:**
- Produces: `ParentPage` combining `TopBar`, default-PIN warning banner (`pin_is_default === true`), 4 tabs (`Discover`, `Library`, `Kids`, `Settings`), and session PIN management (kept in memory only; cleared on Lock/Exit).

- [ ] **Step 1: Write failing tests in `src/test/ParentPage.test.tsx`**
  Assert: default-PIN banner appears when `pin_is_default === true` and navigates to Settings on click; Library tab filters by kid/status and displays `print_counts[drawing.id]`; Kids tab displays live computed age, eligible pool count, and invokes `onResetCooldown(kid.id)`; Settings tab validates new PIN matches `/^\d{4,8}$/` and renders Sheet/Drive quick links.
- [ ] **Step 2: Run test to verify failure**
  Run: `npm test -- --run src/test/ParentPage.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement `ParentLibraryTab.tsx`, `ParentKidsTab.tsx`, `ParentSettingsTab.tsx`, and `ParentPage.tsx`**
- [ ] **Step 4: Run test to verify pass**
  Run: `npm test -- --run src/test/ParentPage.test.tsx`
  Expected: PASS.
- [ ] **Step 5: Update `reference-progress.md` Task 11 status and commit**

---

### Task 12: Integration, GitHub Pages Workflow, Playwright E2E/Print Suite & Final Verification

**Files:**
- Modify: `src/App.tsx`
- Create: `.github/workflows/deploy.yml`, `playwright.config.ts`, `e2e/app.spec.ts`

**Interfaces:**
- Wires hash router (`#/`, `#/kid/:kidId`, `#/parent`), `localStorage` bootstrap cache + background refresh, `online`/`offline` listeners, `PinModal` gate for Parent route, `PrintPreviewModal`, global `PrintSheet`, and `SetupUrlCard`.

- [ ] **Step 1: Implement full `src/App.tsx` wiring**
  Mount `ThemeProvider`, `I18nProvider`, `OfflineBanner`, hash route listener, instant render from `getBootstrapCache()` followed by background `api.bootstrap()` refresh, `window.setInterval` 1s tick for live cooldowns, and `PrintSheet` rendered at root level.
- [ ] **Step 2: Create `.github/workflows/deploy.yml`**
  On push to `main`: checkout, Node 22, `npm ci`, `npm test -- --run`, `npm run build` (passing optional `${{ secrets.VITE_APPS_SCRIPT_URL }}`), deploy `dist/` via `actions/upload-pages-artifact` + `actions/deploy-pages`.
- [ ] **Step 3: Create `playwright.config.ts` and `e2e/app.spec.ts`**
  Intercept Apps Script URL with `page.route` fixture returning 3 kids + 20 drawings. Assert:
  - iPad landscape `1024×768` & `1194×834`: 5-column × 3-row gallery renders 15 tiles cleanly.
  - iPad portrait `768×1024`: gallery reflows to 3 columns without horizontal overflow.
  - FR ↔ NL toggle translates UI and persists across `page.reload()`.
  - Dark mode keeps `.paper-frame` background `rgb(248, 250, 252)` (`#F8FAFC`).
  - `page.emulateMedia({ media: 'print' })` with Print Preview open hides `TopBar`, shows `.print-sheet`, and forces white `#ffffff` background even while Dark mode is active.
- [ ] **Step 4: Run full verification suite**
  Run: `npm test -- --run && npm run build && npx playwright test`
  Expected: All Vitest tests PASS, production build succeeds, all Playwright tests PASS.
- [ ] **Step 5: Update `reference-progress.md` with exact verification results and commit**

---

## Self-Review Checklist (Completed)

- **Spec coverage:** Every acceptance criterion in `reference-specification.md` §6 maps to Tasks 1–12.
- **Type & API consistency:** Every action name (`bootstrap`, `getImageData`, `verifyPin`, `logPrint`, `getParentData`, `searchImages`, `addDrawingFromUrl`, `addDrawingUpload`, `updateDrawing`, `deleteDrawing`, `upsertKid`, `resetCooldown`, `updateSettings`, `changePin`) matches identically across `reference-architecture.md`, Task 4, Task 5, and Tasks 7–11.
- **Review Focus coverage:** All 5 high-risk failure modes have dedicated tests assigned in Tasks 2, 4, 5, 6, 8, 9, and 12.
- **Proportion:** Plan specifies exact contracts, signatures, values, and test assertions without dumping implementation transcripts.
