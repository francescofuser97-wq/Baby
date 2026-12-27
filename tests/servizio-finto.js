// Esegue il vero servizio di sincronizzazione (sync/piccoli-passi-sync.gs) dentro Node, con un finto Google Drive in memoria
const fs = require("fs"), path = require("path"), vm = require("vm"), http = require("http"), crypto = require("crypto");
module.exports = function () {
  const files = [], props = {}; let n = 0;
  const mk = (name, txt) => {
    const f = { id: "f" + (++n), name, txt, trash: false };
    Object.assign(f, { getId: () => f.id, getName: () => name, isTrashed: () => f.trash, setTrashed: b => { f.trash = b; }, setContent: t => { f.txt = t; }, getSize: () => f.txt.length, getBlob: () => ({ getDataAsString: () => f.txt }) });
    files.push(f); return f;
  };
  const iter = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }, folder = { createFile: mk };
  const ctx = {
    console, JSON, Number, String, Date, Math, Object, Array,
    DriveApp: { createFile: mk, getFilesByName: nm => iter(files.filter(f => f.name === nm && !f.trash)), getFileById: id => files.find(f => f.id === id), getFoldersByName: () => iter([folder]), createFolder: () => folder,
      searchFiles: q => { const m = q.match(/contains '([^']+)'/)[1]; return iter(files.filter(f => f.name.includes(m) && !f.trash)); } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    Utilities: { DigestAlgorithm: { SHA_256: "sha256", MD5: "md5" }, computeDigest: (a, s) => crypto.createHash(a).update(s).digest(), base64EncodeWebSafe: b => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"), getUuid: () => crypto.randomUUID(), formatDate: d => d.toISOString().slice(0, 10) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, UrlFetchApp: { fetch() { throw new Error("niente rete"); } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) }
  };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "../sync/piccoli-passi-sync.gs"), "utf8"), ctx);
  const st = { files, log: [], down: false };
  const s = http.createServer((q, r) => {
    let b = ""; q.on("data", d => { b += d; });
    q.on("end", () => {
      r.setHeader("Access-Control-Allow-Origin", "*");
      if (st.down) { r.statusCode = 503; r.end("<html>fermo"); return; }
      const out = q.method === "POST" ? ctx.doPost({ postData: { contents: b } }) : ctx.doGet();
      if (q.method === "POST") { const j = JSON.parse(b); st.log.push({ a: j.action || "sync", n: (j.changes || []).length }); }
      r.setHeader("Content-Type", "application/json"); r.end(out.t);
    });
  });
  return new Promise(ok => s.listen(0, "127.0.0.1", () => ok(Object.assign(st, { url: "http://127.0.0.1:" + s.address().port + "/exec", close: () => s.close() }))));
};
