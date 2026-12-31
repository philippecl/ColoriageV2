# Reference Progress — Kids Coloring & Painting Print App

> **Purpose:** Living, step-by-step construction tracker documenting every phase, task, file created, verification command, result, and decision as the app is built.  
> **Workspace Path:** `/Users/philippe/Library/CloudStorage/GoogleDrive-pclabots@gmail.com/My Drive/AI Apps/Coloriage`  
> **Status:** Implemented & Deployed to GitHub Pages (`https://philippecl.github.io/ColoriageV2/`)  
> **Last Updated:** 2026-12-31  
> **Repository:** `https://github.com/philippecl/ColoriageV2`  
> **Companions:** [reference-specification.md](./reference-specification.md) · [reference-architecture.md](./reference-architecture.md) · [Implementation Plan](./docs/superpowers/plans/2026-12-31-kids-coloring-app.md)

---

## Overall Progress Summary

| Phase | Scope | Tasks | Status | Verification Gate |
|---|---|---|---|---|
| **0. Planning & Alignment** | Audit & harmonize spec/architecture, create tracker & plan | P0 | ✅ Done | Cross-doc consistency audit complete |
| **1. Scaffold & Theme** | Vite + React 19 + TS + Tailwind v4 + PWA + Vitest setup | Task 1 | ✅ Done | `npm run build` & `npm run test` green |
| **2. Pure Domain Logic** | Types, `age`, `normalize`, `selection`, `cooldown`, `cache`, `imageMeta` | Task 2 | ✅ Done | All unit tests green (boundary + Google Sheets Date fix) |
| **3. i18n & Theme Context** | Complete FR/NL dictionaries, `useI18n`, `useTheme` | Task 3 | ✅ Done | Parity test (`keys(fr) === keys(nl)`) green |
| **4. Apps Script Backend** | `Code.gs`, `appsscript.json`, `SETUP.md` (Sheet/Drive/PIN lockout) | Task 4 | ✅ Done | `Code.gs syntax OK` + live `bootstrap` verified |
| **5. API Client & Setup** | Typed `client.ts` (`text/plain` POST), `SetupUrlCard` | Task 5 | ✅ Done | Mocked fetch unit tests green |
| **6. Shared UI Shell** | `TopBar`, `OfflineBanner`, `CooldownRing`, `PinModal` | Task 6 | ✅ Done | Component tests green |
| **7. Kid Experience** | `KidPickerPage`, `GalleryPage` (5×3), `PrintPreviewModal`, `PrintSheet` | Tasks 7–9 | ✅ Done | Component tests + print CSS verified |
| **8. Parent Portal** | `TaggingModal`, `Discover` (Upload + URL only), `Library`, `Kids`, `Settings`, `ParentPage` | Tasks 10–11 | ✅ Done | Build & tests green |
| **9. E2E, CI & Deployment** | GitHub Actions GitHub Pages workflow, Playwright config/spec | Task 12 | ✅ Done | `37/37` Vitest tests, `npm run build` green, deployed |
| **10. Live Setup & Smoke Test** | Drive folder, Sheet, Apps Script Web App, `VITE_APPS_SCRIPT_URL` secret | Manual | 🔄 In Progress | `bootstrap` live; fixing image upload error |

---

## Recent Decisions & Live Updates (2026-12-31)

- **Simplified ingestion (no external search API):** Removed the external search bar from `ParentDiscoverTab.tsx` and dropped `SEARCH_API_KEY` / `SEARCH_CX` / `SEARCH_PROVIDER` requirements from `apps-script/SETUP.md`. Drawings are added manually via **Upload from device**, **Paste Image URL**, or directly into the Google Drive folder (`DRIVE_FOLDER_ID`).
- **GitHub Pages deployment:** Pushed to `https://github.com/philippecl/ColoriageV2` (`main`). Repository secret `VITE_APPS_SCRIPT_URL` is configured and GitHub Actions workflow (`deploy.yml`) builds and deploys automatically.
- **Age calculation fix (`0dd860f`):** Google Sheets auto-converts `YYYY-MM` values (e.g., `2018-07`) into full Date strings (e.g., `"Sun Jul 01 2018 00:00:00 GMT+0200..."`). Updated `src/lib/age.ts` to parse `YYYY-MM`, ISO timestamps, and full JS/Sheets Date strings. Verified with unit tests (`37/37` passing).
- **Error visibility fix (`0dd860f`):** Updated `TaggingModal.tsx` to display the backend `ApiError.message` when adding an image fails, making it easy to diagnose `DRIVE_FOLDER_ID` or Drive permission issues.
- **One-click Drive sync (`8b440e7`, `b1aee39`):** Added `syncDriveFolder()` in `apps-script/Code.gs` and the **"Enregistrer les dessins du dossier" / "Tekeningen uit map registreren"** button in `ParentDiscoverTab.tsx` to auto-register PNG/JPG/WebP files dropped in the `Coloriages` Drive folder.
- **Per-kid `'y'` column assignment (`56cdacd`):** Added `assigned_kids` support in `Code.gs` (`readDrawings_`), `src/types/index.ts`, and `src/lib/selection.ts`. Marking `'y'` in a kid's column (`sasha`, `eliott`, `stijn`) in the `Drawings` Sheet tab shows that drawing **only** for the marked kid(s).
- **3 × 3 Gallery grid (`f3a9025`):** Updated `GalleryPage.tsx` to show **9 thumbnails** (`grid-cols-3`) instead of 15.
- **Cross-platform print scaling fix (`7857d67`, `ab556b0`):** Updated `src/index.css` and `PrintSheet.tsx` to use static flow, `95vh` max height, `object-fit: contain`, and `@page { size: A4 <orientation>; margin: 8mm; }` for reliable fit-to-page printing on both macOS and iPadOS AirPrint.
- **Direct Apps Script deployment via `clasp`:** Configured `apps-script/.clasp.json` and deployed version **`@2`** of `AKfycbzbETtYRaMOkBq9YrQBGyOqCGi7EZ9kkPUctSi_Odh-0vw2V4yD30TD5s_u3o3DQHQX` (`clasp push --force && clasp deploy`).
- **User guide created:** Added [reference-userguide.md](./reference-userguide.md) with **Kids** and **Parents** chapters.

---

## Step-by-Step Build Log

### Phase 0 — Planning & Documentation Alignment
- [x] **0.1** Migrated active project path from OneDrive to Google Drive (`/Users/philippe/Library/CloudStorage/GoogleDrive-pclabots@gmail.com/My Drive/AI Apps/Coloriage`).
- [x] **0.2** Read and audited [reference-specification.md](./reference-specification.md) and [reference-architecture.md](./reference-architecture.md).
- [x] **0.3** Harmonized both documents:
  - PIN rule aligned to 4–8 numeric digits (default `1234`, flagged `pin_is_default = TRUE`) with 5-failure / 15-minute server-side lockout.
  - ID format standardized to `drw_YYYYMMDD_<8-hex>` and `prt_YYYYMMDD_<8-hex>`.
  - Added PIN-protected `getParentData` endpoint (returns all kids/drawings including inactive, `print_counts`, `sheet_url`, `drive_folder_url`, and `search_quota`) while keeping public `bootstrap` lean.
  - Specified `PrintLog` rows remain intact when a drawing is deleted (prevents breaking cooldown history).
  - Documented image dimension measurement (browser-side + binary header fallback in Apps Script).
  - Documented Serper.dev exact request contract, UTC daily cap counter, and `localStorage` vs `VITE_APPS_SCRIPT_URL` precedence.
  - Finalized typography (`Fredoka` + `Nunito`), light/dark palette (`#FFFBF5` / `#0F172A` with `#F8FAFC` paper frame), default kid avatars/colors, `base: './'` for GitHub Pages, and test stack (`Vitest` + `Playwright`).
- [x] **0.4** Created this living progress tracker (`reference-progress.md`).
- [x] **0.5** Created detailed TDD implementation plan (`docs/superpowers/plans/2026-12-31-kids-coloring-app.md`).

> **Note before Phase 1:** Open `/Users/philippe/Library/CloudStorage/GoogleDrive-pclabots@gmail.com/My Drive/AI Apps/Coloriage` directly as the active workspace folder in Antigravity so terminal commands (`npm`, `git`, `vitest`, `playwright`) execute inside the project directory.

---

### Task 1 — Project Scaffold, Tooling, Theme Tokens & PWA Shell
- **Status:** ⬜ Pending
- **Files planned:** `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `public/icons/*`, `.env.example`, `.gitignore`
- [ ] Initialize Vite + React 19 + TypeScript project with Tailwind CSS v4, `lucide-react`, `vite-plugin-pwa`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
- [ ] Configure `vite.config.ts` with `base: './'`, PWA manifest (app shell precache only, `display: standalone`), and Vitest config.
- [ ] Add `index.html` with iPad meta tags (`apple-mobile-web-app-capable`, `apple-touch-icon`) and `Fredoka`/`Nunito` fonts.
- [ ] Define CSS theme tokens (`light` `#FFFBF5` / `dark` `#0F172A` / `.paper-frame` `#F8FAFC`) and base `@media print` rules in `src/index.css`.
- [ ] Generate crisp SVG/PNG PWA icons (`180x180`, `192x192`, `512x512`).
- [ ] Verify: `npm run build && npm test -- --run`.
- **Notes / Issues:** *(fill in during build)*

### Task 2 — Shared Domain Types & Pure Logic
- **Status:** ⬜ Pending
- **Files planned:** `src/types/index.ts`, `src/lib/age.ts`, `src/lib/normalize.ts`, `src/lib/selection.ts`, `src/lib/cooldown.ts`, `src/lib/cache.ts`, `src/lib/imageMeta.ts`, `src/test/*.test.ts`
- [ ] Define shared TypeScript interfaces (`Kid`, `Drawing`, `CooldownEntry`, `PublicSettings`, `BootstrapData`, `ParentData`, `SearchResult`, `SearchQuota`, `ApiResponse`).
- [ ] Implement & test `computeAge` (Dec/Jan boundaries, future birthdate clamp to `0`).
- [ ] Implement & test `normalizeTag` (case, accents, apostrophes, extra spaces).
- [ ] Implement & test `getEligibleDrawings` & `pickRandomBatch` (equal pool, `<15` items, `>15` non-repeat preference, inactive exclusion, general drawings).
- [ ] Implement & test `getCooldownStatus` & `formatRemaining` (`reset` event, `0` minutes disabled, server clock skew clamped, `MM:SS` formatting).
- [ ] Implement & test `cache.ts` (safe JSON `localStorage` read/write, API URL, language, theme, bootstrap snapshot).
- [ ] Implement & test `imageMeta.ts` (MIME validation, 10 MB cap, orientation helper, browser base64 + dimension reader).
- [ ] Verify: `npm test -- --run src/test/`.
- **Notes / Issues:** *(fill in during build)*

### Task 3 — Bilingual i18n Layer (`fr`/`nl`) & Theme Context
- **Status:** ⬜ Pending
- **Files planned:** `src/i18n/fr.ts`, `src/i18n/nl.ts`, `src/i18n/index.tsx`, `src/lib/theme.tsx`, `src/test/i18n.test.ts`
- [ ] Author complete FR and NL dictionaries typed against a shared key schema so missing keys fail TypeScript compilation.
- [ ] Implement `I18nProvider` & `useI18n` (persists to `localStorage`, updates `<html lang>`).
- [ ] Implement `ThemeProvider` & `useTheme` (`prefers-color-scheme` initial default, persists to `localStorage`, toggles `data-theme` / `.dark` class).
- [ ] Verify: FR/NL key-parity & non-empty value tests pass.
- **Notes / Issues:** *(fill in during build)*

### Task 4 — Google Apps Script Backend
- **Status:** ⬜ Pending
- **Files planned:** `apps-script/Code.gs`, `apps-script/appsscript.json`, `apps-script/SETUP.md`
- [ ] Implement `setupSheet()` one-click initializer creating `Kids`, `Drawings`, `PrintLog`, `Settings` headers + Sasha/Eliott/Stijn seed rows + SHA-256(`1234`) default PIN.
- [ ] Implement `doGet` (`bootstrap`, `getImageData`) and `doPost` (`text/plain` JSON body parser + router).
- [ ] Validate `drive_file_id` belongs to `Drawings` table inside `getImageData` (prevents arbitrary Drive file reads).
- [ ] Implement SHA-256 PIN verification with `PropertiesService` brute-force lockout (5 consecutive failures → 15-min lock, reset on success).
- [ ] Implement `LockService.getScriptLock().waitLock(10000)` around all Sheet mutations.
- [ ] Implement `getParentData`, `searchImages` (Serper.dev + safe search + UTC daily cap), `addDrawingFromUrl` (MIME + 10 MB + binary PNG/JPEG/WebP header dimension fallback), `addDrawingUpload`, `updateDrawing`, `deleteDrawing` (trashes Drive file, preserves `PrintLog`), `upsertKid`, `resetCooldown`, `updateSettings`, `changePin`, `logPrint`, `verifyPin`.
- [ ] Write `apps-script/SETUP.md` with exact 5-minute deployment instructions (Drive folder sharing, `ScriptProperties` keys, Web App deploy settings).
- [ ] Verify: `node --check` (or equivalent syntax check) on pure JS portions + review every action route against `src/types/index.ts`.
- **Notes / Issues:** *(fill in during build)*

### Task 5 — Frontend API Client & First-Launch Setup Screen
- **Status:** ⬜ Pending
- **Files planned:** `src/api/client.ts`, `src/components/SetupUrlCard.tsx`, `src/test/client.test.ts`
- [ ] Implement typed `ApiClient` using `Content-Type: text/plain;charset=utf-8` on all POST requests (zero CORS preflight).
- [ ] Implement URL precedence (`localStorage` override > `VITE_APPS_SCRIPT_URL` > empty) and clean error mapping (`LOCKED_OUT`, `INVALID_PIN`, `COOLDOWN_ACTIVE`, `DAILY_CAP_REACHED`, `INVALID_MIME`, `FILE_TOO_LARGE`, `NETWORK_ERROR`).
- [ ] Build bilingual `SetupUrlCard` allowing parent to paste and test-connect the Apps Script `/exec` URL when unset.
- [ ] Verify: unit tests covering request headers, error envelope parsing, and lockout/network error states.
- **Notes / Issues:** *(fill in during build)*

### Task 6 — Shared Shell Components
- **Status:** ⬜ Pending
- **Files planned:** `src/components/TopBar.tsx`, `src/components/OfflineBanner.tsx`, `src/components/CooldownRing.tsx`, `src/components/PinModal.tsx`, `src/test/sharedComponents.test.tsx`
- [ ] `TopBar`: optional Back arrow, page title slot, FR/NL segmented pill switch, sun/moon theme toggle, Parent lock/gear button (`>= 48×48 px` targets).
- [ ] `OfflineBanner`: bilingual notice synced with `navigator.onLine` (`online`/`offline` events) + fetch failures.
- [ ] `CooldownRing`: accessible SVG progress ring with `MM:SS` readout.
- [ ] `PinModal`: touch-friendly numeric keypad (4–8 digits), shows lockout timer message if locked out, supports both Parent page entry and Cooldown override.
- [ ] Verify: component tests pass in both FR and NL.
- **Notes / Issues:** *(fill in during build)*

### Task 7 — Kid Picker Page (`#/`)
- **Status:** ⬜ Pending
- **Files planned:** `src/pages/KidPickerPage.tsx`, `src/test/KidPickerPage.test.tsx`
- [ ] Large touch cards (`>= 220×240 px`) for active kids sorted by `sort_order`.
- [ ] Displays avatar emoji, name, dynamically computed age (`8 ans` / `8 jaar`), accent border/glow, and Ready vs Cooldown badge (`⏱ MM:SS`).
- [ ] Live 1-second tick updating active cooldown badges without re-fetching.
- [ ] Subtle first-setup hint when library has 0 active drawings.
- [ ] Verify: component test verifying dynamic ages, cooldown independence, and navigation hash.
- **Notes / Issues:** *(fill in during build)*

### Task 8 — Drawing Gallery Page (`#/kid/:kidId`)
- **Status:** ⬜ Pending
- **Files planned:** `src/pages/GalleryPage.tsx`, `src/test/GalleryPage.test.tsx`
- [ ] Strict **5 columns × 3 rows** grid on iPad landscape (`lg:grid-cols-5`), responsive reflow (`3×5`) on portrait iPad.
- [ ] Eager thumbnail loading (`drive.google.com/thumbnail?id=...&sz=w600`) with skeleton shimmer and automatic `getImageData` fallback on `onError`.
- [ ] Paper-white frame (`.paper-frame`) around every drawing in both Light and Dark mode.
- [ ] Large **Shuffle** button avoiding previous batch when eligible pool > 15; clean handling of `< 15` and `0` eligible drawings.
- [ ] Clicking any tile opens `PrintPreviewModal` (browse & shuffle stay available during cooldown).
- [ ] Verify: component test checking 15-tile limit, `< 15` pool, shuffle non-repetition, and fallback handler.
- **Notes / Issues:** *(fill in during build)*

### Task 9 — Print Preview Modal, A4 Print Sheet & AirPrint Setup
- **Status:** ⬜ Pending
- **Files planned:** `src/components/PrintPreviewModal.tsx`, `src/components/PrintSheet.tsx`, `src/test/PrintPreviewModal.test.tsx`
- [ ] Preloads high-res image (`sz=w2000`) with `getImageData` base64 fallback before enabling Print.
- [ ] Optional crispness toggle (`grayscale(100%) contrast(115%)` for print only; persisted in `localStorage`).
- [ ] Injects dynamic `@page { size: A4 <orientation>; margin: 0; }` matching `drawing.orientation`.
- [ ] Disables Print while offline or during cooldown (shows `CooldownRing` + discreet Parent Override lock button → `PinModal`).
- [ ] One-time AirPrint setup helper shown when `!printer_setup_done`, allowing parent to save `printer_note` and mark complete.
- [ ] On Print: waits for `img.complete && img.naturalWidth > 0`, calls `window.print()`, posts `logPrint` (with `pin` when overriding), updates cooldown state.
- [ ] Verify: component test verifying cooldown gating, offline disable, override flow, and `@page` orientation injection.
- **Notes / Issues:** *(fill in during build)*

### Task 10 — Parent Tagging Modal & Discover Tab
- **Status:** ⬜ Pending
- **Files planned:** `src/components/TaggingModal.tsx`, `src/components/parent/ParentDiscoverTab.tsx`, `src/test/TaggingModal.test.tsx`
- [ ] Shared `TaggingModal` supporting **Search Result**, **File Upload**, and **Paste Image URL**.
- [ ] Validates required `subject_fr`, `subject_nl`, `min_age <= max_age`, orientation (`portrait`/`landscape`), optional `character_fr`/`character_nl` with autocomplete from existing library tags.
- [ ] Shows low-resolution warning when shortest side `< 600 px` and friendly hotlink-failure fallback prompting manual upload.
- [ ] `ParentDiscoverTab`: search bar, quick-fill chips for each kid's preferred characters & common subjects, optional line-art suffix toggle, daily Serper.dev quota pill, candidate grid with dimensions & source domain, plus Upload and Paste URL triggers.
- [ ] Verify: component test covering validation, low-res warning, autocomplete, and save payload.
- **Notes / Issues:** *(fill in during build)*

### Task 11 — Parent Library, Kids, Settings Tabs & Page Shell
- **Status:** ⬜ Pending
- **Files planned:** `src/components/parent/ParentLibraryTab.tsx`, `src/components/parent/ParentKidsTab.tsx`, `src/components/parent/ParentSettingsTab.tsx`, `src/pages/ParentPage.tsx`, `src/test/ParentPage.test.tsx`
- [ ] `ParentPage`: PIN gate on entry (keeps PIN in memory only for session, clears on exit/lock), default-PIN warning banner when `pin_is_default === true`, 4 tabs (`Discover`, `Library`, `Kids`, `Settings`).
- [ ] `ParentLibraryTab`: filters (age, character, subject, active/inactive, matches kid), print counts from `print_counts`, inline tag edit via `TaggingModal`, active toggle, delete with confirmation modal.
- [ ] `ParentKidsTab`: edit/add kid profiles (name, `YYYY-MM` birthdate, gender, avatar emoji, color, preferred character chip input with library autocomplete, active toggle, sort order), live age + eligible pool count, **Reset cooldown** button.
- [ ] `ParentSettingsTab`: cooldown minutes (`0–240`), printer setup flag & reminder note + Test Print button, Change PIN form (4–8 digits), quick links to Google Sheet & Drive folder, diagnostics (last sync, manual refresh, search quota, API URL override/reset).
- [ ] Verify: component tests covering tab switching, default-PIN banner, cooldown reset, and PIN change validation.
- **Notes / Issues:** *(fill in during build)*

### Task 12 — Integration, GitHub Pages Workflow, Playwright & Final Verification
- **Status:** ⬜ Pending
- **Files planned:** `src/App.tsx`, `.github/workflows/deploy.yml`, `playwright.config.ts`, `e2e/app.spec.ts`
- [ ] Wire full hash router (`#/`, `#/kid/:kidId`, `#/parent`), `localStorage` bootstrap cache + silent background refresh, `online`/`offline` listeners, and global `PrintSheet`.
- [ ] Add GitHub Actions workflow deploying `dist/` to GitHub Pages (reads optional `VITE_APPS_SCRIPT_URL` repo secret).
- [ ] Add Playwright tests (mocking the Apps Script API) checking:
  - iPad landscape `1024×768` & `1194×834` 5×3 grid layout (no unintended clipping/overflow).
  - iPad portrait `768×1024` reflow.
  - FR/NL full switch + persistence across reload.
  - Dark mode keeps `.paper-frame` light and `@media print` renders white background, hides top bar/chrome, shows `.print-sheet`.
- [ ] Run full verification: `npm run build`, `npm test -- --run`, `npx playwright test`.
- [ ] Update this file with exact test results & timestamps.
- **Notes / Issues:** *(fill in during build)*

---

## Decision Log

| Date | Decision | Rationale |
|---|---|---|
| 2026-12-31 | Use Google Drive path instead of OneDrive | User explicitly moved workspace to `/Users/philippe/Library/CloudStorage/GoogleDrive-pclabots@gmail.com/My Drive/AI Apps/Coloriage`. |
| 2026-12-31 | Separate `getParentData` from public `bootstrap` | Keeps kid endpoint lean and avoids exposing inactive drawings, Sheet/Drive URLs, or search quota publicly. |
| 2026-12-31 | Support 4–8 digit numeric PIN with default `1234` | Harmonizes spec and architecture while preserving easy keypad entry and 5-attempt / 15-min lockout. |
| 2026-12-31 | Preserve `PrintLog` rows when deleting a drawing | Prevents breaking per-child cooldown calculation if a deleted drawing was the latest print. |
| 2026-12-31 | Validate `drive_file_id` against `Drawings` in `getImageData` | Prevents using the Apps Script endpoint to fetch unrelated Drive files. |
| 2026-12-31 | Measure dimensions browser-side + binary header fallback | Apps Script lacks a built-in canvas/Image decoder. |
| 2026-12-31 | Use `base: './'` + hash routing + precache app shell only | Clean GitHub Pages subpath deployment without rewrite rules or stale image caches. |
| 2026-12-31 | `Fredoka` + `Nunito`, `#FFFBF5` / `#0F172A` / `#F8FAFC` paper frame | Warm, legible, kid-friendly design; line art never disappears in dark mode. |

---

## Known Limitations (v1 Accepted)

- **iPad AirPrint dialog:** iOS WebKit browsers cannot skip the AirPrint sheet or programmatically select a printer; v1 remembers the last printer selected in AirPrint and provides a one-time setup helper.
- **Cancel detection inside AirPrint:** Browsers cannot tell whether Print or Cancel was tapped inside the native AirPrint sheet; cooldown starts when Print is invoked, with instant Parent PIN override/reset if cancelled.
- **Offline printing:** Disabled while offline in v1; metadata and app shell load instantly from `localStorage`/Service Worker.
- **Public repo security posture:** Do not place secrets in frontend code; API key lives only in Apps Script `ScriptProperties`, and Parent endpoints enforce PIN + brute-force lockout server-side.

---

## Session Changelog

- **2026-12-31 (Planning session):** Audited and aligned `reference-specification.md` and `reference-architecture.md`, updated workspace path to Google Drive, created `reference-progress.md`, and wrote the 12-task TDD implementation plan in `docs/superpowers/plans/2026-12-31-kids-coloring-app.md`.
