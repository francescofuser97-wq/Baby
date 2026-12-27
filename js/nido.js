/* Menu del nido da una foto. Tutto avviene sul telefono: la foto non viene inviata a nessuno.
   1. Nido.words(foto)   pulisce l'immagine e legge le parole con la loro posizione (Tesseract, cartella ocr/)
   2. Nido.layout(...)   ricostruisce la tabella: giorni in colonna o in riga, una o più settimane, merende
   3. Nido.dish(testo)   riconosce i cibi di un piatto («platessa al forno con carote»)
   Usa FOODS e FOOD_KEYS di data-guide.js. */
(function () {
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'");
  const letters = s => norm(s).replace(/[^a-z]/g, "");
  // Distanza fra parole (errori di lettura): si ferma appena supera il massimo
  function near(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, c[j]); }
      if (low > max) return false;
      p = c;
    }
    return p[b.length] <= max;
  }
  const DAYS = ["lunedi", "martedi", "mercoledi", "giovedi", "venerdi"], DAY3 = ["lun", "mar", "mer", "gio", "ven"];
  function dayOf(w) {
    const t = letters(w);
    if (t.length === 3) return DAY3.indexOf(t);
    if (t.length < 5) return -1;
    return DAYS.findIndex(d => near(t, d, t.length > 6 ? 2 : 1));
  }
  const ORD = [["prima", 1], ["seconda", 2], ["terza", 3], ["quarta", 4], ["quinta", 5], ["sesta", 6], ["i", 1], ["ii", 2], ["iii", 3], ["iv", 4], ["v", 5], ["vi", 6]];
  function numOf(w) {
    const m = norm(w).match(/^[^a-z0-9]*([1-6])(?:[ao°ª^*"')._]{0,2})[^a-z0-9]*$/);
    if (m) return Number(m[1]);
    const t = letters(w), o = ORD.find(([k]) => k === t || (k.length > 4 && t.length > 4 && near(t, k, 1)));
    return o ? o[1] : 0;
  }

  /* ---------------- 1. Immagine e lettura ---------------- */
  const DIR = "ocr/";
  let lib = null;
  const loadLib = () => lib || (lib = new Promise((ok, no) => {
    if (window.Tesseract) { ok(window.Tesseract); return; }
    const s = document.createElement("script"); s.src = DIR + "tesseract.min.js";
    s.onload = () => ok(window.Tesseract); s.onerror = () => { lib = null; no(new Error("rete")); }; document.head.appendChild(s);
  }));
  // I telefoni recenti hanno istruzioni più veloci (SIMD); per gli altri c'è la versione semplice
  const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } };
  function loadImage(file) {
    return new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error("foto")); };
      img.src = url;
    });
  }
  /* Foto → foglio pulito: ombre tolte dividendo per la luce media intorno, righe della tabella cancellate.
     Prima una copia piccola per capire di quanto è storto, poi quella grande già raddrizzata. Le righe stampate danno le caselle (cells). */
  function clean(img, turn, tilt) {
    const small = tilt === undefined, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(small ? 1 : 2, (small ? 1500 : 3000) / Math.max(iw, ih)), sw = Math.round(iw * k), sh = Math.round(ih * k);
    const c = document.createElement("canvas"), side = turn % 2; c.width = side ? sh : sw; c.height = side ? sw : sh;
    const g = c.getContext("2d", { willReadFrequently: true }), W = c.width, H = c.height;
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.imageSmoothingQuality = "high"; g.translate(W / 2, H / 2); g.rotate(turn * Math.PI / 2 - (tilt || 0)); g.drawImage(img, -sw / 2, -sh / 2, sw, sh); g.setTransform(1, 0, 0, 1, 0, 0);
    const d = g.getImageData(0, 0, W, H), a = d.data, N = W * H, L = new Uint8Array(N), w1 = W + 1, I = new Uint32Array(w1 * (H + 1));
    for (let i = 0; i < N; i++) L[i] = a[i * 4] * 0.3 + a[i * 4 + 1] * 0.59 + a[i * 4 + 2] * 0.11;
    for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { s += L[y * W + x]; I[(y + 1) * w1 + x + 1] = I[y * w1 + x + 1] + s; } }
    const R = Math.round(Math.max(W, H) / 60), out = new Uint8Array(N), dark = new Uint8Array(N);
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), m = (I[y1 * w1 + x1] - I[y0 * w1 + x1] - I[y1 * w1 + x0] + I[y0 * w1 + x0]) / ((x1 - x0) * (y1 - y0)), i = y * W + x;
        const v = L[i] / Math.max(m, 1); out[i] = v >= 0.9 ? 255 : v <= 0.4 ? 0 : (v - 0.4) * 510; dark[i] = L[i] < m * 0.82 ? 1 : 0;
      }
    }
    const line = dropLines(dark, out, W, H, Math.max(W, H) * 0.055);
    if (small) return { out, W, H };
    for (let i = 0; i < N; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = out[i]; a[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    return { canvas: c, W, H, grid: boxes(line, W, H) };
  }
  // Di quanto è storto il foglio: l'angolo per cui le righe di testo si allineano meglio
  function skew(out, W, H) {
    const px = [], step = Math.max(1, Math.round(W * H / 4e6)); let k = 0;
    for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 2) if (out[y * W + x] < 110 && !(k++ % step)) px.push(x - W / 2, y);
    if (px.length < 400) return { t: 0, s: 0 };
    const score = a => { const t = Math.tan(a), b = new Int32Array(Math.ceil(H / 3) + W); let s = 0; for (let i = 0; i < px.length; i += 2) { const v = ((px[i + 1] - px[i] * t + W / 2) / 3) | 0; if (v >= 0 && v < b.length) b[v]++; } for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return s; };
    let best = 0, bs = 0; const look = (from, to, st) => { for (let a = from; a <= to; a += st) { const v = score(a); if (v > bs) { bs = v; best = a; } } };
    look(-0.2, 0.2, 0.01); const b0 = best; look(b0 - 0.009, b0 + 0.009, 0.0015);
    return { t: best, s: bs / (px.length * px.length) * (Math.ceil(H / 3) + W) };
  }
  // Gruppi di punti collegati fra loro: per ognuno il rettangolo che lo contiene
  function groups(dark, W, H) {
    const id = new Int32Array(W * H), par = [0]; let n = 0;
    const root = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!dark[i]) continue;
      const l = x && dark[i - 1] ? id[i - 1] : 0, u = y && dark[i - W] ? id[i - W] : 0;
      if (l && u) { const a = root(l), b = root(u); id[i] = a < b ? a : b; if (a !== b) par[a > b ? a : b] = id[i]; } else if (l || u) id[i] = l || u; else { id[i] = ++n; par[n] = n; }
    }
    const x0 = new Int32Array(n + 1).fill(W), x1 = new Int32Array(n + 1), y0 = new Int32Array(n + 1).fill(H), y1 = new Int32Array(n + 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!dark[i]) continue; const r = id[i] = root(id[i]); if (x < x0[r]) x0[r] = x; if (x > x1[r]) x1[r] = x; if (y < y0[r]) y0[r] = y; if (y > y1[r]) y1[r] = y; }
    return { id, n, x0, x1, y0, y1 };
  }
  /* I gruppi molto più grandi di una lettera sono righe, cornici, disegni: si cancellano dal foglio. Se una lettera tocca una riga si salva:
     prima si tolgono i tratti dritti, poi di quel che resta si tiene solo ciò che è grande come una lettera. Restituisce i tratti dritti. */
  function dropLines(dark, out, W, H, big) {
    const N = W * H, g = groups(dark, W, H), hard = new Uint8Array(N), line = new Uint8Array(N), run = Math.round(big * 0.36);
    const area = new Int32Array(g.n + 1); for (let i = 0; i < N; i++) area[g.id[i]]++;
    const isLine = r => { const w = g.x1[r] - g.x0[r] + 1, h = g.y1[r] - g.y0[r] + 1; return (w >= big || h >= big) && !(h < big * 0.35 && w < big * 3 && area[r] / w > big * 0.04); };   // una parola con le lettere attaccate non è una riga
    for (let i = 0; i < N; i++) { const r = g.id[i]; if (r && isLine(r)) hard[i] = 1; }
    // sottolineature a mano: sottili e lunghe
    for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x, r = g.id[i]; if (r && g.x1[r] - g.x0[r] > Math.max(big * 0.2, (g.y1[r] - g.y0[r]) * 5) && g.y1[r] - g.y0[r] < big * 0.07 && area[r] / (g.x1[r] - g.x0[r]) < big * 0.03) { out[i] = 255; if (!dark[i - W]) out[i - W] = 255; if (!dark[i + W]) out[i + W] = 255; } }
    const scan = (A, B, at) => { for (let b = 1; b < B - 1; b++) { let from = -1; for (let a = 0; a <= A; a++) { const on = a < A && (hard[at(a, b)] || hard[at(a, b - 1)] || hard[at(a, b + 1)]); if (on) { if (from < 0) from = a; } else if (from >= 0) { if (a - from >= run) for (let q = from; q < a; q++) if (hard[at(q, b)]) line[at(q, b)] = 1; from = -1; } } } };
    scan(W, H, (a, b) => b * W + a); scan(H, W, (a, b) => a * W + b);
    const rest = new Uint8Array(N); for (let i = 0; i < N; i++) rest[i] = hard[i] && !line[i] ? 1 : 0;
    const q = groups(rest, W, H), keep = r => { const w = q.x1[r] - q.x0[r] + 1, h = q.y1[r] - q.y0[r] + 1; return w < big * 0.4 && h < big * 0.4 && h > big * 0.055 && w > big * 0.02; };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (!hard[i] || (rest[i] && keep(q.id[i]))) continue;
      const free = j => { if (!dark[j]) out[j] = 255; };
      out[i] = 255; free(i - 1); free(i + 1); free(i - W); free(i + W);
    }
    return line;
  }
  /* Le caselle della tabella: zone bianche chiuse dalle righe stampate. Di ognuna si cerca chi ha a sinistra (l) e chi ha sopra (u):
     così il giorno e la settimana si trovano anche se il foglio è in prospettiva o ondulato. A metà risoluzione, per andare svelti. */
  function boxes(line, W, H) {
    const w = W >> 1, h = H >> 1, wall = new Uint8Array(w * h), gap = Math.round(Math.max(w, h) / 130);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * W + x * 2; if (line[i] || line[i + 1] || line[i + W] || line[i + W + 1]) wall[y * w + x] = 1; }
    const src = wall.slice();          // piccole interruzioni: si prolunga la fine di ogni tratto
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!src[i]) continue;
      if (x > 5 && x < w - 5) { if (!src[i + 1] && src[i - 5]) for (let k = 1; k <= gap && x + k < w; k++) wall[i + k] = 1; if (!src[i - 1] && src[i + 5]) for (let k = 1; k <= gap && x - k >= 0; k++) wall[i - k] = 1; }
      if (y > 5 && y < h - 5) { if (!src[i + w] && src[i - 5 * w]) for (let k = 1; k <= gap && y + k < h; k++) wall[i + k * w] = 1; if (!src[i - w] && src[i + 5 * w]) for (let k = 1; k <= gap && y - k >= 0; k++) wall[i - k * w] = 1; }
    }
    const free = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) free[i] = wall[i] ? 0 : 1;
    const g = groups(free, w, h), min = Math.max(w, h) / 110, num = new Map(), cells = [];
    for (let r = 1; r <= g.n; r++) if (g.x1[r] - g.x0[r] > min * 2 && g.y1[r] - g.y0[r] > min * 0.6 && g.x0[r] > 0 && g.y0[r] > 0 && g.x1[r] < w - 1 && g.y1[r] < h - 1) { num.set(r, cells.length); cells.push({ x0: g.x0[r], x1: g.x1[r], y0: g.y0[r], y1: g.y1[r] }); }
    const at = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return -1; const r = g.id[y * w + x]; return r && num.has(r) ? num.get(r) : r ? -1 : -2; };
    const next = (c, i, dx, dy) => {      // dal centro verso sinistra (o in alto) fino alla casella accanto
      let x = (c.x0 + c.x1) >> 1, y = (c.y0 + c.y1) >> 1, seen = -9, wallAt = 0;
      for (;;) { x += dx; y += dy; const k = at(x, y); if (x < 0 || y < 0) return -1; if (k === i) { seen = i; wallAt = 0; } else if (k >= 0 && seen === i) return k; else if (seen === i && ++wallAt > min * 2.5) return -1; }
    };
    cells.forEach((c, i) => { c.l = next(c, i, -1, 0); c.u = next(c, i, 0, -1); });
    cells.forEach(c => { c.x0 *= 2; c.x1 *= 2; c.y0 *= 2; c.y1 *= 2; });
    const find = (x, y) => { x >>= 1; y >>= 1; for (const [dx, dy] of [[0, 0], [0, -3], [0, 3], [0, -7], [0, 7], [-4, 0], [4, 0]]) { const k = at(x + dx, y + dy); if (k >= 0) return k; } return -1; };
    return { cells, find };
  }
  let worker = null, onRead = null;
  // Il lettore resta pronto fra una foto e l'altra; close() lo spegne
  const reader = async base => worker || (worker = loadLib().then(T => T.createWorker("ita", 1, {
    workerPath: base + DIR + "worker.min.js", corePath: base + DIR + (simd() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js"), langPath: base + DIR.slice(0, -1), workerBlobURL: false,
    logger: m => { if (m.status === "recognizing text" && onRead) onRead(m.progress); }
  })).then(async w => { await w.setParameters({ tessedit_pageseg_mode: "11" }); return w; }).catch(e => { worker = null; throw e; }));
  const close = () => { const w = worker; worker = null; if (w) w.then(x => x.terminate()).catch(() => { /* già spento */ }); };
  const wordsOf = (r, min) => { const ws = []; (r.data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => l.words.forEach(x => { if ((x.confidence > (min === undefined ? 20 : min) || VSET.has(letters(x.text)) || /^[INP1l|]\s?[:;.]$/.test(x.text)) && /[a-z0-9]/i.test(x.text)) ws.push({ t: x.text, c: x.confidence, x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 }); })))); return ws; };
  // Un pezzo di foglio come immagine a sé: si legge molto più in fretta che passare ogni volta il foglio intero
  function crop(c, x, y, w, h, half) {
    const f = document.createElement("canvas"), pad = 12; f.width = w + pad * 2; f.height = h + pad * 2; const g = f.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, f.width, f.height);
    if (half) { g.translate(f.width, f.height); g.rotate(Math.PI); }
    g.drawImage(c, x, y, w, h, pad, pad, w, h); return f;
  }
  const goodWords = ws => ws.filter(x => /[a-zà-ù]{4}/i.test(x.t) && x.c > 70).length;
  // Il pezzo di foglio con più scritte: basta quello per capire se la foto è a testa in giù
  function dense(s) {
    const n = 12, cw = Math.ceil(s.W / n), ch = Math.ceil(s.H / n), t = new Float64Array(n * n);
    for (let y = 0; y < s.H; y += 2) for (let x = 0; x < s.W; x += 2) if (s.out[y * s.W + x] < 110) t[Math.floor(y / ch) * n + Math.floor(x / cw)]++;
    // le zone nere fitte (sfondo, ombre) non sono testo
    const v = i => (t[i] > cw * ch * 0.25 * 0.3 ? 0 : t[i]); let best = [0, 0], bs = -1;
    for (let y = 0; y <= n - 4; y++) for (let x = 0; x <= n - 5; x++) { let q = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) q += v((y + j) * n + x + i); if (q > bs) { bs = q; best = [x / n, y / n]; } }
    return { x: best[0], y: best[1], w: 5 / n, h: 4 / n };
  }
  // Caselle rimaste vuote pur avendo delle scritte, o lette con poca sicurezza: si rileggono una per una
  async function again(w, page, ws, where, step) {
    const g = page.canvas.getContext("2d", { willReadFrequently: true }), avg = l => l.reduce((s, x) => s + x.c * x.t.length, 0) / Math.max(1, l.reduce((s, x) => s + x.t.length, 0)), todo = [];
    page.grid.cells.forEach((c, i) => {
      const cw = c.x1 - c.x0, ch = c.y1 - c.y0; if (cw < 30 || ch < 16 || cw * ch > page.W * page.H * 0.12) return;
      const mine = ws.filter(x => x.k === i); if (mine.length) { if (mine.some(x => x.c < 85 && /[a-z]/i.test(x.t))) todo.push([1, i, mine]); return; }
      const iw = cw - 6, d = g.getImageData(c.x0 + 3, c.y0 + 3, iw, ch - 6).data; let n = 0, a = [iw, ch, 0, 0];
      for (let k = 0; k < d.length; k += 4) if (d[k] < 110) { n++; const x = (k / 4) % iw, y = Math.floor(k / 4 / iw); a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; }
      if (n > 120 && a[2] - a[0] > 24) todo.push([0, i, mine, a]);
    });
    if (!todo.length) return ws;
    await w.setParameters({ tessedit_pageseg_mode: "6" });
    const list = todo.sort((a, b) => a[0] - b[0]).slice(0, 40);
    for (let j = 0; j < list.length; j++) {
      const [, i, mine, a] = list[j], c = page.grid.cells[i], len = l => l.reduce((s, x) => s + letters(x.t).length, 0); step(0.95 + 0.04 * j / list.length, "Ricontrollo i piatti incerti");
      const read = async (x, y, wd, ht) => wordsOf(await w.recognize(crop(page.canvas, x, y, wd, ht), {}, { blocks: true })).filter(v => v.c > 45 && (letters(v.t).length > 3 || v.c > 80 || MARK.test(v.t + " x"))).map(v => Object.assign(v, { k: i, x0: v.x0 + x - 12, x1: v.x1 + x - 12, y0: v.y0 + y - 12, y1: v.y1 + y - 12 }));
      let r = await read(c.x0 + 2, c.y0 + 2, c.x1 - c.x0 - 4, c.y1 - c.y0 - 4);
      if (a && len(r) < 3) { await w.setParameters({ tessedit_pageseg_mode: "7" }); r = await read(c.x0 + 3 + a[0], c.y0 + 3 + a[1], a[2] - a[0] + 1, a[3] - a[1] + 1); await w.setParameters({ tessedit_pageseg_mode: "6" }); }      // solo la scritta, senza il bianco intorno
      if (len(r) > 2 && (!mine.length || (avg(r) > avg(mine) && len(r) >= len(mine) * 0.85))) ws = ws.filter(x => x.k !== i).concat(r);
    }
    await w.setParameters({ tessedit_pageseg_mode: "11" });
    return ws;
  }
  const W0 = w => w * 0.02;
  async function words(file, o) {
    o = o || {};
    const step = (p, t) => o.onProgress && o.onProgress(p, t), pause = () => new Promise(r => setTimeout(r, 20)), halt = () => { if (o.stopped && o.stopped()) throw new Error("stop"); };
    step(0.02, "Preparo la foto");
    const img = await loadImage(file), base = new URL(".", location.href.split("#")[0]).href, lib0 = reader(base);
    lib0.catch(() => { /* l'errore arriva sotto */ });
    await pause();
    // in piedi o di lato? Le righe di testo si allineano molto meglio nel verso giusto
    let turn = o.turn, sm, sk;
    if (turn === undefined) {
      sm = clean(img, 0); sk = skew(sm.out, sm.W, sm.H); await pause();
      const sm1 = clean(img, 3), sk1 = skew(sm1.out, sm1.W, sm1.H); turn = 0;
      if (sk1.s > sk.s) { turn = 3; sm = sm1; sk = sk1; }
    } else { sm = clean(img, turn); sk = skew(sm.out, sm.W, sm.H); }
    await pause(); let page = clean(img, turn, sk.t);
    step(0.12, "Carico la lettura (solo la prima volta serve un po' di più)");
    const w = await lib0; halt();
    if (o.turn === undefined) {
      step(0.2, "Controllo il verso del foglio");
      const look = async (c, z, half) => {
        const r = await w.recognize(crop(c, Math.round(z.x * c.width), Math.round(z.y * c.height), Math.floor(z.w * c.width), Math.floor(z.h * c.height), half), {}, { blocks: true }); halt();
        return goodWords(wordsOf(r));
      };
      let best = { n: -1 };
      for (const side of [0, 1]) {
        const p2 = side ? null : page, t2 = side ? (turn === 3 ? 0 : 3) : turn, m2 = side ? clean(img, t2) : sm, k2 = side ? skew(m2.out, m2.W, m2.H) : sk, q = p2 || clean(img, t2, k2.t), z = dense(m2);
        for (const half of [0, 1]) { if (best.n >= 12) break; const n = await look(q.canvas, z, half); if (n > best.n) best = { n, turn: (t2 + half * 2) % 4, t: k2.t, page: half ? null : q }; }
        if (best.n >= 6) break;
      }
      turn = best.turn; page = best.page || clean(img, turn, best.t); await pause();
    }
    onRead = p => step(0.3 + 0.68 * p, "Leggo il menu"); onRead(0);
    try {
      // con una tabella si legge solo quella (e il titolo sopra): lo sfondo intorno al foglio fa perdere tempo
      const cs = page.grid.cells, box = cs.length > 6 ? [Math.max(0, Math.min(...cs.map(c => c.x0)) - W0(page.W)), Math.max(0, Math.min(...cs.map(c => c.y0)) - page.H * 0.07), Math.min(page.W, Math.max(...cs.map(c => c.x1)) + W0(page.W)), Math.min(page.H, Math.max(...cs.map(c => c.y1)) + page.H * 0.02)].map(Math.round) : null;
      const ws = wordsOf(await w.recognize(box ? crop(page.canvas, box[0], box[1], box[2] - box[0], box[3] - box[1]) : page.canvas, {}, { blocks: true }));
      if (box) ws.forEach(x => { x.x0 += box[0] - 12; x.x1 += box[0] - 12; x.y0 += box[1] - 12; x.y1 += box[1] - 12; });
      onRead = null;
      const where = x => page.grid.find((x.x0 + x.x1) / 2, (x.y0 + x.y1) / 2), cells = page.grid.cells; ws.forEach(x => { x.k = where(x); });
      if (cells.length > 6) { halt(); return { W: page.W, H: page.H, words: await again(w, page, ws, where, step), cells, turn }; }
      // niente tabella (per esempio la pagina delle note): le righe intere si leggono meglio come testo normale
      await w.setParameters({ tessedit_pageseg_mode: "4" }); step(0.98, "Ricontrollo"); halt();
      const text = wordsOf(await w.recognize(page.canvas, {}, { blocks: true }), -1); await w.setParameters({ tessedit_pageseg_mode: "11" });
      return { W: page.W, H: page.H, words: ws, cells, turn, text };
    } finally { onRead = null; }
  }

  /* ---------------- 2. Dalla posizione delle parole alla tabella ---------------- */
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  // Retta y = a + b·x (minimi quadrati), per le righe un po' storte
  function fit(pts) {
    const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n, d = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
    const b = d ? pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / d : 0;
    return x => my + b * (x - mx);
  }
  // Righe di testo dentro una cella
  function toLines(ws, h) {
    const rows = [];
    ws.slice().sort((a, b) => a.cy - b.cy).forEach(w => { const r = rows.find(r => Math.abs(r.cy - w.cy) < h * 0.55); if (r) { r.w.push(w); r.cy = r.w.reduce((s, x) => s + x.cy, 0) / r.w.length; } else rows.push({ cy: w.cy, w: [w] }); });
    return rows.map(r => ({ cy: r.cy, w: r.w.sort((a, b) => a.x0 - b.x0) })).map(r => ({ cy: r.cy, w: r.w, t: r.w.map(w => w.t).join(" ") }));
  }
  // Una riga che attraversa più colonne (primo, secondo, contorno) si spezza dove c'è un grande spazio
  const pieces = (lines, gap) => lines.flatMap(l => { const out = []; l.w.forEach((w, i) => { if (!i || w.x0 - l.w[i - 1].x1 > gap) out.push([]); out[out.length - 1].push(w); }); return out.map(ws => ({ cy: l.cy, w: ws, x0: ws[0].x0, x1: ws[ws.length - 1].x1, cx: (ws[0].x0 + ws[ws.length - 1].x1) / 2, t: ws.map(w => w.t).join(" ") })); });
  // Se la tabella non si capisce: gruppi di righe vicine, da assegnare a mano al giorno giusto
  function blocks(ws, h) {
    const out = [];
    pieces(toLines(ws, h), h * 2.2).sort((a, b) => a.cy - b.cy).forEach(l => {
      const g = out.find(g => { const q = g[g.length - 1]; return !g.end && l.cy - q.cy < h * 2.3 && Math.abs(l.x0 - g[0].x0) < h * 2; });
      if (g) g.push(l); else out.push([l]);
      if (/^frutta/.test(norm(l.t))) (g || out[out.length - 1]).end = true;
    });
    return out.map(g => cellText(g)).filter(g => g.length > 1 || (g[0] && dish(g[0]).ids.length));
  }
  // Via numeri degli allergeni, asterischi, segni persi; tutto maiuscolo → normale
  function tidy(t) {
    t = String(t).replace(/\([\d\s,.\-–;/]*\)?/g, " ").replace(/(\D|^)\d{1,2}(\s*[,.\-–;]\s*\d{1,2})+\b/g, "$1 ").replace(/[*|_~^°ª"“”«»®©=<>{}\[\]\\]/g, " ")
      .replace(/\b\d{1,2}[\d,.]*\s*[?;'’]?\s*$/g, "").replace(/\?+\s*$/, "").replace(/([a-zà-ù])\d(,\d+)*\b/gi, "$1").replace(/\s+/g, " ").replace(/^[\s.,;:'’\-–/]+|[\s,;:'’\-–/]+$/g, "").replace(/\s+\.$/, "").replace(/\s*\b\d{1,2}\)|\s+[()]+(?=\s|$)/g, "").trim();
    const L = t.replace(/[^a-zà-ùA-ZÀ-Ù]/g, "");
    if (L.length > 3 && L.replace(/[^A-ZÀ-Ù]/g, "").length > L.length * 0.6) t = t.toLowerCase();
    t = t.replace(/\bNA\b/g, "").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const junk = t => letters(t).length < 3 || /^piatto unico\W*$/.test(norm(t)) || /^(allergen|prodott|menu|settiman|stagion[ei]? (invern|estiv)|in vigore|si informa|legenda|n\.?b\b)|allegat|\breg\.? ue|pietanz|indicano|asterisc|allergen|\bbiologic|surgelat|ingredient|variazion|contenent/.test(norm(t));
  // Errori di lettura facili da correggere: «Hrutta stagone metà mattina», «Zicchine», «all'oho»
  function mend(t) {
    if (/^.{0,24}met[aà] mattina$/i.test(t)) return "Frutta di stagione a metà mattina";
    // una parola spezzata in due: «pom oro» → pomodoro
    t = t.replace(/([a-zà-ù]{3,}) ([a-zà-ù]{3,})/gi, (all, a, b) => { const x = norm(a), y = norm(b); if (VSET.has(x) || VSET.has(y)) return all; const v = VOC.find(v => v.length > 6 && v.slice(0, 3) === x.slice(0, 3) && v.slice(-2) === y.slice(-2) && near(x + y, v, 2)); return v ? (a[0] === a[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v) : all; });
    t = t.replace(/^[B-DF-HJ-Zb-df-hj-z]\s+(?=[a-zà-ù]{4})/, "").replace(/^[a-z'‘]?rutta\b/i, "Frutta").replace(/all'o[lh]+[oi]+o?\b/gi, "all'olio").replace(/[a-zà-ù]{5,}/gi, w => { const n = norm(w), f = fix(n); return f === n ? w : w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? f[0].toUpperCase() + f.slice(1) : f; });
    // pezzetti di parola rimasti in fondo («Asiago dan», «con pu»)
    const k = t.split(" "); while (k.length > 1 && letters(k[k.length - 1]).length < 4 && !/^(evo|the|te|bio|uva|dop|igp|e|o|di|con|al|in|ai|del|alla|da|a|su)$/.test(norm(k[k.length - 1]))) k.pop();
    t = k.join(" "); return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function cellText(lines) {
    const out = [];
    lines.forEach(l => {
      if (l.alt != null) { out.push("\u0001" + l.alt); return; }
      const t = mend(tidy(l.t));
      if (junk(t)) return;
      // «o pasta al ragù», «con crostini»: continua la riga sopra
      if (out.length && out[out.length - 1][0] !== "\u0001" && /^(o|e|ed|con|di|in|al|alla|allo|all'|del|della|agli|ai|su)\b/i.test(t) ) out[out.length - 1] += " " + t.charAt(0).toLowerCase() + t.slice(1); else out.push(t);
    });
    return out;
  }
  const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const SNACK = /^(merend[ae]|spuntin[oi]|pomeriggi?o)$/;
  /* cells = caselle trovate nella foto. Si prova prima con quelle; se la tabella non ha righe stampate si usa la posizione delle parole.
     Restituisce anche groups: le sigle dei gruppi quando nel foglio ci sono piatti diversi (I infanzia, N nido, P primavera). */
  function layout(ws, W, H, cells) {
    const old = byPlace(ws, W, H); let r = old;
    if (cells && cells.length > 6) {
      const c = byCells(ws, cells);
      const worth = x => (x ? x.weeks.reduce((s, w) => s + w.days.reduce((t, d) => t + (d.closed ? 1 : Math.min(4, d.pranzo.filter(v => dish(v).ids.length).length)) - 0.5 * d.pranzo.filter(v => !dish(v).ids.length).length, 0), 0) : -1);
      if (c && worth(c) >= worth(old) * 0.8) { r = c; r.month = old.month; }
    }
    variants(r);
    return r;
  }
  function byPlace(ws, W, H) {
    ws = ws.map(w => Object.assign({ cx: (w.x0 + w.x1) / 2, cy: (w.y0 + w.y1) / 2, h: w.y1 - w.y0 }, w));
    const h = med(ws.filter(w => letters(w.t).length > 3).map(w => w.h)) || H / 60, lh = h * 1.5;
    const days = ws.map(w => ({ w, d: dayOf(w.t) })).filter(x => x.d >= 0);
    // intestazioni affiancate (giorni in colonna) oppure incolonnate (giorni in riga)
    const across = []; days.slice().sort((a, b) => a.w.cy - b.w.cy).forEach(x => {
      const g = across.find(g => g.every(y => y.d !== x.d && (y.d < x.d) === (y.w.cx < x.w.cx) && Math.abs(y.w.cy - x.w.cy) < Math.max(lh * 1.6, Math.abs(y.w.cx - x.w.cx) * 0.06))); if (g) g.push(x); else across.push([x]); });
    const down = []; days.slice().sort((a, b) => a.w.cy - b.w.cy).forEach(x => {
      const g = down.length && down[down.length - 1]; if (g && x.d > g[g.length - 1].d && Math.abs(g[g.length - 1].w.x0 - x.w.x0) < W * 0.08) g.push(x); else down.push([x]); });
    const heads = across.filter(g => g.length >= 2), cols = Math.max(0, ...heads.map(g => g.length)), rows = Math.max(0, ...down.map(g => g.length));
    let r = null;
    if (cols >= 2 && cols >= rows) r = byColumns(ws, heads, lh, W, H);
    else if (rows >= 2) r = byRows(ws, down.filter(g => g.length >= 2), lh, W, H);
    r = r || { weeks: [], mode: "nessuna", blocks: blocks(ws, h) };
    r.month = ws.map(w => MONTHS.findIndex(m => letters(w.t).length > 4 && near(letters(w.t), m, 1))).find(i => i >= 0);
    return r;
  }
  /* --- Tabella con le caselle --- */
  const isWeek = t => { const l = letters(t); return l.length >= 7 && near(l.slice(0, 9), "settimana", 2); };
  function byCells(ws, cells) {
    ws = ws.map(w => Object.assign({ cx: (w.x0 + w.x1) / 2, cy: (w.y0 + w.y1) / 2, h: w.y1 - w.y0 }, w));
    const h = med(ws.filter(w => letters(w.t).length > 3).map(w => w.h)) || 20;
    const cs = cells.map((c, i) => { const w = ws.filter(x => x.k === i), lines = toLines(w, h), days = [...new Set(w.map(x => dayOf(x.t)).filter(d => d >= 0))]; return Object.assign({ i, w, lines, t: lines.map(l => l.t).join(" "), days, day: days.length === 1 && w.length <= 5 ? days[0] : -1, cx: (c.x0 + c.x1) / 2, cy: (c.y0 + c.y1) / 2 }, c); });
    if (cs.some(c => c.days.length > 2 && c.w.length > 25)) return null;       // righe mancanti: le caselle si sono fuse
    // giorni scritti fuori dalla tabella, o in una riga sola senza divisioni: ognuno sta sopra (o a sinistra) della casella più vicina
    const wide = c => !c || c.days.length > 2, real = cs.slice(), inside = (a, b) => a.x0 <= b.x0 && a.x1 >= b.x1 && a.y0 <= b.y0 && a.y1 >= b.y1;
    ws.forEach(w => {
      const d = dayOf(w.t); if (d < 0 || !wide(cs[w.k])) return;
      const v = { i: cs.length, w: [w], lines: [{ cy: w.cy, w: [w], t: w.t }], t: w.t, days: [d], day: d, l: -1, u: -1, x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, cx: w.cx, cy: w.cy }; cs.push(v);
      const open = (x, k) => x[k] < 0 || wide(cs[x[k]]) || inside(cs[x[k]], x) || cs[x[k]].days.length === 1 && cs[x[k]].w[0].k < 0;
      const below = real.filter(x => !wide(x) && open(x, "u") && w.cx > x.x0 && w.cx < x.x1 && x.y0 > w.cy - h).sort((a, b) => a.y0 - b.y0)[0], right = real.filter(x => !wide(x) && open(x, "l") && w.cy > x.y0 && w.cy < x.y1 && x.x0 > w.cx).sort((a, b) => a.x0 - b.x0)[0];
      if (below && !real.some(x => x !== below && inside(below, x))) below.u = v.i;
      if (right && !real.some(x => x !== right && inside(right, x))) right.l = v.i;
    });
    cs.forEach(c => { if (c.days.length > 2) c.w = []; });
    const best = [solve(cs, h, "u", "l"), solve(cs, h, "l", "u")].filter(Boolean).sort((a, b) => b.n - a.n)[0];
    return best ? done(best.weeks, "caselle") : null;
  }
  // dir = dove stanno i giorni (u sopra, l a sinistra), side = dove stanno settimane o portate
  function solve(cs, h, dir, side) {
    const chain = (c, k) => { const out = [], seen = new Set([c.i]); let q = c[k]; while (q >= 0 && !seen.has(q) && out.length < 60) { seen.add(q); out.push(cs[q]); q = cs[q][k]; } return out; };
    const day = new Map(cs.filter(c => c.day >= 0).map(c => [c.i, c.day])), size = c => (dir === "u" ? c.y1 - c.y0 : c.x1 - c.x0);
    // un'intestazione non letta sta fra due che si leggono
    for (let n = 0; n < 4; n++) cs.forEach(c => {
      if (day.has(c.i) || c.w.length > 3) return;
      const p = c[side], a = day.get(p); if (a !== undefined && a < 4 && Math.abs(size(c) - size(cs[p])) < size(c) * 0.5) { day.set(c.i, a + 1); return; }
      const q = cs.find(x => x[side] === c.i && day.has(x.i)); if (q && day.get(q.i) > 0 && Math.abs(size(c) - size(q)) < size(c) * 0.5) day.set(c.i, day.get(q.i) - 1);
    });
    if (new Set(day.values()).size < 4) return null;
    const rank = {}; [...day.keys()].sort((a, b) => (dir === "u" ? cs[a].cy - cs[b].cy : cs[a].cx - cs[b].cx) || a - b).forEach(i => { const d = day.get(i); (rank[d] = rank[d] || []).push(i); });
    const body = [], names = new Set();
    cs.forEach(c => {
      if (day.has(c.i) || !c.w.length) return;
      const up = chain(c, dir), head = up.find(x => day.has(x.i)); if (!head) { names.add(c.i); return; }
      const lab = chain(c, side).filter(x => !day.has(x.i) && !chain(x, dir).some(y => day.has(y.i)));
      body.push({ c, d: day.get(head.i), rank: rank[day.get(head.i)].indexOf(head.i), up: up.slice(0, up.indexOf(head) + 1), lab });
    });
    if (body.length < 5) return null;
    // una colonna senza intestazione leggibile: è il giorno dopo quella che ha a fianco
    for (let n = 0; n < 2; n++) cs.forEach(c => {
      if (!names.has(c.i)) return; const p = body.find(x => x.c.i === c[side]); if (!p || p.d > 3) return;
      names.delete(c.i); body.push({ c, d: p.d + 1, rank: p.rank, up: [], lab: p.lab });
    });
    // titolo della settimana: a lato di ogni casella, oppure sopra i giorni
    const wkOf = x => x.lab.find(c => c.w.some(w => isWeek(w.t))) || x.lab.find(c => c.w.length <= 3 && c.w.some(w => numOf(w.t) && letters(w.t).length > 3)), any = body.some(wkOf), number = c => { const v = c.w.map(w => numOf(w.t)).find(Boolean); return v || 0; };
    body.forEach(x => { const k = wkOf(x) || (any ? x.lab[x.lab.length - 1] : null); x.key = k ? "c" + k.i : "h" + x.rank; x.n = k ? number(k) : 0; x.pos = k ? (dir === "u" ? k.cy : k.cx) : x.rank; });
    if (!any && dir === "u") {
      // calendario con le date: ogni numero dice il lunedì della sua settimana
      const nums = []; body.forEach(x => { const w = x.c.w.find(w => /^\W{0,2}([1-9]|[12]\d|3[01])\W{0,2}$/.test(w.t)); if (w) nums.push({ x, mon: Number(w.t.replace(/\D/g, "")) - x.d }); });
      const vote = {}; nums.forEach(v => { const k = ((v.mon % 7) + 7) % 7; vote[k] = (vote[k] || 0) + 1; });
      const k = Object.keys(vote).sort((a, b) => vote[b] - vote[a])[0];
      if (k && vote[k] >= 5 && vote[k] >= nums.length * 0.6) {
        const ok = new Map(nums.filter(v => String(((v.mon % 7) + 7) % 7) === k).map(v => [v.x.c.i, v.mon]));
        body.forEach(x => { const src = [x.c].concat(x.up, chain(x.c, side), cs.filter(y => y[side] === x.c.i)).find(c => ok.has(c.i)); if (src) { x.date = ok.get(src.i); x.key = "d" + x.date; x.pos = x.date; } });
      } else {
        // niente titoli né date: una settimana nuova comincia dove almeno tre giorni hanno un primo piatto
        const rows = []; body.filter(x => FIRST.test(norm(x.c.t))).sort((a, b) => a.c.y0 - b.c.y0).forEach(x => { const r = rows[rows.length - 1]; if (r && x.c.y0 - r[0].c.y0 < (r[0].c.y1 - r[0].c.y0) * 0.6) r.push(x); else rows.push([x]); });
        const tops = rows.filter(r => new Set(r.map(x => x.d)).size >= 3).map(r => Math.min(...r.map(x => x.c.y0)) - h);
        if (tops.length > 1) body.forEach(x => { const i = Math.max(0, tops.filter(y => x.c.y0 >= y).length - 1); x.key += "/" + i; x.pos += i / 100; });
      }
    }
    const isSnack = x => x.lab.concat(x.up).some(c => c.w.length <= 6 && c.w.some(w => SNACK.test(letters(w.t)))), isDinner = x => x.lab.concat(x.up).some(c => c.w.length <= 2 && c.w.some(w => letters(w.t) === "cena"));
    const map = new Map(); body.filter(x => !isDinner(x)).forEach(x => { if (!map.has(x.key)) map.set(x.key, { n: x.n, pos: x.pos, date: x.date, days: DAYS.map(() => []) }); map.get(x.key).days[x.d].push(x); });
    const list = [...map.values()].sort((a, b) => a.pos - b.pos);
    if (list[0] && list[0].date == null && list[1] && list[1].date != null) list[0].date = list[1].date - 7;
    const many = med(list.flatMap(w => w.days.map(d => d.filter(x => !isSnack(x)).length)).filter(Boolean)) >= 2;
    const weeks = list.map(w => ({ n: w.n, date: w.date, days: w.days.map(xs => {
      const r = { pranzo: [], merenda: [] };
      xs.sort((a, b) => (dir === "u" ? a.c.cy - b.c.cy : a.c.cx - b.c.cx)).forEach(x => {
        const lines = x.c.lines.map(l => ({ cy: l.cy, w: l.w, t: x.date != null ? l.t.replace(/^\W{0,2}\d{1,2}(?=\s|$)/, "") : l.t }));
        if (isSnack(x)) { r.merenda.push(...cellText(many ? wrap(lines, x.c) : lines)); return; }
        const m = meals(many ? wrap(lines, x.c) : lines, [], [], h * 1.5, many); r.pranzo.push(...m.pranzo.map(t => (t[0] === "" ? "" + (Number(t.slice(1)) + (r.alts || []).length) : t))); r.merenda.push(...m.merenda); if (m.alts) r.alts = (r.alts || []).concat(m.alts);
      });
      return r;
    }) }));
    return { weeks, n: new Set(body.map(x => x.key + x.d)).size };
  }
  /* Una casella per portata: le righe sono lo stesso piatto andato a capo. Resta separato quello che comincia con la maiuscola
     quando sopra c'era ancora posto, e le varianti («I: … P: …»). */
  function wrap(lines, c) {
    const out = [];
    lines.forEach((l, i) => {
      const p = i && lines[i - 1], first = l.w[0], room = p && (c.x1 - c.x0) * 0.94 - (p.w[p.w.length - 1].x1 - p.w[0].x0) - (first.x1 - first.x0), upper = /^\W*[A-ZÀ-Ù][a-zà-ù]/.test(l.t);
      if (!p || MARK.test(l.t) || LONE.test(p.t) || (upper && room > 0 && !/\b(e|o|con|di|al|alla|in|ai|del|della)\W*$/i.test(p.t))) out.push({ cy: l.cy, t: l.t }); else out[out.length - 1].t += " " + l.t;
    });
    return out;
  }
  /* --- Piatti diversi per gruppo: «I: mozzarella   N P: ricotta» (infanzia; nido e primavera) ---
     La lettera da sola in fondo a una riga appartiene alla variante dopo. Fra le varianti si tiene quella del nido. */
  const MARK = /^\W{0,2}([INP]\s?[.:;]|[A-Z1l|]\s?[:;])(?=\s*\S)/, LONE = /\s([INP])\s*$/;
  function split1(list) {
    const parts = [];
    list.join("\n").replace(/(^|\s)([A-Z1l|])\s?([:;.])\s*/g, (all, sp, g, dot) => (dot === "." && !/[INP]/.test(g) ? all : "\n\u0002" + (/[1l|]/.test(g) ? "I" : g))).split("\n").forEach(l => {
      if (l[0] === "\u0002") parts.push({ who: [l[1]], t: l.slice(2) });
      else if (l.trim()) { const p = parts[parts.length - 1]; if (!p) parts.push({ who: [], t: l }); else if (LONE.test(p.t)) parts.push({ who: [], t: l }); else p.t += "\n" + l; }
    });
    if (parts.length < 2) return null;
    // la lettera da sola in fondo passa alla variante dopo; la prima senza sigla è quella della scuola dell'infanzia
    parts.forEach((p, i) => { const e = p.t.match(LONE); if (e && parts[i + 1]) { parts[i + 1].who.unshift(e[1]); p.t = p.t.slice(0, e.index); } });
    if (!parts[0].who.length) parts[0].who.push("I");
    const who = parts.flatMap(p => p.who);
    return parts.every(p => p.who.length) && new Set(who).size === who.length ? parts : null;
  }
  const pickGroup = who => ["N", "P"].find(g => who.includes(g)) || who[who.length - 1];
  function variants(r) {
    const days = r.weeks.flatMap(w => w.days).filter(d => d.alts), all = [...new Set(days.flatMap(d => d.alts.flatMap(a => Object.keys(a))))].sort();
    if (!all.length) return;
    r.groups = all; r.group = pickGroup(all);
    days.forEach(d => d.alts.forEach(a => { const own = a[pickGroup(Object.keys(a))]; all.forEach(g => { if (a[g] === undefined) a[g] = own; }); }));   // una sigla non letta: vale la variante più vicina al nido
    days.forEach(d => { d.pranzo = d.pranzo.map(t => (t[0] === "" ? (d.alts[Number(t.slice(1))] || {})[r.group] || "" : t)).filter(Boolean); });
  }

  // Etichette «1ª settimana», «SETTIMANA 2», «SECONDA»: numero e posizione
  function weekLabels(ws, lh) {
    const out = [];
    ws.forEach(w => {
      const t = letters(w.t);
      if (t.length >= 7 && near(t.slice(0, 9), "settimana", 2)) {
        const by = ws.map(x => ({ x, n: x !== w ? numOf(x.t) : 0 })).filter(v => v.n && Math.abs(v.x.cy - w.cy) < lh * 2.2 && Math.abs(v.x.cx - w.cx) < (w.x1 - w.x0) * 1.6).sort((a, b) => Math.hypot(a.x.cx - w.cx, a.x.cy - w.cy) - Math.hypot(b.x.cx - w.cx, b.x.cy - w.cy))[0];
        out.push({ n: by ? by.n : 0, cx: by ? (w.cx + by.x.cx) / 2 : w.cx, cy: w.cy });
      }
    });
    return out;
  }
  const inOrder = labels => labels.slice().sort((a, b) => a.cy - b.cy);
  function byColumns(ws, heads, lh, W, H) {
    heads = heads.sort((a, b) => a[0].w.cy - b[0].w.cy).filter((g, i, all) => !i || g[0].w.cy - all[i - 1][0].w.cy > lh * 2.5);
    const best = heads.slice().sort((a, b) => b.length - a.length)[0], ruler = fit(best.map(x => [x.d, x.w.cx])), unit = Math.abs(ruler(1) - ruler(0));
    heads = heads.filter(g => g.every(x => Math.abs(ruler(x.d) - x.w.cx) < unit * 0.4));      // parole lette per sbaglio come giorni
    const pts = heads.flat().map(x => [x.d, x.w.cx]), line = fit(pts), cx = DAYS.map((_, d) => { const v = pts.filter(p => p[0] === d).map(p => p[1]); return v.length ? med(v) : line(d); });
    for (let d = 1; d < 5; d++) if (cx[d] <= cx[d - 1]) return null;
    const step = (cx[4] - cx[0]) / 4, edge = [cx[0] - step / 2]; for (let d = 1; d < 5; d++) edge.push((cx[d - 1] + cx[d]) / 2); edge.push(cx[4] + step * 0.62);
    // ogni settimana comincia sotto la sua riga di intestazione; con una riga sola si usano le etichette a sinistra
    const slope = heads.map(g => fit(g.map(x => [x.w.cx, x.w.cy]))), left = ws.filter(w => w.cx < edge[0]);
    // «SETTIMANA» da sola a sinistra è l'inizio di una riga di intestazione, anche se i giorni non si leggono
    const extra = left.filter(w => /^sett/.test(letters(w.t)) && near(letters(w.t), "settimana", 2) && !ws.some(x => x !== w && numOf(x.t) && Math.abs(x.cy - w.cy) < lh * 0.6 && Math.abs(x.cx - w.cx) < step)
      && w.cy > slope[0](w.cx) + lh * 2 && !slope.some(f => Math.abs(f(w.cx) - w.cy) < lh * 2)).map(w => { const near0 = slope.slice().sort((a, b) => Math.abs(a(w.cx) - w.cy) - Math.abs(b(w.cx) - w.cy))[0], dy = w.cy - near0(w.cx); return x => near0(x) + dy; });
    const all0 = slope.concat(extra).sort((a, b) => a(cx[0]) - b(cx[0]));
    let tops = all0.map(f => x => f(x) + lh * 0.45), nums = all0.map(() => 0);
    const ords = left.map(w => ({ n: numOf(w.t), cx: w.cx, cy: w.cy })).filter(l => l.n && l.cy > tops[0](l.cx) - lh).sort((a, b) => a.cy - b.cy).filter((l, i, a) => !i || l.n > a[i - 1].n);
    const body = ws.filter(w => w.cx > edge[0] && w.cx < edge[5] && w.cy > tops[0](w.cx) && dayOf(w.t) < 0);
    if (tops.length === 1 || ords.length > tops.length) {
      const ys = toLines(body, lh / 1.5).map(l => l.cy).sort((a, b) => a - b);
      let lab = inOrder(weekLabels(ws, lh).filter(l => l.cy > tops[0](l.cx) + lh * 0.2)).filter((l, i, all) => !i || l.cy - all[i - 1].cy > lh * 2.5);
      if (lab.length < 2 || ords.length > lab.length) lab = inOrder(left.map(w => ({ n: numOf(w.t), cx: w.cx, cy: w.cy })).filter(l => l.n && l.cy > tops[0](l.cx))).filter((l, i, all) => !i || (l.n > all[i - 1].n && l.cy - all[i - 1].cy > lh * 2.5));
      if (lab.length < 2) {
        lab = monthRows(body, edge, lh) || firstRows(body, edge, lh) || lab;
        const y0 = Math.min(...body.filter(w => letters(w.t).length > 3).map(w => w.cy));       // prima settimana del mese con i numeri non letti
        if (lab[0] && lab[0].date != null && lab[0].date > 7 - 4 && lab[0].cy - y0 > lh * 2.5) lab.unshift({ n: 0, cx: 0, cy: y0, date: lab[0].date - 7 });
      }
      if (lab.length >= 2) {
        const base = tops[0], cuts = lab[0].date != null || lab[0].first ? lab.slice(1).map(l => l.cy - lh * 0.7) : split(lab.map(l => l.cy), ys, lh);
        tops = lab.map((l, i) => (i ? () => cuts[i - 1] : base)); nums = lab.map(l => l.n);
        if (lab[0].date != null) nums.dates = lab.map(l => l.date);
      }
    } else { const lab = weekLabels(left, lh); nums = tops.map((f, i) => { const l = left.find(w => numOf(w.t) && w.cy > f(w.cx) - lh * 2 && (!tops[i + 1] || w.cy < tops[i + 1](w.cx) - lh)); return l ? numOf(l.t) : 0; }); if (!nums.some(Boolean) && lab.length === tops.length) nums = lab.map(l => l.n); }
    const end = bottom(body, tops[tops.length - 1], lh, H);
    const weeks = tops.map((top, i) => {
      const next = tops[i + 1] || (() => end), snack = left.filter(w => SNACK.test(letters(w.t)) && w.cy > top(w.cx) && w.cy < next(w.cx)).map(w => w.cy);
      const other = left.filter(w => /^(primo|secondo|contorno|pranzo|frutta|cena)$/.test(letters(w.t)) && w.cy > top(w.cx) && w.cy < next(w.cx)).map(w => w.cy);
      return { n: nums[i], date: nums.dates && nums.dates[i], days: DAYS.map((_, d) => {
        const cell = body.filter(w => w.cx >= edge[d] && w.cx < edge[d + 1] && w.cy > top(w.cx) && w.cy < next(w.cx) - lh * 0.45);
        return meals(toLines(cell, lh / 1.5), snack, other, lh);
      }) };
    });
    return done(weeks, "colonne");
  }
  // Calendario del mese: i numeri dei giorni separano le settimane. Ogni numero dice la data del suo lunedì; valgono quelli d'accordo fra loro.
  function monthRows(body, edge, lh) {
    const nums = body.filter(w => /^\W{0,2}([1-9]|[12]\d|3[01])\W{0,2}$/.test(w.t)).map(w => ({ w, mon: Number(w.t.replace(/\D/g, "")) - edge.findIndex((e, i) => w.cx >= e && w.cx < edge[i + 1]) }));
    const vote = {}; nums.forEach(x => { const k = ((x.mon % 7) + 7) % 7; vote[k] = (vote[k] || 0) + 1; });
    const k = Object.keys(vote).sort((a, b) => vote[b] - vote[a])[0], rows = {};
    if (!k || vote[k] < 5 || vote[k] < nums.length * 0.6) return null;
    nums.filter(x => String(((x.mon % 7) + 7) % 7) === k).forEach(x => (rows[x.mon] = rows[x.mon] || []).push(x.w));
    const lab = Object.keys(rows).map(Number).sort((a, b) => a - b).map(m => ({ n: 0, cy: Math.min(...rows[m].map(w => w.cy)), cx: 0, date: m }));
    return lab.length >= 2 && lab.every((l, i) => !i || l.cy > lab[i - 1].cy + lh) ? lab : null;
  }
  // Settimane una sotto l'altra senza titolo né date: ognuna comincia dove almeno tre giorni hanno un primo piatto alla stessa altezza
  const FIRST = /^\W{0,3}(past|ris[oi]|gnocc|minestr|zupp|vellut|passat|crem|polent|lasagn|orzo|farro|cous|ravioli|tortell|spaghett|penne|fusill|pizza|semolin)/;
  function firstRows(body, edge, lh) {
    const hits = [];
    DAYS.forEach((_, d) => toLines(body.filter(w => w.cx >= edge[d] && w.cx < edge[d + 1]), lh / 1.5).forEach(l => { if (FIRST.test(norm(l.t))) hits.push({ d, y: l.cy }); }));
    const rows = []; hits.sort((a, b) => a.y - b.y).forEach(x => { const r = rows[rows.length - 1]; if (r && x.y - r[0].y < lh * 2.5) r.push(x); else rows.push([x]); });
    const lab = rows.filter(r => new Set(r.map(x => x.d)).size >= 3).map(r => ({ n: 0, cx: 0, cy: r[0].y, first: true }));
    return lab.length >= 2 ? lab : null;
  }
  /* Dove finisce una fascia e comincia la successiva: a metà fra due etichette se sono centrate, appena sopra l'etichetta se il testo
     comincia alla sua altezza. Si sceglie la regola che taglia meno righe, poi ci si sposta nello spazio bianco più vicino. */
  function split(labels, ys, lh) {
    const dist = y => Math.min(lh * 1.5, ...ys.map(v => Math.abs(v - y)));
    const mid = labels.slice(1).map((y, i) => (y + labels[i]) / 2), top = labels.slice(1).map(y => y - lh * 0.75);
    const above = ys.filter(y => y < labels[0] - lh * 1.2).length, score = a => a.reduce((s, y) => s + dist(y), 0);
    const pick = above === 0 && score(top) >= score(mid) * 0.8 ? top : mid;
    return pick.map(y => { let best = y, b = -1; for (let k = -12; k <= 12; k++) { const v = y + k * lh / 8, s = dist(v) - Math.abs(k) * lh / 60; if (s > b) { b = s; best = v; } } return best; });
  }
  // Il menu finisce al primo spazio molto più grande del solito o alle note a fondo pagina
  function bottom(body, top, lh, H) {
    const ys = [...new Set(body.filter(w => w.cy > top(w.cx)).map(w => Math.round(w.cy)))].sort((a, b) => a - b);
    const note = body.filter(w => /^(allergen|prodott|biologic|legend|indice|surgelat|gelo$|informa)/.test(letters(w.t)) && w.cy > top(w.cx) + lh * 5).map(w => w.cy).sort((a, b) => a - b)[0];
    for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > lh * 6) return Math.min(note || H, ys[i - 1] + lh * 1.5);
    return note ? note - lh * 0.5 : H;
  }
  function byRows(ws, groups, lh, W, H) {
    const all = groups.flat(), right = Math.max(...all.map(x => x.w.x1)), lab = weekLabels(ws, lh).filter(l => l.cx > right - W * 0.02);
    // più settimane affiancate: colonne sotto «settimana 1, 2, 3…»
    const row = lab.filter(l => Math.abs(l.cy - med(lab.map(x => x.cy))) < lh * 2.5).sort((a, b) => a.cx - b.cx);
    const cols = row.length >= 2 && groups.length === 1 ? row : null, step = cols ? (cols[cols.length - 1].cx - cols[0].cx) / (cols.length - 1) : 0;
    const edge = cols ? [Math.max(right, cols[0].cx - step / 2)].concat(cols.slice(1).map((c, i) => (c.cx + cols[i].cx) / 2), [cols[cols.length - 1].cx + step * 0.62]) : [right, W + 1];
    // una settimana sola con le portate in colonna: dove sta la merenda
    const heads = cols ? [] : ws.filter(w => /^(primo|primi|secondo|secondi|contorn[oi]|frutta|pranzo|merenda|spuntino|pane)$/.test(letters(w.t)) && w.cy < all[0].w.cy - lh * 0.5 && w.cx > right).sort((a, b) => a.cx - b.cx);
    const snackAt = x => { const i = heads.findIndex((w, i) => !heads[i + 1] || x < (w.cx + heads[i + 1].cx) / 2); return i >= 0 && heads.length > 1 && SNACK.test(letters(heads[i].t)); };
    const cell = list => { const ps = pieces(toLines(list, lh / 1.5), cols ? W : lh * 1.6), r = meals(ps.filter(p => !snackAt(p.cx)), [], [], lh); return { pranzo: r.pranzo, merenda: r.merenda.concat(cellText(ps.filter(p => snackAt(p.cx)))) }; };
    const body = ws.filter(w => w.x0 > right - 4 && w.cx < edge[edge.length - 1]), ys = toLines(body, lh / 1.5).map(l => l.cy).sort((a, b) => a - b), weeks = [];
    groups.forEach((g, gi) => {
      const f = fit(g.map(x => [x.d, x.w.cy])), cy = DAYS.map((_, d) => { const x = g.find(v => v.d === d); return x ? x.w.cy : f(d); }), cuts = split(cy, ys, lh), gap = (cy[4] - cy[0]) / 4;
      const topMode = cuts[0] > (cy[0] + cy[1]) / 2 + gap * 0.2, lim = [Math.max(cols ? cols[0].cy + lh * 0.6 : 0, topMode ? cy[0] - lh * 0.8 : cy[0] - gap * 0.62)].concat(cuts, [groups[gi + 1] ? groups[gi + 1][0].w.cy - lh * 0.8 : Math.min(H, topMode ? cy[4] + gap * 1.15 : cy[4] + gap * 0.55)]);
      edge.slice(0, -1).forEach((e, c) => weeks.push({ n: cols ? cols[c].n : 0, days: DAYS.map((_, d) => cell(body.filter(w => w.cx >= e && w.cx < edge[c + 1] && w.cy > lim[d] && w.cy <= lim[d + 1]))) }));
    });
    return done(weeks, "righe");
  }
  // Divide le righe di un giorno fra pranzo e merenda (etichetta a lato, oppure scritta nella cella)
  function meals(lines, snack, other, lh, single) {
    const p = [], m = [], alts = []; let inSnack = false;
    // piatti diversi per gruppo: al loro posto si mette un segno, sostituito alla fine da variants()
    lines = lines.slice();
    const marked = l => MARK.test(l.t) || (single && LONE.test(l.t));
    if (single && lines.length > 1 && lines.some(marked)) lines = lines.length && split1(lines.map(l => l.t)) ? [{ cy: lines[0].cy, t: "I: " + lines[0].t.replace(MARK, "") }].concat(lines.slice(1)) : lines;
    for (let i = 0; i < lines.length; i++) {
      if (!MARK.test(lines[i].t)) continue;
      let e = i; for (let j = i + 1; j < lines.length && j <= i + 5; j++) if (MARK.test(lines[j].t) || (single && LONE.test(lines[j - 1].t))) e = j;
      if (e === i) continue;
      while (e + 1 < lines.length && (single || /\b(e|o|con|di|al|alla|in|ai|del|della)\W*$/i.test(lines[e].t))) e++;
      const parts = split1(lines.slice(i, e + 1).map(l => l.t)); if (!parts) continue;
      const a = {}; parts.forEach(q => { const t = cellText(q.t.split("\n").map(t => ({ t }))).join(" "); q.who.forEach(g => { a[g] = t; }); });
      lines.splice(i, e - i + 1, { cy: lines[i].cy, t: "", alt: alts.length }); alts.push(a);
    }
    lines.forEach(l => {
      if (l.alt != null) { p.push(l); return; }
      const t = norm(l.t), s = snack.find(y => l.cy > y - lh * 1.4 && !other.some(o => o > y && l.cy > o - lh * 0.8));
      if (/^\W*(merenda|spuntino)\b/.test(t)) { inSnack = true; l = { cy: l.cy, t: l.t.replace(/^\W*(merenda|spuntino)\W*/i, "") }; } else if (/^\W*pranzo\b/.test(t)) { inSnack = false; l = { cy: l.cy, t: l.t.replace(/^\W*pranzo\W*/i, "") }; }
      const am = /meta mattina|spuntino|pomeriggio/.test(t);
      (s != null || inSnack || am ? m : p).push(l);
      if (am && p.length >= 2) inSnack = true;                     // dopo il pranzo vengono solo merende
    });
    return { pranzo: cellText(p), merenda: cellText(m), alts: alts.length ? alts : undefined };
  }
  function done(weeks, mode) {
    weeks.forEach(w => w.days.forEach(d => { if (d.pranzo.length && /^(chius|fest[aie]|vacanz|ponte)/.test(norm(d.pranzo[0]))) { d.closed = true; d.pranzo = []; d.merenda = []; } }));
    weeks = weeks.filter((w, i) => w.days.filter(d => d.pranzo.length).length >= (w.date != null ? 1 : 2));
    if (!weeks.length) return null;
    if (weeks.every(w => w.n) && new Set(weeks.map(w => w.n)).size === weeks.length) weeks.sort((a, b) => a.n - b.n);
    return { weeks, mode };
  }
  /* --- La pagina delle note --- pane, merende, elenco delle verdure e della frutta, «ogni mese si riparte dalla prima settimana», sigle dei gruppi */
  function notes(ws) {
    ws = ws.map(w => Object.assign({ cx: (w.x0 + w.x1) / 2, cy: (w.y0 + w.y1) / 2 }, w));
    const h = med(ws.filter(w => letters(w.t).length > 3).map(w => w.y1 - w.y0)) || 20, rows = [];
    toLines(ws, h * 1.4).forEach(l => { const p = rows[rows.length - 1]; if (p && /(,|\b(e|o|di|con|del|della))\s*$/i.test(p)) rows[rows.length - 1] = p + " " + l.t; else rows.push(l.t); });
    return notesOf(rows);
  }
  function notesOf(rows) {
    const r = { bread: false, month: false, list: [], morning: "", afternoon: "", names: {} }; let hit = 0;
    const foodsIn = t => dish(t.replace(/([a-zà-ù]),(?=[a-zà-ù])/gi, "$1, ")).ids;
    rows.forEach(row => {
      const t = norm(row), after = row.replace(/^[^:]*?(mattina|pomeriggio)[^:,]*?\s*[:]?\s*(?=[a-z])/i, "").replace(/^\W+/, "");
      if (/(ogni|tutti i) (pasto|pranzo|pasti|pranzi)\b.*\bpane\b|\bpane\b.*(ogni|tutti i) (pasto|pranzo|pasti|pranzi)/.test(t)) { r.bread = true; hit++; }
      if (/(mese successivo|ogni mese|mese dopo).*(prima|1).{0,3}settimana/.test(t)) { r.month = true; hit++; }
      if (/^\W*verdur\w* (cott|crud|di stagione)/.test(t) && /[:,]/.test(row)) { r.list.push(...foodsIn(row.replace(/^[^:]*:/, ""))); hit++; }
      if (/meta mattina/.test(t)) { r.morning = after; r.list.push(...foodsIn(after.replace(/^frutta[^:]*:/i, ""))); hit++; }
      else if (/(meta )?pomeriggio/.test(t) && /merend|spuntin/.test(t)) { r.afternoon = after; r.rotate = /rotazion|altern/.test(t); hit++; }
      const re = /(?:^|\s)([A-Z1l|])\s?:\s*([^:]+?)(?=\s+[A-Z1l|]\s?:|$)/g; let m, n = {}; while ((m = re.exec(row))) n[/[1l|]/.test(m[1]) ? "I" : m[1]] = m[2].trim();
      if (Object.keys(n).length > 1 && /nido|infanzia|primavera|divezz|lattant|sezione/.test(t)) { Object.assign(r.names, n); hit++; }
    });
    r.list = [...new Set(r.list)].filter(id => { const f = FOODS.find(x => x.id === id); return f && (f.cat === "verdura" || f.cat === "frutta"); });
    return hit >= 2 ? r : null;
  }
  // Testo incollato: «Lunedì: pasta al pomodoro, platessa…», una o più settimane
  function fromText(txt) {
    const weeks = []; let wk = null, day = -1, meal = "pranzo";
    const open = () => { wk = { n: 0, days: DAYS.map(() => ({ pranzo: [], merenda: [] })) }; weeks.push(wk); day = -1; };
    String(txt).split(/\n+/).forEach(row => {
      const t = row.trim().replace(/[\s.,;]+(merenda|spuntino|pranzo)\s*[:\-–]\s*/gi, ", $1: "); if (!t) return;
      const first = t.split(/[\s:.\-–]+/)[0], d = dayOf(first);
      if (/settimana/i.test(t) && d < 0) { const n = t.split(/\s+/).map(numOf).find(Boolean) || 0; if (!wk || wk.days.some(x => x.pranzo.length)) open(); wk.n = n; day = -1; return; }
      let rest = t;
      if (d >= 0) { if (!wk || (d <= day && wk.days[d].pranzo.length)) open(); day = d; meal = "pranzo"; rest = t.slice(first.length).replace(/^[\s:.\-–']+/, ""); }
      if (day < 0 || !rest) return;
      rest.split(/\s*[;,]\s*/).forEach(x => {
        const m = norm(x); if (/^merenda|^spuntino/.test(m)) { meal = "merenda"; x = x.replace(/^\S+\W*/, ""); } else if (/^pranzo/.test(m)) { meal = "pranzo"; x = x.replace(/^\S+\W*/, ""); }
        x = tidy(x); if (x && !junk(x)) wk.days[day][meal].push(x);
      });
    });
    return done(weeks, "testo") || { weeks: [], mode: "nessuna", blocks: [] };
  }

  /* ---------------- 3. Dal nome del piatto ai cibi ---------------- */
  /* Nomi che non sono ingredienti: [regola, cibi, generico, 1 se il tipo di carne non è detto]. «generico» = il tipo è certo, il cibo preciso no (pesce, verdura, frutta). */
  const DISH = [
    [/pesto/, ["frutta-guscio", "parmigiano"]], [/besciamell/, ["grano", "burro"]], [/lasagn|cannellon/, ["grano", "parmigiano"]], [/pizza(?!.*(margherit|mozzarell))(?=.*(pomodoro|rossa|marinar|ricott))/, ["pane", "pomodoro"]], [/pizza(?!(?!.*(margherit|mozzarell)).*(pomodoro|rossa|marinar|ricott))/, ["pane", "pomodoro", "mozzarella"]], [/cappucci[oa]/, ["verza"]], [/focacci/, ["pane"]],
    [/passatell|stracciatell/, ["uovo", "pane", "parmigiano"]], [/tortellin|ravioli|agnolott|cappellett/, ["grano", "uovo"]], [/(gnocch)(?!.*(semolin|roman))/, ["patata", "grano"]],
    [/fusill|penne|spaghett|maccheron|rigaton|farfall|conchigli|tagliatell|sedanin|pipe\b|timball|pasticcio|chiccoris/, ["grano"]], [/orzott/, ["orzo"]], [/cous ?cous/, ["grano"]], [/cracker|fett[ae] biscottat|panin|tramezzin|toast|merendin/, ["pane"]],
    [/biscott|torta|ciambell|plumcake|crostata|muffin|dolce/, ["grano"], "dolce"], [/marmellat|confettur|miele|cioccolat|budin|gelato/, [], "dolce"],
    [/ragu di (mare|pesce)/, ["merluzzo"], "pesce"], [/ragu(?! di (?!carne)| vegetal| veget|.*(lenticch|pisell|legum|verdur|soia))/, ["manzo"], "carne"], [/carn[ei] bianc|pollame/, ["tacchino"], "carne"], [/bruscit|svizzer|hamburger(?!.*(legum|cec|verdur|pesc|pollo|tacchin))|roast ?beef|bresaol|brasat|bistecc|carn[ei] ross/, ["manzo"], "carne"], [/fettin|scaloppin|polpett(?!.*(legum|cec|lenticch|fagiol|verdur|pesc|ricott|pollo|tacchin|melanz|zucchin))|spezzatin(?!.*(pollo|tacchin|soia|maial))/, ["manzo"], "carne", 1], [/^(?!.*(pollo|tacchin|maial|lonza|patat|conigli|faraon|pesce)).*\barrosto/, ["manzo"], "carne", 1],
    [/(?<!brodo di |ragu di )\bcarn[ei]\b(?! (bianc|ross))/, ["manzo"], "carne", 1], [/prosciutt|\bspeck|mortadell|salam|wurstel|salsicc/, ["maiale"], "salumi"], [/\bfesa\b/, ["tacchino"]],
    [/pesce spada|\btonno\b|palombo|verdesca/, ["merluzzo"], "predatore"], [/halibut|limand|sogliol/, ["platessa"]], [/pangasi|persico|rombo|orat|gallinell|cerni/, ["orata"]], [/seppi|totan/, ["molluschi"]], [/(filett|bastoncin|crocchett|polpett|burger|brodo|hamburger).*pesce|\bpesce\b(?! spada)/, ["merluzzo"], "pesce"],
    [/frittat|omelette|\buov|strapazzat/, ["uovo"]], [/legum|farinat|falafel|hummus/, ["ceci"], "legumi"], [/\bsoia\b/, ["tofu"]],
    [/stracchin|crescenz|robiol|primo ?sale|caciott|asiago|fontin|emmental|provolon|scamorz|caprin|casatell|squacqueron|formagg|philadelph|spalmabil/, ["mozzarella"], "formaggio"], [/caprese/, ["mozzarella", "pomodoro"]], [/parmigiana/, ["melanzana", "mozzarella", "pomodoro"]],
    [/\b(al|nel|di) latte\b/, ["burro"], "latticini"], [/^(?!.*\b(al|nel|di) latte\b).*\blatte\b/, ["yogurt"], "latte"], [/frullat[oi] (di|alla) (sola )?frutt|macedoni|\bfrutt|spremut|succh?[oi]\b/, ["mela"], "frutta"], [/insalat|lattug|julienne|verdur|minestron|ortagg|contorn|vegetal|pinzimon/, ["zucchina"], "verdura"], [/zafferan|all'olio|in bianco/, []],
    [/broccolett/, ["broccolo"]], [/\bzucch?ett/, ["zucchina"]], [/\bpure[ae]?\b(?!.*(fagiol|legum|fav|cec|lenticch|zucc|carot|piselli))/, ["patata", "burro"]], [/risott/, ["riso", "parmigiano"]], [/\bfave\b|cicerch|lupin/, ["fagioli"], "legumi"], [/vellutat|crema di verd|passat[oa] di verd|passato vegetal/, ["zucchina"], "verdura"]
  ];
  // Parole da correggere quando la foto è letta male («piatessa» → platessa)
  const VOC = "carote carota zucca patate patata zucchine zucchina finocchi finocchio broccoli cavolfiore cavolfiori fagiolini piselli porro spinaci bietola pomodoro pomodori melanzane peperoni asparagi verza carciofi barbabietola insalata verdura verdure minestrone banana avocado albicocca prugna yogurt fragole melone anguria mandarino arancia polenta miglio quinoa farro pastina pasta semolino risotto gnocchi lasagne tacchino pollo coniglio manzo vitello maiale agnello merluzzo nasello platessa sogliola limanda halibut orata branzino salmone trota pesce frittata uovo lenticchie ceci fagioli legumi ricotta parmigiano mozzarella stracchino crescenza robiola formaggio burro prosciutto polpette arrosto spezzatino frutta stagione biscotti crackers marmellata macedonia pane".split(" ");
  const VSET = new Set(VOC);
  const fix = t => t.replace(/[a-z]{5,}/g, w => (VSET.has(w) ? w : VOC.find(v => v[0] === w[0] && Math.abs(v.length - w.length) <= 1 && near(w, v, v.length > 7 ? 2 : 1) && v.slice(-1) === w.slice(-1)) || w));
  const cache = new Map();
  // → { ids: cibi riconosciuti, gen: tipi generici { pesce: true… }, tags: dolce, salumi, predatore }
  function dish(text) {
    const key = String(text || "");
    if (cache.has(key)) return cache.get(key);
    const ids = new Set(), gen = {}, tags = new Set(), sure = new Set();
    key.split(/[;\n]|,(?!\d)/).forEach(raw => {
      const t = fix(norm(raw)).replace(/\bsenza \w+/g, " ").trim(); if (!t) return;
      const own = FOODS.filter(f => FOOD_KEYS[f.id] && FOOD_KEYS[f.id].test(t.replace(/brodo di (carne|pesce|pollo)/g, "brodo"))).map(f => f.id);
      own.forEach(id => { ids.add(id); sure.add(id); });
      DISH.forEach(([re, list, g, vague]) => {
        if (!re.test(t) || (vague && /carn[ei] (bianc|ross)/.test(t))) return;
        if (g === "dolce" || g === "salumi" || g === "predatore" || g === "latte") tags.add(g);
        const cat = { pesce: ["merluzzo", "platessa", "orata", "salmone", "trota", "molluschi", "crostacei"], predatore: [], carne: ["manzo", "pollo", "tacchino", "coniglio", "maiale", "agnello"], legumi: ["lenticchie", "ceci", "fagioli", "piselli"], formaggio: ["ricotta", "mozzarella"] }[g];
        if (cat && own.some(id => cat.includes(id))) return;                                  // il cibo preciso c'è già
        if ((g === "verdura" || g === "frutta") && own.some(id => id !== "patata" && (FOODS.find(f => f.id === id) || {}).cat === g)) return;
        if (vague) tags.add("carne?");         // «arrosto», «polpette»: bianca o rossa non si sa, si conta come rossa
        list.forEach(id => { if (!ids.has(id) && g && g !== "dolce") gen[id] = g === "predatore" ? "pesce" : g; ids.add(id); if (!g) sure.add(id); });
      });
    });
    sure.forEach(id => { delete gen[id]; });
    const r = { ids: [...ids], gen, tags: [...tags] };
    if (cache.size > 800) cache.clear();
    cache.set(key, r);
    return r;
  }

  window.Nido = { words, close, layout, notes, fromText, dish, tidy, DAYS, _norm: norm };
})();
