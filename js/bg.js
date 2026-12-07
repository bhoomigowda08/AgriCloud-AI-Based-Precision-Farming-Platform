/* Live background for the whole site: a farm landscape rendered in real time.
   Sky with drifting clouds, layered hills with tree lines, crop rows that ripple
   as wind gusts pass, tall grass swaying in the foreground. Day: sun and pollen.
   Night (dark mode): moon, stars and fireflies. WebGL, no libraries. */
(function () {
  /* 1. Real footage first. If img/field.mp4 is present and the connection allows it,
        a real video of crops in the wind plays behind the site, and the drawn
        field below is not used. Phones get img/field-mobile.mp4 when it exists. */
  const video = document.getElementById('bgVideo');
  const conn = navigator.connection || {};
  const slowNet = conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '');
  const isPhone = window.matchMedia('(max-width: 640px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  async function tryVideo() {
    if (!video || slowNet) return false;
    const candidates = isPhone ? ['img/field-mobile.mp4', 'img/field.mp4'] : ['img/field.mp4'];
    for (const src of candidates) {
      try {
        const r = await fetch(src, { method: 'HEAD', cache: 'no-store' });
        const type = r.headers.get('content-type') || '';
        if (!r.ok || !/video|octet/.test(type)) continue;
        video.poster = 'img/field-poster.jpg';
        video.src = src;
        video.load();
        if (reduceMotion) { video.pause(); } else { await video.play().catch(() => {}); }
        document.documentElement.classList.add('has-bg-video');
        document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); else if (!reduceMotion) video.play().catch(() => {}); });
        return true;
      } catch { /* try the next one */ }
    }
    return false;
  }

  /* 2. Fallback: the field drawn live with WebGL. */
  tryVideo().then((ok) => { if (!ok) startShader(); });

  function startShader() {
  const canvas = document.getElementById('bgField');
  if (!canvas) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { document.documentElement.classList.add('no-bg-gl'); return; }

  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = `
  precision highp float;
  uniform vec2 uRes; uniform float uTime, uNight, uScroll;
  float hash(vec2 p){ p = fract(p*vec2(127.1, 311.7)); p += dot(p, p+34.5); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }

  // tall grass blades in one layer: returns coverage (0..1)
  float blades(vec2 q, float dens, float height, float t, float seed){
    float x = q.x*dens; float cell = floor(x); float fx = fract(x) - 0.5;
    float h = height*(0.55 + 0.6*hash(vec2(cell, seed)));
    float y = q.y / h;
    if (y > 1.0 || y < 0.0) return 0.0;
    float sway = (sin(t*1.6 + cell*0.37 + seed) + 0.6*sin(t*2.7 + cell*0.13)) * 0.22 * y*y;
    float lean = (hash(vec2(seed, cell)) - 0.5)*0.5*y;
    float w = 0.34*(1.0 - y);
    return smoothstep(w, w*0.55, abs(fx - sway - lean));
  }

  void main(){
    vec2 q = gl_FragCoord.xy / uRes;
    float asp = uRes.x/uRes.y;
    float t = uTime;
    float N = uNight;
    float hz = 0.56 + uScroll*0.06;              // horizon height

    // ---------- sky ----------
    vec3 dayTop = vec3(0.40,0.70,0.93), dayHz = vec3(0.98,0.90,0.70);
    vec3 nightTop = vec3(0.02,0.04,0.12), nightHz = vec3(0.10,0.18,0.32);
    float sy = clamp((q.y - hz)/(1.0 - hz), 0.0, 1.0);
    vec3 sky = mix(mix(dayHz, dayTop, pow(sy, 0.65)), mix(nightHz, nightTop, pow(sy, 0.6)), N);
    vec2 sunP = vec2(0.80, 0.84);
    float sd = length((q - sunP)*vec2(asp, 1.0));
    sky += mix(vec3(1.0,0.82,0.45)*(0.55*exp(-sd*3.0) + 0.9*smoothstep(0.055, 0.045, sd)),
               vec3(0.75,0.82,1.0)*(0.25*exp(-sd*5.0) + 0.9*smoothstep(0.04, 0.032, sd)), N);
    // stars
    vec2 sp2 = q*vec2(asp, 1.0)*70.0;
    vec2 sg = floor(sp2), sf = fract(sp2);
    vec2 so = vec2(hash(sg + 1.7), hash(sg + 9.3))*0.6 + 0.2;   // random spot inside the cell
    float st = step(0.93, hash(sg*1.37 + 4.1)) * smoothstep(0.09, 0.0, length(sf - so))
             * (0.55 + 0.45*sin(t*2.0 + hash(sg + 3.0)*40.0)) * smoothstep(hz, hz + 0.15, q.y);
    sky += vec3(st)*N;
    // clouds
    vec2 cp = vec2(q.x*asp*1.6 + t*0.012, q.y*3.2);
    float cl = smoothstep(0.52, 0.78, fbm(cp)) * smoothstep(hz+0.02, hz+0.25, q.y);
    sky = mix(sky, mix(vec3(1.0,0.98,0.95), vec3(0.20,0.25,0.38), N), cl*mix(0.85, 0.5, N));
    vec3 col = sky;

    // ---------- hills ----------
    float h1 = hz + 0.085*fbm(vec2(q.x*asp*1.2 + 3.0, 1.0)) + 0.02;
    float h2 = hz + 0.05*fbm(vec2(q.x*asp*2.0 + 9.0, 2.0)) - 0.005;
    vec3 hillFar = mix(vec3(0.55,0.72,0.62), vec3(0.08,0.14,0.18), N);
    vec3 hillNear = mix(vec3(0.30,0.55,0.30), vec3(0.04,0.10,0.08), N);
    if (q.y < h1) col = mix(col, hillFar, smoothstep(h1, h1-0.004, q.y));
    // tree line on the near hill
    float trees = h2 + 0.018*smoothstep(0.55, 0.9, noise(vec2(q.x*asp*38.0, 1.0)));
    if (q.y < trees) col = mix(col, hillNear*0.85, smoothstep(trees, trees-0.003, q.y));
    if (q.y < h2) col = hillNear;

    // ---------- crop field in perspective ----------
    float fh = hz - 0.012;
    if (q.y < fh) {
      float dy = max(fh - q.y, 0.0015);
      float z = 0.06/dy;                       // depth
      float wx = (q.x - 0.5)*asp*z;            // world x
      float rows = 0.5 + 0.5*sin(wx*48.0);
      // wind gusts rolling across the crop
      float gust = fbm(vec2(wx*0.18 - t*0.35, z*0.35 - t*0.55));
      float wave = 0.5 + 0.5*sin(z*1.4 - t*2.2 + wx*0.25 + gust*4.0);
      float var = fbm(vec2(wx*0.6, z*0.6));
      vec3 cropA = mix(vec3(0.10,0.36,0.08), vec3(0.03,0.11,0.06), N);
      vec3 cropB = mix(vec3(0.58,0.80,0.20), vec3(0.12,0.26,0.17), N);
      vec3 c = mix(cropA, cropB, clamp(0.30*var + 0.55*wave*gust + 0.25*rows, 0.0, 1.0));
      c *= 0.72 + 0.40*rows*smoothstep(0.0, 0.18, dy);
      // a golden wheat band in the middle distance
      float band = smoothstep(0.35, 0.6, fbm(vec2(wx*0.08 + 4.0, z*0.05)));
      c = mix(c, mix(vec3(0.85,0.72,0.32), vec3(0.20,0.20,0.14), N)*(0.8 + 0.3*wave), band*0.55);
      // sun/moon sheen on the crop tops
      c += mix(vec3(1.0,0.85,0.45), vec3(0.55,0.65,0.9), N)*0.12*wave*gust*smoothstep(0.3, 0.0, dy);
      // haze toward the horizon
      float fog = exp(-dy*26.0);
      col = mix(c, mix(vec3(0.88,0.88,0.74), vec3(0.10,0.17,0.26), N), fog*0.65);
    }

    // ---------- foreground grass ----------
    vec3 grassCol = mix(vec3(0.10,0.34,0.10), vec3(0.01,0.05,0.03), N);
    vec3 grassLit = mix(vec3(0.55,0.80,0.25), vec3(0.18,0.30,0.35), N);
    float g1 = blades(q*vec2(asp, 1.0), 26.0, 0.20, t, 1.0);
    float g2 = blades(q*vec2(asp, 1.0) + vec2(0.013, 0.0), 41.0, 0.14, t*1.1, 7.0);
    float g3 = blades(q*vec2(asp, 1.0) + vec2(0.027, 0.0), 63.0, 0.09, t*1.2, 13.0);
    col = mix(col, mix(grassCol, grassLit, 0.55), g3*0.9);
    col = mix(col, mix(grassCol, grassLit, 0.35), g2);
    col = mix(col, grassCol*(0.9 + 0.4*q.y/0.2), g1);

    // ---------- pollen by day, fireflies at night ----------
    for (int i=0; i<18; i++){
      float fi = float(i);
      vec2 c0 = vec2(hash(vec2(fi, 2.0)), hash(vec2(fi, 5.0)));
      vec2 pp = vec2(fract(c0.x + t*0.01*(0.5 + c0.y) + 0.03*sin(t*0.7 + fi)),
                     0.05 + c0.y*0.5 + 0.04*sin(t*0.9 + fi*1.7));
      float d = length((q - pp)*vec2(asp, 1.0));
      float blink = N > 0.5 ? (0.5 + 0.5*sin(t*3.0 + fi*2.3)) : 0.7;
      col += mix(vec3(1.0,0.95,0.75)*0.35, vec3(0.75,1.0,0.45)*1.1, N) * smoothstep(0.006, 0.0, d) * blink;
      col += mix(vec3(0.0), vec3(0.55,1.0,0.35)*0.25, N) * exp(-d*90.0) * blink;
    }

    // soft vignette
    col *= 1.0 - 0.25*pow(length(q - vec2(0.5, 0.6)), 2.2);
    gl_FragColor = vec4(col, 1.0);
  }`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn('Background shader failed', e); document.documentElement.classList.add('no-bg-gl'); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime'),
    uNight = gl.getUniformLocation(prog, 'uNight'), uScroll = gl.getUniformLocation(prog, 'uScroll');

  // Render below screen resolution: it is a soft background, and phones stay cool.
  const small = window.matchMedia('(max-width: 640px)').matches;
  const SCALE = small ? 0.5 : 0.6;
  function resize() {
    canvas.width = Math.max(2, Math.round(window.innerWidth * SCALE));
    canvas.height = Math.max(2, Math.round(window.innerHeight * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener('resize', resize);

  let night = document.documentElement.dataset.theme === 'dark' ? 1 : 0;
  let raf = 0, last = 0;
  const minGap = small ? 1000 / 30 : 1000 / 45; // frame cap
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < minGap) return;
    last = now;
    const target = document.documentElement.dataset.theme === 'dark' ? 1 : 0;
    night += (target - night) * 0.06;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, now / 1000);
    gl.uniform1f(uNight, night);
    gl.uniform1f(uScroll, Math.min(1, window.scrollY / maxScroll));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawStill() {
    night = document.documentElement.dataset.theme === 'dark' ? 1 : 0;
    gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uTime, 12.0); gl.uniform1f(uNight, night); gl.uniform1f(uScroll, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  if (reduce) {
    drawStill();
    window.addEventListener('resize', drawStill);
    new MutationObserver(drawStill).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } else {
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    });
  }
  }
})();
