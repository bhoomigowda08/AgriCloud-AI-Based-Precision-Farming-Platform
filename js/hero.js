/* Home page hero: a real photo of a farmer in his field with a tablet, brought
   to life. The camera drifts slowly in depth, sunlight flares, pollen floats,
   the tablet screen shows a live AgriCloud scan of a diseased leaf, a scan
   and the tablet shows the result.
   All in SVG + CSS over the photo; coordinates match the 340 x 357 photo. */
(function () {
  const stage = document.getElementById('scene');
  if (!stage) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Tablet screen corners in the photo: TL (87.5,149.5) TR (130,144.5) BL (119,224)
  // Screen content is drawn in a 100 x 189 box and mapped onto the screen.
  const SCREEN = 'matrix(0.425,-0.05,0.1667,0.3942,87.5,149.5)';

  let pollen = '';
  for (let i = 0; i < 22; i++) {
    const x = (i * 53) % 340, y = 120 + ((i * 97) % 220), r = 0.6 + (i % 4) * 0.45;
    pollen += `<circle class="pollen" cx="${x}" cy="${y}" r="${r}" style="--d:${8 + (i % 7) * 1.7}s;--dl:-${(i * 1.3) % 9}s;--dx:${(i % 2 ? 1 : -1) * (8 + i % 9)}px"/>`;
  }

  stage.innerHTML = `
<svg class="hero-svg" viewBox="0 0 340 357" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
  <defs>
    <radialGradient id="h-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF2C4" stop-opacity=".95"/><stop offset=".35" stop-color="#FFC56B" stop-opacity=".45"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
    <radialGradient id="h-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8DF0B4" stop-opacity=".55"/><stop offset="1" stop-color="#8DF0B4" stop-opacity="0"/></radialGradient>
    <linearGradient id="h-screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E2A1C"/><stop offset="1" stop-color="#07170F"/></linearGradient>
    <linearGradient id="h-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7CCB63"/><stop offset="1" stop-color="#2E7A38"/></linearGradient>
    <linearGradient id="h-shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0B1A0E" stop-opacity=".55"/></linearGradient>
    <filter id="h-blur"><feGaussianBlur stdDeviation="1.2"/></filter>
    <clipPath id="h-scr"><rect x="2" y="2" width="96" height="185" rx="5"/></clipPath>
  </defs>

  <g class="cam">
    <image href="img/farmer-field.jpg" width="340" height="357" preserveAspectRatio="xMidYMid slice"/>

    <!-- sunlight from the left -->
    <g class="sun"><circle cx="8" cy="34" r="70" fill="url(#h-sun)"/><circle cx="8" cy="34" r="16" fill="#FFF6D8" opacity=".75" filter="url(#h-blur)"/></g>
    <path class="flare" d="M8,34 L340,140" stroke="#FFE7A8" stroke-width="10" opacity=".12" filter="url(#h-blur)"/>

    <!-- screen glow on hands and shirt -->
    <ellipse class="glow" cx="124" cy="186" rx="58" ry="62" fill="url(#h-glow)"/>

    <!-- live AgriCloud app on the tablet screen -->
    <g transform="${SCREEN}">
      <rect x="1" y="1" width="98" height="187" rx="6" fill="url(#h-screen)"/>
      <g clip-path="url(#h-scr)">
        <!-- camera view of the sick leaf -->
        <g class="cam-view">
          <rect x="2" y="2" width="96" height="185" fill="#173A20"/>
          <path d="M14,150 C6,96 34,44 86,28 C94,84 70,136 14,150Z" fill="url(#h-leaf)"/>
          <path d="M14,150 C40,112 62,72 86,28" stroke="#A9DC7E" stroke-width="2" fill="none"/>
          <path d="M34,118 L58,112 M44,96 L70,86 M28,132 L42,138 M54,74 L76,62" stroke="#94C96A" stroke-width="1.2"/>
          <g class="spots">
            <circle cx="44" cy="100" r="8" fill="#C9C04A" opacity=".85"/><circle cx="44" cy="100" r="5" fill="#5E3416"/><circle cx="44" cy="100" r="2.4" fill="#8A5626"/>
            <circle cx="62" cy="78" r="6" fill="#C9C04A" opacity=".85"/><circle cx="62" cy="78" r="3.6" fill="#5E3416"/>
            <circle cx="32" cy="126" r="5" fill="#C9C04A" opacity=".85"/><circle cx="32" cy="126" r="3" fill="#5E3416"/>
          </g>
          <g class="vit" stroke="#FFD36B" stroke-width=".5" opacity=".0">
            <path d="M2,40 H98 M2,64 H98 M2,88 H98 M2,112 H98 M2,136 H98 M2,160 H98 M26,2 V187 M50,2 V187 M74,2 V187"/>
            <rect x="26" y="88" width="24" height="24" fill="#FF6A3D" fill-opacity=".38" stroke="none"/>
            <rect x="50" y="64" width="24" height="24" fill="#FF6A3D" fill-opacity=".32" stroke="none"/>
            <rect x="26" y="112" width="24" height="24" fill="#FF6A3D" fill-opacity=".26" stroke="none"/>
          </g>
          <path d="M10,16 h12 M10,16 v12 M90,16 h-12 M90,16 v12 M10,172 h12 M10,172 v-12 M90,172 h-12 M90,172 v-12" stroke="#E8A317" stroke-width="2.4"/>
          <rect class="scanbar" x="8" y="18" width="84" height="2.6" rx="1.3" fill="#FFD25E"/>
          <g class="rings" fill="none" stroke="#FF5A3C" stroke-width="2">
            <circle cx="44" cy="100" r="12"/><circle cx="62" cy="78" r="10"/><circle cx="32" cy="126" r="9"/>
          </g>
        </g>
        <!-- result panel slides up on the screen -->
        <g class="scr-result">
          <rect x="6" y="128" width="88" height="54" rx="7" fill="#F7F9EF"/>
          <rect x="12" y="136" width="46" height="7" rx="3.5" fill="#C2402A"/>
          <rect x="12" y="149" width="76" height="4" rx="2" fill="#DCE5C8"/>
          <rect class="scr-bar" x="12" y="149" width="71" height="4" rx="2" fill="#2E7D4F"/>
          <rect x="12" y="160" width="60" height="4" rx="2" fill="#9AA58B"/>
          <rect x="12" y="169" width="44" height="4" rx="2" fill="#9AA58B"/>
        </g>
        <!-- glass reflection -->
        <path d="M2,2 L60,2 L2,90Z" fill="#fff" opacity=".07"/>
      </g>
    </g>

    <!-- AI sparkles near the tablet -->
    <g class="sparkles" fill="#E9FFD8">
      <path class="spk" style="--dl:0s" d="M70,128 l1.4,4 4,1.4 -4,1.4 -1.4,4 -1.4,-4 -4,-1.4 4,-1.4Z"/>
      <path class="spk" style="--dl:.7s" d="M60,146 l1,3 3,1 -3,1 -1,3 -1,-3 -3,-1 3,-1Z"/>
      <path class="spk" style="--dl:1.3s" d="M146,128 l1.2,3.4 3.4,1.2 -3.4,1.2 -1.2,3.4 -1.2,-3.4 -3.4,-1.2 3.4,-1.2Z"/>
      <path class="spk" style="--dl:1.9s" d="M78,112 l.9,2.6 2.6,.9 -2.6,.9 -.9,2.6 -.9,-2.6 -2.6,-.9 2.6,-.9Z"/>
    </g>
    <g class="pollens" fill="#FFF4C8">${pollen}</g>
    <rect width="340" height="357" fill="url(#h-shade)"/>
  </g>
</svg>
`;

  /* Depth: the photo drifts like a slow camera move, and follows the pointer */
  const cam = stage.querySelector('.cam');
  let tx = 0, ty = 0, px = 0, py = 0;
  stage.addEventListener('pointermove', (e) => {
    const b = stage.getBoundingClientRect();
    tx = ((e.clientX - b.left) / b.width - 0.5) * 2; ty = ((e.clientY - b.top) / b.height - 0.5) * 2;
  });
  stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; });

  const LOOP = 10500, FOUND = 5000, END = 9800;
  let lastStep = '', raf = 0, running = false, t0 = 0;

  function frame(now) {
    if (!t0) t0 = now;
    const t = (now - t0) % LOOP, s = now / 1000;
    px += ((tx || Math.sin(s * 0.3) * 0.5) - px) * 0.05;
    py += ((ty || Math.cos(s * 0.23) * 0.35) - py) * 0.05;
    // gentle zoom anchored at the top edge, so the farmer's head is never cropped
    const zoom = 1.03 + 0.015 * (1 + Math.sin(s * 0.18));
    cam.setAttribute('transform', `translate(170 0) scale(${zoom.toFixed(4)}) translate(${(-170 - px * 3).toFixed(2)} ${(-Math.max(0, py) * 2).toFixed(2)})`);
    const step = t < FOUND ? 'scan' : t < END ? 'found' : 'rest';
    if (step !== lastStep) {
      lastStep = step;
      stage.dataset.step = step;
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running) return; running = true; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  if (reduce) {
    stage.dataset.step = 'found';
  } else {
    new IntersectionObserver((es) => es.forEach((x) => (x.isIntersecting ? start() : stop()))).observe(stage);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

})();
