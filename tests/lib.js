// Attrezzi comuni per le prove: piccolo server locale, profilo di fantasia, rete esterna bloccata, errori raccolti.
// Si avviano tutte con: node tests/run.js   (serve Playwright con Chromium; CHROME=percorso per usare un altro browser)
const http = require("http"), fs = require("fs"), path = require("path");
let pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/node22/lib/node_modules/playwright"); }
const ROOT = path.join(__dirname, ".."), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/json", ".json": "application/json", ".woff2": "font/woff2" };
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const TRIED = ["carota", "zucca", "patata", "zucchina", "finocchio", "riso", "mais", "tapioca", "mela", "pera", "banana", "tacchino", "pollo", "manzo", "coniglio", "merluzzo", "platessa", "orata", "lenticchie", "ceci", "fagioli", "yogurt", "ricotta", "parmigiano", "uovo", "avena", "grano", "pane", "broccolo", "piselli"];

function serve() {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); r.end(fs.readFileSync(f));
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

async function open() {
  const server = await serve(), base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const T = { browser, base, errs: [], bad: 0, n: 0 };
  const now0 = new Date("2026-12-28T10:00:00+01:00");      // un lunedì qualsiasi
  const ago = (n, now) => iso(new Date((now ? new Date(now) : now0).getTime() - n * 864e5));
  T.ago = ago;
  T.is = (name, got, want) => {
    T.n++;
    const a = JSON.stringify(got), b = JSON.stringify(want), ok = want instanceof RegExp ? want.test(String(got)) : a === b;
    if (!ok) T.bad++;
    console.log((ok ? "  ok   " : "  NO   ") + name + (ok ? "" : "\n         avuto:  " + a + "\n         atteso: " + (want instanceof RegExp ? want : b)));
  };
  T.foods = (ids, now) => Object.fromEntries(ids.map((id, i) => [id, { date: ago(4 + i * 2, now), r: "si", n: 3, note: "", log: [ago(4 + i * 2, now), ago(3 + i % 3, now)] }]));
  T.page = async (o) => {
    o = Object.assign({ route: "oggi", w: 390, h: 844, now: now0.toISOString() }, o || {});
    const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, isMobile: true, hasTouch: true, deviceScaleFactor: o.dpr || 1, locale: "it-IT", timezoneId: "Europe/Rome", colorScheme: o.dark ? "dark" : "light", acceptDownloads: true, serviceWorkers: "block" });
    if (o.now) await ctx.clock.install({ time: new Date(o.now) });
    await ctx.addInitScript(u => { try { localStorage.setItem("pp.onboarded", "true"); } catch (e) { /* pagina vuota */ } Object.defineProperty(window, "PP_CONFIG", { value: { serviceUrl: u }, writable: false }); }, o.svc || "");
    await ctx.route(u => u.hostname !== "127.0.0.1" && u.protocol !== "blob:", r => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(6000);
    p.ctx = ctx; p.answers = []; p.asked = [];
    p.on("pageerror", e => T.errs.push(p.url().split("#")[1] + ": " + e.message));
    p.on("dialog", d => { p.asked.push(d.message()); const a = p.answers.length ? p.answers.shift() : true; return a ? d.accept() : d.dismiss(); });
    if (o.kid !== false) {
      const kid = Object.assign({ id: "k1", name: "Prova", birth: ago(240, o.now), sex: "m", feed: "misto" }, o.kid || {});
      await p.goto(base + "manifest.webmanifest");
      await p.evaluate(({ kid, data }) => {
        localStorage.setItem("pp.kids", JSON.stringify([kid])); localStorage.setItem("pp.activeKid", JSON.stringify(kid.id));
        Object.keys(data).forEach(k => localStorage.setItem("pp." + k.replace(/^k\./, "k.k1."), JSON.stringify(data[k])));
      }, { kid, data: Object.assign({ "k.foods": T.foods(TRIED, o.now) }, o.data || {}) });
    }
    await p.goto(base + "#/" + o.route); await p.waitForTimeout(150);
    p.go = async r => { await p.evaluate(r => { location.hash = "#/" + r; }, r); await p.waitForTimeout(120); };
    p.ls = k => p.evaluate(k => JSON.parse(localStorage.getItem("pp." + k)), k.replace(/^k\./, "k.k1."));
    p.toast = async () => (await p.textContent("#toast")).trim();
    p.tap = async s => { await p.locator(s).first().click(); await p.waitForTimeout(100); };
    p.fillF = (n, v) => p.fill(`.sheet [name="${n}"]`, v);
    p.save = async () => { await p.click(".sheet form button[type=submit]"); await p.waitForTimeout(150); };
    p.sheet = () => p.evaluate(() => !document.getElementById("sheet").hidden);
    return p;
  };
  T.end = async () => {
    T.is("nessun errore nella pagina", T.errs, []);
    await browser.close(); server.close();
    console.log(`${T.n - T.bad}/${T.n} prove riuscite`);
    process.exitCode = T.bad ? 1 : 0;
  };
  return T;
}
module.exports = { open, iso, TRIED };
