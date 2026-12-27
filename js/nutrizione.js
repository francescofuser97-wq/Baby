/* Valutazione nutrizionale di pasto, giornata e settimana.
   Principi: linea guida OMS 2023 sull'alimentazione complementare 6-23 mesi (dieta varia; carne, pesce o uova ogni giorno; frutta e
   verdura ogni giorno; legumi spesso) e indicatori OMS/UNICEF (almeno 5 gruppi di alimenti su 8 al giorno). L'OMS non dà un numero di
   volte a settimana per ogni cibo: quei numeri vengono dalle indicazioni italiane per i nidi (ATS Milano, Monza Brianza, Bergamo).
   Composizione: USDA FoodData Central, SR Legacy (pubblico dominio), per 100 g a crudo. Valori di riferimento: EFSA.
   Tutto è una stima fatta con le porzioni consigliate: serve a capire cosa manca, non a pesare il cibo. */
window.Nutri = (() => {
  "use strict";
  // [kcal, proteine g, grassi g, ferro mg, zinco mg, calcio mg, vitamina A µg, vitamina C mg, folati µg, vitamina B12 µg]
  const FOOD = {
    carota: [41,0.9,0.2,0.3,0.24,33,835,5.9,19,0], zucca: [45,1,0.1,0.7,0.15,48,532,21,27,0], patata: [77,2.1,0.1,0.81,0.3,12,0,19.7,15,0],
    "patata-dolce": [86,1.6,0.1,0.61,0.3,30,709,2.4,11,0], zucchina: [17,1.2,0.3,0.37,0.32,16,10,17.9,24,0], finocchio: [31,1.2,0.2,0.73,0.2,49,48,12,27,0],
    broccolo: [34,2.8,0.4,0.73,0.41,47,31,89.2,63,0], cavolfiore: [25,1.9,0.3,0.42,0.27,22,0,48.2,57,0], fagiolini: [31,1.8,0.2,1.03,0.24,37,35,12.2,33,0],
    piselli: [81,5.4,0.4,1.47,1.24,25,38,40,65,0], porro: [61,1.5,0.3,2.1,0.12,59,83,12,64,0], spinaci: [23,2.9,0.4,2.71,0.53,99,469,28.1,194,0],
    bietola: [19,1.8,0.2,1.8,0.36,51,306,30,14,0], pomodoro: [18,0.9,0.2,0.27,0.17,10,42,13.7,15,0], melanzana: [25,1,0.2,0.23,0.16,9,1,2.2,22,0],
    peperone: [26,1,0.3,0.43,0.25,7,157,127,46,0], asparagi: [20,2.2,0.1,2.14,0.54,24,38,5.6,52,0], verza: [27,2,0.1,0.4,0.27,35,50,31,80,0],
    carciofo: [47,3.3,0.2,1.28,0.49,44,1,11.7,68,0], barbabietola: [43,1.6,0.2,0.8,0.35,16,2,4.9,109,0], sedano: [14,0.7,0.2,0.2,0.13,40,22,3.1,36,0],
    mela: [48,0.3,0.1,0.07,0.05,5,2,4,0,0], pera: [57,0.4,0.1,0.18,0.1,9,1,4.3,7,0], banana: [89,1.1,0.3,0.26,0.15,5,3,8.7,20,0],
    cachi: [70,0.6,0.2,0.15,0.11,8,81,7.5,8,0], avocado: [160,2,14.7,0.55,0.64,12,7,10,81,0], pesca: [39,0.9,0.3,0.25,0.17,6,16,6.6,4,0],
    albicocca: [48,1.4,0.4,0.39,0.2,13,96,10,9,0], prugna: [46,0.7,0.3,0.17,0.1,6,17,9.5,5,0], kiwi: [61,1.1,0.5,0.31,0.14,34,4,92.7,25,0],
    agrumi: [47,0.9,0.1,0.1,0.07,40,11,53.2,30,0], fragole: [32,0.7,0.3,0.41,0.14,16,1,58.8,24,0], mirtilli: [57,0.7,0.3,0.28,0.16,6,3,9.7,6,0],
    uva: [69,0.7,0.2,0.36,0.07,10,3,3.2,2,0], melone: [34,0.8,0.2,0.21,0.18,9,169,36.7,21,0], anguria: [30,0.6,0.2,0.24,0.1,7,28,8.1,3,0],
    mango: [60,0.8,0.4,0.16,0.09,11,54,36.4,43,0], riso: [365,7.1,0.7,0.8,1.09,28,0,0,8,0], mais: [370,7.1,1.8,1.1,0.66,3,11,0,30,0],
    tapioca: [358,0.2,0,1.58,0.12,20,0,0,4,0], miglio: [378,11,4.2,3.01,1.68,8,0,0,85,0], quinoa: [368,14.1,6.1,4.57,3.1,47,1,0,184,0],
    avena: [379,13.2,6.5,4.25,3.64,52,0,0,32,0], grano: [371,13,1.5,1.3,1.41,21,0,0,18,0], pane: [273,7.7,0.8,0.88,0.52,11,0,0,20,0],
    orzo: [352,9.9,1.2,2.5,2.13,29,1,0,23,0], farro: [338,14.6,2.4,4.44,3.28,27,0,0,45,0], tacchino: [114,23.7,1.5,0.73,1.28,11,6,0,7,0.63],
    pollo: [120,22.5,2.6,0.37,0.68,5,9,0,9,0.21], coniglio: [136,20.1,5.6,1.57,1.57,13,0,0,8,7.16], manzo: [137,21.4,5,2.38,5.09,9,4,0,5,2.24],
    maiale: [109,21,2.2,0.98,1.89,5,0,0,0,0.51], agnello: [282,16.6,23.4,1.55,3.41,16,0,0,18,2.31], merluzzo: [82,17.8,0.7,0.38,0.45,16,12,1,7,0.91],
    platessa: [70,12.4,1.9,0.18,0.32,21,10,0,5,1.13], orata: [97,18.4,2,0.29,0.4,10,46,0,5,0.3], salmone: [208,20.4,13.4,0.34,0.36,9,58,3.9,26,3.23],
    trota: [141,19.9,6.2,0.31,0.45,25,84,2.9,11,4.3], uovo: [143,12.6,9.5,1.75,1.29,56,160,0,47,0.89], lenticchie: [352,24.6,1.1,6.51,3.27,35,2,4.5,479,0],
    ceci: [378,20.5,6,4.31,2.76,57,3,4,557,0], fagioli: [335,23,1.2,5,3.63,127,0,0,604,0], tofu: [78,9,4.2,1.61,0.83,201,0,0.2,19,0],
    yogurt: [61,3.5,3.3,0.05,0.59,121,27,0.5,7,0.37], ricotta: [150,7.5,10.2,0.13,0.53,206,120,0,4,0.85], parmigiano: [392,35.8,25,0.82,2.75,1184,207,0,7,1.2],
    mozzarella: [299,22.2,22.1,0.44,2.92,505,179,0,7,2.28], burro: [717,0.9,81.1,0.02,0.09,24,684,0,3,0.17], arachidi: [598,22.2,51.4,1.74,2.51,49,0,0,87,0],
    "frutta-guscio": [614,21,55.5,3.49,3.29,347,0,0,53,0], sesamo: [592,17.4,53,4.42,4.62,141,3,4.2,98,0], crostacei: [71,13.6,1,0.21,0.97,54,54,0,19,1.11],
    molluschi: [92,15.6,1.4,0.68,1.53,32,10,4.7,5,1.3], olio: [884,0,100,0.56,0,1,0,0,0,0]
  };
  const NUT = ["kcal", "prot", "fat", "ferro", "zinco", "calcio", "vitA", "vitC", "folati", "b12"];
  // Latte, per 100 ml. Formula: valori intermedi fra quelli ammessi in Europa (il ferro cambia da marca a marca: è in etichetta)
  const MILK = { seno: [68, 1, 3.8, 0.03, 0.1, 30, 60, 5, 5, 0.05], biberon: [67, 1.4, 3.4, 0.7, 0.5, 60, 60, 9, 14, 0.15] };

  /* --- Quanto serve al giorno (EFSA). Per la B12 basta l'80%: secondo EFSA nei bimbi europei che mangiano di tutto non manca --- */
  function need(m) {
    return m < 12
      ? { kcal: m < 7 ? 600 : m < 9 ? 650 : 720, prot: 11, ferro: 11, zinco: 2.9, calcio: 280, vitA: 250, vitC: 20, folati: 80, b12: 1.5 }
      : { kcal: m < 24 ? 900 : 1050, prot: 12, ferro: 7, zinco: 4.3, calcio: 450, vitA: 250, vitC: 20, folati: 120, b12: 1.5 };
  }
  const NUTS = [
    { k: "ferro", e: "🩸", n: "Ferro", from: "carne, legumi, pesce, uovo, avena e farro", tip: "Metti carne, pesce, legumi o uovo a ogni pasto e, insieme, frutta o verdura con vitamina C: aiuta ad assorbirlo." },
    { k: "zinco", e: "🛡️", n: "Zinco", from: "carne, legumi, formaggi, uovo, cereali", tip: "Carne 3-4 volte e legumi 3-4 volte a settimana." },
    { k: "calcio", e: "🦴", n: "Calcio", from: "latte, yogurt, formaggi", tip: "Il latte ne dà la parte più grande: poi yogurt o un cucchiaino di parmigiano." },
    { k: "vitA", e: "🥕", n: "Vitamina A", from: "latte, carota, zucca, patata dolce, spinaci, uovo", tip: "Una verdura arancione o a foglia verde quasi ogni giorno." },
    { k: "vitC", e: "🍊", n: "Vitamina C", from: "agrumi, kiwi, fragole, broccoli, cavolfiore, pomodoro", tip: "Un po' di frutta fresca a fine pasto." },
    { k: "folati", e: "🥬", n: "Folati", from: "legumi, verdure verdi, agrumi", tip: "Legumi e verdure verdi durante la settimana." },
    { k: "b12", e: "🔴", n: "Vitamina B12", from: "carne, pesce, uovo, latte e formaggi", tip: "Carne, pesce o uovo ogni giorno. Con una dieta vegetariana o vegana parlatene con il pediatra." },
    { k: "prot", e: "💪", n: "Proteine", from: "latte, carne, pesce, legumi, uovo", tip: "" }
  ];

  /* --- Gruppi e frequenze: volte a settimana su 14 pasti principali, nido compreso --- */
  const GROUPS = [
    { k: "bianca", e: "🍗", n: "carne bianca", min: 2, max: 3, ids: ["tacchino", "pollo", "coniglio"] },
    { k: "rossa", e: "🥩", n: "carne rossa", min: 1, max: 2, ids: ["manzo", "maiale", "agnello"] },
    { k: "pesce", e: "🐟", n: "pesce", min: 2, max: 3, ids: ["merluzzo", "platessa", "orata", "salmone", "trota", "crostacei", "molluschi"] },
    { k: "legumi", e: "🫘", n: "legumi", min: 3, max: 4, ids: ["lenticchie", "ceci", "fagioli", "tofu", "piselli"] },
    { k: "uovo", e: "🥚", n: "uovo", min: 1, max: 2, ids: ["uovo"] },
    { k: "formaggio", e: "🧀", n: "formaggi", min: 1, max: 2, ids: ["ricotta", "mozzarella"] }
  ];
  // Bianca: pollame e coniglio. Rossa: tutti i mammiferi da macello, vitello e maiale compresi (definizione OMS/IARC). Insieme 3-4 volte.
  const MEAT = { min: 3, max: 4 }, fam = k => (k === "bianca" || k === "rossa" ? "carne" : k);
  // Volte ideali su un certo numero di pasti; la carne rossa resta anche nelle settimane con qualche pasto in meno, per il ferro
  function range(g, mains) {
    const f = mains / 14;
    return { min: g.k === "rossa" ? Math.round(g.min * f) : Math.max(g.min < 2 ? 0 : 1, Math.floor(g.min * f + 0.01)), max: Math.max(1, Math.ceil(g.max * f - 0.01)) };
  }
  const groupOf = ids => GROUPS.find(g => g.ids.some(id => ids.includes(id))) || null;
  // Volte a settimana, al massimo, per i cibi che hanno un motivo per non essere proposti di più
  const LIMIT = { manzo: 2, agnello: 1, maiale: 1, salmone: 2, crostacei: 1, molluschi: 1, uovo: 2, tofu: 2, ricotta: 2, mozzarella: 2, spinaci: 2, bietola: 2, riso: 4, patata: 3, arachidi: 3, "frutta-guscio": 3, sesamo: 3, burro: 2 };
  // Quante volte proporre un cibo: [quanto spesso, perché]
  const FREQ = {
    bianca: ["2-3 volte a settimana", "È carne bianca, come pollo, tacchino e coniglio: è quella da preferire. In tutto la carne va bene 3-4 volte a settimana."],
    rossa: ["1-2 volte a settimana", "È carne rossa, come manzo, vitello, maiale e agnello: la più ricca di ferro, ma da non superare. In tutto la carne va bene 3-4 volte a settimana."],
    pesce: ["2-3 volte a settimana", "Conta tutto il pesce insieme. Almeno una volta scegline uno grasso (salmone, trota, alici): dà gli omega 3."],
    grasso: ["1-2 volte a settimana", "Pesce grasso, ricco di omega 3. In tutto il pesce va bene 2-3 volte a settimana."],
    mare: ["Al massimo 1 volta a settimana", "Ben cotto e tritato fine. Le altre volte meglio il pesce."],
    legumi: ["3-4 volte a settimana", "Conta tutti i legumi insieme. Danno ferro e fibre: decorticati o ben passati sono più digeribili."],
    uovo: ["1-2 volte a settimana", "Sempre ben cotto, tuorlo e albume."],
    formaggio: ["1-2 volte a settimana come secondo", "Conta ricotta, mozzarella e formaggi freschi insieme: hanno poco ferro, quindi non al posto di carne, pesce e legumi."],
    parmigiano: ["Anche ogni giorno, un cucchiaino", "È saporito e salato di suo: basta poco."],
    yogurt: ["Anche ogni giorno, una porzione", "Bianco, intero e senza zucchero. Con la frutta è una merenda completa."],
    burro: ["Ogni tanto", "Di regola meglio l'olio extravergine a crudo."],
    foglia: ["1-2 volte a settimana, mai due volte nello stesso giorno", "Contengono nitrati: vanno mangiati appena cotti e non conservati a lungo."],
    arancio: ["Anche ogni giorno, alternando", "Ricche di vitamina A. Cambia spesso colore: più varietà, più nutrienti."],
    verdura: ["Ogni giorno, alternando", "Una verdura a pranzo e una a cena, cambiando spesso colore."],
    patata: ["2-3 volte a settimana", "Vale come cereale, non come verdura: aggiungi sempre anche una verdura."],
    piselli: ["Anche 2-3 volte a settimana", "Sono legumi: contano nelle 3-4 volte dei legumi."],
    frutta: ["Ogni giorno, alternando", "1-2 porzioni di frutta al giorno, fresca e di stagione."],
    cereali: ["Ogni giorno, alternando", "Un cereale a ogni pasto: più ne cambi, meglio è."],
    riso: ["3-4 volte a settimana, non tutti i giorni", "Può contenere tracce di arsenico: si alterna con altri cereali."],
    guscio: ["1-3 volte a settimana, un cucchiaino", "Dopo i primi assaggi va dato con regolarità: aiuta a mantenere la tolleranza. Solo in crema, ben diluita."]
  };
  const KIND = { salmone: "grasso", trota: "grasso", crostacei: "mare", molluschi: "mare", parmigiano: "parmigiano", yogurt: "yogurt", burro: "burro", spinaci: "foglia", bietola: "foglia", carota: "arancio", zucca: "arancio", "patata-dolce": "arancio", patata: "patata", piselli: "piselli", riso: "riso", arachidi: "guscio", "frutta-guscio": "guscio", sesamo: "guscio" };
  const catOf = id => (window.FOODS.find(f => f.id === id) || {}).cat;
  function freq(id) {
    const g = groupOf([id]), c = catOf(id);
    return FREQ[KIND[id] || (g && g.k) || (c === "frutta" ? "frutta" : c === "cereali" ? "cereali" : "verdura")];
  }

  /* --- Che cosa c'è in un pasto --- */
  const STARCH = ["patata", "patata-dolce"], VITA = ["carota", "zucca", "patata-dolce", "spinaci", "bietola", "peperone", "melone", "mango", "albicocca", "cachi"];
  const LEAF = ["spinaci", "bietola"], FATTY = ["salmone", "trota"], NUTTY = ["arachidi", "frutta-guscio", "sesamo"];
  const VITC = Object.keys(FOOD).filter(id => FOOD[id][7] >= 12);
  const isCereal = id => catOf(id) === "cereali", isFruit = id => catOf(id) === "frutta" && id !== "avocado", isVeg = id => catOf(id) === "verdura" && !STARCH.includes(id);
  // Parti di un pasto completo. meal = { ids, oil }
  function parts(meal) {
    const x = meal.ids, g = groupOf(x);
    return {
      cereali: x.some(id => isCereal(id) || STARCH.includes(id)), proteine: !!g || x.includes("parmigiano") || x.includes("yogurt"), group: g,
      verdura: x.some(isVeg) || x.includes("patata-dolce"), frutta: x.some(isFruit), grassi: !!meal.oil || x.includes("burro") || x.includes("avocado") || x.some(id => NUTTY.includes(id)),
      vitC: x.some(id => VITC.includes(id)), ferro: !!g && g.k !== "formaggio"
    };
  }
  // Grammi stimati per ogni cibo del pasto (porzioni 7-12 mesi delle tabelle per i nidi, a crudo)
  function grams(meal, m) {
    const x = [...new Set(meal.ids)], out = {}, k = m < 7 ? 0.7 : m < 12 ? 1 : m < 24 ? 1.3 : 1.6;
    const add = (list, tot, min) => list.forEach(id => { out[id] = (out[id] || 0) + Math.max(min || 0, tot / list.length); });
    const cer = x.filter(isCereal), pot = x.filter(id => STARCH.includes(id)), veg = x.filter(id => isVeg(id) && id !== "piselli"), fru = x.filter(isFruit);
    add(cer, meal.snack ? 15 : pot.length ? 20 : 25); add(pot, cer.length ? 30 : 80); add(veg, 50, 20); add(fru, 80, 25);
    const FULL = { bianca: 30, rossa: 30, pesce: 30, uovo: 25 }, ONE = { piselli: 35, tofu: 30, lenticchie: 12, ceci: 12, fagioli: 12, ricotta: 30, mozzarella: 20 };
    let first = true;
    GROUPS.forEach(g => { const ids = x.filter(id => g.ids.includes(id)); if (!ids.length) return; ids.forEach(id => { out[id] = (FULL[g.k] || ONE[id] || 20) / ids.length * (first ? 1 : 0.5); }); first = false; });
    if (x.includes("parmigiano")) out.parmigiano = first && !x.includes("yogurt") ? 10 : 5;
    if (x.includes("yogurt")) out.yogurt = meal.snack ? 100 : 60;
    if (x.includes("avocado")) out.avocado = 30;
    if (x.includes("burro")) out.burro = 3;
    x.filter(id => NUTTY.includes(id)).forEach(id => { out[id] = 5; });
    if (meal.oil) out.olio = 7;
    Object.keys(out).forEach(id => { out[id] *= id === "olio" || id === "burro" ? Math.min(k, 1.2) : k; });
    return out;
  }
  const zero = () => NUT.map(() => 0);
  const sum = (a, b, q) => a.map((v, i) => v + (b[i] || 0) * (q == null ? 1 : q));
  const nutMeal = (meal, m) => { const g = grams(meal, m); return Object.keys(g).reduce((s, id) => (FOOD[id] ? sum(s, FOOD[id], g[id] / 100) : s), zero()); };
  // Latte al giorno (ml): stima OMS del latte che resta accanto alle pappe
  const milkMl = m => (m < 7 ? 650 : m < 9 ? 550 : m < 12 ? 500 : m < 24 ? 350 : 250);
  const nutMilk = (feed, m, ml) => { const q = (ml || milkMl(m)) / 100, s = feed === "artificiale" ? 0 : feed === "misto" ? 0.5 : 1; return sum(sum(zero(), MILK.seno, q * s), m < 12 ? MILK.biberon : [61, 3.2, 3.3, 0.03, 0.37, 113, 46, 0, 5, 0.45], q * (1 - s)); };

  // Gli 8 gruppi dell'OMS per la varietà della giornata
  const WHO = [["seno", "latte materno"], ["cereali", "cereali e patate"], ["legumi", "legumi e frutta secca in crema"], ["latticini", "latte e latticini"], ["carne", "carne e pesce"], ["uova", "uova"], ["vitA", "frutta e verdura arancione o verde scuro"], ["altre", "altra frutta e verdura"]];
  function whoGroups(ids, feed, m) {
    const s = new Set(), has = f => ids.some(f), g = k => GROUPS.find(x => x.k === k).ids;
    if (feed !== "artificiale") s.add("seno");
    if (feed !== "seno" || has(id => catOf(id) === "latticini" && id !== "burro")) s.add("latticini");
    if (has(id => isCereal(id) || id === "patata")) s.add("cereali");
    if (has(id => g("legumi").includes(id) || NUTTY.includes(id))) s.add("legumi");
    if (has(id => g("bianca").includes(id) || g("rossa").includes(id) || g("pesce").includes(id))) s.add("carne");
    if (ids.includes("uovo")) s.add("uova");
    if (has(id => VITA.includes(id))) s.add("vitA");
    if (has(id => (isVeg(id) || catOf(id) === "frutta") && !VITA.includes(id) && id !== "piselli")) s.add("altre");
    return s;
  }

  /* --- Giornata ---
     meals = [{ m: "pranzo"|"merenda"|"cena", ids, oil, snack, tags }]; o = { age, feed, want: [pasti attesi], ml }
     Ogni controllo ha ok: 2 bene, 1 quasi, 0 da sistemare. */
  function day(meals, o) {
    const ids = [...new Set(meals.flatMap(x => x.ids))], mains = meals.filter(x => !x.snack), ps = mains.map(parts), who = whoGroups(ids, o.feed, o.age), early = o.age < 7, checks = [];
    const chk = (k, e, n, ok, t) => checks.push({ k, e, n, ok, t });
    const list = f => mains.filter((x, i) => !f(ps[i])).map(x => x.m).join(" e ");
    const miss = (o.want || []).filter(m => !meals.some(x => x.m === m));
    if (!early) {
      const left = WHO.filter(([k]) => !who.has(k) && k !== "seno").map(([, n]) => n);
      chk("varieta", "🌈", "Varietà", who.size >= 5 ? 2 : who.size === 4 ? 1 : 0, who.size + " gruppi di alimenti su 8 (l'OMS ne consiglia almeno 5)" + (who.size < 5 ? ": manca per esempio " + left.slice(0, 2).join(" o ") : ""));
      const an = ps.some(p => p.group && ["carne", "pesce", "uovo"].includes(fam(p.group.k))) || who.has("carne") || who.has("uova");
      chk("animali", "🍗", "Carne, pesce o uovo", an ? 2 : who.has("legumi") ? 1 : 0, an ? "Ci sono: l'OMS li consiglia ogni giorno" : who.has("legumi") ? "Oggi no, ma ci sono i legumi: domani carne, pesce o uovo" : "Mancano: l'OMS li consiglia ogni giorno");
    }
    const c = list(p => p.cereali), v = list(p => p.verdura), p0 = list(p => p.proteine), f0 = list(p => p.grassi);
    chk("cereali", "🌾", "Cereali o patate", c ? 0 : 2, c ? "Mancano a " + c : "A ogni pasto");
    if (!early) chk("proteine", "🩸", "Proteine e ferro", p0 ? 0 : 2, p0 ? "Mancano a " + p0 : "A ogni pasto");
    chk("verdura", "🥦", "Verdura", v ? 0 : 2, v ? "Manca a " + v : "A ogni pasto");
    const fr = meals.filter(x => x.ids.some(isFruit)).length;
    chk("frutta", "🍎", "Frutta", fr ? 2 : 0, fr ? (fr === 1 ? "1 volta" : fr + " volte") : "Manca: basta mezza mela o pera, grattugiata o cotta");
    chk("grassi", "🫒", "Olio a crudo", f0 ? 1 : 2, f0 ? "Aggiungi un cucchiaino d'olio extravergine a " + f0 : "C'è");
    const g = ps.map(p => p.group && fam(p.group.k)).filter(Boolean), dup = g.find((k, i) => g.indexOf(k) !== i), dn = dup && (dup === "carne" ? dup : GROUPS.find(x => x.k === dup).n);
    if (dup) chk("alterna", "🔁", "Alternanza", 1, dn[0].toUpperCase() + dn.slice(1) + " due volte nello stesso giorno: meglio alternare");
    if (meals.filter(x => x.ids.some(id => LEAF.includes(id))).length > 1) chk("foglia", "🥬", "Spinaci e bietola", 1, "Due volte nello stesso giorno: per i nitrati meglio una sola");
    const tags = new Set(meals.flatMap(x => x.tags || []));
    if (tags.has("dolce")) chk("dolce", "🍪", "Zuccheri", 1, "C'è un dolce o qualcosa di zuccherato: fino a 2 anni meglio di no, chiedi un'alternativa");
    if (tags.has("salumi")) chk("salumi", "🥓", "Salumi", 1, "Sono molto salati: meglio carne, pesce, uovo o legumi");
    if (tags.has("predatore")) chk("mercurio", "🐟", "Pesci grandi", 1, "Tonno, pesce spada, verdesca: meglio pesci piccoli, per il mercurio");
    if (tags.has("latte") && o.age < 12) chk("vaccino", "🥛", "Latte vaccino", 1, "Da bere non prima dei 12 mesi: al suo posto il suo latte o lo yogurt");
    const solid = meals.length, minMeals = early ? 1 : o.age < 9 ? 2 : 3;
    if (!miss.length && solid < minMeals) chk("pasti", "🥄", "Pasti", 1, "A " + o.age + " mesi l'OMS consiglia almeno " + minMeals + " pasti al giorno oltre al latte: puoi aggiungere la merenda");
    const nut = sum(meals.reduce((s, x) => sum(s, nutMeal(x, o.age)), zero()), nutMilk(o.feed, o.age, o.ml));
    const bad = checks.filter(x => x.ok === 0).length, half = checks.filter(x => x.ok === 1).length;
    return { checks, who, miss, nut, empty: !meals.length, level: !meals.length ? null : miss.length ? "parziale" : bad ? "manca" : half > 1 || checks.some(x => x.ok === 1 && ["varieta", "animali"].includes(x.k)) ? "quasi" : "completa", bad, half };
  }

  // Quanto si copre del fabbisogno: 2 bene, 1 quasi, 0 da rinforzare. Per il ferro la soglia è più bassa: gli 11 mg non li raggiunge quasi nessuno
  const levels = (nut, nd) => NUTS.map(x => { const v = nut[NUT.indexOf(x.k)], r = v / nd[x.k]; return Object.assign({ v, need: nd[x.k], r, lv: r >= (x.k === "b12" ? 0.8 : 0.9) ? 2 : r >= ({ ferro: 0.35, b12: 0.45 }[x.k] || 0.65) ? 1 : 0 }, x); });

  /* --- Settimana ---
     days = [{ d, meals }] solo i giorni con qualcosa in programma */
  function week(days, o) {
    const mains = days.flatMap(x => x.meals.filter(y => !y.snack)), n = {}, per = {}, wantMains = o.mains || mains.length;
    mains.forEach(x => { (x.groups || [parts(x).group && parts(x).group.k]).filter(Boolean).forEach(k => { n[k] = (n[k] || 0) + 1; }); });
    days.forEach(x => x.meals.forEach(y => [...new Set(y.ids)].forEach(id => { per[id] = (per[id] || 0) + 1; })));
    const groups = GROUPS.map(g => { const { min, max } = range(g, mains.length), v = n[g.k] || 0; return { k: g.k, e: g.e, n: g.n, v, min, max, ok: v < min ? -1 : v > max ? 1 : 0 }; });
    const evals = days.map(x => Object.assign({ d: x.d }, day(x.meals, o.of(x.d)))), full = evals.filter(e => !e.miss.length && !e.empty);
    const mean = (full.length ? full : evals).reduce((s, e) => sum(s, e.nut), zero()).map(v => v / ((full.length ? full : evals).length || 1)), nd = need(o.age);
    const nuts = levels(mean, nd);
    const kinds = f0 => Object.keys(per).filter(f0), cnt = ids => ids.reduce((s, id) => s + (per[id] || 0), 0);
    const over = Object.keys(LIMIT).filter(id => (per[id] || 0) > LIMIT[id]);
    const animal = evals.filter(e => { const c = e.checks.find(x => x.k === "animali"); return !c || c.ok === 2; }).length;
    const tips = [], tip = (e, t) => tips.push({ e, t }), meat = Object.assign({ v: (n.bianca || 0) + (n.rossa || 0) }, range(MEAT, mains.length)), more = { "rossa-1": ": è la più ricca di ferro", "rossa1": ": alterna con pollo, tacchino o coniglio" };
    groups.forEach(g => { if (g.ok < 0) tip(g.e, `${g.n[0].toUpperCase() + g.n.slice(1)}: ${g.v || "nessuna"} ${g.v === 1 || !g.v ? "volta" : "volte"}, meglio ${g.min === g.max ? g.min : g.min + "-" + g.max}${more[g.k + g.ok] || ""}.`); else if (g.ok > 0) tip(g.e, `${g.n[0].toUpperCase() + g.n.slice(1)}: ${g.v} volte, meglio non più di ${g.max}${more[g.k + g.ok] || ""}.`); });
    if (meat.v > meat.max && !groups.some(g => g.ok > 0 && fam(g.k) === "carne")) tip("🍗", `Carne ${meat.v} volte fra bianca e rossa: in tutto meglio non più di ${meat.max}.`);
    if (mains.length >= 8) {
      if (o.age >= 7 && animal < days.length) tip("🍗", `Carne, pesce o uovo in ${animal} giorni su ${days.length}: l'OMS li consiglia tutti i giorni.`);
      if (n.pesce && !cnt(FATTY)) tip("🐟", "Fra i pesci metti una volta salmone, trota o alici: danno gli omega 3 (DHA).");
      const vg = kinds(isVeg).length, fr = kinds(isFruit).length, ce = kinds(id => isCereal(id) || STARCH.includes(id)).length;
      if (vg < 5) tip("🥦", `Verdure diverse: ${vg}. Prova ad arrivare a 5-6 in una settimana.`);
      if (fr < 3) tip("🍎", `Frutta diversa: ${fr}. Prova ad alternarne almeno 3.`);
      if (ce < 3) tip("🌾", `Cereali diversi: ${ce}. Alterna riso, pastina, mais, avena, orzo, farro.`);
      over.filter(id => !groupOf([id])).forEach(id => tip("🔁", `${(window.FOODS.find(x => x.id === id) || {}).n}: ${per[id]} volte. ${FREQ[KIND[id]] ? FREQ[KIND[id]][0] : "Alterna"}.`));
    }
    const out = groups.filter(g => g.ok).length + (meat.v > meat.max && !groups.some(g => g.ok > 0 && fam(g.k) === "carne") ? 1 : 0), low = nuts.filter(x => x.k !== "ferro" && x.lv === 0).length, badDays = evals.filter(e => e.level === "manca").length;
    return { groups, meat, evals, nuts, tips, per, animal, mains: mains.length, full: full.length, over, level: mains.length < 4 ? "poca" : !out && !badDays && !low && animal >= days.length - 1 ? "ottima" : out <= 2 && badDays <= 1 && low <= 1 ? "buona" : "migliorare" };
  }
  // Voto interno per scegliere fra più proposte: più basso è, meglio è
  function penalty(w) {
    let s = 0;
    w.groups.forEach(g => { s += g.ok < 0 ? 7 * (g.min - g.v) : g.ok > 0 ? 7 * (g.v - g.max) : 0; });
    s += 7 * Math.max(0, w.meat.v - w.meat.max);
    w.evals.forEach(e => { e.checks.forEach(c => { s += c.ok === 2 ? 0 : (c.ok ? 1.5 : 3) * ({ animali: 1.6, alterna: 1.6, varieta: 1.3, foglia: 1.3 }[c.k] || 1); }); });
    s += w.over.reduce((a, id) => a + 3 * (w.per[id] - LIMIT[id]), 0) + w.tips.length;
    w.nuts.forEach(x => { s += Math.max(0, 1 - x.r) * (x.k === "ferro" ? 14 : 6); });
    return s;
  }

  // Frutta e verdura di stagione, per i completamenti
  const SEASON = {
    inverno: ["mela", "pera", "banana", "kiwi", "agrumi", "carota", "zucca", "finocchio", "broccolo", "cavolfiore", "porro", "spinaci", "bietola", "verza", "barbabietola", "carciofo"],
    primavera: ["mela", "pera", "banana", "fragole", "kiwi", "carota", "finocchio", "asparagi", "piselli", "fagiolini", "zucchina", "spinaci", "bietola", "carciofo"],
    estate: ["pesca", "albicocca", "prugna", "melone", "anguria", "banana", "mirtilli", "carota", "zucchina", "fagiolini", "pomodoro", "melanzana", "peperone"],
    autunno: ["mela", "pera", "uva", "cachi", "prugna", "banana", "kiwi", "carota", "zucca", "broccolo", "cavolfiore", "finocchio", "porro", "spinaci", "bietola", "verza"]
  };
  // Porzione da servire, in parole
  const SERVE = {
    cereali: { pane: "una fettina morbida", patata: "mezza, schiacciata", "patata-dolce": "mezza, schiacciata", grano: "3 cucchiai di pastina", riso: "3 cucchiai di crema di riso", mais: "3 cucchiai di crema di mais", x: "3 cucchiai" },
    proteine: { uovo: "mezzo, sodo e ben schiacciato", ricotta: "2 cucchiaini", mozzarella: "un pezzetto tritato fine", parmigiano: "2 cucchiaini", lenticchie: "2 cucchiai, cotte e passate", ceci: "2 cucchiai, cotti e passati", fagioli: "2 cucchiai, cotti e passati", piselli: "2 cucchiai, schiacciati", x: "2 cucchiai, cotti e sminuzzati" },
    verdura: "2-3 cucchiai, cotta", frutta: "circa 80 g, grattugiata, schiacciata o cotta", grassi: "un cucchiaino a crudo"
  };
  const serve = (k, id) => (typeof SERVE[k] === "string" ? SERVE[k] : SERVE[k][id] || SERVE[k].x);

  return { FOOD, NUT, NUTS, levels, GROUPS, LIMIT, WHO, SEASON, VITA, VITC, LEAF, FATTY, MEAT, fam, range, need, freq, groupOf, parts, grams, day, week, penalty, serve, milkMl, isFruit, isVeg, isCereal, STARCH };
})();
