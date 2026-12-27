// Condivisione tra telefoni, con il vero servizio eseguito in locale
const { open } = require("./lib"), service = require("./servizio-finto"), path = require("path");
const ICON = path.join(__dirname, "../icons/icon-512.png");
const cfg = (url, c, more) => Object.assign({ v: 2, url, secret: c.repeat(32), seq: 0, meta: {}, last: 0, err: "" }, more || {});
const until = async (f, ms) => { const t = Date.now(); let v; while (Date.now() - t < (ms || 9000)) { v = await f(); if (v) return v; await new Promise(r => setTimeout(r, 120)); } return v; };
(async () => {
  const T = await open(), s = await service();
  const page = o => T.page(Object.assign({ now: null, svc: s.url }, o));
  const wake = p => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const inviteCode = (url, c) => "PP2-" + Buffer.from(JSON.stringify({ u: url, s: c.repeat(32) })).toString("base64url");

  const deletions = async () => {
    const A = await page({ data: { sync: cfg(s.url, "A"), "k.growth": [{ id: "g1", date: T.ago(20), w: 8 }], "k.appts": [{ id: "ap1", type: "visita", t: "Visita", date: "2099-01-10", time: "", place: "", note: "" }], "k.questions": [{ id: "q1", q: "Dorme?", done: false }], shop: [{ id: "s1", t: "Pere", done: false }] } });
    await until(async () => (await A.ls("sync")).seq > 0);
    const B = await page({ kid: false }); await B.evaluate(c => localStorage.setItem("pp.sync", JSON.stringify(c)), cfg(s.url, "A")); await B.reload();
    await until(async () => (await B.ls("k.growth") || []).length);
    T.is("il secondo telefono riceve tutto", [(await B.ls("k.growth")).length, (await B.ls("k.appts")).length, (await B.ls("k.questions")).length, (await B.ls("shop")).length], [1, 1, 1, 1]);
    await B.reload(); await B.waitForTimeout(500);                 // l'app viene chiusa e riaperta
    await A.go("salute"); await A.tap("[data-act=ap-del]"); await A.tap("[data-v=crescita]"); await A.tap("[data-act=g-del]"); await A.tap("[data-v=domande]"); await A.tap("[data-act=q-del]");
    await A.go("spesa"); await A.tap("[data-act=shop-del]");
    const seq = (await A.ls("sync")).seq; await until(async () => (await A.ls("sync")).seq > seq); await wake(B);
    await until(async () => !(await B.ls("k.growth")).length);
    T.is("le cancellazioni arrivano anche dopo un riavvio", [(await B.ls("k.growth")).length, (await B.ls("k.appts")).length, (await B.ls("k.questions")).length, (await B.ls("shop")).filter(x => !x.del).length], [0, 0, 0, 0]);
  };

  const many = async () => {
    const d0 = Date.now(), diary = Array.from({ length: 2300 }, (_, i) => ({ id: "l" + i, date: new Date(d0 - Math.floor(i / 14) * 864e5).toISOString().slice(0, 10), type: "latte", time: "10:00", kind: "seno", min: 10 }));
    const A = await page({ route: "impostazioni", data: { "k.diary": diary } });
    await A.tap("[data-act=sync-start]");
    const c = await until(async () => { const x = await A.ls("sync"); return x && x.seq > 2300 ? x : null; }, 25000);
    T.is("un diario con più di 2000 voci si condivide", [!!c, c && c.err], [true, ""]);
  };

  const join = async () => {
    const mine = { "k.diary": [{ id: "l1", date: T.ago(2), type: "nota", t: "ciao", time: "" }] }, dead = await service(); dead.down = true;
    const doJoin = async (p, code) => { await p.tap("[data-act=sync-join]"); await p.fill("#syncJoinForm textarea", code); await p.click("#syncJoinForm button[type=submit]"); };
    const J = await page({ route: "impostazioni", data: mine }); await doJoin(J, inviteCode(dead.url, "C"));
    await until(async () => /non risponde/.test(await J.toast()), 12000);
    T.is("invito con il servizio fermo: i dati restano", [(await J.ls("kids")).length, (await J.ls("k.diary")).length, await J.ls("sync")], [1, 1, null]);
    const K = await page({ route: "impostazioni", data: mine }); await doJoin(K, inviteCode(s.url, "D"));
    await until(async () => ((await K.ls("sync")) || {}).seq > 0);
    T.is("invito a uno spazio vuoto: si caricano i propri dati", [(await K.ls("kids")).length, (await K.ls("k.diary")).length], [1, 1]);
    dead.close();
  };

  const photos = async () => {
    const A = await page({ route: "diario", data: { sync: cfg(s.url, "E") } });
    await A.tap("[data-act=log-add][data-type=foto]"); await A.setInputFiles("[data-act=lg-photo]", ICON); await A.waitForTimeout(500); await A.save();
    await until(async () => !(await A.ls("photoQueue") || []).length);
    await A.go("impostazioni"); await A.tap("[data-act=sync-leave]");
    const before = s.log.filter(x => x.a === "blob-put").length;
    await A.tap("[data-act=sync-start]"); await until(() => s.log.filter(x => x.a === "blob-put").length > before);
    T.is("in uno spazio nuovo ripartono anche le foto", s.log.filter(x => x.a === "blob-put").length > before, true);
    if (await A.sheet()) { await A.keyboard.press("Escape"); await A.waitForTimeout(100); }
    await A.tap("[data-act=reset]"); await A.waitForTimeout(500);
    const left = await A.evaluate(() => new Promise(r => { const q = indexedDB.open("piccoli-passi", 1); q.onsuccess = () => { const g = q.result.transaction("photos").objectStore("photos").getAllKeys(); g.onsuccess = () => r(g.result); }; }));
    T.is("«Cancella tutti i dati» toglie anche le foto", left, []);
  };

  const readonly = async () => {
    const R = await page({ route: "salute", data: { sync: cfg(s.url, "F", { ro: true }), "k.appts": [{ id: "a", type: "visita", t: "V", date: "2099-01-01" }] } });
    await R.tap("[data-act=ap-del]"); await R.go("settimana"); await R.tap("[data-act=plan-auto]");
    T.is("in sola lettura non si modifica niente", [(await R.ls("k.appts")).length, await R.ls("k.plan")], [1, null]);
    await R.go("impostazioni"); await R.tap("[data-act=sync-invite]");
    const code = (await R.inputValue("#inviteText")).match(/PP2-([A-Za-z0-9_-]+)/)[1];
    T.is("chi è in sola lettura può invitare solo in sola lettura", JSON.parse(Buffer.from(code, "base64url").toString()).r != null || /ro|r":1/.test(Buffer.from(code, "base64url").toString()), true);
  };

  const tools = async () => {
    const A = await page({ route: "strumenti/lista-casa", data: { sync: cfg(s.url, "G") } });
    await A.locator("[data-act=check-toggle]").first().click(); await A.go("strumenti/dentini"); await A.tap("[data-act=tooth][data-id=id1]"); await A.save();
    await A.go("nido"); await A.tap("[data-act=nido-hand]"); await A.tap("[data-act=nido-edit][data-k='0']"); await A.fillF("p", "Pasta e ceci\nCarote"); await A.save(); await A.tap("[data-act=nido-save]");
    await until(async () => Object.keys((await A.ls("sync")).meta || {}).some(k => /teeth/.test(k)));
    const B = await page({ kid: false }); await B.evaluate(c => localStorage.setItem("pp.sync", JSON.stringify(c)), cfg(s.url, "G")); await B.reload();
    await until(async () => (await B.ls("k.teeth") || {}).id1);
    T.is("dentini e liste arrivano all'altro telefono", [!!(await B.ls("k.teeth")).id1.d, !!(await B.ls("checks"))["casa.prese"]], [true, true]);
    await until(async () => ((await B.ls("k.nido")) || {}).w1);
    T.is("anche il menu del nido", [(await B.ls("k.nido")).w1.days[0].p, (await B.ls("k.nido")).cfg.on], [["Pasta e ceci", "Carote"], 1]);
    await B.go("strumenti/lista-casa"); await B.locator("[data-act=check-toggle]").first().click();
    await until(async () => { await wake(A); return !(await A.ls("checks"))["casa.prese"]; });
    T.is("la spunta tolta torna indietro", (await A.ls("checks"))["casa.prese"], null);
  };

  const twoTabs = async () => {
    const A = await page({ route: "spesa" }), B = await A.ctx.newPage(); await B.goto(T.base + "#/spesa"); await B.waitForTimeout(300);
    const add = async (p, t) => { await p.fill("#shopForm input", t); await p.press("#shopForm input", "Enter"); await p.waitForTimeout(400); };
    await add(A, "Pere"); await add(B, "Mele"); await add(A, "Riso");
    T.is("due copie aperte dell'app non si cancellano a vicenda", (await A.ls("shop")).map(x => x.t).sort(), ["Mele", "Pere", "Riso"]);
  };

  await Promise.all([deletions(), many(), join(), photos(), readonly(), tools(), twoTabs()]);
  s.close(); await T.end();
})();
