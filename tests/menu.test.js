// Menu della settimana: due dosi, seconda dose entro il giorno dopo, spesa e PDF
const { open, TRIED } = require("./lib"), fs = require("fs");
const next = d => { const x = new Date(d + "T12:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const lefts = plan => Object.keys(plan).flatMap(d => Object.entries((plan[d] || {}).left || {}).filter(([, v]) => v).map(([m, ref]) => ({ d, m, sd: ref.split("|")[0], sm: ref.split("|")[1] })));
(async () => {
  const T = await open();
  for (let k = 0; k < 4; k++) {     // le proposte sono casuali: più giri
    const p = await T.page({ route: "settimana", kid: { snack: k % 2 === 1 } });
    await p.tap("[data-act=plan-auto]");
    const plan = await p.ls("k.plan"), doses = await p.evaluate(() => window.RECIPE_DOSES), L = lefts(plan);
    T.is(`giro ${k + 1}: ci sono seconde dosi`, L.length > 3, true);
    T.is(`giro ${k + 1}: la seconda dose è la stessa ricetta, entro il giorno dopo`, L.filter(x => plan[x.sd][x.sm] !== plan[x.d][x.m] || !(x.sd === x.d || next(x.sd) === x.d)), []);
    T.is(`giro ${k + 1}: niente seconda dose per le ricette da mangiare subito`, L.filter(x => doses[plan[x.d][x.m]].domani === false), []);
    const recipes = await p.evaluate(() => Object.fromEntries(window.RECIPES.map(r => [r.id, r.al])));
    const ids = [...new Set(Object.values(plan).flatMap(x => ["pranzo", "merenda", "cena"].map(m => x[m]).filter(Boolean)))];
    T.is(`giro ${k + 1}: nessun allergene non ancora introdotto`, ids.filter(i => recipes[i].some(a => ["arachidi", "guscio", "sesamo", "crostacei", "soia"].includes(a))), []);
    await p.ctx.close();
  }
  const p = await T.page({ route: "settimana" });
  await p.tap("[data-act=plan-auto]");
  await p.tap("[data-act=menu-pdf]");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=pdf-menu][data-v=save]")]);
  const buf = fs.readFileSync(await dl.path());
  T.is("il PDF è valido", [buf.slice(0, 5).toString(), /%%EOF\s*$/.test(buf.toString("latin1")), /^menu-\d{4}-\d\d-\d\d\.pdf$/.test(dl.suggestedFilename())], ["%PDF-", true, true]);
  if (await p.sheet()) await p.tap(".sheet [data-act=close]");
  await p.tap("[data-act=shop-add-plan]");
  const n1 = (await p.ls("shop")).filter(x => !x.del).length;
  await p.tap(".shop-chk"); await p.go("settimana"); await p.tap("[data-act=shop-add-plan]");
  T.is("rifare la spesa non aggiunge doppioni, nemmeno di quello già preso", (await p.ls("shop")).filter(x => !x.del).length, n1);
  T.is("niente acqua nella lista", (await p.ls("shop")).filter(x => !x.del && /\bacqua\b/i.test(x.t)).map(x => x.t), []);
  // da una ricetta al menu, e quando segno «Mangiata»
  await p.go("oggi"); const today = T.ago(0);
  T.is("«Menu di oggi» mostra pranzo e cena", await p.locator(".tm-row").count(), 2);
  await p.tap("[data-act=plan-eat]"); await p.save();
  T.is("«Mangiata» finisce nel diario con la ricetta", (await p.ls("k.diary")).filter(x => x.type === "pasto" && x.date === today && x.rec).length, 1);
  await T.end();
})();
