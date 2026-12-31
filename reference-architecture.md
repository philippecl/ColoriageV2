# Reference Architecture — Kids Coloring & Painting Print App

> **Status:** Planned (implementation plan & progress tracker created)  
> **Architecture Pattern:** Option B — Static iPad Web App (PWA) + Google Apps Script JSON API + Google Drive & Google Sheets  
> **Cloudflare:** Explicitly excluded in v1 for maximum simplicity  
> **Companions:** [reference-specification.md](./reference-specification.md) · [reference-progress.md](./reference-progress.md) · [Implementation Plan](./docs/superpowers/plans/2026-12-31-kids-coloring-app.md)

---

## 1. High-Level Architecture

```text
┌─────────────────────────────────────────────┐
│        iPad / Parent Laptop Browser         │
│  Static React + TypeScript + Vite (PWA)     │
│  Hosted free on GitHub Pages (public repo)  │
│                                             │
│  • Kid Picker & 5×3 Gallery (FR/NL, ☀/☾)   │
│  • Visual Cooldown Ring + A4 Print Preview  │
│  • PIN-Guarded Parent Curation & Settings   │
│  • localStorage cache (instant startup)     │
└──────────────────────┬──────────────────────┘
                       │ HTTPS JSON (GET / POST text/plain)
                       ▼
┌─────────────────────────────────────────────┐
│      Google Apps Script Web App (API)       │
│  Bound directly to the Google Sheet         │
│  Runs as "Me" (Owner) — zero OAuth on iPad  │
│                                             │
│  • Reads/writes Sheet tabs (SpreadsheetApp) │
│  • Saves/trashes images (DriveApp)          │
│  • Fetches remote images into Drive         │
│  • Calls Image Search API (UrlFetchApp)     │
│  • Holds secrets in ScriptProperties        │
└──────┬───────────────────────┬──────────────┘
       │                       │
       ▼                       ▼
┌──────────────┐       ┌──────────────────────┐
│ Google Sheet │       │ Google Drive Folder  │
│ (Database)   │       │ (Drawing Images)     │
│              │       │                      │
│ • Kids       │       │ • PNG/JPG/WebP files │
│ • Drawings   │       │ • Naming:            │
│ • PrintLog   │       │   {id}_{slug}.ext    │
│ • Settings   │       │                      │
└──────────────┘       └──────────────────────┘
                       ▲
                       │ Search API (key in ScriptProperties)
               ┌───────┴───────────────┐
               │ Serper.dev Image Search │
               └───────────────────────┘
```

### Why Option B (and not A or C)?
- **Vs. Option A (Apps Script `HtmlService` serving the UI):** Apps Script serves pages inside a sandboxed cross-origin iframe, which degrades or breaks `window.print()` on iOS Safari and blocks clean PWA installation. Separating the static frontend solves both cleanly while keeping the backend inside Google.
- **Vs. Option C (Direct browser OAuth to Drive/Sheets REST APIs):** Avoids Google Cloud Console OAuth consent setup, avoids 7-day expiring refresh tokens in testing mode on the family iPad, keeps the image-search API key hidden on Google's side, and bypasses browser CORS issues when downloading selected third-party images into Drive.

---

## 2. Google Drive Layout

Create one dedicated Google Drive folder, e.g. `KidsColoringLibrary/`, and store its `FOLDER_ID` in Apps Script `ScriptProperties`.

- **File sharing:** Set folder sharing to **"Anyone with the link can view"** so thumbnails render fast directly via Google Drive's thumbnail CDN endpoint (`https://drive.google.com/thumbnail?id=<file_id>&sz=w600`) without auth prompts on the iPad. *(Note: no sensitive data is stored here—only printable coloring sheets.)*
- **File naming convention:** `{drawing_id}_{sanitized_slug}.{ext}` (e.g., `drw_20261231_a1b2c3d4_paw_patrol_chase.png`). IDs use `drw_YYYYMMDD_<8-hex>` (and `prt_YYYYMMDD_<8-hex>` for `PrintLog`).
- **Deletion behavior:** When a parent deletes a drawing from the Library tab, move the Drive file to Trash (`file.setTrashed(true)`) so accidental deletes are recoverable for 30 days, and remove the row from `Drawings` while **keeping historical `PrintLog` rows intact** (so per-child cooldown history is never broken if that drawing was the latest print).
- **Accepted MIME types:** `image/png`, `image/jpeg`, `image/webp`. (Reject HTML pages, SVGs with scripts, or files > 10 MB; verify MIME magic bytes/content type before saving.)
- **Image dimensions (`width`, `height`):** Apps Script has no built-in canvas decoder, so the frontend supplies `width` and `height` measured via the browser preview / Serper result (`imageWidth`/`imageHeight`) on upload and URL ingest. If omitted or `0`, `Code.gs` runs a lightweight binary header parser for PNG/JPEG/WebP dimensions before falling back to `0`.

---

## 3. Google Sheet Schema

One Google Spreadsheet with four tabs. Row 1 contains exact snake_case headers.

### Tab 1: `Kids`
| Column | Type | Example | Notes |
|---|---|---|---|
| `id` | string | `sasha` | Stable lowercase slug |
| `name` | string | `Sasha` | Display name |
| `gender` | string | `F` / `M` / `X` | Used for optional default styling/icons |
| `birthdate` | string | `2018-07` | `YYYY-MM`; age computed dynamically |
| `avatar` | string | `🦄` | Emoji or icon key |
| `accent_color` | string | `#e879f9` | Hex color for kid card |
| `preferred_characters` | string | `Bluey\|Stitch\|Pokémon` | Pipe-separated (`\|`) list; matched case/accent-insensitively |
| `active` | boolean | `TRUE` | Allows hiding without deleting history |
| `sort_order` | number | `1` | Card order on Kid Picker |

**Initial seed rows:**
- `sasha`, `Sasha`, `F`, `2018-07`, `1`
- `eliott`, `Eliott`, `M`, `2021-12`, `2`
- `stijn`, `Stijn`, `M`, `2023-12`, `3`

### Tab 2: `Drawings`
| Column | Type | Example | Notes |
|---|---|---|---|
| `id` | string | `drw_20261231_a1b2c3d4` | Generated `drw_YYYYMMDD_<8-hex>` ID |
| `drive_file_id` | string | `1AbCdEf...` | Google Drive file ID |
| `mime_type` | string | `image/png` | Verified on ingest |
| `width` | number | `1240` | Pixels (for low-res warnings) |
| `height` | number | `1754` | Pixels |
| `orientation` | string | `portrait` / `landscape` | Derived from `width` vs `height` |
| `min_age` | number | `4` | Inclusive integer |
| `max_age` | number | `8` | Inclusive integer |
| `character_fr` | string | `Pat' Patrouille` | Optional; empty = general age-appropriate drawing |
| `character_nl` | string | `Paw Patrol` | Optional; empty = general age-appropriate drawing |
| `subject_fr` | string | `Chiens` | Required |
| `subject_nl` | string | `Honden` | Required |
| `source_url` | string | `https://...` | Origin URL (blank for manual upload) |
| `added_at` | string | `2026-12-31T10:00:00Z` | ISO 8601 UTC |
| `active` | boolean | `TRUE` | `FALSE` hides from kids without deleting |

### Tab 3: `PrintLog`
Append-only log. Source of truth for **per-child cooldown** and print counts.

| Column | Type | Example | Notes |
|---|---|---|---|
| `id` | string | `prt_...` | Unique event ID |
| `timestamp` | string | `2026-12-31T10:15:00Z` | ISO 8601 UTC (written by server clock!) |
| `kid_id` | string | `sasha` | Foreign key → `Kids.id` |
| `drawing_id` | string | `drw_...` | Foreign key → `Drawings.id` |
| `overridden_by_parent` | boolean | `FALSE` | `TRUE` when PIN override or manual reset used |
| `event_type` | string | `print` / `reset` | `reset` clears cooldown without printing |

> **Cooldown calculation:** For a given `kid_id`, find the latest `PrintLog` row where `kid_id` matches.
> - If its `event_type === "reset"`, cooldown is inactive.
> - Otherwise, `remaining_ms = (timestamp + cooldown_minutes * 60_000) - now`. Active if `remaining_ms > 0`.
> - Using server-side ISO timestamps prevents device clock skew issues.

### Tab 4: `Settings`
Key-value table (`key`, `value`, `updated_at`):

| Key | Default | Description |
|---|---|---|
| `cooldown_minutes` | `30` | Minutes between prints per child (`0` disables timer) |
| `parent_pin_hash` | SHA-256(`1234`) | Never store plaintext PIN; flag `pin_is_default = TRUE` until changed |
| `pin_is_default` | `TRUE` | Triggers "Change default PIN" banner on parent page |
| `printer_setup_done` | `FALSE` | Shows one-time AirPrint walkthrough until confirmed |
| `printer_note` | `` | Friendly reminder name (e.g., `Epson ET-2850 Salon`) |
| `default_language` | `fr` | Initial language before `localStorage` is set |
| `sheet_version` | `1` | Schema version for safe future migrations |

---

## 4. Image Delivery & Printing Engineering Details

### 4.1 Thumbnail Loading (5×3 Grid)
- Primary thumbnail URL: `https://drive.google.com/thumbnail?id=${drive_file_id}&sz=w600`
- Use `loading="lazy"`? Actually **no** for the 15 visible tiles on the gallery—use eager loading with subtle skeleton shimmer so the 5×3 grid pops in crisp and fast.
- Fallback on `<img onError>`: request a base64 thumbnail via Apps Script (`action=getImageData`) if Google Drive throttles/blocks a direct URL on a specific network.

### 4.2 Full-Resolution Printing (Critical for iOS Safari)
To avoid iOS Safari printing blank pages, low-res thumbnails, or tainted cross-origin images:
1. When the user taps a thumbnail to open Preview, preload the high-res image:
   - Try `https://drive.google.com/thumbnail?id=${drive_file_id}&sz=w2000` (fast CDN).
   - Provide an Apps Script fallback (`action=getImageData&id=${drive_file_id}`) returning a `data:image/...;base64,...` URI — 100% immune to CORS/cookie issues.
2. Render a dedicated **print-only root container** (`className="print-sheet"`), hidden on screen (`display: none`) and exclusively visible under `@media print`.
3. Dynamically set `@page` orientation (`portrait` or `landscape`) using a small injected `<style>` tag matching `drawing.orientation`.
4. CSS rules for `@media print`:
   ```css
   @media print {
     body * { visibility: hidden; }
     .print-sheet, .print-sheet * { visibility: visible; }
     .print-sheet {
       position: fixed;
       inset: 0;
       display: flex;
       align-items: center;
       justify-content: center;
       background: #fff !important;
       padding: 8mm;
     }
     .print-sheet img {
       max-width: 100%;
       max-height: 100%;
       object-fit: contain;
       filter: grayscale(100%) contrast(115%); /* optional crispness toggle */
     }
   }
   @page { size: A4; margin: 0; }
   ```
   *(Wait for `img.complete && img.naturalWidth > 0` before calling `window.print()`, and never apply CSS dark-mode `invert()` filters to `.print-sheet`!)*

---

## 5. Google Apps Script Web App API

### 5.1 Deployment Settings
- Bound to the Google Sheet (`Extensions → Apps Script`).
- Deploy as **Web app**:
  - **Execute as:** `Me` (the owner's Google account)
  - **Who has access:** `Anyone` *(URL contains an unguessable deployment ID; all mutating parent endpoints additionally require the verified PIN token/hash!)*
- **CORS Strategy (Crucial):**
  - Google Apps Script does **not** reliably handle `OPTIONS` CORS preflight requests.
  - All `POST` calls from the frontend MUST send `Content-Type: text/plain;charset=utf-8` with a JSON-stringified body. This is a "simple request" in browsers—zero preflight, clean JSON response back!
- **Concurrency:** Use `LockService.getScriptLock().waitLock(10000)` around all Sheet writes (`PrintLog`, `Drawings`, `Kids`, `Settings`) to prevent race conditions if two iPads tap at the exact same second.

### 5.2 `ScriptProperties` (Secrets — Never in Frontend Code)
- `DRIVE_FOLDER_ID` — Target Google Drive folder ID
- `SEARCH_PROVIDER` — `serper` (**Confirmed:** Serper.dev Images endpoint `https://google.serper.dev/images` with `X-API-KEY` header and safe search enabled; 2,500 one-time free queries with no credit card required)
- `SEARCH_API_KEY` — Serper.dev API key
| `SEARCH_DAILY_CAP` | Safety cap (default `30` searches/day) enforced via `ScriptProperties` counter `SEARCH_COUNT_YYYY_MM_DD` (UTC date) so free trial queries aren't burned accidentally |
- **Serper.dev request contract:** `POST https://google.serper.dev/images` with header `X-API-KEY: <SEARCH_API_KEY>` and body `{ q, num: Math.min(count || 20, 20), gl: "be" | "fr", hl: "fr" | "nl", safe: "active" }`.
- **Apps Script URL precedence (frontend):** `localStorage["kids_coloring_api_url"] || import.meta.env.VITE_APPS_SCRIPT_URL || ""`. If empty on first launch, the app displays a bilingual API setup screen; parents can also update or reset it in Settings → Diagnostics.
- *(Do **not** embed a "secret" `APP_SHARED_TOKEN` in the GitHub Pages frontend bundle—anything compiled into client JS on a public repo is publicly readable.)*

### 5.3 Endpoints

All responses follow `{ ok: true, data: ... }` or `{ ok: false, error: { code, message } }`.

#### Public (Kid-facing)
| Method & Action | Purpose |
|---|---|
| `GET ?action=bootstrap` | Returns `kids[]`, active `drawings[]`, public `settings` (`cooldown_minutes`, `printer_setup_done`, `printer_note`, `default_language`, `pin_is_default`), latest `cooldowns` map (`{ [kid_id]: { last_timestamp, event_type } }`), and `server_time`. |
| `POST { action: "logPrint", kid_id, drawing_id, pin? }` | Validates cooldown server-side (unless valid `pin` is supplied for parent override), appends row to `PrintLog`, returns updated cooldown state. |
| `GET ?action=getImageData&drive_file_id=...` | Fallback returning `{ mime_type, data_url }` for a drawing in Drive (validates `drive_file_id` exists in `Drawings` before reading). |
| `POST { action: "verifyPin", pin }` | Verifies SHA-256 hash of PIN against `Settings.parent_pin_hash`; returns `{ valid: true }`. |

#### Parent-Protected (Require `pin` verified server-side on every call)
| Method & Action | Purpose |
|---|---|
| `POST { action: "getParentData", pin }` | Returns ALL `kids[]` (active & inactive), ALL `drawings[]` (active & inactive), `print_counts` map (`{ [drawing_id]: number }`), `sheet_url`, `drive_folder_url`, `settings` (without `parent_pin_hash`), `cooldowns`, `search_quota` (`{ used, limit, remaining }`), and `server_time`. |
| `POST { action: "searchImages", pin, query, lang?, count? }` | Calls Serper.dev Images via `UrlFetchApp` with safe-search enabled; increments UTC daily cap counter; returns `{ results: [{ title, image_url, thumb_url, width, height, source_url, domain }], search_quota }`. |
| `POST { action: "addDrawingFromUrl", pin, image_url, metadata }` | Downloads image server-side via `UrlFetchApp` (checks HTTP 200, MIME type, max size 10 MB), detects dimensions (from `metadata` or binary header fallback), saves to Drive folder, appends `Drawings` row, returns created record. |
| `POST { action: "addDrawingUpload", pin, filename, mime_type, base64_data, metadata }` | Decodes uploaded file (checks MIME & size ≤ 10 MB), saves to Drive folder, appends `Drawings` row, returns created record. |
| `POST { action: "updateDrawing", pin, id, updates }` | Updates tags, age range, orientation, or `active` flag. |
| `POST { action: "deleteDrawing", pin, id }` | Trashes Drive file and removes row from `Drawings` (preserves `PrintLog` history). |
| `POST { action: "upsertKid", pin, kid }` | Updates or creates a child profile in `Kids`. |
| `POST { action: "resetCooldown", pin, kid_id }` | Appends an `event_type: "reset"` row to `PrintLog`. |
| `POST { action: "updateSettings", pin, settings }` | Updates `cooldown_minutes`, `printer_setup_done`, `printer_note`, `default_language`. |
| `POST { action: "changePin", pin, new_pin }` | Verifies current PIN, validates `new_pin` matches `/^\d{4,8}$/`, stores SHA-256 hash, sets `pin_is_default = FALSE`. |

> **Security note (honest scoping & required lockout):** This PIN protects a private family app from curious children and casual hits—it is not enterprise auth. Never store sensitive personal info (like home addresses or full names) in the Sheet. Because Apps Script is deployed with `Access: Anyone`, **server-side brute-force lockout is required**: track failed PIN attempts in `PropertiesService` (or `CacheService`) and temporarily lock PIN verification (e.g., 15-minute cooldown after 5 consecutive failures) so a 4-digit PIN cannot be enumerated rapidly. Consider allowing a 4–8 digit PIN/passphrase if hosting the frontend URL publicly.

---

## 6. Frontend Architecture (Recommended Stack)

- **Framework:** Vite + React 19 + TypeScript (zero heavy runtime, builds to tiny static bundle).
- **Styling:** Tailwind CSS v4 + CSS custom properties for light/dark theming (light canvas `#FFFBF5`, dark canvas `#0F172A`, coloring sheet paper frame `#F8FAFC` in both themes) and crisp `@media print` rules.
- **Typography:** Google Fonts `Fredoka` (display headings/kid names) and `Nunito` (UI body/controls) with rounded system fallback (`-apple-system, ui-rounded, sans-serif`).
- **Icons:** `lucide-react` (clean, large touch-friendly iconography) + emoji kid avatars (editable in Parent → Kids; defaults: Sasha `🦄` `#E879F9`, Eliott `🦖` `#38BDF8`, Stijn `🚜` `#4ADE80`).
- **i18n:** Simple typed dictionary (`src/i18n/fr.ts`, `src/i18n/nl.ts`) with a tiny React context (`useI18n`)—no heavyweight i18n runtime needed.
- **PWA:** `vite-plugin-pwa` (manifest, iPad `apple-touch-icon`, `display: standalone`, `apple-mobile-web-app-capable`) with `base: './'` so GitHub Pages project subpaths work cleanly. Keep v1 Service Worker scope minimal (**precache app shell only**; metadata cached in `localStorage`; disable Print while offline).
- **Routing:** Hash-based routing (`#/` for Kid Picker, `#/kid/:kidId` for 5×3 Gallery, `#/parent` for Parent Curation & Settings) so it works effortlessly on GitHub Pages without server rewrite rules.
- **Testing:** `Vitest` + `@testing-library/react` + `jsdom` (unit & component tests) and `Playwright` (iPad viewport layout, dark/light contrast, `@media print` verification).

### Proposed Project Layout
```text
Coloriage/
├── reference-specification.md
├── reference-architecture.md
├── reference-progress.md       # Living step-by-step build & verification log
├── docs/superpowers/plans/
│   └── 2026-12-31-kids-coloring-app.md
├── .github/workflows/
│   └── deploy.yml              # GitHub Pages build & deploy
├── apps-script/
│   ├── Code.gs                 # Single entry router + Sheet/Drive/Search helpers
│   ├── appsscript.json         # Manifest (scopes, timezone)
│   └── SETUP.md                # 5-minute step-by-step Sheet/Drive/Deploy guide
├── public/
│   ├── manifest.webmanifest
│   └── icons/                  # iPad apple-touch-icon & PWA icons
├── src/
│   ├── types/
│   │   └── index.ts            # Shared domain & API response types
│   ├── api/
│   │   └── client.ts           # Typed Apps Script API wrapper (text/plain POST)
│   ├── i18n/
│   │   ├── fr.ts
│   │   ├── nl.ts
│   │   └── index.tsx
│   ├── lib/
│   │   ├── age.ts              # Dynamic age from YYYY-MM birthdate
│   │   ├── normalize.ts        # Accent/case-insensitive tag matching
│   │   ├── selection.ts        # Equal random pool + 15-batch shuffle logic
│   │   ├── cooldown.ts         # Per-child cooldown math + formatting
│   │   ├── cache.ts            # localStorage cache & preferences
│   │   ├── imageMeta.ts        # Browser image dimensions & upload base64 helper
│   │   └── theme.tsx           # Light/Dark mode context + localStorage persistence
│   ├── components/
│   │   ├── TopBar.tsx          # FR/NL toggle, Theme toggle, Parent lock
│   │   ├── OfflineBanner.tsx   # Bilingual offline warning banner
│   │   ├── SetupUrlCard.tsx    # First-launch Apps Script /exec URL input
│   │   ├── CooldownRing.tsx    # Visual SVG countdown ring
│   │   ├── PrintPreviewModal.tsx
│   │   ├── PrintSheet.tsx      # @media print A4 container
│   │   ├── PinModal.tsx
│   │   └── TaggingModal.tsx    # Shared by search, upload & paste-URL flows
│   ├── components/parent/
│   │   ├── ParentDiscoverTab.tsx
│   │   ├── ParentLibraryTab.tsx
│   │   ├── ParentKidsTab.tsx
│   │   └── ParentSettingsTab.tsx
│   ├── pages/
│   │   ├── KidPickerPage.tsx
│   │   ├── GalleryPage.tsx     # 5×3 grid + Shuffle
│   │   └── ParentPage.tsx      # Tabs: Discover, Library, Kids, Settings
│   ├── test/
│   │   └── *.test.ts(x)        # Vitest unit & component tests
│   ├── App.tsx
│   ├── index.css               # Tailwind v4 + theme tokens + @media print
│   └── main.tsx
├── e2e/
│   └── app.spec.ts             # Playwright viewport, theme & print tests
├── .env.example                # VITE_APPS_SCRIPT_URL=...
├── playwright.config.ts
└── vite.config.ts
```

---

## 7. Core Pure Logic (Easy to Unit Test)

1. **`computeAge(birthdateYYYYMM, nowDate)`**:
   - Returns integer years (`floor((nowY - bY) * 12 + (nowM - bM)) / 12`).
   - Handles Dec/Jan boundaries cleanly (e.g., Eliott born `2021-12` is `4` in Nov 2026 and `5` in Dec 2026).
2. **`normalizeTag(str)`**:
   - Lowercase, trim, strip diacritics via `str.normalize('NFD').replace(/\p{Diacritic}/gu, '')`, collapse punctuation/spaces (so `Pat' Patrouille` == `pat patrouille`).
3. **`getEligibleDrawings(drawings, kid, nowDate)`**:
   - Filters `d.active === true`, `d.min_age <= kidAge && kidAge <= d.max_age`, and (`!d.character_fr && !d.character_nl` OR normalized match between kid's `preferred_characters` and `d.character_fr` / `d.character_nl`).
4. **`pickRandomBatch(eligible, count = 15, previousIds = [])`**:
   - Fisher-Yates shuffle on equal pool.
   - When `eligible.length > count`, prioritize items NOT in `previousIds` first, then fill remainder if needed.
   - When `eligible.length <= count`, return all shuffled without duplicates.
5. **`getCooldownStatus(latestLogForKid, cooldownMinutes, nowMs)`**:
   - Returns `{ active: boolean, remainingMs: number, progressRatio: number }`.

---

## 8. Setup & Deployment Workflow (Keeping It Simple)

1. **Google setup (once, ~5 minutes):**
   - Create Google Drive folder `KidsColoringLibrary` (share "Anyone with the link can view").
   - Create Google Sheet with the 4 tabs (`Kids`, `Drawings`, `PrintLog`, `Settings`) + seed Sasha, Eliott, Stijn. *(Optional convenience: include a `setupSheet()` helper function inside `Code.gs` that auto-creates all tabs, headers, and seed rows in one click!)*
   - Paste `apps-script/Code.gs`, configure `ScriptProperties` (`DRIVE_FOLDER_ID`, `SEARCH_PROVIDER`, `SEARCH_API_KEY`).
   - Deploy as Web App (`Execute as: Me`, `Access: Anyone`) → copy `/exec` URL.
2. **Frontend setup (GitHub Pages):**
   - Provide the Apps Script `/exec` URL via first-launch setup screen (stored in `localStorage`) or `VITE_APPS_SCRIPT_URL` GitHub Actions secret.
   - Build & deploy static files to **GitHub Pages** via a GitHub Actions workflow (free HTTPS, hash routing `#/`).
3. **iPad setup:**
   - Open URL in Safari → **Share → Add to Home Screen**.
   - Parent opens Settings → changes default PIN → runs **Test Print** & picks home printer once in AirPrint → saves printer note.

---

## 9. Verification Strategy
- **Unit tests (Vitest):** `age.ts`, `normalize.ts`, `selection.ts`, `cooldown.ts` (including boundary ages, empty pools, shuffle non-repetition, parent override/reset, accent stripping).
- **UI & Print checks:** Verify 5×3 layout on iPad landscape viewport (`1024×768` and `1194×834` / `1366×1024`) and portrait reflow; verify light/dark mode contrast; verify `@media print` preview hides all UI chrome, forces white background, and fits A4 portrait/landscape cleanly.
- **Manual smoke test on real iPad:** Add to Home Screen → pick Sasha → shuffle → print once via AirPrint → verify cooldown ring starts → switch to Eliott (verify NOT blocked) → test PIN override on Sasha → open Parent page, search/upload/paste URL, tag in FR & NL, confirm image appears in Drive folder and row appears in Sheet.
