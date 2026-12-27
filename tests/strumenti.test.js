// Strumenti: può mangiarlo, prossima nanna, dentini, liste, rumore, scadenze, documenti in PDF, ricerca
const { open } = require("./lib"), fs = require("fs"), { execFileSync } = require("child_process");
const pdfText = buf => {     // testo del PDF, se c'è pdftotext; altrimenti il contenuto grezzo
  try { return execFileSync("pdftotext", ["-layout", "-", "-"], { input: buf }).toString(); } catch (e) { return buf.toString("latin1"); }
};
const save = async (p, act) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(`[data-act=${act}][data-v=save]`)]); const b = fs.readFileSync(await d.path()); if (process.env.OUT) fs.writeFileSync(process.env.OUT + "/" + d.suggestedFilename(), b); return pdfText(b); };
(async () => {
  const T = await open(), today = T.ago(0);
  const diary = [];
  for (let i = 1; i < 12; i++) diary.push({ id: "n" + i, type: "sonno", date: T.ago(i), time: "20:30", end: "06:40", endDate: T.ago(i - 1), kind: "notte" }, { id: "b" + i, type: "latte", kind: "biberon", ml: 180 + i, date: T.ago(i), time: "16:00" }, { id: "p" + i, type: "pannolino", kind: "cacca", cons: "morbida", col: "marrone", date: T.ago(i), time: "09:00" });
  diary.push({ id: "f1", type: "salute", date: today, time: "07:30", temp: "38.4", med: "Paracetamolo", sym: "Naso chiuso" });
  const more = { "k.diary": diary, "k.growth": [{ id: "g1", date: T.ago(3), w: 8.4, l: 70.5, h: 44.5 }, { id: "g0", date: T.ago(60), w: 7.4, l: 66 }], "k.questions": [{ id: "q1", q: "Quando iniziare le uova intere?", done: false }], "k.ms": {}, contacts: { pedName: "Dott. Rossi", pedTel: "0444 000000" } };
  const p = await T.page({ now: "2026-12-28T08:10:00+01:00", data: more });

  T.is("prossima nanna da ore di veglia e sveglia delle 6:40", await p.innerText(".nap"), /Sveglio da 1 h 30[\s\S]*tra le 09:10 e le 10:10/);
  T.is("febbre e farmaci: quanto tempo è passato", await p.innerText(".fever"), /38,4 °C\s*40 min fa[\s\S]*Paracetamolo\s*40 min fa/);
  await p.tap("[data-act=log-add][data-type=latte]"); 
  if (!(await p.isVisible("#lgMl"))) await p.tap(".sheet [data-act=lg-pick][data-v=biberon]");
  T.is("biberon: quantità dell'ultima volta, niente durata", [await p.inputValue("[name=ml]"), await p.isVisible("#lgMin")], ["181", false]);
  await p.tap(".sheet [data-act=lg-pick][data-v=seno]"); await p.save();
  T.is("al seno non restano i ml", (await p.ls("k.diary")).filter(x => x.date === today && x.type === "latte").map(x => x.ml), [""]);

  await p.go("posso"); await p.fill("[data-input=ceQ]", "miele"); await p.waitForTimeout(80);
  T.is("miele a 8 mesi: non ancora", await p.innerText("#results"), /Miele\s*dai 12 mesi\s*⛔ Non ancora[\s\S]*Mai prima dell'anno/);
  await p.fill("[data-input=ceQ]", "UVA"); await p.waitForTimeout(80);
  T.is("uva: con attenzione", await p.innerText("#results"), /Uva[\s\S]*Con attenzione/);

  await p.go("strumenti/dentini"); T.is("venti dentini", await p.locator(".tooth").count(), 20);
  await p.tap("[data-act=tooth][data-id=id1]"); await p.fill(".sheet [name=d]", T.ago(20)); await p.save();
  let dt = (await p.ls("k.diary")).filter(x => /dentino/.test(x.t || ""));
  T.is("il dentino va nel diario alla sua data", [dt.length, dt[0].date, (await p.ls("k.teeth")).id1.d], [1, T.ago(20), T.ago(20)]);
  await p.tap("[data-act=tooth][data-id=id1]"); await p.tap("[data-act=tooth-del]");
  T.is("tolto il dentino, sparisce anche dal diario", [(await p.ls("k.diary")).filter(x => /dentino/.test(x.t || "")).length, (await p.ls("k.teeth")).id1], [0, null]);
  await p.tap("[data-act=tooth][data-id=is1]"); await p.save();

  await p.go("strumenti/lista-casa"); await p.locator("[data-act=check-toggle]").first().click(); await p.waitForTimeout(80);
  T.is("spunta salvata", (await p.ls("checks"))["casa.prese"], today);
  await p.go("strumenti/liste"); T.is("avanzamento", await p.innerText("#app"), /Casa sicura[\s\S]*1\/\d\d/);

  await p.go("strumenti/rumore");
  await p.evaluate(() => { const f = URL.createObjectURL; window.__wav = []; URL.createObjectURL = b => { window.__wav.push(b); return f.call(URL, b); }; });
  for (const k of ["bianco", "marrone", "onde", "cuore"]) {
    await p.click(`[data-act=noise-play][data-k=${k}]`); await p.waitForTimeout(250);
    T.is("suono " + k + " in funzione", await p.locator("[data-noise-left]").count(), 1);
  }
  // un solo file lungo quanto il timer, senza stacchi dove i pezzi si toccano
  const wav = await p.evaluate(async () => Promise.all(window.__wav.map(async (b, n) => {
    const h = new DataView(await b.slice(0, 44).arrayBuffer()), sr = h.getUint32(24, true), step = sr * (n === 3 ? 8 : 16) * 2;
    const y = new Int16Array(await b.slice(44 + step - sr, 44 + step + sr).arrayBuffer()), rms = (a, z) => Math.sqrt(y.slice(a, z).reduce((s, v) => s + v * v, 0) / (z - a)), m = y.length / 2;
    let top = 0; for (let i = 1; i < y.length; i++) if (i !== m) top = Math.max(top, Math.abs(y[i] - y[i - 1]));
    return { min: (b.size - 44) / 2 / sr / 60 >= 30, head: h.getUint32(40, true) === b.size - 44, jump: Math.abs(y[m] - y[m - 1]) <= top, level: n > 1 || Math.abs(rms(m - 2000, m) / rms(m, m + 2000) - 1) < 0.5 };
  })));
  T.is("i suoni durano quanto il timer e non hanno stacchi", wav, Array(4).fill({ min: true, head: true, jump: true, level: true }));
  await p.click("[data-act=noise-timer][data-v='60']"); T.is("timer più lungo: il file si allunga", await p.evaluate(() => (window.__wav.slice(-1)[0].size - 44) / 2 / 22050 / 60 >= 60), true);
  await p.go("oggi"); T.is("il suono si ferma anche da Oggi", await p.locator("[data-act=noise-stop]").count(), 1);
  await p.tap("[data-act=noise-stop]"); T.is("fermato", await p.locator("[data-act=noise-stop]").count(), 0);

  await p.go("strumenti/aiuti"); T.is("ISEE in primo piano a dicembre", await p.locator("details.group[open]").first().innerText(), /ISEE/);
  await p.tap("[data-act=aid-rem][data-id=isee]"); T.is("promemoria al 31 gennaio", await p.inputValue(".sheet [name=start]"), "2027-01-31"); await p.save();
  T.is("promemoria salvato", (await p.ls("k.rem")).map(x => x.t), ["Rinnova l'ISEE"]);
  if (await p.sheet()) await p.tap(".sheet [data-act=close]");

  await p.go("strumenti/pediatra"); let t = await save(p, "pdf-ped");
  T.is("PDF per il pediatra", [/Riepilogo di Prova/, /8,4 kg/, /38,4/, /Paracetamolo/, /uova intere/, /Dentini spuntati: 1/, /morbida 11/].filter(r => !r.test(t)).map(String), []);
  await p.go("strumenti/scheda"); await p.fill("[name=p1Name]", "Anna"); await p.fill("[name=p1Tel]", "333 1234567"); await p.fill("[name=note]", "Si addormenta con il coniglio.\nLa sera vuole la lucina.");
  t = await save(p, "pdf-care");
  T.is("scheda per chi lo tiene, con quello appena scritto", [/Scheda di Prova/, /118/, /333 1234567/, /0444 000000/, /coniglio/, /lucina/, /miele/, /zucca/].filter(r => !r.test(t)).map(String), []);
  await p.go("emergenze"); await p.evaluate(() => { document.querySelector("#contactsForm").closest("details").open = true; }); await p.click("#contactsForm button[type=submit]"); await p.waitForTimeout(80);
  T.is("salvare i numeri d'emergenza non cancella quelli dei genitori", (await p.ls("contacts")).p1Tel, "333 1234567");

  await p.go("cerca"); await p.fill("#gQ", "tosse"); await p.waitForTimeout(100);
  await p.tap("#results [data-act=jump]"); await p.waitForTimeout(250);
  T.is("dalla ricerca alla guida giusta", [p.url().split("#")[1], await p.locator("[data-care=tosse-respiro][open]").count()], ["/salute", 1]);
  for (const [q, want] of [["miele", /Miele/], ["vaccino", /Vaccinazioni/], ["pappa zucca", /zucca/i], ["118", /Emergenze|Se ne parla/], ["xyzxyz", /Niente con/], ["d'olio", /Ricette/]]) { await p.go("cerca"); await p.fill("#gQ", q); await p.waitForTimeout(80); T.is("cerca «" + q + "»", await p.innerText("#results"), want); }

  // niente testo rotto e niente pagine più larghe dello schermo, dal più piccolo al più grande
  await Promise.all([[320, T.ago(240)], [390, T.ago(20)], [360, T.ago(900)]].map(async ([w, birth]) => {
    const q = await T.page({ w, h: 700, kid: { birth, name: "Massimiliano", sex: "f" }, data: more });
    for (const r of ["oggi", "diario", "posso", "strumenti", "strumenti/dentini", "strumenti/liste", "strumenti/lista-casa", "strumenti/lista-x", "strumenti/rumore", "strumenti/aiuti", "strumenti/pediatra", "strumenti/scheda", "cerca", "settimana", "spesa", "salute", "mese", "ricette", "impostazioni", "eventi", "giochi"]) {
      await q.go(r);
      const x = await q.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, t: document.getElementById("app").innerText }));
      if (x.w > 0 || /undefined|NaN|null|\[object/.test(x.t) || x.t.length < 30) T.is(`#/${r} a ${w} px`, [x.w, (x.t.match(/.{0,30}(undefined|NaN|null|\[object).{0,20}/) || [""])[0], x.t.length], "in ordine");
    }
    T.is(`tutte le pagine a ${w} px`, true, true); await q.ctx.close();
  }));
  await T.end();
})();
