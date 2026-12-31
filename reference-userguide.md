# Reference User Guide — Coloriages / Kleurplaten

> **Live App:** https://philippecl.github.io/ColoriageV2/  
> **Languages:** French (`FR`) and Dutch (`NL`) — toggle in the top-right corner at any time.  
> **Theme:** Light & Dark mode (sun/moon icon in the top-right corner). Coloring pages always stay on a bright white paper frame for clear viewing.

---

## Chapter 1: Kids

### 1. Choose Your Name
Open the app on the iPad. On the home screen, tap your card (**Sasha**, **Eliott**, or **Stijn**).
- A **green badge** means you are ready to print a coloring page.
- An **amber countdown ring** (`MM:SS`) means you just printed one and need to wait a little before your next print.

### 2. Pick a Coloring Page
- You see **9 drawings** in a neat `3 × 3` grid, picked just for you.
- Don't see one you like? Tap **Autres dessins / Andere tekeningen** (Shuffle) to see a fresh set of 9 drawings.
- Tap any drawing to open the big **Print Preview**.

### 3. Print Your Drawing
- On the preview screen, check the drawing looks good.
- *(Optional)* Turn on **Contraste noir & blanc net / Scherp zwart-wit contrast** for extra crisp black lines.
- Tap the big green **Imprimer / Printen** button.
- On the iPad print dialog, select your printer, format **A4**, and tap **Print**.
- When the cooldown timer is active, the Print button is replaced by the countdown ring — ask a parent if you need an extra print right away.

---

## Chapter 2: Parents

### 1. Opening the Parent Portal
- Tap the **Parents / Ouders** (lock) button in the top-right corner.
- Enter your **4–8 digit PIN** (default is `1234` — please change it in **Settings**).
- After **5 consecutive wrong attempts**, the PIN locks for **15 minutes**.
- While offline, browsing works from cache, but printing and parent changes are disabled.

### 2. Adding Drawings (Recommended: Google Drive Folder)
1. Drop any **PNG**, **JPG**, or **WebP** coloring pages into your `Coloriages` Google Drive folder (`https://drive.google.com/drive/folders/1rxABhHau-dLuGaDuR1fcWvOdU0a6k43q`).
2. Open **Parents → Découvrir / Ontdekken** in the app.
3. Tap the green **Enregistrer les dessins du dossier / Tekeningen uit map registreren** button.
   - This automatically imports any new images from the Drive folder into the `Drawings` tab of your Google Sheet (default age `3–10`, auto-detected portrait/landscape orientation).
   - You can also add single images directly using **Importer un fichier / Bestand uploaden** or **Coller une URL d'image / Afbeeldings-URL plakken**.

### 3. Assigning Drawings to Specific Kids
Open your Google Sheet → **`Drawings`** tab. There is one column per kid (`sasha`, `eliott`, `stijn`):
- Put **`y`** (uppercase or lowercase) in a kid's column to show that drawing **only** to the marked kid(s).
- Leave all kid columns empty to fall back to the automatic `min_age`–`max_age` and preferred character matching.

### 4. Managing the Library, Kids & Settings
- **Bibliothèque / Bibliotheek:** Filter drawings by kid or status, edit ages/tags/orientation/active toggle, or delete a drawing (trashes the Drive file and removes the Sheet row while keeping print history intact).
- **Enfants / Kinderen:** Update birthdates (`YYYY-MM`), preferred characters, view eligible drawing counts, and tap **Réinitialiser le délai / Wachttijd resetten** to clear a kid's print cooldown immediately.
- **Réglages / Instellingen:** Change the **cooldown duration** (minutes), **default language** (`FR`/`NL`), **printer note**, **Parent PIN**, and open quick links to the Google Sheet and Drive folder.

### 5. Parent Override on Cooldown
If a child needs an extra print while their cooldown timer is active, open the drawing preview, tap **Débloquer (Parent) / Ontgrendelen (Ouder)**, and enter your PIN.

### 6. Printing Notes
- The app forces A4 **portrait** or **landscape** orientation to match the drawing and scales images with `object-fit: contain` to fit inside a single A4 page at **100%** scaling (tested for macOS Safari/Chrome and iPadOS AirPrint).
- The first time you print on a new device, a short one-time AirPrint checklist appears — tap **J'ai imprimé / Configuration terminée** once confirmed.
