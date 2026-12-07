/* AgriCloud edge layer, run on the farmer's phone before anything is sent.
   Follows the paper's Edge Preprocessing Phase:
   1. Blur check with Laplacian variance (discard if below the threshold)
   2. Lighting check with the brightness histogram
   3. Histogram equalisation when contrast is low
   4. Compression before upload (bandwidth saving)
   Also builds the severity map: leaf tissue vs lesion pixels in HSV,
   the same colour ranges as severity_estimator.py in the project. */
(function () {
  const CFG = window.AGRI_CONFIG || {};
  const BLUR_T = CFG.BLUR_THRESHOLD || 40;

  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const bytesOf = (dataUrl) => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

  function draw(img, maxSide) {
    const s = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { c, ctx };
  }

  function laplacianVariance(gray, w, h) {
    let sum = 0, sum2 = 0, n = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const v = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
        sum += v; sum2 += v * v; n++;
      }
    }
    const mean = sum / n;
    return sum2 / n - mean * mean;
  }

  // RGB (0-255) to OpenCV-style HSV: H 0-180, S and V 0-255
  function hsv(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 30; if (h < 0) h += 180;
    }
    return [h, max ? (d / max) * 255 : 0, max];
  }

  function equalise(ctx, w, h) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, n = w * h;
    const hist = new Uint32Array(256);
    const Y = new Float32Array(n);
    for (let i = 0, p = 0; p < n; i += 4, p++) { Y[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; hist[Y[p] | 0]++; }
    const cdf = new Float32Array(256); let acc = 0, cdfMin = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; cdf[v] = acc; if (!cdfMin && acc) cdfMin = acc; }
    for (let i = 0, p = 0; p < n; i += 4, p++) {
      const y = Y[p], ny = ((cdf[y | 0] - cdfMin) / Math.max(1, n - cdfMin)) * 255;
      const k = y > 1 ? ny / y : 1;
      d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k);
    }
    ctx.putImageData(im, 0, 0);
  }

  function severityMap(img) {
    const { c, ctx } = draw(img, 256);
    const w = c.width, h = c.height, n = w * h;
    const im = ctx.getImageData(0, 0, w, h), d = im.data;
    // Pass 1: green tissue and candidate lesion colours
    const green = new Uint8Array(n), cand = new Uint8Array(n);
    for (let i = 0, p = 0; p < n; i += 4, p++) {
      const [H, S, V] = hsv(d[i], d[i + 1], d[i + 2]);
      const g = H >= 25 && H <= 95 && S >= 30 && V >= 30;
      const chlorotic = H >= 12 && H < 25 && S >= 35 && V >= 35;
      const brown = H >= 5 && H < 20 && S >= 40 && S <= 220 && V >= 25 && V <= 180;
      const darkSpot = V < 55 && S >= 25;
      if (g) green[p] = 1; else if (chlorotic || brown || darkSpot) cand[p] = 1;
    }
    // Pass 2: the leaf zone = places with enough green around them (integral image,
    // 21 x 21 window). Brown soil or a wall outside the leaf is not counted as disease.
    const integ = new Uint32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) { row += green[y * w + x]; integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + row; }
    }
    const R = 10;
    const leaf = new Uint8Array(n), lesion = new Uint8Array(n);
    let leafCount = 0, lesionCount = 0;
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (green[p]) { leaf[p] = 1; leafCount++; continue; }
        if (!cand[p]) continue;
        const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1);
        const sum = integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0];
        if (sum / ((y1 - y0) * (x1 - x0)) > 0.4) { leaf[p] = 1; lesion[p] = 1; leafCount++; lesionCount++; }
      }
    }
    // Count separate lesions (4-connected blobs of at least 6 pixels)
    const seen = new Uint8Array(n); let blobs = 0; const stack = [];
    for (let p = 0; p < n; p++) {
      if (!lesion[p] || seen[p]) continue;
      let size = 0; stack.push(p); seen[p] = 1;
      while (stack.length) {
        const q = stack.pop(); size++;
        const x = q % w, y = (q / w) | 0;
        if (x > 0 && lesion[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; stack.push(q - 1); }
        if (x < w - 1 && lesion[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; stack.push(q + 1); }
        if (y > 0 && lesion[q - w] && !seen[q - w]) { seen[q - w] = 1; stack.push(q - w); }
        if (y < h - 1 && lesion[q + w] && !seen[q + w]) { seen[q + w] = 1; stack.push(q + w); }
      }
      if (size >= 6) blobs++;
    }
    // Overlay: dim the background, keep leaf, paint lesions red
    for (let i = 0, p = 0; p < n; i += 4, p++) {
      if (lesion[p]) { d[i] = 230; d[i + 1] = 40; d[i + 2] = 30; }
      else if (!leaf[p]) { d[i] *= 0.25; d[i + 1] *= 0.25; d[i + 2] *= 0.25; }
    }
    ctx.putImageData(im, 0, 0);
    const leafShare = leafCount / n;
    return {
      ok: leafShare > 0.08,
      affectedPct: leafCount ? Math.round((lesionCount / leafCount) * 1000) / 10 : 0,
      lesions: blobs,
      mapUrl: c.toDataURL('image/jpeg', 0.8),
    };
  }

  async function process(dataUrl, originalBytes) {
    const t0 = performance.now();
    const img = await load(dataUrl);

    // 1-2. Quality checks on a 256 px grey copy
    const { c: qc, ctx: qctx } = draw(img, 256);
    const qd = qctx.getImageData(0, 0, qc.width, qc.height).data;
    const n = qc.width * qc.height, gray = new Float32Array(n);
    let sum = 0, clipped = 0;
    for (let i = 0, p = 0; p < n; i += 4, p++) {
      const y = 0.299 * qd[i] + 0.587 * qd[i + 1] + 0.114 * qd[i + 2];
      gray[p] = y; sum += y; if (y < 8 || y > 248) clipped++;
    }
    const mean = sum / n;
    let v2 = 0; for (let p = 0; p < n; p++) v2 += (gray[p] - mean) ** 2;
    const contrast = Math.sqrt(v2 / n);
    const lap = laplacianVariance(gray, qc.width, qc.height);
    const clipShare = clipped / n;

    let issue = null, light = 'ok';
    if (mean < 45) light = 'dark';
    else if (mean > 215 || clipShare > 0.4) light = 'bright';
    if (lap < BLUR_T) issue = 'edgeBlurry';
    else if (light === 'dark') issue = 'edgeDark';
    else if (light === 'bright') issue = 'edgeBright';

    // 3-4. Equalise if flat, then compress for upload
    const { c: sc, ctx: sctx } = draw(img, 512);
    const equalised = contrast < 32 && light === 'ok';
    if (equalised) equalise(sctx, sc.width, sc.height);
    const sendUrl = sc.toDataURL('image/jpeg', 0.8);
    const sent = bytesOf(sendUrl);
    const orig = originalBytes || bytesOf(dataUrl);

    const sev = severityMap(img);
    return {
      issue,
      sendUrl,
      map: sev.ok ? sev : null,
      metrics: {
        laplacian: Math.round(lap),
        sharp: lap >= BLUR_T,
        light,
        brightness: Math.round(mean),
        contrast: Math.round(contrast),
        equalised,
        origBytes: orig,
        sentBytes: sent,
        savedPct: Math.max(0, Math.round((1 - sent / orig) * 100)),
        ms: Math.round(performance.now() - t0),
      },
    };
  }

  window.AgriEdge = { process, bytesOf };
})();
