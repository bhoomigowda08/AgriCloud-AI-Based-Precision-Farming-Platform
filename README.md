# AgriCloud website

Plain HTML, CSS and JavaScript. No build step.

## Put it online with Netlify
1. Go to https://app.netlify.com/drop
2. Drag this zip file (or the unzipped folder) onto the page.
3. Open the https link Netlify gives you. The camera needs that https link.

## Look and feel
- Real video background: put a crop-field clip at `img/field.mp4` (plus optional
  `img/field-mobile.mp4` and `img/field-poster.jpg`). It plays muted and looped behind
  the site, and is skipped on slow connections or data saver. Without it, the drawn field is used.
- Live field background on every page (`js/bg.js`, WebGL): crops ripple in the wind,
  clouds drift, grass sways; sun and pollen by day, moon, stars and fireflies at night.
- Light and dark mode: toggle in the header, remembered on the phone.

## Home page
- Live weather card (Open-Meteo, refreshes every 10 minutes): place picker, temperature,
  humidity, wind, rain chance, farming and spray advice, 5-day forecast.
- Floating chat bubble on every page: drag it anywhere, tap to chat or talk.

## Paper features in this website
- Edge check on the phone: blur test (Laplacian variance), lighting test
  (histogram), contrast fix (histogram equalisation) and compression before upload.
- Cloud diagnosis: the AgriCloud-ViT model through `api_server.py` when
  `VIT_API_URL` is set in `config.js`; cloud vision AI otherwise.
- Confidence rule: below 0.85 the app asks for a second photo and combines both.
- Severity map: diseased leaf tissue marked in red, affected area measured.
- Offline fallback: photos saved without internet are checked when it returns.
- Voice mode (Advisor page): tap the orb, speak in your language, AgriCloud
  answers out loud in the same language and listens again. Uses the phone's
  voice for that language, or Gemini text-to-speech when the phone has none.
- Chat follows the chosen language: old messages are translated when you switch,
  and answers always come in the farmer's language.
- Technology page (`#/tech`): architecture, results and model details from the paper.

## Connect the trained ViT model
Netlify only hosts the website. To use the paper's model, host
`project-source/crop-diseases-detection/api_server.py` on a Python host
(Render, Railway or Hugging Face Spaces), then put its address in `config.js`
as `VIT_API_URL`. The Technology page shows whether it is connected.

## Settings
Set your own keys in `config.js` locally; the published version leaves them blank.
- `GEMINI_API_KEY` runs the crop scan, the advisor and translations.
  It is visible to anyone using the website, so restrict it to your site in
  Google AI Studio / Cloud Console. Do not commit real keys.
- `DATA_GOV_API_KEY` loads live mandi prices. The sample key gives only 10 rows;
  a free personal key from data.gov.in gives full lists.

## Files
- `index.html`: all pages (Home, Scan, Result, Mandi, Advisor, History)
- `css/style.css`: layout for phone and desktop
- `js/app.js`: camera, scan, mandi prices, advisor, history
- `js/i18n.js`: every word in English, Kannada, Hindi, Tamil, Telugu, Malayalam
- `js/hero.js` + `img/farmer-field.jpg`: the animated farmer photo with the live tablet scan (home hero)
- `js/leaf3d.js`: the live 3D leaf scan in the Disease detection card (WebGL, no libraries)
- `js/orb.js`: the animated voice orb
- `js/mandi-snapshot.js`: saved mandi prices used when live prices cannot load
- `_headers`, `netlify.toml`: allow camera, microphone and location
