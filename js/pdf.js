/* Piccolo generatore di PDF, senza librerie esterne: funziona anche senza connessione.
   Pagine A4 con testo (Helvetica, lettere accentate comprese), riquadri e linee. Le misure sono in punti e la y
   parte dall'alto. Uso: const d = PiccoloPdf({ title }); d.h1("…"); d.p("…"); const bytes = d.bytes(); */
(function () {
  // Larghezze dei caratteri da 32 a 255 (codifica Windows-1252), in millesimi del corpo
  const WIDTHS = {
    r: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
    b: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]
  };
  // Caratteri di Windows-1252 tra 0x80 e 0x9F
  const CP = { "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133, "†": 134, "‡": 135, "ˆ": 136, "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152, "™": 153, "š": 154, "›": 155, "œ": 156, "ž": 158, "Ÿ": 159 };
  const codeOf = ch => {
    const c = ch.codePointAt(0);
    return CP[ch] || (c >= 32 && c < 127) || (c >= 160 && c <= 255) ? CP[ch] || c : 0;
  };
  // Il carattere del PDF non ha le emoji: si tolgono; le lettere straniere diventano quelle di base
  function codes(str) {
    const out = [];
    for (const ch of String(str == null ? "" : str).replace(/[\u2009\u202f\u00a0\t\r\n]/g, " ").normalize("NFC")) {
      const c = codeOf(ch);
      if (c) out.push(c);
      else for (const b of ch.normalize("NFD")) { const k = codeOf(b); if (k) out.push(k); }
    }
    // spazi rimasti al posto delle emoji
    return out.filter((c, i, a) => !(c === 32 && (i === 0 || a[i - 1] === 32)));
  }
  const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
  const n = v => Number(v).toFixed(2).replace(/\.?0+$/, "");

  window.PiccoloPdf = function (opts) {
    const o = Object.assign({ title: "Piccoli Passi", footer: "Piccoli Passi", margin: 42 }, opts || {});
    const W = 595.28, H = 841.89, M = o.margin, pages = [];
    let cur = null;
    const font = bold => (bold ? WIDTHS.b : WIDTHS.r);
    const widthOf = (cs, size, bold) => cs.reduce((s, c) => s + (font(bold)[c - 32] || 556), 0) * size / 1000;
    const d = {
      W, H, M, y: M, inner: W - 2 * M,
      page() { cur = []; pages.push(cur); d.y = M; return d; },
      put(s) { cur.push(s); },
      width: (str, size, bold) => widthOf(codes(str), size, bold),
      // Divide il testo in righe che stanno nella larghezza data
      wrap(str, w, size, bold) {
        const rows = [];
        String(str == null ? "" : str).split("\n").forEach(par => {
          let row = "";
          par.split(/\s+/).filter(Boolean).forEach(word => {
            const tryRow = row ? row + " " + word : word;
            if (d.width(tryRow, size, bold) <= w) { row = tryRow; return; }
            if (row) rows.push(row);
            // una parola più lunga della riga si spezza
            while (d.width(word, size, bold) > w && word.length > 1) {
              let k = word.length - 1;
              while (k > 1 && d.width(word.slice(0, k), size, bold) > w) k--;
              rows.push(word.slice(0, k)); word = word.slice(k);
            }
            row = word;
          });
          rows.push(row);
        });
        while (rows.length > 1 && !rows[rows.length - 1]) rows.pop();
        return rows;
      },
      text(str, x, y, t) {
        t = Object.assign({ size: 10, color: "#3B2F2A" }, t || {});
        const cs = codes(str);
        if (!cs.length) return d;
        if (t.align === "center") x -= widthOf(cs, t.size, t.bold) / 2;
        else if (t.align === "right") x -= widthOf(cs, t.size, t.bold);
        const body = cs.map(c => (c === 40 || c === 41 || c === 92 ? "\\" + String.fromCharCode(c) : c > 126 ? "\\" + c.toString(8).padStart(3, "0") : String.fromCharCode(c))).join("");
        d.put(`BT /${t.bold ? "F2" : "F1"} ${n(t.size)} Tf ${rgb(t.color)} rg ${n(x)} ${n(H - y)} Td (${body}) Tj ET`);
        return d;
      },
      line(x1, y1, x2, y2, color, lw) { d.put(`${rgb(color || "#E7D8C9")} RG ${n(lw || 0.7)} w ${n(x1)} ${n(H - y1)} m ${n(x2)} ${n(H - y2)} l S`); return d; },
      // Riquadro, con angoli arrotondati se r > 0
      rect(x, y, w, h, t) {
        t = t || {};
        const r = Math.min(t.r || 0, w / 2, h / 2), k = r * 0.5523, top = H - y, bot = H - y - h;
        const path = r ? `${n(x + r)} ${n(top)} m ${n(x + w - r)} ${n(top)} l ${n(x + w - r + k)} ${n(top)} ${n(x + w)} ${n(top - r + k)} ${n(x + w)} ${n(top - r)} c ${n(x + w)} ${n(bot + r)} l ${n(x + w)} ${n(bot + r - k)} ${n(x + w - r + k)} ${n(bot)} ${n(x + w - r)} ${n(bot)} c ${n(x + r)} ${n(bot)} l ${n(x + r - k)} ${n(bot)} ${n(x)} ${n(bot + r - k)} ${n(x)} ${n(bot + r)} c ${n(x)} ${n(top - r)} l ${n(x)} ${n(top - r + k)} ${n(x + r - k)} ${n(top)} ${n(x + r)} ${n(top)} c h`
          : `${n(x)} ${n(bot)} ${n(w)} ${n(h)} re`;
        d.put(`${t.fill ? rgb(t.fill) + " rg " : ""}${t.stroke ? rgb(t.stroke) + " RG " + n(t.lw || 0.8) + " w " : ""}${path} ${t.fill && t.stroke ? "B" : t.fill ? "f" : "S"}`);
        return d;
      },
      // Etichetta colorata; restituisce la larghezza
      pill(str, x, y, t) {
        t = Object.assign({ size: 7.5, fill: "#FCE3D8", color: "#B24A31", pad: 5 }, t || {});
        const w = d.width(str, t.size, true) + t.pad * 2, h = t.size + 5;
        d.rect(x, y, w, h, { fill: t.fill, r: h / 2 });
        d.text(str, x + t.pad, y + h - 4, { size: t.size, bold: true, color: t.color });
        return w;
      },
      /* --- Testo che scorre dall'alto in basso, con pagina nuova quando serve --- */
      ensure(h) { if (d.y + h > H - M - 14) d.page(); return d; },
      gap(h) { d.y += h; return d; },
      h1(str, sub) {
        d.wrap(str, d.inner, 22, true).forEach(r => { d.ensure(28); d.text(r, M, d.y + 20, { size: 22, bold: true }); d.y += 27; });
        if (sub) d.p(sub, { color: "#7A6A62", size: 10.5 });
        d.y += 6; return d;
      },
      h2(str) { d.ensure(46); d.y += 10; d.text(str, M, d.y + 12, { size: 13, bold: true, color: "#B24A31" }); d.y += 17; d.line(M, d.y, W - M, d.y); d.y += 7; return d; },
      p(str, t) {
        t = Object.assign({ size: 10, x: M, w: null, lead: 1.38 }, t || {});
        d.wrap(str, t.w || W - M - t.x, t.size, t.bold).forEach(r => { d.ensure(t.size * t.lead); d.text(r, t.x, d.y + t.size, t); d.y += t.size * t.lead; });
        return d;
      },
      li(str, t) {
        t = Object.assign({ size: 10, x: M, mark: "•" }, t || {});
        d.ensure(t.size * 1.4); d.text(t.mark, t.x + 2, d.y + t.size, { size: t.size, color: t.markColor || "#B24A31", bold: true });
        return d.p(str, Object.assign({}, t, { x: t.x + (t.indent || 13) }));
      },
      // Riga «etichetta: valore»
      kv(k, v) {
        const kw = 150, rows = d.wrap(v || "–", d.inner - kw, 10);
        d.ensure(rows.length * 14); d.text(k, M, d.y + 10, { size: 10, bold: true, color: "#7A6A62" });
        rows.forEach(r => { d.text(r, M + kw, d.y + 10, { size: 10 }); d.y += 14; });
        return d;
      },
      // Tabella semplice: cols = [{ t, w }], rows = [[…]]
      table(cols, rows) {
        const tot = cols.reduce((s, c) => s + c.w, 0), ws = cols.map(c => c.w / tot * d.inner);
        const head = () => { let x = M; d.rect(M, d.y, d.inner, 16, { fill: "#FBF1E8", r: 4 }); cols.forEach((c, i) => { d.text(c.t, x + 5, d.y + 11.5, { size: 8.5, bold: true, color: "#7A6A62" }); x += ws[i]; }); d.y += 19; };
        d.ensure(40); head();
        rows.forEach(r => {
          const cells = r.map((v, i) => d.wrap(v == null ? "" : v, ws[i] - 10, 9)), h = Math.max(...cells.map(c => c.length)) * 12 + 5;
          if (d.y + h > H - M - 14) { d.page(); head(); }
          let x = M;
          cells.forEach((c, i) => { c.forEach((s, j) => d.text(s, x + 5, d.y + 10 + j * 12, { size: 9 })); x += ws[i]; });
          d.y += h; d.line(M, d.y - 1, W - M, d.y - 1, "#F0E3D8", 0.5);
        });
        d.y += 4; return d;
      },
      bytes() {
        pages.forEach((pg, i) => {
          cur = pg;
          d.text(o.footer, M, H - 24, { size: 8, color: "#9A8A80" });
          if (pages.length > 1) d.text((i + 1) + " di " + pages.length, W - M, H - 24, { size: 8, color: "#9A8A80", align: "right" });
        });
        const hex = s => "FEFF" + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase();
        const objs = [null, "<< /Type /Catalog /Pages 2 0 R /Lang (it-IT) >>",
          `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 6 + i * 2 + " 0 R").join(" ")}] >>`,
          "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
          "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
          `<< /Title <${hex(o.title)}> /Producer (Piccoli Passi) >>`];
        pages.forEach((pg, i) => {
          const s = pg.join("\n");
          objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`,
            `<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
        });
        let out = "%PDF-1.4\n"; const off = [];
        objs.forEach((b, i) => { if (!i) return; off[i] = out.length; out += `${i} 0 obj\n${b}\nendobj\n`; });
        const xref = out.length;
        out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map(v => String(v).padStart(10, "0") + " 00000 n \n").join("")
          + `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
        return Uint8Array.from(out, c => c.charCodeAt(0));
      }
    };
    return d.page();
  };
})();
