"use strict";
(function () {
  const VERSION = "6.2.1";
  const app = document.getElementById("app");
  const sheet = document.getElementById("sheet");
  const sheetBackdrop = document.getElementById("sheetBackdrop");
  const DAY = 864e5;

  /* ---------------- Storage (solo su questo dispositivo) ---------------- */
  let toastTimer;   // qui in alto: raw.set può già mostrare un avviso durante l'avvio
  const raw = {
    get(k, d) { try { const v = localStorage.getItem("pp." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) {
      try { localStorage.setItem("pp." + k, JSON.stringify(v)); } catch (e) { toast("Non riesco a salvare su questo dispositivo"); }
      if (typeof onLocalChange === "function") onLocalChange(k);
    },
    del(k) { try { localStorage.removeItem("pp." + k); } catch (e) { /* ignore */ } }
  };
  // Dati di ogni figlio (salvati come "k.<id>.<chiave>") e dati in comune per la famiglia
  const KID_KEYS = ["foods", "ready", "done", "growth", "health", "appts", "questions", "diary", "plan", "ms", "rem", "remDone", "teeth", "nido"];
  const SHARED_KEYS = ["favs", "myEvents", "contacts", "evKm", "theme", "videos", "home", "shop", "checks"];
  let kids = raw.get("kids", null);
  let activeKid = raw.get("activeKid", null);
  if (!kids) {
    // Prima versione dell'app: un solo bambino. Diventa il primo profilo.
    kids = [];
    const old = raw.get("settings", null);
    if (old) {
      const id = "k1";
      kids.push(Object.assign({}, old, { id }));
      KID_KEYS.forEach(k => { const v = raw.get(k, null); if (v != null) raw.set("k." + id + "." + k, v); raw.del(k); });
      raw.del("settings");
      activeKid = id;
    }
    raw.set("kids", kids); raw.set("activeKid", activeKid);
  }
  if (!kids.some(k => k.id === activeKid)) activeKid = kids.length ? kids[0].id : null;

  const S = {
    get(k, d) {
      if (k === "settings") return kids.find(x => x.id === activeKid) || d || null;
      return raw.get(KID_KEYS.includes(k) ? "k." + activeKid + "." + k : k, d);
    },
    set(k, v) {
      if (k === "settings") {
        if (!kids.some(x => x.id === activeKid)) { activeKid = "k" + Date.now().toString(36); raw.set("activeKid", activeKid); }
        const obj = Object.assign({}, v, { id: activeKid });
        const i = kids.findIndex(x => x.id === activeKid);
        if (i >= 0) kids[i] = obj; else kids.push(obj);
        raw.set("kids", kids);
        settings = obj;
        return;
      }
      raw.set(KID_KEYS.includes(k) ? "k." + activeKid + "." + k : k, v);
    }
  };
  let searchIndex = null;   // indice della ricerca, creato al primo uso
  let settings, foods, ready, done, growth, health, appts, questions, diary, plan, ms, rem, remDone, teeth, nido;
  function loadKid() {
    settings = S.get("settings", null);
    foods = S.get("foods", {}); ready = S.get("ready", {}); done = S.get("done", {});
    growth = S.get("growth", []); health = S.get("health", {}); appts = S.get("appts", []); questions = S.get("questions", []);
    diary = S.get("diary", []); plan = S.get("plan", {}); ms = S.get("ms", {}); rem = S.get("rem", []); remDone = S.get("remDone", {}); teeth = S.get("teeth", {}); nido = S.get("nido", {});
  }
  loadKid();
  let favs = S.get("favs", {});
  let myEvents = S.get("myEvents", []);
  let evKm = S.get("evKm", 50);
  let theme = S.get("theme", "auto");
  let contacts = S.get("contacts", {});
  let videos = S.get("videos", {});
  let home = S.get("home", null);
  let shop = S.get("shop", []);
  let checks = S.get("checks", {});   // liste pronte: «lista.voce» → data in cui è stata spuntata
  function loadShared() {
    favs = S.get("favs", {}); myEvents = S.get("myEvents", []); videos = S.get("videos", {}); contacts = S.get("contacts", {}); home = S.get("home", null); shop = S.get("shop", []); checks = S.get("checks", {});
  }
  function switchKid(id) {
    activeKid = id; raw.set("activeKid", id); loadKid(); searchIndex = null; ui.wStart = ui.dSel = ui.dMon = ui.rDose = ui.nido = null;
  }
  const kidAge = k => { const keep = settings; settings = k; const a = age(); settings = keep; return a; };
  const ui = { apptScope: "kid", rAge: "ora", rCat: "tutte", rSeason: false, rFav: false, rQ: "", aArea: "tutte", aAll: false, playTab: "giochi", evTab: "prossimi", fQ: "", openCats: {}, healthTab: "agenda", gMetric: "weight" };

  /* ---------------- Utility ---------------- */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const daysBetween = (a, b) => Math.round((b - a) / DAY);
  function addMonths(d, n) {
    const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    r.setDate(Math.min(d.getDate(), last));
    return r;
  }
  const fmt = (d, o) => d.toLocaleDateString("it-IT", o || { day: "numeric", month: "long" });
  const dayN = () => { const t = today0(); return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY); };
  const pick = (arr, salt) => arr.length ? arr[(dayN() + (salt || 0)) % arr.length] : null;
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  const dayPrep = (dt, p) => ([8, 11].includes(dt.getDate()) ? { il: "l'", al: "all'", dal: "dall'" }[p] : p + " ");
  function season(d) {
    const m = (d || new Date()).getMonth();
    return m <= 1 || m === 11 ? "inverno" : m <= 4 ? "primavera" : m <= 7 ? "estate" : "autunno";
  }

  function age() {
    if (!settings || !settings.birth) return null;
    const b = parseISO(settings.birth), t = today0();
    if (b > t) return null;
    let m = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth();
    if (addMonths(b, m) > t) m--;
    const d = daysBetween(addMonths(b, m), t);
    const total = daysBetween(b, t);
    return { m, d, total, w: Math.floor(total / 7), birth: b, six: addMonths(b, 6) };
  }
  const ageM = () => { const a = age(); return a ? a.m : 6; };
  const name = () => (settings && settings.name ? esc(settings.name) : "Il tuo bimbo");
  const nameMid = () => (settings && settings.name ? esc(settings.name) : "il tuo bimbo");   // a metà frase
  const ofName = () => (settings && settings.name ? esc(settings.name) : "tuo figlio");   // dopo «di», «per», «a»
  function ageText(a) {
    if (!a) return "";
    if (a.m === 0) return plural(a.d, "giorno", "giorni");
    if (a.m >= 24) { const y = Math.floor(a.m / 12), mm = a.m % 12; return plural(y, "anno", "anni") + (mm ? " e " + plural(mm, "mese", "mesi") : ""); }
    return plural(a.m, "mese", "mesi") + (a.d ? " e " + plural(a.d, "giorno", "giorni") : "");
  }

  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  const segLabel = l => l.replace(/^(\S+)\s+/, '<span class="se" aria-hidden="true">$1</span>');
  const mapsUrl = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);

  /* ---------------- Tema chiaro / scuro ---------------- */
  function applyTheme() {
    const root = document.documentElement;
    if (theme === "light" || theme === "dark") root.dataset.theme = theme; else delete root.dataset.theme;
    const dark = theme === "dark" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.setAttribute("content", dark ? "#1E1A18" : "#FFF8F1"); m.removeAttribute("media"); });
  }
  applyTheme();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  /* ---------------- Sheet (pannello dal basso) ---------------- */
  function openSheet(html) {
    sheet.innerHTML = html; sheet.hidden = false; sheetBackdrop.hidden = false; sheet.scrollTop = 0; sheetDirty = false;
    document.body.style.overflow = "hidden"; guardBack();
    const f = sheet.querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 50);
  }
  let sheetDirty = false;   // nel pannello è stato scritto qualcosa non ancora salvato
  sheet.addEventListener("input", e => { if (e.target.closest("form")) sheetDirty = true; });
  // Chiusura «per sbaglio» (tocco fuori, Indietro, Esc): se c'è qualcosa di scritto si chiede prima
  function leaveSheet() {
    if (sheetDirty && !confirm("Chiudere senza salvare?")) return false;
    closeSheet(); return true;
  }
  /* Il tasto Indietro del telefono chiude il pannello o la modalità cucina invece di lasciare la pagina: all'apertura si
     aggiunge un passo alla cronologia (state.ov), che si salta da solo se il pannello è già stato chiuso in altro modo. */
  let atOv = !!(history.state && history.state.ov), curHash = location.hash;
  function guardBack() {
    if (!(history.state && history.state.ov)) history.pushState({ ov: 1 }, "", location.href);
    atOv = true;
  }
  window.addEventListener("popstate", () => {
    const was = atOv; atOv = !!(history.state && history.state.ov);
    if (!was || atOv || location.hash !== curHash) return;
    if (!sheet.hidden) { if (!leaveSheet() || cook) guardBack(); }
    else if (cook) closeCook();
    else history.back();
  });
  function closeSheet() {
    sheetDirty = false; sheet.hidden = true; sheetBackdrop.hidden = true; sheet.innerHTML = ""; document.body.style.overflow = "";
    if (pendingRender) { pendingRender = false; render(true); }
  }
  sheetBackdrop.addEventListener("click", leaveSheet);

  /* ---------------- Install (Android / iPhone) ---------------- */
  let deferredPrompt = null;
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; if (settings && sheet.hidden && !editing() && (/oggi|impostazioni/.test(location.hash) || !location.hash)) render(true); });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; toast("App installata! 🎉"); });

  function installCard(force) {
    if (isStandalone()) return force ? `<div class="card tint-green"><b>✅ L'app è installata.</b></div>` : "";
    if (!force && S.get("installDismissed", false)) return "";
    let body;
    if (deferredPrompt) {
      body = `<p>Aggiungi Piccoli Passi alla schermata Home: si aprirà come un'app e funzionerà anche senza internet.</p>
        <div class="btn-row"><button class="btn" data-act="install">📲 Installa l'app</button>${force ? "" : `<button class="btn ghost" data-act="dismiss-install">Più tardi</button>`}</div>`;
    } else if (isIOS) {
      body = `<p><b>Su iPhone:</b> tocca il pulsante <b>Condividi</b> <span aria-hidden="true">⬆️</span> (in Safari è in basso, in Chrome in alto a destra, nella barra dell'indirizzo), poi <b>«Aggiungi alla schermata Home»</b>.</p>
        ${force ? "" : `<button class="btn ghost small" data-act="dismiss-install">Ok, capito</button>`}`;
    } else {
      body = `<p><b>Su Android (Chrome):</b> apri il menu <b>⋮</b> in alto a destra e scegli <b>«Installa app»</b> o <b>«Aggiungi a schermata Home»</b>.</p>
        <p><b>Su iPhone (Safari o Chrome):</b> pulsante <b>Condividi</b> ⬆️ → <b>«Aggiungi alla schermata Home»</b>.</p>
        ${force ? "" : `<button class="btn ghost small" data-act="dismiss-install">Ok, capito</button>`}`;
    }
    return `<div class="card tint-blue"><div class="card-kicker">📲 Installa sul telefono</div>${body}</div>`;
  }

  /* ---------------- Router ---------------- */
  const TOOL_TITLES = { dentini: "Dentini", rumore: "Suoni", liste: "Liste", aiuti: "Aiuti", pediatra: "Pediatra", scheda: "Scheda" };
  const TITLES = { posso: "Pappa", strumenti: "Scopri", cerca: "Cerca", oggi: "Piccoli Passi", ricette: "Pappa", ricetta: "Ricetta", guida: "Pappa", sezione: "Guida", diario: "Diario", cibi: "Pappa", settimana: "Pappa", nido: "Pappa", spesa: "Pappa", giochi: "Scopri", attivita: "Gioco", eventi: "Scopri", impostazioni: "Impostazioni", allergeni: "Pappa", salute: "Salute", emergenze: "Emergenze", mese: "Scopri" };
  const parentOf = r => (r.view === "strumenti" && r.id ? (/^lista-/.test(r.id) ? "#/strumenti/liste" : "#/strumenti") : PARENT[r.view]);
  const PARENT = { cerca: "#/oggi", ricetta: "#/ricette", sezione: "#/guida", attivita: "#/giochi", impostazioni: "#/oggi", emergenze: "#/salute" };
  // Cinque sezioni: Oggi, Diario, Pappa (ricette, guida, cibi, allergeni), Salute, Scopri (giochi, mese per mese, eventi)
  const TAB_OF = { posso: "pappa", strumenti: "scopri", cerca: "oggi", ricette: "pappa", ricetta: "pappa", guida: "pappa", sezione: "pappa", cibi: "pappa", allergeni: "pappa", settimana: "pappa", nido: "pappa", spesa: "pappa", giochi: "scopri", attivita: "scopri", mese: "scopri", eventi: "scopri", emergenze: "salute" };
  const HUBS = {
    pappa: [["ricette", "🥣 Ricette"], ["settimana", "🗓️ Settimana"], ["nido", "🏫 Nido"], ["spesa", "🛒 Spesa"], ["posso", "🤔 Può mangiarlo?"], ["guida", "📖 Guida"], ["cibi", "📒 Cibi provati"], ["allergeni", "⚠️ Allergeni"]],
    scopri: [["giochi", "🧸 Giochi"], ["mese", "📆 Mese per mese"], ["eventi", "📍 Eventi"], ["strumenti", "🧰 Strumenti"]]
  };
  const hubNav = view => {
    const h = HUBS[TAB_OF[view]];
    return h && h.some(([v]) => v === view) ? `<nav class="hubnav" aria-label="Sottosezioni">${h.map(([v, l]) => `<a href="#/${v}" class="${v === view ? "on" : ""}">${l}</a>`).join("")}</nav>` : "";
  };

  const safeDecode = x => { try { return decodeURIComponent(x); } catch (e) { return x; } };   // un indirizzo copiato a metà non deve bloccare l'app
  function parseRoute() {
    const h = location.hash.replace(/^#\/?/, "");
    const [view, id] = h.split("/");
    return { view: view || "oggi", id: id ? safeDecode(id) : null };
  }

  function viewHtml(r) {
    if (!settings) return viewWelcome();
    return (r.view === "strumenti" && r.id ? "" : hubNav(r.view)) + viewPage(r);
  }
  function viewPage(r) {
    switch (r.view) {
      case "ricette": return viewRecipes();
      case "ricetta": return viewRecipe(r.id);
      case "guida": return viewGuide();
      case "sezione": return viewSection(r.id);
      case "diario": return viewDiary();
      case "cibi": return viewFoods();
      case "settimana": return viewWeek();
      case "nido": return viewNido();
      case "spesa": return viewShop();
      case "giochi": return viewPlay();
      case "attivita": return viewActivity(r.id);
      case "eventi": return viewEvents();
      case "impostazioni": return viewSettings();
      case "allergeni": return viewAllergens();
      case "salute": return viewHealth();
      case "emergenze": return viewEmergency();
      case "mese": return viewMonth(r.id);
      case "posso": return viewCanEat();
      case "strumenti": return viewTools(r.id);
      case "cerca": return viewSearch();
      default: return viewToday();
    }
  }

  // Aggiorna solo l'elenco dei risultati (serve per non chiudere la tastiera mentre si cerca)
  function renderResults() {
    const cur = app.querySelector("#results");
    if (!cur) return render(true);
    const tmp = document.createElement("div");
    tmp.innerHTML = viewHtml(parseRoute());
    const next = tmp.querySelector("#results");
    if (next) { cur.replaceWith(next); hydratePhotos(); wireCarousel(app); }
  }

  function render(keepScroll) {
    const r = parseRoute();
    const y = window.scrollY;
    // stessa pagina ridisegnata: restano com'erano i gruppi aperti e le file di filtri fatte scorrere
    const groups = () => { const n = {}; return [...app.querySelectorAll("details")].map(d => { const x = d.querySelector("summary"), k = x ? x.textContent.replace(/[\d\s()/]+/g, " ").trim() : ""; n[k] = (n[k] || 0) + 1; return [k + "#" + n[k], d]; }); };
    const open = {}, hs = [];
    if (keepScroll) {
      groups().forEach(([k, d]) => { open[k] = d.open; });
      app.querySelectorAll(".chips").forEach(c => hs.push(c.scrollLeft));
    }
    app.innerHTML = viewHtml(r); touched = false;
    if (keepScroll) groups().forEach(([k, d]) => { if (k in open && d.open !== open[k]) d.open = open[k]; });
    app.querySelectorAll(".chips").forEach((c, i) => {
      const on = c.querySelector(".on");
      if (hs[i]) c.scrollLeft = hs[i];
      else if (on && on.offsetLeft + on.offsetWidth > c.clientWidth - 8) c.scrollLeft = on.offsetLeft - c.clientWidth / 2 + on.offsetWidth / 2;
    });
    hydratePhotos();
    hydrateDiaryPhotos(app);
    wireCarousel(app);
    // scheda ricetta a tutto schermo: immagine in alto con i pulsanti sopra, senza barra superiore
    document.body.classList.toggle("immersive", r.view === "ricetta" && settings != null);
    const mc = app.querySelector("#monthChips"), mon = mc && mc.querySelector(".on");
    if (mon) mc.scrollLeft = mon.offsetLeft - mc.clientWidth / 2 + mon.offsetWidth / 2;
    const hn = app.querySelector(".hubnav"), hon = hn && hn.querySelector(".on");
    if (hon && hon.offsetLeft + hon.offsetWidth > hn.clientWidth - 16) hn.scrollLeft = hon.offsetLeft - hn.clientWidth / 2 + hon.offsetWidth / 2;
    const tab = TAB_OF[r.view] || r.view;
    document.querySelectorAll(".tabbar a").forEach(a => a.classList.toggle("on", settings != null && a.dataset.tab === tab));
    document.querySelector(".tabbar").hidden = !settings;
    const chip = document.getElementById("kidChip");
    chip.hidden = !settings;
    if (settings) {
      const n = settings.name || "Bimbo";
      chip.innerHTML = `<span class="kid-dot" style="background:${kidColor(settings.id)}">${esc(n.charAt(0).toUpperCase())}</span><span class="kid-name">${esc(n)}</span><span aria-hidden="true">▾</span>`;
      chip.setAttribute("aria-label", "Profilo: " + n + ". Cambia figlio");
    }
    document.getElementById("topTitle").textContent = (r.view === "strumenti" && r.id && (TOOL_TITLES[r.id] || "Lista")) || TITLES[r.view] || "Piccoli Passi";
    updateNetChip();
    document.getElementById("btnBack").hidden = !parentOf(r) || !settings;
    document.getElementById("brand").querySelector("img").hidden = !!parentOf(r);
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    if (r.view === "cerca" && !keepScroll && !ui.gQ) { const i = document.getElementById("gQ"); if (i) i.focus({ preventScroll: true }); }
  }

  function goBack() {
    const r = parseRoute();
    let nav = null;
    try { nav = sessionStorage.getItem("pp.nav"); } catch (e) { /* memoria bloccata */ }
    if (nav) history.back();
    else location.hash = parentOf(r) || "#/oggi";
  }
  document.getElementById("btnBack").addEventListener("click", goBack);
  window.addEventListener("hashchange", ev => { if (/#\/diario/.test(ev.oldURL || "") && !/#\/diario/.test(location.hash)) ui.dSel = ui.dMon = null; try { sessionStorage.setItem("pp.nav", "1"); } catch (e) { /* memoria bloccata */ } closeSheet(); if (cook) closeCook(); landed(); });
  // Posizione nella pagina: tornando indietro si ritrova il punto in cui si era (es. l'elenco delle ricette)
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const trail = [{ h: location.hash, y: 0 }];
  let toTop = false;
  document.querySelector(".tabbar").addEventListener("click", () => { toTop = true; });
  function landed() {
    const h = location.hash, prev = trail[trail.length - 2];
    curHash = h; atOv = !!(history.state && history.state.ov);
    if (prev && prev.h === h) { trail.pop(); render(false); if (!toTop) window.scrollTo(0, prev.y); }
    else { trail.push({ h, y: 0 }); if (trail.length > 40) trail.shift(); render(false); }
    toTop = false;
  }
  window.addEventListener("scroll", () => document.querySelector(".topbar").classList.toggle("scrolled", window.scrollY > 4), { passive: true });
  window.addEventListener("scroll", () => { const t = trail[trail.length - 1]; if (t.h === location.hash) t.y = window.scrollY; }, { passive: true });

  /* ---------------- Profili dei figli ---------------- */
  const KID_COLORS = ["#D9654A", "#4E8A6E", "#3F72A8", "#7559B3", "#C0517A", "#B7860F"];
  const kidColor = id => KID_COLORS[Math.max(0, kids.findIndex(k => k.id === id)) % KID_COLORS.length];
  function kidRow(k) {
    const a = kidAge(k);
    const on = k.id === activeKid;
    return `<button class="food kid-row" data-act="kid-switch" data-id="${k.id}">
      <span class="kid-dot big" style="background:${kidColor(k.id)}">${esc((k.name || "B").charAt(0).toUpperCase())}</span>
      <span class="grow"><b>${esc(k.name || "Senza nome")}</b><br><span class="small muted">${a ? ageText(a) : ""}</span></span>
      ${on ? `<span class="tag green">attivo</span>` : `<span class="muted">›</span>`}</button>`;
  }
  function openKids() {
    openSheet(`<h2>👨‍👩‍👧‍👦 I vostri figli</h2>
      <div class="card" style="padding:0;overflow:hidden">${kids.map(kidRow).join("")}</div>
      <div class="btn-row"><button class="btn" data-act="kid-add" style="flex:1">➕ Aggiungi un figlio</button><button class="btn ghost" data-act="close">Chiudi</button></div>
      <p class="small muted" style="margin-top:12px">Diario, allergeni, crescita, agenda e domande sono separati per ogni figlio. Preferiti, eventi e numeri di emergenza sono in comune.</p>`);
  }
  function openAddKid() {
    openSheet(`<h2>➕ Nuovo figlio</h2>
      <form id="kidForm">
        <label class="field"><span>Nome</span><input type="text" name="name" autocomplete="off" required autofocus></label>
        <label class="field"><span>Data di nascita</span><input type="date" name="birth" required max="${iso(today0())}"></label>
        <label class="field"><span>Curve di crescita</span><select name="sex"><option value="m">Maschio</option><option value="f">Femmina</option></select></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Aggiungi</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }
  document.getElementById("kidChip").addEventListener("click", openKids);

  /* ---------------- Benvenuto ---------------- */
  function viewWelcome() {
    // Invito già usato ma dati non ancora arrivati: niente modulo (creerebbe un secondo bimbo), si aspetta il collegamento
    const c = raw.get("sync", null);
    if (c && !c.last) return `<div class="welcome">
      <img src="icons/icon.svg" alt="">
      <h1>Ti stai collegando alla famiglia</h1>
      <p class="muted">${c.err ? "Il servizio non ha ancora risposto (" + esc(c.err) + "). Riprovo da solo: puoi lasciare l'app aperta." : "Sto scaricando i dati condivisi: di solito servono pochi secondi, a volte fino a un minuto."}</p>
    </div>
    <div class="card center">
      <button class="btn block" data-act="sync-now">🔄 Riprova adesso</button>
      <p class="small muted" style="margin:12px 0 0">Chi ti ha invitato deve aver già attivato la condivisione sul suo telefono.</p>
      <button class="btn ghost block" data-act="sync-check" style="margin-top:12px">🔍 Verifica il collegamento</button>
      <button class="link-btn small" data-act="sync-leave" style="margin-top:12px">Annulla e inizia senza condivisione</button>
    </div>`;
    return `<div class="welcome">
      <img src="icons/icon.svg" alt="">
      <h1>Benvenuti in Piccoli Passi</h1>
      <p class="muted">Ricette e consigli per lo svezzamento, giochi per ogni età, salute, ed eventi e servizi a misura di bebè vicino a casa tua.</p>
    </div>
    <form class="card" id="welcomeForm">
      <label class="field"><span>Come si chiama il tuo bimbo?</span><input type="text" name="name" autocomplete="off" placeholder="Nome (facoltativo)"></label>
      <label class="field"><span>Quando è nato?</span><input type="date" name="birth" required max="${iso(today0())}"></label>
      <label class="field"><span>Maschio o femmina? <small class="muted" style="display:inline;font-weight:400">(serve per le curve di crescita)</small></span><select name="sex"><option value="m">Maschio</option><option value="f">Femmina</option></select></label>
      <button class="btn block" type="submit">Iniziamo 🌱</button>
      <p class="small muted center" style="margin-top:12px">I dati restano solo su questo telefono.</p>
    </form>
    <div class="card center">
      <p class="small" style="margin-bottom:8px">Qualcuno della famiglia usa già Piccoli Passi e ti ha invitato?</p>
      <button class="btn ghost block" data-act="sync-join">👨‍👩‍👧 Ho un codice di invito</button>
    </div>`;
  }

  /* ---------------- Oggi ---------------- */
  function phase(m) {
    if (m < 6) return { e: "🌱", t: "Quasi pronti per lo svezzamento", d: "Osserva i segnali di prontezza e parlane col pediatra al bilancio dei 6 mesi. Nel frattempo fallo sedere a tavola con voi: guardarvi mangiare è già una scoperta.", link: "#/sezione/quando" };
    if (m < 7) return { e: "🥄", t: "Primi assaggi", d: "Un pasto al giorno, consistenze lisce o morbidissime e qualche pezzo da esplorare con le mani. Introduci gli allergeni uno alla volta.", link: "#/sezione/misto" };
    if (m < 9) return { e: "🍴", t: "Nuove consistenze", d: "Schiaccia con la forchetta invece di frullare, aggiungi la cena e offri tanti pezzi morbidi.", link: "#/sezione/pezzi" };
    if (m < 12) return { e: "🍽️", t: "A tavola con la famiglia", d: "Tre pasti e uno o due spuntini, pezzetti piccoli da prendere con la pinza, i vostri stessi piatti senza sale.", link: "#/sezione/pezzi" };
    return { e: "👨‍👩‍👦", t: "Mangia con tutti", d: "Ora può mangiare quasi tutto ciò che mangiate voi, sempre con poco sale. Il latte vaccino può diventare una bevanda.", link: "#/guida" };
  }

  function recipesForAge(m) { return RECIPES.filter(r => r.m <= Math.max(6, m)); }
  function activitiesForAge(m) { return ACTIVITIES.filter(a => a.min <= m && a.max >= m); }
  function tipsForAge(m) { const mm = Math.max(4, m); return TIPS.filter(t => t.min <= mm && t.max >= mm); }

  /* ---------------- Comune, zona e distanze ---------------- */
  // Il comune scelto decide distanze, ricerche, siti e pacchetti di zona. Non c'è un comune predefinito.
  const homeOf = () => (home && home.lat != null ? home : null);
  function haversine(a, b) {
    const R = 6371, rad = x => x * Math.PI / 180;
    const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // Pacchetti di zona (js/areas/*.js) che coprono il comune scelto
  function nearPacks() {
    const h = homeOf();
    return h ? (window.AREA_PACKS || []).filter(p => haversine([h.lat, h.lon], p.center) <= p.radiusKm) : [];
  }
  const isLocalArea = () => nearPacks().length > 0;
  const packList = k => nearPacks().reduce((all, p) => all.concat(p[k] || []), []);
  const areaUpdated = () => nearPacks().map(p => p.updated).filter(Boolean).sort()[0] || null;
  const allTowns = () => Object.assign({}, ...(window.AREA_PACKS || []).map(p => p.towns || {}));
  function coordsOf(x) {
    if (x.lat != null && x.lon != null) return [Number(x.lat), Number(x.lon)];
    const towns = allTowns(), txt = [x.town, x.addr, x.place].filter(Boolean).join(" ");
    const t = Object.keys(towns).find(name => txt.includes(name));
    return t ? towns[t] : null;
  }
  // Distanza indicativa su strada (linea d'aria × 1,2) dal comune scelto
  function distKm(x) {
    const c = coordsOf(x), h = homeOf();
    return c && h ? Math.round(haversine([h.lat, h.lon], c) * 1.2) : null;
  }
  const kmLabel = d => (d == null ? "" : d < 3 ? "vicino a te" : "~" + d + " km");
  const withinKm = e => { const d = distKm(e); return evKm === 0 || d == null || d <= evKm; };
  const homeWhere = () => (homeOf() ? homeOf().name : "me");          // per le ricerche «vicino a …»
  function homePrompt(text) {
    return `<button class="card list-card tint-blue" data-act="home-open"><div class="big-emoji">📍</div><div class="grow"><h3>Imposta il tuo comune</h3><div class="meta">${text}</div></div><span class="muted">›</span></button>`;
  }
  const googleUrl = q => "https://www.google.com/search?q=" + encodeURIComponent(q);
  function myAsl() {
    const h = homeOf();
    if (!h) return null;
    const a = (window.aslFor ? aslFor(h) : null) || { name: "la vostra azienda sanitaria (ASL)", certain: false, site: null };
    return Object.assign({}, a, { site: a.site || (a.certain && h.aslSite) || null });
  }
  const domainOf = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };

  // Scheda dell'azienda sanitaria del comune scelto, con le ricerche già pronte
  function aslCard() {
    const a = myAsl(), h = homeOf();
    if (!a) return homePrompt("Così l'app trova la vostra azienda sanitaria (ASL), il consultorio e i servizi vicini.");
    const n = a.certain ? a.name : "ASL " + h.name;
    const rows = [
      ["🌐", a.site ? "Sito ufficiale · " + domainOf(a.site) : "Sito ufficiale", a.site || googleUrl(n + " sito ufficiale")],
      ["🤱", "Consultorio familiare", mapsUrl("consultorio familiare vicino a " + h.name)],
      ["💉", "Vaccinazioni pediatriche", googleUrl(n + " vaccinazioni pediatriche " + h.name)],
      ["🌙", "Guardia medica (continuità assistenziale)", googleUrl("guardia medica " + h.name + " numero telefono")],
      ["📞", "CUP – prenotazioni", googleUrl(n + " CUP prenotazioni numero")],
      ["🍼", "Corsi e incontri per neogenitori", googleUrl(n + " incontri neogenitori svezzamento massaggio neonatale")]
    ];
    return `<div class="card"><div class="card-kicker">🏥 La vostra azienda sanitaria</div>
      <h3 style="margin:0 0 4px">${esc(a.name)}</h3>
      <p class="small muted" style="margin:0 0 6px">In base al comune: ${esc(h.name)}${a.certain ? "" : ". In questa zona ci sono più aziende: verifica qual è la vostra (la trovi sulla tessera sanitaria o chiedendo al pediatra)"}.</p>
      ${rows.map(([e, t, u]) => `<a class="food" href="${u}" target="_blank" rel="noopener"><span class="st">${e}</span><span class="grow">${esc(t)}</span><span class="muted">›</span></a>`).join("")}</div>`;
  }

  // Scheda del Comune scelto: sito ufficiale (da Wikidata) e ricerche sul sito
  function comuneCard() {
    const h = homeOf();
    if (!h) return "";
    const d = domainOf(h.site || ""), on = q => d ? googleUrl("site:" + d + " " + q) : googleUrl("Comune di " + h.name + " " + q);
    const rows = [
      ["🏛️", h.site ? "Sito del Comune · " + d : "Sito del Comune", h.site || googleUrl("Comune di " + h.name + " sito ufficiale")],
      ["🎈", "Eventi e iniziative per famiglie", on("eventi bambini famiglie")],
      ["📚", "Biblioteca comunale", on("biblioteca")],
      ["🏫", "Asilo nido e servizi 0-3 anni", on("asilo nido iscrizioni")],
      ["💶", "Bonus e contributi per le famiglie", on("contributi famiglie bambini bonus")],
      ["🩺", "Pediatri della zona", googleUrl("pediatri libera scelta " + h.name)]
    ];
    return `<div class="card"><div class="card-kicker">🏛️ Il Comune di ${esc(h.name)}</div>
      ${rows.map(([e, t, u]) => `<a class="food" href="${u}" target="_blank" rel="noopener"><span class="st">${e}</span><span class="grow">${esc(t)}</span><span class="muted">›</span></a>`).join("")}
      ${h.site ? "" : `<p class="small muted" style="margin:8px 0 0">${h.enriched ? "Non ho trovato in automatico il sito del Comune: uso le ricerche." : "Cerco il sito del Comune…"}</p>`}</div>`;
  }

  // Notizie automatiche sugli eventi della zona (tramite il servizio Google della famiglia)
  /* ---------------- Eventi automatici per qualsiasi comune ---------------- */
  // Fonte: Google News. Lo legge il servizio (centrale o di famiglia) se c'è; altrimenti due servizi pubblici
  // gratuiti che rendono il feed leggibile dal browser. In ogni caso parte solo il nome del comune.
  const newsServiceUrl = () => (window.PP_CONFIG && PP_CONFIG.serviceUrl) || (raw.get("sync", null) || {}).url || "";
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  // parole che nel titolo indicano un evento (sul testo normalizzato: minuscolo, senza accenti)
  const EVENT_WORDS = /spettacol|teatr|laborator|letture|lettura|fiab|burattin|\bfest[ae]\b|festival|festeggiament|\bsagr[ae]\b|mercatin|concert|\bevent[oi]\b|animazion|carneval|natale|befana|halloween|\bmuse[oi]\b|\bmostr[ae]\b|bibliotec|circo|cinema|musical|caccia al tesoro|presepe|luminarie|rassegna|appuntament|\bgiornat[ae]\b|\bfiera\b|passeggiat|camminata|visite guidate|cosa fare|weekend|fine settimana|manifestazion|sfilata|parata/;
  const NOT_EVENT = /incident|mort[oaie]\b|muore|decess|arrest|rapin|omicid|violenz|indagin|ferit|tragedi|polizia|carabinier|incendi|maltempo|allerta|allarme|furto|truff|processo|sentenz|denunc|sequestr|annegat|aggress|schianto|scontro|lutto|funeral|ricoverat|\briss[ae]\b|caos|droga|spaccio|degrado|vandal|malore|malattia|tumor|ospedal|laurea|prezz|rincar|costo della vita|bollett|sciopero|calcio|serie [abcd]\b|partita|stadio|tifosi|elezion/;
  const normTxt = str => String(str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'");
  function feedQueries() {
    const h = homeOf(), m = today0().getMonth(), c = '"' + h.name + '"';
    const q = [c + " bambini (spettacolo OR laboratorio OR letture OR festa OR evento) when:21d",
      c + " famiglie (weekend OR domenica OR sabato) eventi when:14d",
      c + " biblioteca bambini when:45d"];
    if (m >= 10) q.push(c + " Natale bambini mercatini when:30d");
    else if (m <= 1) q.push(c + " Carnevale bambini when:30d");
    return q;
  }
  const parseNewsDate = d => { if (!d) return 0; const x = Date.parse(d); if (!isNaN(x)) return x; const y = Date.parse(String(d).replace(" ", "T") + "Z"); return isNaN(y) ? 0 : y; };
  function parseRss(xml) {
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    return Array.from(doc.querySelectorAll("item")).map(it => ({
      t: (it.querySelector("title") || {}).textContent, l: (it.querySelector("link") || {}).textContent,
      d: (it.querySelector("pubDate") || {}).textContent, s: (it.querySelector("source") || {}).textContent || "",
      x: (it.querySelector("description") || {}).textContent || ""
    }));
  }
  async function fetchTimeout(url, opts, ms) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || 9000);
    try { return await fetch(url, Object.assign({}, opts, { signal: ctl.signal })); } finally { clearTimeout(tm); }
  }
  async function fetchNews(queries) {
    const svc = newsServiceUrl();
    if (svc) {
      try {
        const res = await fetchTimeout(svc, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "news", q: queries }) }, 20000);
        const data = await res.json();
        // se il servizio non è riuscito a leggere Google News (errors e nessuna notizia) si prova con i lettori pubblici
        if (data && Array.isArray(data.items) && (data.items.length || !data.errors)) return { items: data.items, via: "servizio" };
      } catch (e) { /* si passa ai servizi pubblici */ }
    }
    const all = [];
    let via = "";
    for (const q of queries.slice(0, 4)) {
      const rss = "https://news.google.com/rss/search?q=" + encodeURIComponent(q) + "&hl=it&gl=IT&ceid=IT:it";
      let items = null;
      try {
        const j = await (await fetchTimeout("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(rss))).json();
        if (j && j.status === "ok" && Array.isArray(j.items)) { items = j.items.map(i => ({ t: i.title, l: i.link, d: i.pubDate, s: i.author || "", x: i.description || "" })); via = via || "rss2json"; }
      } catch (e) { /* provo il secondo */ }
      if (!items) {
        try { items = parseRss(await (await fetchTimeout("https://api.allorigins.win/raw?url=" + encodeURIComponent(rss))).text()); via = via || "allorigins"; } catch (e) { /* niente */ }
      }
      if (items) all.push(...items);
    }
    if (!via) throw new Error("nessuna fonte raggiungibile");
    return { items: all, via };
  }
  // Data dell'evento ricavata dal testo: «sabato 25 ottobre», «dal 7 al 9 novembre», «25/10», «sabato e domenica».
  // Con strict i giorni della settimana da soli non bastano (servono per il titolo, non per il riassunto).
  function eventDateFrom(text, pubMs, strict) {
    const t = normTxt(text), pub = new Date(pubMs || Date.now());
    const base = new Date(pub.getFullYear(), pub.getMonth(), pub.getDate());
    const mesiN = MESI.map(normTxt), mesi = "(" + mesiN.join("|") + ")";
    const WD = "(?:(?:" + GIORNI.map(normTxt).join("|") + ")\\s+)?", N = "(\\d{1,2})°?", CONN = "\\s*(?:fino all'|fino al|all'|al|a|ed|e|-|–)\\s*(?:il\\s+|l')?";
    const mk = (d, mo) => {
      let dt = new Date(pub.getFullYear(), mo, d);
      if (dt < addDays(base, -45)) dt = new Date(pub.getFullYear() + 1, mo, d);
      else if (dt > addDays(base, 300)) dt = new Date(pub.getFullYear() - 1, mo, d);   // «20 dicembre» letto a gennaio
      return dt;
    };
    const ok = d => d >= 1 && d <= 31;
    // «dal 31 ottobre al 2 novembre», «sabato 31 ottobre e domenica 1 novembre»
    let m = t.match(new RegExp("\\b" + WD + N + "\\s+" + mesi + "(?:\\s+20\\d\\d)?" + CONN + WD + N + "\\s+" + mesi + "\\b"));
    if (m && ok(+m[1]) && ok(+m[3])) {
      const st = mk(+m[1], mesiN.indexOf(m[2])); let en = new Date(st.getFullYear(), mesiN.indexOf(m[4]), +m[3]);
      if (en < st) en = new Date(st.getFullYear() + 1, en.getMonth(), en.getDate());
      // «dal 18 ottobre al 10 gennaio» letto a gennaio: è la rassegna già in corso, non quella dell'anno prossimo
      const p1 = d => new Date(d.getFullYear() - 1, d.getMonth(), d.getDate());
      if (st > base && p1(en) >= base && p1(st) <= base) return { start: iso(p1(st)), end: iso(p1(en)) };
      return { start: iso(st), end: iso(en) };
    }
    // «25 ottobre», «dal 7 al 9 novembre», «da sabato 17 a domenica 25 ottobre», «dal 9 all'11 ottobre», «il 17 e il 18 ottobre»
    m = t.match(new RegExp("\\b" + WD + N + "(?:" + CONN + WD + N + ")?\\s+" + mesi + "\\b"));
    if (m && ok(+m[1])) {
      const mo = mesiN.indexOf(m[3]), a = +m[1], b = m[2] ? +m[2] : null, st = mk(a, mo);
      if (!b && st > base && /\bfino (?:al|all')\s*$/.test(t.slice(0, m.index))) return { start: iso(base), end: iso(st) };   // «mostra fino al 6 gennaio»: è già aperta
      return { start: iso(st), end: b && b > a && b <= 31 ? iso(new Date(st.getFullYear(), mo, b)) : "" };
    }
    m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b(?!\s*(?:anni|mesi|a\b))/);
    if (m && +m[2] >= 1 && +m[2] <= 12 && ok(+m[1])) return { start: iso(mk(+m[1], +m[2] - 1)), end: "" };
    if (strict) return null;
    if (/\bdomani\b/.test(t)) return { start: iso(addDays(base, 1)), end: "" };
    if (/\b(?:oggi|stasera|stanotte)\b/.test(t)) return { start: iso(base), end: "" };
    const days = GIORNI.map(normTxt).map((g, wd) => new RegExp("\\b" + g + "\\b").test(t) ? addDays(base, (wd - base.getDay() + 7) % 7) : null).filter(Boolean)
      .concat(/\bweekend|fine settimana\b/.test(t) ? [6, 0].map(wd => addDays(base, (wd - base.getDay() + 7) % 7)) : []).sort((x, y) => x - y);
    if (!days.length) return null;
    const last = days[days.length - 1];
    return { start: iso(days[0]), end: daysBetween(days[0], last) > 0 && daysBetween(days[0], last) <= 3 ? iso(last) : "" };
  }
  // Nomi con cui i giornali citano il comune: «Bassano del Grappa» → anche «Bassano»
  function placeKeys(name) {
    const n = normTxt(name), short = n.split(/\s+(?:del|della|delle|dei|degli|di|d'|nell'|nella|sul|sulla|in|al|alla|terme|maggiore|minore|superiore|inferiore)\b/)[0].trim();
    return short.length >= 4 && short !== n ? [n, short] : [n];
  }
  const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const mentions = (txt, keys) => keys.some(k => new RegExp("(^|[^a-z0-9])" + reEsc(k) + "([^a-z0-9]|$)").test(txt));
  // Parole significative di un titolo, per riconoscere la stessa notizia data da testate diverse
  const STOPW = new Set(MESI.concat(GIORNI).map(normTxt).concat(["questo", "questa", "della", "delle", "degli", "dalla", "dalle", "nella", "nelle", "alla", "alle", "sono", "tutti", "tutte", "anche", "come", "dove", "ecco", "oltre", "torna", "tornano"]));
  const titleWords = (t, keys) => new Set(normTxt(t).split(/[^a-z0-9@]+/).filter(w => w.length >= 4 && !/^\d+$/.test(w) && !STOPW.has(w) && !keys.some(k => k.split(" ").includes(w))));
  function sameNews(a, b) {
    if (normTxt(a.t) === normTxt(b.t)) return true;
    let n = 0;
    a.w.forEach(x => { if (b.w.has(x)) n++; });
    return n >= 2 && n / Math.min(a.w.size, b.w.size) >= 0.6 && (!a.ev || !b.ev || a.ev.start === b.ev.start);
  }
  let feedLoading = false;
  const FEED_V = 4;
  async function loadFeed(force) {
    const h = homeOf();
    if (!h || feedLoading) return;
    const cached = raw.get("feed", null);
    if (!force && cached && cached.v === FEED_V && cached.place === h.name && Date.now() - cached.at < (cached.ok ? 6 : 1) * 3600e3) return;
    feedLoading = true;
    try {
      const { items: rawItems, via } = await fetchNews(feedQueries());
      const limit = Date.now() - 45 * 864e5, keys = placeKeys(h.name);
      const items = rawItems.map(it => {
        // Google News mette la testata in fondo al titolo («… - Il Giornale di Vicenza»)
        const full = String(it.t || "").trim(), sm = full.match(/^(.*\S)\s+-\s+([^-]+)$/);
        const t = sm ? sm[1] : full, src = String(it.s || (sm ? sm[2] : "")).trim();
        let x = String(it.x || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
        // il riassunto di Google News spesso ripete solo titolo e testata: in quel caso non serve
        const rest = normTxt(x).replace(normTxt(t), "").replace(normTxt(src), "").replace(/[^a-z0-9]+/g, "");
        if (rest.length < 25) x = "";
        return { t, l: it.l, s: src, d: parseNewsDate(it.d), x };
      }).filter(it => {
        const tt = normTxt(it.t), src = normTxt(it.s);
        // il comune deve essere nel titolo, oppure la notizia viene dal Comune stesso (o da biblioteca e pro loco)
        const here = mentions(normTxt(it.t + " " + it.x), keys) || (/^(?:comune|citta|biblioteca|pro loco)\b/.test(src) && mentions(src, keys));
        return it.t && /^https:\/\//.test(it.l || "") && it.d > limit && here && EVENT_WORDS.test(tt) && !NOT_EVENT.test(tt);
      }).map(it => Object.assign(it, { ev: eventDateFrom(it.t, it.d) || (it.x ? eventDateFrom(it.x, it.d, true) : null) }))
        // senza data restano solo le notizie delle ultime 3 settimane
        .filter(it => it.ev || it.d > Date.now() - 21 * 864e5)
        // prima quelle con la data, poi le più recenti; i doppioni (stessa notizia, altre testate) si scartano
        .sort((a, b) => (b.ev ? 1 : 0) - (a.ev ? 1 : 0) || b.d - a.d)
        .reduce((kept, it) => { it.w = titleWords(it.t, keys); if (!kept.some(k => sameNews(k, it))) kept.push(it); return kept; }, [])
        .map(it => { delete it.w; return it; })
        .sort((a, b) => b.d - a.d).slice(0, 20);
      raw.set("feed", { v: FEED_V, place: h.name, at: Date.now(), items, ok: true, via });
    } catch (err) {
      raw.set("feed", { v: FEED_V, place: h.name, at: Date.now(), items: (cached && cached.v === FEED_V && cached.place === h.name ? cached.items : []), ok: false, err: String(err && err.message || err) });
    } finally {
      feedLoading = false;
      if (/eventi|oggi/.test(location.hash) && sheet.hidden) render(true);
    }
  }
  // Eventi con data ricavati dalle notizie (entrano nel calendario insieme agli altri)
  function newsEvents() {
    const f = raw.get("feed", null), h = homeOf();
    if (!f || !h || f.v !== FEED_V || f.place !== h.name) return [];
    return (f.items || []).filter(it => it.ev && it.ev.start).map(it => ({
      id: "n-" + hashStr(it.l), t: it.t, e: "🗞️", start: it.ev.start, end: it.ev.end || "", time: "", place: "", town: h.name, lat: h.lat, lon: h.lon,
      desc: it.x ? it.x.slice(0, 220) + (it.x.length > 220 ? "…" : "") : "", link: it.l, status: "dalla stampa locale" + (it.s ? " · " + it.s : ""), news: true
    }));
  }
  function feedCard() {
    const h = homeOf();
    if (!h) return "";
    const f = raw.get("feed", null);
    if (!f || f.v !== FEED_V || f.place !== h.name) { loadFeed(false); return `<div class="card small muted">📰 Cerco eventi e notizie per bambini a ${esc(h.name)}…</div>`; }
    loadFeed(false);
    const undated = (f.items || []).filter(it => !it.ev || !it.ev.start);
    const dated = (f.items || []).filter(it => it.ev && it.ev.start && (it.ev.end || it.ev.start) >= iso(today0())).length;
    const head = `<div class="card-kicker">📰 Altre notizie su eventi a ${esc(h.name)}</div>`;
    if (!f.items.length) return `<div class="card"><div class="card-kicker">📰 Eventi trovati in automatico</div><p class="small muted" style="margin:0">${f.ok ? "Nelle ultime settimane non ho trovato notizie su eventi per bambini a " + esc(h.name) + ". Prova le ricerche qui sotto." : "Non riesco a leggere le notizie in questo momento: controlla la connessione."}</p>
      <button class="btn ghost small" data-act="feed-reload" style="margin-top:8px">🔄 Riprova</button></div>`;
    if (!undated.length) return dated ? `<p class="small muted">📰 ${plural(dated, "evento trovato", "eventi trovati")} in automatico nelle notizie di ${esc(h.name)}: ${dated === 1 ? "è" : "sono"} in calendario qui sopra.</p>` : `<p class="small muted">📰 Per ora nelle notizie di ${esc(h.name)} non ci sono altri eventi in arrivo.</p>`;
    return `<div class="card">${head}
      ${undated.map(it => `<a class="food" href="${esc(it.l)}" target="_blank" rel="noopener"><span class="st">🗞️</span><span class="grow">${esc(it.t)}<br><span class="small muted">${esc(it.s)}${it.d ? " · " + fmt(new Date(it.d), { day: "numeric", month: "short" }) : ""}</span></span><span class="muted">›</span></a>`).join("")}
      <p class="small muted" style="margin:8px 0 0">Trovate in automatico da Google News. Senza una data nel titolo: apri l'articolo per i dettagli e, se ti interessa, aggiungilo con «➕».</p></div>`;
  }
  const isOngoing = e => e.start && e.end && parseISO(e.start) <= today0();

  // Evento senza data precisa («novembre 2026, da confermare»): si toglie quando il periodo è passato
  function tbdOver(e, updated) {
    const w = normTxt(e.when || ""), now = today0(), y = Number((w.match(/20\d\d/) || [])[0]) || (updated ? parseISO(updated).getFullYear() : now.getFullYear());
    const ms0 = Array.from({ length: 12 }, (_, i) => i).filter(i => w.includes(normTxt(fmt(new Date(2026, i, 15), { month: "long" }))));
    return y < now.getFullYear() || (y === now.getFullYear() && ms0.length > 0 && Math.max(...ms0) < now.getMonth());
  }
  function upcomingEvents() {
    const t = today0();
    const official = packList("events").filter(e => e.start).map(e => Object.assign({ mine: false }, e));
    const mine = myEvents.map(e => Object.assign({ mine: true, e: "⭐" }, e));
    return official.concat(mine, newsEvents())
      .filter(e => e.start && parseISO(e.end || e.start) >= t && (e.mine || withinKm(e)))
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  function healthTodayCard() {
    const t = today0(), a = age();
    const ap = appts.filter(x => x.date > iso(t) || (x.date === iso(t) && (!x.time || toMin(x.time) >= toMin(nowHM()) - 60))).sort((x, y) => (x.date + (x.time || "")).localeCompare(y.date + (y.time || "")))[0];
    if (ap && daysBetween(t, parseISO(ap.date)) <= 14) {
      const n = daysBetween(t, parseISO(ap.date));
      return `<a class="card tint-blue" href="#/salute"><div class="card-kicker">📅 Prossimo appuntamento</div><h3>${esc(ap.t || APPT_TYPES[ap.type])}</h3>
        <p class="small">${n === 0 ? "Oggi" : n === 1 ? "Domani" : "Tra " + n + " giorni"} · ${fmt(parseISO(ap.date), { weekday: "long", day: "numeric", month: "long" })}${ap.time ? " alle " + esc(ap.time) : ""}</p></a>`;
    }
    if (!a) return "";
    const items = CHECKUPS.map(c => ({ id: "c:" + c.id, t: c.t, sub: c.d, m: c.m }))
      .concat(vaccineList(a).filter(v => !v.season).map(v => ({ id: "v:" + v.id, t: "Vaccinazioni: " + v.items.join(", "), sub: v.t, m: v.m })));
    const due = items.filter(i => !health[i.id]).map(i => Object.assign(i, { due: addMonths(a.birth, i.m) }))
      .filter(i => { const d = daysBetween(t, i.due); return d <= 30 && d >= -30; }).sort((x, y) => x.due - y.due)[0];
    const vr = VACCINES.find(v => v.season);
    if (!due && vr && !health["v:" + vr.id] && t >= dueDate(vr, a.birth) && t <= seasonEnd(vr, a.birth)) return `<div class="card tint-blue"><div class="card-kicker">🫁 Questo inverno</div><h3>${esc(vr.t)}</h3>
      <p class="small">${esc(vr.items[0])}</p><div class="btn-row"><button class="btn small" data-act="h-toggle" data-id="v:${vr.id}">Già fatto ✅</button><button class="btn ghost small" data-act="q-add" data-q="Ha diritto all'anticorpo contro il virus sinciziale (bronchiolite) questo inverno?">Chiedilo al pediatra</button></div></div>`;
    if (!due) return "";
    return `<a class="card tint-blue" href="#/salute"><div class="card-kicker">🩺 In arrivo</div><h3>${esc(due.t)}</h3>
      <p class="small">Intorno ${dayPrep(due.due, "al")}${fmt(due.due, { day: "numeric", month: "long" })}. Prenota e segnalo nell'agenda: ${esc(due.sub)}</p></a>`;
  }

  function viewToday() {
    const a = age();
    const m = ageM();
    const ph = phase(m);
    // Avanzamento verso il prossimo mese compiuto (prima dei 6 mesi: verso l'inizio dello svezzamento)
    let progress = "";
    if (a) {
      const from = addMonths(a.birth, a.m), to = addMonths(a.birth, a.m + 1), left = daysBetween(today0(), to);
      const pct = Math.min(100, Math.round(daysBetween(from, today0()) / Math.max(1, daysBetween(from, to)) * 100));
      progress = `<div class="small muted">${a.m + 1 === 6 ? (left === 1 ? "Manca " : "Mancano ") + plural(left, "giorno", "giorni") + " ai 6 mesi: si avvicina lo svezzamento" : "Tra " + plural(left, "giorno", "giorni") + " compie " + ageText({ m: a.m + 1, d: 0 })} · ${fmt(to)}</div>
        <div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div>`;
    }
    const tip = pick(tipsForAge(m), 0);
    const recPool = recipesForAge(m);
    const seasonal = recPool.filter(r => !r.seasons.length || r.seasons.includes(season()));
    const weaning = m < 24, kn = weaning ? knownBy(iso(today0()), "pranzo") : null, fits = weaning ? seasonal.filter(r => recipeFit(r, kn).fit !== "no") : seasonal;
    const rec = pick(fits.length ? fits : seasonal.length ? seasonal : recPool, 3);
    const act = pick(activitiesForAge(m), 7);
    if (homeOf()) loadFeed(false);
    // In "Oggi" mostra prima le novità: salta le rassegne lunghe già iniziate
    const evs = upcomingEvents().filter(e => !(isOngoing(e) && daysBetween(parseISO(e.start), parseISO(e.end)) > 3)).slice(0, 3);
    const tried = Object.keys(foods).length;
    const alDone = KEY_ALLERGENS.filter(k => allergenIntroduced(k)).length;

    let readiness = "";
    if (m < 7) {
      const nDone = READINESS.filter(x => ready[x.id]).length;
      readiness = `<div class="card">
        <div class="card-kicker">✅ È pronto? ${nDone}/${READINESS.length}</div>
        ${READINESS.map(x => `<label class="check"><input type="checkbox" data-act="ready" data-id="${x.id}" ${ready[x.id] ? "checked" : ""}><span>${esc(x.t)}</span></label>`).join("")}
        ${nDone === READINESS.length ? `<div class="note" style="margin-bottom:0">🎉 Sembra proprio pronto! Inizia con la <a href="#/ricetta/prima-pappa">prima pappa</a> e un bastoncino morbido da esplorare.</div>` : ""}
      </div>`;
    }

    return `
      ${a ? `<div class="mh-wrap"><a class="mh-card" href="#/mese" aria-label="Apri l'aggiornamento del mese">
        <figure>${window.babyArt ? babyArt(a.m) : ""}${settings.photo ? `<img class="mh-photo" data-ph="${esc(settings.photo)}" alt="${name()}">` : ""}</figure>
        <span class="mh-name">${name()}</span>
        <span class="mh-day">Giorno ${a.total + 1}</span>
        ${a.m <= 24 ? `<span class="mh-badge"><b>${a.m}</b><small>${a.m === 1 ? "mese" : "mesi"}</small></span>` : ""}
        <span class="mh-body">
          <b class="mh-age">${name()} ha ${ageText(a)}</b>
          <span class="small muted">${plural(a.w, "settimana", "settimane")} · ${settings.sex === "f" ? "nata" : "nato"} ${dayPrep(a.birth, "il")}${fmt(a.birth, { day: "numeric", month: "long", year: "numeric" })}</span>
          ${progress}
          <span class="mh-foot"><span>${a.m <= 24 ? "📆 Il tuo aggiornamento del mese" : "📆 Mese per mese"}</span><span class="mh-open">Apri <i>▶</i></span></span>
        </span>
      </a><label class="mh-cam" aria-label="${settings.photo ? "Cambia la foto" : "Aggiungi una foto"}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.4"/></svg><input type="file" accept="image/*" data-act="kid-photo" hidden></label></div>` : ""}

      ${noiseBar()}
      ${sleepLiveCard()}${napCard()}
      ${feverCard()}
      ${weaning ? todayMenuCard() : ""}
      ${todayDiaryCard()}
      ${remTodayCard()}
      ${healthTodayCard()}
      ${weaning ? allergenTodayCard() : ""}
      ${readiness}

      <a class="card tint-green" href="${ph.link}">
        <div class="card-kicker">${ph.e} Fase attuale</div>
        <h3>${ph.t}</h3>
        <p class="small">${ph.d}</p>
      </a>

      ${tip ? `<div class="card tint-yellow"><div class="card-kicker">💡 Consiglio del giorno · ${esc(tip.cat)}</div><p>${esc(tip.t)}</p></div>` : ""}

      ${installCard(false)}

      <div class="section-title"><h2>${m < 6 ? "Ricetta da provare presto" : "Ricetta del giorno"}</h2><a href="#/ricette">Tutte ›</a></div>
      ${rec ? recipeCard(rec) : ""}

      ${act ? `<div class="section-title"><h2>Gioco del giorno</h2><a href="#/giochi">Tutti ›</a></div>${activityCard(act)}` : ""}

      <div class="section-title"><h2>Prossimi eventi</h2><a href="#/eventi">Tutti ›</a></div>
      ${evs.length ? evs.map(eventMini).join("") : `<div class="card muted small">Nessun evento in calendario: dai un'occhiata ai <a href="#/eventi">luoghi e servizi</a>.</div>`}

      <div class="section-title"><h2>Cibi provati</h2><a href="#/cibi">Apri ›</a></div>
      <a class="card list-card" href="#/cibi">
        <div class="big-emoji">📒</div>
        <div class="grow"><h3>${plural(tried, "cibo provato", "cibi provati")}</h3>
        <div class="meta">Allergeni introdotti: ${alDone}/${KEY_ALLERGENS.length}</div></div>
      </a>
      ${homeOf() ? "" : homePrompt("Eventi, servizi, sito del Comune e azienda sanitaria (ASL) della tua zona.")}
      <p class="disclaimer">Le informazioni di questa app non sostituiscono il parere del pediatra.</p>`;
  }

  /* ---------------- Ricette ---------------- */
  const BIMBY = window.BIMBY || {};
  let cookMode = raw.get("cookMode", "classica");   // «classica» o «bimby»: preferenza di questo telefono
  const bimbyOn = () => cookMode === "bimby";
  const hasBimby = r => bimbyOn() && !!BIMBY[r.id];
  function allergenTags(al) {
    return al.map(k => ALLERGENS[k] ? `<span class="tag al">${ALLERGENS[k].e} ${ALLERGENS[k].n}</span>` : "").join("");
  }
  const recipeArt = (r, opts) => (window.dishArt ? dishArt(r.id, opts) : "") || `<div class="emoji">${r.e}</div>`;
  const BOOKMARK = on => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.3-6.5 4.3v-16a1 1 0 0 1 1-1z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const recipeMeta = r => `dai ${r.m} mesi · ${r.min} min${hasBimby(r) ? " · Bimby" : ""}`;
  // Riga compatta (pagina Oggi)
  function recipeCard(r) {
    return `<a class="card r-row" href="#/ricetta/${r.id}">
      <figure class="r-thumb" data-photo="r:${r.id}">${recipeArt(r, { tile: true })}</figure>
      <div class="grow"><h3>${esc(r.t)}</h3><div class="meta">${recipeMeta(r)}${favs["r:" + r.id] ? " · ❤️" : ""}</div>
        ${r.al.length ? `<div>${allergenTags(r.al)}</div>` : ""}</div></a>`;
  }
  // Riquadro con foto e titolo sovrapposto; la griglia alterna riquadri alti e bassi su due colonne
  function recipeTile(r, i) {
    return `<a class="r-tile${i % 4 === 0 || i % 4 === 3 ? " tall" : ""}" href="#/ricetta/${r.id}">
      <figure data-photo="r:${r.id}">${recipeArt(r, { tile: true, plate: r.cat === "pezzi" })}</figure>
      ${hasBimby(r) ? `<span class="r-badge">Bimby</span>` : ""}${favs["r:" + r.id] ? `<span class="r-fav">${BOOKMARK(true)}</span>` : ""}
      <span class="r-tile-txt"><b>${esc(r.t)}</b><small>dai ${r.m} mesi · ${r.min} min</small></span></a>`;
  }
  function tileGrid(list) {
    const tiles = list.map(recipeTile);
    return `<div class="r-grid"><div>${tiles.filter((_, i) => i % 2 === 0).join("")}</div><div>${tiles.filter((_, i) => i % 2 === 1).join("")}</div></div>`;
  }
  function recipeSlide(r) {
    const fav = favs["r:" + r.id];
    return `<div class="r-slide">
      <figure class="r-slide-img" data-photo="r:${r.id}">${recipeArt(r, { fill: true })}</figure>
      <div class="r-slide-card"><h3>${esc(r.t)}</h3><div class="r-slide-meta">${recipeMeta(r)}</div></div>
      <a class="r-slide-link" href="#/ricetta/${r.id}" aria-label="${esc(r.t)}"></a>
      <span class="r-slide-badge" aria-hidden="true">${r.e}</span>
      <button class="r-bm${fav ? " on" : ""}" data-act="fav" data-id="r:${r.id}" aria-label="${fav ? "Togli dai preferiti" : "Salva nei preferiti"}">${BOOKMARK(fav)}</button>
    </div>`;
  }
  // Carosello: i pallini seguono lo scorrimento e la posizione resta dopo un aggiornamento della pagina
  function wireCarousel(root) {
    const car = root.querySelector("#rCarousel"), dots = root.querySelectorAll(".r-dots i");
    if (!car) return;
    car.scrollLeft = ui.carX || 0;
    const upd = () => {
      ui.carX = car.scrollLeft;
      const i = Math.round(car.scrollLeft / Math.max(1, car.firstElementChild.offsetWidth + 12));
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
    };
    car.addEventListener("scroll", upd, { passive: true }); upd();
  }

  function viewRecipes() {
    const m = ageM();
    const s = season();
    let list = RECIPES.slice();
    if (ui.rAge === "ora") list = recipesForAge(m);
    else if (ui.rAge === "6") list = list.filter(r => r.m <= 6);
    else if (ui.rAge === "7-8") list = list.filter(r => r.m >= 7 && r.m <= 8);
    else if (ui.rAge === "9") list = list.filter(r => r.m >= 9);
    if (ui.rCat !== "tutte") list = list.filter(r => String(ui.rCat).split(",").includes(r.cat));
    if (ui.rSeason) list = list.filter(r => !r.seasons.length || r.seasons.includes(s));
    if (ui.rFav) list = list.filter(r => favs["r:" + r.id]);
    if (ui.rQ) {
      // cerca anche negli allergeni, così «pesce» trova orata, platessa e trota
      const q = normTxt(ui.rQ.trim());
      list = list.filter(r => normTxt(r.t + " " + r.ing.join(" ") + " " + r.al.map(a => (window.ALLERGENS[a] || {}).n).join(" ")).includes(q));
    }
    const chip = (key, val, label) => `<button class="chip ${ui[key] === val ? "on" : ""}" data-act="set" data-k="${key}" data-v="${val}">${label}</button>`;
    const toggle = (key, label) => `<button class="chip ${ui[key] ? "on" : ""}" data-act="toggle" data-k="${key}">${label}</button>`;
    const home = ui.rAge === "ora" && ui.rCat === "tutte" && !ui.rSeason && !ui.rFav && !ui.rQ;
    let body;
    if (home) {
      // In evidenza: le ricette adatte all'età e di stagione, a rotazione ogni giorno
      const pool = list.filter(r => !r.seasons.length || r.seasons.includes(s));
      const day = Math.floor(today0().getTime() / 864e5), n = Math.min(6, pool.length);
      const picks = Array.from({ length: n }, (_, i) => pool[(day * 5 + i * 7) % pool.length]).filter((r, i, a) => a.indexOf(r) === i);
      const section = (title, items, act) => items.length ? `<div class="section-title"><h2>${title}</h2>${act}</div>${tileGrid(items.slice(0, 6))}` : "";
      const more = (k, v) => `<button class="link-btn" data-act="set" data-k="${k}" data-v="${v}">Tutte ›</button>`;
      const byCat = (...cats) => list.filter(r => cats.includes(r.cat)).sort((a, b) => b.m - a.m);
      body = `<div class="r-carousel" id="rCarousel">${picks.map(recipeSlide).join("")}</div>
        <div class="r-dots" aria-hidden="true">${picks.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>
        ${section("Di stagione", list.filter(r => r.seasons.includes(s)), `<button class="link-btn" data-act="toggle" data-k="rSeason">Tutte ›</button>`)}
        ${section("Pappe", byCat("pappa", "base"), more("rCat", "pappa,base"))}
        ${section("Da prendere con le mani", byCat("pezzi"), more("rCat", "pezzi"))}
        ${section("Colazione e merenda", byCat("colazione", "merenda"), more("rCat", "colazione,merenda"))}
        ${section("Con tutta la famiglia", byCat("famiglia"), more("rCat", "famiglia"))}`;
    } else {
      body = `<p class="small muted">${plural(list.length, "ricetta", "ricette")}</p>
        ${list.length ? tileGrid(list) : `<div class="empty"><b>🥣</b>Nessuna ricetta con questi filtri.</div>`}`;
    }
    return `
      <input class="search" type="search" placeholder="Cerca ricetta o ingrediente" value="${esc(ui.rQ)}" data-input="rQ" aria-label="Cerca ricette">
      <div class="chips">
        ${chip("rAge", "ora", m < 6 ? "Per iniziare" : "Adatte ora")}${chip("rAge", "6", "6 mesi")}${chip("rAge", "7-8", "7-8 mesi")}${chip("rAge", "9", "9+ mesi")}${chip("rAge", "tutte", "Tutte le età")}
      </div>
      <div class="chips">
        <button class="chip ${bimbyOn() ? "on" : ""}" data-act="cook-mode" data-v="${bimbyOn() ? "classica" : "bimby"}">Ho il Bimby</button>
        ${toggle("rSeason", "🍂 Di stagione")}${toggle("rFav", "❤️ Preferite")}
        ${chip("rCat", "tutte", "Tutti i tipi")}${Object.keys(RECIPE_CATS).map(k => chip("rCat", k, RECIPE_CATS[k])).join("")}
      </div>
      <div id="results">${body}</div>
      <p class="disclaimer">Ogni ricetta ha la versione <b>pappa</b> 🥄 e quella <b>a pezzi</b> ✋. Le quantità sono indicative: segui l'appetito del bambino e le indicazioni del pediatra.</p>`;
  }

  // Icona per ogni ingrediente (la prima parola chiave che corrisponde)
  const ING_ICONS = [[/niente sale|senza sale/, "🚫"], [/arachid/, "🥜"], [/verdure/, "🥗"], [/brodo/, "🍲"], [/patata dolce|batata/, "🍠"], [/zucchin/, "🥒"], [/zucca/, "🎃"],
    [/carot/, "🥕"], [/patat/, "🥔"], [/broccol/, "🥦"], [/spinaci|verza/, "🥬"], [/pomodor|passata/, "🍅"], [/pisell/, "🫛"], [/lenticch|fagiol|ceci/, "🫘"],
    [/cipoll|porro/, "🧅"], [/sedano|prezzemolo|basilico|rosmarino/, "🌿"], [/avocado/, "🥑"], [/banana/, "🍌"], [/mela/, "🍎"], [/pera\b/, "🍐"], [/caco|cachi/, "🧡"],
    [/limone/, "🍋"], [/salmone|merluzz|nasello|pesce/, "🐟"], [/tacchino|pollo|vitello|macinato|carne/, "🍗"], [/uov/, "🥚"], [/parmigian|ricotta|formaggio/, "🧀"],
    [/yogurt/, "🥛"], [/latte/, "🍼"], [/olio/, "🫒"], [/mais|polenta/, "🌽"], [/riso|vialone/, "🍚"], [/pasta|pastina|fusilli|penne|ditalini|stelline/, "🍝"],
    [/pangrattato|pane/, "🍞"], [/avena|farina|semolino|lievito/, "🌾"], [/tahina|sesamo|cannella/, "🌰"], [/acqua/, "💧"]];
  function ingRow(txt) {
    const t = normTxt(txt), ic = (ING_ICONS.find(([re]) => re.test(t)) || [0, "🥄"])[1];
    const m = txt.match(/^(.*?)\s*\((.*)\)\s*$/);
    return `<li><span class="rd-ic" aria-hidden="true">${ic}</span><span><b>${esc(m ? m[1] : txt)}</b>${m ? `<small>${esc(m[2])}</small>` : ""}</span></li>`;
  }
  const cookidooUrl = r => googleUrl("site:cookidoo.it " + r.t.replace(/[«»()]/g, "").replace(/\s*:.*$/, ""));
  function recipeSteps(r) {
    const useB = hasBimby(r);
    return { useB, steps: useB ? BIMBY[r.id] : r.steps.map(t => [t, ""]) };
  }

  // Dosi mostrate nella ricetta: due se cucinate per due volte e la pappa si conserva fino al giorno dopo
  function recipeDoses(r) {
    const base = Math.max(1, doseInfo(r.id).dosi || 1), n = ui.rDose && ui.rDose.id === r.id ? ui.rDose.n : canKeep(r) ? 2 : 1;
    return { base, n, f: base >= 2 ? 1 : n };
  }
  function doseBlock(r) {
    const { base, n } = recipeDoses(r), keep = doseInfo(r.id).domani !== false;
    if (base >= 2) return `<p class="small muted" style="margin:-4px 0 8px">Con queste quantità vengono circa <b>${base} dosi</b>${keep ? "" : ", da mangiare subito"}.</p>`;
    return `<div class="segmented rd-seg">${[[1, "1 dose"], [2, "2 dosi"]].map(([v, l]) => `<button class="${n === v ? "on" : ""}" data-act="r-dose" data-id="${r.id}" data-v="${v}">${l}</button>`).join("")}</div>
      ${n === 2 ? `<p class="small muted" style="margin:-6px 0 8px">${keep ? "🥡 La seconda va in frigo entro 2 ore e si mangia entro il giorno dopo." : "Questa ricetta è più buona e sicura appena fatta: prepara due dosi solo se le mangiate subito."}</p>` : ""}`;
  }
  function viewRecipe(id) {
    const r = RECIPES.find(x => x.id === id);
    if (!r) return `<div class="empty"><b>🤔</b>Ricetta non trovata. <a href="#/ricette">Torna alle ricette</a></div>`;
    const fav = favs["r:" + r.id];
    const m = ageM(), bb = !!BIMBY[r.id], { useB, steps } = recipeSteps(r), ver = ui.rVer || "pappa";
    const chips = [`dai ${r.m} mesi`, RECIPE_CATS[r.cat]].concat(r.seasons.length ? ["🍂 " + (r.seasons.length > 1 ? r.seasons.slice(0, -1).join(", ") + " e " + r.seasons[r.seasons.length - 1] : r.seasons[0])] : [], useB ? ["TM31", "TM5", "TM6", "TM7"] : []);
    const seg = (act, k, v, label, on) => `<button class="${on ? "on" : ""}" data-act="${act}"${k ? ` data-k="${k}"` : ""} data-v="${v}">${label}</button>`;
    return `
      <div class="rd-hero">
        <figure data-photo="r:${r.id}">${recipeArt(r, { fill: true })}</figure>
        <div class="rd-float">
          <button class="rd-btn" data-act="back" aria-label="Indietro">‹</button>
          <span class="grow"></span>
          <button class="rd-btn" data-act="recipe-more" data-id="${r.id}" aria-label="Foto, copia e condividi">⋯</button>
          <button class="rd-btn${fav ? " on" : ""}" data-act="fav" data-id="r:${r.id}" aria-label="${fav ? "Togli dai preferiti" : "Salva nei preferiti"}">${BOOKMARK(fav)}</button>
        </div>
      </div>
      <p class="small muted rd-cap" data-photo-cap="r:${r.id}">Illustrazione indicativa: colore, consistenza e forma dei pezzi</p>
      <div class="rd-chips">${chips.map(c => `<span>${esc(c)}</span>`).join("")}</div>
      <h1 class="rd-title">${esc(r.t)}</h1>
      <div class="rd-meta"><span>⏱ ${r.min} min</span><span>🥄 pappa</span><span>✋ a pezzi</span></div>
      ${r.al.length ? `<div class="rd-al">${allergenTags(r.al)}</div>` : ""}
      <div class="btn-row rd-ctas"><button class="btn rd-cook" data-act="cook" data-id="${r.id}" style="flex:1">👩‍🍳 Cucina passo passo</button><button class="btn ghost rd-cook" data-act="plan-recipe" data-id="${r.id}" aria-label="Aggiungi alla settimana">🗓️</button></div>
      ${r.m > m && m >= 6 ? `<div class="note">Questa ricetta è pensata dai ${r.m} mesi: tienila per più avanti.</div>` : ""}
      ${bb ? `<h2 class="rd-h">Come la prepari</h2><div class="segmented rd-seg">${seg("cook-mode", "", "classica", "🍳 Pentola e forno", !useB)}${seg("cook-mode", "", "bimby", "Bimby®", useB)}</div>` : ""}
      <h2 class="rd-h">Ingredienti</h2>
      ${doseBlock(r)}
      <ul class="rd-ing">${r.ing.map(i => ingRow(Quantita.scale(i, recipeDoses(r).f))).join("")}</ul>
      <h2 class="rd-h">Procedimento${useB ? " con il Bimby" : ""}</h2>
      <ol class="rd-steps">${steps.map(([t, set], i) => `<li><span class="rd-n">${i + 1}</span><div>${esc(t)}${set ? `<div class="rd-set">${esc(set)}</div>` : ""}</div></li>`).join("")}</ol>
      ${useB ? `<div class="card tint-green small"><div class="card-kicker">Con il Bimby</div><ul>${(window.BIMBY_NOTES || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      <h2 class="rd-h">Per il tuo bimbo</h2>
      <div class="segmented rd-seg">${seg("set", "rVer", "pappa", "🥄 Pappa", ver === "pappa")}${seg("set", "rVer", "pezzi", "✋ A pezzi", ver === "pezzi")}</div>
      <div class="card ${ver === "pappa" ? "tint-peach" : "tint-green"}"><p>${esc(ver === "pappa" ? r.pappa : r.pezzi)}</p></div>
      <div class="card tint-yellow"><div class="card-kicker">💡 Consiglio</div><p>${esc(r.tip)}</p></div>
      <div class="card"><div class="card-kicker">🧊 Conservazione</div><p>${esc(r.store)}${doseInfo(r.id).nota ? " " + esc(doseInfo(r.id).nota) : ""}</p></div>
      ${r.al.length ? `<div class="card small">Contiene allergeni: se è la prima volta, offrine poco, a pranzo, e osserva il bimbo. <a href="#/sezione/allergeni">Come introdurre gli allergeni ›</a></div>` : ""}
      ${videoBlock("r:" + r.id, r.videos, "ricetta svezzamento " + r.t.replace(/[«»()]/g, ""))}
      <div class="btn-row"><button class="btn ghost" data-act="recipe-copy" data-id="${r.id}">📋 Copia la ricetta</button>
        ${bb ? `<a class="btn ghost" href="${cookidooUrl(r)}" target="_blank" rel="noopener">🔎 Simili su Cookidoo</a>` : ""}</div>
      <p class="disclaimer">Niente sale, zucchero o miele nel primo anno. Le quantità sono indicative.${bb ? " Bimby® è un marchio di Vorwerk: Piccoli Passi non è collegata a Vorwerk." : ""}</p>`;
  }
  function recipeText(r) {
    const { useB, steps } = recipeSteps(r);
    const { n, f, base } = recipeDoses(r);
    return [r.t, "", "Ingredienti (" + (base >= 2 ? "circa " + base + " dosi" : plural(n, "dose", "dosi")) + "):"].concat(r.ing.map(i => "- " + Quantita.scale(i, f)), ["", "Preparazione" + (useB ? " con il Bimby" : "") + ":"],
      steps.map(([t, set], i) => (i + 1) + ". " + t + (set ? " [" + set + "]" : "")),
      ["", "Versione pappa: " + r.pappa, "Versione a pezzi: " + r.pezzi, "", "Da Piccoli Passi"]).join("\n");
  }
  function openRecipeMenu(id) {
    const r = RECIPES.find(x => x.id === id);
    if (!r) return;
    openSheet(`<h2>${esc(r.t)}</h2>
      <div class="card" style="padding:0;overflow:hidden">
        <label class="food" style="cursor:pointer"><span class="st">📷</span><span class="grow">Aggiungi la tua foto del piatto</span><input type="file" accept="image/*" data-act="photo" data-key="r:${r.id}" hidden></label>
        <button class="food" data-act="photo-del" data-key="r:${r.id}" id="menuPhotoDel" hidden><span class="st">🗑️</span><span class="grow">Togli la tua foto</span></button>
        <button class="food" data-act="recipe-copy" data-id="${r.id}"><span class="st">📋</span><span class="grow">Copia la ricetta</span></button>
        ${navigator.share ? `<button class="food" data-act="recipe-share" data-id="${r.id}"><span class="st">📤</span><span class="grow">Condividi</span></button>` : ""}
        ${BIMBY[r.id] ? `<a class="food" href="${cookidooUrl(r)}" target="_blank" rel="noopener"><span class="st">🔎</span><span class="grow">Cerca ricette simili su Cookidoo</span><span class="muted">›</span></a>` : ""}
      </div>
      <button class="btn ghost block" data-act="close">Chiudi</button>`);
    PhotoDB.get("r:" + r.id).then(b => { const x = document.getElementById("menuPhotoDel"); if (b && x) x.hidden = false; }).catch(() => { /* niente foto */ });
  }

  /* Cucina passo passo: un passo alla volta, schermo sempre acceso, timer per le cotture */
  let cook = null, wakeLock = null, cookTimer = null, audio = null;
  async function keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
      else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { /* non supportato o negato */ }
  }
  document.addEventListener("visibilitychange", () => { if (cook && document.visibilityState === "visible") keepAwake(true); });
  function openCook(id) {
    const r = RECIPES.find(x => x.id === id);
    if (!r) return;
    cook = Object.assign({ r, i: -1 }, recipeSteps(r));
    let el = document.getElementById("cook");
    if (!el) {
      el = document.createElement("section"); el.id = "cook"; el.className = "cook";
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); document.body.appendChild(el);
    }
    el.hidden = false; document.body.style.overflow = "hidden";
    guardBack(); keepAwake(true); drawCook();
  }
  function closeCook() {
    const el = document.getElementById("cook");
    if (el) { el.hidden = true; el.innerHTML = ""; }
    document.body.style.overflow = ""; cook = null;
    if (cookTimer) toast("⏲️ Il timer continua: tieni l'app aperta e ti avviso"); else keepAwake(false);
  }
  // Minuti di cottura scritti nel passo («cuoci per 15-20 minuti»): il timer parte dal valore più basso
  function stepMinutes(t) {
    const m = String(t).match(/(\d+)(?:\s*-\s*\d+)?\s*minut/);
    return m && +m[1] >= 2 ? +m[1] : 0;
  }
  function drawCook() {
    const el = document.getElementById("cook"), c = cook;
    if (!el || !c) return;
    const n = c.steps.length, atIng = c.i < 0, end = c.i >= n;
    let main;
    if (atIng) main = `<div class="cook-kicker">Prima di iniziare</div><h2>Prepara gli ingredienti</h2><p class="small muted" style="margin:-4px 0 6px">${recipeDoses(c.r).base >= 2 ? "Per circa " + recipeDoses(c.r).base + " dosi" : "Per " + plural(recipeDoses(c.r).n, "dose", "dosi")}</p><ul class="rd-ing">${c.r.ing.map(i => ingRow(Quantita.scale(i, recipeDoses(c.r).f))).join("")}</ul>`;
    else if (end) main = `<div class="cook-done">🎉</div><h2>Fatto!</h2><p><b>🥄 Pappa:</b> ${esc(c.r.pappa)}</p><p><b>✋ A pezzi:</b> ${esc(c.r.pezzi)}</p><p class="small muted">Controlla sempre la temperatura sul dorso della mano prima di servire.</p>`;
    else {
      const [t, set] = c.steps[c.i], mins = stepMinutes(t);
      main = `<div class="cook-kicker">Passo ${c.i + 1} di ${n}</div><p class="cook-text">${esc(t)}</p>
        ${set ? `<div class="cook-set">${esc(set)}</div>` : ""}
        ${mins ? `<button class="btn ghost" data-act="cook-timer" data-m="${mins}">⏲️ Timer ${mins} minuti</button>` : ""}`;
    }
    const pct = atIng ? 0 : Math.min(100, Math.round(Math.min(c.i + 1, n) / n * 100));
    el.innerHTML = `<header class="cook-top"><button class="rd-btn" data-act="cook-close" aria-label="Chiudi">✕</button>
        <div class="grow"><b>${esc(c.r.t)}</b><div class="small muted">${c.useB ? "Con il Bimby" : "Pentola e forno"}</div></div>
        <button class="cook-timer" id="cookTimer" data-act="cook-timer-stop" hidden></button></header>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="cook-main">${main}</div>
      <footer class="cook-nav">${atIng ? "" : `<button class="btn ghost" data-act="cook-prev">‹ Indietro</button>`}
        ${end ? `<button class="btn" data-act="cook-close">Chiudi</button>` : `<button class="btn" data-act="cook-next">${atIng ? "Iniziamo" : c.i === n - 1 ? "Fine" : "Avanti ›"}</button>`}</footer>`;
    tickTimer();
  }
  function startTimer(mins) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; }
    stopTimer();
    cookTimer = { end: Date.now() + mins * 60e3, iv: setInterval(tickTimer, 1000) };
    tickTimer(); toast("Timer avviato: " + mins + " minuti");
  }
  function stopTimer() { if (cookTimer) clearInterval(cookTimer.iv); cookTimer = null; tickTimer(); }
  function tickTimer() {
    const b = document.getElementById("cookTimer");
    if (!cookTimer) { if (b) b.hidden = true; return; }
    const left = Math.max(0, Math.round((cookTimer.end - Date.now()) / 1000));
    if (b) { b.hidden = false; b.textContent = "⏲️ " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"); b.setAttribute("aria-label", "Timer: tocca per fermarlo"); }
    if (!left) { clearInterval(cookTimer.iv); cookTimer = null; ring(); if (!cook) keepAwake(false); if (b) b.textContent = "⏰ Tempo!"; toast("⏰ Tempo scaduto: controlla la cottura"); }
  }
  function ring() {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
    if (!audio) return;
    try {
      [0, 0.45, 0.9].forEach(d => {
        const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + d;
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.3, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35); o.start(t0); o.stop(t0 + 0.4);
      });
    } catch (e) { /* audio non disponibile */ }
  }

  /* ---------------- Guida ---------------- */
  function viewGuide() {
    const tried = Object.keys(foods).length;
    return `
      <a class="card list-card tint-green" href="#/cibi">
        <div class="big-emoji">📒</div>
        <div class="grow"><h3>Diario dei cibi e allergeni</h3><div class="meta">${plural(tried, "cibo provato", "cibi provati")} · segna assaggi e reazioni</div></div>
      </a>
      <a class="card list-card tint-peach" href="#/allergeni">
        <div class="big-emoji">⚠️</div>
        <div class="grow"><h3>Percorso allergeni</h3><div class="meta">Il prossimo da introdurre e quelli da riproporre</div></div>
      </a>
      <div class="section-title"><h2>Svezzamento passo passo</h2></div>
      ${GUIDE.map(g => `<a class="card list-card" href="#/sezione/${g.id}">
        <div class="big-emoji">${g.e}</div>
        <div class="grow"><h3>${esc(g.t)}</h3><div class="meta">${esc(g.sub)}</div></div></a>`).join("")}
      <div class="card tint-blue small">
        <div class="card-kicker">📚 Fonti</div>
        Le indicazioni seguono le raccomandazioni di OMS, Ministero della Salute, Società Italiana di Pediatria ed ESPGHAN (società europea di gastroenterologia e nutrizione pediatrica).
        Ogni bambino è diverso: confrontati sempre con il tuo pediatra.
      </div>`;
  }

  function viewSection(id) {
    const i = GUIDE.findIndex(x => x.id === id);
    if (i < 0) return `<div class="empty"><b>🤔</b>Sezione non trovata. <a href="#/guida">Torna alla guida</a></div>`;
    const g = GUIDE[i], next = GUIDE[i + 1];
    let extra = "";
    if (g.id === "quando") {
      const a = age();
      if (a && a.m < 6) extra = `<div class="note">${name()} compirà 6 mesi ${dayPrep(a.six, "il")}<b>${fmt(a.six)}</b>.</div>`;
    }
    return `
      <div class="article-hero"><div class="emoji">${g.e}</div><h1>${esc(g.t)}</h1><p class="muted">${esc(g.sub)}</p></div>
      ${extra}
      <div class="card prose">${g.html}</div>
      ${next ? `<a class="card list-card" href="#/sezione/${next.id}"><div class="big-emoji">${next.e}</div><div class="grow"><div class="meta">Prossima sezione</div><h3>${esc(next.t)}</h3></div><span class="muted">›</span></a>` : ""}
      <p class="disclaimer">Queste indicazioni non sostituiscono il parere del pediatra.</p>`;
  }

  /* ---------------- Diario ---------------- */
  const REACT = { si: ["😋", "Gli piace"], meh: ["😐", "Così così"], no: ["🙅", "Rifiutato"], reaz: ["⚠️", "Reazione"] };
  function allergenIntroduced(k) { return FOODS.some(f => f.al === k && foods[f.id]); }

  function viewFoods() {
    const tried = Object.keys(foods).length;
    const q = normTxt(ui.fQ);
    const groups = FOOD_CATS.map(c => {
      let items = FOODS.filter(f => f.cat === c.id);
      if (q) items = items.filter(f => normTxt(f.n + " " + c.n + " " + (f.al ? ALLERGENS[f.al].n : "")).includes(q));
      if (!items.length) return "";
      const n = items.filter(f => foods[f.id]).length;
      return `<details class="group" ${q || ui.openCats[c.id] ? "open" : ""} data-cat="${c.id}">
        <summary><span>${c.e} ${c.n}</span><span class="small muted" style="margin-left:auto;margin-right:8px">${n}/${items.length}</span></summary>
        ${items.map(f => {
          const e = foods[f.id];
          return `<button class="food" data-act="food" data-id="${f.id}">
            <span class="st">${e ? REACT[e.r || "si"][0] : "⚪"}</span>
            <span class="grow">${esc(f.n)} ${f.al ? `<span class="tag al">${ALLERGENS[f.al].e}</span>` : ""}
              ${e ? `<span class="d">· ${fmt(parseISO(e.date), { day: "numeric", month: "short" })}${e.n > 1 ? " · " + e.n + " assaggi" : ""}</span>` : ""}</span>
            <span class="muted">›</span></button>`;
        }).join("")}
      </details>`;
    }).join("");
    const reactions = FOODS.filter(f => foods[f.id] && foods[f.id].r === "reaz");
    return `
      <div class="card tint-green">
        <div class="card-kicker">📒 Il diario di ${ofName()}</div>
        <h2 style="margin:0">${plural(tried, "cibo provato", "cibi provati")}</h2>
        <div class="allergen-grid">
          ${KEY_ALLERGENS.map(k => `<div class="allergen ${allergenIntroduced(k) ? "on" : ""}"><b>${ALLERGENS[k].e}</b>${ALLERGENS[k].n}</div>`).join("")}
        </div>
        <p class="small" style="margin:10px 0 0">I riquadri colorati sono gli allergeni già introdotti. <a href="#/allergeni">Percorso allergeni ›</a></p>
      </div>
      ${reactions.length ? `<div class="card" style="background:var(--danger-soft);border-color:transparent"><b>⚠️ Reazioni segnate:</b> ${reactions.map(f => esc(f.n)).join(", ")}. Parlane con il pediatra.</div>` : ""}
      <input class="search" type="search" placeholder="Cerca un cibo" value="${esc(ui.fQ)}" data-input="fQ" aria-label="Cerca un cibo">
      <div id="results">${groups || `<div class="empty"><b>🔎</b>Nessun cibo trovato.</div>`}</div>
      <p class="small muted center">Tocca un cibo per segnare quando l'ha assaggiato e come è andata.</p>`;
  }

  const freqNote = id => { const f = Nutri.freq(id); return `<b>Quante volte:</b> ${f[0].charAt(0).toLowerCase() + f[0].slice(1)}. ${f[1]}`; };
  function openFood(id) {
    const f = FOODS.find(x => x.id === id); if (!f) return;
    const e = foods[id] || { date: iso(today0()), r: "si", note: "", n: 1 };
    openSheet(`
      <h2>${esc(f.n)} ${f.al ? `<span class="tag al">${ALLERGENS[f.al].e} ${ALLERGENS[f.al].n}</span>` : ""}</h2>
      <div class="note small">🗓️ ${freqNote(id)}</div>
      <form id="foodForm" data-id="${id}">
        <label class="field"><span>Primo assaggio</span><input type="date" name="date" value="${e.date}" max="${iso(today0())}" required></label>
        ${foods[id] ? `<p class="small muted" style="margin-top:-8px">Ultima volta: ${fmt(parseISO(foodLast(foods[id])), { day: "numeric", month: "long" })}</p>` : ""}
        <div class="field" style="font-weight:600;margin-bottom:6px">Com'è andata?</div>
        <div class="react-row">
          ${Object.keys(REACT).map(k => `<button type="button" class="${e.r === k ? "on" : ""}" data-act="react" data-r="${k}">${REACT[k][0]} ${REACT[k][1]}</button>`).join("")}
        </div>
        <input type="hidden" name="r" value="${e.r}">
        <div class="counter"><span style="font-weight:600">Assaggi</span>
          <button type="button" data-act="cnt" data-d="-1" aria-label="Meno">−</button><b id="cnt">${e.n || 1}</b><button type="button" data-act="cnt" data-d="1" aria-label="Più">+</button>
          <span class="small muted">possono servirne 8-15</span></div>
        <input type="hidden" name="n" value="${e.n || 1}">
        <label class="field"><span>Note</span><textarea name="note" placeholder="Es. preferisce a pezzi, un po' di rossore intorno alla bocca…">${esc(e.note)}</textarea></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button>
          ${foods[id] ? `<button class="btn ghost" type="button" data-act="food-again" data-id="${id}">🔁 Offerto di nuovo oggi</button><button class="btn danger" type="button" data-act="food-del" data-id="${id}">Rimuovi</button>` : ""}
          <button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }

  /* ---------------- Diario: calendario della giornata ---------------- */
  // Ogni voce: { id, date, time, type, ... }. Le voci eliminate restano con del: true: così un telefono con una
  // versione vecchia dell'app (che non conosce il diario) non può cancellarle dagli altri telefoni della famiglia.
  const LOG_TYPES = {
    pasto: { e: "🥣", n: "Pappa", c: "peach" },
    latte: { e: "🍼", n: "Latte", c: "blue" },
    sonno: { e: "😴", n: "Nanna", c: "purple" },
    pannolino: { e: "🧷", n: "Pannolino", c: "yellow" },
    misure: { e: "📏", n: "Peso e misure", c: "green" },
    salute: { e: "🌡️", n: "Salute", c: "pink" },
    traguardo: { e: "⭐", n: "Prima volta", c: "yellow" },
    nota: { e: "📝", n: "Nota", c: "gray" },
    foto: { e: "📷", n: "Foto", c: "gray" }
  };
  const ADD_ORDER = ["pasto", "latte", "sonno", "pannolino", "foto", "misure", "salute", "traguardo", "nota"];
  const FIRST_TIMES = ["Primo sorriso", "Si gira da solo", "Sta seduto", "Primo dentino", "Gattona", "Prima pappa", "Prima parola", "Si alza in piedi", "Primi passi", "Dice «mamma» o «papà»"];
  const MOODS = ["😊", "😄", "😐", "😢", "😴", "🤒"];
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const toMin = t => { const p = String(t || "0:0").split(":").map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
  const durTxt = m => (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : Math.max(0, m) + " min");
  const diaryAll = () => (diary || []).filter(x => x && !x.del);
  const sleeping = () => diaryAll().find(x => x.type === "sonno" && !x.end);
  function sleepMin(x) {
    if (!x.end) {
      const st = parseISO(x.date); st.setHours(0, toMin(x.time), 0, 0);
      return Math.max(0, Math.round((Date.now() - st) / 60000));
    }
    let d = toMin(x.end) - toMin(x.time);
    if (x.endDate && x.endDate !== x.date) d += 1440 * daysBetween(parseISO(x.date), parseISO(x.endDate));
    else if (d < 0) d += 1440;
    return d;
  }
  // Voci di un giorno: diario + misure (stanno nelle curve di crescita) + appuntamenti in agenda
  function dayItems(d) {
    const xs = diaryAll().filter(x => x.date === d)
      .concat(growth.filter(g => g.date === d).map(g => Object.assign({ type: "misure", time: g.time || "", growth: true }, g)));
    return xs.sort((a, b) => String(a.time || "99").localeCompare(String(b.time || "99")));
  }
  function daySummary(d) {
    const s = { sonno: 0, latte: 0, ml: 0, pasto: 0, pannolino: 0, foto: 0 };
    diaryAll().filter(x => x.date === d).forEach(x => {
      if (x.type === "sonno") s.sonno += sleepMin(x);
      else if (x.type === "latte") { s.latte++; s.ml += Number(x.ml) || 0; }
      else if (x.type === "foto") s.foto += (x.photos || []).length;
      else if (s[x.type] != null) s[x.type]++;
    });
    return s;
  }
  function summaryChips(s) {
    const c = [];
    if (s.sonno) c.push(`😴 ${durTxt(s.sonno)}`);
    if (s.latte) c.push(`🍼 ${s.latte}${s.ml ? " · " + s.ml + " ml" : ""}`);
    if (s.pasto) c.push(`🥣 ${s.pasto}`);
    if (s.pannolino) c.push(`🧷 ${s.pannolino}`);
    if (s.foto) c.push(`📷 ${s.foto}`);
    return c.map(x => `<span class="tag">${x}</span>`).join("");
  }
  const foodName = id => (FOODS.find(f => f.id === id) || { n: id }).n;
  // Cacca: [chiave, etichetta del pulsante, testo nel diario, da segnalare al pediatra]
  const POO_CONS = [["liquida", "💧 Liquida", "liquida"], ["molle", "Molle", "molle"], ["morbida", "Morbida", "morbida"], ["formata", "Formata", "formata"], ["dura", "Dura, a palline", "dura"]];
  const POO_COL = [["gialla", "🟡 Gialla", "gialla"], ["verde", "🟢 Verde", "verde"], ["marrone", "🟤 Marrone", "marrone"], ["nera", "⚫ Nera", "nera", 1], ["rossa", "🔴 Con sangue", "con sangue", 1], ["bianca", "⚪ Bianca o grigia", "bianca o grigia", 1]];
  function logTitle(x) {
    switch (x.type) {
      case "pasto": { if (x.rec === "nido") return (x.slot === "merenda" ? "Merenda" : "Pranzo") + " al nido"; const rc = x.rec && recipeById(x.rec); return rc ? rc.t : (x.foods || []).map(foodName).join(", ") || "Pappa"; }
      case "latte": return x.kind === "biberon" ? "Biberon" + (x.ml ? " · " + x.ml + " ml" : "") : "Seno" + (x.side ? " " + ({ sx: "sinistro", dx: "destro", entrambi: "entrambi" })[x.side] : "") + (x.min ? " · " + x.min + " min" : "");
      case "sonno": return x.end ? "Nanna di " + durTxt(sleepMin(x)) : "Sta dormendo da " + durTxt(sleepMin(x));
      case "pannolino": {
        const cons = (POO_CONS.find(c => c[0] === x.cons) || [])[2], col = POO_COL.find(c => c[0] === x.col);
        return [({ pipi: "Pipì", cacca: "Cacca", entrambi: "Pipì e cacca" })[x.kind] || "Pannolino", cons, col ? col[2] + (col[3] ? " ⚠️" : "") : ""].filter(Boolean).join(" · ");
      }
      case "misure": return [x.w ? String(x.w).replace(".", ",") + " kg" : "", x.l ? String(x.l).replace(".", ",") + " cm" : "", x.h ? "testa " + String(x.h).replace(".", ",") + " cm" : ""].filter(Boolean).join(" · ");
      case "salute": return [x.temp ? String(x.temp).replace(".", ",") + " °C" : "", x.sym || "", x.med ? "💊 " + x.med : ""].filter(Boolean).join(" · ") || "Salute";
      case "traguardo": return x.t || "Una prima volta";
      case "nota": return (x.mood ? x.mood + " " : "") + (x.t || "Nota");
      case "foto": return x.t || plural((x.photos || []).length, "foto", "foto");
    }
    return "";
  }
  function logSub(x) {
    const bits = [];
    if (x.time) bits.push(x.type === "sonno" && x.end ? x.time + "–" + x.end : x.time);
    if (x.type === "pasto") { if (x.rec === "nido" || (x.rec && recipeById(x.rec))) bits.push((x.foods || []).map(foodName).join(", ")); if (x.q) bits.push(({ poco: "ne ha mangiato poco", meta: "circa metà", tutto: "tutto" })[x.q]); if (x.r && REACT[x.r]) bits.push(REACT[x.r][0] + " " + REACT[x.r][1]); }
    if (x.note) bits.push(x.note);
    if (x.by && raw.get("sync", null)) bits.push("✍️ " + x.by);
    return bits.join(" · ");
  }
  const phImg = id => `<img data-ph="${esc(id)}" alt="Foto" loading="lazy">`;
  function logItem(x) {
    const T = LOG_TYPES[x.type] || LOG_TYPES.nota;
    return `<button class="lg-item" data-act="${x.growth ? "g-edit" : "log-edit"}" data-id="${esc(x.id)}">
      <span class="lg-ic lc-${T.c}">${T.e}</span>
      <span class="grow"><b>${esc(logTitle(x))}</b>${logSub(x) ? `<small>${esc(logSub(x))}</small>` : ""}
        ${x.type === "foto" && (x.photos || []).length ? `<span class="lg-photos">${x.photos.map(phImg).join("")}</span>` : ""}</span>
      ${x.type === "sonno" && !x.end ? `<span class="tag purple">in corso</span>` : ""}</button>`;
  }
  const addButtons = d => `<div class="lg-add">${ADD_ORDER.map(k => `<button data-act="log-add" data-type="${k}" data-d="${d}"><span class="lg-ic lc-${LOG_TYPES[k].c}">${LOG_TYPES[k].e}</span>${LOG_TYPES[k].n}</button>`).join("")}</div>`;
  function sleepLiveCard() {
    const x = sleeping();
    if (!x) return "";
    return `<div class="card lg-live"><span class="lg-ic lc-purple">😴</span><div class="grow"><b>${name()} sta dormendo</b><div class="small muted"><span class="nw">dalle ${esc(x.time)}${x.date !== iso(today0()) ? " di ieri" : ""}</span> · <span class="nw">${durTxt(sleepMin(x))}</span></div></div>
      <button class="btn small" data-act="sleep-stop" data-id="${esc(x.id)}">Si è svegliato</button></div>`;
  }
  // In «Oggi»: aggiunta rapida al diario e riepilogo della giornata
  function todayDiaryCard() {
    const d = iso(today0()), items = dayItems(d), s = daySummary(d);
    const q = [["pasto", "Pappa"], ["latte", "Latte"], ["sonno", "Nanna"], ["pannolino", "Pannolino"], ["foto", "Foto"], ["misure", "Peso"], ["salute", "Salute"]], zz = sleeping();
    return `<div class="card lg-today">
      <div class="section-title" style="margin:0 0 8px"><h2>Il diario di oggi</h2><a href="#/diario">Calendario ›</a></div>
      <div class="lg-quick">${q.map(([k, l]) => k === "sonno"
        ? (zz ? `<button data-act="sleep-stop" data-id="${esc(zz.id)}"><span class="lg-ic lc-purple">☀️</span>Sveglio</button>` : `<button data-act="sleep-start"><span class="lg-ic lc-purple">😴</span>${l}</button>`)
        : `<button data-act="log-add" data-type="${k}"><span class="lg-ic lc-${LOG_TYPES[k].c}">${LOG_TYPES[k].e}</span>${l}</button>`).join("")}
        <a href="#/diario" class="lg-more"><span class="lg-ic lc-gray">＋</span>Altro</a></div>
      ${summaryChips(s) ? `<div style="margin-top:10px">${summaryChips(s)}</div>` : ""}
      ${items.length ? `<div class="lg-list" style="margin-top:8px">${items.slice(-3).reverse().map(logItem).join("")}</div>` : `<p class="small muted" style="margin:10px 0 0">Tocca un'icona per segnare pappe, poppate, nanne, pannolini o una foto: tutto finisce nel calendario${raw.get("sync", null) ? " e lo vede anche la famiglia" : ""}.</p>`}
    </div>`;
  }
  function ageAt(d) {
    if (!settings || !settings.birth) return null;
    const b = parseISO(settings.birth), t = parseISO(d);
    if (t < b) return null;
    let m = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth();
    if (addMonths(b, m) > t) m--;
    return { m, d: daysBetween(addMonths(b, m), t), total: daysBetween(b, t) };
  }

  function viewDiary() {
    const today = iso(today0());
    const tab = ui.dTab || "cal";
    const seg = (v, label) => `<button class="${tab === v ? "on" : ""}" data-act="set" data-k="dTab" data-v="${v}">${segLabel(label)}</button>`;
    let body;
    if (tab === "foto") body = viewMemories();
    else if (tab === "trend") body = viewTrends();
    else {
      const sel = ui.dSel || today, mon = ui.dMon || sel.slice(0, 7) + "-01";
      const first = parseISO(mon), y = first.getFullYear(), mo = first.getMonth();
      const lead = (first.getDay() + 6) % 7, nDays = new Date(y, mo + 1, 0).getDate();
      const byDay = {};
      diaryAll().forEach(x => { if (x.date.startsWith(mon.slice(0, 7))) (byDay[x.date] = byDay[x.date] || []).push(x); });
      growth.forEach(g => { if (g.date && g.date.startsWith(mon.slice(0, 7))) (byDay[g.date] = byDay[g.date] || []).push({ type: "misure" }); });
      const apptDays = new Set(appts.map(a => a.date));
      const cells = [];
      for (let i = 0; i < lead; i++) cells.push(`<span class="cal-d off"></span>`);
      for (let n = 1; n <= nDays; n++) {
        const d = iso(new Date(y, mo, n)), xs = byDay[d] || [];
        const types = [...new Set(xs.map(x => x.type))].slice(0, 4);
        const ph = xs.find(x => x.type === "foto" && (x.photos || []).length);
        const before = settings.birth && d < settings.birth;
        cells.push(`<button class="cal-d${d === sel ? " sel" : ""}${d === today ? " today" : ""}${d > today || before ? " dim" : ""}${ph ? " has-ph" : ""}" data-act="cal-day" data-d="${d}" aria-label="${fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" })}">
          ${ph ? phImg(ph.photos[0]) : ""}<b>${n}</b>
          <span class="cal-dots">${types.map(t => `<i class="lc-${LOG_TYPES[t].c}"></i>`).join("")}${apptDays.has(d) ? `<i class="lc-appt"></i>` : ""}</span></button>`);
      }
      const items = dayItems(sel), ap = appts.filter(a => a.date === sel).sort((x, y) => (x.time || "").localeCompare(y.time || "")), a = ageAt(sel);
      const s = daySummary(sel);
      body = `
        <div class="cal-head">
          <button class="rd-btn" data-act="cal-mon" data-d="-1" aria-label="Mese precedente">‹</button>
          <h2>${fmt(first, { month: "long", year: "numeric" })}</h2>
          <button class="rd-btn" data-act="cal-mon" data-d="1" aria-label="Mese successivo">›</button>
        </div>
        <div class="cal-grid">${["L", "M", "M", "G", "V", "S", "D"].map(w => `<span class="cal-w">${w}</span>`).join("")}${cells.join("")}</div>
        ${sel !== today ? `<button class="link-btn small" data-act="cal-day" data-d="${today}" style="margin:6px 0 0">↩︎ Torna a oggi</button>` : ""}
        <div class="lg-day">
          <h2>${sel === today ? "Oggi" : fmt(parseISO(sel), { weekday: "long", day: "numeric", month: "long" })}</h2>
          ${a ? `<div class="small muted">${name()} ${sel === today ? "ha" : sel > today ? "avrà" : "aveva"} ${ageText(a)}</div>` : ""}
          ${summaryChips(s) ? `<div style="margin-top:8px">${summaryChips(s)}</div>` : ""}
        </div>
        ${sel === today ? sleepLiveCard() : ""}
        ${ap.map(x => `<a class="lg-item" href="#/salute"><span class="lg-ic lc-appt">📅</span><span class="grow"><b>${esc(x.t || APPT_TYPES[x.type])}</b><small>${esc(x.time || "")}${x.place ? " · " + esc(x.place) : ""}</small></span></a>`).join("")}
        ${items.length ? `<div class="lg-list">${items.map(logItem).join("")}</div>` : `<p class="small muted">${sel > today ? "È un giorno futuro: puoi già segnare un appuntamento in Salute." : settings.birth && sel < settings.birth ? "Non era ancora nato 🌙".replace("nato", settings.sex === "f" ? "nata" : "nato") : "Ancora niente in questo giorno. Aggiungi qualcosa qui sotto."}</p>`}
        ${sel <= today && !(settings.birth && sel < settings.birth) ? `<div class="section-title"><h2>Aggiungi</h2></div>${addButtons(sel)}` : ""}`;
    }
    return `<div class="segmented">${seg("cal", "📅 Calendario")}${seg("foto", "📷 Ricordi")}${seg("trend", "📊 Andamento")}</div>${body}`;
  }
  function viewMemories() {
    const xs = diaryAll().filter(x => x.type === "foto" && (x.photos || []).length).sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")));
    if (!xs.length) return `<div class="empty"><b>📷</b>Ancora nessuna foto. Aggiungine una dal calendario: resterà nel diario del giorno.</div>
      <button class="btn block" data-act="log-add" data-type="foto" data-d="${iso(today0())}">📷 Aggiungi una foto</button>`;
    const groups = {};
    xs.forEach(x => { const k = x.date.slice(0, 7); (groups[k] = groups[k] || []).push(x); });
    const share = raw.get("sync", null) ? (raw.get("photoShare", 0) ? `<p class="small muted">Le foto per ora restano su questo telefono: per vederle anche sugli altri telefoni della famiglia va aggiornato il servizio Google (versione 5).</p>` : `<p class="small muted">Le foto vengono cifrate e condivise con la famiglia.</p>`) : "";
    return share + Object.keys(groups).map(k => {
      const a = ageAt(k + "-15");
      const lbl = fmt(parseISO(k + "-01"), { month: "long", year: "numeric" });
      return `<div class="section-title"><h2>${lbl.charAt(0).toUpperCase() + lbl.slice(1)}</h2><span class="small muted">${a ? plural(a.m, "mese", "mesi") : ""}</span></div>
        <div class="ph-grid">${groups[k].flatMap(x => x.photos.map(id => `<button data-act="photo-open" data-id="${esc(id)}" data-e="${esc(x.id)}">${phImg(id)}</button>`)).join("")}</div>`;
    }).join("");
  }
  function viewTrends() {
    const days = Array.from({ length: 14 }, (_, i) => iso(addDays(today0(), i - 13)));
    const data = days.map(d => Object.assign({ d }, daySummary(d)));
    const bars = (k, fmtV, unit) => {
      const max = Math.max(1, ...data.map(x => x[k]));
      return `<div class="tr-bars">${data.map(x => `<span title="${fmtV(x[k])}"><i style="height:${Math.round(x[k] / max * 100)}%"></i><small>${parseISO(x.d).getDate()}</small></span>`).join("")}</div>
        <p class="small muted" style="margin:6px 0 0">Media: <b>${fmtV(Math.round(data.filter(x => x[k]).reduce((a, x) => a + x[k], 0) / Math.max(1, data.filter(x => x[k]).length)))}</b>${unit} nei giorni segnati</p>`;
    };
    const any = data.some(x => x.sonno || x.latte || x.pannolino || x.pasto);
    if (!any) return `<div class="empty"><b>📊</b>Qui vedrai l'andamento di nanne, poppate e pannolini delle ultime due settimane, man mano che li segni nel diario.</div>`;
    const has = k => data.some(x => x[k]);
    return `${has("sonno") ? `<div class="card"><h2>😴 Sonno al giorno</h2>${bars("sonno", durTxt, "")}${sleepNeedNote()}</div>` : ""}
      ${has("latte") ? `<div class="card"><h2>🍼 Poppate e biberon</h2>${bars("latte", v => String(v), " al giorno")}</div>` : ""}
      ${has("ml") ? `<div class="card"><h2>🍼 Latte nel biberon</h2>${bars("ml", v => v + " ml", " al giorno")}</div>` : ""}
      ${has("pasto") ? `<div class="card"><h2>🥣 Pappe</h2>${bars("pasto", v => String(v), " al giorno")}</div>` : ""}
      ${has("pannolino") ? `<div class="card"><h2>🧷 Pannolini</h2>${bars("pannolino", v => String(v), " al giorno")}</div>` : ""}
      <p class="disclaimer">Ogni bambino ha i suoi ritmi: l'andamento serve a voi e al pediatra per capire le abitudini, non è un voto.</p>`;
  }

  // Modulo per aggiungere o modificare una voce
  let pendingPhotos = [], resizing = 0;
  // Allattamento scelto nelle impostazioni: seno, artificiale (biberon) o misto (come l'ultima poppata segnata)
  function defaultMilk() {
    if (settings.feed === "artificiale") return "biberon";
    if (settings.feed === "misto") { const last = diaryAll().filter(x => x.type === "latte" && x.kind).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).pop(); return last ? last.kind : "seno"; }
    return "seno";
  }
  function openLog(type, date, id, preset) {
    const x = id ? diary.find(v => v.id === id) : null;
    type = x ? x.type : type;
    if (type === "misure") { openAddGrowth(date); return; }
    const T = LOG_TYPES[type], v = x || preset || {}, d = date || (x && x.date) || iso(today0());
    pendingPhotos = [];
    const pick = (nm, opts, cur) => `<div class="lg-pick" data-name="${nm}">${opts.map(([k, l]) => `<button type="button" class="${cur === k ? "on" : ""}" data-act="lg-pick" data-v="${k}">${l}</button>`).join("")}</div><input type="hidden" name="${nm}" value="${esc(cur || "")}">`;
    const time = (nm, label, val) => `<label class="field"><span>${label}</span><input type="time" name="${nm}" value="${esc(val || "")}"></label>`;
    const note = `<label class="field"><span>Note</span><textarea name="note" placeholder="Facoltative">${esc(v.note || "")}</textarea></label>`;
    let f = "";
    if (type === "pasto") {
      const sel = new Set(v.foods || []);
      const recent = Object.keys(foods).sort((a, b) => foodLast(foods[b]).localeCompare(foodLast(foods[a]))).slice(0, 12);
      const list = [...new Set([...sel, ...recent, ...FOODS.map(fd => fd.id)])], rc = v.rec === "nido" ? { e: "🏫", t: "Al nido" } : v.rec && recipeById(v.rec);
      f = (rc ? `<div class="note small">${rc.e} <b>${esc(rc.t)}</b>: togli i cibi che non hai messo o aggiungine altri.</div><input type="hidden" name="rec" value="${esc(v.rec)}"><input type="hidden" name="slot" value="${esc(v.slot || "")}">` : "") + time("time", "Ora", v.time || (d === iso(today0()) ? nowHM() : "12:30")) + `
        <div class="field"><span>Che cosa ha mangiato?</span></div>
        <input class="search" type="search" id="lgFoodQ" placeholder="Cerca un cibo (zucca, mela…)" autocomplete="off">
        <div class="lg-foods" id="lgFoods">${list.map((fid, i) => `<button type="button" class="chip ${sel.has(fid) ? "on" : ""}" data-act="lg-food" data-id="${fid}" data-n="${esc(normTxt(foodName(fid)))}" ${i >= 18 && !sel.has(fid) ? "hidden" : ""}>${esc(foodName(fid))}${foods[fid] ? "" : " ✨"}</button>`).join("")}</div>
        <p class="small muted" style="margin:-4px 0 10px">✨ = prima volta: verrà segnato anche tra i cibi provati.</p>
        <input type="hidden" name="foods" value="${esc([...sel].join(","))}">
        <div class="field"><span>Quanto?</span></div>${pick("q", [["poco", "Poco"], ["meta", "Metà"], ["tutto", "Tutto"]], v.q || "")}
        <div class="field"><span>Com'è andata?</span></div>${pick("r", Object.keys(REACT).map(k => [k, REACT[k][0] + " " + REACT[k][1]]), v.r || "si")}` + note;
    } else if (type === "latte") {
      const kind = v.kind || defaultMilk(), lastB = !x && diaryAll().filter(z => z.type === "latte" && z.kind === "biberon" && z.ml).sort((p, q) => (p.date + (p.time || "")).localeCompare(q.date + (q.time || ""))).pop();
      f = time("time", "Ora", v.time || nowHM()) + `<div class="field"><span>Come?</span></div>${pick("kind", [["seno", "🤱 Seno"], ["biberon", "🍼 Biberon"]], kind)}
        <div id="lgSide"${kind === "seno" ? "" : " hidden"}><div class="field"><span>Lato</span></div>${pick("side", [["sx", "Sinistro"], ["dx", "Destro"], ["entrambi", "Entrambi"]], v.side || "")}</div>
        <label class="field" id="lgMl"${kind === "seno" ? " hidden" : ""}><span>Quantità (ml)${lastB ? " · come l'ultima volta" : ""}</span><input type="number" inputmode="numeric" name="ml" min="0" max="400" value="${esc(v.ml || (lastB ? lastB.ml : ""))}" placeholder="Es. 180"></label>
        <label class="field" id="lgMin"${kind === "seno" ? "" : " hidden"}><span>Durata (min)</span><input type="number" inputmode="numeric" name="min" min="0" max="120" value="${esc(v.min || "")}" placeholder="Facoltativa"></label>` + note;
    } else if (type === "sonno") {
      f = `<div class="cols">${time("time", "Si è addormentato alle", v.time || nowHM())}${time("end", "Si è svegliato alle", v.end || "")}</div>
        <p class="small muted" style="margin-top:-6px">Lascia vuoto «svegliato» se sta ancora dormendo: lo segni dopo con un tocco. Se si sveglia dopo mezzanotte, va bene lo stesso.</p>
        <div class="field"><span>Tipo</span></div>${pick("kind", [["nanna", "☀️ Nanna di giorno"], ["notte", "🌙 Notte"]], v.kind || (toMin(nowHM()) > 19 * 60 || toMin(nowHM()) < 6 * 60 ? "notte" : "nanna"))}` + note;
    } else if (type === "pannolino") {
      const poo = ["cacca", "entrambi"].includes(v.kind);
      f = time("time", "Ora", v.time || nowHM()) + `<div class="field"><span>Com'era?</span></div>${pick("kind", [["pipi", "💧 Pipì"], ["cacca", "💩 Cacca"], ["entrambi", "Entrambi"]], v.kind || "pipi")}
        <div id="lgPoo"${poo ? "" : " hidden"}>
          <div class="field"><span>Consistenza</span></div>${pick("cons", POO_CONS.map(([k, l]) => [k, l]), v.cons || "")}
          <div class="field"><span>Colore</span></div>${pick("col", POO_COL.map(([k, l]) => [k, l]), v.col || "")}
          <p class="small muted" style="margin:-4px 0 12px">Gialla, verde o marrone sono tutte normali, e cambiano con la pappa. ⚠️ <b>Bianca o grigia, nera</b> (dopo i primi giorni di vita) <b>o con sangue</b>: senti subito il pediatra.</p>
        </div>` + note;
    } else if (type === "salute") {
      f = time("time", "Ora", v.time || nowHM()) + `<div class="cols"><label class="field"><span>Temperatura (°C)</span><input type="text" inputmode="decimal" name="temp" value="${esc(v.temp || "")}" placeholder="Es. 37,8"></label>
        <label class="field"><span>Farmaco e dose</span><input type="text" name="med" value="${esc(v.med || "")}" placeholder="Es. paracetamolo 2,5 ml"></label></div>
        <label class="field"><span>Sintomi</span><input type="text" name="sym" value="${esc(v.sym || "")}" placeholder="Es. raffreddore, tosse, dentini"></label>` + note +
        `<p class="small muted">Per dosi e farmaci segui sempre le indicazioni del pediatra. In emergenza chiama il 118.</p>`;
    } else if (type === "traguardo") {
      f = `<label class="field"><span>Che cosa ha fatto per la prima volta?</span><input type="text" name="t" required value="${esc(v.t || "")}" placeholder="Es. ha riso a crepapelle"></label>
        <div class="chips" style="margin-top:-6px">${FIRST_TIMES.map(m => `<button type="button" class="chip" data-act="lg-fill" data-v="${esc(m)}">${esc(m)}</button>`).join("")}</div>` + time("time", "Ora (facoltativa)", v.time || "") + note;
    } else if (type === "nota") {
      f = `<div class="field"><span>Com'è andata la giornata?</span></div>${pick("mood", MOODS.map(m => [m, m]), v.mood || "")}
        <label class="field"><span>Nota</span><textarea name="t" required placeholder="Una cosa da ricordare, un dubbio per il pediatra…">${esc(v.t || "")}</textarea></label>` + time("time", "Ora (facoltativa)", v.time || "");
    } else if (type === "foto") {
      f = `<label class="btn ghost block" style="cursor:pointer">📷 Scegli o scatta le foto<input type="file" accept="image/*" multiple data-act="lg-photo" hidden></label>
        <div class="lg-photos big" id="lgPrev">${(v.photos || []).map(id => `<span data-keep="${esc(id)}">${phImg(id)}<button type="button" data-act="lg-unphoto" aria-label="Togli">✕</button></span>`).join("")}</div>
        <label class="field"><span>Didascalia</span><input type="text" name="t" value="${esc(v.t || "")}" placeholder="Es. la prima volta al parco"></label>` + time("time", "Ora (facoltativa)", v.time || nowHM());
    }
    openSheet(`<h2>${T.e} ${x ? "Modifica · " : ""}${T.n}</h2>
      <p class="small muted" style="margin-top:-6px">${fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" })}</p>
      <form id="logForm" data-type="${type}" data-id="${esc(id || "")}" data-date="${d}">${f}
        ${x || type === "traguardo" ? `<label class="field"><span>Giorno</span><input type="date" name="date" value="${d}" max="${iso(today0())}"${settings.birth ? ` min="${esc(settings.birth)}"` : ""} required></label>` : ""}
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button>
          ${x ? `<button class="btn danger" type="button" data-act="log-del" data-id="${esc(id)}">Elimina</button>` : ""}
          <button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
    hydrateDiaryPhotos(sheet);
    const q = sheet.querySelector("#lgFoodQ");
    if (q) q.addEventListener("input", () => {
      const t = normTxt(q.value), btns = sheet.querySelectorAll("#lgFoods [data-act=lg-food]");
      let shown = 0;
      btns.forEach(b => {
        const on = b.classList.contains("on"), show = on || ((t ? b.dataset.n.includes(t) : true) && shown < (t ? 40 : 18));
        b.hidden = !show; if (show && !on) shown++;
      });
    });
  }
  function saveLog(f, fd) {
    const type = f.dataset.type, id = f.dataset.id, d = String(fd.get("date") || "") || f.dataset.date, old = id ? diary.find(v => v.id === id) : null;
    const g = k => String(fd.get(k) || "").trim();
    const x = Object.assign({}, old || {}, { id: id || "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: d, type, time: g("time") });
    if (!old && me()) x.by = me();
    if (fd.has("note")) x.note = g("note");
    if (type === "pasto") {
      x.foods = g("foods").split(",").filter(Boolean); x.q = g("q"); x.r = g("r") || "si";
      if (g("rec")) { x.rec = g("rec"); x.slot = g("slot"); }
      if (!x.foods.length) { toast("Scegli almeno un cibo"); return false; }
      // il diario dei cibi provati si aggiorna da solo
      const before = old && old.type === "pasto" ? old.foods || [] : [];
      unlogFoods(before.filter(fid => !x.foods.includes(fid) || old.date !== d), old);
      x.foods.forEach(fid => {
        const e = foods[fid];
        if (!e) foods[fid] = { date: d, r: x.r, n: 1, note: "", log: [d], src: x.id };
        else if (!before.includes(fid) || old.date !== d) { e.log = (e.log || [e.date]).filter(Boolean); if (!e.log.includes(d)) e.log.push(d); e.log = e.log.slice(-60); e.n = (e.n || 0) + 1; }
        const f1 = foods[fid];
        if (d < f1.date) f1.date = d;
        if (x.r === "reaz") f1.r = "reaz";
        // «reazione» segnata per sbaglio e poi corretta: si toglie anche dal cibo, se nessun'altra pappa la conferma
        else if (before.includes(fid) && old.r === "reaz" && f1.r === "reaz" && !diary.some(v => v.id !== x.id && !v.del && v.r === "reaz" && (v.foods || []).includes(fid))) f1.r = x.r;
      });
      S.set("foods", foods);
    } else if (type === "latte") { x.kind = g("kind"); x.side = g("side"); x.ml = Number(g("ml")) || ""; x.min = Number(g("min")) || ""; if (x.kind === "biberon") x.side = x.min = ""; else x.ml = ""; }
    else if (type === "sonno") {
      x.kind = g("kind"); x.end = g("end") || null;
      if (!x.time) { toast("Indica quando si è addormentato"); return false; }
      if (d === iso(today0()) && toMin(x.time) > toMin(nowHM())) x.date = iso(addDays(today0(), -1));   // la notte scorsa, segnata la mattina
      const long = x.end ? (toMin(x.end) - toMin(x.time) + 1440) % 1440 : 0;
      if (long > 15 * 60 && !confirm("Ha dormito " + durTxt(long) + ", dalle " + x.time + " alle " + x.end + "? Se hai invertito gli orari tocca «Annulla».")) return false;
      x.endDate = x.end ? (toMin(x.end) < toMin(x.time) ? iso(addDays(parseISO(x.date), 1)) : x.date) : null;
    }
    else if (type === "pannolino") {
      x.kind = g("kind");
      if (["cacca", "entrambi"].includes(x.kind)) { x.cons = g("cons"); x.col = g("col"); } else { delete x.cons; delete x.col; }
    }
    else if (type === "salute") {
      x.temp = g("temp").replace(",", ".").replace(/[^\d.]/g, "");
      if (/^[34]\d\d$/.test(x.temp)) x.temp = x.temp.slice(0, 2) + "." + x.temp[2];   // 384 → 38,4
      if (g("temp") && !(Number(x.temp) >= 33 && Number(x.temp) <= 43)) { toast("Controlla la temperatura: ad esempio 37,8"); return false; } x.med = g("med"); x.sym = g("sym"); if (!x.temp && !x.med && !x.sym && !x.note) { toast("Scrivi almeno una cosa"); return false; }
    }
    else if (type === "traguardo") x.t = g("t");
    else if (type === "nota") { x.t = g("t"); x.mood = g("mood"); }
    else if (type === "foto") {
      const keep = [...sheet.querySelectorAll("#lgPrev [data-keep]")].map(e => e.dataset.keep);
      x.t = g("t");
      if (!keep.length && !pendingPhotos.length) { toast("Aggiungi almeno una foto"); return false; }
      const fresh = pendingPhotos.slice();
      x.photos = keep.concat(fresh.map(p => p.id));
      (old && old.photos || []).filter(pid => !keep.includes(pid)).forEach(dropPhoto);
      toast("Salvo le foto…");
      Promise.all(fresh.map(p => PhotoDB.set("d:" + p.id, p.blob))).then(() => {
        raw.set("photoQueue", (raw.get("photoQueue", []) || []).concat(fresh.map(p => p.id)));
        uploadPhotos(); render(true);
      }).catch(() => toast("Non riesco a salvare le foto sul telefono"));
    }
    if (old) diary = diary.map(v => (v.id === x.id ? x : v)); else diary.push(x);
    S.set("diary", diary);
    const mk = Object.keys(ms).find(k => ms[k] && ms[k].log === x.id);
    const tk = Object.keys(teeth).find(k => teeth[k] && teeth[k].log === x.id);
    if (tk && teeth[tk].d !== x.date) { teeth[tk] = Object.assign({}, teeth[tk], { d: x.date }); S.set("teeth", teeth); }
    if (mk && ms[mk].date !== x.date) { ms[mk] = Object.assign({}, ms[mk], { date: x.date }); S.set("ms", ms); }
    return true;
  }
  function dropPhoto(pid) {
    PhotoDB.del("d:" + pid).catch(() => { /* già tolta */ });
    const cfg = raw.get("sync", null);
    raw.set("photoQueue", (raw.get("photoQueue", []) || []).filter(x => x !== pid));
    if (cfg) getCodec(cfg).then(c => postSync(cfg.url, { action: "blob-del", key: c.space, id: pid })).catch(() => { /* resta sul servizio */ });
  }
  // Toglie dal diario dei cibi gli assaggi segnati con una pappa (voce cancellata, cibo tolto o giorno cambiato)
  function unlogFoods(fids, entry) {
    if (!entry) return;
    fids.forEach(fid => {
      const e = foods[fid];
      if (!e) return;
      const rest = diary.filter(v => v.id !== entry.id && !v.del && v.type === "pasto" && (v.foods || []).includes(fid));
      if (e.src === entry.id) {
        if ((e.n || 1) <= 1) { delete foods[fid]; return; }
        if (rest.length) e.src = rest[0].id;
      }
      if (!rest.some(v => v.date === entry.date)) e.log = (e.log || []).filter(v => v !== entry.date);
      if (e.date === entry.date && e.log && e.log.length) e.date = e.log.slice().sort()[0];
      e.n = Math.max(1, (e.n || 1) - 1);
      if (entry.r === "reaz" && e.r === "reaz" && !rest.some(v => v.r === "reaz")) e.r = "si";
    });
  }
  function deleteLog(id) {
    const x = diary.find(v => v.id === id);
    if (!x) return;
    if (x.type === "pasto") { unlogFoods(x.foods || [], x); S.set("foods", foods); }
    Object.keys(ms || {}).forEach(k => { if (ms[k] && ms[k].log === id) { ms[k] = null; S.set("ms", ms); } });
    Object.keys(teeth).forEach(k => { if (teeth[k] && teeth[k].log === id) { teeth[k] = null; S.set("teeth", teeth); } });
    (x.photos || []).forEach(dropPhoto);
    diary = diary.map(v => (v.id === id ? { id, del: true, date: x.date, type: x.type } : v));
    S.set("diary", diary);
  }
  function openPhoto(pid, eid) {
    const x = diary.find(v => v.id === eid);
    openSheet(`<div class="ph-big">${phImg(pid)}</div>
      ${x ? `<p><b>${esc(x.t || "")}</b></p><p class="small muted">${fmt(parseISO(x.date), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${x.time ? " · " + esc(x.time) : ""}${ageAt(x.date) ? " · " + nameMid() + " aveva " + ageText(ageAt(x.date)) : ""}</p>` : ""}
      <div class="btn-row"><button class="btn ghost" data-act="photo-save" data-id="${esc(pid)}">⬇️ Salva</button>
        ${x ? `<button class="btn ghost" data-act="log-edit" data-id="${esc(eid)}">✏️ Modifica</button>` : ""}
        <button class="btn ghost" data-act="close">Chiudi</button></div>`);
    hydrateDiaryPhotos(sheet);
  }

  /* Foto del diario: sul telefono in IndexedDB; con la condivisione attiva vengono cifrate e salvate sul servizio,
     così le vedono anche gli altri telefoni della famiglia */
  const phUrls = new Map(), phTried = new Map();
  async function photoUrl(pid) {
    if (phUrls.has(pid)) return phUrls.get(pid);
    let blob = await PhotoDB.get("d:" + pid).catch(() => null);
    if (!blob) blob = await fetchSharedPhoto(pid);
    if (!blob) return null;
    const u = URL.createObjectURL(blob); phUrls.set(pid, u); return u;
  }
  function hydrateDiaryPhotos(root) {
    (root || app).querySelectorAll("img[data-ph]").forEach(img => {
      photoUrl(img.dataset.ph).then(u => { if (u) img.src = u; else img.classList.add("missing"); }).catch(() => img.classList.add("missing"));
    });
  }
  var photoBusy = false;
  async function uploadPhotos() {
    const cfg = raw.get("sync", null), q = raw.get("photoQueue", []) || [];
    // servizio senza foto: si riprova ogni 6 ore (o subito con «Sincronizza ora»), magari nel frattempo è stato aggiornato
    if (!cfg || !q.length || photoBusy || Date.now() - (Number(raw.get("photoShare", 0)) || 0) < 6 * 3600e3) return;
    photoBusy = true;
    try {
      const codec = await getCodec(cfg);
      for (const pid of q) {
        const blob = await PhotoDB.get("d:" + pid).catch(() => null);
        if (blob) {
          const data = await codec.seal(new Uint8Array(await blob.arrayBuffer()));
          const res = await postSync(cfg.url, { action: "blob-put", key: codec.space, id: pid, data });
          // un servizio più vecchio risponde come a una sincronizzazione: le foto restano su questo telefono
          if (!res || !res.ok) { if (res && Array.isArray(res.rec)) { raw.set("photoShare", Date.now()); if (/diario/.test(location.hash) && sheet.hidden) render(true); } break; }
        }
        raw.set("photoQueue", (raw.get("photoQueue", []) || []).filter(v => v !== pid));
      }
    } catch (e) { /* si riprova alla prossima sincronizzazione */ } finally { photoBusy = false; }
  }
  async function fetchSharedPhoto(pid) {
    const cfg = raw.get("sync", null);
    if (!cfg || Date.now() - (phTried.get(pid) || 0) < 60000) return null;
    phTried.set(pid, Date.now());
    try {
      const codec = await getCodec(cfg), res = await postSync(cfg.url, { action: "blob-get", key: codec.space, id: pid });
      if (!res || !res.data) return null;
      const blob = new Blob([await codec.open(res.data)], { type: "image/jpeg" });
      await PhotoDB.set("d:" + pid, blob).catch(() => { /* spazio pieno */ });
      return blob;
    } catch (e) { return null; }
  }

  /* ---------------- Promemoria ---------------- */
  // Un'app web non può suonare a un orario preciso quando è chiusa: i promemoria si aggiungono al calendario del
  // telefono (che avvisa sempre), compaiono in «Oggi» e, con l'app aperta, arriva anche una notifica.
  const REM_PRESETS = [
    { t: "Vitamina D", e: "☀️", kind: "daily", time: "09:00", note: "Le gocce consigliate dal pediatra" },
    { t: "Farmaco", e: "💊", kind: "every", time: "08:00", every: 6, days: 3, note: "Dose indicata dal pediatra" },
    { t: "Lavaggi nasali", e: "💧", kind: "every", time: "08:00", every: 8, days: 5 },
    { t: "Prossimo allergene", e: "⚠️", kind: "once", time: "11:30" },
    { t: "Altro", e: "🔔", kind: "once", time: "10:00" }
  ];
  const remAll = () => (rem || []).filter(r => r && !r.del);
  const atTime = (d, t) => { const x = parseISO(d); x.setHours(0, toMin(t), 0, 0); return x; };
  const hm = dt => String(dt.getHours()).padStart(2, "0") + ":" + String(dt.getMinutes()).padStart(2, "0");
  // Momenti in cui suona un promemoria in un giorno
  function remTimes(r, d) {
    if (r.kind === "once") return r.start === d ? [r.time] : [];
    const end = r.days ? iso(addDays(parseISO(r.start), r.days - 1)) : null;
    if (d < r.start || (end && d > end)) return [];
    if (r.kind === "daily") return [r.time];
    const out = [], first = atTime(r.start, r.time), stop = atTime(end || d, "23:59"), day0 = parseISO(d), day1 = addDays(day0, 1);
    for (let x = new Date(first); x <= stop && out.length < 400; x = new Date(x.getTime() + r.every * 3600e3)) if (x >= day0 && x < day1) out.push(hm(x));
    return out;
  }
  // Scadenze automatiche: bilanci e vaccinazioni non ancora segnati, appuntamenti in agenda
  function dueDate(x, birth) {
    if (!x.season) return addMonths(birth, x.m);
    const oct = new Date(birth.getFullYear(), 9, 1);
    return birth.getMonth() < 3 || birth >= oct ? birth : oct;   // nato in inverno: subito; altrimenti dal 1° ottobre
  }
  // Fine dell'inverno in cui serve (31 marzo): poi, se non segnato, non si mostra più
  const seasonEnd = (x, birth) => { const d = dueDate(x, birth); return new Date(d.getFullYear() + (d.getMonth() >= 9 ? 1 : 0), 2, 31); };
  const vaccineList = a => VACCINES.filter(v => !v.season || !a || health["v:" + v.id] || today0() <= seasonEnd(v, a.birth));
  function autoReminders() {
    const a = age(), t = today0(), out = [];
    if (a) {
      CHECKUPS.forEach(c => { if (!health["c:" + c.id]) out.push({ id: "c:" + c.id, e: "📋", t: c.t, date: addMonths(a.birth, c.m), sub: c.d }); });
      vaccineList(a).forEach(v => { if (!health["v:" + v.id]) out.push({ id: "v:" + v.id, e: "💉", t: v.season ? v.t : "Vaccinazioni: " + v.items.join(", "), date: dueDate(v, a.birth), sub: v.season ? v.items[0] : v.t }); });
    }
    appts.forEach(ap => out.push({ id: "a:" + ap.id, e: "📅", t: ap.t || APPT_TYPES[ap.type], date: parseISO(ap.date), time: ap.time, sub: ap.place || "", appt: true }));
    return out.filter(x => daysBetween(t, x.date) >= (x.appt ? 0 : -7) && daysBetween(t, x.date) <= 75).sort((x, y) => x.date - y.date);
  }
  const escI = s => String(s || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
  const icsDT = dt => dt.getFullYear() + String(dt.getMonth() + 1).padStart(2, "0") + String(dt.getDate()).padStart(2, "0") + "T" + String(dt.getHours()).padStart(2, "0") + String(dt.getMinutes()).padStart(2, "0") + "00";
  // File .ics con avvisi: il calendario del telefono suona anche ad app chiusa
  function icsFile(events) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Piccoli Passi//IT", "CALSCALE:GREGORIAN"];
    events.forEach(ev => {
      lines.push("BEGIN:VEVENT", "UID:" + ev.uid + "@piccolipassi", "DTSTAMP:" + stamp);
      if (ev.allDay) lines.push("DTSTART;VALUE=DATE:" + iso(ev.start).replace(/-/g, ""), "DTEND;VALUE=DATE:" + iso(addDays(ev.start, 1)).replace(/-/g, ""));
      else lines.push("DTSTART:" + icsDT(ev.start), "DTEND:" + icsDT(new Date(ev.start.getTime() + (ev.min || 15) * 60000)));
      if (ev.rrule) lines.push("RRULE:" + ev.rrule);
      lines.push("SUMMARY:" + escI(ev.t), "DESCRIPTION:" + escI(ev.desc || "Da Piccoli Passi"));
      (ev.alarms || [0]).forEach(m => lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escI(ev.t), "TRIGGER:" + (m ? "-PT" + m + "M" : "PT0M"), "END:VALARM"));
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }
  function remIcs(r) {
    const who = settings.name ? " – " + settings.name : "";
    if (r.kind === "once") return icsFile([{ uid: r.id, start: atTime(r.start, r.time), t: r.t + who, desc: r.note, alarms: [0] }]);
    if (r.kind === "daily") {
      const until = r.days ? ";UNTIL=" + iso(addDays(parseISO(r.start), r.days - 1)).replace(/-/g, "") + "T235900" : "";
      return icsFile([{ uid: r.id, start: atTime(r.start, r.time), rrule: "FREQ=DAILY" + until, t: r.t + who, desc: r.note, alarms: [0] }]);
    }
    const evs = [], end = atTime(iso(addDays(parseISO(r.start), (r.days || 1) - 1)), "23:59"), first = atTime(r.start, r.time), H = 3600e3;
    // «ogni 6 ore»: un evento per ogni orario, ripetuto ogni giorno; gli intervalli irregolari diventano eventi singoli
    if (24 % r.every === 0) for (let k = 0; k < 24 / r.every; k++) {
      const st = new Date(first.getTime() + k * r.every * H);
      if (st <= end) evs.push({ uid: r.id + "-" + k, start: st, rrule: "FREQ=DAILY;COUNT=" + (daysBetween(parseISO(iso(st)), parseISO(iso(end))) + 1), t: r.t + who, desc: r.note, alarms: [0] });
    } else for (let x = first, i = 0; x <= end && i < 1000; x = new Date(x.getTime() + r.every * H), i++) evs.push({ uid: r.id + "-" + i, start: x, t: r.t + who, desc: r.note, alarms: [0] });
    return icsFile(evs);
  }
  function autoIcs(x) {
    const at = x.time ? atTime(iso(x.date), x.time) : null;
    return icsFile([at ? { uid: x.id.replace(/:/g, "-"), start: at, min: 30, t: x.t, desc: x.sub, alarms: [24 * 60, 60] }
      : x.appt ? { uid: x.id.replace(/:/g, "-"), start: x.date, allDay: true, t: x.t, desc: x.sub, alarms: [15 * 60] }
      : { uid: x.id.replace(/:/g, "-"), start: x.date, allDay: true, t: x.t + " (da prenotare)", desc: x.sub + "\nIndicativo: prenota con il pediatra o il centro vaccinale.", alarms: [7 * 24 * 60 - 9 * 60] }]);
  }
  const remKey = (r, d, t) => r.id + "|" + d + "|" + t;
  // Promemoria di oggi (per «Oggi» e per le notifiche)
  function todayRems() {
    const d = iso(today0());
    return remAll().flatMap(r => remTimes(r, d).map(t => ({ r, t, key: remKey(r, d, t), done: !!remDone[remKey(r, d, t)] }))).sort((a, b) => a.t.localeCompare(b.t));
  }
  function remTodayCard() {
    const xs = todayRems(), autos = autoReminders().filter(x => daysBetween(today0(), x.date) === 0 && x.appt);
    if (!xs.length && !autos.length) return "";
    return `<div class="card"><div class="section-title" style="margin:0 0 6px"><h2>🔔 Promemoria di oggi</h2><a href="#/salute" data-act="set" data-k="healthTab" data-v="promemoria">Tutti ›</a></div>
      ${autos.map(x => `<div class="food"><span class="st">${x.e}</span><span class="grow">${esc(x.t)}<br><span class="small muted">${esc(x.time || "")} ${esc(x.sub)}</span></span></div>`).join("")}
      ${xs.map(x => `<button class="food" data-act="rem-done" data-key="${esc(x.key)}"><span class="st">${x.done ? "✅" : "⏰"}</span><span class="grow"><span style="${x.done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(x.r.e || "🔔")} ${esc(x.r.t)}</span><br><span class="small muted">${x.t}${x.r.note ? " · " + esc(x.r.note) : ""}</span></span><span class="small muted">${x.done ? "fatto" : "segna"}</span></button>`).join("")}</div>`;
  }
  function viewReminders() {
    const auto = autoReminders(), mine = remAll();
    const kindTxt = r => (r.kind === "once" ? fmt(parseISO(r.start), { day: "numeric", month: "short" }) + " alle " + r.time
      : r.kind === "daily" ? "Ogni giorno alle " + r.time + (r.days ? " per " + plural(r.days, "giorno", "giorni") : "")
      : "Ogni " + (Number(r.every) === 1 ? "ora" : r.every + " ore") + " dalle " + r.time + " per " + plural(r.days || 1, "giorno", "giorni"));
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    return `
      <div class="card tint-blue small">🔔 <b>Come funzionano.</b> Tocca <b>📅 Aggiungi al calendario</b>: il calendario del telefono ti avvisa anche con l'app chiusa. I promemoria compaiono anche in «Oggi»${perm === "granted" ? " e, con l'app aperta, arriva una notifica" : ""}.
        ${perm === "default" ? `<div style="margin-top:8px"><button class="btn ghost small" data-act="notif-on">Attiva le notifiche (con l'app aperta)</button></div>` : ""}</div>
      <div class="section-title"><h2>I tuoi promemoria</h2></div>
      ${mine.length ? mine.map(r => `<div class="card list-card"><div class="big-emoji">${esc(r.e || "🔔")}</div><div class="grow"><h3>${esc(r.t)}</h3><div class="meta">${esc(kindTxt(r))}${r.note ? " · " + esc(r.note) : ""}</div>
        <div class="btn-row" style="margin-top:6px"><button class="btn ghost small" data-act="rem-ics" data-id="${esc(r.id)}">📅 Aggiungi al calendario</button><button class="btn ghost small" data-act="rem-edit" data-id="${esc(r.id)}">Modifica</button></div></div></div>`).join("")
        : `<p class="small muted">Per esempio le gocce di vitamina D ogni mattina o un farmaco ogni 6 ore.</p>`}
      <div class="chips">${REM_PRESETS.map((p, i) => `<button class="chip" data-act="rem-add" data-i="${i}">${p.e} ${p.t}</button>`).join("")}</div>
      <div class="section-title"><h2>Scadenze in arrivo</h2></div>
      ${auto.length ? auto.map(x => { const n = daysBetween(today0(), x.date); return `<div class="card list-card"><div class="big-emoji">${x.e}</div><div class="grow"><h3>${esc(x.t)}</h3>
        <div class="meta">${n === 0 ? "Oggi" : n === 1 ? "Domani" : n < 0 ? "Da " + plural(-n, "giorno", "giorni") : "Tra " + plural(n, "giorno", "giorni")} · ${fmt(x.date, { day: "numeric", month: "long" })}${x.time ? " alle " + esc(x.time) : x.appt ? "" : " (indicativo)"}</div>
        <div class="btn-row" style="margin-top:6px"><button class="btn ghost small" data-act="auto-ics" data-id="${esc(x.id)}">📅 Aggiungi al calendario</button></div></div></div>`; }).join("")
        : `<p class="small muted">Nessuna scadenza nei prossimi due mesi.</p>`}
      <p class="disclaimer">Le date di bilanci e vaccinazioni sono indicative: fa fede la chiamata del vostro centro vaccinale e del pediatra.</p>`;
  }
  function openRem(preset, id, ready0) {
    const r = id ? rem.find(x => x.id === id) : Object.assign({ start: iso(today0()) }, ready0 || REM_PRESETS[preset] || REM_PRESETS[4]);
    if (!id && r.kind === "every") r.time = nowHM(); // la prima dose: adesso
    if (!r) return;
    const k = r.kind;
    openSheet(`<h2>${esc(r.e || "🔔")} ${id ? "Modifica promemoria" : "Nuovo promemoria"}</h2>
      <form id="remForm" data-id="${esc(id || "")}" data-e="${esc(r.e || "🔔")}">
        <label class="field"><span>Che cosa</span><input type="text" name="t" required value="${esc(r.t)}"></label>
        <div class="field"><span>Quando</span></div>
        <div class="lg-pick" data-name="kind">${[["once", "Una volta"], ["daily", "Ogni giorno"], ["every", "Ogni tot ore"]].map(([v, l]) => `<button type="button" class="${k === v ? "on" : ""}" data-act="lg-pick" data-v="${v}">${l}</button>`).join("")}</div><input type="hidden" name="kind" value="${k}">
        <div class="cols"><label class="field"><span>Dal giorno</span><input type="date" name="start" value="${esc(r.start)}" required></label>
          <label class="field"><span>Alle</span><input type="time" name="time" value="${esc(r.time)}" required></label></div>
        <div class="cols"><label class="field"><span>Ogni quante ore (solo «ogni tot ore»)</span><input type="number" name="every" min="1" max="24" value="${esc(r.every || 6)}"></label>
          <label class="field"><span>Per quanti giorni (vuoto = sempre)</span><input type="number" name="days" min="1" max="365" value="${esc(r.days || "")}"></label></div>
        <label class="field"><span>Nota</span><input type="text" name="note" value="${esc(r.note || "")}" placeholder="Es. 2,5 ml"></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button>${id ? `<button class="btn danger" type="button" data-act="rem-del" data-id="${esc(id)}">Elimina</button>` : ""}<button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }
  function saveRem(f, fd) {
    const g = k => String(fd.get(k) || "").trim();
    const r = { id: f.dataset.id || "r" + Date.now().toString(36), e: f.dataset.e, t: g("t"), kind: g("kind") || "once", start: g("start"), time: g("time"), every: Number(g("every")) || 6, days: Number(g("days")) || null, note: g("note") };
    if (r.kind === "every" && !r.days) r.days = 3;
    rem = rem.filter(x => x.id !== r.id).concat(r); S.set("rem", rem);
    return r;
  }
  // Notifiche con l'app aperta (o appena tornati all'app): una sola volta per ogni promemoria
  function checkNotify() {
    if (!("Notification" in window) || Notification.permission !== "granted" || !settings) return;
    const now = hm(new Date()), sent = raw.get("notified", {}) || {}, d = iso(today0());
    // promemoria di tutti i figli, non solo di quello aperto ora
    kids.flatMap(k => {
      const mine = k.id === activeKid, rs = (mine ? rem : raw.get("k." + k.id + ".rem", [])) || [], dn = (mine ? remDone : raw.get("k." + k.id + ".remDone", {})) || {};
      return rs.filter(r => r && !r.del).flatMap(r => remTimes(r, d).map(t => ({ r, t, kid: k, key: remKey(r, d, t), done: !!dn[remKey(r, d, t)] })));
    }).filter(x => !x.done && x.t <= now && toMin(now) - toMin(x.t) < 60 && !sent[x.key]).forEach(x => {
      sent[x.key] = 1;
      const title = (x.r.e || "🔔") + " " + x.r.t + (kids.length > 1 && x.kid.name ? " · " + x.kid.name : "");
      const opts = { body: x.t + (x.r.note ? " · " + x.r.note : ""), icon: "icons/icon-192.png", tag: x.key };
      navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(reg => reg.showNotification(title, opts)).catch(() => { /* niente */ }) : new Notification(title, opts);
    });
    Object.keys(sent).forEach(k => { if (!k.includes("|" + d + "|")) delete sent[k]; });
    raw.set("notified", sent);
  }
  setInterval(checkNotify, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkNotify(); });

  /* ---------------- Settimana delle pappe e lista della spesa ---------------- */
  const MEALS = [["pranzo", "☀️ Pranzo"], ["merenda", "🍎 Merenda"], ["cena", "🌙 Cena"]];
  const MEAL_KEYS = MEALS.map(x => x[0]), mealOrd = m => MEAL_KEYS.indexOf(m), mealLabel = m => (MEALS.find(x => x[0] === m) || ["", ""])[1];
  const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
  // Nel fine settimana si pianifica la settimana che arriva
  const weekStart = () => (ui.wStart ? parseISO(ui.wStart) : addDays(mondayOf(today0()), [0, 6].includes(today0().getDay()) ? 7 : 0));
  const recipeById = id => RECIPES.find(r => r.id === id);
  const foodById = id => FOODS.find(f => f.id === id) || {};
  const NEW_EVERY = 3;   // un cibo nuovo ogni 3 giorni, mai a cena: se c'è una reazione si capisce da cosa
  const FIRST_FOODS = ["zucchina", "carota", "patata", "zucca", "finocchio", "riso", "mais", "tapioca"];   // dolci e digeribili: le prime da proporre

  // Ingredienti di una ricetta tradotti in cibi, una volta sola: per ogni riga le alternative («tacchino o pollo»)
  const PARSED = new WeakMap();
  function parsedIng(r) {
    let p = PARSED.get(r);
    if (!p) {
      const read = t => FOODS.filter(f => FOOD_KEYS[f.id] && FOOD_KEYS[f.id].test(t)).map(f => f.id), opt = i => /facoltativ/i.test(i);
      // le alternative senza cibi («zucca (delica o mantovana)», «acqua o brodo») non tolgono il cibo dalla riga
      p = { lines: r.ing.filter(i => !opt(i)).map(l => normTxt(l).replace(/\((o|oppure) /g, " o ").replace(/[()]/g, " ").split(/\s(?:o|oppure)\s/).map(read).filter(ids => ids.length)),
        opt: r.ing.filter(opt).flatMap(l => read(normTxt(l)).filter(id => foodById(id).al)) };
      PARSED.set(r, p);
    }
    return p;
  }
  // Cibi di una ricetta. Per ogni ingrediente (esclusi i facoltativi) si sceglie l'alternativa
  // («tacchino o pollo», «crema di riso o di pastina») con meno cibi ancora da provare.
  function recipeNeeds(r, known) {
    const use = new Set(), swap = new Set(), bad = id => !known.has(id) || (foods[id] && foods[id].r === "reaz"), parsed = parsedIng(r);
    parsed.lines.forEach(alts => {
      let best = null;
      alts.forEach(ids => {
        const miss = ids.filter(bad).length;
        if (!best || miss < best.miss || (miss === best.miss && ids.length < best.ids.length)) best = { ids, miss };
      });
      if (best) best.ids.forEach(id => use.add(id));
      // scelta un'alternativa perché l'altra non va ancora bene: si dice quale («con pollo»)
      if (best && alts.some(ids => ids !== best.ids && ids.some(bad))) best.ids.filter(id => !bad(id)).forEach(id => swap.add(id));
    });
    const ids = [...use], idAl = ids.map(id => foodById(id).al).filter(Boolean), optAl = new Set(), without = [];
    // un allergene che compare solo negli ingredienti facoltativi non blocca la ricetta: si prepara senza
    parsed.opt.forEach(id => {
      const al = foodById(id).al;
      optAl.add(al);
      if (!idAl.includes(al) && !alOk(al) && !without.includes(id)) without.push(id);
    });
    return { ids, without, swap: [...swap], fresh: ids.filter(id => !known.has(id)), al: [...new Set(r.al.filter(a => idAl.includes(a) || !optAl.has(a)).concat(idAl))] };
  }
  // Allergene introdotto e senza reazioni
  const alOk = a => allergenIntroduced(a) && !FOODS.some(f => f.al === a && foods[f.id] && foods[f.id].r === "reaz");
  // Si può proporre? «ok»: solo cibi già provati; «nuovo»: un solo cibo nuovo, non un allergene nuovo; «no»: con il motivo
  function recipeFit(r, known) {
    const n = recipeNeeds(r, known);
    const reac = n.ids.filter(id => foods[id] && foods[id].r === "reaz");
    if (reac.length) return Object.assign(n, { fit: "no", why: "ha avuto una reazione: " + reac.map(foodName).join(", ").toLowerCase() });
    const alNo = n.al.filter(a => !alOk(a));
    if (alNo.length) return Object.assign(n, { fit: "no", why: "allergene non ancora introdotto: " + alNo.map(a => (ALLERGENS[a] || { n: a }).n.toLowerCase()).join(", ") });
    if (!n.fresh.length) return Object.assign(n, { fit: "ok", why: "cibi già provati" });
    if (n.fresh.length === 1) return Object.assign(n, { fit: "nuovo", why: "cibo nuovo: " + foodName(n.fresh[0]).toLowerCase() });
    return Object.assign(n, { fit: "no", why: n.fresh.length + " cibi nuovi insieme: " + n.fresh.map(foodName).join(", ").toLowerCase() });
  }
  // Cibi che avrà già assaggiato il giorno d prima del pasto m: quelli del diario più quelli delle pappe in programma prima
  function knownBy(d, m) {
    const k = new Set(Object.keys(foods).filter(id => foods[id])), t = iso(today0());
    Object.keys(plan).filter(x => x >= t && x <= d).sort().forEach(x => MEAL_KEYS.forEach(mm => {
      if (x === d && mealOrd(mm) >= mealOrd(m)) return;
      const r = recipeById(slotOf(x, mm));
      if (r) recipeNeeds(r, k).ids.forEach(id => k.add(id));
    }));
    return k;
  }
  // Pappe al giorno: quelle scelte da voi, altrimenti solo il pranzo fino ai 7 mesi; la merenda se l'avete attivata
  const mealsOn = d => settings.meals || ((ageAt(d) || { m: 6 }).m >= 7 ? 2 : 1);
  // Quelli da preparare a casa: i pasti che fa al nido non contano
  const wantMeals = d => ["pranzo"].concat(settings.snack ? ["merenda"] : [], mealsOn(d) === 2 ? ["cena"] : []).filter(m => !nidoAt(d, m));
  // Primo giorno delle proposte: oggi, oppure i 6 mesi se non ha ancora assaggiato niente
  function planFrom() {
    const t = iso(today0());
    if (Object.keys(foods).some(id => foods[id]) || !settings.birth) return t;
    const six = iso(addMonths(parseISO(settings.birth), 6));
    return six > t ? six : t;
  }
  const hashNum = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

  /* --- Due dosi per volta: la seconda si mangia entro il giorno dopo ---
     plan[data] = { pranzo, merenda, cena: id ricetta, auto: { pasto: 1 }, skip: { pasto: 1 }, one: { pasto: 1 }, left: { pasto: "data|pasto" } }
     left dice da quale pasto arriva la seconda dose; vale solo se lì c'è ancora la stessa ricetta, cucinata lo stesso giorno o il giorno prima. */
  const DOSES = window.RECIPE_DOSES || {};
  const doseInfo = id => DOSES[id] || { dosi: 1, domani: true, nota: "" };
  const batch = () => (settings.batch === 1 ? 1 : 2);
  const canKeep = r => batch() === 2 && doseInfo(r.id).domani !== false;
  // Di quanto moltiplicare gli ingredienti: alcune ricette (polpette, muffin…) bastano già per più dosi
  const factorFor = (r, doses) => Math.max(1, Math.ceil(doses / Math.max(1, doseInfo(r.id).dosi || 1)));
  const slotOf = (d, m) => (plan[d] && plan[d][m] && !nidoAt(d, m) ? plan[d][m] : null);
  const flagOf = (d, m, k) => ((plan[d] || {})[k] || {})[m];
  const nextDay = d => iso(addDays(parseISO(d), 1));
  function leftSrc(d, m) {
    const ref = flagOf(d, m, "left"), id = slotOf(d, m);
    if (!ref || !id) return null;
    const [sd, sm] = String(ref).split("|");
    if (slotOf(sd, sm) !== id || flagOf(sd, sm, "left")) return null;
    return (sd === d && mealOrd(sm) < mealOrd(m)) || nextDay(sd) === d ? { d: sd, m: sm } : null;
  }
  // Dove si mangia la seconda dose di quello che si cucina nel pasto (d, m)
  function leftOf(d, m) {
    if (!slotOf(d, m)) return null;
    for (const dd of [d, nextDay(d)]) for (const mm of MEAL_KEYS) { const s = leftSrc(dd, mm); if (s && s.d === d && s.m === m) return { d: dd, m: mm }; }
    return null;
  }
  // Dosi che si cucinano in quel pasto (0 = seconda dose già pronta)
  function dosesAt(d, m) {
    const r = recipeById(slotOf(d, m));
    return !r || leftSrc(d, m) ? 0 : canKeep(r) && !flagOf(d, m, "one") ? 2 : 1;
  }
  function putSlot(d, m, id, o) {
    o = o || {};
    const p = Object.assign({ pranzo: null, cena: null }, plan[d] || {}, { [m]: id || null });
    const flag = (k, v) => { const x = Object.assign({}, p[k] || {}); if (v) x[m] = v; else delete x[m]; if (Object.keys(x).length) p[k] = x; else delete p[k]; };
    flag("auto", id && o.auto ? 1 : 0); flag("left", id && o.left); flag("one", id && o.one ? 1 : 0); flag("skip", !id && o.skip ? 1 : 0);
    plan[d] = p;
  }
  function clearSlot(d, m, o) {
    const l = leftOf(d, m);
    if (l) putSlot(l.d, l.m, null);
    putSlot(d, m, null, o);
  }
  // Posto per la seconda dose: domani allo stesso pasto, domani all'altro pasto, oppure oggi a cena. Le pappe scelte a mano
  // non si toccano; una proposta automatica cede il posto a una scelta fatta a mano (byHand).
  function placeSecond(d, m, byHand) {
    const id = slotOf(d, m), nx = nextDay(d);
    const spots = m === "merenda" ? [[nx, m]] : [[nx, m], [nx, m === "pranzo" ? "cena" : "pranzo"]].concat(m === "pranzo" ? [[d, "cena"]] : []);
    const free = ([dd, mm]) => wantMeals(dd).includes(mm) && !flagOf(dd, mm, "skip") && !slotOf(dd, mm);
    const spot = spots.find(free) || (byHand ? spots.find(([dd, mm]) => wantMeals(dd).includes(mm) && flagOf(dd, mm, "auto") && !leftSrc(dd, mm)) : null);
    if (!spot) return null;
    if (slotOf(spot[0], spot[1])) clearSlot(spot[0], spot[1]);
    putSlot(spot[0], spot[1], id, { auto: !byHand || flagOf(d, m, "auto"), left: d + "|" + m });
    return { d: spot[0], m: spot[1] };
  }
  const whenTxt = (d, m) => { const n = daysBetween(today0(), parseISO(d)); return (n === 0 ? "oggi" : n === 1 ? "domani" : n === -1 ? "ieri" : fmt(parseISO(d), { weekday: "long" })) + " a " + m; };

  // Carne, pesce, legumi, uovo, formaggi: gruppi e frequenze stanno in js/nutrizione.js
  const GROUPS = Nutri.GROUPS, groupOf = Nutri.groupOf, fam = Nutri.fam;
  // Gruppi presenti nei pasti principali di un giorno, nido compreso
  const dayGroups = (d, but) => ["pranzo", "cena"].filter(m => m !== but).flatMap(m => { const b = mealBase(d, m), g = b && !b.unknown && (b.groups || [(groupOf(b.ids) || {}).k]); return g || []; }).filter(Boolean);
  const weekDays = start => Array.from({ length: 7 }, (_, i) => iso(addDays(start, i)));
  // Quello che si cucina in quei giorni: ricetta, dosi, moltiplicatore degli ingredienti, dove va la seconda dose
  function cookList(days) {
    return days.flatMap(d => MEAL_KEYS.filter(m => dosesAt(d, m)).map(m => { const r = recipeById(slotOf(d, m)), doses = dosesAt(d, m); return { d, m, r, doses, f: factorFor(r, doses), second: leftOf(d, m) }; }));
  }

  /* ---------------- Nido: la mensa della settimana ----------------
     nido = { cfg: { on, days: [1…5], meals: ["pranzo", "merenda"], from: primo giorno, anchor: un lunedì, first: quale settimana del menu è quella },
       w1…w8: { days: [{ p: [piatti], m: [merenda], x: 1 se chiuso } × 5], mon: lunedì (solo nei calendari con le date) },
       "off-AAAA-MM-GG": ultimo giorno a casa (chiusure, malattia) }
     Ogni modifica crea un oggetto nuovo (saveNido): così la memoria dei pasti già calcolati si azzera da sola. */
  const NIDO_D = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"];
  const FESTE = { "01-01": "Capodanno", "01-06": "Epifania", "04-25": "Liberazione", "05-01": "Festa del lavoro", "06-02": "Festa della Repubblica", "08-15": "Ferragosto", "10-04": "San Francesco", "11-01": "Ognissanti", "12-08": "Immacolata", "12-25": "Natale", "12-26": "Santo Stefano" };
  function easterMonday(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return iso(new Date(y, Math.floor(n / 31) - 1, (n % 31) + 2));
  }
  const festa = d => FESTE[d.slice(5)] || (d === easterMonday(Number(d.slice(0, 4))) ? "Pasquetta" : null);
  const nidoKeys = () => Object.keys(nido || {}).filter(k => /^w\d+$/.test(k) && nido[k]).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const nidoWeeks = () => nidoKeys().map(k => nido[k]);
  const nidoOn = () => !!(nido && nido.cfg && nido.cfg.on);
  const nidoOffs = () => Object.keys(nido || {}).filter(k => k.startsWith("off-") && nido[k]).map(k => [k.slice(4), nido[k]]).sort();
  const nidoOff = d => nidoOffs().find(([a, b]) => d >= a && d <= b) || null;
  // Quale settimana del menu vale in quella che comincia lunedì mon (-1 = il menu non c'è)
  function nidoIndex(mon) {
    const ws = nidoWeeks(), k = ws.findIndex(w => w.mon === mon), loop = ws.map((w, i) => (w.mon ? -1 : i)).filter(i => i >= 0), c = nido.cfg;
    if (k >= 0 || !loop.length) return k;
    // con «ogni mese dalla prima» conta il numero del lunedì nel mese; una scelta fatta a mano vale fino a fine mese
    const n = c.month && !(c.pin && c.anchor.slice(0, 7) === mon.slice(0, 7)) ? Math.floor((Number(mon.slice(8)) - 1) / 7) : Math.round(daysBetween(parseISO(c.anchor), parseISO(mon)) / 7) + (c.first || 0);
    return loop[((n % loop.length) + loop.length) % loop.length];
  }
  let nidoMemo = new Map(), nidoRef = null;
  function nidoDay(d) {
    if (!nidoOn() || d < nido.cfg.from) return null;
    if (nidoRef !== nido) { nidoMemo = new Map(); nidoRef = nido; }
    if (nidoMemo.has(d)) return nidoMemo.get(d);
    const wd = (parseISO(d).getDay() + 6) % 7, c = nido.cfg;
    let r = null;
    if (wd < 5 && c.days.includes(wd + 1) && !festa(d) && !nidoOff(d)) {
      const i = nidoIndex(iso(mondayOf(parseISO(d)))), day = i >= 0 ? nidoWeeks()[i].days[wd] : null;
      if (!(day && day.x)) r = { i, wd, day: day || {}, at: {} };
    }
    nidoMemo.set(d, r);
    return r;
  }
  // Il pasto che mangia al nido quel giorno, con i cibi riconosciuti; null se mangia a casa
  function nidoAt(d, m) {
    const x = nidoDay(d);
    if (!x || !nido.cfg.meals.includes(m)) return null;
    return x.at[m] || (x.at[m] = nidoMeal((m === "pranzo" ? x.day.p : x.day.m) || [], m));
  }
  function nidoMeal(list, m) {
    const dishes = list.map(t => Object.assign({ t }, Nido.dish(t))), ids = [...new Set(dishes.flatMap(x => x.ids))], gen = {};
    dishes.forEach(x => x.ids.forEach(id => { if (!x.gen[id]) gen[id] = null; else if (gen[id] === undefined) gen[id] = x.gen[id]; }));
    const gs = [...new Set(dishes.map(x => Nutri.groupOf(x.ids.filter(id => id !== "piselli"))).filter(Boolean).map(g => g.k))];
    if (!gs.length && ids.includes("piselli")) gs.push("legumi");
    return { m, nido: true, dishes, t: list.join(", "), ids, gen, groups: gs, tags: [...new Set(dishes.flatMap(x => x.tags))], oil: true, snack: m === "merenda", unknown: !list.length };
  }
  // Cibi del nido da controllare: reazioni già avute e cibi mai assaggiati a casa. Di «pesce» o «verdura» senza altro si guarda solo l'allergene.
  function nidoAlerts(n) {
    const reac = [], news = [];
    n.ids.forEach(id => {
      const f = foodById(id), g = n.gen[id], bad = f.al && FOODS.some(x => x.al === f.al && foods[x.id] && foods[x.id].r === "reaz");
      if (g ? bad : foods[id] && foods[id].r === "reaz") { reac.push(g || foodName(id).toLowerCase()); return; }
      if (f.al ? !allergenIntroduced(f.al) || (!g && !foods[id] && !FOODS.some(x => x.al === f.al && foods[x.id])) : !g && !foods[id]) news.push({ id, n: g && f.al ? (ALLERGENS[f.al] || {}).n || g : foodName(id), al: f.al });
    });
    return { reac, news };
  }
  // Verdure e frutta dell'elenco del nido mai assaggiate: possono capitare in qualsiasi giorno
  const nidoMaybe = () => (nidoOn() && nido.cfg.list ? nido.cfg.list : []).filter(id => !foods[id] && foodById(id));
  function saveNido(patch) {
    nido = Object.assign({}, nido, patch); S.set("nido", nido);
    // i pasti che ora mangia al nido escono dal menu di casa
    const t = iso(today0()); let n = 0;
    Object.keys(plan).filter(d => d >= t).forEach(d => MEAL_KEYS.forEach(m => { if (plan[d] && plan[d][m] && nidoAt(d, m)) { putSlot(d, m, null); n++; } }));
    if (n) S.set("plan", plan);
    return n;
  }

  /* ---------------- Valutazione di pasto, giornata e settimana (js/nutrizione.js) ---------------- */
  const triedSet = () => new Set(Object.keys(foods).filter(id => foods[id]));
  // Cibi che si possono aggiungere a un pasto: già assaggiati, senza reazioni
  const safeFoods = () => new Set(FOODS.filter(f => foods[f.id] && foods[f.id].r !== "reaz" && (!f.al || alOk(f.al))).map(f => f.id));
  const hasOil = r => r.ing.some(i => /\bolio\b/i.test(i));
  const slotOfTime = t => { const n = toMin(t || "12:30"); return n >= 660 && n < 900 ? "pranzo" : n >= 1080 ? "cena" : "merenda"; };
  // Quello che ha mangiato (dal diario), che mangia al nido o che è in programma a casa in quel pasto
  function mealBase(d, m) {
    const logs = d > iso(today0()) ? [] : diaryAll().filter(x => x.type === "pasto" && x.date === d && (x.foods || []).length && (x.slot || slotOfTime(x.time)) === m);
    if (logs.length) return { m, logged: true, r: recipeById(logs[0].rec), nido: logs.some(x => x.rec === "nido"), ids: [...new Set(logs.flatMap(x => x.foods))], oil: true, snack: m === "merenda", tags: [] };
    const n = nidoAt(d, m), r = n ? null : recipeById(slotOf(d, m));
    return n || (r ? { m, r, ids: recipeNeeds(r, triedSet()).ids, oil: hasOil(r), snack: m === "merenda", tags: [] } : null);
  }
  /* Che cosa aggiungere a una pappa di casa perché il pasto sia completo: cereali, una fonte di proteine e ferro, verdura, olio, frutta.
     Solo cibi già provati e di stagione, diversi da quelli del resto della giornata, a rotazione. */
  // Proteine da aggiungere alle pappe di sole verdure: il gruppo che in quella settimana manca di più e che non c'è già in giornata
  const EASY_PROT = { legumi: ["lenticchie", "ceci", "piselli", "fagioli"], formaggio: ["ricotta", "mozzarella"], uovo: ["uovo"], bianca: ["tacchino", "pollo", "coniglio"], rossa: ["manzo", "agnello", "maiale"], pesce: ["salmone", "merluzzo", "platessa", "orata", "trota"] };
  function weekProtein(d, m, ok) {
    const keys = weekDays(mondayOf(parseISO(d))), n = {}, gaps = [];
    keys.forEach(k => ["pranzo", "cena"].forEach(x => { const b = mealBase(k, x); if (!b || b.unknown) return; const g = b.groups || [(groupOf(b.ids) || {}).k].filter(Boolean); g.forEach(y => { n[y] = (n[y] || 0) + 1; }); if (!g.length && b.r && !b.logged) gaps.push([k, x]); }));
    let id = null;
    for (const [k, x] of gaps) {
      const day = dayGroups(k), best = GROUPS.filter(g => EASY_PROT[g.k].some(y => ok.has(y)) && !day.some(y => fam(y) === fam(g.k)) && (fam(g.k) !== "carne" || (n.bianca || 0) + (n.rossa || 0) < Nutri.MEAT.max)).sort((a, b) => (n[a.k] || 0) / a.max - (n[b.k] || 0) / b.max)[0];
      const list = best ? EASY_PROT[best.k].filter(y => ok.has(y)) : [];
      if (best) n[best.k] = (n[best.k] || 0) + 1;
      if (k === d && x === m) { id = list[Math.round(parseISO(d) / DAY) % (list.length || 1)] || null; break; }
    }
    return id;
  }
  const ALL_YEAR = ["carota", "mela", "pera", "banana", "piselli", "fagiolini", "zucchina"];
  function extrasOf(d, m, b) {
    b = b || mealBase(d, m);
    const a = (ageAt(d) || { m: 6 }).m;
    if (!b || !b.r || b.logged || b.nido || b.snack || a < 6) return [];
    const p = Nutri.parts(b), ok = safeFoods(), out = [], turn = Math.round(parseISO(d) / DAY) * 2 + mealOrd(m), near = Nutri.SEASON[season(parseISO(d))];
    const rest = MEAL_KEYS.filter(x => x !== m).map(x => mealBase(d, x)).filter(x => x && !x.unknown), seen = new Set(rest.flatMap(x => x.ids).concat(b.ids));
    const pick = (k, list) => {
      const l = list.filter(id => ok.has(id)), s = l.filter(id => !seen.has(id)), id = (s.length ? s : l)[turn % ((s.length ? s : l).length || 1)];
      if (id) { out.push({ k, id, how: Nutri.serve(k, id) }); seen.add(id); }
      return id;
    };
    const fresh = f => { const l = FOODS.map(x => x.id).filter(f), s = l.filter(id => near.includes(id)); return s.some(id => ok.has(id)) ? s : l.filter(id => ALL_YEAR.includes(id)); };
    if (a >= 7) {
      if (!p.cereali) pick("cereali", ["riso", "mais", "grano", "patata", "avena", "pane"]);
      if (!p.group) pick("proteine", [weekProtein(d, m, ok)].filter(Boolean)) || p.proteine || pick("proteine", ["parmigiano"]);
      if (!p.verdura) pick("verdura", fresh(id => Nutri.isVeg(id) && id !== "piselli" && id !== "sedano" && (rest.some(x => x.ids.some(y => Nutri.VITA.includes(y))) || Nutri.VITA.includes(id) || !["carota", "zucca"].some(y => ok.has(y)))));
    }
    if (!p.grassi) out.push({ k: "grassi", id: "olio", how: Nutri.serve("grassi") });
    // frutta: due volte al giorno in tutto, contando merenda e nido; sempre se il pasto non ha vitamina C e ha ferro da assorbire
    const fr = rest.filter(x => x.ids.some(Nutri.isFruit)).length + (m === "cena" && rest.some(x => x.m === "pranzo" && x.r && !x.ids.some(Nutri.isFruit)) ? 1 : 0);
    if (!p.frutta && (fr < 2 || (fr < 3 && p.ferro && !p.vitC))) pick("frutta", fresh(Nutri.isFruit));
    return out;
  }
  function mealFull(d, m) {
    const b = mealBase(d, m);
    if (!b || b.unknown) return null;
    const extra = extrasOf(d, m, b);
    return extra.length ? Object.assign({}, b, { extra, ids: b.ids.concat(extra.map(x => x.id).filter(id => id !== "olio")), oil: b.oil || extra.some(x => x.id === "olio") }) : b;
  }
  const dayMeals = d => MEAL_KEYS.map(m => mealFull(d, m)).filter(Boolean);
  const dayOpts = d => ({ age: (ageAt(d) || { m: 6 }).m, feed: settings.feed || "seno", want: MEAL_KEYS.filter(m => nidoAt(d, m) || wantMeals(d).includes(m)) });
  const evalDay = d => Nutri.day(dayMeals(d), dayOpts(d));
  function evalWeek(keys) {
    const days = keys.map(d => ({ d, meals: dayMeals(d) })).filter(x => x.meals.length);
    return days.length ? Nutri.week(days, { age: dayOpts(keys[3]).age, of: dayOpts }) : null;
  }
  const canEval = d => { const a = (ageAt(d) || { m: 0 }).m; return a >= 6 && a < 36 && planFrom() <= (d > iso(today0()) ? d : iso(today0())); };
  const DAY_LV = { completa: ["✅", "Giornata completa", "ok"], quasi: ["👍", "Quasi completa", "mid"], manca: ["⚠️", "Da completare", "low"], parziale: ["⏳", "Manca qualcosa", "part"] };
  // All'inizio (prima dei 7 mesi) è normale che manchi qualcosa: conta il latte, i cibi si aggiungono uno alla volta
  const START_LV = ["🌱", "Si comincia, un cibo alla volta", "mid"], starting = d => (ageAt(d) || { m: 9 }).m < 7;
  const dayLv = (d, e) => (e.level === "manca" && starting(d) ? START_LV : DAY_LV[e.level]);
  const missTxt = (d, e) => (e.miss.some(m => nidoAt(d, m)) ? "manca il menu del nido" : (e.miss.length > 1 ? "mancano " : "manca ") + e.miss.map(m => ({ pranzo: "il pranzo", merenda: "la merenda", cena: "la cena" }[m])).join(" e "));
  function dayChip(d) {
    if (!canEval(d)) return "";
    const e = evalDay(d);
    if (e.empty) return "";
    const lv = dayLv(d, e), c = lv !== START_LV && e.checks.filter(x => x.ok < 2).sort((a, b) => a.ok - b.ok)[0];
    return `<button class="wk-eval ${lv[2]}" data-act="day-eval" data-d="${d}"><span aria-hidden="true">${lv[0]}</span><span class="grow">${e.level === "parziale" ? cap(missTxt(d, e)) : lv[1] + (c && e.level !== "completa" ? ": " + c.n.toLowerCase() : "")}</span><span aria-hidden="true">›</span></button>`;
  }
  const PARTS = [["cereali", "🌾", "Cereali"], ["proteine", "🍗", "Proteine e ferro"], ["verdura", "🥦", "Verdura"], ["grassi", "🫒", "Olio"], ["frutta", "🍎", "Frutta"]];
  // Le cinque parti di un pasto: presenti ✓, da aggiungere ＋, assenti –
  function partChips(b, extra) {
    const p = Nutri.parts(b), add = k => (extra || []).find(x => x.k === k);
    return PARTS.map(([k, e, n]) => { const x = add(k); return x ? `<span class="tag yellow">＋ ${x.id === "olio" ? "olio" : esc(foodName(x.id).toLowerCase())}</span>` : p[k] ? `<span class="tag green">✓ ${n}</span>` : k === "frutta" ? "" : `<span class="tag">– ${n}</span>`; }).join("");
  }
  const extraHow = x => `<li><b>${x.id === "olio" ? "Olio extravergine" : esc(foodName(x.id).replace(/\s*\(.*\)/, ""))}</b>: ${x.how}</li>`;
  const LV_TXT = ["da rinforzare", "quasi", "bene"], qn = v => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("it-IT");
  const nutRows = nuts => nuts.map(x => `<div class="nu-row l${x.lv}"><span class="nu-n">${x.e} ${x.n}</span><span class="nu-bar" role="img" aria-label="${Math.round(x.r * 100)}% del riferimento"><i style="width:${Math.min(100, Math.round(x.r * 100))}%"></i></span><span class="nu-l">${LV_TXT[x.lv]}</span>
    ${x.lv < 2 ? `<small>Circa ${qn(x.v)} su ${qn(x.need)} ${["ferro", "zinco", "calcio", "vitC"].includes(x.k) ? "mg" : x.k === "prot" ? "g" : "µg"}. ${x.tip} Si trova in ${x.from}.</small>` : ""}</div>`).join("");
  const IRON_NOTE = "Il ferro è il più difficile per tutti: dopo i 6 mesi il fabbisogno è alto e quasi nessuno lo copre solo con le pappe. Per questo a ogni pasto c'è una fonte di ferro. Se avete dubbi parlatene con il pediatra: gli integratori li decide lui.";
  const VITD_NOTE = "La vitamina D non si copre con il cibo: per questo il pediatra prescrive le gocce, di solito per tutto il primo anno.";
  const EVAL_SRC = `<details class="group"><summary>📚 Come facciamo i conti</summary><div class="prose" style="padding:0 16px 14px">
    <p>L'<b>OMS</b> chiede una dieta varia: carne, pesce o uova <b>ogni giorno</b>, frutta e verdura <b>ogni giorno</b>, legumi spesso, e almeno <b>5 gruppi di alimenti su 8</b> nella giornata, latte compreso. Non dà però un numero di volte a settimana per ogni cibo: le frequenze (carne 3-4, pesce 2-3, legumi 3-4, uovo 1-2, formaggi 1-2 su 14 pasti) vengono dalle <b>indicazioni italiane</b> per nidi e mense.</p>
    <p><b>Carne bianca</b>: pollo, tacchino, coniglio, <b>2-3 volte</b>. <b>Carne rossa</b>: manzo, vitello, maiale, agnello (così la definisce l'OMS), <b>1-2 volte</b>. Sono i numeri delle tabelle regionali per la settimana intera (Piemonte e Veneto): valgono in generale, non solo per il primo anno. Nelle mense scolastiche venete la rossa c'è al massimo 2-3 volte al mese: per questo di solito tocca alle pappe di casa. Non va tolta: a quest'età il suo ferro è prezioso. I salumi sono carni lavorate e restano fuori.</p>
    <p>I nutrienti sono una <b>stima</b>: porzioni consigliate per l'età, tabelle di composizione USDA, latte secondo l'età e il tipo di allattamento che avete scelto, confrontati con i valori europei EFSA. Se mangia meno, va bene lo stesso: conta la varietà nella settimana, e la crescita la segue il pediatra.</p>
    <p><a href="https://www.who.int/publications/i/item/9789240081864" target="_blank" rel="noopener">OMS, alimentazione complementare (2023)</a><br><a href="https://www.who.int/publications/i/item/9789240018389" target="_blank" rel="noopener">OMS/UNICEF, indicatori 0-23 mesi</a><br><a href="https://www.iarc.who.int/wp-content/uploads/2018/11/Monographs-QA_Vol114.pdf" target="_blank" rel="noopener">OMS/IARC, che cos'è la carne rossa</a><br><a href="https://sian.aulss9.veneto.it/Schema-di-menu-e-ricettario-per-la-ristorazione-scolastica" target="_blank" rel="noopener">AULSS 9 Veneto, frequenze per le mense scolastiche</a><br><a href="https://sian.aulss9.veneto.it/index.cfm?iddoc=3139&method=mys.apridoc" target="_blank" rel="noopener">AULSS 9 Veneto, frequenze su tutta la settimana</a><br><a href="https://www.regione.piemonte.it/web/sites/default/files/media/documenti/2024-07/proposte_operative_per_la_ristorazione_scolastica_in_piemonte_-_marzo_2024_2.pdf" target="_blank" rel="noopener">Regione Piemonte, ristorazione scolastica (2024)</a><br><a href="https://municipium-images-production-autopilot.s3.eu-south-1.amazonaws.com/s3/4470/allegati/servizi/educazione-e-formazione/alim-asilonidolattanti-6-12-mesi-2023-def.pdf" target="_blank" rel="noopener">Comune di Monza, menu nido 6-12 mesi</a><br><a href="https://www.ats-bg.it/system/files/pagina_standard/files/3051/13826/ATSBG-Consigli%20alimentari%20per%20il%20pasto%20a%20casa.pdf" target="_blank" rel="noopener">ATS Bergamo, il pasto a casa quando mangia al nido</a><br><a href="https://www.efsa.europa.eu/en/topics/topic/dietary-reference-values" target="_blank" rel="noopener">EFSA, valori di riferimento</a></p></div></details>`;

  function openDayEval(d) {
    const e = evalDay(d), meals = dayMeals(d), lv = dayLv(d, e) || ["", "Niente in programma", ""], nuts = Nutri.levels(e.nut, Nutri.need(dayOpts(d).age)), st = ["⚠️", "🟡", "✅"];
    openSheet(`<h2>⚖️ ${cap(fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" }))}</h2>
      <p class="ev-head ${lv[2]}">${lv[0]} <b>${lv[1]}</b>${e.level === "parziale" ? ": " + missTxt(d, e) + ". I conti qui sotto valgono per i pasti già scelti." : ""}</p>
      ${meals.map(x => `<div class="ev-meal"><b>${mealLabel(x.m)}${x.nido ? " · 🏫 al nido" : ""}${x.logged ? " · ✅ dal diario" : ""}</b><span>${esc(x.logged ? x.ids.map(foodName).join(", ") : x.nido ? x.t : x.r.t)}</span>${x.snack ? "" : `<div>${partChips(x.extra ? mealBase(d, x.m) : x, x.extra)}</div>`}</div>`).join("")}
      <div class="card ev-list">${e.checks.map(c => `<div class="ev-row"><span aria-label="${["da sistemare", "quasi", "bene"][c.ok]}">${st[c.ok]}</span><span class="grow"><b>${c.e} ${c.n}</b><small>${esc(c.t)}</small></span></div>`).join("")}</div>
      ${e.level === "parziale" ? "" : `<div class="wk-sep">Nutrienti della giornata, latte compreso</div><div class="card nu">${nutRows(nuts)}</div>`}
      <p class="small muted">${VITD_NOTE} Una giornata meno varia non è un problema: guarda soprattutto la settimana.</p>
      <button class="btn ghost block" data-act="close">Chiudi</button>`);
  }
  const weekLv = w => (w.level === "migliorare" && w.evals.length && starting(w.evals[0].d) ? START_LV : WEEK_LV[w.level]);
  const WEEK_LV = { ottima: ["🌟", "Settimana ben equilibrata", "ok"], buona: ["👍", "Buona, con qualche ritocco", "mid"], migliorare: ["🛠️", "Si può migliorare", "low"], poca: ["⏳", "Ancora pochi pasti per valutarla", "part"] };
  const freqRow = g => `<div class="fq-row${g.ok ? " off" : ""}"><span class="grow">${g.e} ${cap(g.n)}</span><span class="fq-dots" aria-hidden="true">${Array.from({ length: Math.max(g.max, g.v) }, (_, i) => `<i class="${i < g.v ? (i >= g.max ? "over" : "on") : i < g.min ? "want" : ""}"></i>`).join("")}</span><b>${g.v}</b><small>${g.min === g.max ? g.min : g.min + "-" + g.max}</small></div>`;
  function weekCard(w, cooks, planned) {
    const lv = weekLv(w);
    return `<div class="card wk-info"><div class="card-kicker">⚖️ Valutazione della settimana</div>
      <p class="ev-head ${lv[2]}">${lv[0]} <b>${lv[1]}</b></p>
      <div class="fq"><div class="fq-row head"><span class="grow">Volte su ${plural(w.mains, "pasto", "pasti")}${nidoOn() ? ", nido compreso" : ""}</span><b>ora</b><small>ideale</small></div>${w.groups.map(freqRow).join("")}</div>
      ${w.tips.length ? `<ul class="ev-tips">${w.tips.slice(0, 3).map(t => `<li><span aria-hidden="true">${t.e}</span> ${esc(t.t)}</li>`).join("")}</ul>` : ""}
      <button class="btn ghost small" data-act="week-eval">Nutrienti e consigli ›</button>
      ${cooks.length ? `<p class="small muted" style="margin:10px 0 0">A casa cucini <b>${plural(cooks.length, "volta", "volte")}</b> per <b>${plural(planned, "pasto", "pasti")}</b>.${batch() === 2 ? " La seconda dose va in frigo e si mangia entro il giorno dopo." : ""}</p>` : ""}</div>`;
  }
  function openWeekEval() {
    const start = weekStart(), keys = weekDays(start), w = evalWeek(keys);
    if (!w) { toast("Questa settimana non c'è ancora niente in programma"); return; }
    const lv = weekLv(w), dn = d => cap(fmt(parseISO(d), { weekday: "short" }));
    openSheet(`<h2>⚖️ Settimana ${fmt(start, { day: "numeric", month: "short" })} – ${fmt(addDays(start, 6), { day: "numeric", month: "short" })}</h2>
      <p class="ev-head ${lv[2]}">${lv[0]} <b>${lv[1]}</b></p>
      <div class="ev-days">${keys.map(d => { const e = w.evals.find(x => x.d === d), l = e && dayLv(d, e); return `<button ${l ? `class="${l[2]}" data-act="day-eval" data-d="${d}"` : "disabled"}><b>${dn(d)}</b><span>${l ? l[0] : "–"}</span></button>`; }).join("")}</div>
      <div class="card nu"><div class="fq"><div class="fq-row head"><span class="grow">Volte a settimana</span><b>ora</b><small>ideale</small></div>${w.groups.map(freqRow).join("")}</div></div>
      ${w.tips.length ? `<div class="wk-sep">Che cosa ritoccare</div><div class="card ev-list">${w.tips.map(t => `<div class="ev-row"><span aria-hidden="true">${t.e}</span><span class="grow">${esc(t.t)}</span></div>`).join("")}</div>` : `<div class="note small">Frequenze, varietà e gruppi di alimenti sono a posto: non c'è niente da cambiare.</div>`}
      <div class="wk-sep">Nutrienti, media al giorno (latte compreso)</div>
      <div class="card nu">${nutRows(w.nuts)}</div>
      <p class="small muted">${IRON_NOTE}</p><p class="small muted">${VITD_NOTE} Iodio e omega 3 arrivano soprattutto dal latte e dal pesce.</p>
      ${EVAL_SRC}<button class="btn ghost block" data-act="close">Chiudi</button>`);
  }

  const MEALS_TXT = { 0: "secondo l'età", 1: "solo pranzo", 2: "pranzo e cena" };
  function viewWeek() {
    const start = weekStart(), days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), keys = days.map(iso);
    const t = iso(today0()), end = addDays(start, 6);
    const planned = keys.reduce((n, k) => n + MEAL_KEYS.filter(m => slotOf(k, m)).length, 0);
    const auto = keys.some(k => (plan[k] || {}).auto);
    const tried = Object.keys(foods).filter(id => foods[id]).length, alIn = KEY_ALLERGENS.filter(alOk).length;
    const from = planFrom(), cooks = cookList(keys), week = keys[6] >= from || keys[6] < t ? evalWeek(keys) : null, school = nidoOn() && keys.map(k => nidoDay(k)).find(Boolean);
    const slot = (k, m, l) => {
      const nd = nidoAt(k, m);
      if (nd) {
        const al = nidoAlerts(nd), done = eatenLog(k, m);
        return `<button class="wk-slot full nido${m === "merenda" ? " snack" : ""}" data-act="nido-slot" data-d="${k}" data-m="${m}"><span class="wk-e">🏫</span><span class="grow"><small>${cap(m)} al nido${done ? " ✅" : ""}</small><b>${nd.unknown ? "Menu non inserito" : esc(nd.dishes.map(x => x.t).filter((x, i, a2) => a2.length < 3 || !/^pane( |$)/i.test(x)).join(", "))}</b>${al.reac.length ? `<em class="wk-warn">⛔ ${esc(al.reac.join(", "))}: ha avuto una reazione</em>` : al.news.some(x => x.al) ? `<em class="wk-warn">⚠️ mai provato: ${esc(al.news.filter(x => x.al).map(x => x.n).join(", ").toLowerCase())}</em>` : ""}</span></button>`;
      }
      const r = recipeById(slotOf(k, m)), src = r && leftSrc(k, m), eaten = r && eatenLog(k, m);
      if (!r) {
        const milk = (k >= t && k < from) || !wantMeals(k).includes(m);
        return `<button class="wk-slot${milk ? " milk" : ""}${m === "merenda" ? " snack" : ""}" data-act="plan-slot" data-d="${k}" data-m="${m}"><span class="grow"><small>${l}</small><span class="muted">${milk && m !== "merenda" ? "🍼 Latte" : "＋ Scegli"}</span></span></button>`;
      }
      const f = k >= t && !src ? recipeFit(r, knownBy(k, m)) : null, n = dosesAt(k, m), sec = leftOf(k, m);
      const note = (f && f.fit === "nuovo" ? `<em class="wk-new">✨ ${esc(foodName(f.fresh[0]))}</em>` : f && f.fit === "no" ? `<em class="wk-warn">⚠️ ${esc(f.why)}</em>` : "")
        + (f && f.fit !== "no" && f.swap.length ? `<em class="wk-tip">con ${esc(f.swap.map(foodName).join(", ").toLowerCase())}</em>` : "")
        + (f && f.fit !== "no" && f.without.length ? `<em class="wk-warn">senza ${esc(f.without.map(foodName).join(", ").toLowerCase())}</em>` : "");
      const dose = src ? `<em class="wk-left">🥡 2ª dose, già pronta</em>` : n === 2 ? (sec ? `<em class="wk-cook">👩‍🍳 Cucini 2 dosi</em>` : `<em class="wk-warn">⚠️ 2ª dose: scegli quando</em>`) : batch() === 2 ? `<em class="wk-cook one">👩‍🍳 1 dose</em>` : "";
      const ex = eaten || !canEval(k) ? [] : extrasOf(k, m);
      return `<button class="wk-slot full${src ? " left" : ""}${m === "merenda" ? " snack" : ""}" data-act="plan-open" data-d="${k}" data-m="${m}"><span class="wk-e">${r.e}</span><span class="grow"><small>${l}${eaten ? " · ✅" : ""}</small><b>${esc(r.t)}</b>${ex.length ? `<em class="wk-plus">＋ ${esc(ex.map(x => (x.id === "olio" ? "olio" : foodName(x.id).replace(/\s*[(/].*/, "").toLowerCase())).join(", "))}</em>` : ""}${dose}${note}</span></button>`;
    };
    return `
      <div class="cal-head">
        <button class="rd-btn" data-act="week-move" data-d="-7" aria-label="Settimana prima">‹</button>
        <h2>${fmt(start, { day: "numeric", month: "short" })} – ${fmt(end, { day: "numeric", month: "short" })}</h2>
        <button class="rd-btn" data-act="week-move" data-d="7" aria-label="Settimana dopo">›</button>
      </div>
      ${from > iso(end) ? `<div class="card wk-info" style="margin:0 0 12px"><p class="small" style="margin:0">🥄 Le pappe partono intorno ai 6 mesi: per ${ofName()} dal <b>${fmt(parseISO(from), { weekday: "long", day: "numeric", month: "long" })}</b>. «Proponi» prepara la prima settimana, un cibo nuovo alla volta.</p></div>` : ""}
      <button class="wk-opts" data-act="plan-opts"><span aria-hidden="true">⚙️</span><span class="grow">Pappe: ${MEALS_TXT[settings.meals || 0]}${settings.snack ? " + merenda" : ""} · ${batch() === 2 ? "cucini 2 dosi per volta" : "cucini 1 dose per volta"}</span><span class="muted">Cambia ›</span></button>
      <a class="wk-opts" href="#/nido"><span aria-hidden="true">🏫</span><span class="grow">${nidoOn() ? (school ? (school.i >= 0 ? "Al nido: settimana " + (school.i + 1) + " del menu" : "Al nido: manca il menu di questa settimana") : "Questa settimana niente nido") : "Mangia al nido? Fotografa il menu della mensa"}</span><span class="muted">${nidoOn() ? "Menu ›" : "Aggiungi ›"}</span></a>
      <div class="btn-row" style="margin:0 0 12px"><button class="btn small" data-act="plan-auto">✨ ${auto ? "Proponi di nuovo" : "Proponi la settimana"}</button>
        ${planned ? `<button class="btn ghost small" data-act="menu-pdf">📄 Menu in PDF</button><button class="btn ghost small" data-act="shop-add-plan">🛒 Nella spesa</button><button class="btn ghost small" data-act="plan-clear">Svuota</button>` : ""}</div>
      ${keys.map((k, i) => {
        const snack = settings.snack || slotOf(k, "merenda") || nidoAt(k, "merenda");
        return `<div class="wk-day${k === t ? " today" : ""}${k < t ? " past" : ""}"><div class="wk-d"><b>${fmt(days[i], { weekday: "short" })}</b><small>${days[i].getDate()}</small></div>
          <div class="wk-slots">${slot(k, "pranzo", mealLabel("pranzo"))}${slot(k, "cena", mealLabel("cena"))}${snack ? slot(k, "merenda", mealLabel("merenda")) : ""}${dayChip(k)}</div></div>`;
      }).join("")}
      ${week ? weekCard(week, cooks, planned) : ""}
      <div class="card wk-info"><p class="small" style="margin:0">Le proposte usano solo i <b>cibi già provati (${tried})</b> e gli <b>allergeni già introdotti (${alIn} di ${KEY_ALLERGENS.length})</b>. Un cibo nuovo alla volta, mai a cena, ogni ${NEW_EVERY} giorni (✨): se c'è una reazione si capisce subito da cosa. Con <b>＋</b> trovi che cosa aggiungere perché il pasto sia completo${nidoOn() ? "; le pappe di casa tengono conto di quello che mangia al nido" : ""}.</p>
        <p class="small muted" style="margin:8px 0 0">I cibi provati si aggiornano da soli quando segni la pappa nel <a href="#/diario">diario</a>; gli allergeni si introducono uno alla volta dal <a href="#/allergeni">percorso allergeni</a>. Quanto mangiare lo decide ${name()}: segui il suo appetito.</p></div>`;
  }
  // Come organizzate le pappe: quanti pasti, merenda, dosi per volta
  function openPlanOpts() {
    const seg = (k, opts, cur) => `<div class="segmented wk-meals">${opts.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="plan-opt" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
    openSheet(`<h2>⚙️ Come organizzate le pappe</h2>
      <div class="field"><span>Pasti da pianificare</span></div>${seg("meals", [[0, "Secondo l'età"], [1, "Solo pranzo"], [2, "Pranzo e cena"]], settings.meals || 0)}
      <div class="field"><span>Merenda</span></div>${seg("snack", [[0, "No"], [1, "🍎 Sì, ogni giorno"]], settings.snack ? 1 : 0)}
      <div class="field"><span>Quando cucini, quante dosi prepari?</span></div>${seg("batch", [[1, "Una"], [2, "🥡 Due"]], batch())}
      <p class="small muted">Con due dosi la seconda è già messa nel menu, di solito il giorno dopo allo stesso pasto: così ogni pappa si finisce entro il giorno dopo. Le ricette che non si conservano (come la banana schiacciata) restano da una dose.</p>
      <button class="btn block" data-act="close">Fatto</button>`);
  }
  // Tocco su una pappa già in programma
  function openSlotMenu(d, m) {
    const r = recipeById(slotOf(d, m));
    if (!r) { openPlanSlot(d, m); return; }
    const src = leftSrc(d, m), sec = leftOf(d, m), n = dosesAt(d, m), log = eatenLog(d, m), past = d < iso(today0()), ex = extrasOf(d, m);
    const row = (act, e, t, sub, extra) => `<button class="food" data-act="${act}" data-d="${d}" data-m="${m}"${extra || ""}><span class="st">${e}</span><span class="grow">${t}${sub ? `<br><span class="small muted">${sub}</span>` : ""}</span></button>`;
    openSheet(`<h2>${r.e} ${esc(r.t)}</h2>
      <p class="small muted" style="margin-top:-6px">${mealLabel(m)} · ${fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" })}</p>
      ${src ? `<div class="note small">🥡 <b>Seconda dose</b> di quello che cucini ${whenTxt(src.d, src.m)}: scaldala bene, falla intiepidire e non rimetterla in frigo.</div>`
        : n === 2 ? `<div class="note small">👩‍🍳 <b>Cucini 2 dosi.</b> ${sec ? `La seconda è per <b>${whenTxt(sec.d, sec.m)}</b>.` : "La seconda non ha ancora un posto: va mangiata entro il giorno dopo."}</div>` : ""}
      ${m === "merenda" || !canEval(d) ? "" : `<div class="ev-meal"><b>Pasto completo</b><div>${partChips(mealBase(d, m), ex)}</div>${ex.length ? `<ul class="small">${ex.map(extraHow).join("")}</ul>` : ""}</div>`}
      <div class="card" style="padding:0;overflow:hidden">
        <a class="food" href="#/ricetta/${r.id}"><span class="st">📖</span><span class="grow">Apri la ricetta</span><span class="muted">›</span></a>
        ${d <= iso(today0()) ? (log ? row("log-edit", "✅", "Già segnata nel diario", "Tocca per modificarla", ` data-id="${esc(log.id)}"`) : row("plan-eat", "✅", "Segna come mangiata", "Finisce nel diario con i cibi già compilati")) : ""}
        ${row("plan-slot", "🔁", "Cambia pappa", src ? "Poi la seconda dose va messa in un altro pasto" : "")}
        ${!src && !past && canKeep(r) ? (n === 2 ? row("plan-one", "1️⃣", "Cucina una dose sola", "Libera il posto della seconda") : row("plan-two", "🥡", "Cucina due dosi", "La seconda va nel primo posto libero entro domani")) : ""}
        ${row("plan-set", "✕", "Lascia libero", "", ` data-id=""`)}
      </div><button class="btn ghost block" data-act="close" style="margin-top:10px">Chiudi</button>`);
  }
  function openPlanSlot(d, m) {
    const cur = slotOf(d, m), known = knownBy(d, m), s0 = season(parseISO(d));
    const rank = { ok: 0, nuovo: 1, no: 2 }, snackCat = r => ["merenda", "colazione"].includes(r.cat);
    const list = recipesForAge((ageAt(d) || { m: 6 }).m).filter(r => r.id !== "brodo-vegetale").map(r => ({ r, f: recipeFit(r, known) }))
      .sort((a, b) => rank[a.f.fit] - rank[b.f.fit] || ((snackCat(b.r) === (m === "merenda")) ? 1 : 0) - ((snackCat(a.r) === (m === "merenda")) ? 1 : 0) || (b.r.seasons.includes(s0) ? 1 : 0) - (a.r.seasons.includes(s0) ? 1 : 0));
    const head = { ok: "✅ Con i cibi già provati", nuovo: "✨ Con un cibo nuovo", no: "⚠️ Non ancora: contengono cibi o allergeni da introdurre" };
    // seconde dosi cucinate oggi o il giorno prima che non hanno ancora un posto (o che stanno in un altro pasto)
    const yes = iso(addDays(parseISO(d), -1));
    const lefts = [yes, d].flatMap(dd => MEAL_KEYS.filter(mm => dosesAt(dd, mm) === 2 && (dd < d || mealOrd(mm) < mealOrd(m)) && !(leftSrc(d, m) && leftSrc(d, m).d === dd && leftSrc(d, m).m === mm)).map(mm => ({ d: dd, m: mm, r: recipeById(slotOf(dd, mm)), at: leftOf(dd, mm) })));
    let last = "";
    openSheet(`<h2>${mealLabel(m)} · ${fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" })}</h2>
      <input class="search" type="search" id="wkQ" placeholder="Cerca una ricetta" autocomplete="off">
      <p class="small muted center" id="wkNone" hidden>Nessuna ricetta trovata: prova con un ingrediente.</p><div class="card" style="padding:0;overflow:hidden" id="wkList">
        ${cur ? `<button class="food" data-act="plan-set" data-d="${d}" data-m="${m}" data-id=""><span class="st">✕</span><span class="grow">Lascia libero</span></button>` : ""}
        ${lefts.length ? `<div class="wk-sep" data-sep="left">🥡 Seconde dosi da finire</div>` + lefts.map(x => `<button class="food" data-act="plan-left" data-d="${d}" data-m="${m}" data-src="${x.d}|${x.m}" data-n="${esc(normTxt(x.r.t))}"><span class="st">${x.r.e}</span><span class="grow">${esc(x.r.t)}<br><span class="small muted">cucinata ${whenTxt(x.d, x.m)}${x.at ? " · ora è " + whenTxt(x.at.d, x.at.m) : " · senza posto"}</span></span></button>`).join("") : ""}
        ${list.map(({ r, f }) => (f.fit !== last ? `<div class="wk-sep" data-sep="${(last = f.fit)}">${head[f.fit]}</div>` : "") +
          `<button class="food" data-act="plan-set" data-d="${d}" data-m="${m}" data-id="${r.id}" data-n="${esc(normTxt([r.t, r.ing.join(" "), (groupOf(f.ids) || {}).n || "", ...(r.tags || []), ...r.al.map(k => (ALLERGENS[k] || {}).n || "")].join(" ")))}"><span class="st">${r.e}</span><span class="grow">${esc(r.t)}<br><span class="small muted">dai ${r.m} mesi · ${r.min} min${batch() === 2 && !canKeep(r) ? " · da mangiare subito" : ""}${f.fit !== "ok" ? " · " + esc(f.why) : ""}${f.fit !== "no" && f.without.length ? " · senza " + esc(f.without.map(foodName).join(", ").toLowerCase()) : ""}${f.fit !== "no" && f.swap.length ? " · con " + esc(f.swap.map(foodName).join(", ").toLowerCase()) : ""}</span></span>${r.id === cur && !leftSrc(d, m) ? "✅" : ""}</button>`).join("")}
      </div><button class="btn ghost block" data-act="close" style="margin-top:10px">Chiudi</button>`);
    const q = sheet.querySelector("#wkQ");
    q.addEventListener("input", () => {
      const v = normTxt(q.value);
      sheet.querySelectorAll("#wkList [data-n]").forEach(b => { b.hidden = v && !b.dataset.n.includes(v); });
      sheet.querySelectorAll("#wkList [data-sep]").forEach(s => { s.hidden = !!v; });
      sheet.querySelector("#wkNone").hidden = !v || [...sheet.querySelectorAll("#wkList [data-n]")].some(b => !b.hidden);
    });
  }
  // Pappa scelta a mano: non viene più cambiata da «Proponi di nuovo». Restituisce dove è finita la seconda dose.
  function setPlan(d, m, id) {
    const src = leftSrc(d, m);
    clearSlot(d, m, { skip: !id });
    let second = null;
    if (id) { putSlot(d, m, id); if (canKeep(recipeById(id))) second = placeSecond(d, m, true); }
    if (src && !leftOf(src.d, src.m)) placeSecond(src.d, src.m, false);   // la seconda dose che stava qui cerca un altro posto
    S.set("plan", plan);
    return { second, lost: src && !leftOf(src.d, src.m) ? src : null };
  }
  // Sposta qui la seconda dose di quello che si cucina in src
  function setLeft(d, m, src) {
    const [sd, sm] = src.split("|"), id = slotOf(sd, sm), old = leftOf(sd, sm), here = leftSrc(d, m);
    if (!id) return;
    if (old) putSlot(old.d, old.m, null);
    clearSlot(d, m);
    putSlot(d, m, id, { left: src });
    if (here && !leftOf(here.d, here.m)) placeSecond(here.d, here.m, false);
    S.set("plan", plan);
  }
  // Una dose sola / due dosi per una pappa già in programma
  function setDoses(d, m, two) {
    const id = slotOf(d, m), auto = flagOf(d, m, "auto"), l = leftOf(d, m);
    if (!two && l) putSlot(l.d, l.m, null);
    putSlot(d, m, id, { auto, one: !two });
    const second = two ? placeSecond(d, m, true) : null;
    S.set("plan", plan);
    return second;
  }
  /* Proposta della settimana: rifà solo le proposte automatiche da adesso in poi, lasciando le pappe scelte da voi e i pasti del nido.
     Usa i cibi già provati e gli allergeni già introdotti; un solo cibo nuovo (mai a cena) ogni NEW_EVERY giorni; con due dosi per volta
     mette subito la seconda entro il giorno dopo. Prova più menu diversi, valuta ogni settimana intera (nido compreso) e tiene il più equilibrato. */
  const TRIES = 200;   // sul computer mezzo secondo; sui telefoni lenti ci si ferma prima (vedi sotto)
  function autoPlan() {
    const from = planFrom(), t = iso(today0()), now = toMin(nowHM());
    let start = weekStart(), moved = false;
    if (iso(addDays(start, 6)) < from) { start = mondayOf(parseISO(from)); ui.wStart = iso(start); moved = true; }
    const all = weekDays(start), days = all.filter(d => d >= from), touch = all.concat(nextDay(all[6]));
    const late = (d, m) => d === t && now > { pranzo: 870, merenda: 1080, cena: 1260 }[m];   // pasti di oggi già passati
    // via le proposte automatiche; le seconde dosi seguono il pasto in cui si cucina (quelle della settimana prima restano)
    days.forEach(d => MEAL_KEYS.forEach(m => { if (flagOf(d, m, "auto") && !leftSrc(d, m) && !late(d, m) && !eatenLog(d, m)) clearSlot(d, m); }));
    const keep = touch.map(d => (plan[d] ? JSON.stringify(plan[d]) : null)), load = snap => touch.forEach((d, i) => { if (snap[i]) plan[d] = JSON.parse(snap[i]); else delete plan[d]; });
    // ultimo cibo nuovo: dal diario o già in programma prima di questi giorni (per esempio la domenica della settimana scorsa)
    let last = Object.keys(foods).filter(id => foods[id] && foods[id].date).map(id => foods[id].date).sort().pop() || null;
    Object.keys(plan).filter(d => d >= t && d < (days[0] || from)).sort().forEach(d => MEAL_KEYS.forEach(m => {
      const r = recipeById(slotOf(d, m));
      if (r && recipeNeeds(r, knownBy(d, m)).fresh.length && (!last || d > last)) last = d;
    }));
    const manualNew = days.filter(d => MEAL_KEYS.some(m => { const r = recipeById(slotOf(d, m)); return r && recipeNeeds(r, knownBy(d, m)).fresh.length; }));
    // cibi che il nido servirà nelle prossime settimane e che non ha ancora assaggiato: meglio provarli prima a casa
    const soon = new Set(nidoOn() && days[0] ? Array.from({ length: 28 }, (_, i) => iso(addDays(parseISO(days[0]), i))).flatMap(d => MEAL_KEYS.map(m => nidoAt(d, m))).filter(Boolean).flatMap(n => nidoAlerts(n).news.map(x => x.id)).concat(nidoMaybe()) : []);
    const ctx = { all, days, late, last, manualNew, soon, known: knownBy(days[0] || from, "pranzo") };
    let best = null;
    const t0 = Date.now(), s0 = (ui.planSeed = (ui.planSeed || Date.now() % 1e6) + 1);
    for (let i = 0; i < TRIES && (i < 6 || Date.now() - t0 < 900); i++) {
      load(keep);
      const res = fillWeek(ctx, s0 + "." + i), w = evalWeek(all);
      const vote = (w ? Nutri.penalty(w) : 0) + res.empty * 12 - res.fresh.length * 2 - res.fresh.filter(([, id]) => soon.has(id)).length * 4;
      if (!best || vote < best.vote) best = { vote, res, snap: touch.map(d => (plan[d] ? JSON.stringify(plan[d]) : null)) };
    }
    load(best.snap);
    S.set("plan", plan);
    return Object.assign(best.res, { moved: moved && from > t, from });
  }
  // Riempie i posti liberi della settimana, un pasto alla volta: vince la ricetta con il punteggio più alto
  function fillWeek(ctx, seed) {
    const { all, days, late, manualNew, soon } = ctx, known = new Set(ctx.known), used = {}, alWeek = {}, recent = [], fresh = [], grp = {}, cnt = {};
    let lastNew = ctx.last, n = 0, cooked = 0, empty = 0;
    const isMain = m => m !== "merenda", eaten = (ids, gs, k) => { ids.forEach(id => { cnt[id] = (cnt[id] || 0) + k; }); gs.forEach(g => { grp[g] = (grp[g] || 0) + k; }); };
    const mains = all.reduce((s, d) => s + ["pranzo", "cena"].filter(m => nidoAt(d, m) || wantMeals(d).includes(m)).length, 0) || 1;
    const top = g => Math.max(1, Math.round(g.max * mains / 14)), low = g => Nutri.range(g, mains).min, meats = () => (grp.bianca || 0) + (grp.rossa || 0), ANIMAL = ["carne", "pesce", "uovo"];
    // quello che è già deciso: il nido in tutta la settimana e i pasti dei giorni passati
    all.forEach(d => MEAL_KEYS.forEach(m => { const b = d < (days[0] || "9") || nidoAt(d, m) ? mealBase(d, m) : null; if (b && !b.unknown) eaten(b.ids, isMain(m) ? b.groups || [(groupOf(b.ids) || {}).k].filter(Boolean) : [], 1); }));
    const count = (r, ids, k, m) => { used[r.id] = (used[r.id] || 0) + k; recent.push(r.id); const g = isMain(m) && groupOf(ids); eaten(ids, g ? [g.k] : [], k); };
    days.forEach(d => {
      const age0 = (ageAt(d) || { m: 6 }).m, s0 = season(parseISO(d)), want = wantMeals(d);
      want.concat(MEAL_KEYS.filter(m => slotOf(d, m) && !want.includes(m))).sort((a, b) => mealOrd(a) - mealOrd(b)).forEach(m => {
        const mine = recipeById(slotOf(d, m));
        if (mine) {
          const nm = recipeNeeds(mine, known);
          if (nm.fresh.length) lastNew = d;
          nm.ids.forEach(id => known.add(id));
          if (!leftSrc(d, m)) { if (dosesAt(d, m) === 2 && !leftOf(d, m) && !late(d, m) && placeSecond(d, m, false)) n++; count(mine, nm.ids, leftOf(d, m) ? 2 : 1, m); }
          else if (leftSrc(d, m).d < days[0]) count(mine, nm.ids, 1, m);
          return;
        }
        if (flagOf(d, m, "skip") || late(d, m)) return;
        const canNew = m !== "cena" && (!lastNew || daysBetween(parseISO(lastNew), parseISO(d)) >= NEW_EVERY)
          && !manualNew.some(x => x !== d && Math.abs(daysBetween(parseISO(x), parseISO(d))) < NEW_EVERY);
        const cats = m === "merenda" ? ["merenda"].concat(age0 >= 8 ? ["colazione"] : []) : ["pappa", "famiglia", "pezzi"];
        // gruppi (carne, pesce…) già presenti negli altri pasti della giornata e del giorno dopo, dove andrà la seconda dose
        const here = isMain(m) ? dayGroups(d, m) : [], near = new Set(here.concat(isMain(m) ? dayGroups(nextDay(d)) : [])), rest = MEAL_KEYS.filter(x => x !== m).map(x => mealBase(d, x)).filter(Boolean).flatMap(x => x.ids), nearF = new Set([...near].map(fam)), hereF = here.map(fam);
        const final = isMain(m) && !["pranzo", "cena"].some(x => x !== m && want.includes(x) && !slotOf(d, x));   // l'ultimo pasto da decidere in quel giorno
        let best = null;
        recipesForAge(age0).filter(r => cats.includes(r.cat)).forEach(r => {
          const f = recipeFit(r, known);
          if (f.fit === "no" || (f.fit === "nuovo" && !canNew)) return;
          let sc = hashNum(seed + d + m + r.id) * 3.5;
          const dn = canKeep(r) ? 2 : 1;
          if (f.fit === "nuovo") {
            // nei giorni del cibo nuovo, meglio una pappa semplice con il nuovo cibo ben riconoscibile
            const cat = foodById(f.fresh[0]).cat;
            sc += 10 - f.ids.length + (cat === "verdura" ? 2 : cat === "cereali" ? 1 : cat === "proteine" && known.size >= 4 ? 1.5 : 0);
            if (known.size < 8 && FIRST_FOODS.includes(f.fresh[0])) sc += 3;
            if (soon.has(f.fresh[0])) sc += 5;
          }
          if (r.seasons.length) sc += r.seasons.includes(s0) ? 2 : -6;
          sc -= 4 * (used[r.id] || 0);
          if (recent.slice(-3).includes(r.id)) sc -= 6;
          f.al.forEach(a => { sc += !alWeek[a] ? 2 : alWeek[a] >= 2 ? -2 : 0; });
          if (age0 >= 8 && ["pezzi", "famiglia"].includes(r.cat)) sc += 1;
          // frequenze dei singoli cibi, varietà di verdure e frutta, una verdura ricca di vitamina A nella giornata
          f.ids.forEach(id => {
            if (Nutri.LIMIT[id] && (cnt[id] || 0) + dn > Nutri.LIMIT[id]) sc -= 4;
            if (Nutri.isVeg(id) || Nutri.isFruit(id)) sc += !cnt[id] ? 0.7 : cnt[id] > 2 ? -0.7 : 0;
            if (Nutri.LEAF.includes(id) && rest.some(x => Nutri.LEAF.includes(x))) sc -= 6;
          });
          if (f.ids.some(id => Nutri.VITA.includes(id)) && !rest.some(id => Nutri.VITA.includes(id))) sc += 1.5;
          if (isMain(m)) {
            const g = groupOf(f.ids);
            if (g) { const c = grp[g.k] || 0, room = top(g) - c - dn; sc += room >= 0 ? 4 : room * 3; if (c < low(g)) sc += 2; if (nearF.has(fam(g.k))) sc -= hereF.includes(fam(g.k)) ? 7 : 4; if (fam(g.k) === "carne" && meats() + dn > top(Nutri.MEAT)) sc -= 6; }
            else if (age0 >= 7) sc -= 3;   // dai 7 mesi una pappa completa ha anche una fonte di proteine e ferro
            // carne, pesce o uovo ogni giorno (OMS)
            if (age0 >= 7 && final && !hereF.some(k => ANIMAL.includes(k))) sc += g && ANIMAL.includes(fam(g.k)) ? 5 : -4;
          }
          if (!best || sc > best.sc) best = { r, f, sc };
        });
        if (!best) { empty++; return; }
        putSlot(d, m, best.r.id, { auto: 1 }); n++; cooked++;
        const second = canKeep(best.r) ? placeSecond(d, m, false) : null;
        if (second) n++; else if (canKeep(best.r)) putSlot(d, m, best.r.id, { auto: 1, one: 1 });   // nessun pasto libero entro domani: una dose
        best.f.ids.forEach(id => known.add(id));
        if (best.f.fit === "nuovo") { lastNew = d; fresh.push([d, best.f.fresh[0]]); }
        best.f.al.forEach(a => { alWeek[a] = (alWeek[a] || 0) + (second ? 2 : 1); });
        count(best.r, best.f.ids, second ? 2 : 1, m);
      });
    });
    return { n, cooked, empty, fresh };
  }

  /* ---------------- Pagina «Nido»: foto del menu, controllo, giorni, chiusure ----------------
     ui.nido = lavoro in corso, non ancora salvato: { busy, pct, msg } mentre legge; { weeks, blocks, month } da controllare. */
  const cleanDay = x => Object.assign({ p: (x.p || x.pranzo || []).slice(0, 9), m: (x.m || x.merenda || []).slice(0, 6), x: x.x || x.closed ? 1 : 0 }, x.alts ? { a: x.alts } : {});
  // Piatti diversi per gruppo (I infanzia, N nido, P primavera): si tiene un gruppo e si può cambiare; le correzioni a mano restano
  const GROUP_N = { I: "Scuola dell'infanzia", N: "Nido", P: "Primavera" };
  function setGroup(u, g) {
    u.weeks.forEach(w => w.days.forEach(x => (x.a || []).forEach((a, i) => {
      const from = a[u.group] || "", to = a[g] || "", at = from ? x.p.indexOf(from) : -1;
      if (at >= 0) x.p.splice(at, 1, ...(to ? [to] : [])); else if (!from && to) x.p.splice(Math.min(i, x.p.length), 0, to);
    })));
    u.group = g;
  }
  // Quello che dice la pagina delle note, messo in ogni giorno: pane, frutta di metà mattina, merenda a rotazione
  function addNotes(weeks, n) {
    weeks.forEach(w => w.days.forEach(x => {
      if (x.x || !x.p.length) return;
      if (n.bread && !x.p.some(t => /\bpane\b|pizza/i.test(t))) x.p.push("Pane");
      if (n.morning && !x.m.some(t => /mattina/i.test(t))) x.m.unshift(cap(n.morning.split(/[:,;]/)[0].trim()) + " a metà mattina");
      if (n.afternoon && !x.m.some(t => !/mattina/i.test(t))) x.m.push(n.rotate ? "Merenda a rotazione" : cap(n.afternoon.slice(0, 80)));
    }));
  }
  const emptyWeek = () => ({ days: NIDO_D.map(() => ({ p: [], m: [], x: 0 })) });
  // Calendario con le date: «lunedì 11» diventa la data vera. Il mese è quello scritto sul foglio, altrimenti il più vicino in cui l'11 è lunedì
  function mondayFor(day, month) {
    const t = today0(), opts = Array.from({ length: 8 }, (_, i) => new Date(t.getFullYear(), t.getMonth() - 2 + i, day)).filter(d => d.getDay() === 1), base = d => (day < 1 ? addDays(d, 7).getMonth() : d.getMonth());
    const named = month != null ? opts.filter(d => base(d) === month) : [];
    const pickD = (named.length ? named : opts).sort((a, b) => Math.abs(daysBetween(t, a) - 10) - Math.abs(daysBetween(t, b) - 10))[0];
    return pickD ? iso(pickD) : null;
  }
  async function readNido(files) {
    const old = ui.nido && ui.nido.weeks ? ui.nido : null, job = ui.nido = { busy: true, pct: 0, msg: "Preparo la foto" }, kid = activeKid, out = { weeks: [], blocks: [], month: null };
    const show = (p, m) => { job.pct = p; if (m) job.msg = m; const b = document.getElementById("ndBar"), l = document.getElementById("ndMsg"); if (b) b.style.width = Math.round(p * 100) + "%"; if (l) l.textContent = job.msg; };
    render(true); window.scrollTo(0, 0);
    let err = null;
    try {
      for (let i = 0; i < files.length; i++) {
        const o = { onProgress: (p, m) => show((i + p) / files.length, m), stopped: () => ui.nido !== job };
        const w = await Nido.words(files[i], o), l = Nido.layout(w.words, w.W, w.H, w.cells), note = Nido.notes(l.weeks.length ? w.words.filter(x => !(x.k >= 0)) : w.text || w.words);
        if (ui.nido !== job) return;
        l.weeks.forEach(x => out.weeks.push({ mon: x.date != null ? mondayFor(x.date, l.month) : null, days: x.days.map(cleanDay) }));
        if (l.groups) { out.groups = l.groups; out.group = l.group; }
        if (note) out.notes = note; else (l.blocks || []).forEach(b => out.blocks.push(b));
      }
    } catch (e) { err = e; }
    Nido.close();
    if (ui.nido !== job || kid !== activeKid) return;
    if (!out.weeks.length && !out.blocks.length && !out.notes) {
      ui.nido = old || { fail: err && err.message === "rete" ? "Per leggere la prima foto serve la connessione: poi funziona anche senza. Riprova tra poco." : err ? "Non riesco ad aprire questa foto: prova con un'altra, oppure con uno screenshot." : "Non ho trovato un menu in questa foto. Riprova più da vicino, con il foglio dritto e ben illuminato." };
    } else {
      // solo la pagina delle note: completa il menu già letto o già salvato
      const base = old ? old.weeks : !out.weeks.length && !out.blocks.length ? JSON.parse(JSON.stringify(nidoWeeks())) : [];
      ui.nido = { weeks: base.concat(out.weeks), blocks: (old ? old.blocks || [] : []).concat(out.blocks), groups: out.groups || (old && old.groups), group: out.group || (old && old.group), notes: out.notes || (old && old.notes) };
      if (old && old.group && out.group && old.group !== out.group) { const g = old.group; ui.nido.group = out.group; setGroup(ui.nido, g); }
      if (ui.nido.notes) addNotes(ui.nido.weeks, ui.nido.notes);
      if (!ui.nido.weeks.length) ui.nido.weeks.push(emptyWeek());
    }
    if (parseRoute().view === "nido") { render(false); if (ui.nido.weeks) toast("Letto! Controlla che sia tutto giusto 👀"); } else toast(ui.nido.weeks ? "Il menu del nido è pronto da controllare" : "Non ho letto il menu del nido");
  }
  const nidoPick = (label, cls, extra) => `<label class="btn ${cls || ""}" style="cursor:pointer">${label}<input type="file" accept="image/*" ${extra || "multiple"} data-act="nido-photo" hidden></label>`;
  // Un piatto non riconosciuto è segnato: forse la foto è stata letta male
  const NOFOOD = /rotazione|acqua|\bthe\b|\bte\b|tisana|camomilla|brodo/;
  const dishHtml = t => { const x = Nido.dish(t); return x.ids.length || x.tags.length || NOFOOD.test(normTxt(t)) ? esc(t) : `<u class="nd-q">${esc(t)}</u>`; };
  function nidoGrid(weeks, draft) {
    const now = draft || !nidoOn() ? -1 : nidoIndex(iso(mondayOf(weekStart())));
    return weeks.map((w, i) => `<details class="group nd-week" data-nd="${i}"${draft || i === now || (now < 0 && !i) ? " open" : ""}><summary><span>${w.mon ? "Dal " + fmt(parseISO(w.mon), { day: "numeric", month: "long" }) : "Settimana " + (i + 1)}${i === now ? ` <span class="tag green">${weekStart() > today0() ? "la prossima" : "questa"}</span>` : ""}</span></summary>
      ${w.days.map((x, k) => { const n = nidoMeal(x.p || [], "pranzo"), al = nidoAlerts(nidoMeal((x.p || []).concat(x.m || []), "pranzo")), bad = al.reac.length || al.news.some(v => v.al);
        return `<button class="nd-day" data-act="nido-edit" data-w="${i}" data-k="${k}"><b class="nd-d">${NIDO_D[k].slice(0, 3)}</b><span class="grow">${x.x ? `<span class="muted">Chiuso</span>` : (x.p || []).length ? x.p.map(dishHtml).join(" · ") : `<span class="muted">＋ Scrivi il pranzo</span>`}${(x.m || []).length ? `<small>🍎 ${x.m.map(dishHtml).join(" · ")}</small>` : ""}</span>${bad ? `<span aria-label="Da controllare">⚠️</span>` : n.ids.length ? `<span class="nd-g" aria-hidden="true">${n.groups.map(g => GROUPS.find(y => y.k === g).e).join("")}</span>` : ""}</button>`; }).join("")}
      ${draft ? `<button class="nd-del" data-act="nido-week-del" data-w="${i}">Togli questa settimana</button>` : ""}</details>`).join("");
  }
  // Quante volte il nido dà carne bianca e rossa in tutto il menu
  function meatLine(ws) {
    const all = ws.flatMap(w => w.days.filter(x => !x.x && (x.p || []).length).map(x => nidoMeal(x.p, "pranzo"))), v = k => all.filter(n => n.groups.includes(k)).length, q = all.filter(n => n.tags.includes("carne?")).length;
    return all.length ? `<p class="small muted" style="margin:0 0 10px">In ${plural(all.length, "pranzo", "pranzi")}: 🍗 carne bianca ${plural(v("bianca"), "volta", "volte")}, 🥩 carne rossa ${plural(v("rossa"), "volta", "volte")}${q ? ` (${q === 1 ? "in un caso" : "in " + q + " casi"} il tipo non è scritto)` : ""}. La proposta mette a casa quella che manca.</p>` : "";
  }
  function viewNido() {
    const u = ui.nido || {}, ws = nidoWeeks(), c = nido.cfg || {}, ro = isRO();
    if (u.busy) return `<div class="card center"><div class="big-emoji" style="margin:0 auto 10px">🔎</div><h3>Leggo il menu del nido…</h3><div class="nd-bar"><i id="ndBar" style="width:${Math.round(u.pct * 100)}%"></i></div><p class="small muted" id="ndMsg">${esc(u.msg)}</p>
      <p class="small muted">Di solito basta meno di un minuto. La foto resta su questo telefono: non viene inviata a nessuno.</p><button class="btn ghost small" data-act="nido-stop">Annulla</button></div>`;
    if (u.weeks) {
      const q = u.weeks.flatMap(w => w.days.flatMap(x => (x.p || []).concat(x.m || []))).filter(t => /nd-q/.test(dishHtml(t))).length, left = (u.blocks || []).filter(b => b.length);
      return `<div class="card tint-green"><div class="card-kicker">👀 Controlla il menu</div><p class="small" style="margin:0">Tocca un giorno per correggerlo o completarlo.${q ? ` <b>${plural(q, "piatto sottolineato", "piatti sottolineati")}</b>: non l${q === 1 ? "'ho riconosciuto" : "i ho riconosciuti"}, forse c'è un errore di lettura.` : ""}</p></div>
        ${(u.groups || []).length > 1 ? `<div class="card"><div class="card-kicker">👶 Piatti diversi per gruppo</div><p class="small" style="margin:0 0 8px">Il foglio ha alcuni piatti diversi (${u.groups.map(g => esc(g)).join(", ")}). Quale vale per ${name()}?</p><div class="chips wrap nd-chips">${u.groups.map(g => `<button class="chip ${g === u.group ? "on" : ""}" data-act="nido-group" data-v="${esc(g)}" aria-pressed="${g === u.group}">${esc(cap((u.notes && u.notes.names[g]) || GROUP_N[g] || "Gruppo " + g))}</button>`).join("")}</div></div>` : ""}
        ${u.notes ? `<div class="card"><div class="card-kicker">📝 Dalla pagina delle note</div><ul class="small nd-tips" style="margin-top:0">${[u.notes.bread && "Pane a ogni pranzo", u.notes.morning && "A metà mattina: " + u.notes.morning, u.notes.afternoon && "Merenda del pomeriggio: " + u.notes.afternoon.replace(/^a rotazione\W*/i, "a rotazione, "), u.notes.list.length && "Verdure e frutta servite: " + u.notes.list.map(id => foodName(id).replace(/\s*[(/].*/, "").toLowerCase()).join(", "), u.notes.month && "Ogni mese si riparte dalla prima settimana"].filter(Boolean).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        ${left.length ? `<div class="card"><div class="card-kicker">🧩 Piatti da mettere al loro posto</div><p class="small muted" style="margin:0 0 8px">Ho letto i piatti ma non la tabella. Scegli il giorno di ogni gruppo${left.length >= 5 ? ", oppure mettili in fila da lunedì a venerdì nell'ordine in cui li ho letti" : ""}.</p>
          ${left.length >= 5 ? `<button class="btn ghost small" data-act="nido-blocks">↧ Mettili in ordine</button>` : ""}
          ${u.blocks.map((b, i) => (b.length ? `<div class="nd-block"><span class="grow small">${b.map(esc).join(" · ")}</span><select data-nblock="${i}" aria-label="Giorno di questi piatti"><option value="">Giorno…</option>${u.weeks.concat(u.weeks.length < 6 ? [null] : []).map((w, wi) => NIDO_D.map((n, k) => `<option value="${wi}|${k}">Sett. ${wi + 1}, ${n.toLowerCase()}</option>`).join("")).join("")}<option value="x">Non è un pasto</option></select></div>` : "")).join("")}</div>` : ""}
        ${nidoGrid(u.weeks, true)}
        <div class="btn-row" style="margin:0 0 12px"><button class="btn ghost small" data-act="nido-week-add">＋ Settimana</button>${nidoPick("📷 Altra foto", "ghost small")}</div>
        <div class="btn-row"><button class="btn" data-act="nido-save" style="flex:1">✅ Salva il menu</button><button class="btn ghost" data-act="nido-stop">Butta via</button></div>
        <p class="small muted center">${ws.length ? "Il menu di prima verrà sostituito." : "Potrai sempre correggerlo."}</p>`;
    }
    const fail = u.fail ? `<div class="note small">😕 ${esc(u.fail)}</div>` : "";
    if (!ws.length) return `<div class="card"><div class="big-emoji">🏫</div><h2 style="margin:8px 0 6px">Il menu del nido</h2>
        <p>Fotografa il menu della mensa: l'app lo legge, riconosce i cibi e propone per casa le pappe che <b>completano</b> quello che ${name()} mangia al nido, senza ripetere e senza dimenticare niente.</p>
        ${fail}${ro ? "" : `<div class="btn-row">${nidoPick("📷 Fotografa il menu", "", `capture="environment"`)}${nidoPick("🖼️ Scegli una foto", "ghost")}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn ghost small" data-act="nido-paste">📋 Incolla il testo</button><button class="btn ghost small" data-act="nido-hand">✍️ Scrivilo a mano</button></div>`}
        <ul class="small muted nd-tips"><li>Foglio disteso e tutto dentro la foto. Va bene anche di lato.</li><li>Più pagine? Puoi scegliere più foto insieme, anche quella con le note.</li><li>È un PDF o un messaggio? Fai uno screenshot e sceglilo dalle foto.</li><li>La foto non esce dal telefono e non viene salvata. La prima volta si scaricano circa 6 MB.</li></ul></div>`;
    const t = iso(today0()), loop = ws.filter(w => !w.mon).length, cur = nidoIndex(iso(mondayOf(weekStart()))), days = Array.from({ length: 28 }, (_, i) => iso(addDays(today0(), i))), news = new Map(), reac = [];
    days.forEach(d => MEAL_KEYS.forEach(m => { const n = nidoAt(d, m); if (!n) return; const al = nidoAlerts(n); al.news.forEach(x => { if (!news.has(x.id)) news.set(x.id, Object.assign({ d }, x)); }); al.reac.forEach(x => reac.push([d, x])); }));
    const may = nidoMaybe().filter(id => !news.has(id));
    const list = [...news.values()].sort((a, b) => (b.al ? 1 : 0) - (a.al ? 1 : 0) || a.d.localeCompare(b.d)), offs = nidoOffs().filter(([, b]) => b >= t), when = d => fmt(parseISO(d), { weekday: "short", day: "numeric", month: "short" });
    const nextOff = days.concat(Array.from({ length: 40 }, (_, i) => iso(addDays(today0(), 28 + i)))).filter(d => festa(d) && parseISO(d).getDay() % 6).slice(0, 2);
    const tog = (act, v, l, on) => `<button class="chip ${on ? "on" : ""}" data-act="${act}" data-v="${v}" aria-pressed="${on ? "true" : "false"}">${l}</button>`;
    return `${fail}
      ${reac.length ? `<div class="note danger">⛔ <b>Avvisate il nido.</b> Nel menu ci sono cibi che hanno dato una reazione: ${[...new Set(reac.map(([d, x]) => esc(x) + " (" + when(d) + ")"))].slice(0, 5).join(", ")}.</div>` : ""}
      ${cur < 0 && !loop ? `<div class="note small">📆 Per ${weekStart() > today0() ? "la prossima settimana" : "questa settimana"} non c'è un menu: aggiungi la foto del nuovo mese.</div>` : ""}
      ${ro ? "" : `<div class="btn-row" style="margin:0 0 12px"><button class="btn" data-act="nido-plan" style="flex:1">✨ Proponi le pappe di casa</button></div>`}
      <div class="card"><div class="card-kicker">🗓️ Quando va al nido</div>
        <div class="chips wrap nd-chips">${NIDO_D.map((n, i) => tog("nido-day", i + 1, n.slice(0, 3), c.days.includes(i + 1))).join("")}</div>
        <div class="field"><span>Che cosa mangia lì</span></div><div class="chips wrap nd-chips">${tog("nido-meal", "pranzo", "☀️ Pranzo", c.meals.includes("pranzo"))}${tog("nido-meal", "merenda", "🍎 Merenda", c.meals.includes("merenda"))}</div>
        ${loop > 1 ? `<div class="field"><span>${weekStart() > today0() ? "La prossima settimana" : "Questa settimana"} al nido è la</span></div><div class="chips wrap nd-chips">${ws.map((w, i) => (w.mon ? "" : tog("nido-first", i, i + 1 + "ª", i === cur))).join("")}</div><div class="chips wrap nd-chips">${tog("nido-month", 1, "🔁 Ogni mese riparte dalla 1ª", !!c.month)}</div>` : ""}
        ${c.snack ? `<p class="small muted">Merenda del pomeriggio: ${esc(c.snack)}</p>` : ""}
        <label class="field"><span>Va al nido dal</span><input type="date" data-change="nidoFrom" value="${esc(c.from)}"></label>
        ${mealsOn(t) === 1 && (ageAt(t) || { m: 0 }).m >= 7 ? `<div class="note small">Avete scelto «solo pranzo»: per avere le proposte della cena attivatela in <button class="link-btn" data-act="plan-opts">Come organizzate le pappe</button>.</div>` : ""}</div>
      ${list.length || may.length ? `<div class="card"><div class="card-kicker">🥄 Da provare prima a casa</div><p class="small" style="margin:0 0 8px">Sono nel menu del nido e ${name()} non li ha ancora assaggiati. I cibi nuovi, soprattutto gli allergeni, si provano a casa: fino ad allora chiedi al nido un'alternativa.</p>
        <div>${list.slice(0, 14).map(x => `<span class="tag${x.al ? " al" : ""}">${x.al ? "⚠️ " : ""}${esc(x.n.replace(/\s*\(.*\)/, ""))} · ${when(x.d)}</span>`).join("")}</div>
        ${may.length ? `<p class="small" style="margin:8px 0 6px">Fra le verdure e la frutta di stagione, un giorno qualsiasi:</p><div>${may.map(id => `<span class="tag">${esc(foodName(id).replace(/\s*\(.*\)/, ""))}</span>`).join("")}</div>` : ""}
        <p class="small muted" style="margin:8px 0 0">La proposta della settimana li mette per primi fra i cibi nuovi. Gli allergeni si introducono dal <a href="#/allergeni">percorso allergeni</a>.</p></div>` : ""}
      <div class="section-title"><h2>Il menu</h2><span class="small muted">tocca un giorno per correggerlo</span></div>
      ${meatLine(ws)}${nidoGrid(ws, false)}
      <div class="card"><div class="card-kicker">🏠 Giorni a casa</div>
        ${offs.map(([a, b]) => `<div class="shop-row"><span class="grow">${a === b ? when(a) : when(a) + " – " + when(b)}</span><button class="shop-del" data-act="nido-off-del" data-d="${a}" aria-label="Togli">✕</button></div>`).join("")}
        <p class="small muted" style="margin:0 0 8px">Chiusure, vacanze, malattia: in quei giorni l'app propone anche il pranzo. Le feste nazionali ci sono già${nextOff.length ? " (" + nextOff.map(d => festa(d) + ", " + fmt(parseISO(d), { day: "numeric", month: "short" })).join("; ") + ")" : ""}.</p>
        ${ro ? "" : `<button class="btn ghost small" data-act="nido-off-add">＋ Aggiungi un periodo</button>`}</div>
      ${ro ? "" : `<div class="btn-row">${nidoPick("📷 Nuovo menu", "ghost small")}<button class="btn ghost small" data-act="nido-hand">✍️ Modifica o aggiungi settimane</button><button class="btn danger small" data-act="nido-del">Togli il nido</button></div>`}`;
  }
  // Correzione di un giorno: un piatto per riga, con i cibi riconosciuti sotto mentre si scrive
  function openNidoEdit(w, k) {
    const draft = !!(ui.nido && ui.nido.weeks), x = (draft ? ui.nido.weeks : nidoWeeks())[w].days[k];
    openSheet(`<h2>🏫 ${NIDO_D[k]}, settimana ${w + 1}</h2><form id="nidoDayForm" data-w="${w}" data-k="${k}">
      <label class="field"><span>Pranzo (un piatto per riga)</span><textarea name="p" rows="5" placeholder="Pasta al pomodoro&#10;Platessa al forno&#10;Carote">${esc((x.p || []).join("\n"))}</textarea></label>
      <label class="field"><span>Frutta e merenda</span><textarea name="m" rows="2" placeholder="Yogurt">${esc((x.m || []).join("\n"))}</textarea></label>
      <div class="note small" id="ndFound"></div>
      <label class="nd-check"><input type="checkbox" name="x" ${x.x ? "checked" : ""}> <span>Quel giorno il nido è chiuso</span></label>
      <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div></form>`);
    const f = sheet.querySelector("#nidoDayForm"), out = sheet.querySelector("#ndFound");
    const upd = () => { const n = nidoMeal(rowsOf(f.p.value).concat(rowsOf(f.m.value)), "pranzo"); out.innerHTML = n.ids.length ? "Riconosco: <b>" + n.ids.map(id => esc(n.gen[id] || foodName(id).toLowerCase())).join(", ") + "</b>" : "Scrivi i piatti: riconosco da solo i cibi."; };
    f.addEventListener("input", upd); upd();
  }
  const rowsOf = v => String(v || "").split(/\n+/).map(s => s.trim().slice(0, 90)).filter(Boolean);
  // Tocco su un pasto del nido nella settimana
  function openNidoSlot(d, m) {
    const n = nidoAt(d, m), log = eatenLog(d, m), al = n && nidoAlerts(n), past = d <= iso(today0()), x = nidoDay(d);
    if (!n) return;
    const row = (act, e, t, sub, extra) => `<button class="food" data-act="${act}" data-d="${d}" data-m="${m}"${extra || ""}><span class="st">${e}</span><span class="grow">${t}${sub ? `<br><span class="small muted">${sub}</span>` : ""}</span></button>`;
    openSheet(`<h2>🏫 ${m === "pranzo" ? "Pranzo" : "Merenda"} al nido</h2><p class="small muted" style="margin-top:-6px">${fmt(parseISO(d), { weekday: "long", day: "numeric", month: "long" })}${x.i >= 0 ? " · settimana " + (x.i + 1) + " del menu" : ""}</p>
      ${al.reac.length ? `<div class="note danger">⛔ <b>${esc(cap(al.reac.join(", ")))}</b>: ha avuto una reazione. Avvisate il nido.</div>` : ""}
      ${al.news.length ? `<div class="note small">🥄 Mai provat${al.news.length === 1 ? "o" : "i"} a casa: <b>${esc(al.news.map(v => v.n.replace(/\s*\(.*\)/, "")).join(", ").toLowerCase())}</b>. Meglio il primo assaggio a casa: chiedi al nido un'alternativa.</div>` : ""}
      ${(ageAt(d) || { m: 9 }).m < 24 && n.dishes.some(x => /\bcrud/i.test(x.t)) ? `<div class="note small">🥕 <b>Verdura cruda e dura</b> (carote, finocchio): può soffocare. Chiedete che la sua sia cotta e morbida.</div>` : ""}
      ${n.tags.includes("carne?") ? `<div class="note small">🥩 Il menu non dice <b>che carne è</b>: la conto come rossa. Se al nido ti dicono che è bianca, scrivi per esempio «pollo» in «Correggi il menu».</div>` : ""}
      ${n.unknown ? `<div class="note small">Per questo giorno non c'è ancora il menu.</div>` : `<div class="ev-meal">${n.dishes.map(v => `<span>• ${esc(v.t)}</span>`).join("")}${m === "pranzo" ? `<div>${partChips(n)}</div>` : ""}</div>`}
      <div class="card" style="padding:0;overflow:hidden">
        ${past && !n.unknown ? (log ? row("log-edit", "✅", "Già segnato nel diario", "Tocca per modificarlo", ` data-id="${esc(log.id)}"`) : row("nido-eat", "✅", "Segna nel diario", "Con i cibi già compilati: correggi in base a quello che ti dicono al nido")) : ""}
        ${x.i >= 0 ? row("nido-edit", "✏️", "Correggi il menu", "", ` data-w="${x.i}" data-k="${x.wd}"`) : `<a class="food" href="#/nido"><span class="st">📷</span><span class="grow">Aggiungi il menu</span></a>`}
        ${row("nido-off", "🏠", "Quel giorno resta a casa", "Malattia, chiusura, vacanza: il pranzo torna fra le proposte")}
      </div><button class="btn ghost block" data-act="close" style="margin-top:10px">Chiudi</button>`);
  }
  function openNidoOff() {
    const t = iso(today0());
    openSheet(`<h2>🏠 Giorni a casa</h2><form id="nidoOffForm"><div class="nd-two"><label class="field"><span>Dal</span><input type="date" name="a" value="${t}" required></label><label class="field"><span>Al (compreso)</span><input type="date" name="b" value="${t}" required></label></div>
      <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div></form>`);
  }
  function openNidoPaste() {
    openSheet(`<h2>📋 Incolla il menu</h2><form id="nidoTextForm"><p class="small muted">Copia il testo dal messaggio o dal PDF. Va bene così: «Lunedì: pasta al pomodoro, platessa, carote. Merenda: yogurt». Più settimane: scrivi «Settimana 2» prima del lunedì.</p>
      <label class="field"><span>Menu</span><textarea name="t" rows="9" required placeholder="Lunedì: pasta al pomodoro, platessa, carote&#10;Martedì: …"></textarea></label>
      <div class="btn-row"><button class="btn" type="submit" style="flex:1">Leggi</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div></form>`);
  }
  // Salva il menu controllato; la prima volta parte da qui anche l'organizzazione (tutti i giorni, pranzo e merenda se c'è)
  function saveNidoDraft() {
    const u = ui.nido, ws = u.weeks.filter(w => w.days.some(x => (x.p || []).length || x.x)).slice(0, 8).map(w => Object.assign({}, w, { days: w.days.map(x => ({ p: x.p || [], m: x.m || [], x: x.x ? 1 : 0 })) }));
    if (!ws.length) return false;
    const patch = {}, mon = iso(mondayOf(weekStart())), snack = ws.some(w => w.days.some(x => (x.m || []).length));
    nidoKeys().forEach(k => { patch[k] = null; });
    ws.forEach((w, i) => { patch["w" + (i + 1)] = w.mon ? { days: w.days, mon: w.mon } : { days: w.days }; });
    const c = nido.cfg || { days: [1, 2, 3, 4, 5], meals: snack ? ["pranzo", "merenda"] : ["pranzo"], from: iso(today0()), first: 0 };
    patch.cfg = Object.assign({}, c, { on: 1 }, nido.cfg && nidoWeeks().length === ws.length ? {} : { anchor: mon, first: 0, pin: 0 }, u.notes ? { month: u.notes.month ? 1 : 0, list: u.notes.list, snack: u.notes.afternoon.slice(0, 200) } : {});
    saveNido(patch); ui.nido = null;
    return true;
  }
  const saveCfg = o => saveNido({ cfg: Object.assign({}, nido.cfg, o) });
  // Azioni della pagina Nido (chiamate dal gestore dei tocchi)
  function nidoAction(act, t) {
    const v = t.dataset.v, u = ui.nido, c = nido.cfg;
    const flip = (list, x) => (list.includes(x) ? list.filter(y => y !== x) : list.concat(x).sort());
    switch (act) {
      case "nido-stop": if (u && u.weeks && !confirm("Buttare via il menu che stai controllando?")) return; ui.nido = null; break;
      case "nido-hand": ui.nido = { weeks: nidoWeeks().length ? JSON.parse(JSON.stringify(nidoWeeks())) : [emptyWeek()], blocks: [] }; break;
      case "nido-paste": openNidoPaste(); return;
      case "nido-week-add": u.weeks.push(emptyWeek()); break;
      case "nido-week-del": if (u.weeks[t.dataset.w].days.some(x => x.p.length) && !confirm("Togliere la settimana " + (Number(t.dataset.w) + 1) + "?")) return; u.weeks.splice(Number(t.dataset.w), 1); if (!u.weeks.length) u.weeks.push(emptyWeek()); break;
      case "nido-blocks": {
        const list = u.blocks.filter(b => b.length); let i = 0;
        while (i < list.length) { const w = Math.floor(i / 5); while (u.weeks.length <= w) u.weeks.push(emptyWeek()); u.weeks[w].days[i % 5] = splitBlock(list[i]); i++; }
        u.blocks = []; break;
      }
      case "nido-save": if (!saveNidoDraft()) { toast("Scrivi almeno un giorno"); return; } render(false); toast("Menu del nido salvato 🏫"); return;
      case "nido-day": { const days = flip(c.days, Number(v)); if (!days.length) { toast("Serve almeno un giorno"); return; } saveCfg({ days }); break; }
      case "nido-meal": { const meals = MEAL_KEYS.filter(m => flip(c.meals, v).includes(m)); if (!meals.length) { toast("Serve almeno un pasto"); return; } saveCfg({ meals }); break; }
      case "nido-month": saveCfg({ month: c.month ? 0 : 1, pin: 0, anchor: iso(mondayOf(weekStart())), first: Math.max(0, nidoWeeks().map((w, i) => (w.mon ? -1 : i)).filter(i => i >= 0).indexOf(nidoIndex(iso(mondayOf(weekStart()))))) }); break;
      case "nido-group": setGroup(u, v); break;
      case "nido-first": saveCfg({ pin: 1, anchor: iso(mondayOf(weekStart())), first: nidoWeeks().map((w, i) => (w.mon ? -1 : i)).filter(i => i >= 0).indexOf(Number(v)) }); break;
      case "nido-off": { const p = { ["off-" + t.dataset.d]: t.dataset.d }; closeSheet(); saveNido(p); toast("Quel giorno mangia a casa 🏠"); break; }
      case "nido-off-del": saveNido({ ["off-" + t.dataset.d]: null }); break;
      case "nido-off-add": openNidoOff(); return;
      case "nido-del": {
        if (!confirm("Togliere il menu del nido? Tutti i pasti torneranno a casa.")) return;
        const p = { cfg: null }; Object.keys(nido).forEach(k => { p[k] = null; }); saveNido(p); ui.nido = null; toast("Fatto: tutti i pasti sono a casa"); break;
      }
      case "nido-plan": {
        const res = autoPlan(); location.hash = "#/settimana";
        toast(res.n ? "Proposte " + plural(res.n, "pappa", "pappe") + " per completare il nido ✨" : "Non c'era niente da proporre: la settimana è già piena"); return;
      }
    }
    render(true);
  }
  // Un gruppo di piatti letto dal foglio: la frutta e lo yogurt in fondo sono la merenda solo se c'è scritto
  function splitBlock(b) { const i = b.findIndex(t => /merenda|spuntino|meta mattina/.test(normTxt(t))); return { p: i < 0 ? b.slice() : b.slice(0, i), m: i < 0 ? [] : b.slice(i), x: 0 }; }

  /* --- Menu di oggi, nella pagina Oggi --- */
  const eatenLog = (d, m) => { const id = nidoAt(d, m) ? "nido" : slotOf(d, m); return id ? diaryAll().find(x => x.type === "pasto" && x.date === d && x.rec === id && x.slot === m) || null : null; };
  function todayMenuCard() {
    const t = iso(today0()), nx = nextDay(t);
    if (planFrom() > t) return "";
    const rows = MEAL_KEYS.filter(m => slotOf(t, m) || nidoAt(t, m)).map(m => {
      const n = nidoAt(t, m);
      if (n) {
        const done = eatenLog(t, m);
        return `<div class="tm-row${done ? " done" : ""}"><button class="tm-main" data-act="nido-slot" data-d="${t}" data-m="${m}"><span class="wk-e">🏫</span><span class="grow"><small>${mealLabel(m)} al nido</small><b>${n.unknown ? "Menu non inserito" : esc(n.t)}</b>${done ? `<small>Segnato nel diario</small>` : ""}</span></button>
          ${done ? `<span class="tm-ok" aria-label="Segnato">✓</span>` : n.unknown ? "" : `<button class="btn ghost small" data-act="nido-eat" data-d="${t}" data-m="${m}">Mangiata</button>`}</div>`;
      }
      const r = recipeById(slotOf(t, m));
      if (!r) return "";
      const src = leftSrc(t, m), sec = leftOf(t, m), done = eatenLog(t, m);
      const sub = done ? "Segnata nel diario" : src ? "🥡 Seconda dose, già pronta: da finire oggi" : dosesAt(t, m) === 2 ? "👩‍🍳 Cucina 2 dosi" + (sec ? " · l'altra " + whenTxt(sec.d, sec.m) : "") : "👩‍🍳 Da cucinare", ex = done ? [] : extrasOf(t, m);
      return `<div class="tm-row${done ? " done" : ""}"><button class="tm-main" data-act="plan-open" data-d="${t}" data-m="${m}"><span class="wk-e">${r.e}</span><span class="grow"><small>${mealLabel(m)}</small><b>${esc(r.t)}</b>${ex.length ? `<small class="tm-plus">＋ ${esc(ex.map(x => (x.id === "olio" ? "olio a crudo" : foodName(x.id).replace(/\s*[(/].*/, "").toLowerCase())).join(", "))}</small>` : ""}<small>${sub}</small></span></button>
        ${done ? `<span class="tm-ok" aria-label="Segnata">✓</span>` : `<button class="btn ghost small" data-act="plan-eat" data-d="${t}" data-m="${m}">Mangiata</button>`}</div>`;
    }).join("");
    const tomorrow = MEAL_KEYS.filter(m => slotOf(nx, m)), toCook = tomorrow.filter(m => dosesAt(nx, m)).map(m => recipeById(slotOf(nx, m)).t);
    const tip = !tomorrow.length ? "" : toCook.length ? "Domani cucini: " + toCook.join(" e ") + "." : "Domani non cucini: ci sono le seconde dosi già pronte.";
    return `<div class="card"><div class="section-title" style="margin:0 0 6px"><h2>🍽️ Menu di oggi</h2><a href="#/settimana">Settimana ›</a></div>
      ${rows || `<p class="small muted" style="margin:0 0 8px">Per oggi non c'è niente in programma.</p><a class="btn ghost small" href="#/settimana">✨ Prepara il menu della settimana</a>`}
      ${rows ? dayChip(t) : ""}
      ${tip ? `<p class="small muted" style="margin:8px 0 0">${esc(tip)}</p>` : ""}</div>`;
  }

  /* --- Menu della settimana in PDF --- */
  function openMenuPdf() {
    const o = ui.pdf = ui.pdf || { eval: true, rec: true, shop: true };
    const row = (k, e, t, sub) => `<button class="food" data-act="pdf-opt" data-k="${k}"><span class="st">${e}</span><span class="grow">${t}<br><span class="small muted">${sub}</span></span><span class="ms-chk${o[k] ? " on" : ""}">${o[k] ? "✓" : ""}</span></button>`;
    const start = weekStart(), share = !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "menu.pdf", { type: "application/pdf" })] }));
    openSheet(`<h2>📄 Menu in PDF</h2>
      <p class="small muted" style="margin-top:-6px">Settimana ${fmt(start, { day: "numeric", month: "long" })} – ${fmt(addDays(start, 6), { day: "numeric", month: "long" })}. La prima pagina è il menu, da stampare o mandare a chi cucina.</p>
      <div class="card" style="padding:0;overflow:hidden">${row("eval", "⚖️", "Aggiungi la valutazione", "Frequenze, nutrienti e consigli della settimana")}${row("rec", "👩‍🍳", "Aggiungi le ricette", "Ingredienti già per le dosi che cucini e procedimento")}${row("shop", "🛒", "Aggiungi la lista della spesa", "Quantità sommate, divise per reparto")}</div>
      <div class="btn-row">${share ? `<button class="btn" data-act="pdf-menu" data-v="share" style="flex:1">📤 Condividi o stampa</button>` : ""}<button class="btn${share ? " ghost" : ""}" data-act="pdf-menu" data-v="save" style="flex:1">⬇️ Scarica</button></div>
      <button class="btn ghost block" data-act="close" style="margin-top:8px">Chiudi</button>`);
  }
  const plain = s => String(s).replace(/^[^\p{L}\p{N}«]+/u, "");   // toglie l'emoji iniziale (il carattere del PDF non ce l'ha)
  function menuPdf(o) {
    const start = weekStart(), keys = weekDays(start), who = settings.name || "", title = "Il menu" + (who ? " di " + who : " della settimana");
    const d = PiccoloPdf({ title: title + " " + iso(start), footer: "Piccoli Passi · menu della settimana" });
    const C = { ink: "#3B2F2A", mute: "#7A6A62", main: "#B24A31", soft: "#FCE3D8", green: "#2F6B50", greenS: "#E2F0E8", cream: "#FBF1E8" };
    d.h1(title, fmt(start, { day: "numeric", month: "long" }) + " – " + fmt(addDays(start, 6), { day: "numeric", month: "long", year: "numeric" }));
    const cols = ["pranzo"].concat(keys.some(k => slotOf(k, "merenda") || nidoAt(k, "merenda")) ? ["merenda"] : [], keys.some(k => slotOf(k, "cena")) || keys.some(k => mealsOn(k) === 2) ? ["cena"] : []);
    const dw = 62, cw = (d.inner - dw) / cols.length, x0 = d.M;
    d.rect(x0, d.y, d.inner, 20, { fill: C.main, r: 6 });
    cols.forEach((m, i) => d.text(plain(mealLabel(m)), x0 + dw + i * cw + 8, d.y + 14, { size: 10.5, bold: true, color: "#FFFFFF" }));
    d.y += 25;
    keys.forEach((k, ri) => {
      const cells = cols.map(m => {
        const nd = nidoAt(k, m), r = recipeById(slotOf(k, m));
        if (nd) return { t: d.wrap(nd.unknown ? "Menu non inserito" : nd.t, cw - 16, 9.5, false), soft: true, none: nd.unknown, tags: [["Al nido", "#E3EDF8", "#2F5C8A"]] };
        if (!r) return { t: [flagOf(k, m, "skip") || wantMeals(k).includes(m) ? "–" : m === "cena" ? "latte" : "–"], none: true, tags: [] };
        const src = leftSrc(k, m), n = dosesAt(k, m), sec = leftOf(k, m), f = src ? null : recipeFit(r, knownBy(k, m)), tags = [], ex = canEval(k) ? extrasOf(k, m) : [];
        if (src) tags.push(["Seconda dose: da finire", C.greenS, C.green]);
        else if (n === 2) tags.push(["Cucina 2 dosi" + (sec ? (sec.d === k ? " (l'altra stasera)" : " (l'altra domani)") : ""), C.soft, C.main]);
        else tags.push(["Cucina 1 dose", C.soft, C.main]);
        if (f && f.fit === "nuovo" && k >= iso(today0())) tags.push(["Nuovo: " + foodName(f.fresh[0]).toLowerCase(), "#FDF1D3", "#8A6206"]);
        return { t: d.wrap(r.t, cw - 16, 10.5, true), plus: ex.length ? d.wrap("+ " + ex.map(x => (x.id === "olio" ? "olio a crudo" : foodName(x.id).replace(/\s*[(/].*/, "").toLowerCase())).join(", "), cw - 16, 9, false) : [], tags, sub: f ? [f.swap.length ? "con " + f.swap.map(foodName).join(", ").toLowerCase() : "", f.without.length ? "senza " + f.without.map(foodName).join(", ").toLowerCase() : ""].filter(Boolean).join(" · ") : "" };
      });
      const h = Math.max(46, ...cells.map(c => c.t.length * 13 + (c.plus || []).length * 11 + c.tags.length * 15 + (c.sub ? 11 : 0) + 14)), day = parseISO(k);
      d.ensure(h + 4);
      d.rect(x0, d.y, d.inner, h, { fill: ri % 2 ? "#FFFFFF" : "#FFFAF5", stroke: "#EFE0D3", r: 6 });
      d.text(cap(fmt(day, { weekday: "short" })), x0 + dw / 2, d.y + h / 2 - 3, { size: 10, bold: true, color: C.main, align: "center" });
      d.text(String(day.getDate()), x0 + dw / 2, d.y + h / 2 + 14, { size: 17, bold: true, color: C.ink, align: "center" });
      cells.forEach((c, i) => {
        const x = x0 + dw + i * cw;
        d.line(x, d.y + 6, x, d.y + h - 6, "#EFE0D3", 0.7);
        let y = d.y + 17;
        c.t.forEach(s => { d.text(s, x + 8, y, { size: c.soft ? 9.5 : 10.5, bold: !c.none && !c.soft, color: c.none ? "#B5A79E" : C.ink }); y += 13; });
        (c.plus || []).forEach(s => { d.text(s, x + 8, y - 1, { size: 9, color: C.green }); y += 11; });
        if (c.sub) { d.text(c.sub, x + 8, y - 1, { size: 8.5, color: C.mute }); y += 11; }
        c.tags.forEach(([s, bg, fg]) => { d.pill(s, x + 7, y - 6, { fill: bg, color: fg }); y += 15; });
      });
      d.y += h + 4;
    });
    const cooks = cookList(keys);
    d.gap(4); d.ensure(92);
    d.rect(x0, d.y, d.inner, 84, { fill: C.greenS, r: 8 });
    d.text("Per la seconda dose", x0 + 12, d.y + 17, { size: 10.5, bold: true, color: C.green });
    ["Dividi subito le due porzioni: quella che non serve va in un contenitore pulito e chiuso, in frigo entro 2 ore.",
      "Mangiala entro il giorno dopo. Scaldala bene fino a farla fumare, mescola e falla intiepidire prima di servirla.",
      "Si scalda una volta sola. Quello che resta nel piatto si butta: non torna in frigo."].forEach((s, i) => { d.text("•", x0 + 12, d.y + 34 + i * 15, { size: 9.5, color: C.green, bold: true }); d.text(s, x0 + 22, d.y + 34 + i * 15, { size: 9 }); });
    d.y += 92;
    if (o.eval !== false) {
      const w = evalWeek(keys);
      if (w && w.mains >= 4) {
        const mains = w.mains, lv = ["da rinforzare", "quasi", "bene"], col = [C.main, "#8A6206", C.green];
        d.page(); d.h1("Valutazione della settimana", weekLv(w)[1] + ". " + plural(mains, "pasto principale", "pasti principali") + (nidoOn() ? ", nido compreso." : "."));
        d.h2("Quante volte");
        w.groups.forEach(g => { d.ensure(16); d.text(cap(g.n), d.M, d.y + 11, { size: 10.5 }); d.text(String(g.v), d.M + 120, d.y + 11, { size: 10.5, bold: true, color: g.ok ? C.main : C.green }); d.text("ideale " + (g.min === g.max ? g.min : g.min + "-" + g.max), d.M + 145, d.y + 11, { size: 9.5, color: C.mute }); d.y += 16; });
        d.gap(6); d.h2("Nutrienti, media al giorno (latte compreso)");
        w.nuts.forEach(x => { d.ensure(18); d.text(x.n, d.M, d.y + 11, { size: 10.5 }); d.rect(d.M + 120, d.y + 4, 200, 7, { fill: "#F0E3D8", r: 3 }); d.rect(d.M + 120, d.y + 4, Math.max(6, Math.min(200, 200 * x.r)), 7, { fill: col[x.lv], r: 3 }); d.text(lv[x.lv], d.M + 332, d.y + 11, { size: 9.5, color: col[x.lv], bold: true }); d.y += 18; });
        d.gap(6);
        if (w.tips.length) { d.h2("Che cosa ritoccare"); w.tips.forEach(x => d.li(x.t, { size: 9.5 })); }
        d.gap(4); d.p(IRON_NOTE + " " + VITD_NOTE, { size: 9, color: C.mute });
        d.p("Stima con le porzioni consigliate per l'età. Varietà: linee guida OMS; frequenze: indicazioni italiane per i nidi; valori di riferimento: EFSA. Non sostituisce il pediatra.", { size: 8.5, color: C.mute });
      }
    }
    if (o.rec && cooks.length) {
      d.page(); d.h1("Le ricette", "Ingredienti già calcolati per le dosi che cucini. Niente sale né zucchero aggiunti.");
      const seen = new Map();
      cooks.forEach(c => { const e = seen.get(c.r.id + "|" + c.f) || Object.assign({ on: [] }, c); e.on.push(c); seen.set(c.r.id + "|" + c.f, e); });
      [...seen.values()].forEach(c => {
        d.ensure(120); d.h2(c.r.t);
        d.p(c.on.map(x => cap(fmt(parseISO(x.d), { weekday: "long" })) + " a " + x.m + (x.doses === 2 ? " · 2 dosi" + (x.second ? " (la seconda " + (x.second.d === x.d ? "la sera stessa" : fmt(parseISO(x.second.d), { weekday: "long" }) + " a " + x.second.m) + ")" : "") : " · 1 dose")).join("; ") + " · " + c.r.min + " minuti", { size: 9, color: C.mute });
        d.gap(3);
        c.r.ing.forEach(i => d.li(Quantita.scale(i, c.f), { size: 9.5 }));
        d.gap(3);
        recipeSteps(c.r).steps.forEach(([s, set], i) => d.li(s + (set ? " [" + set + "]" : ""), { size: 9.5, mark: (i + 1) + ".", indent: 16 }));
        if (doseInfo(c.r.id).nota) d.p(doseInfo(c.r.id).nota, { size: 9, color: C.green });
      });
    }
    if (o.shop && cooks.length) {
      const items = Quantita.shop(cooks.concat(extraShop(keys)));
      d.page(); d.h1("Lista della spesa", "Per " + plural(cooks.length, "preparazione", "preparazioni") + ". Controlla prima cosa hai già in casa.");
      Quantita.DEPTS.forEach(([k, l]) => {
        const xs = items.filter(i => i.cat === k);
        if (!xs.length) return;
        d.h2(plain(l));
        const half = Math.ceil(xs.length / 2), y0 = (d.ensure(Math.min(half, 30) * 17), d.y);
        xs.forEach((x, i) => { const col = i < half ? 0 : 1, y = y0 + (col ? i - half : i) * 17; d.rect(d.M + col * d.inner / 2, y + 1, 9, 9, { stroke: "#B5A79E", r: 2 }); d.text(x.t, d.M + col * d.inner / 2 + 16, y + 9.5, { size: 10 }); });
        d.y = y0 + half * 17;
      });
    }
    return d.bytes();
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // Condivide il file (stampa, WhatsApp, File…) oppure lo scarica
  async function sendFile(bytes, fname, type, share) {
    if (share) {
      try { await navigator.share({ files: [new File([bytes], fname, { type })], title: fname.replace(/\.\w+$/, "").replace(/-/g, " ") }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }   // annullato; per altri errori si scarica
    }
    download(fname, bytes, type); toast("PDF pronto: lo trovi tra i file scaricati 📄");
  }

  /* --- Lista della spesa condivisa con la famiglia --- */
  const shopAll = () => (shop || []).filter(x => x && !x.del);
  function addShop(t, src) {
    const key = normTxt(t);
    if (!key || shopAll().some(x => !x.done && normTxt(x.t) === key)) return false;
    shop.push({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t, src: src || "", done: false, by: me() || undefined });
    return true;
  }
  function viewShop() {
    const xs = shopAll(), todo = xs.filter(x => !x.done), got = xs.filter(x => x.done), sync = raw.get("sync", null);
    const row = x => `<div class="shop-row${x.done ? " done" : ""}"><button class="shop-chk" data-act="shop-toggle" data-id="${esc(x.id)}" aria-label="${x.done ? "Da riprendere" : "Preso"}">${x.done ? "✓" : ""}</button>
      <span class="grow">${esc(x.t)}${x.src || (x.by && sync) ? `<small>${esc([x.src, x.by && sync ? "✍️ " + x.by : ""].filter(Boolean).join(" · "))}</small>` : ""}</span>
      <button class="shop-del" data-act="shop-del" data-id="${esc(x.id)}" aria-label="Togli">✕</button></div>`;
    const depts = Quantita.DEPTS.map(([k, l]) => [l, todo.filter(x => Quantita.deptOf(x.t) === k)]).filter(([, l]) => l.length);
    return `
      <form id="shopForm" class="shop-add"><input type="text" name="t" placeholder="Aggiungi (es. pannolini)" autocomplete="off" required><button class="btn" type="submit" aria-label="Aggiungi">＋</button></form>
      <div class="btn-row" style="margin:0 0 12px"><button class="btn ghost small" data-act="shop-add-plan">🗓️ Ingredienti della settimana</button>
        ${got.length ? `<button class="btn ghost small" data-act="shop-clear">Togli i presi (${got.length})</button>` : ""}</div>
      ${todo.length ? depts.map(([l, list]) => `<div class="wk-sep shop-dept">${l}</div><div class="card" style="padding:4px 0">${list.map(row).join("")}</div>`).join("") : `<div class="empty"><b>🛒</b>La lista è vuota.${sync ? " È condivisa con la famiglia: quello che aggiungi lo vedono anche loro." : ""}</div>`}
      ${got.length ? `<div class="section-title"><h2>Presi</h2></div><div class="card" style="padding:4px 0">${got.map(row).join("")}</div>` : ""}`;
  }
  // Frutta, verdura e altro da aggiungere ai pasti (＋): in lista come mezze porzioni intere («½ pera»)
  const EXTRA_Q = { mela: "½ mela", pera: "½ pera", banana: "½ banana", kiwi: "1 kiwi", agrumi: "½ arancia", pesca: "½ pesca", albicocca: "2 albicocche", prugna: "1 prugna", patata: "½ patata", carota: "½ carota", zucchina: "½ zucchina", uovo: "½ uovo", ricotta: "30 g di ricotta", finocchio: "¼ finocchio" };
  const extraShop = keys => keys.flatMap(d => MEAL_KEYS.flatMap(m => (canEval(d) ? extrasOf(d, m) : []))).filter(x => x.id !== "olio").map(x => ({ r: { ing: [EXTRA_Q[x.id] || foodName(x.id).replace(/\s*\(.*\)/, "")] }, f: 1 }));
  // Ingredienti di quello che si cucina da oggi in poi, con le quantità sommate per le dosi previste. Rifarlo aggiorna le quantità
  // invece di aggiungere doppioni (pk = settimana + articolo).
  function planIngredientsToShop() {
    const start = weekStart(), wk = iso(start), t = iso(today0());
    const cooks = cookList(weekDays(start).filter(d => d >= t)), items = Quantita.shop(cooks.concat(extraShop(weekDays(start).filter(d => d >= t)))), src = "Menu " + fmt(start, { day: "numeric", month: "short" }) + " – " + fmt(addDays(start, 6), { day: "numeric", month: "short" });
    let n = 0;
    const keep = new Set();
    items.forEach(it => {
      const pk = wk + "|" + it.k, old = shopAll().find(x => x.pk === pk);
      keep.add(pk);
      if (old) { if (!old.done && old.t !== it.t) { old.t = it.t; n++; } return; }
      shop.push({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: it.t, src, pk, done: false, by: me() || undefined }); n++;
    });
    // articoli della stessa settimana che il nuovo menu non usa più
    shop = shop.map(x => (x && !x.del && !x.done && x.pk && x.pk.startsWith(wk + "|") && !keep.has(x.pk) ? { id: x.id, del: true } : x));
    S.set("shop", shop);
    return n;
  }

  /* ---------------- Primo avvio: le sezioni in quattro schermate ---------------- */
  const TOUR = [
    { e: "🏠", t: "Oggi", d: "Ogni giorno: l'età e il mese che sta vivendo, il diario della giornata a portata di tocco, appuntamenti, promemoria e un consiglio, una ricetta e un gioco adatti a lui." },
    { e: "📅", t: "Diario", d: "Un calendario dove segnare pappe, poppate, nanne, pannolini, peso, febbre, prime volte e foto. In «Ricordi» trovi tutte le foto mese per mese, in «Andamento» sonno e poppate delle ultime settimane." },
    { e: "🥣", t: "Pappa", d: "Ricette per lo svezzamento (anche con il Bimby), il menu della settimana (due dosi alla volta, con valutazione nutrizionale, spesa e PDF), il menu del nido letto da una foto, «Può mangiarlo?», la guida, i cibi provati e gli allergeni." },
    { e: "🩺", t: "Salute e Scopri", d: "Agenda, promemoria, curve di crescita e guide pratiche; poi giochi, tappe dello sviluppo, mese per mese, eventi e gli «Strumenti»: rumore bianco, dentini, liste pronte, scheda per i nonni, riepilogo per il pediatra. In alto, sempre, la ricerca 🔎 e le emergenze." },
    { e: "👨‍👩‍👧", t: "Con la famiglia", d: "Dall'ingranaggio in alto (Impostazioni) puoi condividere tutto con il partner (o in sola lettura con i nonni): i dati partono cifrati e restano solo vostri." }
  ];
  function openTour(i) {
    const x = TOUR[i], last = i === TOUR.length - 1;
    openSheet(`<div class="tour"><div class="tour-e">${x.e}</div><h2>${esc(x.t)}</h2><p>${esc(x.d)}</p>
      <div class="r-dots">${TOUR.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
      <div class="btn-row">${i ? `<button class="btn ghost" data-act="tour" data-i="${i - 1}">‹ Indietro</button>` : `<button class="btn ghost" data-act="tour-end">Salta</button>`}
        <button class="btn" style="flex:1" data-act="${last ? "tour-end" : "tour"}" data-i="${i + 1}">${last ? "Iniziamo 🌱" : "Avanti ›"}</button></div></div>`);
  }

  /* ---------------- Tappe dello sviluppo spuntabili ---------------- */
  // Segnali per cui è bene parlarne con il pediatra (indicazioni generali, per fascia di età delle tappe)
  const WATCH_FLAGS = [
    ["Non segue con lo sguardo le persone o gli oggetti che si muovono", "Non sorride alle persone", "Non regge la testa quando sta a pancia in giù", "Non si gira verso i suoni o non si spaventa per un rumore forte"],
    ["Verso i 9 mesi non sta seduto, nemmeno con un appoggio", "Non risponde quando lo si chiama per nome", "Non fa versi o lallazioni", "Non mostra interesse per giochi e persone", "Usa sempre la stessa mano o muove meno un lato del corpo"],
    ["A 12 mesi non si sposta in nessun modo (né gattona né striscia)", "Non sta in piedi con un appoggio", "Non indica e non fa «ciao» con la mano", "Non dice sillabe come «ma-ma» o «pa-pa»"],
    ["A 18 mesi non cammina", "Non dice almeno qualche parola", "Non indica per mostrarvi qualcosa", "Non imita i gesti degli adulti"],
    ["A 24 mesi non mette insieme due parole", "Non sa a cosa servono oggetti comuni (spazzola, cucchiaio, telefono)", "Non segue richieste semplici", "Non imita azioni o parole"]
  ];
  const msKey = t => "m" + hashStr(t);
  const msOf = t => { const v = ms[msKey(t)]; return v && v.date ? v : null; };
  function toggleMilestone(k) {
    const item = MILESTONES.flatMap(x => x.items).find(i => msKey(i) === k);
    if (!item) return;
    const cur = ms[k];
    if (cur && cur.date) {
      if (!confirm("Togliere la spunta? Sparisce anche dal diario.")) return;
      if (cur.log) deleteLog(cur.log);
      ms[k] = null;
      toast("Spunta tolta");
    } else {
      const d = iso(today0()), id = "l" + Date.now().toString(36);
      diary.push({ id, date: d, type: "traguardo", time: nowHM(), t: item, by: me() || undefined }); S.set("diary", diary);
      ms[k] = { date: d, log: id };
      toast((settings.sex === "f" ? "Bravissima" : "Bravissimo") + "! ⭐ Segnato nel diario (puoi cambiare la data da lì)");
    }
    S.set("ms", ms); render(true);
  }

  /* ---------------- Giochi ---------------- */
  function activityCard(a) {
    const ar = AREAS[a.area];
    const isDone = done[a.id] === iso(today0());
    return `<a class="card list-card" href="#/attivita/${a.id}">
      <div class="big-emoji">${a.e}</div>
      <div class="grow"><h3>${esc(a.t)}</h3>
        <div class="meta">${a.min}-${a.max} mesi · ${esc(a.dur)}${favs["a:" + a.id] ? " · ❤️" : ""}${isDone ? " · ✅ fatto oggi" : ""}</div>
        <span class="tag ${ar.c}">${ar.e} ${ar.n}</span></div></a>`;
  }

  function viewPlay() {
    const m = ageM();
    const seg = (v, label) => `<button class="${ui.playTab === v ? "on" : ""}" data-act="set" data-k="playTab" data-v="${v}">${segLabel(label)}</button>`;
    let body = "";
    if (ui.playTab === "giochi") {
      let list = ui.aAll ? ACTIVITIES.slice().sort((x, y) => x.min - y.min) : activitiesForAge(m);
      if (ui.aArea === "preferiti") list = list.filter(a => favs["a:" + a.id]);
      else if (ui.aArea !== "tutte") list = list.filter(a => a.area === ui.aArea);
      const todays = pick(activitiesForAge(m), 7);
      body = `
        <div class="chips">
          <button class="chip ${!ui.aAll ? "on" : ""}" data-act="set-bool" data-k="aAll" data-v="0">Adatti ora</button>
          <button class="chip ${ui.aAll ? "on" : ""}" data-act="set-bool" data-k="aAll" data-v="1">Tutte le età</button>
          <button class="chip ${ui.aArea === "preferiti" ? "on" : ""}" data-act="set" data-k="aArea" data-v="preferiti">❤️ Preferiti</button>
        </div>
        <div class="chips">
          <button class="chip ${ui.aArea === "tutte" ? "on" : ""}" data-act="set" data-k="aArea" data-v="tutte">Tutte le aree</button>
          ${Object.keys(AREAS).map(k => `<button class="chip ${ui.aArea === k ? "on" : ""}" data-act="set" data-k="aArea" data-v="${k}">${AREAS[k].e} ${AREAS[k].n}</button>`).join("")}
        </div>
        ${todays && !ui.aAll && ui.aArea === "tutte" ? `<div class="card-kicker" style="margin:6px 2px">⭐ Gioco del giorno</div>${activityCard(todays)}<div class="card-kicker" style="margin:14px 2px 6px">Tutti i giochi per questa età</div>` : ""}
        ${list.filter(a => ui.aAll || ui.aArea !== "tutte" || a !== todays).map(activityCard).join("") || `<div class="empty"><b>🧸</b>Nessun gioco con questi filtri.${m > 24 ? " I giochi dell'app sono pensati per i primi due anni: prova «Tutte le età»." : ""}</div>`}`;
    } else if (ui.playTab === "tappe") {
      const cur = MILESTONES.find(x => m >= x.min && m < x.max) || MILESTONES[m < 4 ? 0 : MILESTONES.length - 1];
      body = `<a class="card list-card tint-purple" href="#/mese"><div class="big-emoji">📆</div><div class="grow"><h3>Mese per mese</h3><div class="meta">Cosa aspettarsi e come affrontarlo: sonno, dentini, distacchi…</div></div><span class="muted">›</span></a>
        <p class="small muted">Sono indicazioni medie: ogni bambino ha i suoi tempi, e anche alcune settimane o mesi di differenza sono normali. Se qualcosa ti preoccupa, parlane con il pediatra.</p>
        <p class="small"><b>Tocca una tappa</b> quando ${nameMid()} la raggiunge: finisce nel diario come «prima volta», con la data.</p>
        ${MILESTONES.map((x, xi) => { const done = x.items.filter(i => msOf(i)).length; return `<div class="card ${x === cur ? "tint-green" : ""}">
          <div class="card-kicker">${x === cur ? "📍 Questa età · " : ""}${x.t}<span style="margin-left:auto">${done}/${x.items.length}</span></div>
          ${x.items.map(i => { const d = msOf(i); return `<button class="ms-row${d ? " on" : ""}" data-act="ms-toggle" data-k="${msKey(i)}"><span class="ms-chk">${d ? "✓" : ""}</span><span class="grow">${esc(i)}${d ? `<small>${dayPrep(parseISO(d.date), "il")}${fmt(parseISO(d.date), { day: "numeric", month: "long" })}</small>` : ""}</span></button>`; }).join("")}
          ${(window.MILESTONE_GEAR || [])[xi] ? `<details class="ms-gear"${x === cur ? " open" : ""}><summary>🧰 Cosa può servire in questa fase</summary><ul>${MILESTONE_GEAR[xi].map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}
          ${WATCH_FLAGS[xi] ? `<details class="ms-watch"><summary>🩺 Quando parlarne con il pediatra</summary><ul>${WATCH_FLAGS[xi].map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}
          ${x === cur ? `<button class="link-btn small" data-act="set" data-k="playTab" data-v="giochi" style="margin-top:8px">🧸 Giochi per accompagnarlo in questa fase ›</button>` : ""}
        </div>`; }).join("")}
        <p class="small muted">Perdere capacità che aveva già è, a qualsiasi età, un motivo per sentire il pediatra.</p>`;
    } else if (ui.playTab === "libri") {
      body = viewBooks(m);
    } else {
      const list = tipsForAge(m);
      const first = pick(list, 0);
      const ordered = first ? [first].concat(list.filter(t => t !== first)) : list;
      body = !ordered.length ? `<div class="empty"><b>💡</b>Per questa età non ci sono ancora consigli: guarda i giochi e i libri.</div>` : ordered.map((t, i) => `<div class="card ${i === 0 ? "tint-yellow" : ""}"><div class="card-kicker">${i === 0 ? "💡 Oggi · " : ""}${esc(t.cat)}</div><p>${esc(t.t)}</p></div>`).join("");
    }
    return `
      <div class="hero" style="padding:16px 18px">
        <div class="hello">${name()} · ${ageText(age())}</div>
        <p class="small" style="margin:4px 0 0">Bastano pochi minuti al giorno: il gioco più bello per un bimbo sei tu, a terra con lui.</p>
      </div>
      <div class="segmented">${seg("giochi", "🧸 Giochi")}${seg("tappe", "🌱 Tappe")}${seg("consigli", "💡 Consigli")}${seg("libri", "📚 Libri")}</div>
      ${body}`;
  }

  function viewActivity(id) {
    const a = ACTIVITIES.find(x => x.id === id);
    if (!a) return `<div class="empty"><b>🤔</b>Gioco non trovato. <a href="#/giochi">Torna ai giochi</a></div>`;
    const ar = AREAS[a.area];
    const fav = favs["a:" + a.id];
    const isDone = done[a.id] === iso(today0());
    return `
      <div class="article-hero"><div class="emoji">${a.e}</div><h1>${esc(a.t)}</h1>
        <div><span class="tag ${ar.c}">${ar.e} ${ar.n}</span><span class="tag green">${a.min}-${a.max} mesi</span><span class="tag">⏱ ${esc(a.dur)}</span></div>
        <div class="btn-row" style="justify-content:center">
          <button class="btn ${isDone ? "ghost" : ""} small" data-act="done" data-id="${a.id}">${isDone ? "✅ Fatto oggi" : "✔️ Segna come fatto"}</button>
          <button class="btn ghost small" data-act="fav" data-id="a:${a.id}">${fav ? "❤️ Preferito" : "🤍 Preferito"}</button>
        </div></div>
      <div class="card"><h2>🧺 Cosa serve</h2><ul>${a.mat.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>
      <div class="card"><h2>🎈 Come si fa</h2><ol class="steps">${a.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol></div>
      <div class="card tint-blue"><div class="card-kicker">🌱 Perché fa bene</div><p>${esc(a.why)}</p></div>
      ${a.safe ? `<div class="card" style="background:var(--danger-soft);border-color:transparent"><div class="card-kicker">🛡️ Sicurezza</div><p>${esc(a.safe)}</p></div>` : ""}
      ${videoBlock("a:" + a.id, a.videos, a.t.replace(/[«»…]/g, "") + " gioco neonato")}`;
  }

  /* ---------------- Eventi ---------------- */
  const MONTHS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  function eventCard(ev) {
    const d = ev.start ? parseISO(ev.start) : null;
    let when = "";
    if (d) {
      when = fmt(d, { weekday: "long", day: "numeric", month: "long" });
      if (ev.end && ev.end !== ev.start) when = dayPrep(d, "dal") + fmt(d) + " " + dayPrep(parseISO(ev.end), "al") + fmt(parseISO(ev.end), { day: "numeric", month: "long", year: "numeric" });
      if (ev.time) when += " · " + esc(ev.time);
    } else when = esc(ev.when || "Data da confermare");
    const placeRaw = [ev.place, ev.town].filter(Boolean).join(", "), place = esc(placeRaw);
    return `<div class="card"><div class="ev">
      ${d ? dateBox(ev) : `<div class="datebox tbd">${ev.e || "📅"}</div>`}
      <div class="grow" style="min-width:0">
        <h3>${d ? (ev.e || "") + " " : ""}${esc(ev.t)}</h3>
        <div class="where">${when}${place ? "<br>📍 " + place : ""}${distKm(ev) != null ? " · " + kmLabel(distKm(ev)) : ""}</div>
        ${ev.age ? `<span class="tag green">👶 ${esc(ev.age)}</span>` : ""}${ev.mine ? `<span class="tag purple">Aggiunto da te</span>` : ""}${ev.status ? `<span class="tag ${ev.status === "confermato" ? "green" : "yellow"}">${esc(ev.status)}</span>` : ""}
        ${ev.desc ? `<p class="small" style="margin:8px 0 0">${esc(ev.desc)}</p>` : ""}
        <div class="btn-row">
          ${ev.link ? `<a class="btn ghost small" href="${esc(ev.link)}" target="_blank" rel="noopener">${ev.news ? "🗞️ Articolo" : "🔗 Sito"}</a>` : ""}
          ${(ev.q || place) && !ev.news ? `<a class="btn ghost small" href="${mapsUrl(ev.q || placeRaw)}" target="_blank" rel="noopener">🗺️ Mappa</a>` : ""}
          ${d ? `<button class="btn ghost small" data-act="ics" data-id="${esc(ev.id)}">📅 Calendario</button>` : ""}
          ${ev.mine ? `<button class="btn danger small" data-act="ev-del" data-id="${esc(ev.id)}">Elimina</button>` : ""}
        </div>
      </div></div></div>`;
  }

  function dateBox(ev) {
    if (isOngoing(ev)) return `<div class="datebox live"><b>●</b><small>in corso</small></div>`;
    const d = parseISO(ev.start);
    return `<div class="datebox"><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}${d.getFullYear() !== today0().getFullYear() ? " " + String(d.getFullYear()).slice(2) : ""}</small></div>`;
  }

  function eventMini(ev) {
    const d = parseISO(ev.start);
    const when = ev.end && ev.end !== ev.start ? "fino " + dayPrep(parseISO(ev.end), "al") + fmt(parseISO(ev.end)) : fmt(d, { weekday: "long" }) + (ev.time ? " · " + esc(ev.time) : "");
    return `<a class="card list-card" href="#/eventi">
      ${dateBox(ev)}
      <div class="grow"><h3>${esc(ev.t)}</h3><div class="meta">${when}${ev.town || ev.place ? " · 📍 " + esc(ev.town || ev.place) : ""}</div></div></a>`;
  }

  function placeCard(p) {
    return `<div class="card"><div class="row" style="align-items:flex-start">
      <div class="big-emoji">${p.e}</div>
      <div class="grow"><h3 style="margin:0 0 2px">${esc(p.t)}</h3>
        <div class="small muted">${esc(p.addr)}${distKm(p) != null ? " · " + kmLabel(distKm(p)) : ""}</div>
        <span class="tag">${esc(p.cat)}</span>
        <p class="small" style="margin:8px 0 0">${esc(p.desc)}</p>
        <div class="btn-row">
          ${p.tel ? `<a class="btn ghost small" href="tel:${p.tel.replace(/\s/g, "")}">📞 ${esc(p.tel)}</a>` : ""}
          <a class="btn ghost small" href="${mapsUrl(p.q || p.addr)}" target="_blank" rel="noopener">🗺️ Mappa</a>
          ${p.link ? `<a class="btn ghost small" href="${esc(p.link)}" target="_blank" rel="noopener">🔗 Sito</a>` : ""}
        </div></div></div></div>`;
  }

  function viewEvents() {
    const seg = (v, label) => `<button class="${ui.evTab === v ? "on" : ""}" data-act="set" data-k="evTab" data-v="${v}">${segLabel(label)}</button>`;
    const tabs = `<div class="segmented">${seg("prossimi", "📅 Prossimi")}${seg("luoghi", "📍 Luoghi")}${seg("fonti", "🔎 Fonti")}</div>`;
    const h = homeOf();
    if (!h) {
      const mine = upcomingEvents();
      return `${tabs}${homePrompt("Eventi, luoghi, servizi e azienda sanitaria della tua zona, in automatico.")}
        ${mine.length ? `<div class="section-title"><h2>I tuoi eventi</h2></div>${mine.map(eventCard).join("")}` : ""}
        <button class="btn ghost block" data-act="ev-add" style="margin-top:8px">➕ Aggiungi un evento</button>`;
    }
    const kmChips = `<div class="chips">${[[15, "Entro 15 km"], [30, "Entro 30 km"], [50, "Entro 50 km"], [0, "Tutti"]]
      .map(([v, l]) => `<button class="chip ${evKm === v ? "on" : ""}" data-act="set-km" data-v="${v}">${l}</button>`).join("")}</div>`;
    const homeLine = `<div class="home-line small">📍 Nella zona di <b>${esc(h.name)}</b> <button class="link-btn" data-act="home-open">Cambia comune</button></div>`;
    const month = today0().getMonth(), d = domainOf(h.site || "");
    const searches = [
      ["🎈", "Eventi per bambini questo weekend", googleUrl("eventi bambini " + h.name + " questo weekend")],
      d ? ["🏛️", "Eventi sul sito del Comune", googleUrl("site:" + d + " eventi")] : null,
      ["📚", "Letture per piccolissimi in biblioteca", googleUrl("biblioteca " + h.name + " letture bambini 0-3 anni")],
      ["🎭", "Teatro per famiglie", googleUrl("teatro per famiglie bambini " + (h.prov || h.name))],
      month >= 10 || month === 0 ? ["🎄", "Mercatini e Natale", googleUrl("mercatini di Natale bambini " + h.name)] : ["🌳", "Feste e sagre", googleUrl("feste sagre " + h.name)]
    ].filter(Boolean);
    const searchCard = `<div class="card"><div class="card-kicker">🔎 Cerca nella zona di ${esc(h.name)}</div>
      ${searches.map(([e, t, u]) => `<a class="food" href="${u}" target="_blank" rel="noopener"><span class="st">${e}</span><span class="grow">${esc(t)}</span><span class="muted">›</span></a>`).join("")}
      <p class="small muted" style="margin:8px 0 0">Quando trovi qualcosa di adatto, aggiungilo con «➕ Aggiungi un evento».</p></div>`;
    const local = isLocalArea(), updated = areaUpdated();
    let body = "";
    if (ui.evTab === "prossimi") {
      const up = upcomingEvents();
      const tbd = packList("events").filter(e => !e.start && withinKm(e) && !tbdOver(e, updated));
      const staleDays = updated ? daysBetween(parseISO(updated), today0()) : 0;
      body = `${homeLine}
        ${local ? kmChips : ""}
        ${local ? `<div class="note small">📌 Elenco curato della zona «${esc(nearPacks()[0].name)}», aggiornato ${dayPrep(parseISO(updated), "al")}${fmt(parseISO(updated), { day: "numeric", month: "long", year: "numeric" })}${staleDays > 30 ? ` (<b>più di un mese fa</b>)` : ""}. Prima di andare <b>controlla sempre date e orari sul sito dell'organizzatore</b>.</div>` : ""}
        ${up.length ? `<div class="section-title"><h2>In calendario</h2></div>${up.some(e => e.news) ? `<p class="small muted" style="margin:-4px 0 10px">🗞️ = trovato in automatico nelle notizie locali: la data è letta dal titolo, controlla i dettagli nell'articolo.</p>` : ""}${up.map(eventCard).join("")}` : (local ? `<div class="empty"><b>📅</b>Nessun evento in arrivo con data certa.</div>` : "")}
        ${tbd.length ? `<div class="section-title"><h2>In arrivo, date da confermare</h2></div>${tbd.map(eventCard).join("")}` : ""}
        ${feedCard()}
        <button class="btn ghost block" data-act="ev-add" style="margin:8px 0 14px">➕ Aggiungi un evento che hai trovato</button>
        ${searchCard}`;
    } else if (ui.evTab === "luoghi") {
      const places = packList("places").filter(withinKm).sort((a, b) => (distKm(a) || 0) - (distKm(b) || 0));
      const near = [
        ["🏥", "Pronto soccorso pediatrico", mapsUrl("pronto soccorso pediatrico vicino a " + h.name)],
        ["🏊", "Piscina con acquaticità neonatale", mapsUrl("piscina acquaticità neonatale vicino a " + h.name)],
        ["🛝", "Parchi giochi", mapsUrl("parco giochi " + h.name)],
        ["📚", "Biblioteca", mapsUrl("biblioteca " + h.name)],
        ["💊", "Farmacia di turno", googleUrl("farmacia di turno " + h.name)]
      ];
      body = `${homeLine}
        ${comuneCard()}
        ${aslCard()}
        <div class="card"><div class="card-kicker">🗺️ Vicino a te, sulla mappa</div>
          ${near.map(([e, t, u]) => `<a class="food" href="${u}" target="_blank" rel="noopener"><span class="st">${e}</span><span class="grow">${esc(t)}</span><span class="muted">›</span></a>`).join("")}</div>
        ${places.length ? `<div class="section-title"><h2>Luoghi consigliati</h2></div>${kmChips}${places.map(placeCard).join("")}` : ""}`;
    } else {
      const sources = packList("sources");
      body = `${homeLine}
        <div class="card"><h2>🔎 Dove trovare nuovi eventi</h2>
        <p class="small muted">Siti che pubblicano spesso iniziative per famiglie. Quando ne trovi una adatta, aggiungila con «➕» nella scheda Prossimi.</p>
        <ul>${h.site ? `<li><a href="${esc(h.site)}" target="_blank" rel="noopener">Sito del Comune di ${esc(h.name)}</a></li>` : ""}
          <li><a href="${googleUrl("eventi bambini " + h.name)}" target="_blank" rel="noopener">Eventi per bambini a ${esc(h.name)} (ricerca)</a></li>
          <li><a href="https://www.natiperleggere.it/" target="_blank" rel="noopener">Nati per Leggere</a></li>
          ${sources.map(s => `<li><a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.t)}</a></li>`).join("")}</ul></div>
        <div class="card tint-yellow small"><b>Consiglio:</b> chiedi in biblioteca e al consultorio se ci sono gruppi «mamme e bebè», letture per 0-3 anni o incontri sul massaggio neonatale. Spesso non sono pubblicizzati online.</div>`;
    }
    return tabs + body;
  }

  function icsFor(ev) {
    const d = s => s.replace(/-/g, "");
    const escI = s => String(s || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
    const endEx = iso(addDays(parseISO(ev.end || ev.start), 1));
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Piccoli Passi//IT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
      "UID:" + ev.id + "@piccolipassi", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + d(ev.start), "DTEND;VALUE=DATE:" + d(endEx),
      "SUMMARY:" + escI(ev.t), "LOCATION:" + escI([ev.place, ev.town].filter(Boolean).join(", ")),
      "DESCRIPTION:" + escI([ev.time, ev.desc, ev.link].filter(Boolean).join("\n")), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }

  function openAddEvent() {
    openSheet(`<h2>➕ Nuovo evento</h2>
      <form id="evForm">
        <label class="field"><span>Titolo</span><input type="text" name="t" required autofocus placeholder="Es. Letture per piccolissimi"></label>
        <label class="field"><span>Data</span><input type="date" name="start" required value="${iso(today0())}"></label>
        <label class="field"><span>Orario (facoltativo)</span><input type="text" name="time" placeholder="Es. 10:30"></label>
        <label class="field"><span>Luogo</span><input type="text" name="place" placeholder="Es. Biblioteca, Arzignano"></label>
        <label class="field"><span>Link (facoltativo)</span><input type="url" name="link" placeholder="https://"></label>
        <label class="field"><span>Note</span><textarea name="desc"></textarea></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }

  /* ---------------- Allergeni: percorso guidato ---------------- */
  const foodLast = e => (e.log && e.log.length ? e.log.reduce((a, b) => (a > b ? a : b)) : e.date);
  function allergenStatus(k) {
    const items = FOODS.filter(f => f.al === k && foods[f.id]);
    if (!items.length) return null;
    const first = items.map(f => foods[f.id].date).sort()[0];
    let lastFood = items[0].id, last = foodLast(foods[items[0].id]);
    items.forEach(f => { const l = foodLast(foods[f.id]); if (l > last) { last = l; lastFood = f.id; } });
    return { first, last, lastFood, days: daysBetween(parseISO(last), today0()), reaction: items.some(f => foods[f.id].r === "reaz") };
  }
  function allergenPlan() {
    const st = ALLERGEN_PLAN.map(p => Object.assign({}, p, { s: allergenStatus(p.k) }));
    const firsts = st.filter(p => p.s).map(p => p.s.first).sort();
    const waitUntil = firsts.length ? addDays(parseISO(firsts[firsts.length - 1]), 3) : null;
    return {
      st,
      next: st.find(p => !p.s),
      canNew: !waitUntil || waitUntil <= today0(),
      waitUntil,
      due: st.filter(p => p.s && !p.s.reaction && p.s.days >= 7).sort((a, b) => b.s.days - a.s.days),
      reactions: st.filter(p => p.s && p.s.reaction)
    };
  }
  function offerToday(id) {
    const t = iso(today0());
    const e = foods[id] || { date: t, r: "si", note: "", n: 0 };
    e.log = (e.log || [e.date]).filter(Boolean);
    if (!e.log.includes(t)) e.log.push(t);
    e.log = e.log.slice(-60);
    e.n = (e.n || 0) + 1;
    foods[id] = e; S.set("foods", foods);
  }
  const daysAgo = n => (n === 0 ? "oggi" : n === 1 ? "ieri" : n + " giorni fa");

  function allergenTodayCard() {
    if (ageM() < 6) return "";
    const p = allergenPlan();
    let body;
    if (p.reactions.length) body = `<b>⚠️ Reazione segnata con ${p.reactions.map(x => ALLERGENS[x.k].n).join(", ")}.</b> Sospendi e parlane con il pediatra prima di riproporlo.`;
    else if (p.due.length) body = `<b>Da riproporre:</b> ${p.due.map(x => `${ALLERGENS[x.k].e} ${ALLERGENS[x.k].n} (${daysAgo(x.s.days)})`).join(", ")}.`;
    else if (p.next && p.canNew) body = `<b>Oggi puoi introdurre:</b> ${ALLERGENS[p.next.k].e} ${ALLERGENS[p.next.k].n}. ${esc(p.next.how)}`;
    else if (p.next) body = `Prossimo allergene, ${ALLERGENS[p.next.k].e} ${ALLERGENS[p.next.k].n}, dal <b>${fmt(p.waitUntil, { weekday: "long", day: "numeric", month: "long" })}</b>.`;
    else body = "Tutti gli allergeni principali sono introdotti e offerti con regolarità. Bravissimi! 🎉";
    return `<a class="card tint-peach" href="#/allergeni"><div class="card-kicker">⚠️ Percorso allergeni</div><p class="small">${body}</p></a>`;
  }

  function viewAllergens() {
    const m = ageM();
    const p = allergenPlan();
    const a = age();
    const introduced = p.st.filter(x => x.s).length;
    const row = x => {
      const al = ALLERGENS[x.k];
      let status, tagc, btn = "";
      if (!x.s) { status = "Da introdurre"; tagc = ""; }
      else if (x.s.reaction) { status = "Reazione segnata: senti il pediatra"; tagc = "warn"; }
      else {
        status = "Ultima volta " + daysAgo(x.s.days);
        tagc = x.s.days >= 7 ? "peach" : x.s.days >= 4 ? "yellow" : "green";
        btn = `<button class="btn ghost small" data-act="al-offer" data-food="${x.s.lastFood}">✅ Offerto oggi</button>`;
      }
      return `<div class="card"><div class="row" style="align-items:flex-start"><div class="big-emoji">${al.e}</div>
        <div class="grow"><h3 style="margin:0">${al.n}</h3>
          <span class="tag ${tagc}">${status}</span>${x.s ? `<span class="tag">${dayPrep(parseISO(x.s.first), "dal")}${fmt(parseISO(x.s.first), { day: "numeric", month: "short" })}</span>` : ""}
          <p class="small" style="margin:6px 0 0">${esc(x.how)}${x.recipe ? ` <a href="#/ricetta/${x.recipe}">Ricetta ›</a>` : ""}</p>
          ${btn ? `<div class="btn-row">${btn}</div>` : ""}</div></div></div>`;
    };
    let nextCard = "";
    if (p.next) {
      const al = ALLERGEN_PLAN.find(x => x.k === p.next.k);
      const canAct = m >= 6 && p.canNew && !p.reactions.length;
      nextCard = `<div class="card tint-green"><div class="card-kicker">👉 Prossimo da introdurre</div>
        <h2 style="margin:0 0 6px">${ALLERGENS[al.k].e} ${ALLERGENS[al.k].n}</h2>
        <p class="small">${esc(al.how)}${al.recipe ? ` <a href="#/ricetta/${al.recipe}">Ricetta ›</a>` : ""}</p>
        ${m < 6 && a ? `<p class="small"><b>Quando inizierete lo svezzamento</b> (dopo ${dayPrep(a.six, "il")}${fmt(a.six)}, d'accordo con il pediatra).</p>` : ""}
        ${m >= 6 && !p.canNew ? `<p class="small">Aspetta fino a <b>${fmt(p.waitUntil, { weekday: "long", day: "numeric", month: "long" })}</b>: lascia 2-3 giorni tra un allergene nuovo e il successivo.</p>` : ""}
        ${canAct ? `<button class="btn" data-act="al-intro" data-food="${al.food}">🍽️ Segna: introdotto oggi</button>` : ""}</div>`;
    }
    return `
      <div class="article-hero"><div class="emoji">⚠️</div><h1>Percorso allergeni</h1>
        <p class="muted">${introduced}/${ALLERGEN_PLAN.length} introdotti · uno alla volta, poi regolarmente</p></div>
      ${p.reactions.length ? `<div class="card" style="background:var(--danger-soft);border-color:transparent"><b>⚠️ Reazione segnata</b> con ${p.reactions.map(x => ALLERGENS[x.k].n).join(", ")}. Non riproporlo e non introdurre altri allergeni finché non ne hai parlato con il pediatra.</div>` : ""}
      ${nextCard}
      ${p.due.length ? `<div class="card tint-yellow"><div class="card-kicker">🔁 Da riproporre questa settimana</div>
        <p class="small">Per mantenere la tolleranza, ogni allergene già introdotto andrebbe offerto 1-2 volte a settimana.</p>
        ${p.due.map(x => `<div class="row" style="margin-top:8px"><div class="grow">${ALLERGENS[x.k].e} <b>${ALLERGENS[x.k].n}</b> <span class="small muted">· ${daysAgo(x.s.days)}</span></div>
          <button class="btn ghost small" data-act="al-offer" data-food="${x.s.lastFood}">✅ Offerto oggi</button></div>`).join("")}</div>` : ""}
      <div class="section-title"><h2>Tutti gli allergeni</h2></div>
      ${p.st.map(row).join("")}
      <div class="card small">
        <b>Come funziona:</b> l'ordine è un suggerimento, potete cambiarlo con il pediatra. Il nuovo allergene si offre di mattina o a pranzo, in un giorno in cui il bimbo sta bene. Le date arrivano dai <a href="#/cibi">Cibi provati</a> e dal <a href="#/diario">Diario</a>.
        <a href="#/sezione/allergeni">Guida completa ›</a>
      </div>`;
  }

  /* ---------------- Salute: agenda, crescita, domande ---------------- */
  const P_Z = [[3, -1.881], [15, -1.036], [50, 0], [85, 1.036], [97, 1.881]];
  const METRICS = { weight: { n: "Peso", u: "kg", k: "w", dec: 2 }, length: { n: "Lunghezza", u: "cm", k: "l", dec: 1 }, head: { n: "Circonferenza della testa", u: "cm", k: "h", dec: 1 } };
  const sexKey = () => (settings && settings.sex === "f" ? "girls" : "boys");
  function lmsAt(metric, months) {
    if (months < 0 || months > 24) return null;
    const tab = GROWTH[sexKey()][metric];
    const i = Math.min(23, Math.floor(months)), f = months - i;
    return tab[i].map((v, j) => v + (tab[i + 1][j] - v) * f);
  }
  const zScore = (x, [L, M, S]) => (Math.abs(L) < 1e-6 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S));
  const valueAtZ = (z, [L, M, S]) => (Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L));
  function normCdf(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const p = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  const monthsAt = d => (settings && settings.birth ? daysBetween(parseISO(settings.birth), parseISO(d)) / 30.4375 : 0);
  function percentile(metric, date, value) {
    const lms = lmsAt(metric, monthsAt(date));
    if (!lms || !value) return null;
    const p = normCdf(zScore(value, lms)) * 100;
    return p < 1 ? "<1°" : p > 99 ? ">99°" : Math.round(p) + "°";
  }
  const num = (v, dec) => Number(v).toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: dec });

  function growthChart(metric) {
    const mt = METRICS[metric];
    const pts = growth.filter(g => g[mt.k]).map(g => ({ x: monthsAt(g.date), y: g[mt.k], g })).filter(p => p.x >= 0 && p.x <= 24).sort((a, b) => a.x - b.x);
    const maxX = Math.min(24, Math.max(12, Math.ceil(Math.max(ageM() + 1, ...pts.map(p => p.x)) / 3) * 3 + 3));
    const W = 340, H = 240, L = 34, R = 30, T = 20, B = 26;
    const curve = z => { const a = []; for (let x = 0; x <= maxX + 1e-9; x += 0.25) a.push([x, valueAtZ(z, lmsAt(metric, x))]); return a; };
    let yMin = valueAtZ(-2.4, lmsAt(metric, 0)), yMax = valueAtZ(2.4, lmsAt(metric, maxX));
    pts.forEach(p => { yMin = Math.min(yMin, p.y); yMax = Math.max(yMax, p.y); });
    const span = yMax - yMin, step = span > 30 ? 10 : span > 12 ? 5 : span > 6 ? 2 : 1;
    yMin = Math.floor(yMin / step) * step; yMax = Math.ceil(yMax / step) * step;
    const sx = x => L + (x / maxX) * (W - L - R), sy = y => T + (1 - (y - yMin) / (yMax - yMin)) * (H - T - B);
    const path = arr => arr.map((p, i) => (i ? "L" : "M") + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1)).join("");
    const band = (z1, z2) => path(curve(z1)) + path(curve(z2).reverse()).replace(/^M/, "L") + "Z";
    let grid = "";
    for (let y = yMin; y <= yMax + 1e-9; y += step) grid += `<line x1="${L}" x2="${W - R}" y1="${sy(y)}" y2="${sy(y)}" class="g-grid"/><text x="${L - 6}" y="${sy(y) + 3.5}" text-anchor="end" class="g-ax">${y}</text>`;
    for (let x = 0; x <= maxX; x += 3) grid += `<text x="${sx(x)}" y="${H - 8}" text-anchor="middle" class="g-ax">${x}</text>`;
    // etichette dei percentili a destra, distanziate per non sovrapporsi
    let prevY = -Infinity;
    const labels = P_Z.slice().reverse().map(([p, z]) => {
      const y = Math.max(sy(valueAtZ(z, lmsAt(metric, maxX))) + 3.5, prevY + 10);
      prevY = y;
      return `<text x="${W - R + 4}" y="${y}" class="g-ax">${p}°</text>`;
    }).join("");
    const line = pts.length > 1 ? `<path d="${path(pts.map(p => [p.x, p.y]))}" class="g-line"/>` : "";
    const dots = pts.map(p => {
      const pc = percentile(metric, p.g.date, p.y);
      const label = `${fmt(parseISO(p.g.date), { day: "numeric", month: "short" })} · ${num(p.y, mt.dec)} ${mt.u}${pc ? " · " + pc + " percentile" : ""}`;
      return `<g data-act="g-pt" data-label="${esc(label)}" style="cursor:pointer"><circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="13" fill="transparent"/><circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="4.5" class="g-dot"/><title>${esc(label)}</title></g>`;
    }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="g-chart" role="img" aria-label="${mt.n} rispetto ai percentili OMS">
      ${grid}
      <path d="${band(-1.881, 1.881)}" class="g-band"/><path d="${band(-1.036, 1.036)}" class="g-band2"/>
      <path d="${path(curve(0))}" class="g-p50"/>
      ${labels}${line}${dots}
      <text x="${L - 6}" y="${H - 8}" text-anchor="end" class="g-ax">mesi</text>
      <text x="${L - 6}" y="9" text-anchor="end" class="g-ax">${mt.u}</text>
    </svg>`;
  }

  function viewGrowth() {
    const metric = ui.gMetric;
    const mt = METRICS[metric];
    const sorted = growth.slice().sort((a, b) => b.date.localeCompare(a.date));
    const last = k => sorted.find(g => g[k]);
    const summary = Object.keys(METRICS).map(mk => {
      const m = METRICS[mk], g = last(m.k);
      return `<div class="stat"><small>${m.n === "Circonferenza della testa" ? "Testa" : m.n}</small><b>${g ? num(g[m.k], m.dec) + " " + m.u : "–"}</b><small>${g && percentile(mk, g.date, g[m.k]) ? percentile(mk, g.date, g[m.k]) + " perc." : ""}</small></div>`;
    }).join("");
    const chip = (k, v, l, cur) => `<button class="chip ${cur === v ? "on" : ""}" data-act="${k}" data-v="${v}">${l}</button>`;
    return `
      <div class="chips">${chip("set-sex", "m", "Maschio", settings.sex === "f" ? "f" : "m")}${chip("set-sex", "f", "Femmina", settings.sex === "f" ? "f" : "m")}
        <span class="small muted" style="align-self:center">curve OMS</span></div>
      <div class="stats">${summary}</div>
      <div class="chips">${Object.keys(METRICS).map(k => `<button class="chip ${metric === k ? "on" : ""}" data-act="set" data-k="gMetric" data-v="${k}">${k === "head" ? "Testa" : METRICS[k].n}</button>`).join("")}</div>
      <div class="card">
        <div class="card-kicker">📈 ${mt.n} di ${ofName()}</div>
        ${growthChart(metric)}
        <p class="small muted" style="margin:6px 0 0">Fascia chiara: dal 3° al 97° percentile OMS · fascia scura: dal 15° all'85° · linea tratteggiata: 50°. Tocca un punto per vedere il valore.</p>
      </div>
      ${ageM() >= 24 ? `<div class="note small">Le curve OMS di questa sezione arrivano a 24 mesi: le misure successive restano nella tabella, senza percentile.</div>` : ""}
      <button class="btn block" data-act="g-add">➕ Aggiungi misurazione</button>
      <div class="section-title"><h2>Misurazioni</h2></div>
      ${sorted.length ? `<div class="card" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>Data</th><th>Peso</th><th>Lungh.</th><th>Testa</th><th></th></tr></thead><tbody>
        ${sorted.map(g => `<tr><td>${fmt(parseISO(g.date), { day: "numeric", month: "short", year: "2-digit" })}</td>
          ${["weight", "length", "head"].map(k => { const v = g[METRICS[k].k]; return `<td>${v ? num(v, METRICS[k].dec) + `<br><small class="muted">${percentile(k, g.date, v) || ""}</small>` : "–"}</td>`; }).join("")}
          <td><button class="icon-btn" style="width:32px;height:32px;font-size:1rem" data-act="g-del" data-id="${g.id}" aria-label="Elimina">🗑️</button></td></tr>`).join("")}
      </tbody></table></div>` : `<div class="empty"><b>📏</b>Nessuna misurazione. Aggiungi quelle del libretto pediatrico o dell'ultima visita.</div>`}
      <p class="disclaimer">I percentili descrivono, non giudicano: conta soprattutto che la crescita segua la sua curva nel tempo. Le valutazioni le fa il pediatra.</p>`;
  }

  function openAddGrowth(date, id) {
    const g = (id && growth.find(x => x.id === id)) || {}, num = v => (v ? String(v).replace(".", ",") : "");
    openSheet(`<h2>📏 ${id ? "Modifica la misurazione" : "Nuova misurazione"}</h2>
      <form id="growthForm" data-id="${esc(id || "")}">
        <label class="field"><span>Data</span><input type="date" name="date" value="${esc(g.date || date || iso(today0()))}" max="${iso(today0())}" min="${esc(settings.birth)}" required></label>
        <label class="field"><span>Peso (kg)</span><input type="text" inputmode="decimal" name="w" placeholder="Es. 7,45" value="${num(g.w)}"></label>
        <label class="field"><span>Lunghezza (cm)</span><input type="text" inputmode="decimal" name="l" placeholder="Es. 66,5" value="${num(g.l)}"></label>
        <label class="field"><span>Circonferenza della testa (cm)</span><input type="text" inputmode="decimal" name="h" placeholder="Es. 43" value="${num(g.h)}"></label>
        <p class="small muted">Le misure finiscono anche nelle curve di crescita, in Salute.</p>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button>${id ? `<button class="btn danger" type="button" data-act="g-del" data-id="${esc(id)}">Elimina</button>` : ""}<button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }

  const APPT_TYPES = { visita: "🩺 Visita dal pediatra", vaccino: "💉 Vaccinazione", bilancio: "📋 Bilancio di salute", altro: "📌 Altro" };
  function familyAppts() {
    return kids.flatMap(k => (k.id === activeKid ? appts : raw.get("k." + k.id + ".appts", [])).map(ap => Object.assign({}, ap, { kid: k })));
  }
  function apptCard(ap) {
    const d = parseISO(ap.date);
    const other = ap.kid && ap.kid.id !== activeKid;
    return `<div class="card"><div class="ev">${dateBox({ start: ap.date })}
      <div class="grow" style="min-width:0">${ap.kid && kids.length > 1 ? `<span class="tag" style="color:#fff;background:${kidColor(ap.kid.id)}">${esc(ap.kid.name || "Bimbo")}</span>` : ""}<h3>${esc(ap.t || APPT_TYPES[ap.type] || "Appuntamento")}</h3>
        <div class="where">${fmt(d, { weekday: "long", day: "numeric", month: "long" })}${ap.time ? " · ore " + esc(ap.time) : ""}${ap.place ? "<br>📍 " + esc(ap.place) : ""}</div>
        ${ap.note ? `<p class="small" style="margin:6px 0 0">${esc(ap.note)}</p>` : ""}
        <div class="btn-row"><button class="btn ghost small" data-act="ap-ics" data-id="${ap.id}">📅 Calendario</button>${other ? "" : `<button class="btn danger small" data-act="ap-del" data-id="${ap.id}">Elimina</button>`}</div>
      </div></div></div>`;
  }

  function viewAgenda() {
    const a = age();
    const t = today0();
    const fam = ui.apptScope === "family" && kids.length > 1;
    const list = fam ? familyAppts() : appts.map(ap => Object.assign({}, ap, { kid: settings }));
    const upcoming = list.filter(x => parseISO(x.date) >= t).sort((x, y) => (x.date + (x.time || "")).localeCompare(y.date + (y.time || "")));
    const past = list.length - upcoming.length;
    const item = (id, title, x, detail) => {
      const due = a ? dueDate(x, a.birth) : null, dueM = x.m;
      const d = health[id];
      const soon = !d && due && daysBetween(t, due) <= 45 && daysBetween(t, due) >= (x.season ? -200 : -60);
      return `<label class="check"><input type="checkbox" data-act="h-toggle" data-id="${id}" ${d ? "checked" : ""}>
        <span class="grow"><span class="title">${esc(title)}</span>
        ${due ? `<span class="when">${x.season ? "Gratuito, da ottobre a marzo" : dueM < 72 ? "Intorno " + dayPrep(due, "al") + fmt(due, { day: "numeric", month: "long", year: "numeric" }) : "Verso i 6 anni"}</span>` : ""}
        ${d ? `<span class="tag green">fatto</span> <input type="date" class="h-date" data-h="${id}" value="${esc(d)}" max="${iso(t)}" ${settings.birth ? `min="${esc(settings.birth)}"` : ""} aria-label="Quando è stato fatto">` : soon ? (daysBetween(t, due) < 0 ? `<span class="tag yellow">da segnare</span>` : `<span class="tag peach">in arrivo</span>`) : ""}
        <span class="detail">${detail}</span></span></label>`;
    };
    // Le voci scadute da più di 2 mesi e non segnate finiscono in un gruppo chiuso
    const split = rows => {
      const old = rows.filter(r => a && !health[r.id] && !r.season && daysBetween(addMonths(a.birth, r.m), t) > 60);
      const cur = rows.filter(r => !old.includes(r));
      return cur.map(r => r.html).join("") + (old.length ? `<details class="group" style="box-shadow:none;margin:10px 0 0"><summary>Già passati, non segnati (${old.length})</summary><div style="padding:0 12px">${old.map(r => r.html).join("")}</div></details>` : "");
    };
    return `
      <button class="btn block" data-act="ap-add">➕ Aggiungi appuntamento</button>
      <div class="section-title"><h2>Prossimi appuntamenti</h2></div>
      ${kids.length > 1 ? `<div class="chips"><button class="chip ${fam ? "" : "on"}" data-act="set" data-k="apptScope" data-v="kid">Solo ${nameMid()}</button><button class="chip ${fam ? "on" : ""}" data-act="set" data-k="apptScope" data-v="family">👨‍👩‍👧‍👦 Tutta la famiglia</button></div>` : ""}
      ${upcoming.map(apptCard).join("") || `<div class="card small muted">Nessun appuntamento. Aggiungi visite e vaccinazioni: con «📅 Calendario» finiscono nel calendario del telefono, con il promemoria il giorno prima.</div>`}
      ${past ? `<p class="small muted">${plural(past, "appuntamento passato", "appuntamenti passati")} (eliminali quando vuoi).</p>${list.filter(x => parseISO(x.date) < t).map(apptCard).join("")}` : ""}
      <div class="section-title"><h2>📋 Bilanci di salute</h2></div>
      <div class="card">${split(CHECKUPS.map(c => ({ id: "c:" + c.id, m: c.m, html: item("c:" + c.id, c.t, c, esc(c.d)) })))}
        <p class="small muted" style="margin:10px 0 0">Età indicative: il calendario preciso lo concordi con il pediatra. Spunta quando l'avete fatto.</p></div>
      <div class="section-title"><h2>💉 Vaccinazioni</h2></div>
      <div class="card">${split(vaccineList(a).map(v => ({ id: "v:" + v.id, m: v.m, season: v.season, html: item("v:" + v.id, v.t, v, v.items.map(esc).join(" · ")) })))}
        <p class="small muted" style="margin:10px 0 0">Calendario indicativo nazionale. ${myAsl() && myAsl().certain ? "L'" + esc(myAsl().name) : "La vostra azienda sanitaria"} vi manda la lettera di invito con data e ora: quando arriva, aggiungila come appuntamento. Per dubbi chiedi al pediatra o al servizio vaccinazioni.</p></div>`;
  }

  function openAddAppt() {
    openSheet(`<h2>➕ Nuovo appuntamento</h2>
      <form id="apptForm">
        <label class="field"><span>Tipo</span><select name="type">${Object.keys(APPT_TYPES).map(k => `<option value="${k}">${APPT_TYPES[k]}</option>`).join("")}</select></label>
        <label class="field"><span>Titolo (facoltativo)</span><input type="text" name="t" placeholder="Es. Bilancio dei 6 mesi"></label>
        <label class="field"><span>Data</span><input type="date" name="date" value="${iso(today0())}" required></label>
        <label class="field"><span>Ora</span><input type="time" name="time"></label>
        <label class="field"><span>Luogo</span><input type="text" name="place" placeholder="Es. Studio pediatrico, ambulatorio vaccinale"></label>
        <label class="field"><span>Note</span><textarea name="note" placeholder="Es. portare il libretto"></textarea></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }

  function icsAppt(ap) {
    const escI = s => String(s || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
    const d = ap.date.replace(/-/g, "");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    let when;
    if (ap.time) {
      const [h, mi] = ap.time.split(":").map(Number);
      const end = new Date(2000, 0, 1, h + 1, mi);
      const hm = (x, y) => String(x).padStart(2, "0") + String(y).padStart(2, "0") + "00";
      when = ["DTSTART:" + d + "T" + hm(h, mi), "DTEND:" + d + "T" + (h >= 23 ? "235900" : hm(end.getHours(), end.getMinutes()))];
    } else when = ["DTSTART;VALUE=DATE:" + d, "DTEND;VALUE=DATE:" + iso(addDays(parseISO(ap.date), 1)).replace(/-/g, "")];
    const title = ap.t || (APPT_TYPES[ap.type] || "Appuntamento").replace(/^\S+\s/, "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Piccoli Passi//IT", "BEGIN:VEVENT", "UID:" + ap.id + "@piccolipassi", "DTSTAMP:" + stamp]
      .concat(when, ["SUMMARY:" + escI(title), "LOCATION:" + escI(ap.place), "DESCRIPTION:" + escI(ap.note),
        "BEGIN:VALARM", "TRIGGER:" + (ap.time ? "-P1D" : "-PT15H"), "ACTION:DISPLAY", "DESCRIPTION:" + escI("Domani: " + title), "END:VALARM", "END:VEVENT", "END:VCALENDAR"]).join("\r\n");
  }

  function viewQuestions() {
    const m = ageM();
    const ideas = QUESTION_IDEAS.filter(q => q.min <= m && q.max >= m && !questions.some(x => x.q === q.q));
    const open = questions.filter(q => !q.done), closed = questions.filter(q => q.done);
    const row = q => `<div class="check"><input type="checkbox" data-act="q-toggle" data-id="${q.id}" ${q.done ? "checked" : ""} aria-label="Fatta">
      <span class="grow" ${q.done ? 'style="text-decoration:line-through;opacity:.6"' : ""}>${esc(q.q)}</span>
      <button class="icon-btn" style="width:32px;height:32px;font-size:1rem" data-act="q-del" data-id="${q.id}" aria-label="Elimina">✕</button></div>`;
    return `
      <form class="card" id="qForm"><div class="card-kicker">❓ Domande per la prossima visita</div>
        <div class="row"><input type="text" name="q" placeholder="Scrivi una domanda…" class="grow" required><button class="btn" type="submit">Aggiungi</button></div></form>
      ${open.length ? `<div class="card">${open.map(row).join("")}</div>` : `<p class="small muted center">Segna qui i dubbi man mano che vengono: alla visita non dimenticherai niente.</p>`}
      ${ideas.length ? `<div class="section-title"><h2>💡 Idee per questa età</h2></div><div class="card">${ideas.map(q => `<button class="food" data-act="q-add" data-q="${esc(q.q)}"><span class="st">➕</span><span class="grow">${esc(q.q)}</span></button>`).join("")}</div>` : ""}
      ${closed.length ? `<div class="section-title"><h2>Già chieste</h2></div><div class="card">${closed.map(row).join("")}</div>` : ""}`;
  }

  function viewHealth() {
    const seg = (v, label) => `<button class="${ui.healthTab === v ? "on" : ""}" data-act="set" data-k="healthTab" data-v="${v}">${segLabel(label)}</button>`;
    const body = ui.healthTab === "crescita" ? viewGrowth() : ui.healthTab === "domande" ? viewQuestions() : ui.healthTab === "cura" ? viewCare() : ui.healthTab === "promemoria" ? viewReminders() : viewAgenda() + aslCard();
    return `<a class="card list-card" href="#/emergenze" style="background:var(--danger-soft);border-color:transparent">
        <div class="big-emoji">🆘</div><div class="grow"><h3>Emergenze</h3><div class="meta">Numeri utili, soffocamento, febbre, pronto soccorso</div></div><span class="muted">›</span></a>
      <div class="segmented">${seg("agenda", "📅 Agenda")}${seg("promemoria", "🔔 Promemoria")}${seg("crescita", "📈 Crescita")}${seg("domande", "❓ Domande")}${seg("cura", "🧴 Cure")}</div>${body}`;
  }

  /* ---------------- Emergenze ---------------- */
  function viewEmergency() {
    const callBtn = (t, sub, tel, show, e, main) => `<a class="card call ${main ? "sos" : ""}" href="tel:${esc(String(tel).replace(/[^\d+]/g, ""))}">
      <div class="big-emoji">${e}</div><div class="grow" style="min-width:0"><h3>${esc(t)}</h3>${sub ? `<div class="meta">${esc(sub)}</div>` : ""}<span class="num">${esc(show || tel)}</span></div>
      <span class="dial" aria-hidden="true">📞</span></a>`;
    const c = contacts;
    return `
      ${EMERGENCY_NUMBERS.filter(n => n.main).map(n => callBtn(n.t, n.sub, n.tel, n.show, n.e, true)).join("")}
      ${c.pedTel ? callBtn("Pediatra" + (c.pedName ? " – " + c.pedName : ""), "Il vostro pediatra", c.pedTel, c.pedTel, "🩺") : ""}
      ${c.gmTel ? callBtn("Guardia medica", "Notte, weekend e festivi", c.gmTel, c.gmTel, "🌙") : ""}
      ${c.otherTel ? callBtn(c.otherName || "Altro contatto", "", c.otherTel, c.otherTel, "👵") : ""}
      ${isRO() ? [["p1Name", "p1Tel"], ["p2Name", "p2Tel"]].map(([a, b]) => (c[b] ? callBtn(c[a] || "Genitore", "", c[b], c[b], "👨‍👩‍👧") : "")).join("") : ""}
      ${EMERGENCY_NUMBERS.filter(n => !n.main).map(n => callBtn(n.t, n.sub, n.tel, n.show, n.e)).join("")}
      <details class="group" ${c.pedTel ? "" : "open"}><summary>✏️ ${c.pedTel ? "Modifica i vostri numeri" : "Aggiungi pediatra e guardia medica"}</summary>
        <form id="contactsForm" style="padding:0 16px 16px">
          <label class="field"><span>Nome del pediatra</span><input type="text" name="pedName" value="${esc(c.pedName || "")}"></label>
          <label class="field"><span>Telefono del pediatra</span><input type="tel" name="pedTel" value="${esc(c.pedTel || "")}"></label>
          <label class="field"><span>Guardia medica (continuità assistenziale)</span><input type="tel" name="gmTel" value="${esc(c.gmTel || "")}">
            <small class="muted" style="font-weight:400">Il numero dipende dalla zona: ${homeOf() ? `<a href="${googleUrl("guardia medica " + homeOf().name + " numero telefono")}" target="_blank" rel="noopener">cercalo per ${esc(homeOf().name)}</a> (${esc(myAsl().name)})` : "imposta il tuo comune per cercarlo"} o chiedilo al pediatra.</small></label>
          <label class="field"><span>Altro contatto (es. nonni)</span><input type="text" name="otherName" value="${esc(c.otherName || "")}" placeholder="Nome"></label>
          <label class="field"><input type="tel" name="otherTel" value="${esc(c.otherTel || "")}" placeholder="Telefono"></label>
          <button class="btn" type="submit">Salva</button>
        </form></details>
      <div class="section-title"><h2>🏥 Pronto soccorso vicini</h2></div>
      ${packList("hospitals").filter(h => (distKm(h) ?? 0) <= 40).map(h => `<a class="card list-card" href="${mapsUrl(h.q)}" target="_blank" rel="noopener"><div class="big-emoji">🏥</div><div class="grow"><h3>${esc(h.t)}</h3><div class="meta">${kmLabel(distKm(h))} · apri nelle mappe</div></div><span class="muted">›</span></a>`).join("")}
      <a class="card list-card" href="${mapsUrl("pronto soccorso pediatrico vicino a " + homeWhere())}" target="_blank" rel="noopener"><div class="big-emoji">🗺️</div><div class="grow"><h3>Il pronto soccorso più vicino</h3><div class="meta">${homeOf() ? "Cerca sulla mappa nella zona di " + esc(homeOf().name) : "Cerca sulla mappa vicino a te"}</div></div><span class="muted">›</span></a>
      <div class="section-title"><h2>📖 Cosa fare</h2></div>
      ${videoBlock("emergenze", EMERGENCY_VIDEOS, "disostruzione pediatrica lattante croce rossa")}
      ${EMERGENCY_GUIDE.map((g, i) => `<details class="group" ${i === 0 ? "open" : ""}><summary>${g.e} ${esc(g.t)}</summary><div class="prose" style="padding:0 16px 14px">${g.html}</div></details>`).join("")}
      <div class="note small">Queste indicazioni sono un promemoria e <b>non sostituiscono un corso di disostruzione e rianimazione pediatrica</b>: fatelo, anche con i nonni. In caso di dubbio chiama sempre il <b>118</b>.</div>`;
  }

  /* ---------------- Libri e filastrocche ---------------- */
  function viewBooks(m) {
    const now = BOOKS.filter(b => b.min <= m && b.max >= m), later = BOOKS.filter(b => b.min > m);
    const bookCard = b => `<div class="card"><h3 style="margin:0">📘 ${esc(b.t)}</h3><div class="small muted">${esc(b.a)} · ${b.min}-${b.max} mesi</div><p class="small" style="margin:6px 0 0">${esc(b.d)}</p></div>`;
    const rhymes = RHYMES.filter(r => r.min <= Math.max(m, 0) + 6);
    return `<div class="note small">📚 Leggere ad alta voce ogni giorno, anche pochi minuti, fa bene al linguaggio e al legame tra voi. In biblioteca trovate questi libri e molti altri: la tessera è gratuita anche per lui.</div>
      <div class="section-title"><h2>Libri per questa età</h2></div>${now.map(bookCard).join("") || `<p class="small muted">Nessun libro in elenco per questa età.</p>`}
      ${later.length ? `<details class="group"><summary>Per più avanti (${later.length})</summary><div style="padding:0 12px 4px">${later.map(bookCard).join("")}</div></details>` : ""}
      <div class="section-title"><h2>📖 Per mamma e papà</h2></div>
      <p class="small muted" style="margin-top:-4px">Letture consigliate su pappa, sonno, sviluppo ed educazione. Si trovano in biblioteca o in libreria; prendile come spunti, non come regole.</p>
      ${(window.PARENT_BOOKS || []).map(g => `<details class="group"><summary>${esc(g.cat)} <span class="small muted" style="margin-left:auto;margin-right:8px">${g.items.length}</span></summary><div style="padding:0 16px 8px">${g.items.map(b => `<div class="pb-row"><b>${esc(b.t)}</b><div class="small muted">${esc(b.a)}</div><p class="small" style="margin:4px 0 0">${esc(b.d)}</p><a class="small" href="https://www.google.com/search?q=${encodeURIComponent(b.t + " " + b.a + " libro")}" target="_blank" rel="noopener">Cerca il libro ›</a></div>`).join("")}</div></details>`).join("")}
      <div class="section-title"><h2>🎵 Filastrocche e ninne nanne</h2></div>
      ${rhymes.map(r => `<details class="group"><summary>${esc(r.t)} <span class="small muted" style="margin-left:auto;margin-right:8px">${r.min}+ mesi</span></summary>
        <div style="padding:0 16px 14px"><p class="rhyme">${esc(r.txt)}</p><p class="small muted" style="margin:0">👐 ${esc(r.g)}</p></div></details>`).join("")}`;
  }

  /* ---------------- Mese per mese ---------------- */
  const monthEntry = m => MONTH_GUIDE.find(e => m >= e.m && m <= e.to) || MONTH_GUIDE[MONTH_GUIDE.length - 1];
  // Peso e lunghezza del mese: l'ultima misura del bimbo se recente, altrimenti la mediana OMS per età e sesso
  function monthStats(e, isCur) {
    const g = (window.GROWTH || {})[settings && settings.sex === "f" ? "girls" : "boys"] || {}, mo = Math.min(24, e.m);
    const med = k => (g[k] && g[k][mo] ? g[k][mo][1] : null);
    let w = med("weight"), l = med("length"), src = "valori medi OMS " + (mo ? "a " + plural(mo, "mese", "mesi") : "alla nascita");
    if (isCur) {
      const last = growth.slice().sort((x, y) => y.date.localeCompare(x.date));
      const lw = last.find(x => x.w), ll = last.find(x => x.l), recent = x => x && daysBetween(parseISO(x.date), today0()) <= 45;
      if (recent(lw) || recent(ll)) { if (recent(lw)) w = lw.w; if (recent(ll)) l = ll.l; const who = settings.name || "tuo figlio"; src = recent(lw) && recent(ll) ? "le misure di " + who : (recent(lw) ? "peso" : "lunghezza") + " di " + who + ", il resto è la media OMS"; }
    }
    const num = (v, d) => (v == null ? "–" : v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }));
    return { w: num(w, w != null && w < 10 ? 2 : 1), l: num(l, 1), src };
  }
  function viewMonth(id) {
    const m = ageM();
    const cur = monthEntry(m);
    const idx = id != null && id !== "" ? Math.max(0, Math.min(MONTH_GUIDE.length - 1, Math.floor(Number(id)) || 0)) : MONTH_GUIDE.indexOf(cur);
    const e = MONTH_GUIDE[idx], isCur = e === cur;
    const prev = MONTH_GUIDE[idx - 1], next = MONTH_GUIDE[idx + 1];
    const st = monthStats(e, isCur);
    const label = x => (x.m === x.to ? String(x.m) : x.m + "-" + x.to);
    const acts = activitiesForAge(e.m).slice(0, 8);
    return `
      <nav class="mt-tabs" id="monthChips" aria-label="Mesi">${MONTH_GUIDE.map((x, i) => `<a class="${i === idx ? "on" : ""}${x === cur ? " cur" : ""}" href="#/mese/${i}"><b>${label(x)}</b>${i === idx ? `<small>${x.to === 1 && x.m === 1 ? "MESE" : "MESI"}</small>` : ""}</a>`).join("")}</nav>
      <div class="mt-tiles">
        <div class="mt-img">${window.babyArt ? babyArt(e.m) : ""}</div>
        <button class="mt-stats" data-act="go-growth" aria-label="Apri le curve di crescita">
          <span class="mt-arrow">›</span>
          <span class="mt-v">${st.w}<small> kg</small></span><span class="mt-k">Peso</span>
          <span class="mt-v">${st.l}<small> cm</small></span><span class="mt-k">Lunghezza</span>
          <span class="mt-src">${esc(st.src)}</span>
        </button>
      </div>
      <h1 class="mt-title">${e.m === 0 ? "Il primo mese di vita" : esc(e.t) + " di vita"}</h1>
      ${isCur && m <= e.to ? `<span class="tag purple">📍 L'età di ${ofName()}</span>` : ""}
      <p class="mt-intro">${esc(e.intro)}</p>
      ${e.items.map(it => `<h3 class="mt-h">${it.e} ${esc(it.t)}</h3>
        <p class="mt-p"><b>Cosa aspettarsi.</b> ${esc(it.expect)}</p>
        <p class="mt-p"><b>Come affrontarlo.</b> ${esc(it.how)}</p>`).join("")}
      <h3 class="mt-h">Nota finale</h3>
      <p class="mt-p">Sono tendenze medie: ogni bambino ha i suoi tempi, e qualche settimana di anticipo o di ritardo è normale. Per qualsiasi dubbio sul sonno, la crescita o lo sviluppo, parlane con il pediatra.</p>
      ${acts.length ? `<h2 class="mt-h2">I giochi di questo mese</h2>
        <div class="mt-acts">${acts.map(x => `<a href="#/attivita/${x.id}"><span class="mt-ae">${x.e}</span><b>${esc(x.t)}</b><small>${esc(x.dur)}</small></a>`).join("")}</div>` : ""}
      <div class="btn-row" style="justify-content:space-between">
        ${prev ? `<a class="btn ghost small" href="#/mese/${idx - 1}">‹ ${esc(prev.t)}</a>` : "<span></span>"}
        ${next ? `<a class="btn ghost small" href="#/mese/${idx + 1}">${esc(next.t)} ›</a>` : ""}
      </div>`;
  }

  /* ---------------- Foto delle ricette (salvate sul telefono) ---------------- */
  const PhotoDB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const rq = indexedDB.open("piccoli-passi", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("photos");
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const t = db.transaction("photos", mode);
      const rq = fn(t.objectStore("photos"));
      t.oncomplete = () => res(rq && rq.result);
      t.onerror = () => rej(t.error);
    }));
    return { get: k => tx("readonly", st => st.get(k)), set: (k, v) => tx("readwrite", st => st.put(v, k)), del: k => tx("readwrite", st => st.delete(k)), clear: () => tx("readwrite", st => st.clear()) };
  })();
  let photoUrls = [];
  function hydratePhotos() {
    photoUrls.forEach(u => URL.revokeObjectURL(u)); photoUrls = [];
    app.querySelectorAll("[data-photo]").forEach(fig => {
      const key = fig.dataset.photo;
      PhotoDB.get(key).then(blob => {
        if (!blob || !fig.isConnected) return;
        const url = URL.createObjectURL(blob); photoUrls.push(url);
        fig.innerHTML = `<img src="${url}" alt="La vostra foto del piatto">`;
        fig.parentElement.classList.add("has-photo");
        const cap = app.querySelector(`[data-photo-cap="${key}"]`); if (cap) cap.textContent = "La vostra foto";
        const del = app.querySelector(`[data-act="photo-del"][data-key="${key}"]`); if (del) del.hidden = false;
      }).catch(() => { /* foto non disponibili */ });
    });
  }
  function resizeImage(file, max) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("foto")); };
      img.src = url;
    });
  }

  /* ---------------- Video (YouTube) ---------------- */
  // Estrae l'id di 11 caratteri da un link YouTube (watch, youtu.be, shorts, embed, live)
  function ytId(url) {
    const m = String(url || "").trim().match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/);
    return m ? m[1] : /^[\w-]{11}$/.test(String(url || "").trim()) ? String(url).trim() : null;
  }
  const ytSearch = q => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  function videoBlock(key, curated, query) {
    const mine = videos[key] || [];
    const row = (v, own) => `<div class="vid-row">
      <button class="vid-thumb" data-act="play" data-id="${esc(v.id)}" data-t="${esc(v.t || "")}" aria-label="Guarda ${esc(v.t || "il video")}">
        <img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt="" loading="lazy"><span class="vid-play">▶</span></button>
      <div class="grow" style="min-width:0"><b class="small">${esc(v.t || "Video")}</b>${v.src ? `<div class="small muted">${esc(v.src)}</div>` : own ? `<div class="small muted">Aggiunto da te</div>` : ""}
        ${own ? `<button class="btn ghost small" style="margin-top:6px" data-act="vid-del" data-key="${esc(key)}" data-id="${esc(v.id)}">Rimuovi</button>` : ""}</div></div>`;
    return `<div class="card"><div class="card-kicker">🎬 Video</div>
      ${(curated || []).map(v => row(v, false)).join("")}${mine.map(v => row(v, true)).join("")}
      ${!(curated || []).length && !mine.length ? `<p class="small muted">Ancora nessun video. Cercane uno su YouTube e aggiungilo qui: poi lo guardi direttamente nell'app.</p>` : ""}
      <div class="btn-row">
        ${query ? `<a class="btn ghost small" href="${ytSearch(query)}" target="_blank" rel="noopener">🔎 Cerca su YouTube</a>` : ""}
        <button class="btn ghost small" data-act="vid-add" data-key="${esc(key)}">➕ Aggiungi un video</button>
      </div>
      ${(curated || []).length ? `<p class="small muted" style="margin:8px 0 0">I video sono di autori esterni: non sostituiscono i consigli del pediatra.</p>` : ""}</div>`;
  }
  function openVideo(id, title) {
    openSheet(`<h2 style="font-size:1rem">${esc(title || "Video")}</h2>
      <div class="vid-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?rel=0&playsinline=1&modestbranding=1" title="${esc(title || "Video")}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>
      <p class="small muted">Serve la connessione a internet. Se il video non parte, alcuni autori non permettono di vederlo fuori da YouTube:</p>
      <div class="btn-row"><a class="btn ghost" href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">▶️ Apri in YouTube</a><button class="btn" data-act="close" style="flex:1">Chiudi</button></div>`);
  }
  function openAddVideo(key) {
    openSheet(`<h2>➕ Aggiungi un video</h2>
      <form id="videoForm" data-key="${esc(key)}">
        <label class="field"><span>Link del video YouTube</span><input type="text" inputmode="url" autocapitalize="off" autocorrect="off" name="url" required autofocus placeholder="https://youtu.be/…"></label>
        <label class="field"><span>Titolo (facoltativo)</span><input type="text" name="t" placeholder="Es. Pancake di banana"></label>
        <p class="small muted">Su YouTube tocca <b>Condividi → Copia link</b> e incollalo qui.</p>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Salva</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }

  function viewCare() {
    return `<p class="small muted">Piccole cure di tutti i giorni, spiegate passo passo.</p>
      ${CARE_GUIDES.map(g => `<details class="group"${ui.careOpen === g.id ? " open" : ""} data-care="${g.id}"><summary><span>${g.e} ${esc(g.t)}<br><span class="small muted" style="font-weight:500">${esc(g.sub)}</span></span></summary>
        <div style="padding:0 16px 14px"><div class="prose">${g.html}</div>${videoBlock("care:" + g.id, g.videos, g.q)}</div></details>`).join("")}`;
  }

  /* ---------------- Strumenti: tante piccole cose utili ogni giorno ---------------- */
  const oa = () => (settings && settings.sex === "f" ? "a" : "o");   // sveglio / sveglia
  const toolRow = (href, e, t, sub, tag) => `<a class="card list-card" href="${href}"><div class="big-emoji">${e}</div><div class="grow"><h3>${t}</h3><div class="meta">${sub}</div>${tag ? `<span class="tag green">${tag}</span>` : ""}</div><span class="muted">›</span></a>`;
  function viewTools(id) {
    if (id === "dentini") return viewTeeth();
    if (id === "liste") return viewLists();
    if (/^lista-/.test(id || "")) return viewList(id.slice(6));
    if (id === "rumore") return viewNoise();
    if (id === "aiuti") return viewAids();
    if (id === "pediatra") return viewPedDoc();
    if (id === "scheda") return viewCareDoc();
    const nT = teethOut().length, casa = listCount(CHECKLISTS[0]);
    return `
      <a class="search as-link" href="#/cerca">🔎 Cerca in tutta l'app</a>
      <div class="section-title"><h2>Ogni giorno</h2></div>
      ${toolRow("#/posso", "🤔", "Può mangiarlo?", "Miele, uva, prosciutto, gelato…: da che età e come darli")}
      ${toolRow("#/strumenti/rumore", "🎵", "Rumore bianco", "Suoni per la nanna, con spegnimento automatico", noise ? "in funzione" : "")}
      ${toolRow("#/strumenti/dentini", "🦷", "Dentini", nT ? plural(nT, "dentino spuntato", "dentini spuntati") + " su 20" : "Segna quando spuntano e scopri quali arrivano")}
      <div class="section-title"><h2>Da stampare o mandare</h2></div>
      ${toolRow("#/strumenti/scheda", "👵", "Scheda per chi lo tiene", "Per nonni, nido e baby-sitter: numeri, cibi, nanna, abitudini")}
      ${toolRow("#/strumenti/pediatra", "🩺", "Riepilogo per il pediatra", "Crescita, pappe, sonno, febbre e domande in un PDF")}
      ${toolRow("#/settimana", "🗓️", "Menu della settimana", "Con ricette e lista della spesa, dal pulsante «Menu in PDF»")}
      <div class="section-title"><h2>Per organizzarsi</h2></div>
      ${toolRow("#/strumenti/liste", "✅", "Casa sicura e liste pronte", "Borsa, weekend, nido, armadietto dei medicinali", casa.n ? "Casa sicura: " + casa.n + "/" + casa.tot : "")}
      ${toolRow("#/strumenti/aiuti", "🏛️", "Scadenze e aiuti", "ISEE, assegno unico, bonus nido, congedi, documenti")}`;
  }

  /* --- Può mangiarlo? --- */
  const fromTxt = n => (n >= 120 ? "non da piccoli" : n < 24 ? "dai " + n + " mesi" : "dai " + n / 12 + " anni");
  const CE_TXT = { si: ["✅", "Sì", "green"], cau: ["🟡", "Con attenzione", "yellow"], no: ["⛔", "Non ancora", "warn"] };
  const canEat = (f, m) => (m < f.from ? "no" : f.lim ? "cau" : "si");
  function viewCanEat() {
    const m = ageM(), q = normTxt(ui.ceQ || ""), sel = ui.ceF || "tutti";
    const all = CAN_EAT.map(f => ({ f, v: canEat(f, m) })), list = all.filter(x => (sel === "tutti" || x.v === sel) && (!q || normTxt(x.f.n).includes(q)));
    const chip = (v, l) => `<button class="chip ${sel === v ? "on" : ""}" data-act="set" data-k="ceF" data-v="${v}">${l}</button>`;
    const row = ({ f, v }) => {
      const fd = f.id && foodById(f.id), tried = f.id && foods[f.id];
      return `<details class="ce"${q && list.length < 3 ? " open" : ""}><summary><span class="st">${f.e}</span><span class="grow"><b>${esc(f.n)}</b>${v === "no" ? `<small>${fromTxt(f.from)}</small>` : ""}</span><span class="tag ${CE_TXT[v][2]}">${CE_TXT[v][0]} ${CE_TXT[v][1]}</span></summary>
        <div class="ce-body"><p><b>${v === "no" ? "Quando e come:" : "Come darlo:"}</b> ${esc(f.how)}</p>${f.why ? `<p class="muted">${esc(f.why)}</p>` : ""}${fd && fd.id && v !== "no" && ageM() >= 6 ? `<p>🗓️ ${freqNote(fd.id)}</p>` : ""}
          ${fd && fd.al ? `<span class="tag al">${ALLERGENS[fd.al].e} allergene: ${esc(ALLERGENS[fd.al].n.toLowerCase())}</span>` : ""}
          ${tried ? `<span class="tag ${tried.r === "reaz" ? "warn" : "green"}">${tried.r === "reaz" ? "⚠️ segnata una reazione: senti il pediatra" : "già provato " + dayPrep(parseISO(tried.date), "il") + fmt(parseISO(tried.date), { day: "numeric", month: "short" })}</span>` : fd && fd.id && v !== "no" ? `<button class="btn ghost small" data-act="food" data-id="${esc(f.id)}">Segna il primo assaggio</button>` : ""}</div></details>`;
    };
    return `
      <input class="search" type="search" placeholder="Miele, uva, prosciutto…" value="${esc(ui.ceQ || "")}" data-input="ceQ" aria-label="Cerca un alimento">
      <div class="chips">${chip("tutti", "Tutti")}${chip("si", "✅ Sì")}${chip("cau", "🟡 Con attenzione")}${chip("no", "⛔ Non ancora")}</div>
      <p class="small muted">Risposte per ${settings.name ? esc(settings.name) + ", che ha " + plural(m, "mese", "mesi") : "un bimbo di " + plural(m, "mese", "mesi")}. Tocca un alimento per sapere come darlo.</p>
      ${m >= 6 && m < 12 ? `<details class="group"><summary>🍼 E il latte? Quanto e fino a quando</summary><div class="prose" style="padding:0 16px 14px">
        <p>Fino all'anno il latte materno o la formula restano l'alimento principale. Con le pappe avviate, di solito bastano <b>circa 3 poppate al giorno</b>. Con la sola formula si parla in genere di 500-600 ml al giorno, che scendono a circa 400 ml verso i 10-12 mesi; con l'allattamento misto regolatevi sul seno e sul suo appetito.</p>
        <p><b>Acqua</b> a ogni pasto, dal bicchiere. <b>Vitamina D</b>: 400 unità al giorno per tutto il primo anno, salvo diversa indicazione del pediatra. Il <b>latte vaccino</b> da bere aspetta i 12 mesi.</p></div></details>` : ""}
      <div id="results">${list.length ? `<div class="card ce-list">${list.map(row).join("")}</div>` : `<div class="empty"><b>🤷</b>Non lo trovo nell'elenco${q ? ": chiedilo al pediatra, oppure cerca un alimento simile" : ""}.${q ? `<br><button class="btn ghost small" style="margin-top:10px" data-act="q-add" data-q="Può mangiare: ${esc(ui.ceQ)}?">➕ Aggiungi alle domande per il pediatra</button>` : ""}</div>`}</div>
      <p class="disclaimer">Indicazioni generali per bimbi sani. Con allergie in famiglia, eczema importante o malattie, segui il pediatra.</p>`;
  }

  /* --- Sonno: quanto ne serve e quando arriverà la prossima nanna --- */
  const sleepAge = m => SLEEP_AGE.find(x => m >= x.min && m < x.max) || null;
  const hTxt = h => (Math.floor(h) || "") + ({ 0.25: "¼", 0.5: "½", 0.75: "¾" }[h % 1] || "");
  function lastWake() {
    return diaryAll().filter(x => x.type === "sonno" && x.end && x.time).map(x => { const e = parseISO(x.endDate || x.date); e.setHours(0, toMin(x.end), 0, 0); return e; })
      .filter(e => e <= Date.now()).sort((a, b) => b - a)[0] || null;
  }
  const hmR = ms5 => hm(new Date(Math.round(ms5 / 3e5) * 3e5));   // arrotondato a 5 minuti
  // Stima dalla fine dell'ultimo sonno e dalle ore di veglia abituali per l'età. Compare solo se si segnano le nanne.
  function napCard() {
    const a = age(), sa = a && sleepAge(a.m), w = lastWake();
    if (!sa || !w || sleeping()) return "";
    const awake = Math.round((Date.now() - w) / 6e4), max = sa.wake[1] * 60;
    if (awake > max + 150) return "";                               // manca una nanna segnata: meglio non dire niente
    const from = +w + sa.wake[0] * 36e5, to = +w + sa.wake[1] * 36e5, night = new Date(from).getHours() >= 18;
    const txt = awake > max ? "È svegli" + oa() + " da un po': guarda se ha sonno (occhi strofinati, sbadigli, nervosismo)."
      : (night ? "Nanna della notte" : "Prossima nanna") + (from <= Date.now() ? " da adesso alle <b>" + hmR(to) + "</b>" : " tra le <b>" + hmR(from) + "</b> e le <b>" + hmR(to) + "</b>");
    return `<div class="card lg-live nap"><span class="lg-ic lc-purple">${night ? "🌙" : "😴"}</span><div class="grow"><b>Svegli${oa()} da ${durTxt(awake)}</b><div class="small muted">${txt}</div></div>
      <button class="btn ghost small" data-act="sleep-start">Dorme</button></div>`;
  }
  function sleepNeedNote() {
    const sa = sleepAge(ageM());
    return sa ? `<p class="small muted" style="margin:6px 0 0">A questa età servono in tutto <b>${sa.need[0]}-${sa.need[1]} ore</b> nelle 24 ore, riposini compresi; di solito ${sa.naps === "1" ? "un riposino" : sa.naps + " riposini"}, con ${hTxt(sa.wake[0])}-${hTxt(sa.wake[1])} ore di veglia tra l'uno e l'altro.</p>` : "";
  }

  /* --- Febbre e farmaci delle ultime 24 ore: quanto tempo è passato. Nessuna indicazione di dose: la dà il pediatra --- */
  function feverCard() {
    const at = x => { const d = parseISO(x.date); d.setHours(0, toMin(x.time || "12:00"), 0, 0); return +d; }, now = Date.now(), ago = x => durTxt(Math.max(0, Math.round((now - at(x)) / 6e4))) + " fa";
    const xs = diaryAll().filter(x => x.type === "salute" && now - at(x) < 24 * 36e5 && at(x) <= now + 6e5).sort((a, b) => at(b) - at(a));
    const t = xs.find(x => Number(x.temp)), med = xs.find(x => x.med), hot = t && Number(t.temp) >= 38, m = ageM();
    if (!med && !(t && Number(t.temp) >= 37.5)) return "";
    return `<div class="card fever${hot ? " hot" : ""}"><div class="card-kicker">🌡️ Febbre e farmaci, ultime 24 ore</div>
      ${t ? `<div class="fv-row"><span>Ultima temperatura</span><b>${esc(String(t.temp).replace(".", ","))} °C</b><small>${ago(t)}</small></div>` : ""}
      ${med ? `<div class="fv-row"><span>Ultimo farmaco</span><b>${esc(med.med)}</b><small>${ago(med)}</small></div>` : ""}
      ${hot && m < 3 ? `<p class="small" style="margin:8px 0 0"><b>Sotto i 3 mesi, con 38 °C o più, senti subito il pediatra o vai in pronto soccorso.</b></p>` : `<p class="small muted" style="margin:8px 0 0">Dose e ore da aspettare: solo quelle indicate dal pediatra. <a href="#/emergenze">Quando preoccuparsi ›</a></p>`}
      <div class="btn-row"><button class="btn ghost small" data-act="log-add" data-type="salute">➕ Segna temperatura o farmaco</button></div></div>`;
  }

  /* --- Dentini --- */
  const toothName = id => { const t = TEETH.find(x => x.p === Number(id[2])); return t.n + (id[0] === "s" ? " in alto" : " in basso") + (id[1] === "d" ? " a destra" : " a sinistra"); };
  const teethOut = () => Object.keys(teeth || {}).filter(k => teeth[k] && teeth[k].d);
  function viewTeeth() {
    const m = ageM(), out = teethOut().sort((a, b) => teeth[b].d.localeCompare(teeth[a].d));
    // posizione sull'arcata, vista di fronte: la destra del bimbo è a sinistra di chi guarda
    const arc = up => ["d", "s"].flatMap(side => (side === "d" ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5]).map((p, i) => {
      const k = (side === "d" ? i : i + 5), ang = Math.PI * (0.96 - k * 0.92 / 9), x = 50 + 39 * Math.cos(ang), y = up ? 48 - 41 * Math.sin(ang) : 52 + 41 * Math.sin(ang), id = (up ? "s" : "i") + side + p, t = teeth[id];
      return `<button class="tooth t${p}${t && t.d ? " on" : ""}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" data-act="tooth" data-id="${id}" aria-label="${toothName(id)}${t && t.d ? ", spuntato" : ""}">${t && t.d ? "✓" : ""}</button>`;
    })).join("");
    const rng = (r, l) => (r[0] <= m + 2 && r[1] >= m ? [[l, r]] : []);
    const next = TEETH.flatMap(t => rng(t.low, t.n + " in basso").concat(rng(t.up, t.n + " in alto"))).filter(([l]) => !["d", "s"].every(sd => { const p = TEETH.find(t => l.startsWith(t.n)).p; return teeth[(/alto/.test(l) ? "s" : "i") + sd + p] && teeth[(/alto/.test(l) ? "s" : "i") + sd + p].d; })).sort((a, b) => a[1][0] - b[1][0]);
    return `
      <div class="card center"><div class="card-kicker">🦷 ${out.length} su 20</div>
        <div class="mouth"><span class="mouth-l up">sopra</span><span class="mouth-l low">sotto</span>${arc(true)}${arc(false)}</div>
        <p class="small muted" style="margin:6px 0 0">Tocca un dentino quando spunta. Vista di fronte: la sua destra è alla tua sinistra.</p></div>
      ${next.length ? `<div class="card tint-blue"><div class="card-kicker">🔜 Di solito a questa età</div>${next.map(([l, r]) => `<p class="small" style="margin:4px 0"><b>${esc(l)}</b> · tra ${r[0]} e ${r[1]} mesi</p>`).join("")}<p class="small muted" style="margin:8px 0 0">Ordine e tempi cambiano molto da un bimbo all'altro.</p></div>` : ""}
      ${out.length ? `<div class="section-title"><h2>Spuntati</h2></div><div class="card" style="padding:4px 0">${out.map(k => { const a = ageAt(teeth[k].d); return `<button class="food" data-act="tooth" data-id="${k}"><span class="st">🦷</span><span class="grow">${toothName(k)}<br><span class="small muted">${fmt(parseISO(teeth[k].d), { day: "numeric", month: "long", year: "numeric" })}${a ? " · a " + plural(a.m, "mese", "mesi") : ""}</span></span><span class="muted">›</span></button>`; }).join("")}</div>` : ""}
      <div class="section-title"><h2>Cura e fastidi</h2></div>
      <div class="card prose"><ul>${TEETH_TIPS.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  }
  function openTooth(id) {
    const t = teeth[id], on = t && t.d;
    openSheet(`<h2>🦷 ${toothName(id)}</h2><form id="toothForm" data-id="${id}">
      <label class="field"><span>Spuntato il</span><input type="date" name="d" value="${esc(on ? t.d : iso(today0()))}" max="${iso(today0())}" min="${esc(settings.birth)}" required></label>
      <p class="small muted">Finisce anche nel diario, tra le prime volte.</p>
      <div class="btn-row"><button class="btn" type="submit" style="flex:1">${on ? "Salva" : "È spuntato! 🎉"}</button>${on ? `<button class="btn danger" type="button" data-act="tooth-del" data-id="${id}">Togli</button>` : ""}<button class="btn ghost" type="button" data-act="close">Annulla</button></div></form>`);
  }
  function setTooth(id, d) {
    const old = teeth[id];
    if (old && old.log) diary = diary.map(v => (v.id === old.log && !d ? { id: v.id, del: true, date: v.date, type: v.type } : v.id === old.log ? Object.assign({}, v, { date: d }) : v));
    let log = old && old.log;
    if (d && !(log && diary.some(v => v.id === log && !v.del))) { log = "l" + Date.now().toString(36); diary.push({ id: log, date: d, type: "traguardo", time: "", t: "Nuovo dentino: " + toothName(id).toLowerCase(), by: me() || undefined }); }
    teeth[id] = d ? { d, log } : null;
    S.set("teeth", teeth); S.set("diary", diary);
  }

  /* --- Casa sicura e liste pronte: spunte condivise con la famiglia --- */
  const listItems = l => l.groups.flatMap(g => g.items);
  const listCount = l => { const xs = listItems(l); return { n: xs.filter(([k]) => checks[l.id + "." + k]).length, tot: xs.length }; };
  function viewLists() {
    return `<p class="small muted">Spunta quello che è fatto${raw.get("sync", null) ? ": lo vede anche la famiglia" : ""}. Le liste per uscire si azzerano con un tocco e sono pronte per la volta dopo.</p>
      ${CHECKLISTS.map(l => { const c = listCount(l); return `<a class="card list-card" href="#/strumenti/lista-${l.id}"><div class="big-emoji">${l.e}</div><div class="grow"><h3>${esc(l.t)}</h3><div class="meta">${esc(l.sub)}</div><div class="progress slim"><i style="width:${Math.round(c.n / c.tot * 100)}%"></i></div></div><span class="small muted">${c.n}/${c.tot}</span></a>`; }).join("")}`;
  }
  function viewList(id) {
    const l = CHECKLISTS.find(x => x.id === id);
    if (!l) return `<div class="empty"><b>🤔</b>Lista non trovata. <a href="#/strumenti/liste">Tutte le liste</a></div>`;
    const c = listCount(l);
    return `<div class="hero" style="padding:16px 18px"><h2 style="margin:0">${l.e} ${esc(l.t)}</h2><div class="small">${esc(l.sub)}</div><div class="progress"><i style="width:${Math.round(c.n / c.tot * 100)}%"></i></div><div class="small muted">${c.n} su ${c.tot}${c.n === c.tot ? " · tutto pronto! 🎉" : ""}</div></div>
      ${l.groups.map(g => `<div class="card"><div class="card-kicker">${esc(g.t)}</div>${g.items.map(([k, t]) => { const key = l.id + "." + k; return `<label class="check"><input type="checkbox" data-act="check-toggle" data-key="${key}" ${checks[key] ? "checked" : ""}><span class="grow${checks[key] ? " ck-done" : ""}">${esc(t)}</span></label>`; }).join("")}</div>`).join("")}
      ${c.n ? `<button class="btn ghost block" data-act="check-reset" data-id="${l.id}">↺ Togli tutte le spunte</button>` : ""}
      ${id === "casa" ? `<p class="disclaimer">Mettiti a terra, alla sua altezza, e guarda le stanze da lì: è il modo migliore per trovare quello che manca.</p>` : ""}`;
  }

  /* --- Rumore bianco: suoni creati sul telefono, funzionano senza connessione --- */
  const NOISES = { bianco: ["🌫️", "Rumore bianco", "Come un ventilatore o il phon"], marrone: ["🌧️", "Rumore profondo", "Più cupo, come una pioggia lontana"], onde: ["🌊", "Onde del mare", "Va e viene, lento"], cuore: ["💗", "Battito del cuore", "Come nella pancia"] };
  let noise = null, noiseMin = 30;
  /* Un file corto ripetuto con «loop» fa una pausa a ogni giro (su iPhone anche di un secondo). Per questo il file dura quanto il timer:
     lo stesso pezzo è messo in fila tante volte, e fine e inizio combaciano. Il pezzo sta in memoria una volta sola. */
  function noiseWav(kind, mins) {
    const sr = 22050, sec = kind === "cuore" ? 8 : 16, len = sr * sec, fade = sr, x = new Float32Array(len + fade);
    if (kind === "cuore") {
      const beat = (t0, f, a) => { for (let i = 0; i < sr * 0.16; i++) { const j = Math.floor(t0 * sr) + i; if (j < len) x[j] += a * Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / (sr * 0.045)) * Math.min(1, i / 90); } };
      for (let s = 0; s < sec; s += 1) { beat(s, 58, 1); beat(s + 0.32, 72, 0.6); }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, br = 0;
      for (let i = 0; i < x.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;   // rumore rosa
        br = (br + 0.02 * w) / 1.02;                                                                             // rumore marrone
        x[i] = kind === "bianco" ? w * 0.6 + (b0 + b1 + b2) * 0.08 : kind === "marrone" ? br * 3.2 : (b0 + b1 + b2 + w * 0.18) * (0.28 + 0.72 * Math.pow(Math.sin(Math.PI * i / (sr * 8)), 2));
      }
      for (let i = 0; i < fade; i++) { const a = i / fade; x[i] = x[i] * Math.sqrt(a) + x[len + i] * Math.sqrt(1 - a); }   // inizio e fine combaciano: non si sente lo stacco
    }
    let peak = 0; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(x[i]));
    const times = Math.ceil(mins * 60 / sec), size = len * 2 * times, buf = new ArrayBuffer(44), v = new DataView(buf), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, 36 + size, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, size, true);
    const pcm = new DataView(new ArrayBuffer(len * 2));
    for (let i = 0; i < len; i++) pcm.setInt16(i * 2, x[i] / peak * 0.6 * 32767, true);
    const piece = new Blob([pcm.buffer]);
    return new Blob([buf].concat(Array(times).fill(piece)), { type: "audio/wav" });
  }
  function noisePlay(kind) {
    noiseStop();
    const mins = noiseMin ? noiseMin + 1 : 60, url = URL.createObjectURL(noiseWav(kind, mins)), a = new Audio(url);
    a.loop = true;                                                   // serve solo con «Mai»: riparte una volta all'ora
    noise = { a, url, kind, mins, end: noiseMin ? Date.now() + noiseMin * 6e4 : 0, iv: setInterval(noiseTick, 1000) };
    a.addEventListener("timeupdate", noiseTick);
    a.addEventListener("pause", () => { if (noise && noise.a === a) { noiseStop(); noiseRedraw(); } });   // fermato dallo schermo di blocco o da una telefonata
    if ("mediaSession" in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: NOISES[kind][1], artist: "Piccoli Passi" });
    return a.play().catch(() => { noiseStop(); noiseRedraw(); toast("Il telefono non mi lascia suonare: riprova con un altro tocco"); });
  }
  function noiseStop() {
    if (!noise) return;
    const n = noise; noise = null;
    clearInterval(n.iv); n.a.pause(); n.a.removeAttribute("src"); URL.revokeObjectURL(n.url);
  }
  const noiseLeft = () => (noise && noise.end ? Math.max(0, Math.ceil((noise.end - Date.now()) / 6e4)) : 0);
  function noiseTick() {
    if (!noise) return;
    if (noise.end && Date.now() >= noise.end) { noiseStop(); noiseRedraw(); return; }
    document.querySelectorAll("[data-noise-left]").forEach(e => { e.textContent = noise.end ? "si spegne tra " + plural(noiseLeft(), "minuto", "minuti") : "va avanti finché non lo fermi"; });
  }
  const noiseRedraw = () => { if (sheet.hidden && !editing() && /^#\/(strumenti|oggi)/.test(location.hash)) render(true); };
  const noiseBar = () => (noise ? `<div class="card lg-live"><span class="lg-ic lc-blue">🎵</span><div class="grow"><b>${NOISES[noise.kind][1]}</b><div class="small muted" data-noise-left>${noise.end ? "si spegne tra " + plural(noiseLeft(), "minuto", "minuti") : "va avanti finché non lo fermi"}</div></div><button class="btn small" data-act="noise-stop">Ferma</button></div>` : "");
  function viewNoise() {
    return `${noiseBar()}
      <div class="card-kicker" style="margin:4px 2px">Si spegne da solo dopo</div>
      <div class="segmented">${[[15, "15 min"], [30, "30 min"], [60, "1 ora"], [0, "Mai"]].map(([v, l]) => `<button class="${noiseMin === v ? "on" : ""}" data-act="noise-timer" data-v="${v}">${l}</button>`).join("")}</div>
      ${Object.keys(NOISES).map(k => { const [e, t, s] = NOISES[k], on = noise && noise.kind === k; return `<button class="card list-card as-btn${on ? " tint-blue" : ""}" data-act="${on ? "noise-stop" : "noise-play"}" data-k="${k}"><div class="big-emoji">${e}</div><div class="grow"><h3>${t}</h3><div class="meta">${s}</div></div><span class="play">${on ? "⏸" : "▶"}</span></button>`; }).join("")}
      <div class="note small">🔈 <b>Volume basso</b>: come una doccia sentita dalla stanza accanto. Telefono ad <b>almeno 2 metri</b> dal lettino, mai dentro, e spento quando si è addormentat${oa()}. Con il telefono collegato alla rete elettrica, tieni il cavo lontano da ${settings.sex === "f" ? "lei" : "lui"}.</div>
      <p class="small muted">È un aiuto, non una necessità: se si addormenta senza, tanto meglio.</p>`;
  }

  /* --- Scadenze e aiuti per le famiglie --- */
  function aidDue(x) {
    if (!x.every) return null;
    const t = today0(), d = new Date(t.getFullYear(), x.every[0] - 1, x.every[1]);
    return d < t ? new Date(t.getFullYear() + 1, x.every[0] - 1, x.every[1]) : d;
  }
  const aidNow = x => { if (!x.show) return false; const mo = today0().getMonth() + 1; return x.show[0] <= x.show[1] ? mo >= x.show[0] && mo <= x.show[1] : mo >= x.show[0] || mo <= x.show[1]; };
  const aidList = () => AIDS.filter(x => ageM() >= x.age[0] && ageM() <= x.age[1]).sort((a, b) => aidNow(b) - aidNow(a));
  function viewAids() {
    return `<p class="small muted">Le cose da ricordare quando c'è un bimbo piccolo. Regole e importi cambiano spesso: prima di fare domanda controlla sempre il sito ufficiale o un CAF (patronato).</p>
      ${aidList().map(x => { const due = aidDue(x), now = aidNow(x); return `<details class="group"${now ? " open" : ""}><summary><span>${x.e} ${esc(x.t)}${now ? ` <span class="tag peach">periodo giusto</span>` : ""}</span></summary><div class="prose" style="padding:0 16px 14px">
        <p>${esc(x.d)}</p><ul>${x.more.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        <div class="btn-row">${due ? `<button class="btn ghost small" data-act="aid-rem" data-id="${x.id}">🔔 Ricordamelo</button>` : ""}
          ${x.link ? `<a class="btn ghost small" href="${x.link}" target="_blank" rel="noopener">🔗 ${esc(x.site)}</a>` : homeOf() && homeOf().site ? `<a class="btn ghost small" href="${esc(homeOf().site)}" target="_blank" rel="noopener">🔗 Sito del Comune</a>` : ""}</div></div></details>`; }).join("")}
      <p class="disclaimer">Informazioni generali, aggiornate a dicembre 2026. Non sostituiscono INPS, CAF o consulente del lavoro.</p>`;
  }

  /* --- Documenti in PDF: riepilogo per il pediatra e scheda per chi lo tiene --- */
  const canSharePdf = () => !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "a.pdf", { type: "application/pdf" })] }));
  const pdfButtons = act => `<div class="btn-row">${canSharePdf() ? `<button class="btn" data-act="${act}" data-v="share" style="flex:1">📤 Condividi o stampa</button>` : ""}<button class="btn${canSharePdf() ? " ghost" : ""}" data-act="${act}" data-v="save" style="flex:1">⬇️ Scarica il PDF</button></div>`;
  const slug = () => (normTxt(settings.name || "bimbo").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bimbo");
  // Medie dei giorni in cui si è segnato qualcosa (i giorni vuoti non contano)
  function periodStats(n) {
    const ds = Array.from({ length: n }, (_, i) => daySummary(iso(addDays(today0(), -i - 1)))), avg = k => { const v = ds.map(x => x[k]).filter(Boolean); return v.length ? { v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; };
    const from = iso(addDays(today0(), -n)), poo = diaryAll().filter(x => x.type === "pannolino" && x.date >= from && ["cacca", "entrambi"].includes(x.kind));
    return { sonno: avg("sonno"), latte: avg("latte"), ml: avg("ml"), pasto: avg("pasto"), pannolino: avg("pannolino"), poo };
  }
  const r1 = v => String(Math.round(v * 10) / 10).replace(".", ",");
  const heads = () => FOODS.filter(f => foods[f.id]);
  function viewPedDoc() {
    const n = Number(ui.pedN || 14), st = periodStats(n), open = questions.filter(q => !q.done).length, any = st.sonno || st.latte || st.pasto || st.pannolino;
    const li = (k, v) => `<div class="fv-row"><span>${k}</span><b>${v}</b></div>`;
    return `<div class="card"><div class="card-kicker">🩺 Cosa contiene</div>
        ${li("Misure di crescita", growth.length || "nessuna")}${li("Cibi provati", heads().length)}${li("Domande da fare", open)}
        ${any ? "" : `<p class="small muted" style="margin:8px 0 0">Nel diario non c'è ancora molto: segnando pappe, poppate e nanne per qualche giorno il riepilogo diventa più utile.</p>`}
        <p class="small muted" style="margin:8px 0 0">In più: medie di pappe, latte, sonno e pannolini, febbre e farmaci, allergeni e reazioni, tappe raggiunte, bilanci e vaccini fatti.</p></div>
      <div class="card-kicker" style="margin:4px 2px">Medie degli ultimi</div>
      <div class="segmented">${[[7, "7 giorni"], [14, "14 giorni"], [30, "30 giorni"]].map(([v, l]) => `<button class="${n === v ? "on" : ""}" data-act="set" data-k="pedN" data-v="${v}">${l}</button>`).join("")}</div>
      ${pdfButtons("pdf-ped")}
      <a class="card list-card" href="#/salute" data-act="set" data-k="healthTab" data-v="domande" style="margin-top:12px"><div class="big-emoji">❓</div><div class="grow"><h3>Domande per la visita</h3><div class="meta">${open ? plural(open, "domanda pronta", "domande pronte") : "Aggiungile: finiscono nel PDF"}</div></div><span class="muted">›</span></a>`;
  }
  const dShort = s => fmt(parseISO(s), { day: "2-digit", month: "2-digit", year: "numeric" });
  function pedPdf(n) {
    const a = age(), who = settings.name || "il bimbo", st = periodStats(n), d = PiccoloPdf({ title: "Riepilogo per il pediatra - " + who, footer: "Piccoli Passi · dati segnati dai genitori, non sono misure cliniche" });
    d.h1("Riepilogo di " + who, "Per il pediatra · " + fmt(today0(), { day: "numeric", month: "long", year: "numeric" }));
    d.kv("Età", ageText(a) + (settings.birth ? " (nat" + oa() + " il " + dShort(settings.birth) + ")" : ""));
    if (settings.feed) d.kv("Allattamento", { seno: "al seno", artificiale: "con formula", misto: "misto" }[settings.feed] || settings.feed);
    const gs = growth.slice().sort((x, y) => y.date.localeCompare(x.date)).slice(0, 6), cell = (g, mk) => { const M0 = METRICS[mk], v = g[M0.k], p = v && percentile(mk, g.date, v); return v ? num(v, M0.dec) + " " + M0.u + (p ? "  (" + p + " perc.)" : "") : "–"; };
    d.h2("Crescita");
    if (gs.length) d.table([{ t: "Data", w: 2 }, { t: "Peso", w: 3 }, { t: "Lunghezza", w: 3 }, { t: "Testa", w: 3 }], gs.map(g => [dShort(g.date), cell(g, "weight"), cell(g, "length"), cell(g, "head")])); else d.p("Nessuna misura segnata.", { color: "#7A6A62" });
    if (gs.length) d.p("Percentili delle curve OMS, calcolati dall'app.", { size: 8.5, color: "#7A6A62" });
    d.h2("Giornata tipo (media degli ultimi " + n + " giorni)");
    const v = (x, t) => (x ? t(x.v) + "  (" + plural(x.n, "giorno segnato", "giorni segnati") + ")" : "non segnato");
    d.kv("Latte", v(st.latte, x => r1(x) + (r1(x) === "1" ? " poppata" : " poppate") + " o biberon al giorno") + (st.ml ? ", biberon " + Math.round(st.ml.v) + " ml al giorno" : ""));
    d.kv("Pappe", v(st.pasto, x => r1(x) + " al giorno")); d.kv("Sonno", v(st.sonno, x => durTxt(Math.round(x)) + " nelle 24 ore"));
    d.kv("Pannolini", v(st.pannolino, x => r1(x) + " al giorno"));
    if (st.poo.length) { const c = {}; st.poo.forEach(x => { const l = (POO_CONS.find(y => y[0] === x.cons) || [])[2]; if (l) c[l] = (c[l] || 0) + 1; }); const odd = st.poo.filter(x => (POO_COL.find(y => y[0] === x.col) || [])[3]);
      d.kv("Cacca", plural(st.poo.length, "volta", "volte") + (Object.keys(c).length ? ": " + Object.keys(c).map(k => k + " " + c[k]).join(", ") : "") + (odd.length ? ". Colore da segnalare: " + odd.map(x => (POO_COL.find(y => y[0] === x.col))[2] + " il " + dShort(x.date)).join(", ") : "")); }
    const from90 = iso(addDays(today0(), -90)), sick = diaryAll().filter(x => x.type === "salute" && x.date >= from90).sort((x, y) => (y.date + (y.time || "")).localeCompare(x.date + (x.time || "")));
    d.h2("Febbre, sintomi e farmaci (ultimi 3 mesi)");
    if (sick.length) d.table([{ t: "Quando", w: 2.4 }, { t: "Temp.", w: 1.4 }, { t: "Sintomi e note", w: 5 }, { t: "Farmaco", w: 3 }], sick.slice(0, 25).map(x => [dShort(x.date) + (x.time ? " " + x.time : ""), x.temp ? String(x.temp).replace(".", ",") + " °C" : "", [x.sym, x.note].filter(Boolean).join(". "), x.med || ""])); else d.p("Niente da segnalare.", { color: "#7A6A62" });
    d.h2("Svezzamento");
    const al = KEY_ALLERGENS.filter(allergenIntroduced), nal = KEY_ALLERGENS.filter(k => !allergenIntroduced(k)), reac = FOODS.filter(f => foods[f.id] && foods[f.id].r === "reaz"), alN = xs => xs.map(k => ALLERGENS[k].n.toLowerCase()).join(", ");
    d.kv("Cibi provati (" + heads().length + ")", heads().map(f => f.n.toLowerCase()).join(", ")); d.kv("Allergeni introdotti", alN(al)); d.kv("Ancora da introdurre", nal.length ? alN(nal) : "nessuno");
    d.kv("Reazioni segnate", reac.length ? reac.map(f => f.n + (foods[f.id].note ? " (" + foods[f.id].note + ")" : "")).join("; ") : "nessuna");
    const mil = MILESTONES.flatMap(x => x.items).map(t => ({ t, v: msOf(t) })).filter(x => x.v).sort((x, y) => y.v.date.localeCompare(x.v.date)).slice(0, 10);
    d.h2("Sviluppo");
    if (mil.length) mil.forEach(x => d.li(x.t + " (" + dShort(x.v.date) + ")", { size: 9.5 })); else d.p("Nessuna tappa segnata.", { color: "#7A6A62" });
    if (teethOut().length) d.li("Dentini spuntati: " + teethOut().length, { size: 9.5 });
    const doneH = CHECKUPS.map(c => ["c:" + c.id, c.t]).concat(VACCINES.map(x => ["v:" + x.id, "Vaccini: " + x.items.join(", ")])).filter(([k]) => health[k]);
    if (doneH.length) { d.h2("Bilanci e vaccini segnati come fatti"); doneH.forEach(([k, t]) => d.li(t + " (" + dShort(health[k]) + ")", { size: 9.5 })); }
    const qs = questions.filter(q => !q.done);
    d.h2("Domande per la visita");
    qs.forEach(q => { d.li(q.q, { size: 10.5, mark: "–" }); d.gap(16); d.ensure(4); d.line(d.M + 13, d.y - 4, d.W - d.M, d.y - 4); });
    for (let i = 0; i < 3; i++) { d.ensure(24); d.gap(22); d.line(d.M, d.y - 4, d.W - d.M, d.y - 4); }
    return d.bytes();
  }

  function viewCareDoc() {
    const c = contacts, f = (k, l, t, ph) => `<label class="field"><span>${l}</span><input type="${t}" name="${k}" value="${esc(c[k] || "")}" placeholder="${ph || ""}"></label>`;
    return `<p class="small muted">Un foglio con tutto quello che serve a chi sta con ${settings.name ? esc(settings.name) : "lui"}: numeri, cosa può mangiare, menu di oggi e domani, nanna, abitudini. Completa i campi una volta sola.</p>
      <form class="card" id="careForm">
        <div class="cols">${f("p1Name", "Genitore 1", "text", "Nome")}${f("p1Tel", "Telefono", "tel")}</div>
        <div class="cols">${f("p2Name", "Genitore 2", "text", "Nome")}${f("p2Tel", "Telefono", "tel")}</div>
        <label class="field"><span>Abitudini e consigli</span><textarea name="note" rows="6" placeholder="Es. Si addormenta con il pupazzo coniglio e la lucina. Quando piange spesso ha sonno. Il ciuccio solo per la nanna. In casa le chiavi sono…">${esc(settings.careNote || "")}</textarea></label>
        <button class="btn block" type="submit">Salva</button>
        ${c.pedTel ? "" : `<p class="small muted" style="margin:10px 0 0">Manca il numero del pediatra: aggiungilo in <a href="#/emergenze">Emergenze</a>.</p>`}
      </form>
      ${pdfButtons("pdf-care")}
      <p class="small muted" style="margin-top:12px">Contiene numeri di telefono e dati del bimbo: mandala solo a chi serve. Rifalla ogni tanto, i cibi provati cambiano in fretta.</p>`;
  }
  function carePdf() {
    const a = age(), m = a ? a.m : 6, who = settings.name || "il bimbo", c = contacts, C = { red: "#A3312A", redS: "#FBE3E0", green: "#2F6B50", greenS: "#E2F0E8" };
    const d = PiccoloPdf({ title: "Scheda di " + who, footer: "Piccoli Passi · aggiornata al " + fmt(today0(), { day: "numeric", month: "long", year: "numeric" }) });
    d.h1("Scheda di " + who, (a ? ageText(a) + " · nat" + oa() + " il " + dShort(settings.birth) : "") + " · per chi si prende cura di " + (settings.sex === "f" ? "lei" : "lui"));
    const tels = [["Emergenza sanitaria", "118"], [c.p1Name || "Genitore", c.p1Tel], [c.p2Name || "Genitore", c.p2Tel], ["Pediatra" + (c.pedName ? " " + c.pedName : ""), c.pedTel], ["Guardia medica", c.gmTel], [c.otherName || "Altro contatto", c.otherTel], ["Centro Antiveleni (24 ore)", "800 011 858"]].filter(x => x[1]);
    const rows = Math.ceil(tels.length / 2), h = rows * 27 + 12, y0 = d.y;
    d.rect(d.M, y0, d.inner, h, { fill: C.redS, r: 8 });
    tels.forEach(([k, v], i) => { const x = d.M + 12 + (i % 2) * d.inner / 2, y = y0 + 16 + Math.floor(i / 2) * 27; d.text(k, x, y, { size: 8.5, color: C.red }); d.text(v, x, y + 12, { size: 12, bold: true }); });
    d.y = y0 + h + 4;
    d.h2("Attenzione");
    const reac = FOODS.filter(f => foods[f.id] && foods[f.id].r === "reaz"), nal = KEY_ALLERGENS.filter(k => !allergenIntroduced(k));
    if (reac.length) d.li("Ha avuto una reazione con: " + reac.map(f => f.n.toLowerCase()).join(", ") + ". NON darli.", { bold: true, color: C.red });
    if (nal.length) d.li("Non ancora provati, quindi da non dare: " + nal.map(k => ALLERGENS[k].n.toLowerCase()).join(", ") + ".");
    d.li((m < 12 ? "Mai miele, latte vaccino da bere, sale e zucchero. " : m < 24 ? "Niente dolci e zucchero, pochissimo sale. " : "") + "Mai cibi piccoli, duri o tondi: frutta secca intera, uva e pomodorini interi, carote crude, popcorn, caramelle.");
    d.li("Mangia sempre sedut" + oa() + ", dritt" + oa() + ", con un adulto accanto. Assaggia la pappa: dev'essere tiepida.");
    d.li("Dorme sempre a pancia in su, nel lettino vuoto: niente cuscini, coperte o peluche. Mai sol" + oa() + " su divano, fasciatoio o nell'acqua.");
    d.h2("Se si soffoca");
    d.p(m < 12 ? "Se tossisce forte, incoraggialo a tossire e non mettere le dita in bocca. Se non respira, non piange o non tossisce: fai chiamare il 118 in vivavoce. A testa in giù sull'avambraccio, 5 colpi tra le scapole; poi a pancia in su, 5 compressioni al centro del petto. Alterna finché respira. Se perde conoscenza, segui le istruzioni del 118."
      : "Se tossisce forte, incoraggialo a tossire e non mettere le dita in bocca. Se non respira o non parla: fai chiamare il 118 in vivavoce. Piegato in avanti, 5 colpi tra le scapole; poi 5 spinte sopra l'ombelico, verso l'alto. Alterna finché respira. Se perde conoscenza, segui le istruzioni del 118.");
    const t = iso(today0()), tm = iso(addDays(today0(), 1)), menu = [[t, "Oggi"], [tm, "Domani"]].map(([k, l]) => [l, MEAL_KEYS.map(x => [x, nidoAt(k, x) ? { t: "al nido" + (nidoAt(k, x).unknown ? "" : " (" + nidoAt(k, x).t + ")") } : recipeById(slotOf(k, x)), leftSrc(k, x), nidoAt(k, x) ? [] : extrasOf(k, x)]).filter(x => x[1])]).filter(x => x[1].length);
    if (menu.length) { d.h2("Menu"); menu.forEach(([l, xs]) => d.kv(l, xs.map(([x, r, src, ex]) => cap(x) + ": " + r.t + (ex.length ? " + " + ex.map(y => (y.id === "olio" ? "olio a crudo" : foodName(y.id).toLowerCase())).join(", ") : "") + (src ? " (già pronta in frigo: scaldala bene, una volta sola)" : "")).join("\n"))); }
    if (heads().length) {
      d.h2("Cosa può mangiare: cibi già provati");
      FOOD_CATS.forEach(ct => { const xs = FOODS.filter(f => f.cat === ct.id && foods[f.id] && foods[f.id].r !== "reaz"); if (xs.length) d.kv(ct.n, xs.map(f => f.n.toLowerCase() + (foods[f.id].r === "no" ? " (non gli piace)".replace("gli", settings.sex === "f" ? "le" : "gli") : "")).join(", ")); });
    }
    const st = periodStats(14), sa = sleepAge(m), bot = diaryAll().filter(x => x.type === "latte" && x.kind === "biberon" && x.ml).sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time))[0];
    d.h2("Latte e nanna");
    if (settings.feed || st.latte) d.kv("Latte", [{ seno: "Al seno", artificiale: "Formula, con il biberon", misto: "Seno e biberon" }[settings.feed] || "", st.latte ? "circa " + plural(Math.round(st.latte.v), "volta", "volte") + " al giorno" : "", bot ? "ultimo biberon segnato: " + bot.ml + " ml" : ""].filter(Boolean).join("; "));
    if (sa) d.kv("Nanna", "Di solito " + (sa.naps === "1" ? "un riposino" : sa.naps + " riposini") + " di giorno. Dopo " + hTxt(sa.wake[0]) + "-" + hTxt(sa.wake[1]) + " ore di veglia ha sonno: sbadiglia, si strofina gli occhi, diventa nervos" + oa() + ".");
    if (settings.careNote) { d.h2("Abitudini e consigli dei genitori"); d.p(settings.careNote, { size: 10.5 }); }
    return d.bytes();
  }

  /* --- Ricerca in tutta l'app --- */
  const stripTags = h => String(h).replace(/<[^>]+>/g, " ").replace(/&\w+;/g, " ").replace(/\s+/g, " ");
  function buildIndex() {
    const x = [], add = (g, e, t, sub, to, hay, set) => x.push({ g, e, t, sub, to, set, k: normTxt(g === "Sezioni" ? t + " " + hay : t), hay: normTxt(t + " " + (sub || "") + " " + (hay || "")) });
    [["🗓️", "Menu della settimana", "Proposte, due dosi, PDF", "#/settimana", "piano pappe pranzo cena stampare"], ["🏫", "Menu del nido", "Foto della mensa, giorni, chiusure", "#/nido", "asilo mensa scuola foto calendario pranzo merenda"], ["⚖️", "Valutazione della settimana", "Pasti, giornate, nutrienti", "#/settimana", "equilibrio nutrienti ferro oms frequenze calcio vitamine"], ["🛒", "Lista della spesa", "", "#/spesa", "ingredienti comprare"], ["🦷", "Dentini", "", "#/strumenti/dentini", "denti gengive"], ["🎵", "Rumore bianco", "", "#/strumenti/rumore", "suoni nanna onde phon"],
      ["👵", "Scheda per chi lo tiene", "", "#/strumenti/scheda", "nonni nido baby-sitter babysitter"], ["🩺", "Riepilogo per il pediatra", "", "#/strumenti/pediatra", "visita pdf"], ["📈", "Curve di crescita", "", "#/salute", "peso altezza lunghezza percentili testa", { healthTab: "crescita" }],
      ["💉", "Vaccinazioni e bilanci di salute", "", "#/salute", "agenda appuntamenti vaccini vaccino visita", { healthTab: "agenda" }], ["🔔", "Promemoria", "", "#/salute", "vitamina d farmaco avviso sveglia", { healthTab: "promemoria" }], ["❓", "Domande per il pediatra", "", "#/salute", "visita", { healthTab: "domande" }], ["🌱", "Tappe dello sviluppo", "", "#/giochi", "gattona cammina parla siede", { playTab: "tappe" }],
      ["⚠️", "Percorso allergeni", "", "#/allergeni", "arachidi uovo pesce allergia"], ["📒", "Cibi provati", "", "#/cibi", "assaggi reazione"], ["📷", "Ricordi e foto", "", "#/diario", "album immagini", { dTab: "foto" }], ["📊", "Andamento di sonno, latte e pannolini", "", "#/diario", "statistiche grafici", { dTab: "trend" }],
      ["👨‍👩‍👧", "Condividere con la famiglia", "", "#/impostazioni", "partner nonni invito codice sincronizzare"], ["💾", "Copia di sicurezza ed esportazione", "", "#/impostazioni", "backup dati importare"], ["📍", "Eventi vicino a casa", "", "#/eventi", "weekend biblioteca"]]
      .forEach(([e, t, s, to, h, set]) => add("Sezioni", e, t, s, to, h, set));
    CAN_EAT.forEach(f => add("Può mangiarlo?", f.e, f.n, CE_TXT[canEat(f, ageM())][0] + " " + CE_TXT[canEat(f, ageM())][1] + (canEat(f, ageM()) === "no" ? ", " + fromTxt(f.from) : ""), "#/posso", "", { ceQ: f.n, ceF: "tutti" }));
    RECIPES.forEach(r => add("Ricette", r.e, r.t, "dai " + r.m + " mesi · " + r.min + " min", "#/ricetta/" + r.id, r.ing.join(" ")));
    EMERGENCY_GUIDE.forEach(g => add("Emergenze", g.e, g.t, "", "#/emergenze", stripTags(g.html)));
    CARE_GUIDES.forEach(g => add("Cure e salute", g.e, g.t, g.sub, "#/salute", stripTags(g.html), { healthTab: "cura", careOpen: g.id }));
    GUIDE.forEach(g => add("Guida allo svezzamento", g.e, g.t, g.sub, "#/sezione/" + g.id, stripTags(g.html)));
    ACTIVITIES.forEach(g => add("Giochi", g.e, g.t, g.min + "-" + g.max + " mesi", "#/attivita/" + g.id, [g.how, g.why].flat().join(" ")));
    CHECKLISTS.forEach(l => add("Liste pronte", l.e, l.t, l.sub, "#/strumenti/lista-" + l.id, listItems(l).map(i => i[1]).join(" ")));
    AIDS.forEach(l => add("Scadenze e aiuti", l.e, l.t, "", "#/strumenti/aiuti", l.d + " " + l.more.join(" ")));
    MONTH_GUIDE.forEach((e, i) => add("Mese per mese", "📆", (e.m === e.to ? plural(e.m, "mese", "mesi") : e.m + "-" + e.to + " mesi") + ": " + e.t, "", "#/mese/" + i, e.items.map(v => v.t + " " + v.expect + " " + v.how).join(" ")));
    return x;
  }
  // Tutte le parole devono esserci; prima i titoli che cominciano con la ricerca, poi quelli che la contengono, poi i testi
  function searchAll(q) {
    const words = normTxt(q).split(/[\s']+/).filter(Boolean);
    if (words.join("").length < 2) return null;
    const exact = searchWords(words);
    return exact.some(v => v.r < 2) ? exact : searchWords(words.map(w => (w.length > 4 ? w.replace(/[aeio]$/, "") : w)));   // «vaccino» trova anche «vaccini»
  }
  function searchWords(ws) {
    searchIndex = searchIndex || buildIndex();
    const rank = x => { const h = " " + x.k; return ws.every(w => h.includes(" " + w)) ? 0 : ws.every(w => x.k.includes(w)) ? 1 : 2; };
    return searchIndex.filter(x => ws.every(w => (w.length < 4 ? (" " + x.hay).includes(" " + w) : x.hay.includes(w)))).map(x => ({ x, r: rank(x) })).sort((a, b) => a.r - b.r);
  }
  function viewSearch() {
    const res = searchAll(ui.gQ || ""), row = x => `<button class="food" data-act="jump" data-to="${esc(x.to)}" data-set="${esc(JSON.stringify(x.set || {}))}"><span class="st">${x.e}</span><span class="grow">${esc(x.t)}${x.sub ? `<br><span class="small muted">${esc(x.sub)}</span>` : ""}</span><span class="muted">›</span></button>`;
    let body = `<p class="small muted">Prova con:</p><div class="chips wrap">${["miele", "febbre", "zucca", "dentini", "tosse", "nido", "vaccini", "gattona", "borsa"].map(w => `<button class="chip" data-act="search-word" data-v="${w}">${w}</button>`).join("")}</div>`;
    if (res && !res.length) body = `<div class="empty"><b>🔎</b>Niente con «${esc(ui.gQ)}».<br>Prova con una parola sola, più semplice.</div>`;
    else if (res) {
      const top = res.filter(v => v.r < 2), rest = res.filter(v => v.r === 2), by = {};
      (top.length ? top : rest).forEach(({ x }) => { (by[x.g] = by[x.g] || []).push(x); });
      const group = ([g, xs]) => `<div class="section-title"><h2>${g}</h2><span class="small muted">${xs.length > 6 ? "primi 6 di " + xs.length : ""}</span></div><div class="card" style="padding:4px 0">${xs.slice(0, 6).map(row).join("")}</div>`;
      body = Object.entries(by).map(group).join("") + (top.length && rest.length ? `<details class="group" style="margin-top:14px"><summary>Se ne parla anche qui (${rest.length})</summary>${rest.slice(0, 20).map(({ x }) => row(x)).join("")}</details>` : "");
    }
    return `<input class="search" type="search" id="gQ" placeholder="Cerca ricette, cibi, consigli…" value="${esc(ui.gQ || "")}" data-input="gQ" aria-label="Cerca in tutta l'app" autocomplete="off"><div id="results">${body}</div>`;
  }

  /* ---------------- Condivisione con la famiglia ---------------- */
  // Ogni dato diventa un «record» (chiave → valore). I telefoni si scambiano solo i record cambiati;
  // il servizio Google (sync/piccoli-passi-sync.gs) tiene, per ogni record, la modifica più recente.
  // "var" perché queste variabili servono già durante l'avvio (prima che il codice arrivi qui)
  var SYNC_KID_MAPS = ["foods", "ready", "done", "health", "plan", "ms", "remDone", "teeth", "nido"];
  var SYNC_KID_LISTS = ["growth", "appts", "questions", "diary", "rem"];
  var SYNC_LOCAL_ONLY = ["sync", "activeKid", "evKm", "theme", "installDismissed", "feed", "cookMode", "photoQueue", "photoShare", "me", "onboarded", "lastBackup", "notified"];
  var syncing = false, syncTimer = null, applyingRemote = false, pendingRender = false;
  // Si sta scrivendo in un campo della pagina: si aggiorna quando si esce dal campo
  var touched = false;   // modulo della pagina già toccato e non ancora salvato
  app.addEventListener("input", e => { if (e.target.closest("form")) touched = true; });
  const editing = () => { const a = document.activeElement; return touched || !!a && app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  app.addEventListener("focusout", () => setTimeout(() => { if (pendingRender && sheet.hidden && !editing()) { pendingRender = false; render(true); } }, 0));
  const hashStr = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + str.length.toString(36); };
  function onLocalChange(k) {
    if (applyingRemote || !SYNC_LOCAL_ONLY || SYNC_LOCAL_ONLY.includes(k) || !raw.get("sync", null)) return;
    clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), 2500);
  }
  function flatten() {
    const f = {};
    kids.forEach(k => {
      f["kid:" + k.id] = k;
      SYNC_KID_MAPS.forEach(n => { const o = raw.get("k." + k.id + "." + n, {}) || {}; Object.keys(o).forEach(id => { f["k:" + k.id + ":" + n + ":" + id] = o[id]; }); });
      SYNC_KID_LISTS.forEach(n => (raw.get("k." + k.id + "." + n, []) || []).forEach(x => { if (x && x.id) f["k:" + k.id + ":" + n + ":" + x.id] = x; }));
    });
    const fv = raw.get("favs", {}) || {}; Object.keys(fv).forEach(id => { f["favs:" + id] = fv[id]; });
    (raw.get("myEvents", []) || []).forEach(x => { if (x && x.id) f["myEvents:" + x.id] = x; });
    (raw.get("shop", []) || []).forEach(x => { if (x && x.id) f["shop:" + x.id] = x; });
    const vd = raw.get("videos", {}) || {}; Object.keys(vd).forEach(id => { f["videos:" + id] = vd[id]; });
    const ck = raw.get("checks", {}) || {}; Object.keys(ck).forEach(id => { f["checks:" + id] = ck[id]; });
    const ct = raw.get("contacts", {}) || {}; if (Object.keys(ct).length) f.contacts = ct;
    const hm = raw.get("home", null); if (hm) f.home = hm;
    return f;
  }
  function unflatten(f) {
    const ks = [], per = {}, fv = {}, ev = [], vd = {}, sh = [], ck = {};
    let ct = {}, hm = null;
    Object.keys(f).forEach(key => {
      const v = f[key], p = key.split(":");
      if (p[0] === "kid") ks.push(v);
      else if (p[0] === "k") {
        const kid = p[1], n = p[2], id = p.slice(3).join(":");
        per[kid] = per[kid] || {};
        if (SYNC_KID_LISTS.includes(n)) (per[kid][n] = per[kid][n] || []).push(v);
        else (per[kid][n] = per[kid][n] || {})[id] = v;
      }
      else if (p[0] === "favs") fv[p.slice(1).join(":")] = v;
      else if (p[0] === "myEvents") ev.push(v);
      else if (p[0] === "shop") sh.push(v);
      else if (p[0] === "checks") ck[p.slice(1).join(":")] = v;
      else if (p[0] === "videos") vd[p.slice(1).join(":")] = v;
      else if (key === "contacts") ct = v;
      else if (key === "home") hm = v;
    });
    applyingRemote = true;
    try {
      const old = kids.map(k => k.id);
      kids = ks.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      raw.set("kids", kids);
      old.filter(id => !kids.some(k => k.id === id)).forEach(id => KID_KEYS.forEach(n => raw.del("k." + id + "." + n)));
      kids.forEach(k => {
        const d = per[k.id] || {};
        SYNC_KID_MAPS.forEach(n => raw.set("k." + k.id + "." + n, d[n] || {}));
        SYNC_KID_LISTS.forEach(n => raw.set("k." + k.id + "." + n, (d[n] || []).sort((a, b) => String(a.id).localeCompare(String(b.id)))));
      });
      raw.set("favs", fv); raw.set("myEvents", ev); raw.set("videos", vd); raw.set("contacts", ct); raw.set("checks", ck);
      raw.set("shop", sh.sort((a, b) => String(a.id).localeCompare(String(b.id))));
      if (hm) raw.set("home", hm); else raw.del("home");
    } finally { applyingRemote = false; }
    favs = fv; myEvents = ev; videos = vd; contacts = ct; home = hm; shop = raw.get("shop", []); checks = ck;
    if (!kids.some(k => k.id === activeKid)) activeKid = kids.length ? kids[0].id : null;
    raw.set("activeKid", activeKid);
    loadKid();
  }
  /* --- Cifratura end-to-end: il servizio riceve solo dati cifrati e nomi irriconoscibili --- */
  const bytesToB64u = bytes => {
    let str = "";
    for (let i = 0; i < bytes.length; i += 0x8000) str += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const b64uToBytes = str => {
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/")), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  let codecCache = null;
  async function getCodec(cfg) {
    // Spazi creati prima della cifratura (codici PP1-…): dati in chiaro, come prima
    if (cfg.v !== 2) return { space: cfg.key, keyFor: async n => n, nameFor: k => k, encode: async (n, v) => v, decode: async r => ({ n: r.k, v: r.v }), seal: async b => bytesToB64u(b), open: async s2 => b64uToBytes(s2) };
    if (codecCache && codecCache.secret === cfg.secret) return codecCache.codec;
    const te = new TextEncoder(), sha = async str => new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(str)));
    // Dal codice segreto si ricavano tre chiavi diverse: identificativo dello spazio, cifratura (AES-GCM) e nomi (HMAC)
    const aes = await crypto.subtle.importKey("raw", await sha("pp-enc|" + cfg.secret), "AES-GCM", false, ["encrypt", "decrypt"]);
    const mac = await crypto.subtle.importKey("raw", await sha("pp-mac|" + cfg.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const names = new Map(), keys = new Map();
    const codec = {
      space: "s2-" + bytesToB64u(await sha("pp-space|" + cfg.secret)),
      async keyFor(n) {
        if (!keys.has(n)) {
          const k = "h" + bytesToB64u(new Uint8Array(await crypto.subtle.sign("HMAC", mac, te.encode(n)))).slice(0, 27);
          keys.set(n, k); names.set(k, n);
        }
        return keys.get(n);
      },
      nameFor: k => names.get(k),
      async seal(bytes) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, bytes));
        const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
        return bytesToB64u(out);
      },
      async open(str) {
        const b = b64uToBytes(str);
        return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, aes, b.subarray(12)));
      },
      async encode(n, v) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, te.encode(JSON.stringify({ n, v }))));
        const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
        return bytesToB64u(out);
      },
      async decode(r) {
        try {
          const b = b64uToBytes(r.v);
          const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, aes, b.subarray(12))));
          keys.set(o.n, r.k); names.set(r.k, o.n);
          return o;
        } catch (e) { return null; }
      }
    };
    codecCache = { secret: cfg.secret, codec };
    return codec;
  }

  // Il servizio Google a volte è lento (anche 10 secondi) o risponde con una pagina d'errore:
  // ogni richiesta ha un tempo massimo e, se non riesce, si riprova da soli sempre più di rado.
  var syncAgain = false, syncFails = 0, retryTimer = null;
  async function postSync(url, body) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: ctl.signal });
      const txt = await res.text();
      try { return JSON.parse(txt); }
      catch (e) { throw new Error(res.status === 404 || /impossibile aprire il file|unable to open the file/i.test(txt) ? "il servizio Google è momentaneamente occupato" : "risposta non valida dal servizio"); }
    } catch (err) {
      if (err.name === "AbortError") throw new Error("il servizio Google non ha risposto in tempo");
      // un errore di rete del browser: connessione assente, indirizzo bloccato o pagina d'errore di Google
      if (err instanceof TypeError) throw Object.assign(new Error("il servizio non è raggiungibile da questo telefono"), { net: true });
      throw err;
    } finally { clearTimeout(tm); }
  }
  // Indirizzi di versioni precedenti del servizio centrale: stessi dati (stesso Drive), si passa da soli a quello attuale
  function currentSync() {
    const cfg = raw.get("sync", null), central = centralUrl(), old = (window.PP_CONFIG && PP_CONFIG.previousServiceUrls) || [];
    if (cfg && central && cfg.url !== central && old.includes(cfg.url)) { cfg.url = central; raw.set("sync", cfg); }
    return cfg;
  }
  async function syncNow(manual) {
    const cfg = currentSync();
    if (!cfg) return false;
    if (syncing) {
      // ce n'è già una in corso: se ne fa un'altra appena finisce (e se l'ha chiesta la persona, glielo si dice)
      syncAgain = manual ? "manual" : (syncAgain || "auto");
      if (manual) toast("Sincronizzazione in corso…");
      return false;
    }
    syncing = true; clearTimeout(syncTimer); clearTimeout(retryTimer);
    try {
      const codec = await getCodec(cfg);
      const cur = flatten(), meta = cfg.meta || {}, now = Date.now(), changes = [], startJson = {};
      Object.keys(cur).forEach(n => { startJson[n] = JSON.stringify(cur[n]); });
      if (!cfg.ro) {
        for (const n of Object.keys(cur)) if (meta[n] !== hashStr(startJson[n])) changes.push({ k: await codec.keyFor(n), v: await codec.encode(n, cur[n]), t: now });
        for (const n of Object.keys(meta)) if (!(n in cur)) changes.push({ k: await codec.keyFor(n), v: null, t: now, d: true });
      }
      const since = cfg.full ? 0 : cfg.seq || 0;
      // Il servizio accetta al massimo 2000 modifiche per volta: si mandano a blocchi
      let data, rest = changes;
      const got = new Map();
      do {
        data = await postSync(cfg.url, { key: codec.space, since, changes: rest.slice(0, 1000) });
        if (!data || data.error || !Array.isArray(data.rec)) throw new Error((data && data.error) || "risposta non valida dal servizio");
        data.rec.forEach(r => got.set(r.k, r)); rest = rest.slice(1000);
      } while (rest.length);
      data.rec = [...got.values()];
      // Le cancellazioni arrivano con il solo nome cifrato: dopo un riavvio dell'app i nomi vanno ricalcolati, altrimenti si perdono
      if (data.rec.some(r => r.d && !codec.nameFor(r.k))) for (const n of Object.keys(cur)) await codec.keyFor(n);
      // Lo spazio sul servizio è stato ricreato (id diverso) o ha meno modifiche di quelle già viste: si riallinea tutto
      // Se nel frattempo la condivisione è stata tolta o cambiata su questo telefono, la risposta non vale più
      const stillSame = () => { const live = raw.get("sync", null); return !!live && (live.secret || live.key) === (cfg.secret || cfg.key); };
      if (!stillSame()) return false;
      if (!cfg.full && (data.seq < since || (cfg.epoch && data.id && data.id !== cfg.epoch))) {
        raw.set("sync", Object.assign({}, raw.get("sync", null), { full: true }));
        syncAgain = syncAgain || "auto";
        return false;
      }
      let changed = false;
      const onServer = new Set(), keepDiary = new Set();
      for (const r of data.rec) {
        const nm = codec.nameFor(r.k);
        if (nm) onServer.add(nm);
        // le voci del diario non si cancellano mai davvero (hanno del: true): un «cancellato» arriva da una versione
        // vecchia dell'app che non le conosce, quindi si tengono e si rimandano
        if (r.d && nm && /^(k:[^:]+:(diary|plan|ms|rem|remDone|teeth|nido):|shop:|checks:)/.test(nm) && nm in cur) { keepDiary.add(nm); continue; }
        if (r.d) { if (nm && nm in cur) { delete cur[nm]; changed = true; } continue; }
        const o = await codec.decode(r);
        if (o) onServer.add(o.n);
        if (o && JSON.stringify(cur[o.n]) !== JSON.stringify(o.v)) { cur[o.n] = o.v; changed = true; }
      }
      if (!stillSame()) return false;
      // Modifiche fatte su questo telefono mentre la sincronizzazione era in corso: si tengono e partono al giro dopo
      const latest = flatten(), dirty = [];
      Object.keys(latest).forEach(n => { if (JSON.stringify(latest[n]) !== startJson[n]) { cur[n] = latest[n]; dirty.push(n); } });
      Object.keys(startJson).forEach(n => { if (!(n in latest)) { delete cur[n]; dirty.push(n); } });
      if (changed) unflatten(cur);
      const newMeta = {};
      Object.keys(cur).forEach(n => { newMeta[n] = hashStr(JSON.stringify(cur[n])); });
      dirty.forEach(n => { if (n in startJson) newMeta[n] = hashStr(startJson[n]); else delete newMeta[n]; });
      // Dopo un riallineamento: ciò che il servizio non ha più si rimanda
      let resend = keepDiary.size > 0;
      keepDiary.forEach(n => { delete newMeta[n]; });
      if (cfg.full) Object.keys(cur).forEach(n => { if (!onServer.has(n)) { delete newMeta[n]; resend = true; } });
      const saved = Object.assign({}, raw.get("sync", null), { seq: data.seq, meta: newMeta, last: Date.now(), err: "" });
      if (data.id) saved.epoch = data.id;
      delete saved.full; delete saved.triedCentral;
      raw.set("sync", saved);
      syncFails = 0;
      setTimeout(uploadPhotos, 200);
      if (!cfg.ro && Date.now() - (Number(raw.get("lastBackup", 0)) || 0) > 24 * 3600e3) setTimeout(autoBackup, 1500);
      if (dirty.length || resend) syncTimer = setTimeout(() => syncNow(false), 1500);
      if (changed || manual || /impostazioni/.test(location.hash)) { if (sheet.hidden && !editing()) render(true); else pendingRender = true; }
      if (manual) toast(changed ? "Dati aggiornati dalla famiglia ✅" : "Tutto sincronizzato ✅");
      return true;
    } catch (err) {
      // Servizio dello spazio irraggiungibile: se quello dell'app ha già questo spazio (stesso Drive), si passa lì
      const central = centralUrl();
      if (err && err.net && central && cfg.url !== central && !cfg.triedCentral) {
        try {
          const codec = await getCodec(cfg), probe = await postSync(central, { key: codec.space, since: 0, changes: [] });
          const live = raw.get("sync", null);
          if (probe && probe.seq > 0 && live) { raw.set("sync", Object.assign(live, { url: central, err: "" })); syncAgain = manual ? "manual" : "auto"; return false; }
        } catch (e2) { /* anche il servizio dell'app non risponde */ }
        const live = raw.get("sync", null);
        if (live) raw.set("sync", Object.assign(live, { triedCentral: true }));
      }
      const c = raw.get("sync", null);
      if (c) {
        raw.set("sync", Object.assign(c, { err: String(err && err.message || err) }));
        syncFails++;
        retryTimer = setTimeout(() => syncNow(false), Math.min(300, 15 * Math.pow(2, syncFails - 1)) * 1000);
        if (/impostazioni/.test(location.hash) && sheet.hidden && !editing()) render(true);
      }
      if (manual) toast("Sincronizzazione non riuscita: " + String(err && err.message || err) + ". Riprovo da solo.");
      return false;
    } finally {
      syncing = false;
      updateNetChip();
      if (syncAgain) { const m = syncAgain === "manual"; syncAgain = false; setTimeout(() => syncNow(m), 300); }
    }
  }
  const b64u = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = str => decodeURIComponent(escape(atob(str.replace(/-/g, "+").replace(/_/g, "/"))));
  const centralUrl = () => (window.PP_CONFIG && PP_CONFIG.serviceUrl) || "";
  function inviteCode(c) {
    c = c || raw.get("sync", null);
    if (!c) return "";
    return c.v === 2 ? "PP2-" + b64u(JSON.stringify(Object.assign({ u: c.url, s: c.secret }, c.ro ? { r: 1 } : {}))) : "PP1-" + b64u(JSON.stringify(Object.assign({ u: c.url, k: c.key }, c.ro ? { r: 1 } : {})));
  }
  function parseInvite(text) {
    const m = String(text || "").match(/PP([12])-[A-Za-z0-9_-]+/);
    if (!m) return null;
    try {
      const o = JSON.parse(unb64u(m[0].slice(4)));
      if (!o || !/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)[:/])/.test(o.u)) return null;
      if (m[1] === "2") return String(o.s || "").length >= 20 ? Object.assign({ v: 2, url: o.u, secret: o.s }, o.r ? { ro: true } : {}) : null;
      return String(o.k || "").length >= 20 ? Object.assign({ url: o.u, key: o.k }, o.r ? { ro: true } : {}) : null;
    } catch (e) { return null; }
  }
  function randomKey() { const a = new Uint8Array(24); crypto.getRandomValues(a); return bytesToB64u(a); }
  // Crea un nuovo spazio cifrato sul servizio indicato e carica i dati di questo telefono
  const allPhotoIds = () => kids.flatMap(k => (raw.get("k." + k.id + ".diary", []) || []).filter(x => x && !x.del).flatMap(x => x.photos || []).concat(k.photo || []));
  async function startSpace(url) {
    raw.set("photoQueue", allPhotoIds()); raw.del("photoShare"); raw.del("lastBackup");   // in uno spazio nuovo vanno caricate anche le foto di prima
    raw.set("sync", { v: 2, url, secret: randomKey(), seq: 0, meta: {}, last: 0, err: "" });
    const ok = await syncWithRetry();
    if (!ok) { clearTimeout(retryTimer); raw.del("sync"); }
    return ok;
  }
  // Per attivare o entrare in uno spazio: fino a 3 tentativi, perché il servizio a volte non risponde al primo colpo
  async function syncWithRetry() {
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise(r => setTimeout(r, 2500 * i));
      while (syncing) await new Promise(r => setTimeout(r, 300));
      if (await syncNow(false)) return true;
    }
    return false;
  }

  function syncCard() {
    const c = raw.get("sync", null), central = centralUrl();
    if (!c) return `<div class="card tint-blue">
        <h2>👨‍👩‍👧 Condividi con la famiglia</h2>
        <p class="small">Tu e chi inviti (il partner, i nonni, la babysitter) vedete e modificate gli stessi dati: figli, diario, crescita, agenda, preferiti. I dati vengono <b>cifrati sul telefono</b> prima di partire: chi gestisce il servizio non può leggerli.</p>
        <div class="btn-row">${central ? `<button class="btn" data-act="sync-start">Attiva la condivisione</button>` : `<button class="btn" data-act="sync-setup">Attiva la condivisione</button>`}
          <button class="btn ghost" data-act="sync-join">Ho un codice di invito</button></div>
        ${central ? `<button class="link-btn small" data-act="sync-setup" style="margin-top:10px">Preferisci usare un tuo servizio Google?</button>` : ""}
      </div>`;
    const when = c.last ? new Date(c.last).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "mai";
    const own = c.url !== central;
    return `<div class="card tint-green">
        <h2>👨‍👩‍👧 Condivisione attiva</h2>
        <p class="small">${c.err ? `⚠️ Ultimo tentativo non riuscito: ${esc(c.err)}. Riprovo da solo tra poco.` : "✅ Tutto collegato."} Ultima sincronizzazione riuscita: <b>${esc(when)}</b>.</p>
        <p class="small">${c.v === 2 ? "🔒 Dati cifrati sul telefono: " + (own ? "il vostro servizio Google" : "il servizio dell'app") + " conserva solo dati illeggibili." : "⚠️ Questo spazio è stato creato prima della cifratura: i dati sono leggibili nel Drive di chi ha creato il servizio."}</p>
        ${c.ro ? `<p class="small"><b>👀 Sola lettura:</b> su questo telefono puoi vedere tutto, ma non modificare.</p>` : ""}
        <label class="field"><span>Chi usa questo telefono?</span>
          <input type="text" list="meList" data-change="me" value="${esc(me())}" placeholder="Es. Mamma, Papà, Nonna Lucia" autocomplete="off">
          <datalist id="meList"><option value="Mamma"><option value="Papà"><option value="Nonna"><option value="Nonno"><option value="Babysitter"></datalist></label>
        <p class="small muted" style="margin-top:-6px">Compare accanto a quello che segni nel diario e nella spesa.</p>
        <div class="btn-row">
          <button class="btn" data-act="sync-invite">📨 Invita qualcuno</button>
          <button class="btn ghost" data-act="sync-now">🔄 Sincronizza ora</button>
        </div>
        ${c.err ? `<button class="btn ghost block" data-act="sync-check" style="margin-top:10px">🔍 Verifica il collegamento</button>` : ""}
        ${c.v !== 2 ? `<button class="btn block" data-act="sync-encrypt" style="margin-top:10px">🔒 Passa alla cifratura</button>` : ""}
        <button class="btn ghost block" data-act="backups" style="margin-top:10px">🗂️ Copie di sicurezza</button>
        <button class="btn ghost block" data-act="sync-newfamily" style="margin-top:10px">🏠 Crea uno spazio per un'altra famiglia</button>
        ${own ? `<button class="btn ghost block" data-act="sync-update" style="margin-top:8px">🛠️ Aggiorna il servizio Google</button>` : ""}
        <p class="small muted" style="margin:10px 0 0">Le foto del diario vengono cifrate e condivise con la famiglia; quelle dei piatti restano sul telefono che le ha scattate. Il codice di invito apre tutti i dati della famiglia: mandalo solo a persone di fiducia.</p>
        <button class="btn danger small" data-act="sync-leave" style="margin-top:8px">Scollega questo telefono</button>
      </div>`;
  }

  function openSyncSetup() {
    openSheet(`<h2>👨‍👩‍👧 Attiva la condivisione</h2>
      <p class="small">Si fa <b>una volta sola</b>, meglio dal computer (5 minuti). Crei un piccolo servizio gratuito sul tuo account Google che conserva i dati della famiglia nel tuo Drive.</p>
      <ol class="steps small">
        <li>Apri <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> e crea un <b>nuovo progetto</b> (chiamalo «Piccoli Passi»).</li>
        <li>Cancella il codice che c'è e incolla questo: <button class="btn ghost small" data-act="sync-copy-script" type="button">📋 Copia il codice</button></li>
        <li>Premi <b>Esegui il deployment → Nuovo deployment</b>. Come tipo scegli <b>App web</b>, poi «Esegui come: <b>Me</b>» e «Chi ha accesso: <b>Chiunque</b>». Premi <b>Esegui il deployment</b>.</li>
        <li>Google chiede di <b>autorizzare</b> l'accesso al Drive: scegli il tuo account. Se compare «Google non ha verificato questa app», tocca <b>Avanzate → Vai a Piccoli Passi</b>: è normale, l'app sei tu.</li>
        <li>Copia l'<b>URL dell'app web</b> (finisce con <code>/exec</code>) e incollalo qui sotto.</li>
      </ol>
      <form id="syncSetupForm">
        <label class="field"><span>URL dell'app web</span><input type="text" inputmode="url" autocapitalize="off" autocorrect="off" name="url" required placeholder="https://script.google.com/macros/s/…/exec"></label>
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Collega</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }
  // Per chi ha pubblicato una versione precedente del servizio (serve per le notizie sugli eventi)
  function openSyncUpdate() {
    openSheet(`<h2>🛠️ Aggiorna il servizio Google</h2>
      <p class="small">Serve solo a chi ha creato il servizio (non a chi è stato invitato), quando l'app lo chiede. L'indirizzo non cambia e nessuno deve rifare l'invito.</p>
      <ol class="steps small">
        <li>Apri il progetto «Piccoli Passi» su <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a>.</li>
        <li>Cancella il codice e incolla quello nuovo: <button class="btn ghost small" data-act="sync-copy-script" type="button">📋 Copia il codice</button></li>
        <li>Premi <b>Esegui il deployment → Gestisci deployment</b>, tocca la matita ✏️, in «Versione» scegli <b>Nuova versione</b> e premi <b>Esegui il deployment</b>.</li>
        <li>Se Google lo chiede, autorizza di nuovo (Drive e servizi esterni, che servono per le notizie).</li>
      </ol>
      <div class="btn-row"><button class="btn" data-act="feed-reload" style="flex:1">Fatto, prova le notizie</button><button class="btn ghost" data-act="close">Chiudi</button></div>`);
  }
  function openSyncJoin(prefill) {
    openSheet(`<h2>👨‍👩‍👧 Unisciti alla famiglia</h2>
      <p class="small">Incolla il codice che hai ricevuto (inizia con <b>PP</b>), oppure tutto il messaggio di invito.</p>
      <form id="syncJoinForm">
        <label class="field"><span>Codice di invito</span><textarea name="code" required autocapitalize="off" autocorrect="off" placeholder="PP2-…">${esc(prefill || "")}</textarea></label>
        ${kids.length ? `<p class="small" style="color:var(--danger)">Attenzione: i dati già presenti su questo telefono verranno sostituiti da quelli condivisi.</p>` : ""}
        <div class="btn-row"><button class="btn" type="submit" style="flex:1">Unisciti</button><button class="btn ghost" type="button" data-act="close">Annulla</button></div>
      </form>`);
  }
  // Copie di sicurezza: il servizio fa una copia del file della famiglia una volta alla settimana e ne tiene 6
  async function autoBackup() {
    const c = raw.get("sync", null);
    if (!c) return;
    try {
      const codec = await getCodec(c), res = await postSync(c.url, { action: "backup", key: codec.space });
      if (res && res.ok) raw.set("lastBackup", Date.now());
      else if (res && Array.isArray(res.rec)) raw.set("lastBackup", Date.now()); // servizio senza copie: si riprova domani
    } catch (e) { /* si riprova alla prossima sincronizzazione */ }
  }
  async function openBackups() {
    const c = raw.get("sync", null);
    if (!c) return;
    openSheet(`<h2 id="backups">🗂️ Copie di sicurezza</h2><p class="small muted">Cerco le copie…</p>`);
    let res = null;
    try { const codec = await getCodec(c); res = await postSync(c.url, { action: "backup-list", key: codec.space }); } catch (e) { res = { error: String(e.message || e) }; }
    const body = res && Array.isArray(res.list)
      ? (res.list.length ? `<div class="card" style="padding:0;overflow:hidden">${res.list.map(x => `<div class="food"><span class="st">🗂️</span><span class="grow">${fmt(parseISO(x.d), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}<br><span class="small muted">${Math.max(1, Math.round(x.size / 1024))} KB</span></span><button class="btn ghost small" data-act="backup-restore" data-d="${esc(x.d)}">Ripristina</button></div>`).join("")}</div>`
        : `<p class="small">Ancora nessuna copia: la prima viene fatta in automatico entro un giorno.</p>`)
      : `<p class="small">${res && res.error ? "Non riesco a leggere le copie: " + esc(res.error) : "Il servizio Google va aggiornato alla versione 6 per le copie di sicurezza."}</p>`;
    if (!sheetShows("backups")) return;
    openSheet(`<h2 id="backups">🗂️ Copie di sicurezza</h2>
      <p class="small">Ogni settimana il servizio salva una copia dei dati della famiglia nella cartella «Piccoli Passi - copie» del Drive, <b>cifrata</b> come i dati. Restano le ultime 6. Le foto del diario sono già nella cartella delle foto.</p>
      ${body}
      <p class="small muted">«Ripristina» riporta i dati com'erano quel giorno; quello che avete aggiunto dopo resta.</p>
      <button class="btn ghost block" data-act="close">Chiudi</button>`);
  }
  async function restoreBackup(d) {
    const c = raw.get("sync", null);
    if (!c || !confirm("Ripristinare i dati del " + fmt(parseISO(d), { day: "numeric", month: "long" }) + "? Arriverà anche agli altri telefoni della famiglia.")) return;
    toast("Ripristino in corso…");
    try {
      const codec = await getCodec(c), res = await postSync(c.url, { action: "backup-get", key: codec.space, d });
      if (!res || !Array.isArray(res.rec)) throw new Error((res && res.error) || "copia non disponibile");
      const cur = flatten(), meta = Object.assign({}, c.meta || {});
      let n = 0;
      for (const r of res.rec) { if (r.d) continue; const o = await codec.decode(r); if (o && JSON.stringify(cur[o.n]) !== JSON.stringify(o.v)) { cur[o.n] = o.v; delete meta[o.n]; n++; } }
      unflatten(cur);
      if (!raw.get("sync", null)) return;
      raw.set("sync", Object.assign({}, raw.get("sync", null), { meta }));
      if (sheetShows("backups")) closeSheet();
      if (sheet.hidden) render(true); else pendingRender = true;
      toast(n ? "Ripristinati " + plural(n, "elemento", "elementi") + " ✅" : "I dati sono già uguali a quella copia ✅");
      syncNow(false);
    } catch (e) { toast("Ripristino non riuscito: " + (e.message || e)); }
  }

  // Membri in sola lettura (nonni): l'app non permette modifiche e non invia nulla
  const isRO = () => { const c = raw.get("sync", null); return !!(c && c.ro); };
  const RO_BLOCK = new Set(["log-add", "log-del", "sleep-start", "sleep-stop", "food", "food-again", "food-del", "g-add", "g-del", "ap-add", "ap-del", "ready", "done", "fav",
    "kid-add", "kid-del", "set-sex", "ms-toggle", "plan-slot", "plan-auto", "plan-clear", "shop-add-plan", "shop-toggle", "shop-del", "shop-clear", "rem-add", "rem-done", "rem-del", "ev-add", "ev-del", "home-open", "sync-newfamily", "sync-encrypt", "backup-restore",
    "al-offer", "al-intro", "kid-photo-del", "h-toggle", "q-add", "q-del", "q-toggle", "plan-set", "plan-left", "plan-one", "plan-two", "plan-eat", "plan-opt", "vid-del", "vid-add", "tooth", "tooth-del", "check-toggle", "check-reset", "aid-rem",
    "nido-hand", "nido-paste", "nido-save", "nido-edit", "nido-eat", "nido-day", "nido-meal", "nido-first", "nido-month", "nido-group", "nido-off", "nido-off-del", "nido-off-add", "nido-del", "nido-plan"]);
  // Chi usa questo telefono: compare sulle voci del diario e della spesa
  const me = () => String(raw.get("me", "") || "");
  // Modifiche fatte qui e non ancora arrivate al servizio (per l'indicatore in alto)
  function pendingCount() {
    const c = raw.get("sync", null);
    if (!c || c.ro) return 0;
    const cur = flatten(), meta = c.meta || {};
    let n = 0;
    Object.keys(cur).forEach(k => { if (meta[k] !== hashStr(JSON.stringify(cur[k]))) n++; });
    Object.keys(meta).forEach(k => { if (!(k in cur)) n++; });
    return n;
  }
  function updateNetChip() {
    const b = document.getElementById("netChip"), c = raw.get("sync", null);
    if (!b) return;
    const off = !navigator.onLine, n = c ? pendingCount() : 0;
    b.hidden = !settings || (!off && !n && !(c && c.err));
    b.textContent = off ? "📴" : syncing ? "🔄" : n ? "⏳ " + n : "⚠️";
    b.setAttribute("aria-label", off ? "Senza connessione: le modifiche partiranno quando torni online" : n ? n + " modifiche da inviare alla famiglia" : "Condivisione con un problema: tocca per vedere");
    b.title = b.getAttribute("aria-label");
  }
  window.addEventListener("online", () => { updateNetChip(); if (raw.get("sync", null)) syncNow(false); });
  window.addEventListener("offline", updateNetChip);

  // Verifica del collegamento: cosa raggiunge questo telefono (da mandare a chi aiuta, senza dati personali)
  const sheetShows = id => !sheet.hidden && !!sheet.querySelector("#" + id);
  async function openSyncCheck() {
    const c = raw.get("sync", null);
    if (!c) return;
    const central = centralUrl(), idOf = u => { const m = String(u).match(/\/s\/([^/]+)\//); return m ? "…" + m[1].slice(-8) : String(u).replace(/^https?:\/\//, "").slice(0, 40); };
    const rows = [];
    let shown = false;
    const draw = done => (shown && !sheetShows("syncCheck")) ? null : (shown = true) && openSheet(`<h2 id="syncCheck">🔍 Verifica del collegamento</h2>
      <div class="card" style="padding:0;overflow:hidden">${rows.map(r => `<div class="food"><span class="st">${r.ok == null ? "⏳" : r.ok ? "✅" : "❌"}</span><span class="grow">${esc(r.t)}<br><span class="small muted">${esc(r.d || "")}</span></span></div>`).join("")}</div>
      <p class="small muted">${done ? "Se qualcosa è ❌, fai uno screenshot di questa pagina e mandalo a chi ti aiuta: non contiene dati personali." : "Verifico…"} Versione ${VERSION}.</p>
      <button class="btn ghost block" data-act="close">Chiudi</button>`);
    const step = async (t, fn) => {
      const r = { t, ok: null }; rows.push(r); draw(false);
      const t0 = Date.now();
      try { r.d = await fn(); r.ok = true; } catch (e) { r.ok = false; r.d = String(e && e.message || e); }
      r.d = (r.d || "") + " · " + ((Date.now() - t0) / 1000).toFixed(1) + " s";
      draw(false);
    };
    const getJson = async u => {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
      try { const res = await fetch(u, { signal: ctl.signal, cache: "no-store" }); const txt = await res.text(); try { return JSON.parse(txt); } catch (e) { throw new Error("risposta " + res.status + " non valida: " + txt.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 80)); } }
      catch (e) { if (e.name === "AbortError") throw new Error("nessuna risposta in 30 secondi"); throw new Error(e instanceof TypeError ? "non raggiungibile (" + e.message + ")" : e.message); }
      finally { clearTimeout(tm); }
    };
    await step("Internet", async () => { await fetch(location.origin + location.pathname + "manifest.webmanifest?ping=" + Date.now(), { cache: "no-store" }); return navigator.onLine ? "collegato" : "il telefono risulta offline"; });
    await step("Servizio di questo spazio " + idOf(c.url), async () => { const j = await getJson(c.url); return j.app === "piccoli-passi" ? "risponde (versione " + (j.v || "1-2") + ")" : "risponde, ma non è il servizio di Piccoli Passi"; });
    if (central && central !== c.url) await step("Servizio dell'app " + idOf(central), async () => { const j = await getJson(central); return "risponde (versione " + (j.v || "1-2") + ")"; });
    await step("Spazio della famiglia", async () => {
      const codec = await getCodec(c), j = await postSync(c.url, { key: codec.space, since: 0, changes: [] });
      if (j.error) throw new Error(j.error);
      return j.seq > 0 ? "trovato, con " + plural(j.rec.length, "elemento", "elementi") : "non trovato: chi ha invitato deve aprire l'app e sincronizzare";
    });
    draw(true);
  }

  function openInvite(ro) {
    ro = ro || isRO();   // chi è in sola lettura può invitare solo in sola lettura
    const code = inviteCode(ro ? Object.assign({}, raw.get("sync", null), { ro: true }) : null);
    const link = location.origin + location.pathname + "#/unisciti/" + code;
    const text = "Ti invito a seguire " + (kids.length === 1 && kids[0].name ? kids[0].name : "i nostri bimbi") + " con me su Piccoli Passi 🌱\n\n1) Apri l'app: " + location.origin + location.pathname +
      "\n2) Su iPhone aggiungila alla schermata Home e aprila da lì\n3) Tocca «Ho un codice di invito» e incolla questo codice:\n\n" + code + "\n\nOppure, se apri l'app nel browser, usa direttamente questo link: " + link;
    openSheet(`<h2>📨 Invita qualcuno</h2>
      ${isRO() ? "" : `<div class="segmented"><button class="${ro ? "" : "on"}" data-act="sync-invite">✏️ Può modificare</button><button class="${ro ? "on" : ""}" data-act="sync-invite-ro">👀 Solo lettura</button></div>`}
      <p class="small">${ro ? "Per i nonni o la babysitter: chi lo riceve <b>vede</b> diario, foto, crescita e agenda, ma <b>non può cambiare niente</b>. L'app lo rispetta su quel telefono; il codice resta comunque riservato alla famiglia." : "Per il partner: chi lo riceve vedrà e potrà modificare tutti i dati della famiglia."} Mandalo per esempio su WhatsApp.</p>
      <textarea readonly class="invite-box" id="inviteText">${esc(text)}</textarea>
      <div class="btn-row">${navigator.share ? `<button class="btn" data-act="sync-share" style="flex:1">📤 Condividi</button>` : ""}<button class="btn ghost" data-act="sync-copy-invite" style="flex:1">📋 Copia</button></div>
      <button class="btn ghost block" data-act="close" style="margin-top:8px">Chiudi</button>`);
    sheet.dataset.invite = text;
  }
  // Uno spazio nuovo e separato sullo stesso servizio Google: altro codice, altro file, nessun dato in comune
  function openNewFamily() {
    const c = raw.get("sync", null);
    if (!c) return;
    const code = inviteCode({ v: 2, url: c.url, secret: randomKey() });
    const link = location.origin + location.pathname;
    const text = "Ti ho preparato Piccoli Passi 🌱, un'app per seguire svezzamento, crescita e giochi del tuo bimbo.\n\n1) Apri l'app: " + link +
      "\n2) Su iPhone aggiungila alla schermata Home e aprila da lì\n3) Tocca «Ho un codice di invito» e incolla questo codice:\n\n" + code +
      "\n\nÈ uno spazio tutto vostro: non vedrete i nostri dati e noi non vedremo i vostri. Poi da Impostazioni potrai invitare anche il papà.";
    openSheet(`<h2>🏠 Spazio per un'altra famiglia</h2>
      <p class="small">Questo codice crea uno spazio <b>nuovo e separato</b>: chi lo usa parte da zero, non vede i vostri figli e voi non vedete i suoi. Poi potrà invitare a sua volta il partner o i nonni.</p>
      <p class="small muted">I dati di quella famiglia vengono salvati in un file separato nel <b>tuo</b> Google Drive. Se preferisci che restino solo loro, possono attivare la condivisione con il loro account Google.</p>
      <textarea readonly class="invite-box" id="inviteText">${esc(text)}</textarea>
      <div class="btn-row">${navigator.share ? `<button class="btn" data-act="sync-share" style="flex:1">📤 Condividi</button>` : ""}<button class="btn ghost" data-act="sync-copy-invite" style="flex:1">📋 Copia</button></div>
      <button class="btn ghost block" data-act="close" style="margin-top:8px">Chiudi</button>`);
    sheet.dataset.invite = text;
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) { /* ignore */ }
      ta.remove(); return ok;
    }
  }
  async function joinFamily(code) {
    const inv = parseInvite(code);
    if (!inv) { toast("Codice di invito non valido"); return; }
    if (kids.length && !confirm("Sostituire i dati di questo telefono con quelli condivisi dalla famiglia?")) return;
    // Prima di togliere i dati di questo telefono si controlla che il servizio risponda
    if (kids.length) {
      toast("Controllo il collegamento…");
      let probe = null;
      for (let i = 0; i < 3 && !probe; i++) {
        if (i) await new Promise(r => setTimeout(r, 1500 * i));
        try { const c = await getCodec(inv), r = await postSync(inv.url, { key: c.space, since: 0, changes: [] }); if (r && Array.isArray(r.rec)) probe = r; } catch (e) { /* riprovo */ }
      }
      if (!probe) { toast("Il servizio non risponde: i tuoi dati sono ancora qui, riprova tra poco"); return; }
      if (!probe.rec.length && !inv.ro) {
        // spazio ancora vuoto: non c'è niente da scaricare, si caricano i dati di questo telefono
        raw.set("photoQueue", allPhotoIds()); raw.del("photoShare"); raw.del("lastBackup");
        raw.set("sync", Object.assign({}, inv, { seq: 0, meta: {}, last: 0, err: "" }));
        closeSheet();
        const ok0 = await syncWithRetry();
        location.hash = "#/oggi"; render(false);
        toast(ok0 ? "Collegato! Lo spazio era vuoto: ho caricato i tuoi dati ✅" : "Il servizio non risponde ancora: riprovo da solo");
        return;
      }
    }
    applyingRemote = true;
    try { Object.keys(localStorage).filter(k => /^pp\.(k\.|kids$|favs$|myEvents$|videos$|contacts$|home$|shop$|checks$|photoQueue$)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
    applyingRemote = false;
    kids = []; favs = {}; myEvents = []; videos = {}; contacts = {}; home = null; shop = []; checks = {}; activeKid = null; raw.set("activeKid", null); loadKid();
    raw.set("sync", Object.assign({}, inv, { seq: 0, meta: {}, last: 0, err: "" }));
    closeSheet(); toast("Collegamento in corso…"); render(false);
    const ok = await syncWithRetry();
    location.hash = "#/oggi"; render(false);
    if (ok && kids.length && !raw.get("onboarded", false)) setTimeout(() => openTour(0), 600);
    toast(ok ? (kids.length ? "Benvenuto in famiglia! 🎉" : "Collegato! Ora inserisci il tuo bimbo per iniziare 🌱") : "Il servizio non risponde ancora: riprovo da solo");
  }

  /* ---------------- Scelta del comune (OpenStreetMap + Wikidata) ---------------- */
  let homeResults = [];
  const placeName = a => a && (a.city || a.town || a.village || a.municipality || a.hamlet);
  const provOf = a => ((a && (a.county || a.state_district || a.province)) || "").replace(/^Provincia di /, "");
  async function searchComune(q) {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=it&addressdetails=1&extratags=1&limit=10&accept-language=it&q=" + encodeURIComponent(q));
    const list = await r.json();
    const seen = {};
    return list.map(x => ({ name: placeName(x.address) || x.name, prov: provOf(x.address), region: (x.address && x.address.state) || "",
      lat: Number(x.lat), lon: Number(x.lon), wd: (x.extratags && x.extratags.wikidata) || "" }))
      .filter(x => x.name && !seen[x.name + x.prov] && (seen[x.name + x.prov] = true));
  }
  function setHome(h) {
    home = { name: h.name, prov: h.prov || "", region: h.region || "", lat: Number(Number(h.lat).toFixed(4)), lon: Number(Number(h.lon).toFixed(4)), wd: h.wd || "" };
    raw.del("feed");
    S.set("home", home); closeSheet(); toast("Comune impostato: " + home.name + " 📍"); render(true);
    enrichHome(true);
  }
  // Wikidata: sito ufficiale (P856) e codice ISTAT (P635) del Comune; sito dell'azienda sanitaria
  const WD_API = "https://www.wikidata.org/w/api.php?format=json&origin=*&";
  async function wdClaims(qid) {
    const j = await (await fetch(WD_API + "action=wbgetentities&props=claims&ids=" + encodeURIComponent(qid))).json();
    return (j.entities && j.entities[qid] && j.entities[qid].claims) || {};
  }
  const wdValue = (claims, p) => {
    const list = (claims[p] || []).filter(c => c.mainsnak && c.mainsnak.datavalue);
    const best = list.find(c => c.rank === "preferred") || list.find(c => c.rank !== "deprecated");
    return best ? best.mainsnak.datavalue.value : null;
  };
  async function findAslSite(aslName) {
    const j = await (await fetch(WD_API + "action=wbsearchentities&language=it&uselang=it&type=item&limit=5&search=" + encodeURIComponent(aslName))).json();
    for (const it of (j.search || [])) {
      if (!/sanitari|salute|ULSS|ASL|ATS|ASP|AUSL|USL/i.test((it.description || "") + " " + (it.label || ""))) continue;
      const site = wdValue(await wdClaims(it.id), "P856");
      if (site) return site;
    }
    return null;
  }
  let enriching = false;
  async function enrichHome(force) {
    const h = homeOf();
    if (!h || enriching || (!force && h.enriched && Date.now() - h.enriched < 30 * 864e5)) return;
    enriching = true;
    try {
      let qid = h.wd;
      if (!qid) {
        const found = (await searchComune(h.name + (h.prov ? ", " + h.prov : ""))).find(x => x.name === h.name);
        qid = found ? found.wd : "";
      }
      const upd = { enriched: Date.now(), wd: qid || "" };
      if (qid) {
        const cl = await wdClaims(qid);
        upd.site = wdValue(cl, "P856") || "";
        upd.istat = wdValue(cl, "P635") || "";
      }
      const a = window.aslFor ? aslFor(h) : null;
      if (a && a.certain && !a.site) upd.aslSite = await findAslSite(a.name) || "";
      if (homeOf() && homeOf().name === h.name) { home = Object.assign({}, home, upd); S.set("home", home); if (sheet.hidden && !editing()) render(true); }
    } catch (e) { /* senza connessione si riprova la prossima volta */ }
    finally { enriching = false; }
  }
  function openHomePicker() {
    const h = homeOf();
    openSheet(`<h2>📍 Il tuo comune</h2>
      <p class="small">Serve per eventi e luoghi vicini, per trovare il sito del Comune e la vostra azienda sanitaria (ASL), e per il pronto soccorso più vicino.${h ? ` Ora: <b>${esc(h.name)}</b>.` : ""}</p>
      <form id="homeForm" class="row"><input type="search" name="q" class="grow" placeholder="Scrivi il nome del comune" required autofocus><button class="btn" type="submit">Cerca</button></form>
      <div id="homeResults"></div>
      <div class="btn-row"><button class="btn ghost" data-act="home-gps">📍 Usa la mia posizione</button><button class="btn ghost" data-act="close">Chiudi</button></div>
      <p class="small muted">Il nome viene cercato su OpenStreetMap e il sito del Comune su Wikidata, due servizi pubblici e gratuiti.</p>`);
  }
  function useMyPosition() {
    if (!navigator.geolocation) { toast("Questo telefono non permette di leggere la posizione"); return; }
    toast("Cerco la tua posizione…");
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      let name = "La tua zona", prov = "", region = "", wd = "";
      try {
        const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1&extratags=1&accept-language=it&lat=" + lat + "&lon=" + lon);
        const j = await r.json();
        name = placeName(j.address) || name; prov = provOf(j.address); region = (j.address && j.address.state) || "";
        wd = (j.extratags && j.extratags.wikidata) || "";
      } catch (e) { /* senza connessione resta «La tua zona» */ }
      setHome({ name, prov, region, lat, lon, wd });
    }, () => toast("Non ho il permesso di leggere la posizione: cerca il comune per nome"), { timeout: 15000, maximumAge: 600000 });
  }

  /* ---------------- Impostazioni ---------------- */
  function viewSettings() {
    return `
      <form class="card" id="settingsForm">
        <h2>👶 Profilo di ${ofName()}</h2>
        <label class="field"><span>Nome</span><input type="text" name="name" value="${esc(settings.name || "")}" autocomplete="off"></label>
        <label class="field"><span>Data di nascita</span><input type="date" name="birth" value="${esc(settings.birth || "")}" max="${iso(today0())}" required></label>
        <label class="field"><span>Curve di crescita</span><select name="sex"><option value="m" ${settings.sex !== "f" ? "selected" : ""}>Maschio</option><option value="f" ${settings.sex === "f" ? "selected" : ""}>Femmina</option></select></label>
        <label class="field"><span>Allattamento</span><select name="feed">${[["seno", "🤱 Al seno"], ["artificiale", "🍼 Artificiale (biberon)"], ["misto", "🤱🍼 Misto"]].map(([k, l]) => `<option value="${k}" ${(settings.feed || "seno") === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <small class="muted">Nel diario «Latte» parte già con seno o biberon; con il misto ripropone l'ultimo che hai segnato.</small></label>
        <div class="field"><span>Foto nella pagina Oggi</span></div>
        <div class="btn-row" style="margin:0 0 14px"><label class="btn ghost small" style="cursor:pointer">📷 ${settings.photo ? "Cambia foto" : "Scegli una foto"}<input type="file" accept="image/*" data-act="kid-photo" hidden></label>
          ${settings.photo ? `<button class="btn ghost small" type="button" data-act="kid-photo-del">Togli la foto</button>` : ""}</div>
        <div class="btn-row" style="margin-top:0"><button class="btn" type="submit">Salva</button>
          ${kids.length > 1 ? `<button class="btn danger" type="button" data-act="kid-del">Elimina profilo</button>` : ""}</div>
      </form>
      <div class="card">
        <h2>👨‍👩‍👧‍👦 I vostri figli</h2>
        <div style="margin:0 -16px">${kids.map(kidRow).join("")}</div>
        <button class="btn ghost block" data-act="kid-add" style="margin-top:10px">➕ Aggiungi un figlio</button>
      </div>
      <div class="card">
        <h2>📍 Il tuo comune</h2>
        ${homeOf() ? `<p class="small" style="margin-bottom:4px"><b>${esc(homeOf().name)}</b>${homeOf().prov ? " (" + esc(homeOf().prov) + ")" : ""}</p>
          <p class="small muted">${myAsl() ? "Azienda sanitaria: " + esc(myAsl().name) + (myAsl().certain ? "" : " (da verificare)") : ""}${homeOf().site ? " · Sito del Comune: " + esc(domainOf(homeOf().site)) : ""}</p>`
          : `<p class="small">Non ancora impostato. Serve per eventi e luoghi vicini, il sito del Comune, l'azienda sanitaria e il pronto soccorso più vicino.</p>`}
        <div class="btn-row"><button class="btn" data-act="home-open">${homeOf() ? "Cambia comune" : "Imposta il comune"}</button></div>
      </div>
      <div class="card">
        <h2>🎨 Aspetto</h2>
        <div class="segmented" style="margin-bottom:0">
          ${[["auto", "📱 Automatico"], ["light", "☀️ Chiaro"], ["dark", "🌙 Scuro"]].map(([v, l]) => `<button class="${theme === v ? "on" : ""}" data-act="set-theme" data-v="${v}">${segLabel(l)}</button>`).join("")}
        </div>
        <p class="small muted" style="margin:8px 0 0">«Automatico» segue l'impostazione del telefono.</p>
      </div>
      ${installCard(true)}
      ${syncCard()}
      <div class="card">
        <h2>💾 Backup</h2>
        <p class="small">Salva una copia di tutti i dati in un file, da conservare o da importare su un telefono nuovo. Le foto (del diario e dei piatti) non sono incluse: con la condivisione attiva quelle del diario restano comunque sul servizio, cifrate.</p>
        <div class="btn-row">
          <button class="btn ghost" data-act="export">⬇️ Esporta</button>
          <button class="btn ghost" data-act="export-photos">⬇️ Esporta con le foto</button>
          <label class="btn ghost" style="cursor:pointer">⬆️ Importa<input type="file" accept="application/json,.json" data-act="import" hidden></label>
        </div>
      </div>
      <div class="card">
        <h2>🔐 Dove sono i tuoi dati</h2>
        <ul class="small">
          <li><b>Sul telefono:</b> profili, diario, crescita, agenda, preferiti e foto restano in questa app.</li>
          <li><b>Condivisione (se attiva):</b> i dati partono già <b>cifrati</b> con il codice di famiglia; il servizio li conserva senza poterli leggere. Lo stesso vale per le foto del diario, salvate cifrate in una cartella del Drive di chi gestisce il servizio. Le foto dei piatti non vengono inviate.</li>
          <li><b>Comune:</b> il nome viene cercato su OpenStreetMap e il sito del Comune o dell'ASL su Wikidata. Non viene inviato nient'altro.</li>
          <li><b>Notizie sugli eventi:</b> per cercarle su Google News si invia solo il nome del comune, al servizio dell'app oppure, se non c'è, ai lettori pubblici di notizie rss2json.com e allorigins.win.</li>
          <li><b>Video:</b> YouTube riceve la richiesta solo quando premi play.</li>
        </ul>
      </div>
      <div class="card">
        <h2>ℹ️ Informazioni</h2>
        <button class="btn ghost small" data-act="tour" data-i="0" style="margin-bottom:10px">📘 Rivedi la guida all'app</button>
        <p class="small">Piccoli Passi raccoglie indicazioni basate sulle raccomandazioni di OMS, Ministero della Salute, Società Italiana di Pediatria, ESPGHAN e del programma Nati per Leggere. <b>Non sostituisce il parere del pediatra</b>: per ogni dubbio sulla salute o sull'alimentazione del tuo bambino, rivolgiti a lui.</p>
        <p class="small"><b>In emergenza chiama il 118.</b></p>
        <p class="small muted">Versione ${VERSION}</p>
        <button class="btn danger small" data-act="reset">🗑️ Cancella tutti i dati</button>
      </div>`;
  }

  /* ---------------- Eventi UI ---------------- */
  document.addEventListener("click", async e => {
    const t = e.target.closest("[data-act]");
    if (!t || t.tagName === "INPUT" && t.type === "file") return;
    const act = t.dataset.act;
    if (isRO() && RO_BLOCK.has(act)) { e.preventDefault(); toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); return; }
    switch (act) {
      case "set": ui[t.dataset.k] = t.dataset.v; render(true); break;
      case "set-bool": ui[t.dataset.k] = t.dataset.v === "1"; render(true); break;
      case "toggle": ui[t.dataset.k] = !ui[t.dataset.k]; render(true); break;
      case "kid-switch":
        if (t.dataset.id !== activeKid) { switchKid(t.dataset.id); toast("Ora vedi " + (settings.name || "il profilo selezionato")); }
        closeSheet(); render(false); break;
      case "kid-add": openAddKid(); break;
      case "kid-del":
        if (kids.length > 1 && confirm("Eliminare il profilo di " + (settings.name || "questo bimbo") + " con diario, crescita e agenda? Non si può annullare.")) {
          const id = activeKid;
          diaryAll().flatMap(x => x.photos || []).concat(settings.photo || []).forEach(dropPhoto);
          KID_KEYS.forEach(k => raw.del("k." + id + "." + k));
          kids = kids.filter(k => k.id !== id); raw.set("kids", kids);
          switchKid(kids[0].id); toast("Profilo eliminato"); location.hash = "#/oggi"; render(false);
        }
        break;
      case "play": openVideo(t.dataset.id, t.dataset.t); break;
      case "sync-setup": openSyncSetup(); break;
      case "sync-start":
        toast("Attivo la condivisione…");
        if (await startSpace(centralUrl())) { toast("Condivisione attiva ✅ Ora puoi invitare qualcuno"); render(true); openInvite(); }
        else toast("Non riesco a collegarmi al servizio: riprova più tardi");
        break;
      case "sync-encrypt": {
        const old = raw.get("sync", null);
        if (!old || !confirm("Creo un nuovo spazio cifrato con tutti i dati di questo telefono. Dopo dovrai mandare il nuovo invito agli altri membri della famiglia. Procedo?")) break;
        toast("Creo lo spazio cifrato…");
        if (await startSpace(old.url)) { toast("Fatto 🔒 Ora manda il nuovo invito alla famiglia"); render(true); openInvite(); }
        else { raw.set("sync", old); toast("Non riesco a collegarmi: riprova più tardi"); }
        break;
      }
      case "home-gps": useMyPosition(); break;
      case "home-open": openHomePicker(); break;
      case "home-pick": { const hh = homeResults[Number(t.dataset.i)]; if (hh) setHome(hh); break; }
      case "sync-join": openSyncJoin(""); break;
      case "sync-now": raw.del("photoShare"); syncNow(true); break;
      case "sync-check": openSyncCheck(); break;
      case "backups": openBackups(); break;
      case "ms-toggle": toggleMilestone(t.dataset.k); break;
      case "tour": openTour(Number(t.dataset.i)); break;
      case "tour-end": raw.set("onboarded", true); closeSheet(); break;
      case "nido-stop": case "nido-hand": case "nido-paste": case "nido-week-add": case "nido-week-del": case "nido-blocks": case "nido-save": case "nido-day": case "nido-meal": case "nido-first": case "nido-month": case "nido-group":
      case "nido-off": case "nido-off-del": case "nido-off-add": case "nido-del": case "nido-plan": nidoAction(act, t); break;
      case "week-move": ui.wStart = iso(addDays(weekStart(), Number(t.dataset.d))); render(true); break;
      case "plan-slot": openPlanSlot(t.dataset.d, t.dataset.m); break;
      case "plan-open": openSlotMenu(t.dataset.d, t.dataset.m); break;
      case "plan-set": {
        const { d, m, id } = t.dataset, res = setPlan(d, m, id);
        if (parseRoute().view !== "settimana") ui.wStart = iso(mondayOf(parseISO(d)));
        closeSheet(); render(true);
        if (!id) toast(res.lost ? "Pasto libero. La seconda dose va mangiata in un altro pasto" : "Pasto lasciato libero");
        else if (res.second) toast("Cucini 2 dosi " + whenTxt(d, m) + ": la seconda è " + whenTxt(res.second.d, res.second.m) + " 🥡");
        else if (batch() === 2 && canKeep(recipeById(id))) toast("Aggiunta " + whenTxt(d, m) + ". La seconda dose non ha posto entro il giorno dopo: tocca un pasto per metterla");
        else toast("Aggiunta " + whenTxt(d, m) + " ✅");
        break;
      }
      case "plan-left": setLeft(t.dataset.d, t.dataset.m, t.dataset.src); closeSheet(); render(true); toast("Seconda dose spostata qui 🥡"); break;
      case "plan-one": setDoses(t.dataset.d, t.dataset.m, false); closeSheet(); render(true); toast("Una dose sola: il posto della seconda è libero"); break;
      case "plan-two": { const sec = setDoses(t.dataset.d, t.dataset.m, true); closeSheet(); render(true); toast(sec ? "La seconda dose è " + whenTxt(sec.d, sec.m) + " 🥡" : "Nessun pasto libero entro il giorno dopo: scegli tu dove metterla"); break; }
      case "plan-eat": {
        const { d, m } = t.dataset, r = recipeById(slotOf(d, m));
        if (r) openLog("pasto", d, null, { foods: [...new Set(mealFull(d, m).ids)], rec: r.id, slot: m, time: d === iso(today0()) ? nowHM() : { pranzo: "12:30", merenda: "16:00", cena: "19:00" }[m] });
        break;
      }
      case "nido-slot": openNidoSlot(t.dataset.d, t.dataset.m); break;
      case "nido-eat": { const { d, m } = t.dataset, n = nidoAt(d, m); if (n) openLog("pasto", d, null, { foods: n.ids, rec: "nido", slot: m, note: n.t, time: m === "merenda" ? "15:30" : "12:00" }); break; }
      case "nido-edit": openNidoEdit(Number(t.dataset.w), Number(t.dataset.k)); break;
      case "day-eval": openDayEval(t.dataset.d); break;
      case "week-eval": openWeekEval(); break;
      case "plan-opts": openPlanOpts(); break;
      case "plan-opt": {
        const k = t.dataset.k, v = Number(t.dataset.v);
        settings = Object.assign({}, settings, { [k]: k === "snack" ? !!v : v || undefined }); S.set("settings", settings);
        if (weekDays(weekStart()).some(d => (plan[d] || {}).auto)) autoPlan();
        openPlanOpts(); render(true); break;
      }
      case "menu-pdf": openMenuPdf(); break;
      case "check-toggle": checks[t.dataset.key] = t.checked ? iso(today0()) : null; S.set("checks", checks); render(true); break;
      case "check-reset": if (confirm("Togliere tutte le spunte di questa lista?")) { Object.keys(checks).filter(k => k.startsWith(t.dataset.id + ".")).forEach(k => { checks[k] = null; }); S.set("checks", checks); render(true); } break;
      case "tooth": openTooth(t.dataset.id); break;
      case "tooth-del": setTooth(t.dataset.id, null); closeSheet(); toast("Tolto, anche dal diario"); render(true); break;
      case "noise-play": noisePlay(t.dataset.k); render(true); break;
      case "noise-stop": noiseStop(); render(true); break;
      case "noise-timer": noiseMin = Number(t.dataset.v); if (noise && (noiseMin || 60) > noise.mins - noise.a.currentTime / 60) noisePlay(noise.kind); else if (noise) noise.end = noiseMin ? Date.now() + noiseMin * 6e4 : 0; render(true); break;
      case "aid-rem": { const x = AIDS.find(v => v.id === t.dataset.id); if (x) openRem(null, null, { e: x.e, t: x.t, kind: "once", start: iso(aidDue(x)), time: "09:00", note: x.site }); break; }
      case "pdf-ped": { const n = Number(ui.pedN || 14); await sendFile(pedPdf(n), "riepilogo-" + slug() + "-" + iso(today0()) + ".pdf", "application/pdf", t.dataset.v === "share"); break; }
      case "pdf-care": {
        const cf = app.querySelector("#careForm");
        if (touched && cf && !isRO()) cf.requestSubmit();   // campi scritti e non ancora salvati
        await sendFile(carePdf(), "scheda-" + slug() + ".pdf", "application/pdf", t.dataset.v === "share"); break;
      }
      case "search-word": ui.gQ = t.dataset.v; render(true); break;
      case "jump": {
        try { Object.assign(ui, JSON.parse(t.dataset.set || "{}")); } catch (err) { /* voce senza impostazioni */ }
        if (location.hash === t.dataset.to) render(false); else location.hash = t.dataset.to;
        const cid = ui.healthTab === "cura" && ui.careOpen;
        if (cid) setTimeout(() => { const d = app.querySelector(`[data-care="${cid}"]`); if (d) d.scrollIntoView({ block: "start" }); }, 120);
        break;
      }
      case "pdf-opt": ui.pdf[t.dataset.k] = !ui.pdf[t.dataset.k]; openMenuPdf(); break;
      case "pdf-menu": await sendFile(menuPdf(ui.pdf || {}), "menu-" + iso(weekStart()) + ".pdf", "application/pdf", t.dataset.v === "share"); closeSheet(); break;
      case "plan-auto": {
        const res = autoPlan();
        const fr = res.fresh.length ? ", " + (res.fresh.length === 1 ? "1 cibo nuovo (✨)" : res.fresh.length + " cibi nuovi (✨)") : "";
        toast(res.n ? (res.moved ? "Le pappe partono " + fmt(parseISO(res.from), { weekday: "long", day: "numeric", month: "long" }) + ", ai 6 mesi. " : "") + "Proposte " + plural(res.n, "pappa", "pappe") + (batch() === 2 ? " cucinando " + plural(res.cooked, "volta", "volte") : "") + fr
          : res.empty ? "Nessuna ricetta adatta ai cibi provati: segna nel diario i cibi che ha già assaggiato" : "La settimana è già piena: tocca una pappa per cambiarla");
        render(true); break;
      }
      case "plan-clear": if (confirm("Svuotare il piano di questa settimana?")) { const st = weekStart(); weekDays(st).forEach(d => { if (plan[d]) { MEAL_KEYS.forEach(m => clearSlot(d, m)); plan[d] = { pranzo: null, cena: null }; } }); S.set("plan", plan); render(true); } break;
      case "plan-recipe": {
        const r = recipeById(t.dataset.id), days = Array.from({ length: 7 }, (_, i) => addDays(today0(), i));
        if (r) openSheet(`<h2>🗓️ ${esc(r.t)}</h2><p class="small muted">Quando la prepari?</p><div class="card" style="padding:0;overflow:hidden">${days.map(d => MEALS.filter(([m]) => (m === "merenda") === ["merenda", "colazione"].includes(r.cat)).map(([m, l]) => `<button class="food" data-act="plan-set" data-d="${iso(d)}" data-m="${m}" data-id="${r.id}"><span class="st">${l.split(" ")[0]}</span><span class="grow">${fmt(d, { weekday: "long", day: "numeric", month: "short" })} · ${l.split(" ")[1]}${(plan[iso(d)] || {})[m] ? `<br><span class="small muted">al posto di: ${esc((recipeById(plan[iso(d)][m]) || {}).t || "")}</span>` : ""}</span></button>`).join("")).join("")}</div><button class="btn ghost block" data-act="close" style="margin-top:10px">Chiudi</button>`);
        break;
      }
      case "shop-add-plan": { const n = planIngredientsToShop(); toast(n ? plural(n, "ingrediente aggiunto", "ingredienti aggiunti") + " alla spesa 🛒" : "Niente da aggiungere: pianifica qualche pappa o sono già in lista"); if (n && !/spesa/.test(location.hash)) location.hash = "#/spesa"; else render(true); break; }
      case "shop-toggle": { const x = shop.find(v => v.id === t.dataset.id); if (x) { x.done = !x.done; S.set("shop", shop); render(true); } break; }
      case "shop-del": shop = shop.map(v => (v.id === t.dataset.id ? { id: v.id, del: true } : v)); S.set("shop", shop); render(true); break;
      case "shop-clear": shop = shop.map(v => (v.done && !v.del ? { id: v.id, del: true } : v)); S.set("shop", shop); render(true); break;
      case "rem-add": openRem(Number(t.dataset.i)); break;
      case "rem-edit": openRem(null, t.dataset.id); break;
      case "rem-del": if (confirm("Eliminare questo promemoria?")) { rem = rem.map(r => (r.id === t.dataset.id ? { id: r.id, del: true } : r)); S.set("rem", rem); closeSheet(); render(true); } break;
      case "rem-done": remDone[t.dataset.key] = !remDone[t.dataset.key]; S.set("remDone", remDone); render(true); break;
      case "rem-ics": { const r = rem.find(x => x.id === t.dataset.id); if (r) download("promemoria-" + r.id + ".ics", remIcs(r), "text/calendar;charset=utf-8"); break; }
      case "auto-ics": { const x = autoReminders().find(y => y.id === t.dataset.id); if (x) download(x.id.replace(/:/g, "-") + ".ics", autoIcs(x), "text/calendar;charset=utf-8"); break; }
      case "notif-on": if ("Notification" in window) Notification.requestPermission().then(() => { render(true); checkNotify(); }); break;
      case "backup-restore": restoreBackup(t.dataset.d); break;
      case "net-chip": if (!navigator.onLine) toast("📴 Sei senza connessione: quello che segni resta sul telefono e parte da solo quando torni online"); else { location.hash = "#/impostazioni"; syncNow(true); } break;
      case "cal-day": ui.dSel = t.dataset.d === iso(today0()) ? null : t.dataset.d; ui.dMon = t.dataset.d.slice(0, 7) + "-01"; ui.dTab = "cal"; if (!/diario/.test(location.hash)) location.hash = "#/diario"; else render(true); break;
      case "cal-mon": { const m0 = parseISO(ui.dMon || (ui.dSel || iso(today0())).slice(0, 7) + "-01"); ui.dMon = iso(new Date(m0.getFullYear(), m0.getMonth() + Number(t.dataset.d), 1)); render(true); break; }
      case "log-add": openLog(t.dataset.type, t.dataset.d || iso(today0())); break;
      case "log-edit": openLog(null, null, t.dataset.id); break;
      case "g-edit": openAddGrowth(null, t.dataset.id); break;
      case "log-del": if (confirm("Eliminare questa voce del diario?")) { deleteLog(t.dataset.id); closeSheet(); render(true); } break;
      case "lg-pick": { const box = t.closest(".lg-pick"), inp = box.nextElementSibling, on = t.classList.contains("on") && box.dataset.name !== "kind" && box.dataset.name !== "r";
        box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t && !on)); inp.value = on ? "" : t.dataset.v;
        // consistenza e colore solo per la cacca, il lato solo per il seno
        if (box.dataset.name === "kind") {
          const poo = sheet.querySelector("#lgPoo"), side = sheet.querySelector("#lgSide");
          if (poo) poo.hidden = !["cacca", "entrambi"].includes(inp.value);
          if (side) side.hidden = inp.value !== "seno";
          const ml = sheet.querySelector("#lgMl"), mn = sheet.querySelector("#lgMin");
          if (ml && mn) { ml.hidden = inp.value === "seno"; mn.hidden = inp.value === "biberon"; }
        }
        break; }
      case "lg-food": { t.classList.toggle("on"); const inp = sheet.querySelector("input[name=foods]");
        inp.value = [...sheet.querySelectorAll("#lgFoods .chip.on")].map(b => b.dataset.id).join(","); break; }
      case "lg-fill": { const inp = sheet.querySelector("input[name=t]"); if (inp) inp.value = t.dataset.v; break; }
      case "lg-unphoto": { const sp = t.closest("span"); if (sp.dataset.new) pendingPhotos = pendingPhotos.filter(p => p.id !== sp.dataset.new); sp.remove(); break; }
      case "sleep-start": {
        const d = iso(today0());
        if (!sleeping()) { diary.push({ id: "l" + Date.now().toString(36), date: d, type: "sonno", time: nowHM(), end: null, by: me() || undefined, kind: toMin(nowHM()) > 19 * 60 || toMin(nowHM()) < 6 * 60 ? "notte" : "nanna" }); S.set("diary", diary); toast("Buona nanna 😴"); }
        render(true); break;
      }
      case "sleep-stop": {
        const x = diary.find(v => v.id === t.dataset.id);
        if (x && (Date.now() - parseISO(x.date) - toMin(x.time) * 6e4) / 36e5 > 14) { toast("È passato molto tempo: segna a che ora si è svegliato"); openLog(null, null, x.id); break; }
        if (x) { x.end = nowHM(); x.endDate = iso(today0()); S.set("diary", diary); toast("Nanna di " + durTxt(sleepMin(x)) + " ✅"); }
        render(true); break;
      }
      case "photo-open": openPhoto(t.dataset.id, t.dataset.e); break;
      case "photo-save": { const b = await PhotoDB.get("d:" + t.dataset.id).catch(() => null); if (b) download("piccoli-passi-" + t.dataset.id + ".jpg", b, "image/jpeg"); break; }
      case "go-growth": ui.healthTab = "crescita"; location.hash = "#/salute"; break;
      case "sync-invite": openInvite(false); break;
      case "sync-invite-ro": openInvite(true); break;
      case "sync-newfamily": openNewFamily(); break;
      case "sync-update": openSyncUpdate(); break;
      case "feed-reload": closeSheet(); toast("Cerco le notizie…"); loadFeed(true); break;
      case "sync-copy-script": toast(await copyText(SYNC_SCRIPT) ? "Codice copiato 📋 Incollalo in Apps Script" : "Non riesco a copiare: lo trovi nel file sync/piccoli-passi-sync.gs"); break;
      case "sync-copy-invite": toast(await copyText(sheet.dataset.invite || "") ? "Invito copiato 📋" : "Seleziona il testo e copialo"); break;
      case "sync-share":
        try { await navigator.share({ title: "Piccoli Passi", text: sheet.dataset.invite || "" }); } catch (err) { /* annullato */ }
        break;
      case "sync-leave":
        if (confirm("Scollegare questo telefono? I dati restano qui, ma non si aggiorneranno più con quelli della famiglia.")) { raw.del("sync"); toast("Telefono scollegato"); render(true); }
        break;
      case "kid-photo-del":
        if (settings.photo && confirm("Togliere la foto? Tornerà l'illustrazione.")) { dropPhoto(settings.photo); settings = Object.assign({}, settings); delete settings.photo; S.set("settings", settings); render(true); }
        break;
      case "photo-del":
        closeSheet();
        if (confirm("Togliere la vostra foto e tornare all'illustrazione?")) PhotoDB.del(t.dataset.key).then(() => render(true)).catch(() => toast("Non riesco a togliere la foto"));
        break;
      case "vid-add": openAddVideo(t.dataset.key); break;
      case "vid-del":
        videos[t.dataset.key] = (videos[t.dataset.key] || []).filter(v => v.id !== t.dataset.id);
        if (!videos[t.dataset.key].length) delete videos[t.dataset.key];
        S.set("videos", videos); render(true); break;
      case "set-theme": theme = t.dataset.v; S.set("theme", theme); applyTheme(); render(true); break;
      case "set-km": evKm = Number(t.dataset.v); S.set("evKm", evKm); render(true); break;
      case "set-sex": settings.sex = t.dataset.v; S.set("settings", settings); render(true); break;
      case "al-offer": offerToday(t.dataset.food); toast("Segnato ✅ Alla prossima settimana!"); render(true); break;
      case "al-intro": openFood(t.dataset.food); break;
      case "food-again": offerToday(t.dataset.id); closeSheet(); toast("Segnato ✅"); render(true); break;
      case "g-pt": toast(t.dataset.label); break;
      case "g-add": openAddGrowth(); break;
      case "g-del":
        if (confirm("Eliminare questa misurazione?")) { growth = growth.filter(g => g.id !== t.dataset.id); S.set("growth", growth); closeSheet(); render(true); }
        break;
      case "ap-add": openAddAppt(); break;
      case "ap-del":
        if (confirm("Eliminare questo appuntamento?")) { appts = appts.filter(x => x.id !== t.dataset.id); S.set("appts", appts); render(true); }
        break;
      case "ap-ics": { const ap = familyAppts().find(x => x.id === t.dataset.id); if (ap) download(ap.id + ".ics", icsAppt(ap), "text/calendar;charset=utf-8"); break; }
      case "h-toggle":
        if (t.checked) health[t.dataset.id] = iso(today0()); else delete health[t.dataset.id];
        S.set("health", health); render(true); break;
      case "q-toggle": { const q = questions.find(x => x.id === t.dataset.id); if (q) { q.done = t.checked; S.set("questions", questions); render(true); } break; }
      case "q-del": questions = questions.filter(x => x.id !== t.dataset.id); S.set("questions", questions); render(true); break;
      case "q-add": questions.push({ id: "q" + Date.now(), q: t.dataset.q, done: false }); S.set("questions", questions); render(true); break;
      case "fav": {
        e.preventDefault();
        const id = t.dataset.id;
        if (favs[id]) delete favs[id]; else favs[id] = true;
        S.set("favs", favs); toast(favs[id] ? "Aggiunto ai preferiti ❤️" : "Tolto dai preferiti"); render(true); break;
      }
      case "done": {
        const id = t.dataset.id, d = iso(today0());
        if (done[id] === d) delete done[id]; else { done[id] = d; toast("Bravissimi! 🎉"); }
        S.set("done", done); render(true); break;
      }
      case "ready": ready[t.dataset.id] = t.checked; S.set("ready", ready); render(true); break;
      case "food": openFood(t.dataset.id); break;
      case "react": {
        sheet.querySelectorAll(".react-row button").forEach(b => b.classList.toggle("on", b === t));
        sheet.querySelector("[name=r]").value = t.dataset.r; break;
      }
      case "cnt": {
        const inp = sheet.querySelector("[name=n]");
        const v = Math.max(1, Math.min(99, Number(inp.value) + Number(t.dataset.d)));
        inp.value = v; sheet.querySelector("#cnt").textContent = v; break;
      }
      case "food-del": if (!confirm("Togliere questo cibo da quelli provati? Si perdono date e note.")) break; delete foods[t.dataset.id]; S.set("foods", foods); closeSheet(); render(true); break;
      case "close": closeSheet(); break;
      case "back": goBack(); break;
      case "cook-mode":
        cookMode = t.dataset.v === "bimby" ? "bimby" : "classica"; raw.set("cookMode", cookMode);
        if (/ricette/.test(location.hash)) toast(bimbyOn() ? "Versione Bimby attiva nelle ricette" : "Versione Bimby disattivata");
        render(true); break;
      case "recipe-more": openRecipeMenu(t.dataset.id); break;
      case "recipe-copy": {
        const r = RECIPES.find(x => x.id === t.dataset.id);
        closeSheet();
        if (r) toast(await copyText(recipeText(r)) ? "Ricetta copiata 📋" : "Non riesco a copiare la ricetta");
        break;
      }
      case "recipe-share": {
        const r = RECIPES.find(x => x.id === t.dataset.id);
        closeSheet();
        if (r && navigator.share) navigator.share({ title: r.t, text: recipeText(r) }).catch(() => { /* annullato */ });
        break;
      }
      case "r-dose": ui.rDose = { id: t.dataset.id, n: Number(t.dataset.v) }; render(true); break;
      case "cook": openCook(t.dataset.id); break;
      case "cook-close": closeCook(); break;
      case "cook-next": if (cook) { cook.i = Math.min(cook.steps.length, cook.i + 1); drawCook(); } break;
      case "cook-prev": if (cook) { cook.i = Math.max(-1, cook.i - 1); drawCook(); } break;
      case "cook-timer": startTimer(+t.dataset.m); break;
      case "cook-timer-stop": if (cookTimer && confirm("Fermare il timer?")) stopTimer(); break;
      case "install":
        if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; render(true); }
        break;
      case "dismiss-install": S.set("installDismissed", true); render(true); break;
      case "ics": {
        const ev = upcomingEvents().find(x => x.id === t.dataset.id) || packList("events").find(x => x.id === t.dataset.id);
        if (ev) download(ev.id + ".ics", icsFor(ev), "text/calendar;charset=utf-8");
        break;
      }
      case "ev-add": openAddEvent(); break;
      case "ev-del":
        if (confirm("Eliminare questo evento?")) { myEvents = myEvents.filter(x => x.id !== t.dataset.id); S.set("myEvents", myEvents); render(true); }
        break;
      case "export": case "export-photos": {
        const data = { app: "piccoli-passi", v: 2, exported: new Date().toISOString(), kids, activeKid, kidData: {} };
        SHARED_KEYS.forEach(k => { data[k] = raw.get(k, null); });
        kids.forEach(k => { data.kidData[k.id] = {}; KID_KEYS.forEach(key => { data.kidData[k.id][key] = raw.get("k." + k.id + "." + key, null); }); });
        if (act === "export-photos") {
          // le foto del diario di tutti i figli, dentro lo stesso file
          toast("Preparo il file con le foto…");
          data.photos = {};
          const ids = kids.flatMap(k => (raw.get("k." + k.id + ".diary", []) || []).filter(x => !x.del).flatMap(x => x.photos || [])).concat(kids.map(k => k.photo).filter(Boolean));
          for (const pid of ids) { const b = await PhotoDB.get("d:" + pid).catch(() => null) || await fetchSharedPhoto(pid); if (b) data.photos[pid] = bytesToB64u(new Uint8Array(await b.arrayBuffer())); }
        }
        download("piccoli-passi-" + (act === "export-photos" ? "completo-" : "backup-") + iso(today0()) + ".json", JSON.stringify(data), "application/json");
        break;
      }
      case "reset":
        if (confirm("Vuoi davvero cancellare tutti i dati (diario, preferiti, eventi)?")) {
          try { Object.keys(localStorage).filter(k => k.startsWith("pp.")).forEach(k => localStorage.removeItem(k)); } catch (err) { /* ignore */ }
          clearTimeout(syncTimer); clearTimeout(retryTimer);
          PhotoDB.clear().catch(() => { /* foto non disponibili */ });
          kids = []; raw.set("kids", kids); switchKid(null);
          favs = {}; myEvents = []; contacts = {}; videos = {}; home = null; shop = []; evKm = 50; theme = "auto"; applyTheme();
          location.hash = "#/oggi"; render(false);
        }
        break;
    }
  });

  document.addEventListener("input", e => {
    const k = e.target.dataset && e.target.dataset.input;
    if (!k) return;
    ui[k] = e.target.value;
    renderResults();
  });

  // Ricorda quali gruppi del diario sono aperti
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (d.matches && d.matches("details.group") && !ui.fQ && d.dataset.cat) ui.openCats[d.dataset.cat] = d.open;
    if (d.matches && d.matches("details[data-care]") && d.open) ui.careOpen = d.dataset.care;
  }, true);

  document.addEventListener("change", e => {
    if (isRO() && e.target.dataset && /^(import|lg-photo|nido-photo)$/.test(e.target.dataset.act)) { e.target.value = ""; toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); return; }
    if (e.target.dataset && e.target.dataset.change === "me") { raw.set("me", e.target.value.trim().slice(0, 30)); toast("Fatto: le tue voci avranno il nome «" + (me() || "—") + "»"); return; }
    if (e.target.dataset && e.target.dataset.act === "lg-photo" && e.target.files.length) {
      const files = [...e.target.files].slice(0, 10), prev = sheet.querySelector("#lgPrev");
      e.target.value = "";
      files.forEach(file => { resizing++; resizeImage(file, 1440).then(blob => {
        const pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 10), u = URL.createObjectURL(blob);
        pendingPhotos.push({ id: pid, blob });
        if (prev) prev.insertAdjacentHTML("beforeend", `<span data-new="${pid}"><img src="${u}" alt=""><button type="button" data-act="lg-unphoto" aria-label="Togli">✕</button></span>`);
      }).catch(() => toast("Non riesco a leggere questa foto")).finally(() => { resizing--; }); });
      return;
    }
    if (e.target.dataset && e.target.dataset.h) {
      if (isRO()) { toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); render(true); return; }
      if (e.target.value && health[e.target.dataset.h]) { health[e.target.dataset.h] = e.target.value; S.set("health", health); toast("Data aggiornata ✅"); }
      return;
    }
    if (e.target.dataset && e.target.dataset.act === "nido-photo" && e.target.files.length) { const files = [...e.target.files].slice(0, 6); e.target.value = ""; readNido(files); return; }
    if (e.target.dataset && e.target.dataset.nblock && ui.nido && ui.nido.blocks) {
      const i = Number(e.target.dataset.nblock), v = e.target.value, u = ui.nido;
      if (v && v !== "x") { const [w, k] = v.split("|").map(Number); while (u.weeks.length <= w) u.weeks.push(emptyWeek()); const x = u.weeks[w].days[k], b = splitBlock(u.blocks[i]); x.p = x.p.concat(b.p); x.m = x.m.concat(b.m); }
      if (v) { u.blocks[i] = []; render(true); }
      return;
    }
    if (e.target.dataset && e.target.dataset.change === "nidoFrom") { if (isRO()) { toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); render(true); } else if (e.target.value) { saveCfg({ from: e.target.value }); render(true); toast("Salvato ✅"); } return; }
    if (e.target.dataset && e.target.dataset.act === "kid-photo" && e.target.files[0]) {
      const file = e.target.files[0], kid = activeKid;
      e.target.value = "";
      if (isRO()) { toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); return; }
      toast("Preparo la foto…");
      resizeImage(file, 1440).then(blob => {
        const pid = "kid" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        return PhotoDB.set("d:" + pid, blob).then(() => {
          // il bimbo scelto quando si è presa la foto, anche se nel frattempo si è cambiato profilo
          const i = kids.findIndex(k => k.id === kid);
          if (i < 0) return;
          if (kids[i].photo) dropPhoto(kids[i].photo);
          kids[i] = Object.assign({}, kids[i], { photo: pid }); raw.set("kids", kids); loadKid();
          // con la condivisione attiva la foto parte cifrata, come quelle del diario
          raw.set("photoQueue", (raw.get("photoQueue", []) || []).concat(pid)); uploadPhotos();
          toast("Foto salvata 📷"); render(true);
        });
      }).catch(() => toast("Non riesco a usare questa foto"));
      return;
    }
    if (e.target.dataset && e.target.dataset.act === "photo" && e.target.files[0]) {
      const key = e.target.dataset.key, file = e.target.files[0];
      e.target.value = "";
      if (!sheet.hidden) closeSheet();
      toast("Salvo la foto…");
      resizeImage(file, 1000).then(b => PhotoDB.set(key, b)).then(() => { toast("Foto salvata 📷"); render(true); })
        .catch(() => toast("Non riesco a leggere questa foto"));
      return;
    }
    if (e.target.dataset && e.target.dataset.act === "import" && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (data.app !== "piccoli-passi") throw new Error("formato");
          if (!confirm(raw.get("sync", null)
            ? "La condivisione è attiva: i dati verranno sostituiti con quelli del file anche sui telefoni della famiglia, e quello che è stato aggiunto dopo il file andrà perso. Procedo?"
            : "Importare i dati? Quelli presenti su questo telefono verranno sostituiti.")) return;
          let newKids, kidData;
          if (data.v >= 2) { newKids = data.kids || []; kidData = data.kidData || {}; }
          else {
            // backup della prima versione: un solo bambino
            newKids = data.settings ? [Object.assign({}, data.settings, { id: "k1" })] : [];
            kidData = { k1: {} }; KID_KEYS.forEach(k => { kidData.k1[k] = data[k]; });
          }
          try { Object.keys(localStorage).filter(k => k.startsWith("pp.k.")).forEach(k => localStorage.removeItem(k)); } catch (err) { /* ignore */ }
          kids = newKids; raw.set("kids", kids);
          newKids.forEach(k => KID_KEYS.forEach(key => { const v = (kidData[k.id] || {})[key]; if (v != null) raw.set("k." + k.id + "." + key, v); }));
          SHARED_KEYS.forEach(k => { if (data[k] != null) raw.set(k, data[k]); });
          const phs = Object.keys(data.photos || {});
          Promise.all(phs.map(pid => PhotoDB.set("d:" + pid, new Blob([b64uToBytes(data.photos[pid])], { type: "image/jpeg" })).catch(() => { /* spazio pieno */ }))).then(() => {
            if (phs.length) { raw.set("photoQueue", [...new Set((raw.get("photoQueue", []) || []).concat(phs))]); uploadPhotos(); render(true); }
          });
          switchKid(kids.some(k => k.id === data.activeKid) ? data.activeKid : (kids[0] || {}).id || null);
          loadShared();
          evKm = raw.get("evKm", 50); theme = raw.get("theme", "auto"); applyTheme();
          toast("Dati importati ✅"); render(false);
        } catch (err) { toast("File non valido"); }
      };
      reader.readAsText(e.target.files[0]);
      e.target.value = "";
    }
  });

  document.addEventListener("submit", e => {
    const f = e.target;
    e.preventDefault();
    if (isRO() && !/^(syncJoinForm|syncSetupForm)$/.test(f.id)) { toast("👀 Sei in sola lettura: puoi guardare tutto, ma non modificare"); return; }
    const fd = new FormData(f);
    if (f.id === "welcomeForm" || f.id === "settingsForm") {
      const birth = fd.get("birth");
      if (!birth) return;
      settings = Object.assign({}, settings || {}, { name: String(fd.get("name") || "").trim(), birth });
      if (fd.get("sex")) settings.sex = fd.get("sex");
      if (fd.get("feed")) settings.feed = fd.get("feed");
      S.set("settings", settings);
      if (f.id === "welcomeForm") switchKid(activeKid);
      if (f.id === "settingsForm") toast("Salvato ✅");
      location.hash = "#/oggi"; render(false);
      if (f.id === "welcomeForm" && !raw.get("onboarded", false)) setTimeout(() => openTour(0), 350);
    } else if (f.id === "nidoDayForm") {
      const w = Number(f.dataset.w), k = Number(f.dataset.k), x = { p: rowsOf(fd.get("p")), m: rowsOf(fd.get("m")), x: fd.get("x") ? 1 : 0 };
      if (ui.nido && ui.nido.weeks) ui.nido.weeks[w].days[k] = Object.assign({}, ui.nido.weeks[w].days[k], x);
      else { const key = nidoKeys()[w], wk = nido[key]; saveNido({ [key]: Object.assign({}, wk, { days: wk.days.map((y, i) => (i === k ? x : y)) }) }); }
      closeSheet(); render(true); toast("Giorno salvato ✅");
    } else if (f.id === "nidoOffForm") {
      const a = fd.get("a"), b = fd.get("b"); if (b < a) { toast("La fine viene prima dell'inizio"); return; }
      saveNido({ ["off-" + a]: b }); closeSheet(); render(true); toast("Segnato: quei giorni mangia a casa 🏠");
    } else if (f.id === "nidoTextForm") {
      const r = Nido.fromText(fd.get("t")); if (!r.weeks.length) { toast("Non trovo i giorni: comincia ogni riga con «Lunedì», «Martedì»…"); return; }
      ui.nido = { weeks: r.weeks.map(w => ({ days: w.days.map(cleanDay) })), blocks: [] }; closeSheet(); render(false); toast("Letto! Controlla che sia tutto giusto 👀");
    } else if (f.id === "homeForm") {
      const q = String(fd.get("q") || "").trim();
      if (!q) return;
      toast("Cerco…");
      searchComune(q).then(list => {
        homeResults = list;
        const box = sheet.querySelector("#homeResults");
        if (!box) return;
        box.innerHTML = list.length ? `<div class="card" style="padding:0;overflow:hidden;margin-top:10px">
          ${list.map((x, i) => `<button class="food" data-act="home-pick" data-i="${i}"><span class="st">📍</span><span class="grow"><b>${esc(x.name)}</b><br><span class="small muted">${esc([x.prov, x.region].filter(Boolean).join(" · "))}</span></span><span class="muted">›</span></button>`).join("")}</div>`
          : `<p class="small" style="margin-top:10px">Nessun comune trovato con questo nome.</p>`;
      }).catch(() => toast("Serve la connessione a internet per cercare il comune"));
    } else if (f.id === "syncSetupForm") {
      const url = String(fd.get("url") || "").trim();
      if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec/.test(url)) { toast("L'indirizzo deve iniziare con https://script.google.com e finire con /exec"); return; }
      toast("Collegamento in corso…");
      startSpace(url).then(ok => {
        if (ok) { closeSheet(); toast("Condivisione attiva ✅ Ora puoi invitare qualcuno"); render(true); openInvite(); }
        else toast("Non riesco a collegarmi: controlla l'URL e che l'accesso sia «Chiunque»");
      });
    } else if (f.id === "syncJoinForm") {
      joinFamily(fd.get("code"));
    } else if (f.id === "videoForm") {
      const id = ytId(fd.get("url"));
      if (!id) { toast("Non riconosco il link: copialo da YouTube con «Condividi»"); return; }
      const key = f.dataset.key;
      videos[key] = (videos[key] || []).filter(v => v.id !== id).concat([{ id, t: String(fd.get("t") || "").trim() }]);
      S.set("videos", videos); closeSheet(); toast("Video aggiunto 🎬"); render(true);
    } else if (f.id === "kidForm") {
      activeKid = null;
      S.set("settings", { name: String(fd.get("name") || "").trim(), birth: fd.get("birth"), sex: fd.get("sex") || "m" });
      switchKid(activeKid);
      closeSheet(); toast((settings.sex === "f" ? "Benvenuta " : "Benvenuto ") + settings.name + "! 🎉"); location.hash = "#/oggi"; render(false);
    } else if (f.id === "foodForm") {
      const prev = foods[f.dataset.id];
      const date = fd.get("date");
      const log = (prev && prev.log ? prev.log : [date]).filter(x => x >= date);
      if (!log.includes(date)) log.unshift(date);
      foods[f.dataset.id] = { date, r: fd.get("r"), n: Number(fd.get("n")) || 1, note: String(fd.get("note") || "").trim(), log };
      S.set("foods", foods);
      closeSheet(); toast(fd.get("r") === "reaz" ? "Segnato. Se hai dubbi, senti il pediatra." : "Segnato nel diario ✅");
      render(true);
    } else if (f.id === "growthForm") {
      const n = k => { const v = parseFloat(String(fd.get(k) || "").replace(",", ".")); return v > 0 ? v : null; };
      const g = { id: f.dataset.id || "g" + Date.now(), date: fd.get("date"), w: n("w"), l: n("l"), h: n("h") };
      if (g.w && g.w >= 1000) g.w = g.w / 1000; // scritto in grammi
      const odd = [[g.w, 1, 40, "il peso (in kg, ad esempio 7,45)"], [g.l, 35, 130, "la lunghezza (in cm, ad esempio 66,5)"], [g.h, 25, 60, "la circonferenza della testa (in cm, ad esempio 43)"]].find(([v, a0, b0]) => v && (v < a0 || v > b0));
      if (odd) { toast("Controlla " + odd[3]); return; }
      if (!g.w && !g.l && !g.h) { toast("Inserisci almeno una misura"); return; }
      growth = growth.filter(x => x.id !== g.id).concat(g); S.set("growth", growth); closeSheet(); toast("Misurazione salvata 📏"); render(true);
    } else if (f.id === "shopForm") {
      const v = String(fd.get("t") || "").trim();
      if (!v) return;
      if (addShop(v)) { S.set("shop", shop); render(true); setTimeout(() => { const i = app.querySelector("#shopForm input"); if (i) i.focus(); }, 50); } else toast("È già in lista");
    } else if (f.id === "remForm") {
      const r = saveRem(f, fd); render(true);
      // il file per il calendario va aperto con un tocco (i telefoni bloccano gli scaricamenti automatici)
      openSheet(`<h2>🔔 Promemoria salvato</h2><p>Perché il telefono ti avvisi anche con l'app chiusa, aggiungilo al suo calendario:</p>
        <button class="btn block" data-act="rem-ics" data-id="${esc(r.id)}">📅 Aggiungi al calendario del telefono</button>
        <p class="small muted">Si apre il calendario con l'evento e l'avviso già impostati: conferma con «Aggiungi».</p>
        <button class="btn ghost block" data-act="close" style="margin-top:8px">Più tardi</button>`);
    } else if (f.id === "logForm") {
      if (resizing) { toast("Sto preparando le foto, un attimo…"); return; }
      if (saveLog(f, fd)) { closeSheet(); toast("Segnato nel diario ✅"); render(true); }
    } else if (f.id === "apptForm") {
      appts.push({ id: "ap" + Date.now(), type: fd.get("type"), t: String(fd.get("t") || "").trim(), date: fd.get("date"),
        time: String(fd.get("time") || ""), place: String(fd.get("place") || "").trim(), note: String(fd.get("note") || "").trim() });
      S.set("appts", appts); closeSheet(); toast("Appuntamento salvato 📅"); render(true);
    } else if (f.id === "qForm") {
      const q = String(fd.get("q") || "").trim();
      if (q) { questions.push({ id: "q" + Date.now(), q, done: false }); S.set("questions", questions); render(true); }
    } else if (f.id === "contactsForm") {
      ["pedName", "pedTel", "gmTel", "otherName", "otherTel"].forEach(k => { const v = String(fd.get(k) || "").trim(); if (v) contacts[k] = v; else delete contacts[k]; });
      S.set("contacts", contacts); toast("Numeri salvati ✅"); render(true);
    } else if (f.id === "careForm") {
      ["p1Name", "p1Tel", "p2Name", "p2Tel"].forEach(k => { const v = String(fd.get(k) || "").trim(); if (v) contacts[k] = v; else delete contacts[k]; });
      S.set("contacts", contacts); S.set("settings", Object.assign({}, settings, { careNote: String(fd.get("note") || "").trim() }));
      toast("Salvato ✅ Ora puoi creare il PDF"); render(true);
    } else if (f.id === "toothForm") {
      const first = !teethOut().length;
      setTooth(f.dataset.id, fd.get("d")); closeSheet(); toast(first ? "Il primo dentino! 🎉 Segnato nel diario" : "Segnato nel diario 🦷"); render(true);
    } else if (f.id === "evForm") {
      const link = String(fd.get("link") || "").trim();
      if (fd.get("start") < iso(today0())) { toast("Questa data è già passata: controlla giorno e anno"); return; }
      myEvents.push({
        id: "mio-" + Date.now(), t: String(fd.get("t")).trim(), start: fd.get("start"), end: "", time: String(fd.get("time") || "").trim(),
        place: String(fd.get("place") || "").trim(), town: "", km: "", desc: String(fd.get("desc") || "").trim(),
        link: /^https?:\/\//i.test(link) ? link : ""
      });
      S.set("myEvents", myEvents); closeSheet(); toast("Evento aggiunto ⭐"); render(true);
    }
  });

  document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) leaveSheet();
    if (e.key === "Enter" && e.target.id === "lgFoodQ") e.preventDefault();   // «Invio» nella ricerca non deve salvare la pappa
  });

  /* ---------------- Avvio ---------------- */
  function handleInviteLink() {
    const m = location.hash.match(/^#\/unisciti\/(.+)$/);
    if (!m) return false;
    history.replaceState(null, "", "#/oggi");
    setTimeout(() => openSyncJoin(safeDecode(m[1])), 300);
    return true;
  }
  window.addEventListener("hashchange", handleInviteLink);
  // Un'altra copia dell'app (icona e scheda del browser) ha salvato qualcosa: si rilegge, altrimenti si sovrascriverebbe
  let otherTimer = null;
  window.addEventListener("storage", e => {
    if (e.key && !/^pp\.(k\.|kids$|favs$|myEvents$|videos$|contacts$|home$|shop$|checks$)/.test(e.key)) return;
    kids = raw.get("kids", []) || [];
    if (!kids.some(k => k.id === activeKid)) activeKid = kids.length ? kids[0].id : null;
    loadKid(); loadShared();
    clearTimeout(otherTimer); otherTimer = setTimeout(() => { if (sheet.hidden && !editing()) render(true); else pendingRender = true; }, 200);
  });
  if (!location.hash) history.replaceState(null, "", "#/oggi");
  handleInviteLink();
  render(false);
  enrichHome(false);
  if (raw.get("sync", null)) syncNow(false);
  // ogni minuto, mentre l'app è aperta (anche se la condivisione è stata attivata dopo l'avvio)
  setInterval(() => { if (document.visibilityState === "visible" && raw.get("sync", null) && !syncFails) syncNow(false); }, 60000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && raw.get("sync", null)) syncNow(false); });

  // Aggiorna la pagina "Oggi" se l'app resta aperta a cavallo della mezzanotte
  let lastDay = dayN();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && dayN() !== lastDay) newDay();
  });
  // app lasciata aperta di notte: a mezzanotte il giorno cambia da solo (senza interrompere chi sta scrivendo)
  const newDay = () => { lastDay = dayN(); ui.dSel = ui.dMon = null; if (sheet.hidden && !editing()) render(true); else pendingRender = true; };
  setInterval(() => { if (dayN() !== lastDay && document.visibilityState === "visible") newDay(); }, 20000);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").then(reg => {
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) toast("Nuova versione disponibile: riapri l'app per aggiornarla");
          });
        });
      }).catch(() => { /* offline non disponibile */ });
    });
  }
})();
