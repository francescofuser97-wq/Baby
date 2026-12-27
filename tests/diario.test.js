// Diario, misure, tasto Indietro e altri difetti corretti
const { open } = require("./lib");
(async () => {
  const T = await open();
  const p = await T.page({ route: "diario" }), today = T.ago(0), yest = T.ago(1);
  const add = async type => { await p.tap(`.lg-add [data-act=log-add][data-type=${type}], [data-act=log-add][data-type=${type}]`); };

  await add("sonno"); await p.fillF("time", "21:30"); await p.fillF("end", "06:45"); await p.save();
  let d = (await p.ls("k.diary")).find(x => x.type === "sonno");
  T.is("la notte segnata la mattina va al giorno prima", [d.date, d.endDate], [yest, today]);

  // reazione segnata per sbaglio
  await add("pasto"); await p.tap("#lgFoods [data-id=zucca]"); await p.tap('.sheet [data-act=lg-pick][data-v=reaz]'); await p.save();
  T.is("la reazione passa al cibo", (await p.ls("k.foods")).zucca.r, "reaz");
  const id = (await p.ls("k.diary")).find(x => x.type === "pasto").id;
  await p.tap(`[data-act=log-edit][data-id="${id}"]`); await p.tap('.sheet [data-act=lg-pick][data-v=si]'); await p.save();
  T.is("corretta la pappa, sparisce anche dal cibo", (await p.ls("k.foods")).zucca.r, "si");

  // «Invio» nella ricerca del cibo
  await add("pasto"); await p.fill("#lgFoodQ", "mela"); await p.press("#lgFoodQ", "Enter"); await p.waitForTimeout(80);
  T.is("«Invio» nella ricerca non salva la pappa", await p.sheet(), true);
  await p.tap(".sheet [data-act=close]");

  // valori impossibili
  await add("salute"); await p.fillF("temp", "abc"); await p.save();
  T.is("temperatura non valida rifiutata", await p.sheet(), true);
  await p.fillF("temp", "384"); await p.save();
  T.is("384 diventa 38,4", (await p.ls("k.diary")).find(x => x.type === "salute").temp, "38.4");
  await p.go("salute"); await p.tap("[data-v=crescita]"); await p.tap("[data-act=gr-add], [data-act=g-add], [data-act=log-add][data-type=misure]");
  await p.fillF("w", "88"); await p.save();
  T.is("88 kg rifiutati", await p.sheet(), true);
  await p.fillF("w", "8750"); await p.save();
  T.is("8750 grammi = 8,75 kg", (await p.ls("k.growth")).map(x => x.w), [8.75]);

  // tasto Indietro
  await p.go("oggi"); await p.go("diario"); await add("nota"); await p.fillF("t", "Una frase lunga");
  p.answers = [false]; await p.goBack().catch(() => {}); await p.waitForTimeout(200);
  T.is("Indietro con un modulo scritto: chiede e resta", [await p.sheet(), await p.inputValue(".sheet [name=t]"), p.url().split("#")[1]], [true, "Una frase lunga", "/diario"]);
  await p.goBack().catch(() => {}); await p.waitForTimeout(200);
  T.is("Indietro confermato: chiude solo il pannello", [await p.sheet(), p.url().split("#")[1]], [false, "/diario"]);
  await p.goBack().catch(() => {}); await p.waitForTimeout(250);
  T.is("ancora Indietro: torna a Oggi", p.url().split("#")[1], "/oggi");
  await p.go("diario"); await add("nota"); await p.tap(".sheet [data-act=close]"); await p.goBack().catch(() => {}); await p.waitForTimeout(300);
  T.is("pannello chiuso a mano: Indietro non va premuto due volte", p.url().split("#")[1], "/oggi");

  // posizione nella pagina
  await p.go("ricette"); await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(120);
  await p.go("ricetta/pappa-pollo"); await p.goBack().catch(() => {}); await p.waitForTimeout(250);
  T.is("tornando alle ricette si ritrova il punto", Math.abs(await p.evaluate(() => window.scrollY) - 900) < 60, true);

  // cucina con timer
  await p.go("ricetta/pappa-pollo"); await p.tap("[data-act=cook]"); await p.tap("[data-act=cook-next]"); await p.tap("[data-act=cook-timer]");
  await p.goBack().catch(() => {}); await p.waitForTimeout(200);
  T.is("Indietro chiude la cucina, non la ricetta", [await p.evaluate(() => document.getElementById("cook").hidden), p.url().split("#")[1]], [true, "/ricetta/pappa-pollo"]);
  await p.tap("[data-act=cook]");
  T.is("il timer va avanti", await p.textContent("#cookTimer"), /⏲️ \d+:\d\d/);
  await p.tap("[data-act=cook-close]");

  // indirizzi strani e testi lunghi
  for (const r of ["mese/none", "mese/2.5", "mese/99", "ricetta/%E0%A4%A", "ricetta/inesistente", "attivita/x", "sezione/x", "boh"]) {
    await p.go(r); T.is("#/" + r + " non resta vuota", (await p.textContent("#app")).trim().length > 15, true);
  }
  await p.go("spesa"); await p.fill("#shopForm input", "https://esempio.it/" + "a".repeat(200)); await p.press("#shopForm input", "Enter"); await p.waitForTimeout(150);
  T.is("un testo lunghissimo non allarga la pagina", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // appuntamenti in ordine di ora, data di un bilancio
  await p.ctx.close();
  const tom = T.ago(-1), q = await T.page({ data: { "k.appts": [{ id: "a1", type: "visita", t: "Pomeriggio", date: tom, time: "15:30" }, { id: "a2", type: "visita", t: "Mattina", date: tom, time: "09:00" }] } });
  T.is("prima l'appuntamento delle 9", await q.textContent("#app"), /Prossimo appuntamento\s*Mattina/);
  await q.go("salute"); await q.evaluate(() => { [...document.querySelectorAll("#app details")].find(x => /non segnati/.test(x.textContent)).open = true; });
  await q.locator("details [data-act=h-toggle]").first().click(); await q.waitForTimeout(120);
  T.is("i gruppi aperti restano aperti", await q.evaluate(() => { const d = [...document.querySelectorAll("#app details")].find(x => /non segnati/.test(x.textContent)); return !d || d.open; }), true);
  await q.locator(".h-date").first().fill(T.ago(30)); await q.waitForTimeout(80);
  T.is("la data del bilancio si può correggere", Object.values(await q.ls("k.health")), [T.ago(30)]);
  await q.ctx.close();

  // nanna dimenticata
  const s = await T.page({ route: "diario", data: { "k.diary": [{ id: "x1", type: "sonno", date: T.ago(3), time: "14:00", end: null, kind: "nanna" }] } });
  await s.tap("[data-act=sleep-stop]");
  T.is("nanna dimenticata: chiede l'ora invece di segnare 70 ore", [await s.sheet(), (await s.ls("k.diary"))[0].end], [true, null]);
  await s.ctx.close();

  // nomi con apostrofo e simboli
  const n = await T.page({ kid: { name: "Niccolò D'Angelo <b>x</b>" }, data: { "k.growth": [{ id: "g1", date: today, w: 8.2, l: 70 }] } });
  for (const r of ["oggi", "diario", "mese", "impostazioni", "giochi", "salute"]) { await n.go(r); T.is("nome scritto bene in " + r, /&amp;|&#39;|undefined|NaN/.test(await n.innerText("#app")), false); }
  await T.end();
})();
