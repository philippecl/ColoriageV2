# Google Apps Script Backend Setup (5 minutes)

1. **Create a Google Drive folder** named `Coloriages` and set sharing to **Anyone with the link can view**. Copy its folder ID from the URL.
2. **Create a Google Sheet** named `Coloriages DB`.
3. Open **Extensions → Apps Script** from the Sheet:
   - Replace `Code.gs` with the contents of `apps-script/Code.gs`.
   - Enable **Show "appsscript.json" manifest file in editor** (Project Settings) and replace it with `apps-script/appsscript.json`.
4. **Run `setupSheet()` once** from the Apps Script editor toolbar to create the `Kids`, `Drawings`, `PrintLog`, and `Settings` tabs (with Sasha, Eliott, Stijn seed rows and default PIN `1234`).
5. **Configure Script Properties** (Project Settings → Script Properties):
   - `DRIVE_FOLDER_ID`: your Drive folder ID from step 1
   - `SEARCH_PROVIDER`: `google_cse`
   - `SEARCH_API_KEY`: your Google Cloud API key (with **Custom Search API** enabled — 100 free searches/day forever on a personal Google account)
   - `SEARCH_CX`: your **Programmable Search Engine ID** (create one at https://programmablesearchengine.google.com/ with **Search the entire web** + **Image search** enabled)
   - `SEARCH_DAILY_CAP`: `30` (or up to `100`)
6. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Copy the generated `https://script.google.com/macros/s/.../exec` URL.
7. Paste the `/exec` URL into the app's first-launch setup screen (or set `VITE_APPS_SCRIPT_URL` in GitHub Actions secrets).
