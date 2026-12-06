# Zina Mini — static client

Copy these files unchanged to a static HTTPS host. There is no build step.
`config.js` has the public bot username only. Never put a bot token or database here.
TXT uses native FileReader. DOCX loads `mammoth@1.9.1` lazily from jsDelivr and calls
`extractRawText`, not HTML rendering. Files never leave the browser. The Telegram
SDK is the only eagerly loaded external script; no fonts or framework are fetched.

The mini app needs internet to load and is not advertised as a fully offline PWA.
Native Android provides offline storage, PDF and file tools. Browser quiz state is
in memory and disappears on reload. The import screen conservatively excludes
ambiguous answers unless the student fixes them; skipping invalid items is explicit.

## Free GitHub Pages

1. Create an empty **public** repository `zina-mini` in GitHub. Keep the Android and
   bot repository private; only this webapp directory goes into the public repo.
2. Upload the contents of this directory to its root. Include `.nojekyll`.
3. Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.
4. Use the HTTPS URL GitHub shows as `WEBAPP_URL` in the bot's private `.env`.
   Usually: `https://abdulAziz-Al-ILM.github.io/zina-mini/`.
5. Restart the bot and send `/start` again to refresh the reply keyboard URL.

The ready ZIP under workspace `artifacts/zina-mini-pages.zip` contains **only** public
static assets. All quiz text is inserted using textContent, no imported markup is
executed. DOCX compressed size, declared expansion, archive structure and question
counts are bounded. Word auto numbering and ambiguous wrapped/plain lines can still
require manual repair in the source editor; missing answers are never guessed.
