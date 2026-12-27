// Nido: lettura del menu (foto vera e testo), pasti di casa che lo completano, valutazione, chiusure, avvisi
const { open } = require("./lib"), fs = require("fs");
const WEEK = [["Pasta al pomodoro", "Platessa al forno", "Carote"], ["Riso e piselli", "Frittata", "Zucchine"], ["Pasta e lenticchie", "Finocchi"], ["Polenta", "Tacchino arrosto", "Broccoli"], ["Risotto alla zucca", "Ricotta", "Spinaci"]];
const SNACK = ["Yogurt", "Mela", "Banana", "Pane e olio", "Pera"], DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"];
const menu = o => ({ "k.nido": Object.assign({ cfg: { on: 1, days: [1, 2, 3, 4, 5], meals: ["pranzo", "merenda"], from: "2026-12-01", anchor: "2027-01-11", first: 0 }, w1: { days: WEEK.map((p, i) => ({ p, m: [SNACK[i]], x: 0 })) }, w2: { days: WEEK.map((p, i) => ({ p: WEEK[4 - i], m: [SNACK[4 - i]], x: 0 })) } }, o || {}) });
(async () => {
  const T = await open(), now = "2027-01-11T08:00:00+01:00";      // un lunedì senza feste
  const kid = { birth: T.ago(250, now) };

  /* Foto: la tabella viene disegnata, fotografata e letta davvero, poi controllata e salvata */
  const q = await T.browser.newPage({ viewport: { width: 1500, height: 1000 } });
  await q.setContent(`<body style="margin:40px;font:26px Arial;background:#f4f1ea"><h2 style="text-align:center">Menu invernale</h2><table border="1" style="border-collapse:collapse;width:100%;table-layout:fixed"><tr>${DAYS.map(d => `<th style="padding:12px">${d}</th>`).join("")}</tr>${[0, 1].map(w => `<tr>${DAYS.map((d, i) => `<td style="padding:14px;height:300px;vertical-align:top">${(w ? WEEK[4 - i] : WEEK[i]).map(x => `<div style="margin:12px 0">${x}</div>`).join("")}</td>`).join("")}</tr>`).join("")}</table></body>`);
  const img = await q.screenshot(); await q.close();
  const p = await T.page({ route: "nido", now, kid });
  await p.setInputFiles("input[data-act=nido-photo][capture]", { name: "menu.png", mimeType: "image/png", buffer: img });
  await p.waitForSelector("[data-act=nido-save]", { timeout: 60000 });
  await p.tap("[data-act=nido-save]");
  let n = await p.ls("k.nido");
  const low = l => l.map(x => x.toLowerCase());
  T.is("dalla foto: due settimane", [!!n.w1, !!n.w2, !!n.w3], [true, true, false]);
  T.is("dalla foto: i piatti sono nel giorno giusto", n.w1.days.map(x => low(x.p)), WEEK.map(low));
  T.is("la foto non viene salvata", JSON.stringify(await p.evaluate(() => Object.values(localStorage).join(""))).includes("data:image"), false);

  /* Foglio difficile: fotografato di lato e in prospettiva, una casella per portata, piatti diversi per gruppo, pagina delle note */
  const SIDE = [["PRIMA", [["riso alla zucca", "pasta e ceci", "polenta", "pasta al pomodoro", "I: PIATTO UNICO N<br>P: crema di carote con riso"], ["ricotta", "frittata", "tacchino arrosto", "platessa al forno", "I: pizza margherita N<br>P: pizza al pomodoro con ricotta"], ["Verdura cruda o cotta", "Zucchine", "Verdura cruda o cotta e<br>patate lesse", "Finocchi", "Carote"]]],
    ["SECONDA", [["pasta al pesto", "minestra di verdure<br>con pastina", "riso e piselli", "gnocchi al pomodoro", "pasta all'olio"], ["stracchino", "uova sode", "pollo al forno", "tortino di lenticchie", "merluzzo al limone"], ["Broccoli", "Verdura cruda o cotta", "Carote", "Spinaci", "Zucchine"]]]];
  const shot = async (html, w, h) => { const q = await T.browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1.4 }); await q.setContent(`<body style="margin:0;background:#4a443f;overflow:hidden">${html}</body>`); const b = await q.screenshot(); await q.close(); return b; };
  const paper = (inner, w, h) => `<div style="width:${h}px;height:${w}px;perspective:2600px"><div style="position:absolute;left:${(h - w) / 2}px;top:${(w - h) / 2}px;width:${w}px;height:${h}px;box-sizing:border-box;padding:70px;background:#efece6;font:25px 'Times New Roman',serif;transform:rotate(91.2deg) rotateX(9deg) rotateY(-7deg) scale(.86)">${inner}</div></div>`;
  const table = `<h2 style="text-align:center;margin:0 0 14px">MENU' MENSILE</h2><table border="1" style="border-collapse:collapse;width:100%;table-layout:fixed;text-align:center"><tr><th></th>${["LUNEDI'", "MARTEDI'", "MERCOLEDI'", "GIOVEDI'", "VENERDI'"].map(d => `<th style="text-align:left">${d}</th>`).join("")}</tr>${SIDE.map(([n, rows]) => rows.map((r, i) => `<tr>${i ? "" : `<td rowspan="3">${n}<br>SETTIMANA</td>`}${r.map(c => `<td style="height:105px">${c}</td>`).join("")}</tr>`).join("")).join("")}</table>`;
  const legend = `<h2 style="text-align:center">NOTE AL MENU'</h2>${["I: Scuola dell'Infanzia &nbsp; N: Nido &nbsp; P: sezione primavera", "Ogni pasto è accompagnato da pane comune fresco", "Verdure cotte: spinaci, cavolfiore e broccolo", "Merenda di metà mattina: frutta fresca di stagione: mele, banane, kiwi", "Merenda di metà pomeriggio a rotazione: yogurt bianco, frutta frullata", "Il mese successivo ripartirà con la prima settimana"].map(t => `<p style="margin:26px 0;font:27px Arial">${t}</p>`).join("")}`;
  const [a1, a2] = await Promise.all([shot(paper(table, 1900, 1150), 1150, 1900), shot(paper(legend, 1900, 1150), 1150, 1900)]);
  const h = await T.page({ route: "nido", now, kid });
  await h.setInputFiles("input[data-act=nido-photo][multiple]", [{ name: "a.png", mimeType: "image/png", buffer: a1 }, { name: "b.png", mimeType: "image/png", buffer: a2 }]);
  await h.waitForSelector("[data-act=nido-save]", { timeout: 60000 });
  await h.tap("[data-act=nido-group][data-v=I]"); await h.tap("[data-act=nido-edit][data-w='0'][data-k='4']");
  T.is("si può scegliere un altro gruppo", (await h.inputValue(".sheet [name=p]")).split("\n"), ["Pizza margherita", "Carote"]);
  await h.tap(".sheet [data-act=close]"); await h.tap("[data-act=nido-group][data-v=N]"); await h.tap("[data-act=nido-save]");
  n = await h.ls("k.nido");
  const plain = c => c.replace("<br>", " ").toLowerCase(), want = SIDE.map(([, rows]) => DAYS.map((_, d) => rows.map(r => plain(r[d]))));
  want[0][4] = ["crema di carote con riso", "pizza al pomodoro con ricotta", "carote"];
  T.is("foglio di lato e in prospettiva: ogni piatto nella sua casella", [n.w1, n.w2].map(w => w.days.map(x => low(x.p).filter(t => t !== "pane"))), want);
  T.is("dalle note: pane, merende, ogni mese dalla prima settimana", [n.w1.days[0].p.includes("Pane"), n.w1.days[0].m, n.cfg.month, ["spinaci", "cavolfiore", "kiwi"].every(x => n.cfg.list.includes(x))], [true, ["Frutta fresca di stagione a metà mattina", "Merenda a rotazione"], 1, true]);
  await h.go("settimana");
  T.is("l'11 gennaio è il secondo lunedì: seconda settimana", await h.textContent(".wk-slot.nido"), /Pasta al pesto/);
  await h.ctx.close();

  /* Testo incollato e correzione di un giorno */
  await p.tap("[data-act=nido-hand]"); await p.tap("[data-act=nido-stop]");
  await p.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "nido-paste"; document.querySelector("main, #view, #app").appendChild(b); b.click(); });
  await p.fillF("t", "Lunedì: pasta al ragù, carote. Merenda: yogurt\nMartedì: riso all'olio, merluzzo, zucchine\nMercoledì: minestrone, frittata\nGiovedì: pasta e ceci, finocchi\nVenerdì: polenta, coniglio, spinaci"); await p.save();
  await p.tap("[data-act=nido-edit][data-w='0'][data-k='1']");
  T.is("sotto il giorno si vedono i cibi riconosciuti", await p.textContent("#ndFound"), /riso.*merluzzo.*zucchin/i);
  await p.fillF("p", "Riso all'olio\nTrota\nZucchine"); await p.save(); await p.tap("[data-act=nido-save]");
  n = await p.ls("k.nido");
  T.is("testo incollato e corretto", [n.w1.days[0].p, n.w1.days[0].m, n.w1.days[1].p[1], n.w2 || null], [["Pasta al ragù", "Carote"], ["Yogurt"], "Trota", null]);
  await p.ctx.close();

  /* Proposta: solo i pasti di casa, equilibrati con quelli del nido */
  const a = await T.page({ route: "settimana", now, kid, data: menu() });
  const kinds = await a.evaluate(() => ["Pollo arrosto", "Coniglio", "Carne bianca ai ferri", "Vitello", "Lonza di maiale", "Agnello", "Pasta al ragù di carne", "Arrosto", "Polpette", "Pastina in brodo di carne"].map(t => { const d = window.Nido.dish(t), g = window.Nutri.groupOf(d.ids); return (g ? g.k : "-") + (d.tags.includes("carne?") ? "?" : ""); }));
  T.is("carne bianca e carne rossa", kinds, ["bianca", "bianca", "bianca", "rossa", "rossa", "rossa", "rossa", "rossa?", "rossa?", "-"]);
  const wk = await a.evaluate(() => { const f = (list) => { const w = window.Nutri.week(Array.from({ length: 7 }, (_, i) => ({ d: "2027-01-" + (11 + i), meals: ["pranzo", "cena"].map((m, j) => ({ m, ids: ["riso", "carota", list[i * 2 + j]], oil: true })) })), { age: 8, of: () => ({ age: 8, feed: "misto", want: [] }) }); return { g: w.groups.filter(x => window.Nutri.fam(x.k) === "carne").map(x => [x.v, x.min, x.max, x.ok]), t: w.tips.map(x => x.t).filter(t => /^Carne [\dbr]/.test(t)) }; };
    const X = ["ceci", "uovo", "ceci", "merluzzo", "ricotta", "salmone", "ceci", "ceci", "uovo"]; return [f(["manzo", "maiale", "agnello", "pollo", "pollo"].concat(X)), f(["pollo", "tacchino", "coniglio", "ceci", "ceci"].concat(X)), f(["pollo", "tacchino", "coniglio", "manzo", "manzo"].concat(X)), f(["pollo", "tacchino", "manzo", "ceci", "ceci"].concat(X))]; });
  T.is("troppa carne rossa", wk[0], { g: [[2, 2, 3, 0], [3, 1, 2, 1]], t: ["Carne rossa: 3 volte, meglio non più di 2: alterna con pollo, tacchino o coniglio."] });
  T.is("carne rossa assente", wk[1], { g: [[3, 2, 3, 0], [0, 1, 2, -1]], t: ["Carne rossa: nessuna volta, meglio 1-2: è la più ricca di ferro."] });
  T.is("troppa carne in tutto", wk[2].t, ["Carne 5 volte fra bianca e rossa: in tutto meglio non più di 4."]);
  T.is("due bianche e una rossa vanno bene", wk[3].t, []);
  T.is("cinque pranzi e cinque merende al nido", await a.locator(".wk-slot.nido").count(), 10);
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await a.tap("[data-act=plan-auto]");
    const plan = await a.ls("k.plan");
    seen.push({ over: DAYS.filter((d, k) => { const x = plan["2027-01-" + (11 + k)]; return x && (x.pranzo || x.merenda); }).length, dinners: Object.values(plan).filter(x => x.cena).length,
      meat: (await a.locator(".fq-row", { hasText: "Carne" }).allTextContents()).map(x => Number(x.match(/(\d)\d-\d$/)[1])), level: await a.textContent(".wk-info .ev-head"), off: await a.locator(".fq-row.off").count(), days: await a.locator(".wk-eval.ok").count(),
      same: await a.evaluate(({ plan, W }) => W.filter((w, k) => { const c = (plan["2027-01-" + (11 + k)] || {}).cena, r = c && window.RECIPES.find(x => x.id === c); return r && /pesce|platessa|merluzzo/i.test(w.join()) && /platessa|merluzzo|orata|salmone/i.test(r.t); }).length, { plan, W: WEEK }) });
  }
  T.is("niente proposte dove mangia al nido", seen.filter(x => x.over), []);
  T.is("la cena c'è sempre", seen.filter(x => x.dinners < 7), []);
  T.is("pesce a pranzo al nido: niente pesce a cena", seen.filter(x => x.same), []);
  T.is("le settimane proposte sono equilibrate", seen.filter(x => !/equilibrata|Buona/.test(x.level) || x.off > 1).map(x => x.level), []);
  T.is("proposta: carne bianca 2-3, rossa 1-2, in tutto non più di 4", seen.map(x => x.meat).filter(([b, r]) => b < 2 || b > 3 || r < 1 || r > 2 || b + r > 4), []);
  T.is("almeno sei giornate complete su sette", seen.filter(x => x.days < 6).map(x => x.days), []);
  await a.tap("[data-act=week-eval]");
  T.is("la valutazione elenca i nutrienti e le fonti", await a.textContent(".sheet"), /Ferro[\s\S]*Calcio[\s\S]*Vitamina[\s\S]*OMS/);
  await a.tap(".sheet [data-act=close]"); await a.tap("[data-act=day-eval]");
  T.is("la valutazione del giorno comprende il nido", await a.textContent(".sheet"), /al nido[\s\S]*Platessa al forno/);
  await a.tap(".sheet [data-act=close]");

  /* Diario, giorno a casa, feste, settimane che ruotano */
  await a.tap("[data-act=nido-slot][data-m=pranzo]"); await a.tap("[data-act=nido-eat]"); await a.save();
  const log = (await a.ls("k.diary")).filter(x => x.rec === "nido");
  T.is("«Segna nel diario» registra i cibi del nido", [log.length, log[0].slot, log[0].foods.includes("platessa"), log[0].foods.includes("carota")], [1, "pranzo", true, true]);
  await a.tap("[data-act=nido-slot][data-d='2027-01-12']"); await a.tap("[data-act=nido-off]");
  T.is("un giorno a casa torna fra le proposte", await a.locator(".wk-slot.nido[data-d='2027-01-12']").count(), 0);
  await a.tap("[data-act=week-move][data-d='7']");
  T.is("la settimana dopo segue la seconda del menu", await a.textContent(".wk-slot.nido"), /Risotto alla zucca/);
  await a.ctx.close();
  const f = await T.page({ route: "settimana", now: "2027-01-04T08:00:00+01:00", kid, data: menu() });
  T.is("il 6 gennaio il nido è chiuso", [await f.locator(".wk-slot.nido[data-d='2027-01-06']").count(), await f.locator(".wk-slot.nido[data-d='2027-01-07']").count()], [0, 2]);
  await f.ctx.close();

  /* Avvisi: cibi mai provati e reazioni */
  const foods = T.foods(["carota", "zucca", "patata", "zucchina", "riso", "mela", "pera", "tacchino", "platessa", "lenticchie", "yogurt", "grano"], now); foods.uovo = { date: T.ago(20, now), r: "reaz", n: 1, note: "", log: [T.ago(20, now)] };
  const w = await T.page({ route: "nido", now, kid, data: Object.assign(menu(), { "k.foods": foods }) });
  T.is("reazione all'uovo: avvisate il nido", await w.textContent(".note.danger"), /Avvisate il nido[\s\S]*uovo/i);
  T.is("cibi del nido ancora da provare a casa", await w.textContent("#view, main, #app"), /Da provare prima a casa[\s\S]*(Spinaci|Finocchio|Broccol)/);
  await w.go("oggi");
  T.is("«Menu di oggi» mostra il nido", await w.textContent(".tm-row"), /al nido[\s\S]*Platessa/);
  await w.go("settimana"); await w.tap("[data-act=plan-auto]"); await w.tap("[data-act=menu-pdf]");
  const [dl] = await Promise.all([w.waitForEvent("download"), w.click("[data-act=pdf-menu][data-v=save]")]);
  T.is("il PDF con nido e valutazione è valido", fs.readFileSync(await dl.path()).slice(0, 5).toString(), "%PDF-");
  await w.ctx.close();

  /* Profilo in sola lettura e porzioni/frequenze dei cibi */
  const r = await T.page({ route: "nido", now, kid, data: Object.assign(menu(), { sync: { url: "", key: "x", ro: true } }) });
  T.is("quante volte: ogni cibo ha un'indicazione", await r.evaluate(() => window.FOODS.filter(x => { const y = Nutri.freq(x.id); return !(y && y[0] && y[1]); }).map(x => x.id)), []);
  T.is("ogni cibo ha i valori nutrizionali", await r.evaluate(() => window.FOODS.filter(x => !Nutri.FOOD[x.id]).map(x => x.id)), []);
  await r.ctx.close();
  const s = await T.page({ route: "settimana", now, kid: { birth: T.ago(190, now) }, data: { "k.foods": T.foods(["carota", "mela", "riso"], now) } });
  await s.tap("[data-act=plan-auto]");
  T.is("a sei mesi con pochi cibi: nessun rimprovero", [await s.locator(".wk-eval.low").count(), /Si può migliorare/.test(await s.textContent("#app"))], [0, false]);
  await s.ctx.close();
  await T.end();
})();
