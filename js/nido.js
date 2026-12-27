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
  /* Foto → foglio pulito: ombre tolte dividendo per la luce media intorno, righe della tabella cancellate */
  function clean(img, turn) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(2, 3000 / Math.max(iw, ih)), sw = Math.round(iw * k), sh = Math.round(ih * k);
    const c = document.createElement("canvas"), side = turn % 2; c.width = side ? sh : sw; c.height = side ? sw : sh;
    const g = c.getContext("2d", { willReadFrequently: true }), W = c.width, H = c.height;
    g.imageSmoothingQuality = "high"; g.translate(W / 2, H / 2); g.rotate(turn * Math.PI / 2); g.drawImage(img, -sw / 2, -sh / 2, sw, sh); g.setTransform(1, 0, 0, 1, 0, 0);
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
    dropLines(dark, out, W, H, Math.max(W, H) * 0.055);
    for (let i = 0; i < N; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = out[i]; a[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    const t = skew(out, W, H);
    if (Math.abs(t) < 0.002) return c;
    const c2 = document.createElement("canvas"); c2.width = W; c2.height = H;
    const g2 = c2.getContext("2d"); g2.fillStyle = "#fff"; g2.fillRect(0, 0, W, H); g2.imageSmoothingQuality = "high";
    g2.translate(W / 2, H / 2); g2.rotate(-t); g2.drawImage(c, -W / 2, -H / 2);
    return c2;
  }
  // Di quanto è storto il foglio: l'angolo per cui le righe di testo si allineano meglio
  function skew(out, W, H) {
    const px = [], step = Math.max(1, Math.round(W * H / 4e6)); let k = 0;
    for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 2) if (out[y * W + x] < 110 && !(k++ % step)) px.push(x - W / 2, y);
    if (px.length < 400) return 0;
    const score = a => { const t = Math.tan(a), b = new Int32Array(Math.ceil(H / 3) + W); let s = 0; for (let i = 0; i < px.length; i += 2) { const v = ((px[i + 1] - px[i] * t + W / 2) / 3) | 0; if (v >= 0 && v < b.length) b[v]++; } for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return s; };
    let best = 0, bs = 0; const look = (from, to, st) => { for (let a = from; a <= to; a += st) { const v = score(a); if (v > bs) { bs = v; best = a; } } };
    look(-0.2, 0.2, 0.01); const b0 = best; look(b0 - 0.009, b0 + 0.009, 0.0015);
    return best;
  }
  // Gruppi di punti scuri collegati fra loro: quelli molto più grandi di una lettera sono righe, cornici, disegni
  function dropLines(dark, out, W, H, big) {
    const id = new Int32Array(W * H), par = [0]; let n = 0;
    const root = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!dark[i]) continue;
      const l = x && dark[i - 1] ? id[i - 1] : 0, u = y && dark[i - W] ? id[i - W] : 0;
      if (l && u) { const a = root(l), b = root(u); id[i] = a < b ? a : b; if (a !== b) par[a > b ? a : b] = id[i]; } else if (l || u) id[i] = l || u; else { id[i] = ++n; par[n] = n; }
    }
    const x0 = new Int32Array(n + 1).fill(W), x1 = new Int32Array(n + 1), y0 = new Int32Array(n + 1).fill(H), y1 = new Int32Array(n + 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!dark[i]) continue; const r = id[i] = root(id[i]); if (x < x0[r]) x0[r] = x; if (x > x1[r]) x1[r] = x; if (y < y0[r]) y0[r] = y; if (y > y1[r]) y1[r] = y; }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, r = id[i]; if (!r || (x1[r] - x0[r] < big && y1[r] - y0[r] < big)) continue;
      out[i] = 255; if (!dark[i - 1]) out[i - 1] = 255; if (!dark[i + 1]) out[i + 1] = 255; if (!dark[i - W]) out[i - W] = 255; if (!dark[i + W]) out[i + W] = 255;
    }
  }
  async function words(file, o) {
    o = o || {};
    const step = (p, t) => o.onProgress && o.onProgress(p, t);
    step(0.02, "Preparo la foto");
    const img = await loadImage(file), base = new URL(".", location.href.split("#")[0]).href, lib0 = loadLib();
    await new Promise(r => setTimeout(r, 30));
    const canvas = clean(img, o.turn || 0), T = await lib0;
    step(0.12, "Carico la lettura (solo la prima volta serve un po' di più)");
    const w = await T.createWorker("ita", 1, {
      workerPath: base + DIR + "worker.min.js", corePath: base + DIR + (simd() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js"), langPath: base + DIR.slice(0, -1), workerBlobURL: false,
      logger: m => { if (m.status === "recognizing text") step(0.3 + 0.68 * m.progress, "Leggo il menu"); }
    });
    try {
      if (o.stopped && o.stopped()) throw new Error("stop");
      await w.setParameters({ tessedit_pageseg_mode: "11" });
      const r = await w.recognize(canvas, {}, { blocks: true });
      const ws = [];
      (r.data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => l.words.forEach(x => { if (x.confidence > 20 && /[a-z0-9]/i.test(x.text)) ws.push({ t: x.text, c: x.confidence, x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 }); }))));
      return { W: canvas.width, H: canvas.height, words: ws };
    } finally { w.terminate(); }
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
  const junk = t => letters(t).length < 3 || /^(allergen|prodott|menu|settiman|stagion[ei]? (invern|estiv)|in vigore|si informa|legenda|n\.?b\b)|allegat|\breg\.? ue|pietanz|indicano|asterisc|allergen|\bbiologic|surgelat|ingredient|variazion|contenent/.test(norm(t));
  // Errori di lettura facili da correggere: «Hrutta stagone metà mattina», «Zicchine», «all'oho»
  function mend(t) {
    if (/^.{0,24}met[aà] mattina$/i.test(t)) return "Frutta di stagione a metà mattina";
    t = t.replace(/^[a-z'‘]?rutta\b/i, "Frutta").replace(/all'o[lh]+[oi]+o?\b/gi, "all'olio").replace(/[a-zà-ù]{5,}/gi, w => { const n = norm(w), f = fix(n); return f === n ? w : w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? f[0].toUpperCase() + f.slice(1) : f; });
    return t;
  }
  function cellText(lines) {
    const out = [];
    lines.forEach(l => {
      const t = mend(tidy(l.t));
      if (junk(t)) return;
      // «o pasta al ragù», «con crostini»: continua la riga sopra
      if (out.length && /^(o|e|ed|con|di|in|al|alla|allo|all'|del|della|agli|ai|su)\b/i.test(t) ) out[out.length - 1] += " " + t.charAt(0).toLowerCase() + t.slice(1); else out.push(t);
    });
    return out;
  }
  const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const SNACK = /^(merend[ae]|spuntin[oi]|pomeriggi?o)$/;
  function layout(ws, W, H) {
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
  function meals(lines, snack, other, lh) {
    const p = [], m = []; let inSnack = false;
    lines.forEach(l => {
      const t = norm(l.t), s = snack.find(y => l.cy > y - lh * 1.4 && !other.some(o => o > y && l.cy > o - lh * 0.8));
      if (/^\W*(merenda|spuntino)\b/.test(t)) { inSnack = true; l = { cy: l.cy, t: l.t.replace(/^\W*(merenda|spuntino)\W*/i, "") }; } else if (/^\W*pranzo\b/.test(t)) { inSnack = false; l = { cy: l.cy, t: l.t.replace(/^\W*pranzo\W*/i, "") }; }
      const am = /meta mattina|spuntino|pomeriggio/.test(t);
      (s != null || inSnack || am ? m : p).push(l);
      if (am && p.length >= 2) inSnack = true;                     // dopo il pranzo vengono solo merende
    });
    return { pranzo: cellText(p), merenda: cellText(m) };
  }
  function done(weeks, mode) {
    weeks.forEach(w => w.days.forEach(d => { if (/^(chius|fest[aie]|vacanz|ponte)/.test(norm(d.pranzo[0]))) { d.closed = true; d.pranzo = []; d.merenda = []; } }));
    weeks = weeks.filter((w, i) => w.days.filter(d => d.pranzo.length).length >= (w.date != null ? 1 : 2));
    if (!weeks.length) return null;
    if (weeks.every(w => w.n) && new Set(weeks.map(w => w.n)).size === weeks.length) weeks.sort((a, b) => a.n - b.n);
    return { weeks, mode };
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
  /* Nomi che non sono ingredienti: [regola, cibi, generico]. «generico» = il tipo è certo, il cibo preciso no (pesce, verdura, frutta). */
  const DISH = [
    [/pesto/, ["frutta-guscio", "parmigiano"]], [/besciamell/, ["grano", "burro"]], [/lasagn|cannellon/, ["grano", "parmigiano"]], [/pizza/, ["pane", "pomodoro", "mozzarella"]], [/focacci/, ["pane"]],
    [/passatell|stracciatell/, ["uovo", "pane", "parmigiano"]], [/tortellin|ravioli|agnolott|cappellett/, ["grano", "uovo"]], [/(gnocch)(?!.*(semolin|roman))/, ["patata", "grano"]],
    [/fusill|penne|spaghett|maccheron|rigaton|farfall|conchigli|tagliatell|sedanin|pipe\b|timball|pasticcio|chiccoris/, ["grano"]], [/orzott/, ["orzo"]], [/cous ?cous/, ["grano"]], [/cracker|fett[ae] biscottat|panin|tramezzin|toast|merendin/, ["pane"]],
    [/biscott|torta|ciambell|plumcake|crostata|muffin|dolce/, ["grano"], "dolce"], [/marmellat|confettur|miele|cioccolat|budin|gelato/, [], "dolce"],
    [/ragu di (mare|pesce)/, ["merluzzo"], "pesce"], [/ragu(?! di| vegetal| veget|.*(lenticch|pisell|legum|verdur|soia))/, ["manzo"], "carne"], [/bruscit|svizzer|hamburger(?!.*(legum|cec|verdur|pesc|pollo|tacchin))|roast ?beef|bresaol|fettin|scaloppin|brasat|bistecc|polpett(?!.*(legum|cec|lenticch|fagiol|verdur|pesc|ricott|pollo|tacchin|melanz|zucchin))|spezzatin(?!.*(pollo|tacchin|soia|maial))/, ["manzo"], "carne"], [/^(?!.*(pollo|tacchin|maial|lonza|patat|conigli|faraon|pesce)).*\barrosto/, ["manzo"], "carne"],
    [/\bcarne\b/, ["manzo"], "carne"], [/prosciutt|\bspeck|mortadell|salam|wurstel|salsicc/, ["maiale"], "salumi"], [/\bfesa\b/, ["tacchino"]],
    [/pesce spada|\btonno\b|palombo|verdesca/, ["merluzzo"], "predatore"], [/halibut|limand|sogliol/, ["platessa"]], [/pangasi|persico|rombo|orat|gallinell|cerni/, ["orata"]], [/seppi|totan/, ["molluschi"]], [/(filett|bastoncin|crocchett|polpett|burger|brodo|hamburger).*pesce|\bpesce\b(?! spada)/, ["merluzzo"], "pesce"],
    [/frittat|omelette|\buov|strapazzat/, ["uovo"]], [/legum|farinat|falafel|hummus/, ["ceci"], "legumi"], [/\bsoia\b/, ["tofu"]],
    [/stracchin|crescenz|robiol|primo ?sale|caciott|asiago|fontin|emmental|provolon|scamorz|caprin|casatell|squacqueron|formagg|philadelph|spalmabil/, ["mozzarella"], "formaggio"], [/caprese/, ["mozzarella", "pomodoro"]], [/parmigiana/, ["melanzana", "mozzarella", "pomodoro"]],
    [/\blatte\b/, ["yogurt"], "latte"], [/frullat[oi] (di|alla) (sola )?frutt|macedoni|\bfrutt|spremut|succh?[oi]\b/, ["mela"], "frutta"], [/insalat|lattug|julienne|verdur|minestron|ortagg|contorn|vegetal|pinzimon/, ["zucchina"], "verdura"], [/zafferan|all'olio|in bianco/, []],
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
      DISH.forEach(([re, list, g]) => {
        if (!re.test(t)) return;
        if (g === "dolce" || g === "salumi" || g === "predatore" || g === "latte") tags.add(g);
        const cat = { pesce: ["merluzzo", "platessa", "orata", "salmone", "trota", "molluschi", "crostacei"], predatore: [], carne: ["manzo", "pollo", "tacchino", "coniglio", "maiale", "agnello"], legumi: ["lenticchie", "ceci", "fagioli", "piselli"], formaggio: ["ricotta", "mozzarella"] }[g];
        if (cat && own.some(id => cat.includes(id))) return;                                  // il cibo preciso c'è già
        if ((g === "verdura" || g === "frutta") && own.some(id => (FOODS.find(f => f.id === id) || {}).cat === g)) return;
        list.forEach(id => { if (!ids.has(id) && g && g !== "dolce") gen[id] = g === "predatore" ? "pesce" : g; ids.add(id); if (!g) sure.add(id); });
      });
    });
    sure.forEach(id => { delete gen[id]; });
    const r = { ids: [...ids], gen, tags: [...tags] };
    if (cache.size > 800) cache.clear();
    cache.set(key, r);
    return r;
  }

  window.Nido = { words, layout, fromText, dish, tidy, DAYS, _norm: norm };
})();
