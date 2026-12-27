// Esegue insieme tutte le prove della cartella (ognuna ha il suo server e il suo browser)
const { spawn } = require("child_process"), fs = require("fs"), path = require("path");
const only = process.argv.slice(2).find(a => a[0] !== "-");
const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".test.js") && (!only || f.includes(only)));
Promise.all(files.map(f => new Promise(ok => {
  const c = spawn(process.execPath, [path.join(__dirname, f)]); let out = "";
  c.stdout.on("data", d => { out += d; }); c.stderr.on("data", d => { out += d; });
  c.on("close", code => { console.log("\n== " + f + "\n" + (process.argv.includes("-v") || code ? out : out.trim().split("\n").pop())); ok(code ? 1 : 0); });
}))).then(r => { const bad = r.reduce((a, b) => a + b, 0); console.log(bad ? "\n" + bad + " file con prove non riuscite" : "\nTutto a posto"); process.exitCode = bad ? 1 : 0; });
