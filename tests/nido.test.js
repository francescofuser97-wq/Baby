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
  T.is("cinque pranzi e cinque merende al nido", await a.locator(".wk-slot.nido").count(), 10);
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await a.tap("[data-act=plan-auto]");
    const plan = await a.ls("k.plan");
    seen.push({ over: DAYS.filter((d, k) => { const x = plan["2027-01-" + (11 + k)]; return x && (x.pranzo || x.merenda); }).length, dinners: Object.values(plan).filter(x => x.cena).length,
      level: await a.textContent(".wk-info .ev-head"), off: await a.locator(".fq-row.off").count(), days: await a.locator(".wk-eval.ok").count(),
      same: await a.evaluate(({ plan, W }) => W.filter((w, k) => { const c = (plan["2027-01-" + (11 + k)] || {}).cena, r = c && window.RECIPES.find(x => x.id === c); return r && /pesce|platessa|merluzzo/i.test(w.join()) && /platessa|merluzzo|orata|salmone/i.test(r.t); }).length, { plan, W: WEEK }) });
  }
  T.is("niente proposte dove mangia al nido", seen.filter(x => x.over), []);
  T.is("la cena c'è sempre", seen.filter(x => x.dinners < 7), []);
  T.is("pesce a pranzo al nido: niente pesce a cena", seen.filter(x => x.same), []);
  T.is("le settimane proposte sono equilibrate", seen.filter(x => !/equilibrata|Buona/.test(x.level) || x.off > 1).map(x => x.level), []);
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
