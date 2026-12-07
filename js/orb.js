/* Voice orb: a glowing, living circle in the style of Gemini Live / Siri.
   States: idle, listening, thinking, speaking. pulse() makes it react to voice. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Farm colours, made vivid: leaf, sprout, turmeric, sky, deep green
  const BLOBS = [
    { c: [46, 170, 92], sp: 0.00051, ph: 0.0, rx: 0.34, ry: 0.28 },
    { c: [156, 214, 72], sp: 0.00073, ph: 1.7, rx: 0.30, ry: 0.36 },
    { c: [245, 178, 35], sp: 0.00062, ph: 3.1, rx: 0.36, ry: 0.30 },
    { c: [64, 182, 214], sp: 0.00084, ph: 4.4, rx: 0.28, ry: 0.34 },
  ];

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, running = false;
    let state = 'idle', level = 0.15, target = 0.15, spin = 0, last = 0;

    function resize() {
      const b = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = b.width; H = b.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function shape(cx, cy, R, t, amp) {
      ctx.beginPath();
      const N = 72;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const w = Math.sin(a * 3 + t * 0.0021) * 0.5 + Math.sin(a * 5 - t * 0.0017) * 0.3 + Math.sin(a * 2 + t * 0.0011) * 0.2;
        const r = R * (1 + amp * w);
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    function draw(t) {
      const dt = last ? Math.min(50, t - last) : 16; last = t;
      if (state === 'idle') target = 0.12 + Math.sin(t * 0.0015) * 0.04;
      if (state === 'thinking') target = 0.08;
      if (state === 'speaking' && Math.random() < 0.08) target = 0.35 + Math.random() * 0.45;
      if (state === 'listening') target = Math.max(0.16, target * 0.985);
      level += (target - level) * Math.min(1, dt * 0.012);
      spin += dt * (state === 'thinking' ? 0.0042 : 0.0008);

      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      const base = Math.min(W, H) * (state === 'thinking' ? 0.25 : 0.28);
      const R = base * (1 + level * 0.18);

      // outer glow rings
      for (let k = 3; k >= 1; k--) {
        const rr = Math.min(Math.min(W, H) * 0.495, R * (1 + k * 0.16 + level * 0.25 * k));
        const g = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, rr);
        g.addColorStop(0, `rgba(156,214,72,${0.10 + level * 0.12})`);
        g.addColorStop(1, 'rgba(156,214,72,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.fill();
      }

      // body: wobbling blob filled with moving colour clouds
      ctx.save();
      shape(cx, cy, R, t, 0.03 + level * 0.09);
      ctx.clip();
      ctx.fillStyle = '#123A26'; ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
      ctx.globalCompositeOperation = 'lighter';
      BLOBS.forEach((b, i) => {
        const a = spin + b.ph + t * b.sp;
        const x = cx + Math.cos(a) * R * b.rx, y = cy + Math.sin(a * 1.3) * R * b.ry;
        const rad = R * (0.72 + level * 0.25 + Math.sin(t * 0.001 + i) * 0.06);
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `rgba(${b.c[0]},${b.c[1]},${b.c[2]},.62)`);
        g.addColorStop(1, `rgba(${b.c[0]},${b.c[1]},${b.c[2]},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
      // glassy highlight
      const hl = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, 0, cx - R * 0.35, cy - R * 0.45, R * 0.9);
      hl.addColorStop(0, 'rgba(255,255,255,.3)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl; ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
      ctx.restore();

      // thinking: orbiting arc
      if (state === 'thinking') {
        ctx.strokeStyle = 'rgba(245,178,35,.95)'; ctx.lineWidth = Math.max(3, R * 0.05); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, spin * 2, spin * 2 + 1.3); ctx.stroke();
      }
      // listening: expanding ripples
      if (state === 'listening') {
        for (let k = 0; k < 2; k++) {
          const ph = ((t * 0.0006) + k * 0.5) % 1;
          ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, R * (1.05 + ph * 0.6), 0, 7); ctx.stroke();
        }
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    }

    return {
      start() { if (running) return; running = true; last = 0; resize(); raf = requestAnimationFrame(draw); },
      stop() { running = false; cancelAnimationFrame(raf); },
      resize,
      setState(s) { state = s; if (s === 'listening') target = 0.2; },
      pulse(v) { target = Math.min(1, Math.max(target, v)); },
    };
  }
  window.AgriOrb = { create };
})();
