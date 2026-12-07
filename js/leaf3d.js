/* Disease detection card: a realistic 3D tomato leaf with early-blight spots,
   rendered live with WebGL (no libraries). A scan line sweeps across it, the
   Vision Transformer's patch grid lights up over the spots, then red rings pulse.
   Background: dark green with soft out-of-focus light. */
(function () {
  const host = document.getElementById('leafScan');
  if (!host) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'leaf-gl';
  host.prepend(canvas);
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) { host.classList.add('no-gl'); return; }

  const COMMON = `
    precision highp float;
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }`;
  const BG_VS = `attribute vec2 aP; varying vec2 vQ; void main(){ vQ = aP*0.5+0.5; gl_Position = vec4(aP,0.0,1.0); }`;
  const BG_FS = COMMON + `
    varying vec2 vQ; uniform float uTime; uniform vec2 uRes;
    void main(){
      vec2 q = vQ; float asp = uRes.x/uRes.y;
      vec3 col = mix(vec3(0.05,0.17,0.09), vec3(0.13,0.34,0.17), smoothstep(0.0, 1.0, q.y*0.6 + q.x*0.4));
      for (int i=0; i<12; i++){
        float fi = float(i);
        vec2 c = vec2(hash(vec2(fi,1.3)), hash(vec2(fi,7.7)));
        c.x = fract(c.x + uTime*0.008*(0.4+hash(vec2(fi,3.1))));
        c.y = 0.1 + c.y*0.85 + 0.03*sin(uTime*0.3+fi);
        float r = 0.05 + 0.12*hash(vec2(fi,9.9));
        float d = length((q-c)*vec2(asp,1.0));
        col += mix(vec3(0.45,0.80,0.35), vec3(0.95,0.85,0.45), hash(vec2(fi,4.4))) * smoothstep(r, r*0.8, d) * (0.05 + 0.07*hash(vec2(fi,5.5)));
      }
      col += vec3(0.55,0.85,0.45)*0.18*exp(-length((q-vec2(0.75,0.85))*vec2(asp,1.0))*2.5);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const LEAF_VS = COMMON + `
    attribute vec2 aUV;
    uniform mat4 uMVP, uModel; uniform float uTime;
    varying vec2 vUV; varying vec2 vLoc; varying vec3 vN; varying vec3 vW;
    float width(float u){
      if (u < 0.0) return 0.012;
      float w = pow(sin(3.14159*pow(u, 0.72)), 1.15) * 0.47;
      w *= 1.0 + 0.06*sin(u*52.0)*smoothstep(0.06,0.25,u)*smoothstep(1.0,0.85,u);
      w *= 1.0 + 0.10*sin(u*6.0+0.5);
      return w + 0.012;
    }
    vec3 surf(vec2 uv){
      float u = uv.x, v = uv.y, w = width(u);
      float x = (u - 0.48) * 2.3, y = v * w * 1.15;
      float z = 0.16*pow(abs(v), 1.6)*w*2.0 - 0.30*pow(max(u-0.35, 0.0), 2.0) + 0.05*sin(u*7.0 + v*2.0);
      z += 0.035*sin(uTime*1.3 + u*5.0)*u + 0.02*sin(uTime*2.2 + v*4.0 + u*8.0)*abs(v);
      return vec3(x, y, z);
    }
    void main(){
      vec3 p = surf(aUV);
      vec3 n = normalize(cross(surf(aUV + vec2(0.004, 0.0)) - p, surf(aUV + vec2(0.0, 0.01)) - p));
      vUV = aUV; vLoc = p.xy;
      vN = normalize((uModel * vec4(n, 0.0)).xyz);
      vW = (uModel * vec4(p, 1.0)).xyz;
      gl_Position = uMVP * vec4(p, 1.0);
    }`;
  const LEAF_FS = COMMON + `
    varying vec2 vUV; varying vec2 vLoc; varying vec3 vN; varying vec3 vW;
    uniform vec3 uLight, uCam; uniform float uTime, uScan, uFound, uGrid;
    uniform vec3 uLes[7];
    void main(){
      float u = vUV.x, v = vUV.y;
      vec3 N = normalize(vN); bool back = !gl_FrontFacing; if (back) N = -N;
      vec3 V = normalize(uCam - vW), L = normalize(uLight);
      float n1 = noise(vLoc*14.0), n2 = noise(vLoc*48.0), n3 = noise(vLoc*130.0);
      vec3 col = mix(vec3(0.12,0.36,0.10), vec3(0.30,0.56,0.16), 0.30 + 0.45*n1 + 0.15*n2 + 0.25*(1.0-abs(v)));
      col *= 0.93 + 0.10*n3;
      if (back) col = mix(col, vec3(0.42,0.60,0.30), 0.45);
      float mid = 1.0 - smoothstep(0.0, 0.05, abs(v));
      float sv = abs(fract(u*8.5 - abs(v)*1.7) - 0.5);
      float side = (1.0 - smoothstep(0.0, 0.05, sv)) * smoothstep(0.95, 0.55, abs(v)) * step(0.04, u);
      float net = (1.0 - smoothstep(0.0, 0.08, abs(noise(vLoc*38.0) - 0.5))) * 0.35;
      col = mix(col, vec3(0.62,0.78,0.36), clamp(mid*0.85 + side*0.45 + net*0.25, 0.0, 1.0));
      if (u < 0.0) col = vec3(0.30,0.48,0.20);
      float core = 0.0, halo = 0.0, ringsel = 0.0, edge = 0.0;
      for (int i=0; i<7; i++){
        vec3 l = uLes[i];
        float d = length(vLoc - l.xy) / l.z + (noise(vLoc*26.0 + float(i)*3.1) - 0.5)*0.35;
        float c = smoothstep(1.0, 0.86, d);
        if (c > core){ core = c; ringsel = d; }
        halo = max(halo, smoothstep(1.9, 1.0, d));
        edge = max(edge, exp(-pow((d - 1.45)*7.0, 2.0)));
      }
      vec3 brown = mix(vec3(0.20,0.11,0.05), vec3(0.42,0.27,0.12), 0.5 + 0.5*sin(ringsel*24.0));
      col = mix(col, mix(col, vec3(0.66,0.64,0.24), 0.75), halo*halo*(1.0 - core));
      col = mix(col, brown, core);
      float ndl = dot(N, L);
      float diff = clamp((ndl + 0.35)/1.35, 0.0, 1.0), trans = clamp(-ndl, 0.0, 1.0);
      float spec = pow(max(dot(N, normalize(L + V)), 0.0), 48.0) * 0.35 * (1.0 - core) * (back ? 0.3 : 1.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 lit = col*(0.30 + 0.95*diff) + col*vec3(0.9,1.05,0.45)*trans*0.55 + vec3(1.0,0.96,0.82)*spec + vec3(0.8,1.0,0.7)*fres*0.2;
      float sx = mix(-1.35, 1.35, uScan);
      float line = exp(-pow((vLoc.x - sx)*26.0, 2.0));
      float scanned = smoothstep(sx + 0.02, sx - 0.02, vLoc.x);
      vec2 g = fract(vLoc*7.0 + 0.5);
      float grid = (1.0 - smoothstep(0.0, 0.05, min(min(g.x, 1.0-g.x), min(g.y, 1.0-g.y)))) * uGrid * scanned;
      vec2 pc = floor(vLoc*7.0 + 0.5) / 7.0;
      float heat = 0.0;
      for (int i=0; i<7; i++) heat = max(heat, smoothstep(uLes[i].z*2.6, 0.0, length(pc - uLes[i].xy)));
      lit = mix(lit, lit*0.75 + vec3(0.95,0.35,0.12)*0.45, heat*scanned*uGrid*0.8);
      lit += vec3(1.0,0.85,0.40)*grid*0.35 + vec3(0.55,1.0,0.75)*line*1.1;
      lit += vec3(1.0,0.25,0.12) * edge * uFound * (0.55 + 0.45*sin(uTime*5.0));
      gl_FragColor = vec4(lit, 1.0);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  let bgP, leafP;
  try { bgP = program(BG_VS, BG_FS); leafP = program(LEAF_VS, LEAF_FS); }
  catch (e) { console.warn('Leaf shader failed', e); host.classList.add('no-gl'); canvas.remove(); return; }

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const NU = 150, NV = 48, verts = [], idx = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) verts.push(-0.14 + 1.14 * i / NU, -1 + 2 * j / NV);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const vbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  const ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const LES = new Float32Array([-0.18, 0.12, 0.085, 0.22, -0.16, 0.070, 0.45, 0.10, 0.060, -0.42, -0.10, 0.055, 0.05, 0.26, 0.045, 0.62, -0.05, 0.040, -0.02, -0.24, 0.050]);

  const U = (p, n) => gl.getUniformLocation(p, n);
  const bgU = { time: U(bgP, 'uTime'), res: U(bgP, 'uRes') };
  const lfU = { mvp: U(leafP, 'uMVP'), model: U(leafP, 'uModel'), time: U(leafP, 'uTime'), light: U(leafP, 'uLight'), cam: U(leafP, 'uCam'),
    scan: U(leafP, 'uScan'), found: U(leafP, 'uFound'), grid: U(leafP, 'uGrid'), les: U(leafP, 'uLes') };
  const bgA = gl.getAttribLocation(bgP, 'aP'), lfA = gl.getAttribLocation(leafP, 'aUV');

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const persp = (f, asp, n, fa) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); };
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const tr = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

  let W = 0, H = 0;
  function resize() {
    const b = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = Math.max(1, Math.round(b.width * dpr)); H = Math.max(1, Math.round(b.height * dpr));
    canvas.width = W; canvas.height = H;
  }

  const LOOP = 8000, SCAN_A = 600, SCAN_B = 4200, FOUND = 4300, END = 7600;
  const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
  function draw(now, still) {
    const t = still ? FOUND + 1200 : now % LOOP, time = now / 1000;
    const scan = ease((t - SCAN_A) / (SCAN_B - SCAN_A));
    const gridOn = t > SCAN_A && t < END ? Math.min(1, (t - SCAN_A) / 300) * (t > FOUND + 1500 ? Math.max(0, 1 - (t - FOUND - 1500) / 800) : 1) : 0;
    const found = t > FOUND && t < END ? Math.min(1, (t - FOUND) / 400) * Math.min(1, (END - t) / 400) : 0;
    host.dataset.step = t < FOUND ? 'scan' : t < END ? 'found' : 'rest';

    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(bgP);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(bgA); gl.vertexAttribPointer(bgA, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(bgU.time, time); gl.uniform2f(bgU.res, W, H);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(bgA);

    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(leafP);
    const asp = W / H, camZ = asp < 0.9 ? 4.4 : 3.5;
    const proj = persp(0.62, asp, 0.1, 20);
    const view = tr(0, 0, -camZ);
    const model = mul(tr(0, Math.sin(time * 0.8) * 0.04, 0),
      mul(ry(Math.sin(time * 0.42) * 0.25), mul(rx(-0.55 + Math.sin(time * 0.33) * 0.06), rz(1.05 + Math.sin(time * 0.25) * 0.06))));
    gl.uniformMatrix4fv(lfU.mvp, false, mul(proj, mul(view, model)));
    gl.uniformMatrix4fv(lfU.model, false, model);
    gl.uniform1f(lfU.time, time);
    gl.uniform3f(lfU.light, 0.55, 0.75, 0.6);
    gl.uniform3f(lfU.cam, 0, 0, camZ);
    gl.uniform1f(lfU.scan, scan); gl.uniform1f(lfU.found, found); gl.uniform1f(lfU.grid, gridOn);
    gl.uniform3fv(lfU.les, LES);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbuf);
    gl.enableVertexAttribArray(lfA); gl.vertexAttribPointer(lfA, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(lfA);
  }
  let raf = 0, running = false;
  function loop(now) { draw(now); raf = requestAnimationFrame(loop); }
  function start() { if (running) return; running = true; resize(); if (reduce) { draw(performance.now(), true); running = false; return; } raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  resize(); draw(performance.now(), true); // first frame right away, before it scrolls into view
  new IntersectionObserver((es) => es.forEach((x) => (x.isIntersecting ? start() : stop()))).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  window.addEventListener('resize', () => { resize(); if (reduce) draw(performance.now(), true); });
})();
