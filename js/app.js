/* AgriCloud app. One page, hash routes (#/home, #/scan, ...), no build step. */
(function () {
  'use strict';

  const CFG = window.AGRI_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------------- Storage ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('agricloud_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('agricloud_' + k, JSON.stringify(v)); return true; } catch { return false; } },
  };

  /* ---------------- Language ---------------- */
  const LANG_CODES = window.LANGS.map((l) => l.code);
  const LANG_IDX = Object.fromEntries(LANG_CODES.map((c, i) => [c, i]));
  let lang = store.get('lang', null);
  if (!LANG_CODES.includes(lang)) {
    const nav = (navigator.language || 'en').slice(0, 2);
    lang = LANG_CODES.includes(nav) ? nav : 'en';
  }
  const langInfo = () => window.LANGS.find((l) => l.code === lang);

  function t(key, vars) {
    let s = (window.I18N[lang] && window.I18N[lang][key]) || window.I18N.en[key] || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  const cropName = (key) => (window.CROPS[key] ? window.CROPS[key][LANG_IDX[lang]] : key);
  const stateName = (key) => (window.STATES[key] ? window.STATES[key][LANG_IDX[lang]] : key);
  const nf = (n, d = 0) => new Intl.NumberFormat(langInfo().locale, { maximumFractionDigits: d }).format(n);
  const money = (n) => '₹' + nf(Math.round(n));
  const fmtDate = (ts, opts) => new Intl.DateTimeFormat(langInfo().locale, opts || { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(ts));

  const SCRIPT_FONTS = {
    kn: 'Noto+Sans+Kannada', hi: 'Noto+Sans+Devanagari', ta: 'Noto+Sans+Tamil', te: 'Noto+Sans+Telugu', ml: 'Noto+Sans+Malayalam',
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fillSelect(sel, options, value) {
    sel.innerHTML = options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
    if (value != null) sel.value = value;
  }

  function applyLanguage() {
    $('#toast').hidden = true; // a message shown in the old language should not linger
    document.documentElement.lang = lang;
    const font = $('#scriptFont');
    font.href = SCRIPT_FONTS[lang] ? `https://fonts.googleapis.com/css2?family=${SCRIPT_FONTS[lang]}:wght@400;500;600;700&display=swap` : '';
    if (SCRIPT_FONTS[lang]) {
      const fam = SCRIPT_FONTS[lang].replace(/\+/g, ' ');
      document.documentElement.style.setProperty('--font-body', `'${fam}', 'Noto Sans', system-ui, sans-serif`);
      document.documentElement.style.setProperty('--font-head', `'Baloo 2', '${fam}', 'Noto Sans', system-ui, sans-serif`);
    } else {
      document.documentElement.style.removeProperty('--font-body');
      document.documentElement.style.removeProperty('--font-head');
    }

    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    fillPlaces();
    if (wxPlace === 'gps') loadGpsName();
    document.title = 'AgriCloud: ' + t('heroTitle');

    // Selects that hold translated words
    const cropOpts = Object.keys(window.CROPS).map((k) => ({ value: k, label: cropName(k) }))
      .sort((a, b) => a.label.localeCompare(b.label, langInfo().locale));
    fillSelect($('#cropHint'), [{ value: '', label: t('autoDetect') }, ...cropOpts], $('#cropHint').value || '');
    fillSelect($('#mCrop'), [{ value: '', label: t('allCrops') }, ...cropOpts], mandi.crop);
    fillSelect($('#mState'), Object.keys(window.STATES).map((k) => ({ value: k, label: stateName(k) })), mandi.state);

    // Re-render everything that builds text in JavaScript
    renderWeather();
    renderRecent();
    renderHistory();
    renderMandi();
    updateCalc();
    renderChat();
    if (currentRoute === 'result') renderResult();
    renderTech();
    if (camError) showCamError(camError);
    if (voiceOn) setVoiceState(vState === 'error' ? 'idle' : vState);
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* ---------------- Router ---------------- */
  const ROUTES = ['home', 'scan', 'result', 'mandi', 'history', 'tech'];
  let currentRoute = '';
  function route() {
    const name = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'home';
    if (name === 'advisor') {
      // The advisor lives in the floating chat: open it and stay on the current page.
      history.replaceState(null, '', '#/' + (currentRoute || 'home'));
      if (!currentRoute) route();
      setMenu(false);
      openChat();
      return;
    }
    const r = ROUTES.includes(name) ? name : 'home';
    if (r !== 'scan') stopCamera();
    setMenu(false);
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== r; });
    $$('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === r || (r === 'result' && a.dataset.route === 'scan')));
    if (currentRoute && currentRoute !== r) {
      window.scrollTo(0, 0);
      $('#main').focus({ preventScroll: true });
    }
    currentRoute = r;
    if (r === 'result') renderResult();
    if (r === 'mandi' && !mandi.loadedOnce) loadMandi();
    if (r === 'history') renderHistory();
    if (r === 'tech') { renderTech(); if (vitHealth === null) checkVit(); }
    if (r === 'scan' && secondViewOf) toast(t('secondPhotoTitle'));
  }
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }
  const go = (r) => { if (location.hash === '#/' + r) route(); else location.hash = '#/' + r; };

  /* ---------------- Gemini ---------------- */
  const MODELS = CFG.GEMINI_MODELS || ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];
  async function gemini(contents, { json = false, system } = {}) {
    if (!CFG.GEMINI_API_KEY) throw new Error('no-key');
    const body = { contents, generationConfig: { temperature: json ? 0.2 : 0.6 } };
    if (json) body.generationConfig.responseMimeType = 'application/json';
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    let lastErr;
    for (const m of MODELS) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(CFG.GEMINI_API_KEY)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        if (!res.ok) { lastErr = new Error('HTTP ' + res.status); continue; }
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
        if (text) return text;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('empty');
  }
  function parseJson(text) {
    const s = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    return JSON.parse(a >= 0 ? s.slice(a, b + 1) : s);
  }

  /* ---------------- Live weather ----------------
     Open-Meteo forecast for the chosen place, refreshed every 10 minutes.
     The banner's sky, icon and farming advice follow the real conditions. */
  const PLACES = {
    bengaluru: [12.97, 77.59, 'Karnataka'], mysuru: [12.30, 76.64, 'Karnataka'], hubballi: [15.36, 75.12, 'Karnataka'],
    belagavi: [15.85, 74.50, 'Karnataka'], mangaluru: [12.91, 74.86, 'Karnataka'], kalaburagi: [17.33, 76.83, 'Karnataka'],
    davanagere: [14.46, 75.92, 'Karnataka'], shivamogga: [13.93, 75.57, 'Karnataka'], chennai: [13.08, 80.27, 'Tamil Nadu'],
    hyderabad: [17.39, 78.49, 'Telangana'], kochi: [9.93, 76.27, 'Kerala'], pune: [18.52, 73.86, 'Maharashtra'],
  };
  const cityName = (k) => (window.CITIES[k] ? window.CITIES[k][LANG_IDX[lang]] : k);
  let weather = null;      // { data, at }
  let wxPlace = store.get('wxPlace', null); // city key or 'gps'
  let gpsName = '', gpsNameLang = '';
  let wxBusy = false;

  const WX = (code, day) => {
    if (code === 0) return { k: 'wxClear', icon: day ? 'sun' : 'moon', sky: day ? 'clear' : 'night' };
    if (code === 1 || code === 2) return { k: 'wxPartly', icon: day ? 'sun-cloud' : 'moon-cloud', sky: day ? 'partly' : 'night' };
    if (code === 3) return { k: 'wxCloudy', icon: 'cloud', sky: day ? 'cloudy' : 'night' };
    if (code === 45 || code === 48) return { k: 'wxFog', icon: 'fog', sky: 'fog' };
    if (code >= 51 && code <= 57) return { k: 'wxDrizzle', icon: 'rain', sky: 'rain' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { k: 'wxRain', icon: 'rain', sky: 'rain' };
    if (code >= 95) return { k: 'wxStorm', icon: 'storm', sky: 'storm' };
    return { k: 'wxCloudy', icon: 'cloud', sky: 'cloudy' };
  };
  // Animated weather icons (SVG + CSS)
  const ICON = {
    sun: '<svg viewBox="0 0 120 100"><g class="i-rays" stroke="#F6B51E" stroke-width="5" stroke-linecap="round"><path d="M60 8v10M60 82v10M18 50h10M92 50h10M30 20l7 7M83 73l7 7M30 80l7-7M83 27l7-7"/></g><circle cx="60" cy="50" r="22" fill="url(#gSun)"/></svg>',
    moon: '<svg viewBox="0 0 120 100"><path class="i-moon" d="M72 18a32 32 0 1 0 22 50A26 26 0 0 1 72 18z" fill="#F4E7B5"/></svg>',
    'sun-cloud': '<svg viewBox="0 0 120 100"><g class="i-rays" stroke="#F6B51E" stroke-width="5" stroke-linecap="round"><path d="M46 6v9M14 38h9M23 15l6 6M69 15l-6 6M23 61l6-6"/></g><circle cx="46" cy="38" r="18" fill="url(#gSun)"/><g class="i-cloud"><path d="M40 86h50a18 18 0 0 0 0-36 26 26 0 0 0-49 6 15 15 0 0 0-1 30z" fill="url(#gCloud)"/></g></svg>',
    'moon-cloud': '<svg viewBox="0 0 120 100"><path d="M52 10a24 24 0 1 0 16 38A20 20 0 0 1 52 10z" fill="#F4E7B5"/><g class="i-cloud"><path d="M40 88h50a18 18 0 0 0 0-36 26 26 0 0 0-49 6 15 15 0 0 0-1 30z" fill="url(#gCloud)"/></g></svg>',
    cloud: '<svg viewBox="0 0 120 100"><g class="i-cloud" opacity=".75"><path d="M30 62h40a14 14 0 0 0 0-28 20 20 0 0 0-38 5 12 12 0 0 0-2 23z" fill="#C9D6DE"/></g><g class="i-cloud c-b"><path d="M40 84h52a18 18 0 0 0 0-36 26 26 0 0 0-50 6 15 15 0 0 0-2 30z" fill="url(#gCloud)"/></g></svg>',
    fog: '<svg viewBox="0 0 120 100"><path d="M36 56h46a16 16 0 0 0 0-32 23 23 0 0 0-44 5 13 13 0 0 0-2 27z" fill="url(#gCloud)"/><g class="i-fog" stroke="#B9C6CF" stroke-width="6" stroke-linecap="round"><path d="M22 70h70"/><path d="M34 82h64"/><path d="M26 94h52"/></g></svg>',
    rain: '<svg viewBox="0 0 120 100"><path d="M36 58h48a17 17 0 0 0 0-34 25 25 0 0 0-47 5 14 14 0 0 0-1 29z" fill="url(#gRainCloud)"/><g class="i-drops" stroke="#4FA3E0" stroke-width="4" stroke-linecap="round"><path d="M44 68l-4 10"/><path d="M60 68l-4 10"/><path d="M76 68l-4 10"/><path d="M52 82l-4 10"/><path d="M68 82l-4 10"/></g></svg>',
    storm: '<svg viewBox="0 0 120 100"><path d="M34 56h50a18 18 0 0 0 0-36 26 26 0 0 0-49 5 15 15 0 0 0-1 31z" fill="#7D8C99"/><path class="i-bolt" d="M62 56l-12 20h12l-8 20 22-28H62l8-12z" fill="#FFD43B"/><g class="i-drops" stroke="#4FA3E0" stroke-width="4" stroke-linecap="round"><path d="M40 66l-4 10"/><path d="M84 66l-4 10"/></g></svg>',
  };
  const ICON_DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<radialGradient id="gSun" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#FFE680"/><stop offset="1" stop-color="#F5A623"/></radialGradient>' +
    '<linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C6DDF2"/></linearGradient>' +
    '<linearGradient id="gRainCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6EDF2"/><stop offset="1" stop-color="#93A8B8"/></linearGradient></defs></svg>';

  function placeCoords() {
    if (wxPlace === 'gps') { const c = store.get('coords', null); if (c) return c; }
    const p = PLACES[wxPlace] || PLACES.bengaluru;
    return { lat: p[0], lon: p[1] };
  }
  function sprayAdvice() {
    if (!weather || !weather.data) return null;
    const c = weather.data.current, d = weather.data.daily;
    const rain = (d.precipitation_probability_max?.[0] ?? 0);
    if (rain >= 50 || c.precipitation > 0.2) return { ok: false, k: 'sprayHoldRain' };
    if (c.wind_speed_10m > 15) return { ok: false, k: 'sprayHoldWind' };
    return { ok: true, k: 'sprayOk' };
  }
  // Farming advice from the current weather and the next 18 hours
  function farmAdvice(d) {
    const c = d.current, h = d.hourly || { time: [], weather_code: [], precipitation_probability: [], precipitation: [] };
    const code = c.weather_code;
    if (code >= 95 || h.weather_code.slice(0, 6).some((x) => x >= 95)) return { ok: false, t: 'stormAlert', s: 'stormSub' };
    if (c.precipitation > 0.2 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { ok: false, t: 'rainNow', s: 'rainNowSub' };
    if (c.temperature_2m >= 36) return { ok: false, t: 'veryHot', s: 'hotSub' };
    if (c.wind_speed_10m > 15) return { ok: false, t: 'windy', s: 'windySub' };
    for (let i = 1; i < Math.min(18, h.time.length); i++) {
      if ((h.precipitation_probability[i] ?? 0) >= 50 || (h.precipitation[i] ?? 0) >= 0.3) {
        const hr = parseInt(String(h.time[i]).slice(11, 13), 10);
        const slot = hr >= 5 && hr < 12 ? 'Morning' : hr >= 12 && hr < 17 ? 'Afternoon' : hr >= 17 && hr < 21 ? 'Evening' : 'Night';
        const heavy = Math.max(...h.precipitation.slice(i, i + 4)) >= 4;
        return { ok: true, t: 'goodFarming', s: (heavy ? 'heavyRain' : 'rain') + slot };
      }
    }
    return { ok: true, t: 'goodFarming', s: 'noRainToday' };
  }
  async function loadWeather() {
    if (wxBusy) return;
    wxBusy = true;
    const coords = placeCoords();
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,is_day' +
        '&hourly=precipitation_probability,precipitation,weather_code&forecast_hours=24' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5';
      const res = await fetch(u);
      if (!res.ok) throw new Error('wx');
      weather = { data: await res.json(), at: Date.now() };
    } catch {
      if (!weather) weather = { fail: true };
    }
    wxBusy = false;
    renderWeather();
    if (wxPlace === 'gps') loadGpsName();
  }
  async function loadGpsName() {
    if (gpsNameLang === lang && gpsName) return;
    const c = store.get('coords', null);
    if (!c) return;
    try {
      const j = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${c.lat}&longitude=${c.lon}&localityLanguage=${lang}`)).json();
      gpsName = [j.city || j.locality, j.principalSubdivision].filter(Boolean).join(', ');
      gpsNameLang = lang;
      fillPlaces();
    } catch { /* the name is optional */ }
  }
  function fillPlaces() {
    const sel = $('#wxPlace');
    if (!sel) return;
    const opts = [{ value: 'gps', label: (wxPlace === 'gps' && gpsName ? gpsName : t('myLocation')) },
      ...Object.keys(PLACES).map((k) => ({ value: k, label: `${cityName(k)}, ${stateName(PLACES[k][2])}` }))];
    fillSelect(sel, opts, wxPlace || 'bengaluru');
  }
  function useGps(prev) {
    if (!navigator.geolocation) { toast(t('weatherDenied')); wxPlace = prev; fillPlaces(); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        store.set('coords', { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) });
        wxPlace = 'gps'; store.set('wxPlace', 'gps'); gpsName = ''; fillPlaces(); loadWeather();
      },
      () => { toast(t('weatherDenied')); wxPlace = prev; fillPlaces(); },
      { timeout: 12000, maximumAge: 3600000 }
    );
  }
  const svgI = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I_DROP = svgI('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>');
  const I_WIND = svgI('<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>');
  const I_RAIN = svgI('<path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 2 3.5 3.5 0 0 1-1 6.9"/><path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2"/>');
  const I_OK = svgI('<path d="M5 12l4 4 10-10"/>');
  const I_WARN = svgI('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>');
  function renderWeather() {
    const box = $('#wxBanner');
    if (!box) return;
    $('#wxDate').textContent = `${t('today')}, ${fmtDate(Date.now(), { day: 'numeric', month: 'short' })}`;
    if (!weather || !weather.data) {
      $('#wxTemp').textContent = '--°C';
      $('#wxCond').textContent = weather && weather.fail ? t('weatherFail') : t('weatherLoading');
      $('#wxFeels').textContent = ''; $('#wxStats').innerHTML = ''; $('#wxAdvice').innerHTML = ''; $('#wxDays').innerHTML = ''; $('#wxUpdated').textContent = '';
      $('#wxIcon').innerHTML = ICON_DEFS + ICON.cloud;
      return;
    }
    const d = weather.data, c = d.current;
    const w = WX(c.weather_code, c.is_day !== 0);
    box.dataset.sky = w.sky;
    $('#wxIcon').innerHTML = ICON_DEFS + ICON[w.icon];
    $('#wxTemp').textContent = `${nf(c.temperature_2m)}°C`;
    $('#wxCond').textContent = t(w.k);
    $('#wxFeels').textContent = `${t('feelsLike')} ${nf(c.apparent_temperature ?? c.temperature_2m)}°C`;
    $('#wxStats').innerHTML = `
      <div>${I_DROP}<dt>${t('humidity')}</dt><dd>${nf(c.relative_humidity_2m)}%</dd></div>
      <div>${I_WIND}<dt>${t('wind')}</dt><dd>${nf(c.wind_speed_10m)} km/h</dd></div>
      <div>${I_RAIN}<dt>${t('rainChance')}</dt><dd>${nf(d.daily.precipitation_probability_max?.[0] ?? 0)}%</dd></div>`;
    const adv = farmAdvice(d), sa = sprayAdvice();
    const ok = adv.ok && (!sa || sa.ok);
    $('#wxAdvice').className = 'wx-advice ' + (ok ? 'ok' : 'hold');
    $('#wxAdvice').innerHTML = `${ok ? I_OK : I_WARN}<span><b>${t(adv.ok && sa && !sa.ok ? sa.k : adv.t)}</b><span>${t(adv.s)}</span></span>`;
    $('#wxDays').innerHTML = d.daily.time.slice(0, 5).map((day, i) => `
      <div><span>${escapeHtml(i ? fmtDate(day + 'T12:00', { weekday: 'short' }) : t('today'))}</span>
      <i aria-hidden="true">${ICON[WX(d.daily.weather_code[i], true).icon]}</i>
      <b>${nf(d.daily.temperature_2m_max[i])}°</b><small>${nf(d.daily.temperature_2m_min[i])}°</small></div>`).join('');
    $('#wxUpdated').textContent = t('updatedAt', { time: fmtDate(weather.at, { hour: 'numeric', minute: '2-digit' }) });
  }

  /* ---------------- Camera (fixed) ----------------
     The old version bound the stream to the <video> inside a React effect that only
     re-ran when "cameraActive" changed, so on retry or camera switch the new stream
     was never attached and the screen stayed black. Here the stream is attached and
     played directly, right after permission is granted. */
  let stream = null;
  let facing = 'environment';
  let camError = null;
  const video = $('#camVideo');

  function stopCamera() {
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    $('#viewfinder').classList.remove('live');
    $('#ctlLive').hidden = true;
    $('#ctlIdle').hidden = false;
  }

  let anywayFn = null;
  function showCamError(code, anyway) {
    camError = code;
    if (anyway !== undefined) anywayFn = anyway || null;
    if (!code) { $('#camError').hidden = true; anywayFn = null; return; }
    $('#camErrorText').textContent = t(code);
    $('#camAnyway').hidden = !anywayFn;
    $('#camAnyway').textContent = t('useAnyway');
    $('#camRetry').textContent = t(anywayFn ? 'takePhoto' : 'tryAgain');
    $('#camError').hidden = false;
  }

  async function startCamera() {
    showCamError(null);
    stopCamera();
    if (!window.isSecureContext) { showCamError('camErrInsecure'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Older phones: fall back to the phone's own camera app.
      $('#nativeCamInput').click();
      return;
    }
    const attempts = [
      { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false },
      { video: { facingMode: facing }, audio: false },
      { video: true, audio: false },
    ];
    let lastErr = null;
    for (const c of attempts) {
      try { stream = await navigator.mediaDevices.getUserMedia(c); break; }
      catch (e) {
        lastErr = e;
        if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) break; // asking again will not help
      }
    }
    if (!stream) {
      const n = lastErr && lastErr.name;
      if (n === 'NotAllowedError' || n === 'SecurityError') showCamError('camErrDenied');
      else if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') showCamError('camErrNone');
      else if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') showCamError('camErrBusy');
      else showCamError('camErrGeneric');
      return;
    }
    video.srcObject = stream;
    video.hidden = false;
    $('#previewImg').hidden = true;
    $('#vfEmpty').hidden = true;
    $('#viewfinder').classList.add('live');
    $('#ctlIdle').hidden = true;
    $('#ctlLive').hidden = false;
    try { await video.play(); } catch { /* autoplay with muted+playsinline normally succeeds */ }
    if (window.matchMedia('(max-width: 860px)').matches) $('.scanner').scrollIntoView({ behavior: 'smooth', block: 'start' });
    stream.getVideoTracks().forEach((tr) => tr.addEventListener('ended', stopCamera, { once: true }));
  }

  function snapshot() {
    if (!stream || !video.videoWidth) return;
    const cv = $('#snapCanvas');
    cv.width = video.videoWidth;
    cv.height = video.videoHeight;
    cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
    const url = cv.toDataURL('image/jpeg', 0.92);
    stopCamera();
    analyze(url, window.AgriEdge.bytesOf(url));
  }

  function shrink(dataUrl, max, q) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', q));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    stopCamera();
    const r = new FileReader();
    r.onload = async () => analyze(await shrink(r.result, 1600, 0.9), file.size);
    r.readAsDataURL(file);
  }

  /* ---------------- Analysis ---------------- */
  let current = null; // the scan shown on the result page

  function scanPrompt(hintKey) {
    const L = langInfo().ai;
    const hint = hintKey ? `The farmer says this crop is ${window.CROPS[hintKey][0]}. Use that crop unless the photo is clearly not a plant.\n` : '';
    return `You are an expert plant pathologist helping Indian farmers.
${hint}Look at the photo. First decide whether it shows a real plant, leaf, fruit or crop. If it shows a person, room, animal or any non-plant object, set isPlant to false.
If it is a plant, identify the exact crop and the disease, pest or deficiency (or say it is healthy). Recommend treatments that are available in India, with the product name and dose per litre of water, plus one organic option.
Write every text value in ${L}, in short, simple words a farmer understands. Keep product names readable.
Reply with JSON only, matching exactly:
{"isPlant":true,"crop_en":"crop name in English","crop":"crop name in ${L}","disease_en":"disease in English","disease":"disease in ${L}","healthy":false,"confidence":0.0,"severity_pct":0,"severity":"Mild, Moderate or Severe in ${L}","summary":"2 short sentences in ${L} on what this is and how it spreads","treatment":["3 steps in ${L}"],"prevention":["3 steps in ${L}"],"spray":{"medicine":"main product name","dose_per_litre":0}}`;
  }

  function setBusy(on, imgUrl, stageKey) {
    const vf = $('#viewfinder');
    vf.classList.toggle('busy', on);
    $('#vfBusy').hidden = !on;
    if (stageKey) $('#vfBusy p').textContent = t(stageKey);
    if (imgUrl) {
      const img = $('#previewImg');
      img.src = imgUrl; img.hidden = false;
      $('#vfEmpty').hidden = true;
    }
    $('#openCamBtn').disabled = on;
  }

  const THRESHOLD = CFG.CONFIDENCE_THRESHOLD || 0.85;
  let secondViewOf = null;
  let lastAnalyze = null; // scan id waiting for a second photo (confidence rule)

  // Cloud tier 1: the paper's AgriCloud-ViT model behind api_server.py (/api/predict)
  async function predictVit(sendUrl, hint) {
    const blob = await (await fetch(sendUrl)).blob();
    const fd = new FormData();
    fd.append('image', blob, 'leaf.jpg');
    if (hint) fd.append('crop_hint', window.CROPS[hint][0]);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(CFG.VIT_API_URL.replace(/\/$/, '') + '/api/predict', { method: 'POST', body: fd, signal: ctrl.signal });
    clearTimeout(timer);
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.error || 'vit');
    const ex = j.explanation;
    const firstTreat = Array.isArray(j.treatment) && j.treatment[0] ? String(j.treatment[0]) : '';
    return {
      engine: 'vit', lang: 'en',
      r: {
        isPlant: j.isPlant !== false, crop_en: j.crop, crop: j.crop, disease_en: j.disease, disease: j.disease,
        healthy: !!j.isHealthy, confidence: j.confidence,
        severity_pct: j.severity ? j.severity.affectedAreaPercentage : 0, severity: j.severity ? j.severity.severity : '',
        summary: typeof ex === 'string' ? ex : (ex && (ex.summary || ex.text)) || '',
        treatment: j.treatment || [], prevention: j.prevention || [],
        spray: { medicine: firstTreat.split(/[(@,:]/)[0].trim(), dose_per_litre: 0 },
        top: (j.topPredictions || []).slice(0, 3),
      },
    };
  }
  // Cloud tier 2: cloud vision AI (used when the ViT server is not set up or not reachable)
  async function predictGemini(sendUrl, hint) {
    const text = await gemini([{ role: 'user', parts: [{ text: scanPrompt(hint) }, { inline_data: { mime_type: 'image/jpeg', data: sendUrl.split(',')[1] } }] }], { json: true });
    return { engine: 'gemini', lang, r: parseJson(text) };
  }

  function cleanResult(r) {
    r.confidence = Math.max(0, Math.min(1, Number(r.confidence) || 0));
    r.severity_pct = Math.max(0, Math.min(100, Number(r.severity_pct) || 0));
    r.treatment = Array.isArray(r.treatment) ? r.treatment : [];
    r.prevention = Array.isArray(r.prevention) ? r.prevention : [];
    return r;
  }

  // Combine two photos of the same problem (multi-view analysis)
  function fuse(first, second) {
    const a = first.result, b = second.result;
    const same = (a.disease_en || '').toLowerCase() === (b.disease_en || '').toLowerCase();
    const best = b.confidence >= a.confidence ? second : first;
    const merged = { ...best, id: first.id, ts: second.ts, views: (first.views || 1) + 1, tr: {} };
    merged.result = { ...best.result };
    if (same) merged.result.confidence = Math.min(0.99, 1 - (1 - a.confidence) * (1 - b.confidence));
    return merged;
  }

  async function analyze(dataUrl, origBytes, force) {
    showCamError(null);
    const started = performance.now();
    setBusy(true, dataUrl, 'checkingQuality');
    const hint = $('#cropHint').value;

    // Edge tier
    let edge;
    try { edge = await window.AgriEdge.process(dataUrl, origBytes); }
    catch { lastAnalyze = null; setBusy(false); showCamError('analysisFailed', null); return; }
    if (edge.issue && !force) {
      setBusy(false);
      showCamError(edge.issue, () => analyze(dataUrl, origBytes, true));
      return;
    }

    const thumb = await shrink(dataUrl, 360, 0.7);
    const base = {
      id: Date.now(), ts: Date.now(), img: thumb, full: await shrink(dataUrl, 900, 0.85), hint,
      edge: edge.metrics, map: edge.map ? { url: edge.map.mapUrl, pct: edge.map.affectedPct, lesions: edge.map.lesions } : null, views: 1, tr: {},
    };

    // Offline: keep the photo and finish when the internet returns (hybrid offloading)
    if (!navigator.onLine) { savePending(base, edge.sendUrl); return; }

    setBusy(true, null, 'analyzing');
    let out = null;
    if (CFG.VIT_API_URL) { try { out = await predictVit(edge.sendUrl, hint); } catch (e) { console.warn('ViT server not reachable, using cloud vision', e); } }
    if (!out) { try { out = await predictGemini(edge.sendUrl, hint); } catch (e) { console.warn('Cloud vision failed', e); } }
    if (!out) {
      if (!navigator.onLine) { savePending(base, edge.sendUrl); return; }
      lastAnalyze = () => analyze(dataUrl, origBytes, true);
      setBusy(false); showCamError('analysisFailed', null); return;
    }

    let scan = { ...base, lang: out.lang, engine: out.engine, result: cleanResult(out.r), totalMs: Math.round(performance.now() - started) };
    if (secondViewOf) {
      const first = getScans().find((x) => x.id === secondViewOf) || (current && current.id === secondViewOf ? current : null);
      secondViewOf = null;
      if (first && scan.result.isPlant !== false) scan = fuse(first, scan);
    }
    if (scan.result.isPlant !== false) saveScan(scan);
    current = scan;
    setBusy(false);
    go('result');
  }

  function savePending(base, sendUrl) {
    const pend = store.get('pending', []);
    pend.push({ base: { ...base, full: undefined }, sendUrl });
    store.set('pending', pend.slice(-5));
    current = { ...base, pending: true, result: { isPlant: true, confidence: 0, treatment: [], prevention: [] } };
    setBusy(false);
    toast(t('offlineSaved'));
    go('result');
  }

  async function runPending() {
    const pend = store.get('pending', []);
    if (!pend.length || !navigator.onLine) return;
    store.set('pending', []);
    for (const p of pend) {
      let out = null;
      if (CFG.VIT_API_URL) { try { out = await predictVit(p.sendUrl, p.base.hint); } catch { /* fall through */ } }
      if (!out) { try { out = await predictGemini(p.sendUrl, p.base.hint); } catch { /* keep for later */ } }
      if (!out) { const left = store.get('pending', []); left.push(p); store.set('pending', left); continue; }
      const scan = { ...p.base, lang: out.lang, engine: out.engine, result: cleanResult(out.r) };
      saveScan(scan);
      if (current && current.pending && current.id === scan.id) { current = scan; if (currentRoute === 'result') renderResult(); }
      toast(t('pendingDone'));
    }
  }

  function saveScan(scan) {
    const list = store.get('scans', []);
    const { full, ...lite } = scan;
    const at = list.findIndex((x) => x.id === scan.id);
    if (at >= 0) list.splice(at, 1);
    list.unshift(lite);
    while (list.length > 30) list.pop();
    // If storage is full, drop the oldest scans until it fits.
    while (!store.set('scans', list) && list.length > 1) list.pop();
    renderRecent();
  }
  const getScans = () => store.get('scans', []);

  // Text from the AI is stored in the language it was made in. When the farmer
  // switches language, translate it once and keep the translation.
  const translating = new Set();
  async function ensureTranslated(scan) {
    if (scan.lang === lang || (scan.tr && scan.tr[lang]) || translating.has(scan.id + lang)) return;
    translating.add(scan.id + lang);
    const r = scan.result;
    const src = { crop: r.crop, disease: r.disease, severity: r.severity, summary: r.summary, treatment: r.treatment, prevention: r.prevention };
    try {
      const out = parseJson(await gemini([{ role: 'user', parts: [{ text: `Translate every string value in this JSON into ${langInfo().ai}. Keep the keys, numbers and product names. Reply with JSON only.\n${JSON.stringify(src)}` }] }], { json: true }));
      scan.tr = scan.tr || {};
      scan.tr[lang] = out;
      const list = getScans();
      const i = list.findIndex((s) => s.id === scan.id);
      if (i >= 0) { list[i].tr = scan.tr; store.set('scans', list); }
      if (currentRoute === 'result' && current && current.id === scan.id) renderResult();
      renderRecent(); renderHistory();
    } catch { /* keep showing the original language */ }
    translating.delete(scan.id + lang);
  }
  function view(scan) {
    const r = scan.result;
    const tr = scan.lang === lang ? null : scan.tr && scan.tr[lang];
    return tr ? { ...r, ...tr } : r;
  }
  function cropKeyFrom(name) {
    const n = String(name || '').toLowerCase();
    const found = Object.keys(window.CROPS).find((k) => {
      const en = window.CROPS[k][0].toLowerCase().split(' (')[0];
      return n.includes(en) || n.includes(k);
    });
    return found || (n.includes('rice') ? 'paddy' : n.includes('corn') ? 'maize' : n.includes('millet') ? 'ragi' : n.includes('bhindi') || n.includes('ladies') ? 'okra' : '');
  }
  function scanTitle(scan) {
    const v = view(scan);
    const key = cropKeyFrom(scan.result.crop_en);
    return { crop: key ? cropName(key) : (v.crop || t('cropUnknown')), disease: v.disease || '' };
  }

  /* ---------------- Result ---------------- */
  const kb = (b) => nf(b / 1024, 0) + ' KB';
  function sevWord(pct) { return t(pct < 10 ? 'sevMild' : pct < 25 ? 'sevModerate' : 'sevSevere'); }

  function detailsHtml(sc) {
    const m = sc.edge;
    if (!m) return '';
    const r = sc.result;
    const rows = [
      [t('dQuality'), `${t(m.sharp ? 'dSharp' : 'dBlurry')} (${nf(m.laplacian)})`],
      [t('dLight'), t(m.light === 'dark' ? 'dLightDark' : m.light === 'bright' ? 'dLightBright' : 'dLightOk')],
      [t('dData'), `${kb(m.sentBytes)}, ${t('dSmaller', { pct: nf(m.savedPct) })}`],
      [t('dEdge'), `${nf(m.ms)} ms`],
    ];
    if (!sc.pending) {
      rows.push([t('dEngine'), t(sc.engine === 'vit' ? 'engineVit' : 'engineGemini')]);
      rows.push([t('dRule'), r.confidence >= THRESHOLD ? t('ruleMet') : t('ruleNotMet')]);
      if (sc.views > 1) rows.push([t('viewsLbl'), nf(sc.views)]);
      if (sc.totalMs) rows.push([t('dTime'), `${nf(sc.totalMs / 1000, 1)} s`]);
    }
    return `<details class="card details"><summary>${t('detailsTitle')}</summary>
      <dl>${rows.map(([a, b]) => `<div><dt>${escapeHtml(a)}</dt><dd>${escapeHtml(b)}</dd></div>`).join('')}</dl></details>`;
  }

  function renderResult() {
    const box = $('#resultBody');
    if (!current) {
      box.innerHTML = `<div class="empty">${t('noResult')}<br><a class="btn btn-primary" href="#/scan">${t('scanNow')}</a></div>`;
      return;
    }
    const sc = current;
    const r = sc.result;
    const v = view(sc);
    if (sc.lang && sc.lang !== lang && !sc.pending) ensureTranslated(sc);
    const title = scanTitle(sc);
    const notPlant = r.isPlant === false;
    const healthy = !notPlant && !sc.pending && (r.healthy === true || /healthy/i.test(r.disease_en || ''));
    const unsure = !notPlant && !sc.pending && r.confidence < THRESHOLD;
    const cls = notPlant || unsure || sc.pending ? 'unsure' : healthy ? 'healthy' : '';
    const conf = Math.round(r.confidence * 100);
    // Severity: the measured share of damaged leaf tissue from the edge map when we have it
    const sev = healthy ? 0 : Math.round(sc.map ? sc.map.pct : r.severity_pct);
    const sevLabel = healthy ? t('healthyLbl') : (sc.lang === lang || (sc.tr && sc.tr[lang])) && v.severity ? v.severity : sevWord(sev);
    const li = (arr) => (arr || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('');
    const mapBtn = sc.map && !notPlant ? `<button class="btn btn-small btn-ghost map-toggle" type="button" data-act="map">${t('showMap')}</button>` : '';

    let main;
    if (sc.pending) {
      main = `<article class="card diag unsure"><span class="diag-crop">${t('pendingLbl')}</span>
        <h2>${t('offlineSaved')}</h2>
        ${sc.map ? `<dl class="meters"><div class="meter"><dt>${t('affectedArea')}</dt><dd>${nf(sc.map.pct, 1)}%</dd><div class="bar sev"><i data-w="${Math.min(100, sc.map.pct)}"></i></div></div></dl>` : ''}</article>`;
    } else if (notPlant) {
      main = `<article class="card diag unsure"><h2>${t('notPlant')}</h2></article>`;
    } else {
      main = `<article class="card diag ${cls}">
          <span class="diag-crop">${escapeHtml(title.crop)}${sc.views > 1 ? `, ${t('viewsCombined', { n: nf(sc.views) })}` : ''}</span>
          <h2>${escapeHtml(healthy ? (v.disease || t('healthyLbl')) : v.disease)}</h2>
          <dl class="meters">
            <div class="meter"><dt>${t('confidenceLbl')}</dt><dd>${nf(conf)}%</dd><div class="bar"><i data-w="${conf}"></i><b class="mark" style="left:${THRESHOLD * 100}%"></b></div></div>
            <div class="meter"><dt>${t('severityLbl')}</dt><dd>${escapeHtml(sevLabel)}${healthy ? '' : ` (${nf(sev)}%)`}</dd><div class="bar sev"><i data-w="${sev}"></i></div></div>
          </dl>
        </article>
        ${unsure ? `<article class="card second">
          <h3 class="card-title">${t('secondPhotoTitle')}</h3>
          <p>${t('secondPhotoText', { pct: nf(conf) })}</p>
          <button class="btn btn-accent" type="button" data-act="second">${t('secondPhotoBtn')}</button></article>` : ''}`;
    }

    box.innerHTML = `
      <div class="result">
        <figure class="card result-photo">
          <div class="ph"><img id="resImg" src="${sc.full || sc.img}" alt="${escapeHtml(title.crop)}"></div>
          <figcaption>${mapBtn}<small id="mapLegend" hidden>${t('mapLegend')}</small><small>${escapeHtml(fmtDate(sc.ts))}</small></figcaption>
        </figure>
        <div class="result-stack">
          ${main}
          ${notPlant || sc.pending ? '' : `
          ${v.summary ? `<article class="card"><h3 class="card-title">${t('aboutTitle')}</h3><p>${escapeHtml(v.summary)}</p></article>` : ''}
          ${v.treatment && v.treatment.length && !healthy ? `<article class="card"><h3 class="card-title">${t('treatmentTitle')}</h3><ul class="list-steps treat">${li(v.treatment)}</ul></article>` : ''}
          ${v.prevention && v.prevention.length ? `<article class="card"><h3 class="card-title">${t('preventionTitle')}</h3><ul class="list-steps">${li(v.prevention)}</ul></article>` : ''}`}
          ${detailsHtml(sc)}
          <div class="result-actions">
            ${!notPlant && !sc.pending ? `<button class="btn btn-ghost" type="button" data-act="price">${t('checkPrice')}</button>
            <button class="btn btn-ghost" type="button" data-act="ask">${t('askAboutThis')}</button>` : ''}
            <a class="btn btn-ghost" href="#/scan">${t('scanAgain')}</a>
            ${!notPlant && !sc.pending ? `<button class="btn btn-ghost" type="button" data-act="print">${t('printReport')}</button>` : ''}
          </div>
        </div>
      </div>`;
    requestAnimationFrame(() => $$('.bar i', box).forEach((i) => { i.style.width = i.dataset.w + '%'; }));

    let showingMap = false;
    box.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const key = cropKeyFrom(r.crop_en);
      if (act === 'map') {
        showingMap = !showingMap;
        $('#resImg').src = showingMap ? sc.map.url : (sc.full || sc.img);
        e.target.closest('[data-act]').textContent = t(showingMap ? 'showPhoto' : 'showMap');
        $('#mapLegend').hidden = !showingMap;
      } else if (act === 'second') {
        secondViewOf = sc.id;
        if (key) $('#cropHint').value = key;
        go('scan');
      } else if (act === 'price') {
        mandi.crop = key || '';
        $('#mCrop').value = mandi.crop;
        go('mandi');
        loadMandi();
      } else if (act === 'ask') {
        openChat();
        sendChat(`${title.crop}: ${v.disease}. ${t('askAboutThis')}?`);
      } else if (act === 'print') {
        window.print();
      }
    };
  }

  /* ---------------- Technology page ---------------- */
  let vitHealth = null; // null = unknown, true/false after check
  async function checkVit() {
    if (!CFG.VIT_API_URL) { vitHealth = false; renderTech(); return; }
    try {
      const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 8000);
      const j = await (await fetch(CFG.VIT_API_URL.replace(/\/$/, '') + '/api/health', { signal: ctrl.signal })).json();
      clearTimeout(tm);
      vitHealth = !!j.modelReady;
    } catch { vitHealth = false; }
    renderTech();
  }
  function renderTech() {
    const el = $('#engineNow');
    if (!el) return;
    el.className = 'engine-now ' + (vitHealth ? 'ok' : 'alt');
    el.innerHTML = `<b>${t('engineNow')}:</b> ${vitHealth === null ? '…' : t(vitHealth ? 'engineVitOk' : 'engineGeminiNow')}`;
    $$('[data-num]').forEach((n) => { const [v, d, u] = n.dataset.num.split('|'); n.textContent = nf(+v, +d) + (u || ''); });
  }

  /* ---------------- Recent & history ---------------- */
  function scanCard(s) {
    const h = scanTitle(s);
    if (s.lang !== lang) ensureTranslated(s);
    return `<button class="scan-item" type="button" data-id="${s.id}">
      <img src="${s.img}" alt="" loading="lazy">
      <span><b>${escapeHtml(h.crop)}</b><span>${escapeHtml(h.disease)}</span><br><small>${escapeHtml(fmtDate(s.ts))}</small></span>
    </button>`;
  }
  function bindScanList(el) {
    el.onclick = (e) => {
      const id = e.target.closest('.scan-item')?.dataset.id;
      if (!id) return;
      current = getScans().find((s) => String(s.id) === id) || null;
      go('result');
    };
  }
  function renderRecent() {
    const el = $('#recentList');
    const list = getScans().slice(0, 3);
    el.innerHTML = list.length ? list.map(scanCard).join('') : `<p class="empty">${t('noScans')}</p>`;
    bindScanList(el);
  }
  function renderHistory() {
    const el = $('#historyList');
    const list = getScans();
    el.innerHTML = list.length ? list.map(scanCard).join('') :
      `<div class="empty">${t('noScans')}<br><a class="btn btn-primary" href="#/scan">${t('scanNow')}</a></div>`;
    $('#exportCsvBtn').disabled = $('#clearHistBtn').disabled = !list.length;
    bindScanList(el);
  }
  function exportCsv() {
    const rows = [[t('dateLbl'), t('cropLbl'), t('conditionLbl'), t('confidenceLbl'), t('severityLbl')]];
    getScans().forEach((s) => {
      const h = scanTitle(s);
      rows.push([new Date(s.ts).toISOString(), h.crop, h.disease, Math.round(s.result.confidence * 100) + '%', Math.round(s.result.severity_pct) + '%']);
    });
    const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'agricloud-scans.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------------- Mandi prices ---------------- */
  const mandi = { state: store.get('state', 'Karnataka'), crop: '', records: [], status: '', date: '', loadedOnce: false, loading: false };
  // How each crop appears in Agmarknet commodity names
  const COMMODITY = {
    tomato: [/tomato/i, 'Tomato'], potato: [/potato/i, 'Potato'], onion: [/onion/i, 'Onion'],
    paddy: [/paddy|rice/i, 'Paddy(Dhan)(Common)'], wheat: [/wheat/i, 'Wheat'], maize: [/maize/i, 'Maize'],
    ragi: [/ragi/i, 'Ragi (Finger Millet)'], jowar: [/jowar/i, 'Jowar(Sorghum)'], tur: [/arhar|tur\b|red gram/i, 'Arhar (Tur/Red Gram)(Whole)'],
    groundnut: [/groundnut/i, 'Groundnut'], sunflower: [/sunflower/i, 'Sunflower'], cotton: [/cotton/i, 'Cotton'],
    sugarcane: [/sugarcane/i, 'Sugarcane'], chilli: [/chil+i/i, 'Green Chilli'], brinjal: [/brinjal/i, 'Brinjal'],
    okra: [/bhindi|ladies finger/i, 'Bhindi(Ladies Finger)'], cabbage: [/cabbage/i, 'Cabbage'], carrot: [/carrot/i, 'Carrot'],
    cucumber: [/cucumb/i, 'Cucumbar(Kheera)'], banana: [/banana/i, 'Banana'], mango: [/mango/i, 'Mango'],
    grape: [/grape/i, 'Grapes'], pomegranate: [/pomegranate/i, 'Pomegranate'], coconut: [/coconut/i, 'Coconut'],
    arecanut: [/areca/i, 'Arecanut(Betelnut/Supari)'], coffee: [/coffee/i, 'Coffee'], pepper: [/pepper/i, 'Black pepper'],
  };
  const keyForCommodity = (c) => Object.keys(COMMODITY).find((k) => COMMODITY[k][0].test(c)) || '';
  const parseIndDate = (s) => { const [d, m, y] = String(s).split('/').map(Number); return y ? new Date(y, m - 1, d).getTime() : 0; };

  async function loadMandi() {
    mandi.loading = true;
    mandi.loadedOnce = true;
    renderMandi();
    const st = mandi.state, crop = mandi.crop;
    const params = new URLSearchParams({ 'api-key': CFG.DATA_GOV_API_KEY || '', format: 'json', limit: '100' });
    if (st !== 'All India') params.set('filters[state]', st);
    if (crop && COMMODITY[crop]) params.set('filters[commodity]', COMMODITY[crop][1]);
    let live = [];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      const res = await fetch('https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?' + params, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) live = (await res.json()).records || [];
    } catch { live = []; }
    if (st !== mandi.state || crop !== mandi.crop) return; // filters changed while loading

    const filt = (r) => (st === 'All India' || r.state === st) && (!crop || COMMODITY[crop][0].test(r.commodity));
    const snap = (window.MANDI_SNAPSHOT || []).filter(filt);
    if (live.length) {
      const seen = new Set(live.map((r) => r.market + r.commodity + r.variety));
      mandi.records = live.map((r) => ({ ...r, live: true })).concat(snap.filter((r) => !seen.has(r.market + r.commodity + r.variety)));
      mandi.status = 'live';
    } else {
      mandi.records = snap;
      mandi.status = 'offline';
    }
    mandi.records = mandi.records.filter(filt).map((r) => ({ ...r, min_price: +r.min_price, max_price: +r.max_price, modal_price: +r.modal_price }));
    mandi.records.sort((a, b) => parseIndDate(b.arrival_date) - parseIndDate(a.arrival_date) || a.commodity.localeCompare(b.commodity));
    const latest = mandi.records.reduce((m, r) => Math.max(m, parseIndDate(r.arrival_date)), 0);
    mandi.date = latest ? latest : Date.now();
    mandi.loading = false;
    renderMandi();
  }
  function renderMandi() {
    const list = $('#mList'), status = $('#mStatus');
    if (!list) return;
    if (mandi.loading) {
      status.className = 'status-line';
      status.textContent = t('loadingPrices');
      list.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      return;
    }
    if (!mandi.loadedOnce) return;
    const d = fmtDate(mandi.date, { day: 'numeric', month: 'long', year: 'numeric' });
    status.className = 'status-line' + (mandi.status === 'offline' ? ' warn' : '');
    status.textContent = mandi.status === 'live' ? t('livePrices', { date: d }) : t('offlinePrices', { date: d });
    if (!mandi.records.length) { list.innerHTML = `<p class="empty">${t('noPrices')}</p>`; return; }
    list.innerHTML = mandi.records.slice(0, 60).map((r, i) => {
      const key = keyForCommodity(r.commodity);
      const name = key ? cropName(key) : r.commodity;
      return `<article class="price">
        <div class="price-name">${escapeHtml(name)}${r.variety && !/^(other|local)$/i.test(r.variety) && !(key && COMMODITY[key][0].test(r.variety)) && r.variety !== r.commodity ? ` <small>(${escapeHtml(r.variety)})</small>` : ''}</div>
        <div class="price-market">${escapeHtml(r.market)}, ${escapeHtml(r.district)}${mandi.state === 'All India' ? ', ' + escapeHtml(stateName(r.state)) : ''}</div>
        <div class="price-modal"><b>${money(r.modal_price)}</b><small>${t('modalLbl')}</small></div>
        <div class="price-range">
          <span>${t('rangeLbl')}: ${money(r.min_price)} – ${money(r.max_price)} · ${money(r.modal_price / 100)} ${t('perKg')} · ${escapeHtml(fmtDate(parseIndDate(r.arrival_date), { day: 'numeric', month: 'short' }))}</span>
          <button type="button" data-use="${i}">${t('useThisPrice')}</button>
        </div>
      </article>`;
    }).join('');
  }
  function updateCalc() {
    const q = parseFloat($('#cQty').value) || 0, rate = parseFloat($('#cRate').value) || 0, cost = parseFloat($('#cCost').value) || 0;
    const earn = q * rate, p = earn - cost;
    $('#cEarn').textContent = money(earn);
    $('#cProfit').textContent = money(Math.abs(p));
    $('#cProfit').classList.toggle('neg', p < 0);
    $('#cProfitLbl').textContent = t(p < 0 ? 'loss' : 'profit');
  }

  /* ---------------- Advisor ---------------- */
  /* ---------------- Advisor: language handling ----------------
     Every message remembers its language. Answers come in the selected language,
     or in the language the farmer actually wrote or spoke (detected by script).
     When the language is switched, older messages are translated once and kept. */
  let chat = store.get('chat', []).map((m) => ({ lang: 'en', tr: {}, ...m }));
  let speaking = null; // index of the chat message being read aloud
  const SCRIPTS = { kn: /[ಀ-೿]/g, hi: /[ऀ-ॿ]/g, ta: /[஀-௿]/g, te: /[ఀ-౿]/g, ml: /[ഀ-ൿ]/g };
  function detectLang(text) {
    const letters = (String(text).match(/\p{L}/gu) || []).length;
    if (!letters) return null;
    let best = null, bestN = 0;
    for (const code in SCRIPTS) { const n = (String(text).match(SCRIPTS[code]) || []).length; if (n > bestN) { best = code; bestN = n; } }
    if (best && bestN / letters > 0.3) return best;
    return /[a-z]/i.test(text) && bestN === 0 ? 'en-ish' : null;
  }
  const infoOf = (code) => window.LANGS.find((l) => l.code === code) || langInfo();
  // Language the answer should be in
  function replyLangFor(text) { const d = detectLang(text); return d && d !== 'en-ish' ? d : lang; }
  // Does this text look like it is written in that language?
  function looksLike(text, code) {
    const d = detectLang(text);
    return code === 'en' ? (d === 'en-ish' || d === null) : d === code;
  }
  const shown = (m) => (m.lang === lang || !m.tr ? m.text : m.tr[lang] || m.text);
  const shownLang = (m) => (m.lang === lang || (m.tr && m.tr[lang]) ? lang : m.lang);

  function cleanReply(s) {
    return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[*-]\s+/gm, '• ').trim();
  }
  function saveChat() { chat = chat.slice(-30); store.set('chat', chat.filter((m) => !m.err)); }

  function renderChat(extra) {
    const log = $('#chatLog');
    if (!log) return;
    const msgs = [{ role: 'model', text: t('greeting'), greet: true, lang }, ...chat];
    log.innerHTML = msgs.map((m, i) => `
      <div class="msg ${m.role === 'user' ? 'me' : 'bot'} ${m.err ? 'err' : ''}" lang="${m.greet ? lang : shownLang(m)}">${escapeHtml(m.greet ? m.text : shown(m))}${m.role === 'model' && !m.greet && !m.err
        ? `<br><button class="speak" type="button" data-say="${i - 1}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>${t(speaking === i - 1 ? 'stopReading' : 'readAloud')}</button>` : ''}</div>`).join('') +
      (extra ? `<div class="msg bot typing">${escapeHtml(extra)}</div>` : '');
    $('#chatSuggest').hidden = chat.length > 0;
    log.scrollTop = log.scrollHeight;
  }

  // Translate older chat messages into the newly chosen language (one request, cached).
  let chatTranslating = false;
  async function translateChat() {
    const todo = chat.filter((m) => !m.err && m.lang !== lang && !(m.tr && m.tr[lang]));
    if (!todo.length || chatTranslating) return;
    chatTranslating = true;
    const target = lang;
    try {
      const out = parseJson(await gemini([{ role: 'user', parts: [{ text:
        `Translate each string in "items" into ${infoOf(target).ai}. Keep the order, numbers, doses and product names. Reply with JSON only: {"items":[...]}\n${JSON.stringify({ items: todo.map((m) => m.text) })}` }] }], { json: true }));
      if (Array.isArray(out.items) && out.items.length === todo.length) {
        todo.forEach((m, i) => { m.tr = m.tr || {}; m.tr[target] = cleanReply(String(out.items[i])); });
        saveChat();
      }
    } catch { /* keep the originals */ }
    chatTranslating = false;
    if (target === lang) renderChat(); else translateChat();
  }

  let chatBusy = false;
  // One call for both typed chat and voice mode. Voice answers are shorter and plain.
  async function askAdvisor(text, voice) {
    const userLang = detectLang(text);
    const rl = replyLangFor(text);
    const L = infoOf(rl).ai;
    chat.push({ role: 'user', text, lang: userLang && userLang !== 'en-ish' ? userLang : lang, tr: {} });
    const system = voice
      ? `You are AgriCloud's farm advisor, talking out loud with a small farmer in India. Reply only in ${L}, written in its own script, in simple spoken words, in 2 to 4 short sentences (under 60 words). Answer exactly what the farmer asked. No lists, symbols, markdown or emojis. Use acres, litres and rupees. For a pesticide or fungicide give the dose per litre of water and one safety tip. If it needs an expert, suggest the local KVK or agriculture officer.`
      : `You are AgriCloud's farm advisor for small farmers in India. Always reply only in ${L}, written in its own script, using simple everyday words. Answer exactly what the farmer asked. Keep answers under 120 words with short practical steps. Use acres, litres and rupees. When you suggest a pesticide or fungicide, give the dose per litre of water and one safety tip. If something needs an expert, suggest the local KVK or agriculture officer.`;
    let reply, ok = true;
    try {
      const history = chat.filter((m) => !m.err).slice(-10).map((m) => ({ role: m.role, parts: [{ text: shown(m) }] }));
      history[history.length - 1].parts[0].text += `\n\n(Reply in ${L} only.)`;
      reply = cleanReply(await gemini(history, { system }));
      // Guarantee the language: if the answer came back in another language, translate it.
      if (!looksLike(reply, rl)) {
        reply = cleanReply(await gemini([{ role: 'user', parts: [{ text: `Translate into ${L}, in its own script. Keep numbers, doses and product names. Reply with the translation only.\n\n${reply}` }] }]));
      }
      chat.push({ role: 'model', text: reply, lang: rl, tr: {} });
    } catch {
      ok = false; reply = t('advisorError');
      chat.push({ role: 'model', text: reply, lang, err: true });
    }
    saveChat();
    renderChat();
    return { ok, reply, rl };
  }

  async function sendChat(text) {
    text = (text || '').trim();
    if (!text || chatBusy) return;
    chatBusy = true;
    $('#sendBtn').disabled = true;
    chat.push({ role: 'user', text, lang });
    renderChat(t('thinking'));
    chat.pop();
    await askAdvisor(text, false);
    chatBusy = false;
    $('#sendBtn').disabled = false;
  }

  /* ---------------- Speaking ----------------
     1. The phone's own voice for that language, if it has one.
     2. Otherwise Gemini text-to-speech, so the answer is still spoken in the right language.
     3. Otherwise the answer stays on screen with a note. */
  let audioCtx = null, audioSrc = null, audioAnalyser = null;
  function unlockAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch { audioCtx = null; }
  }
  function deviceVoice(code) {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices();
    const loc = infoOf(code).locale.toLowerCase();
    return vs.find((v) => v.lang && v.lang.toLowerCase().replace('_', '-') === loc) ||
      vs.find((v) => v.lang && v.lang.toLowerCase().slice(0, 2) === code) || null;
  }
  const TTS_MODELS = CFG.TTS_MODELS || ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
  async function cloudSpeech(text) {
    if (!CFG.GEMINI_API_KEY) throw new Error('no-key');
    for (const m of TTS_MODELS) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(CFG.GEMINI_API_KEY)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text }] }],
            generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: CFG.TTS_VOICE || 'Kore' } } } },
          }),
        });
        if (!res.ok) continue;
        const j = await res.json();
        const part = (j.candidates?.[0]?.content?.parts || []).find((x) => x.inlineData || x.inline_data);
        const inline = part && (part.inlineData || part.inline_data);
        if (inline && inline.data) return { b64: inline.data, rate: Number(((inline.mimeType || inline.mime_type || '').match(/rate=(\d+)/) || [])[1]) || 24000 };
      } catch { /* next model */ }
    }
    throw new Error('tts');
  }
  function stopSpeaking() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (audioSrc) { try { audioSrc.onended = null; audioSrc.stop(); } catch { /* ignore */ } audioSrc = null; }
  }
  // Speak text in a language. hooks: onstart, onlevel(0..1), onend, onfail
  async function speakText(text, code, hooks = {}) {
    stopSpeaking();
    const plain = text.replace(/[•*#_>`]/g, ' ').replace(/\s+/g, ' ').trim();
    const v = deviceVoice(code);
    if (v) {
      const u = new SpeechSynthesisUtterance(plain);
      u.lang = infoOf(code).locale; u.voice = v; u.rate = 0.95;
      u.onstart = () => hooks.onstart && hooks.onstart('device');
      u.onboundary = () => hooks.onlevel && hooks.onlevel(0.5 + Math.random() * 0.5);
      u.onend = () => hooks.onend && hooks.onend();
      u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') hooks.onfail && hooks.onfail(); };
      speechSynthesis.speak(u);
      return;
    }
    try {
      unlockAudio();
      if (!audioCtx) throw new Error('audio');
      const { b64, rate } = await cloudSpeech(plain);
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      const buf = audioCtx.createBuffer(1, pcm.length, rate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = buf;
      audioAnalyser = audioCtx.createAnalyser();
      audioAnalyser.fftSize = 256;
      audioSrc.connect(audioAnalyser); audioAnalyser.connect(audioCtx.destination);
      const src = audioSrc;
      src.onended = () => { if (audioSrc === src) audioSrc = null; hooks.onend && hooks.onend(); };
      hooks.onstart && hooks.onstart('cloud');
      src.start();
      // feed the real loudness to the orb
      const data = new Uint8Array(audioAnalyser.frequencyBinCount);
      const tick = () => {
        if (audioSrc !== src) return;
        audioAnalyser.getByteTimeDomainData(data);
        let peak = 0; for (const x of data) peak = Math.max(peak, Math.abs(x - 128));
        hooks.onlevel && hooks.onlevel(Math.min(1, peak / 60));
        requestAnimationFrame(tick);
      };
      tick();
    } catch {
      hooks.onfail && hooks.onfail();
    }
  }

  // Read-aloud button on chat answers
  function speak(i) {
    unlockAudio();
    if (speaking === i) { stopSpeaking(); speaking = null; renderChat(); return; }
    const m = chat[i];
    if (!m) return;
    speaking = i;
    renderChat();
    speakText(shown(m), shownLang(m), {
      onend: () => { speaking = null; renderChat(); },
      onfail: () => { speaking = null; renderChat(); toast(t('vNoVoice', { lang: infoOf(shownLang(m)).name })); },
    });
  }

  /* ---------------- Voice mode ----------------
     Tap the orb, speak, AgriCloud answers out loud in the same language, then listens again. */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recog = null;
  let orb = null;
  let voiceOn = false;
  let vState = 'idle';
  let emptyTurns = 0;

  function setVoiceState(st, statusKey) {
    vState = st;
    if (orb) orb.setState(st === 'error' ? 'idle' : st);
    $('#voiceStatus').textContent = t(statusKey || { idle: 'tapToTalk', listening: 'listening', thinking: 'thinking', speaking: 'vSpeaking' }[st] || 'tapToTalk');
    $('#voice').dataset.state = st;
    $('#orbBtn').setAttribute('aria-label', t(st === 'idle' || st === 'error' ? 'startTalk' : 'stopReading'));
  }
  function openVoice() {
    unlockAudio(); // must happen inside the tap so audio can play later
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
    $('#voice').hidden = false;
    $('#voice').setAttribute('lang', lang);
    document.body.classList.add('voice-open');
    if (!orb) orb = window.AgriOrb.create($('#orb'));
    orb.start();
    voiceOn = true;
    emptyTurns = 0;
    $('#voiceHeard').textContent = '';
    $('#voiceReply').textContent = '';
    $('#voiceNote').hidden = true;
    if (!SR) { setVoiceState('error', 'voiceUnsupported'); return; }
    listen();
  }
  function closeVoice() {
    voiceOn = false;
    if (recog) { try { recog.abort(); } catch { /* ignore */ } recog = null; }
    stopSpeaking();
    $('#voice').hidden = true;
    document.body.classList.remove('voice-open');
    if (orb) orb.stop();
    $('#micBtn').focus();
  }
  function listen() {
    if (!voiceOn || !SR) return;
    stopSpeaking();
    recog = new SR();
    recog.lang = langInfo().locale; // listen in the farmer's chosen language
    recog.interimResults = true;
    recog.continuous = false;
    let finalText = '', heard = '';
    setVoiceState('listening');
    recog.onspeechstart = () => orb && orb.pulse(0.5);
    recog.onresult = (e) => {
      let s2 = '';
      for (const r of e.results) s2 += r[0].transcript;
      if (s2.length > heard.length && orb) orb.pulse(0.45 + Math.random() * 0.45);
      heard = s2;
      $('#voiceHeard').textContent = s2;
      if (e.results[e.results.length - 1].isFinal) finalText = s2;
    };
    recog.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recog = null; setVoiceState('error', 'vMicDenied'); }
    };
    recog.onend = () => {
      recog = null;
      if (!voiceOn || vState === 'error') return;
      const said = (finalText || heard).trim();
      if (said) { emptyTurns = 0; think(said); }
      else if (++emptyTurns >= 2) setVoiceState('idle', 'vDidntHear');
      else listen();
    };
    try { recog.start(); } catch { setVoiceState('idle'); }
  }
  async function think(text) {
    setVoiceState('thinking');
    $('#voiceHeard').textContent = text;
    $('#voiceReply').textContent = '';
    $('#voiceNote').hidden = true;
    const { ok, reply, rl } = await askAdvisor(text, true);
    if (!voiceOn) return;
    $('#voiceReply').textContent = reply;
    $('#voiceReply').setAttribute('lang', rl);
    if (!ok) { setVoiceState('idle', 'tapToTalk'); return; }
    setVoiceState('thinking'); // stays busy while cloud speech is prepared
    speakText(reply, rl, {
      onstart: () => setVoiceState('speaking'),
      onlevel: (v) => orb && orb.pulse(v),
      onend: () => { if (voiceOn) listen(); },
      onfail: () => {
        if (!voiceOn) return;
        $('#voiceNote').textContent = t('vNoVoice', { lang: infoOf(rl).name });
        $('#voiceNote').hidden = false;
        setVoiceState('idle', 'tapToTalk');
      },
    });
  }
  function orbTap() {
    unlockAudio();
    if (vState === 'idle' || vState === 'error') { emptyTurns = 0; if (SR) listen(); return; }
    if (vState === 'listening' && recog) { recog.stop(); return; }
    if (vState === 'speaking') { stopSpeaking(); listen(); }
  }

  /* ---------------- Floating chat bubble ----------------
     The bubble can be dragged anywhere and snaps to the nearest side.
     It never rests in the bottom-right corner, which is kept for the Netlify badge. */
  const fab = () => $('#chatFab');
  const BADGE = { w: 220, h: 72 };
  let fabPos = store.get('fabPos', null); // { side: 'left'|'right', y: 0..1 }
  function placeFab() {
    const f = fab(), size = f.offsetWidth || 56, vw = window.innerWidth, vh = window.innerHeight;
    const pos = fabPos || { side: 'left', y: 1 };
    let top = Math.round(pos.y * (vh - size - 24)) + 12;
    top = Math.max(76, Math.min(top, vh - size - 16));
    // keep clear of the badge corner on the right
    if (pos.side === 'right' && top + size > vh - BADGE.h - 12) top = vh - BADGE.h - size - 16;
    // and clear of the bottom edge on phones
    f.style.top = top + 'px';
    f.style.left = pos.side === 'left' ? '16px' : (vw - size - 16) + 'px';
  }
  function bindFab() {
    const f = fab();
    let drag = null;
    f.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, l: f.offsetLeft, t: f.offsetTop, moved: false };
      f.setPointerCapture(e.pointerId);
    });
    f.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      f.classList.add('dragging');
      f.style.left = Math.max(4, Math.min(window.innerWidth - f.offsetWidth - 4, drag.l + dx)) + 'px';
      f.style.top = Math.max(60, Math.min(window.innerHeight - f.offsetHeight - 4, drag.t + dy)) + 'px';
    });
    const end = (e) => {
      if (!drag) return;
      const moved = drag.moved; drag = null;
      f.classList.remove('dragging');
      if (!moved) { toggleChat(); return; }
      const size = f.offsetWidth, vh = window.innerHeight;
      fabPos = { side: f.offsetLeft + size / 2 < window.innerWidth / 2 ? 'left' : 'right', y: Math.max(0, Math.min(1, (f.offsetTop - 12) / (vh - size - 24))) };
      store.set('fabPos', fabPos);
      placeFab();
      if (!$('#chatPanel').hidden) placePanel();
    };
    f.addEventListener('pointerup', end);
    f.addEventListener('pointercancel', () => { drag = null; f.classList.remove('dragging'); placeFab(); });
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleChat(); } });
    window.addEventListener('resize', () => { placeFab(); if (!$('#chatPanel').hidden) placePanel(); });
    placeFab();
  }
  function placePanel() {
    const p = $('#chatPanel'), f = fab();
    if (window.innerWidth <= 640) { p.style.cssText = ''; return; } // phones: bottom sheet from CSS
    const w = 380, h = Math.min(560, window.innerHeight - 110);
    const right = fabPos && fabPos.side === 'right';
    let left = right ? window.innerWidth - w - 16 : 16;
    const above = f.offsetTop - h - 12, below = f.offsetTop + f.offsetHeight + 12;
    let top;
    if (above >= 70) top = above;
    else if (below + h <= window.innerHeight - 12) top = below;
    else { // no room above or below: open beside the bubble
      top = Math.max(70, Math.min(f.offsetTop - h / 2, window.innerHeight - h - 12));
      left = right ? f.offsetLeft - w - 12 : f.offsetLeft + f.offsetWidth + 12;
    }
    p.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
  }
  function openChat() {
    const p = $('#chatPanel');
    p.hidden = false;
    placePanel();
    document.body.classList.add('chat-open');
    fab().setAttribute('aria-expanded', 'true');
    renderChat();
    setTimeout(() => $('#chatText').focus({ preventScroll: true }), 60);
  }
  function closeChat() {
    $('#chatPanel').hidden = true;
    document.body.classList.remove('chat-open');
    fab().setAttribute('aria-expanded', 'false');
  }
  function toggleChat() { if ($('#chatPanel').hidden) openChat(); else closeChat(); }

  /* ---------------- 3D tilt on the home tiles ---------------- */
  function bindTilt() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('.tilt').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const b = el.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
        el.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg) translateZ(6px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------------- Wire up ---------------- */
  function init() {
    const ls = $('#langSelect');
    ls.innerHTML = window.LANGS.map((l) => `<option value="${l.code}">${l.name}</option>`).join('');
    ls.value = lang;
    ls.addEventListener('change', () => {
      lang = ls.value;
      store.set('lang', lang);
      if (voiceOn) closeVoice();
      stopSpeaking();
      speaking = null;
      applyLanguage();
      translateChat();
    });

    // Scan
    $('#openCamBtn').addEventListener('click', startCamera);
    $('#closeCamBtn').addEventListener('click', stopCamera);
    $('#switchCamBtn').addEventListener('click', () => { facing = facing === 'environment' ? 'user' : 'environment'; startCamera(); });
    $('#shutterBtn').addEventListener('click', snapshot);
    $('#camRetry').addEventListener('click', () => {
      if (camError === 'camErrNone' || camError === 'camErrInsecure') $('#fileInput').click();
      else if (camError === 'analysisFailed' && lastAnalyze) lastAnalyze();
      else startCamera();
    });
    $('#camAnyway').addEventListener('click', () => { const f = anywayFn; if (f) f(); });
    $('#fileInput').addEventListener('change', (e) => { handleFile(e.target.files[0]); e.target.value = ''; });
    $('#nativeCamInput').addEventListener('change', (e) => { handleFile(e.target.files[0]); e.target.value = ''; });
    const vf = $('#viewfinder');
    vf.addEventListener('dragover', (e) => { e.preventDefault(); vf.classList.add('dragover'); });
    vf.addEventListener('dragleave', () => vf.classList.remove('dragover'));
    vf.addEventListener('drop', (e) => { e.preventDefault(); vf.classList.remove('dragover'); handleFile(e.dataTransfer.files[0]); });
    $('#vfEmpty').addEventListener('click', () => $('#fileInput').click());

    // Mandi
    $('#mState').addEventListener('change', (e) => { mandi.state = e.target.value; store.set('state', mandi.state); loadMandi(); });
    $('#mCrop').addEventListener('change', (e) => { mandi.crop = e.target.value; loadMandi(); });
    $('#mList').addEventListener('click', (e) => {
      const i = e.target.closest('[data-use]')?.dataset.use;
      if (i == null) return;
      $('#cRate').value = Math.round(mandi.records[i].modal_price);
      updateCalc();
      $('#cRate').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    ['#cQty', '#cRate', '#cCost'].forEach((s) => $(s).addEventListener('input', updateCalc));

    // Advisor
    $('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#chatText').value; $('#chatText').value = ''; sendChat(v); });
    $('#chatSuggest').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) sendChat(c.textContent); });
    $('#micBtn').addEventListener('click', openVoice);
    $('#chatClose').addEventListener('click', closeChat);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !voiceOn && !$('#chatPanel').hidden) closeChat(); });
    $('#talkBtn').addEventListener('click', openVoice);
    $('#orbBtn').addEventListener('click', orbTap);
    $('#voiceClose').addEventListener('click', closeVoice);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && voiceOn) closeVoice(); });
    window.addEventListener('resize', () => { if (voiceOn && orb) orb.resize(); });
    $('#chatLog').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) speak(Number(b.dataset.say)); });

    // History
    $('#exportCsvBtn').addEventListener('click', exportCsv);
    $('#clearHistBtn').addEventListener('click', () => {
      if (!confirm(t('confirmClear'))) return;
      store.set('scans', []);
      renderHistory(); renderRecent();
    });

    // Light / dark mode
    const setTheme = (th) => {
      document.documentElement.dataset.theme = th;
      store.set('theme', th);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.content = th === 'dark' ? '#071A10' : '#1F7A3A';
    };
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    $('#themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
    $('#menuBtn').addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.topbar')) setMenu(false); });
    bindFab();
    window.addEventListener('hashchange', route);
    window.addEventListener('online', runPending);
    runPending();

    // Weather: saved place, else my location if already allowed, else Bengaluru
    $('#wxPlace').addEventListener('change', (e) => {
      const prev = wxPlace, v = e.target.value;
      if (v === 'gps') { useGps(prev); return; }
      wxPlace = v; store.set('wxPlace', v); loadWeather();
    });
    if (!wxPlace) {
      wxPlace = store.get('coords', null) ? 'gps' : 'bengaluru';
      if (navigator.permissions && navigator.geolocation && wxPlace !== 'gps') {
        navigator.permissions.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') useGps('bengaluru'); }).catch(() => {});
      }
    }
    loadWeather();
    setInterval(() => { if (!document.hidden) loadWeather(); }, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && weather && Date.now() - (weather.at || 0) > 10 * 60 * 1000) loadWeather(); });

    // Home: detection card buttons
    $('#homeFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; go('scan'); handleFile(f); });
    $('#homeCamBtn').addEventListener('click', () => { go('scan'); startCamera(); });

    applyLanguage();
    route();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
