# Reference Specification — Kids Coloring & Painting Print App

> **Status:** Planned (implementation plan & progress tracker created)  
> **Target Device:** iPad (iPadOS Safari & Chrome, PWA Add-to-Home-Screen friendly)  
> **Languages:** French (`fr`) & Dutch (`nl`)  
> **Companions:** [reference-architecture.md](./reference-architecture.md) · [reference-progress.md](./reference-progress.md) · [Implementation Plan](./docs/superpowers/plans/2026-12-31-kids-coloring-app.md)

---

## 1. Vision & Intent

A simple, joyful, ad-free iPad web application that lets three grandchildren pick age-appropriate coloring/painting drawings featuring their favorite characters or fun subjects and print them with minimal friction—while giving parents/grandparents full control over what enters the library and how often each child can print.

### Goals
- Kid-friendly, visual, touch-first interface usable even by a 3-year-old who cannot read.
- **15 random drawings (5 columns × 3 rows)** per screen matched dynamically to the selected child's age and preferences.
- Bilingual **French & Dutch** UI and bilingual drawing tags.
- **Light mode and Dark mode** (printing always renders crisp black-on-white).
- **Per-child print cooldown timer** (*n* minutes, configurable by a parent) with a PIN-protected **parent override**.
- Dedicated **Parent Curation & Settings page** to discover drawings online, select the good ones, add them to a shared Google Drive folder, and tag them in a Google Sheet.
- Zero server hosting bills and **no Cloudflare** for v1 (Google Drive + Google Sheet + Google Apps Script API + free static frontend host).

### Non-Goals (v1)
- No silent / bypassed iOS AirPrint printer selection (see §5.3 Printing Constraints).
- No user accounts, multi-family tenants, or cloud OAuth logins on the iPad.
- No on-device drawing/coloring canvas (output is always physical paper).
- No AI image generation in v1 (curated online images + optional upload/paste URL).
- No automatic scraping of arbitrary copyrighted sites without parent selection.

### Anti-Goals (Failure Modes to Avoid)
- Never show unvetted, watermarked, ad-laden, or inappropriate web search results directly on the kids' screen.
- Never allow a child to accidentally print 20 pages in a row or change settings/timer values.
- Never let dark mode invert or gray out a printed coloring page.
- Never break printing inside an iframe sandbox.

---

## 2. Users & Initial Seed Data

| Child | Gender | Birthdate | Approx. Age (Dec 2026) | Notes |
|---|---|---|---|---|
| **Sasha** | Girl (`F`) | July 2018 (`2018-07`) | 8 years | Age calculated dynamically from birthdate |
| **Eliott** | Boy (`M`) | December 2021 (`2021-12`) | 5 years | Age calculated dynamically from birthdate |
| **Stijn** | Boy (`M`) | December 2023 (`2023-12`) | 3 years | Minimal reading; rely on icons & visuals |

> **Rule:** Ages must be computed dynamically from `YYYY-MM` birthdates against the current date (`floor(months_between / 12)`), never hardcoded, so the app stays accurate as the children grow.

Each child profile also stores:
- Display name & optional avatar emoji/color/photo.
- **Preferred characters list** (tags matched against drawings; editable by parents).
- Independent last-print timestamp (drives the per-child cooldown timer).

---

## 3. Language (i18n) & Theme Requirements

### 3.1 French & Dutch (`fr` / `nl`)
- **Confirmed decision:** One **global FR / NL switch** visible in the header/top bar. Switching updates the entire interface immediately and persists in `localStorage` so the app stays in the last chosen language.
- **Confirmed decision:** Drawing **subject** tags and (when localized) **character** names are stored in **both French and Dutch** (`subject_fr`, `subject_nl`, `character_fr`, `character_nl`) in the Google Sheet.
  - Example: `character_fr: "Pat' Patrouille"`, `character_nl: "Paw Patrol"`, `subject_fr: "Animaux"`, `subject_nl: "Dieren"`.
- Default UI language on first launch: **French (`fr`)** *(Proposed Default — easily flipped in the toggle)*.
- Every UI label, button, tooltip, empty state, error message, and cooldown message must have complete FR and NL translations.

### 3.2 Light & Dark Mode
- Visible toggle (sun/moon icon) in the top bar; persists in `localStorage`.
- Defaults to system preference (`prefers-color-scheme`) on very first visit *(Proposed Default)*.
- High-contrast, playful, calm palette appropriate for children.
- **Drawing thumbnail cards:** On dark mode, keep the coloring sheet image itself on a clean white/soft-paper frame (or subtle dimmed white card, e.g. `#f5f5f5`) so black line art remains legible and never disappears against a dark background!
- **Print stylesheet (`@media print`):** Always forces pure white background, pure black lines, zero UI chrome, regardless of dark/light mode.

---

## 4. Functional Flows & Screens

### 4.1 Screen 1 — Kid Picker (Home)
```text
┌────────────────────────────────────────────────────────────────┐
│ [FR | NL]            🎨 Coloriages / Kleurplaten    [☀/☾] [⚙] │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│      ┌───────────┐      ┌───────────┐      ┌───────────┐      │
│      │   avatar  │      │   avatar  │      │   avatar  │      │
│      │   Sasha   │      │   Eliott  │      │   Stijn   │      │
│      │  8 ans    │      │   5 ans   │      │   3 ans   │      │
│      │  [Ready]  │      │ [⏱ 12:04] │      │  [Ready]  │      │
│      └───────────┘      └───────────┘      └───────────┘      │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```
- Large, unmistakable touch cards (minimum 200×200 pt feel on iPad).
- Shows each child's name, computed age, and a quick visual indicator if they are currently on cooldown (e.g., clock badge with remaining `MM:SS`).
- Gear/lock icon (`⚙`) opens the PIN prompt for the **Parent Curation & Settings** page.
- Optional subtle indicator if this is the very first setup (e.g., no drawings in library yet or printer note not yet configured).

### 4.2 Screen 2 — Drawing Gallery (5 × 3 Grid)
Triggered when tapping a child's name.

```text
┌────────────────────────────────────────────────────────────────┐
│ [←]  Sasha (8 ans)     [🔀 15 autres]      [FR|NL] [☀/☾] [⚙] │
├────────────────────────────────────────────────────────────────┤
│  ┌────┐  ┌────┐  ┌────┐  ┌────┐  ┌────┐                       │
│  │ 1  │  │ 2  │  │ 3  │  │ 4  │  │ 5  │   Row 1               │
│  └────┘  └────┘  └────┘  └────┘  └────┘                       │
│  ┌────┐  ┌────┐  ┌────┐  ┌────┐  ┌────┐                       │
│  │ 6  │  │ 7  │  │ 8  │  │ 9  │  │ 10 │   Row 2               │
│  └────┘  └────┘  └────┘  └────┘  └────┘                       │
│  ┌────┐  ┌────┐  ┌────┐  ┌────┐  ┌────┐                       │
│  │ 11 │  │ 12 │  │ 13 │  │ 14 │  │ 15 │   Row 3               │
│  └────┘  └────┘  └────┘  └────┘  └────┘                       │
└────────────────────────────────────────────────────────────────┘
```

#### Selection Rules (Confirmed)
- **Pool:** All `active = true` drawings where:
  1. **Age matches:** `min_age <= child_age <= max_age`, AND
  2. **Relevance matches:**
     - The drawing's `character_fr` or `character_nl` (case-insensitive) matches one of the child's preferred characters, **OR**
     - The drawing is a general age-appropriate drawing (no character restriction, i.e., `character` is empty or tagged general).
- **Sampling:** **Equal random pool** — shuffle all eligible drawings uniformly and pick up to **15**.
- **Shuffle button:** Displays a fresh random batch of up to 15 from the eligible pool. If the pool has > 15 drawings, prefer excluding the drawings shown in the immediately preceding batch so pressing Shuffle visibly changes the grid.
- **Small pool edge case:** If fewer than 15 eligible drawings exist, display all available drawings cleanly (do not crash or duplicate tiles) and show a friendly subtle notice for parents.
- **Orientation:** On iPad landscape, strictly **5 columns × 3 rows** sized to fit on a single screen with minimal or zero scrolling. On portrait iPad, gracefully reflow (e.g., 3 columns × 5 rows) so thumbnails remain large and tappable.

#### Child Cooldown State inside Gallery
- Kids on cooldown **can still browse and shuffle** drawings *(Proposed Default — keeps them engaged while waiting)*.
- On tapping a drawing during cooldown, the preview opens with a **visual countdown ring + `MM:SS`** in place of the active Print button, plus a discreet **Parent Override** button (lock icon → Parent PIN → allows one print immediately).

### 4.3 Screen 3 — Preview & Print Modal
- Shows the selected drawing large and crisp on a white paper-preview frame, plus optional localized character/subject label underneath (small, secondary).
- Large **Back / Close** button and large **Print** button (disabled with countdown ring when that child's cooldown is active).
- **First-Time Printer Setup Notice (Parent Flow):**
  - If the parent has not yet marked "Printer confirmed" during initial setup, show a brief one-time parent setup helper explaining:
    1. Tap **Print** to open the iPad AirPrint sheet.
    2. Select your home printer once in AirPrint.
    3. Optionally type the printer name as a reminder note saved in the Sheet `Settings` tab.
  - Note: Once done, kids never see this prompt again.
- **What happens when Print is tapped:**
  1. Ensure the high-resolution printable image is loaded (see architecture doc §4).
  2. Trigger `window.print()` with clean A4 CSS (`@page` portrait/landscape matched to image orientation).
  3. Record the print event in `PrintLog` (`timestamp`, `kid_id`, `drawing_id`, `overridden_by_parent`) and start that child's cooldown timer (`n` minutes).
  4. *Known iOS limitation:* Browsers cannot detect whether the user tapped **Print** or **Cancel** inside the native AirPrint sheet. The timer therefore starts when Print is invoked; if a child cancels accidentally, a parent can clear/override in 2 seconds using the PIN.

### 4.4 Screen 4 — Parent Curation & Settings Page (`/parent` or view)
Protected by a **Parent PIN (4–8 digits)** *(Proposed Default: initial PIN `1234` with banner reminding parent to change it on first entry; server-side lockout after 5 consecutive failed attempts for 15 minutes)*.

Four clean tabs:

1. **Discover & Add Online (`Découvrir / Ontdekken`):**
   - Search bar with quick-fill chips for each child's preferred characters and common subjects.
   - Optional search helper appends printable line-art keywords (e.g., `coloring page black and white line art printable`) behind the scenes.
   - Results grid showing image preview, dimensions/aspect ratio, and source domain.
   - Multi-select or one-click **"Add to Library"** opens a compact tagging drawer/modal **before saving** with required fields:
     - **Min age** & **Max age** (integers, e.g., `2`–`5`, `4`–`7`, `6`–`10`)
     - **Character name** — `character_fr` and `character_nl` (optional for general non-character subjects; autocomplete from existing characters)
     - **Subject** — `subject_fr` and `subject_nl` (**required**, autocomplete from existing subjects)
     - Orientation (`portrait` / `landscape` auto-detected from image dimensions, editable)
     - Preview confirmation that it actually looks like clean black-and-white printable art
   - **Bonus convenience *(Proposed Default)*:** Also support **Upload Image from iPad/Computer** and **Paste Image URL** into the exact same tagging modal, so parents are never stuck if an online search misses a favorite drawing.
   - On Save: backend downloads/receives the image, stores it in the configured **Google Drive folder**, and appends a row to the **`Drawings`** tab in Google Sheets.

2. **Library (`Bibliothèque / Bibliotheek`):**
   - Filterable grid/table of all saved drawings (filter by age, character, subject, active/inactive status, or "matches Sasha/Eliott/Stijn").
   - Inline edit tags (`min_age`, `max_age`, `character_fr/nl`, `subject_fr/nl`).
   - Quick toggle `active` (hide from kids without deleting) and `delete` (moves Drive file to Trash + marks deleted/removes row).
   - Displays **print count** per drawing from `PrintLog`.

3. **Kids (`Enfants / Kinderen`):**
   - Edit Sasha, Eliott, Stijn (and allow adding/editing another child later): name, birthdate (`YYYY-MM`), gender/icon, color, **preferred characters** list (chip input with autocomplete from library tags).
   - Shows live computed age and current pool count ("Sasha currently matches 42 eligible drawings").
   - Button to **Reset cooldown timer** for a specific child immediately.

4. **Settings (`Paramètres / Instellingen`):**
   - **Print cooldown (`n` minutes):** integer input (e.g., `0` = disabled, `15`, `30`, `60`). Default: `30` minutes *(Proposed Default)*.
   - **Printer setup & reminder note:** mark printer setup complete/incomplete, store friendly printer name (e.g., `Canon TS5350 - Salon`), and a **"Test Print"** button that opens AirPrint.
   - **Change Parent PIN** (4–8 digits; clears the default-PIN warning banner).
   - **Quick links** to open the underlying Google Sheet and Google Drive folder directly (super convenient for parents; returned by `getParentData`).
   - **Diagnostics / Sync status:** show last sync time, API endpoint URL configuration/reset, Serper.dev daily search quota used/remaining, and a manual "Refresh Library" button.

---

## 5. Technical Constraints & Edge Cases

### 5.1 Image Quality & Safety
- Only parent-selected images enter the Google Drive folder and appear to kids.
- Warn parents in the curation drawer if a candidate image is low resolution (e.g., `< 600 px` on shortest side) or fails to download due to hotlink blocking by the source website (prompting fallback to save & upload manually).
- Force safe-search on all online image search API queries.

### 5.2 Offline / Slow Network Tolerance
- **Proposed Default (v1):** Keep offline support deliberately simple—cache the **app shell**, **drawing metadata**, **kid profiles**, and **settings** in `localStorage` so opening the app is instant and then silently refreshes from the Google Sheet API in the background.
- If the network is down, show a clear bilingual banner ("Hors ligne / Offline") and **disable the Print button** until connectivity returns (cross-origin Drive image caching and offline print-queue syncing are deferred to v2).

### 5.3 iPad Printing Constraint (Confirmed for v1)
- Every iPad browser (Safari, Chrome, Edge, Firefox) uses iOS WebKit and the exact same **AirPrint** modal dialog. Web pages **cannot** programmatically select a printer name or skip the dialog.
- **v1 solution:** Standard `window.print()` with polished A4 print CSS + one-time parent setup walkthrough + iOS automatically remembering the last-used AirPrint printer.
- **Future v2 path:** A small optional home print bridge (e.g., Raspberry Pi or Mac running CUPS/IPP with a tiny authenticated print endpoint) could enable true silent one-tap printing to a locked default printer.

### 5.4 Character Name Normalization
- Matching preferred characters against drawings should be **case-insensitive**, **accent-insensitive**, and trimmed (e.g., `"Pat' Patrouille"` matches `"pat patrouille"`, `"Pokémon"` matches `"pokemon"`).
- Check both `character_fr` and `character_nl` so a parent typing either version connects the child to the drawing.

---

## 6. Acceptance Criteria

- [ ] App opens cleanly on iPad landscape with 5×3 grid (15 thumbnails) fitting comfortably on screen without clutter.
- [ ] Tapping `FR` / `NL` translates 100% of visible UI and persists across reload.
- [ ] Tapping light / dark toggle switches theme and persists across reload; drawings stay legible on dark mode.
- [ ] Tapping **Sasha**, **Eliott**, or **Stijn** displays up to 15 uniformly random drawings matching their **computed age** and **preferred characters or general age-appropriate pool**.
- [ ] Tapping **Shuffle** loads a new random set of up to 15 drawings (avoiding the previous batch when pool > 15).
- [ ] Tapping a thumbnail opens preview; tapping **Print** invokes clean A4 black-on-white `window.print()` even when the app is in dark mode.
- [ ] Cooldown timer is tracked **per child**: after Sasha prints, Eliott and Stijn can still print immediately; Sasha sees a visual countdown for *n* minutes.
- [ ] Cooldown survives iPad reload and works across multiple devices (backed by `PrintLog` in Google Sheets).
- [ ] Parent can override an active cooldown using the Parent PIN and print immediately.
- [ ] Parent Curation page is locked behind the Parent PIN (4–8 digits, with brute-force lockout).
- [ ] Parent can search online, select a drawing, tag `min_age`, `max_age`, `character_fr`/`character_nl`, `subject_fr`/`subject_nl`, and save it directly into the Google Drive folder + Google Sheet `Drawings` tab.
- [ ] Parent can also upload a local image or paste an image URL into the same tagging workflow.
- [ ] Parent can edit tags, disable/delete drawings, edit kids' preferred characters/birthdates, and change cooldown *n* minutes and PIN—all persisted in Google Sheets.
- [ ] Zero Cloudflare services required in v1.

---

## 7. Confirmed Implementation Choices & Resolved Plan Details
- **Project Workspace Path:** `/Users/philippe/Library/CloudStorage/GoogleDrive-pclabots@gmail.com/My Drive/AI Apps/Coloriage` (Google Drive replaces OneDrive).
- **Online image search provider (Confirmed):** **Serper.dev** (`https://google.serper.dev/images`, called server-side from Apps Script via `UrlFetchApp`, key stored in `ScriptProperties`, `SEARCH_DAILY_CAP` safety limit; 2,500 one-time free queries with no credit card required). Upload from device and paste-image-URL remain supported alongside Serper.dev.
- **Static frontend host (Confirmed):** **GitHub Pages** (free HTTPS hosting; `base: './'`; hash-based routing `#/`, `#/kid/:kidId`, `#/parent`).
- **Offline scope (v1 default):** App shell + metadata cached in `localStorage`; offline banner shown and Print disabled while offline.
- **Typography & Palette (Resolved in `/plan`):** `Fredoka` display headings + `Nunito` UI body (with rounded system fallbacks); warm cream light mode (`#FFFBF5` canvas, `#FFFFFF` cards), calm indigo-slate dark mode (`#0F172A` canvas, `#1E293B` cards, `#F8FAFC` paper frame around drawings so black line art stays legible).
- **Default Kid Avatars & Accent Colors (Resolved in `/plan`):** Sasha `🦄` (`#E879F9`), Eliott `🦖` (`#38BDF8`), Stijn `🚜` (`#4ADE80`) — editable in Parent → Kids.
- **API URL Configuration (Resolved in `/plan`):** `localStorage["kids_coloring_api_url"] || import.meta.env.VITE_APPS_SCRIPT_URL || ""`, with a first-launch bilingual setup card when unset.
- **Parent Endpoint Separation (Resolved in `/plan`):** `bootstrap` returns active kids/drawings + cooldowns + public settings; PIN-protected `getParentData` returns all kids/drawings (incl. inactive), `print_counts`, `sheet_url`, `drive_folder_url`, and `search_quota`.
- **Testing Stack (Resolved in `/plan`):** `Vitest` (+ `@testing-library/react`, `jsdom`) for unit/component tests; `Playwright` for iPad viewport, theme contrast, and `@media print` checks.

---

## 8. Potential v2 Enhancements (Out of Scope Now)
- Silent one-tap printing via a home Raspberry Pi / Mac print bridge (CUPS/IPP).
- "Already printed" subtle badge or option to suppress recently printed drawings for X days.
- Per-child default language override (if one child strongly prefers FR or NL).
- Optional favorites/stars button so kids can bookmark a drawing to reprint later.
- AI line-art generation fallback for custom prompts (e.g., "Eliott riding a dinosaur in space").
