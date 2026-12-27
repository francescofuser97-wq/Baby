/* Quantità delle ricette: raddoppio delle dosi («1 zucchina» → «2 zucchine») e lista della spesa con le somme.
   Usa FOODS e FOOD_KEYS di data-guide.js. */
(function () {
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'");
  const FR = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
  const PLUR = { cucchiaino: "cucchiaini", cucchiaio: "cucchiai", fetta: "fette", carota: "carote", zucchina: "zucchine", patata: "patate", uovo: "uova", banana: "banane", mela: "mele", pera: "pere",
    pesca: "pesche", porro: "porri", barbabietola: "barbabietole", litro: "litri", finocchio: "finocchi", melanzana: "melanzane", costa: "coste", limone: "limoni", caco: "cachi", kiwi: "kiwi", manciata: "manciate", pezzetto: "pezzetti",
    piccola: "piccole", piccolo: "piccoli", media: "medie", grande: "grandi", matura: "mature", maturo: "maturi", lessa: "lesse", grattugiata: "grattugiate", cotta: "cotte", strizzata: "strizzate", dolce: "dolci",
    farinosa: "farinose", raso: "rasi", morbido: "morbidi", schiacciata: "schiacciate" };
  const PASS = new Set(["e", "ben", "gia", "finemente"]);   // parole che non interrompono la concordanza
  const fmtQ = v => {
    const i = Math.floor(v + 1e-9), f = v - i, s = f < 0.05 ? "" : Math.abs(f - 0.25) < 0.05 ? "¼" : Math.abs(f - 0.5) < 0.05 ? "½" : Math.abs(f - 0.75) < 0.05 ? "¾" : null;
    if (s === null) return String(Math.round(v * 10) / 10).replace(".", ",");
    return i ? i + (s ? " e " + s : "") : s || "0";
  };

  /* Riga di ingrediente moltiplicata per f. Le quantità fra parentesi («o 4 cucchiai di passata») seguono la stessa regola. */
  function scale(line, f) {
    if (!f || f === 1) return line;
    let t = String(line).replace(/\b1 cucchiaio e mezzo\b/g, "1½ cucchiai").replace(/^(Una|Un) (fetta|manciata|pezzetto)\b/, "1 $2").replace(/\b(un) (pezzetto)\b/g, "1 $2");
    const toks = t.split(/(\s+)/);
    let plural = false;
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (!w.trim()) continue;
      const m = w.match(/^(\(?)(\d+(?:[.,]\d+)?|\d+[¼½¾]|[¼½¾])(?:-(\d+))?$/);
      if (m && !/^0\d/.test(m[2])) {
        const v = x => (FR[x] != null ? FR[x] : /[¼½¾]$/.test(x) ? Number(x.slice(0, -1)) + FR[x.slice(-1)] : Number(x.replace(",", ".")));
        const a = v(m[2]) * f, b = m[3] ? Number(m[3]) * f : null;
        toks[i] = m[1] + fmtQ(a) + (b ? "-" + fmtQ(b) : "");
        plural = v(m[2]) <= 1 && a > 1;
        continue;
      }
      const k = norm(w).replace(/[^a-z']/g, "");
      if (plural) {
        if (PLUR[k]) toks[i] = w.replace(/[a-zàèéìòù]+/i, PLUR[k]);
        else if (!PASS.has(k)) plural = false;
        if (/[,;(]$/.test(w)) plural = false;
      }
    }
    return toks.join("");
  }

  /* --- Lista della spesa: nome dell'articolo, reparto e quantità sommate --- */
  // Nomi da scaffale: la prima regola che corrisponde. null = non si compra (acqua, latte del bimbo, verdure del brodo)
  const NAMES = [[/^niente|^acqua|\d+ (ml|litro|litri) d'acqua|cucchiai[oi]? d'acqua/, null], [/latte materno|formula/, null], [/verdure (del brodo |cotte |)(passate|schiacciate)|zucchine del brodo/, null],
    [/frutta schiacciata/, "Frutta fresca di stagione", "frutta"], [/arachid/, "Crema di arachidi 100%", "dispensa"], [/olio/, "Olio extravergine d'oliva", "dispensa"], [/crema di riso/, "Crema di riso", "dispensa"], [/crema di mais/, "Crema di mais e tapioca", "dispensa"],
    [/avena/, "Fiocchi d'avena", "dispensa"], [/pastina|stelline|ditalini|puntine/, "Pastina", "dispensa"], [/semolino/, "Semolino", "dispensa"], [/couscous/, "Couscous", "dispensa"],
    [/pasta corta|fusilli|penne/, "Pasta corta", "dispensa"], [/pangrattato/, "Pangrattato", "dispensa"], [/farina di mais|polenta|fiocchi di mais/, "Farina di mais", "dispensa"], [/farina/, "Farina", "dispensa"],
    [/lievito/, "Lievito", "dispensa"], [/passata/, "Passata di pomodoro", "dispensa"], [/tahina|sesamo/, "Tahina (crema di sesamo)", "dispensa"], [/cannella/, "Cannella", "dispensa"], [/curcuma/, "Curcuma", "dispensa"],
    [/brodo/, "Brodo vegetale (o verdure per farlo)", "verdura"], [/riso\b|vialone/, "Riso", "dispensa"], [/miglio/, "Miglio", "dispensa"], [/quinoa/, "Quinoa", "dispensa"],
    [/lenticch/, "Lenticchie rosse decorticate", "dispensa"], [/cannellin/, "Cannellini", "dispensa"], [/ceci/, "Ceci", "dispensa"], [/fagiol(?!ini)|borlott/, "Fagioli", "dispensa"],
    [/basilico|prezzemolo|rosmarino|salvia/, "Erbe aromatiche", "verdura"], [/limone/, "Limone", "frutta"], [/^latte|di latte/, "Latte", "latticini"], [/cipoll/, "Cipolla", "verdura"], [/pane\b/, "Pane", "dispensa"]];
  const CAT_OF = { verdura: "verdura", frutta: "frutta", cereali: "dispensa", proteine: "carne", latticini: "latticini", allergeni: "dispensa" };
  const PRETTY = { carota: "Carote", zucchina: "Zucchine", patata: "Patate", uovo: "Uova", mela: "Mele", pera: "Pere", banana: "Banane", pomodoro: "Pomodori", broccolo: "Broccoli", porro: "Porri", manzo: "Manzo", merluzzo: "Merluzzo o nasello",
    platessa: "Platessa o sogliola", orata: "Orata o branzino", verza: "Verza", prugna: "Prugne", albicocca: "Albicocche", pesca: "Pesche", mirtilli: "Mirtilli", ceci: "Ceci", mais: "Farina di mais", yogurt: "Yogurt bianco intero", tofu: "Tofu al naturale", "patata-dolce": "Patata dolce", salmone: "Salmone" };
  const DEPTS = [["verdura", "🥕 Verdura"], ["frutta", "🍎 Frutta"], ["carne", "🍗 Carne, pesce, uova"], ["latticini", "🧀 Latticini"], ["dispensa", "🌾 Dispensa"], ["altro", "🧺 Altro"]];
  const NO_QTY = /^(Olio|Cannella|Curcuma|Erbe|Limone|Lievito|Brodo|Latte|Cipolla|Pangrattato|Parmigiano|Tahina|Crema di arachidi|Frutta fresca)/;   // si compra la confezione: niente «12 cucchiaini»

  function articleOf(piece) {
    const t = norm(piece);
    for (const [re, name, cat] of NAMES) if (re.test(t)) return name ? { n: name, cat } : null;
    const fs = FOODS.filter(f => FOOD_KEYS[f.id] && FOOD_KEYS[f.id].test(t));
    if (fs.length) {
      const names = fs.map(f => PRETTY[f.id] || f.n.replace(/\s*\(.*\)|\s*\/.*$/g, ""));
      return { n: names.slice(0, 2).join(" o ").replace(/ o ([A-ZÀ-Ù])/g, (m, c) => " o " + c.toLowerCase()), cat: CAT_OF[fs[0].cat] || "altro" };
    }
    const raw = piece.trim();
    return { n: raw.charAt(0).toUpperCase() + raw.slice(1), cat: "altro" };
  }
  // Quantità e unità all'inizio: «180-200 ml di…» → { q: 200, u: "ml" }
  function qtyOf(piece) {
    const m = piece.trim().match(/^(\d+(?:[.,]\d+)?|\d+\s*e\s*½|[¼½¾])(?:-(\d+))?\s*(?:di\s+)?(g|ml|litr[oi]|cucchiain[oi]|cucchiai[oa]?|fett[ae]|manciat[ae]|fogli[ae]|cimett[ae]|punt[ae]|cost[ae])?\b/i);
    if (!m) return null;
    const a = m[1].replace(",", "."), q = m[2] ? Number(m[2]) : FR[a] != null ? FR[a] : /½/.test(a) ? parseInt(a, 10) + 0.5 : Number(a);
    let u = (m[3] || "").toLowerCase();
    u = /^cucchiain/.test(u) ? "cucchiaini" : /^cucchiai/.test(u) ? "cucchiai" : /^fett/.test(u) ? "fette" : /^manciat/.test(u) ? "manciate" : /^fogli/.test(u) ? "foglie" : /^cimett/.test(u) ? "cimette" : /^punt/.test(u) ? "punte" : /^cost/.test(u) ? "coste" : /^litr/.test(u) ? "litri" : u;
    return { q, u };
  }
  const ONE = { cucchiaini: "cucchiaino", cucchiai: "cucchiaio", fette: "fetta", manciate: "manciata", foglie: "foglia", cimette: "cimetta", punte: "punta", coste: "costa", litri: "litro" };
  // cooked: [{ r: ricetta, f: moltiplicatore }] → [{ k, t, cat }] con le quantità sommate per articolo
  function shop(cooked) {
    const items = new Map();
    cooked.forEach(({ r, f }) => r.ing.filter(i => !/facoltativ/i.test(i)).forEach(line => {
      const bare = scale(line.replace(/\s*\([^)]*\)/g, ""), f);
      // «1 carota, 1 zucchina, 1 patata», «½ melanzana e ½ zucchina»: un articolo per pezzo
      const pieces = /,|\se\s(?=[¼½¾\d])/.test(bare) && !/senza zucchero|strizzati|formula|cotti/.test(bare) ? bare.split(/,\s*|\se\s(?=[¼½¾\d]|peperone|di cipolla)/) : [bare];
      pieces.forEach(pc => {
        const a = articleOf(pc);
        if (!a) return;
        const k = norm(a.n), it = items.get(k) || { k, n: a.n, cat: a.cat, q: {} }, q = NO_QTY.test(a.n) ? null : qtyOf(pc);
        if (q) it.q[q.u] = (it.q[q.u] || 0) + q.q;
        items.set(k, it);
      });
    }));
    return [...items.values()].map(it => {
      const parts = Object.keys(it.q).map(u => fmtQ(it.q[u]) + (u ? " " + (it.q[u] <= 1 && ONE[u] ? ONE[u] : u) : ""));
      return { k: it.k, cat: it.cat, t: it.n + (parts.length ? ": " + parts.join(" + ") : "") };
    }).sort((a, b) => DEPTS.findIndex(d => d[0] === a.cat) - DEPTS.findIndex(d => d[0] === b.cat) || a.t.localeCompare(b.t));
  }
  const deptOf = text => { const a = articleOf(String(text).replace(/\s*\([^)]*\)/g, "")); return a ? a.cat : "altro"; };

  window.Quantita = { scale, shop, deptOf, DEPTS };
})();
