"use strict";
/* The AI workflows a person runs, spotted from what they already do. Kept in workflows.json, on this PC.
   Only a member of a company shares a part of it, the one share() gives.
   What goes in the file: the name the person gave, the tool, the folder, who answers for it, who checks it, counters and times.
   What never goes in: what was asked or answered, and the titles of conversations. To see that a request came back, each
   title is reduced to short fingerprints of its words (salted, cut to 6 characters): two titles can be compared, not read back.
   A result is one run of a workflow. The person signs it once they have opened it: checked, fixed or tossed. Until then, and for
   a week at most, the file keeps where to open it again (an address or a session number), never what it says.
   A commitment is what the person promises for a date, three a week at most: each result they sign on its workflows fills a box.
   When a workflow that had failed works again, the person can write one line about what fixed it: shown the next time it fails.
   Conversations still leave Orbomi an hour after they were last used (agents.js). */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const Core = require("./renderer/work-core.js");

const DAY = 864e5, SEEN_DAYS = 30, KEEP_DAYS = 62, TIMES = 3, SAME_RUN = 12 * 3600000;
const MAX_WF = 60, MAX_SEEN = 800, MAX_RES = 4000, SIGN_DAYS = 7, VERDICTS = ["ok", "fix", "toss"];

/* ---------- comparing titles ---------- */
// words that don't say what the request is about: articles, dates, numbers (a weekly report keeps the same words each week)
const SKIP = new Set(("a an the of for to in on at by with from and or my our your his her its this that these those is are be do please can you me we us new "
  + "le la les un une des du de et ou a au aux pour par avec dans sur sous mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs ce cet cette ces est sont stp svp "
  + "monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun lundi mardi mercredi jeudi vendredi samedi dimanche "
  + "january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec "
  + "janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre today tomorrow yesterday demain hier week semaine month mois st nd rd th").split(" "));
const stem = (w) => (w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
function words(title) {
  const t = String(title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  return [...new Set(t.split(" ").filter((w) => w.length > 1 && !/\d/.test(w) && !SKIP.has(w)).map(stem))].slice(0, 14);
}
// close enough to be the same request: two words in common at least, and most of the longer title
function alike(a, b) {
  if (!a || !b || !a.length || !b.length) return false;
  const B = new Set(b), n = a.filter((x) => B.has(x)).length;
  if (a.length === 1 || b.length === 1) return a.length === b.length && n === 1;
  return n >= 2 && n / Math.max(a.length, b.length) >= 0.6;
}

const cut = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);

function createWork(opts) {
  const now = opts.now || Date.now, log = opts.log || (() => {}), changed = opts.onChange || (() => {});
  const file = () => path.join(opts.dir, "workflows.json");
  let D = null, timer = null, trimmed = 0;
  const live = new Map();                    // conversation id -> what is known of it right now (in memory: its title is never written)
  const told = new Set();                    // suggestions already said once by her bubble

  /* ---------- the file ---------- */
  const fresh = () => ({ v: 1, salt: crypto.randomBytes(12).toString("hex"), workflows: [], seen: [], no: [], results: [], commits: [], owner: "", ctx: null });
  function load() {
    if (opts.memory) { D = fresh(); return; }
    let raw = ""; try { raw = fs.readFileSync(file(), "utf8"); } catch (_) { D = fresh(); return; }
    try {
      const j = JSON.parse(raw); if (!j || typeof j !== "object" || !/^[a-f0-9]{24}$/.test(j.salt)) throw new Error("shape");
      D = Object.assign(fresh(), j);
      for (const k of ["workflows", "seen", "no", "results", "commits"]) if (!Array.isArray(D[k])) D[k] = [];
    } catch (e) { try { fs.renameSync(file(), file() + ".damaged"); } catch (_) {} log("workflows unreadable, kept aside"); D = fresh(); }
    if (trim()) save("load");
  }
  function write() {
    clearTimeout(timer); timer = null; if (opts.memory) return;                       // the demo's other people live in memory only
    try { fs.mkdirSync(opts.dir, { recursive: true }); const tmp = file() + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(D)); fs.renameSync(tmp, file()); } catch (e) { log("workflows " + e.message); }
  }
  // changed(true): what is shown next to the conversations changed too (agents.js sends them itself after an event)
  function save(ev) { if (!timer) timer = setTimeout(write, 500); if (ev !== "load") changed(!ev); }
  function trim() {
    const t = now(); let gone = 0; trimmed = t;
    D.seen = D.seen.filter((s) => s.t > t - SEEN_DAYS * DAY).slice(-MAX_SEEN);
    D.results = D.results.filter((r) => (r.t || r.t0) > t - KEEP_DAYS * DAY).slice(-MAX_RES);
    for (const r of D.results) if (r.ref && (r.v || (r.t || r.t0) < t - SIGN_DAYS * DAY)) { delete r.ref; gone++; }
    D.no = D.no.slice(-120);
    const last = Core.day(t - KEEP_DAYS * DAY); D.commits = D.commits.filter((c) => c.due >= last || Core.open(c)).slice(-400);
    return gone;
  }

  /* ---------- fingerprints ---------- */
  const mark = (s, n) => crypto.createHmac("sha256", D.salt).update(String(s)).digest("hex").slice(0, n);
  const prints = (title) => words(title).map((w) => mark(w, 6));
  const convMark = (id) => mark("c:" + id, 12);
  const dayOf = (t) => { const d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  // a one-word title says too little, except a command's name (`orbomi run deploy`)
  const usable = (L) => L.p.length > 1 || (L.p.length === 1 && (L.solo || words(L.title)[0].length > 7));

  /* ---------- matching ---------- */
  const byId = (id) => D.workflows.find((w) => w.id === id) || null;
  const same = (a, L) => a.src === L.src && a.project === L.project && alike(a.p, L.p);
  function match(L) {
    if (!L.p.length) return null;
    return D.workflows.find((w) => w.src === L.src && w.project === L.project && !(w.out || []).includes(L.h) && w.ps.some((p) => alike(p, L.p))) || null;
  }
  function recall(L) {                       // its workflow, or the suggestion it deserves
    const w = L.w && byId(L.w) ? byId(L.w) : match(L);
    L.w = w ? w.id : null; L.sug = null;
    if (w || !usable(L) || D.workflows.length >= MAX_WF) return;
    if (D.no.some((n) => same(n, L)) || D.workflows.some((x) => x.src === L.src && x.project === L.project && x.ps.some((p) => alike(p, L.p)))) return;   // refused, or taken out of a workflow by hand
    const g = D.seen.filter((s) => same(s, L)), n = new Set(g.map((s) => s.c)).size;
    if (n >= TIMES) L.sug = { n, first: Math.min(...g.map((s) => s.t)) };
  }
  const recallAll = () => { for (const L of live.values()) recall(L); };

  /* ---------- a result: one run of a workflow, from the request to what is done with it ---------- */
  const lastOf = (L) => { for (let i = D.results.length - 1; i >= 0; i--) if (D.results[i].c === L.h && D.results[i].w === L.w) return D.results[i]; return null; };
  function result(L, st, at) {
    if (!L.w) return null;
    let r = lastOf(L);
    if (r && at - (r.t || r.t0) > SAME_RUN) r = null;
    // signed: what comes next in the same conversation is another result (the end of a turn is sometimes told twice)
    if (r && r.solo && r.t) r = null;                                                 // a command that ended: the next one is another run
    if (r && r.v) { if (at <= r.vt + (st === "run" ? 0 : 120000)) return r; r = null; }
    if (!r) { r = { id: crypto.randomBytes(6).toString("hex"), w: L.w, c: L.h, t0: at, t: 0, st: "run" }; if (L.solo) r.solo = 1; D.results.push(r); }
    if (st === "left") { if (!r.t) D.results.splice(D.results.indexOf(r), 1); else r.st = "done"; return r; }
    r.st = st;
    if (st === "run") delete r.open;                                                   // another turn: the answer changed, it has to be opened again
    if (st === "done" || st === "err") r.t = Math.max(at, r.t0);
    if (st === "done" && !r.solo && L.ref) r.ref = L.ref;
    return r;
  }
  /* ---------- failed, then working again: what fixed it? ----------
     down: since when it fails. ask: it works again, the question is open (said once by her bubble, then only on its sheet).
     fix: the last repair, one line written by the person. */
  function health(L, ev, at) {
    const w = byId(L.w); if (!w) return;
    if (ev === "err") { if (!w.down) w.down = at; delete w.ask; }
    else if (w.down) {
      w.ask = { t: at, down: Math.max(0, at - w.down) }; delete w.down;
      if (opts.onFixed) opts.onFixed({ id: w.id, name: w.name, src: w.src, down: w.ask.down });
    }
  }
  function fix(id, text) {
    const w = byId(id); if (!w || !w.ask) return { ok: false, error: "That question is gone." };
    const s = cut(text, 120); if (!s) return { ok: false, error: "One line is enough." };
    w.fix = { text: s, by: cut(opts.me ? opts.me() : "", 40), t: w.ask.t, down: w.ask.down }; delete w.ask;
    save(); return { ok: true };
  }
  function skipFix(id) { const w = byId(id); if (!w || !w.ask) return false; delete w.ask; save(); return true; }

  const toSign = (r) => !!(r && r.t && r.st === "done" && !r.solo);

  /* ---------- signing: open it first, then say what you did with it ---------- */
  function opened(conv) {
    const L = live.get(conv), r = L && L.w && lastOf(L); if (!toSign(r)) return null;
    return openedResult(r.id);
  }
  function openedResult(id) {
    const r = D.results.find((x) => x.id === id), w = r && byId(r.w); if (!w || !toSign(r)) return null;
    if (!r.open) { r.open = now(); save(); }
    return r.v ? null : { id: r.id, name: w.name, src: w.src };
  }
  function verdict(id, v) {
    const r = D.results.find((x) => x.id === id), w = r && byId(r.w);
    if (!w || !toSign(r) || !VERDICTS.includes(v)) return { ok: false, error: "That result is gone." };
    if (!r.open) return { ok: false, error: "Open it first." };
    r.v = v; r.vt = now(); delete r.ref;
    const k = box(r);
    save(); const L = [...live.values()].find((x) => x.h === r.c);
    return { ok: true, v, name: w.name, conv: L ? L.id : null, k };
  }

  /* ---------- the week's commitments ---------- */
  const today = () => Core.day(now()), commitOf = (id) => D.commits.find((c) => c.id === id) || null;
  const filled = (c) => Core.filled({ res: D.results }, c);
  // a result just signed: checked or fixed, it fills a box of the first commitment it fits, by date; tossed, it leaves it
  function box(r) {
    const had = commitOf(r.k); let c = had;
    if (r.v === "toss") { delete r.k; if (had) count(had); return null; }
    if (!c) { c = D.commits.filter((x) => Core.open(x) && x.wfs.includes(r.w)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))[0] || null; if (c) r.k = c.id; }
    if (!c) return null;
    count(c); return { title: c.title, made: filled(c).length, n: c.n, done: !!c.done };
  }
  // how many are made is counted from the results each time, never written down
  function count(c) { if (!c.n || c.dropped) return; const m = filled(c).length; if (m >= c.n) { if (!c.done) c.done = today(); } else delete c.done; }
  function dateOf(k) {
    const d = today(); if (!Core.valid(k)) return { error: "Pick a date." };
    if (k < d) return { error: "That day is over. Pick today or later." };
    if (k > Core.add(d, Core.AHEAD)) return { error: "Four weeks ahead at most." };
    return { due: k };
  }
  function commit(d) {
    const title = cut(d && d.title, 80); if (!title) return { ok: false, error: "What will be done?" };
    const x = dateOf(d.due); if (x.error) return { ok: false, error: x.error };
    const wfs = (Array.isArray(d.wfs) ? d.wfs : []).filter((id) => byId(id)).slice(0, 12), n = Math.max(0, Math.min(999, Math.floor(Number(d.n) || 0)));
    if (n && !wfs.length) return { ok: false, error: "To count results, pick the workflow they come from." };
    const wk = Core.monday(x.due), L = Core.taken(D.commits, wk, today());
    if (L.length >= Core.LIMIT) return { ok: false, full: true, error: (wk === Core.monday(today()) ? "This week already has its three: " : "The week of " + Core.short(wk) + " already has its three: ") + L.slice(0, 3).map((c) => "“" + c.title + "”").join(", ") + ". Three a week, so that each one is kept. Drop one, or pick a later week." };
    const c = { id: crypto.randomBytes(6).toString("hex"), title, n, wfs, due0: x.due, due: x.due, created: today(), said: [] };
    D.commits.push(c); save(); return { ok: true, id: c.id };
  }
  // "I'm stuck": one line and a date. Said before the date it moves, it is a delay announced ahead
  function stuck(id, d) {
    const c = commitOf(id); if (!c || !Core.open(c)) return { ok: false, error: "That commitment is closed." };
    const text = cut(d && d.text, 120); if (!text) return { ok: false, error: "One line: what is it waiting for?" };
    const x = dateOf(d.due); if (x.error) return { ok: false, error: x.error };
    const s = { d: today(), t: now(), from: c.due, to: x.due, text }; if (d.ask) s.ask = 1;
    c.said = c.said.concat(s).slice(-10); c.due = x.due; save(); return { ok: true };
  }
  function settle(id) { const c = commitOf(id); let n = 0; for (const s of (c && c.said) || []) if (s.ask && !s.ok) { s.ok = today(); n++; } if (n) save(); return !!n; }
  // without a number of results, the person checks it off
  function finish(id, on) { const c = commitOf(id); if (!c || c.dropped || c.n) return false; if (on) c.done = today(); else delete c.done; save(); return true; }
  // what the person wants to be known when their month is read: their words, shown as they are
  function context(text) { const s = cut(text, 400); D.ctx = s ? { text: s, d: today() } : null; save(); return true; }
  // written today: a slip, it goes. Older: it was promised, it stays written as dropped
  function drop(id) {
    const c = commitOf(id); if (!c || !Core.open(c)) return false;
    if (c.created === today()) D.commits = D.commits.filter((x) => x !== c); else c.dropped = today();
    for (const r of D.results) if (r.k === id && !commitOf(id)) delete r.k;
    save(); return true;
  }
  const refOf = (id) => { const r = D.results.find((x) => x.id === id); if (!r) return null; const L = [...live.values()].find((x) => x.h === r.c); return { conv: L ? L.id : null, ref: r.ref || null }; };

  /* ---------- what agents.js reports ----------
     c: a conversation, or a command without one (solo). ev: load, run, wait, done, seen, err, title, end */
  function touch(c, ev) {
    if (!D || !c || !c.id || !ev) return;
    if (now() - trimmed > DAY / 4) trim();
    const at = c.t || now(), solo = !!c.agentOnly, was = live.get(c.id);
    const L = was || { id: c.id, solo };
    L.src = String(c.src || ""); L.project = String(c.project || "").slice(0, 60); L.title = String(c.title || ""); L.at = at;
    // a command gets a new id at each run: a day counts once, or three test runs in a row would look like a habit
    L.h = convMark(solo ? L.src + "|" + L.project + "|" + L.title + "|" + dayOf(at) : c.id);
    L.p = prints(L.title); L.st = c.state || "";
    if (!solo && (c.sid || c.url || c.cwd)) L.ref = { src: L.src, sid: String(c.sid || "").slice(0, 80), url: String(c.url || "").slice(0, 300), cwd: String(c.cwd || "").slice(0, 260) };
    live.set(c.id, L);
    if (live.size > 200) live.delete(live.keys().next().value);
    const end = ev === "done" || ev === "seen" || ev === "err";
    const s = D.seen.find((x) => x.c === L.h && x.src === L.src);
    if (s) { if (L.p.length) s.p = L.p; if (end) s.t = Math.max(s.t, at); }
    else if (end && usable(L)) { D.seen.push({ c: L.h, src: L.src, project: L.project, t: at, p: L.p }); if (D.seen.length > MAX_SEEN) trim(); }
    const w0 = L.w; recall(L);
    if (L.w) {
      if (ev === "run" || ev === "wait") result(L, "run", at);
      else if (end) { const r = result(L, ev === "err" ? "err" : "done", at); if (ev === "seen" && toSign(r) && !r.open) r.open = at; health(L, ev, at); }   // seen: it was in front of them when it ended
      else if (ev === "end") result(L, "left", at);
      else if (!w0 && (L.st === "done" || L.st === "run")) result(L, L.st, at);      // recognised late: its title came after the answer
    }
    save(ev);
    if (L.sug && end && !told.has(L.p.join()) && opts.onSuggest) { told.add(L.p.join()); opts.onSuggest({ id: c.id, n: L.sug.n, title: L.title }); }
  }
  function forget(ids) { for (const id of ids) live.delete(id); }
  // a new chat gets its address after its first answer: the same conversation under another id, not a second one
  function rename(from, to) {
    const L = live.get(from); if (!L || live.has(to)) return;
    const h = convMark(to);
    for (const x of D.seen) if (x.c === L.h) x.c = h;
    for (const x of D.results) if (x.c === L.h) x.c = h;
    for (const w of D.workflows) if (w.out) w.out = w.out.map((x) => (x === L.h ? h : x));
    live.delete(from); L.id = to; L.h = h; live.set(to, L);
  }

  /* ---------- what the windows show next to a conversation ---------- */
  function of(id) {
    const L = live.get(id); if (!L) return null;
    const w = L.w && byId(L.w);
    if (w) { const r = lastOf(L); return { id: w.id, name: w.name, r: toSign(r) ? { id: r.id, open: !!r.open, v: r.v || "" } : null, fix: L.st === "err" && w.down && L.at >= w.down && w.fix ? w.fix : null }; }
    return L.sug ? { sug: L.sug.n } : null;
  }

  /* ---------- the person's choices ---------- */
  function create(d) {
    const L = d && live.get(d.conv); if (!L) return { ok: false, error: "This conversation has left. Wait for the next one." };
    if (L.w) return { ok: false, error: "It already belongs to “" + byId(L.w).name + "”." };
    if (D.workflows.length >= MAX_WF) return { ok: false, error: "That's " + MAX_WF + " workflows already. Remove one first." };
    const name = cut(d.name, 60); if (!name) return { ok: false, error: "Give it a name." };
    const owner = cut(d.owner, 40), p = L.p.length ? L.p : prints(name);
    const w = { id: crypto.randomBytes(6).toString("hex"), name, src: L.src, project: L.project, produces: cut(d.produces, 80), owner, checkedBy: cut(d.checkedBy, 40) || owner, created: now(), ps: [p], out: [] };
    if (L.solo) w.solo = 1;
    // the titles that made it a habit may differ a little from this one: all of them lead to it from now on
    for (const s of D.seen) if (same(s, L) && !w.ps.some((x) => x.join() === s.p.join()) && w.ps.length < 8) w.ps.push(s.p);
    D.workflows.push(w); if (owner) D.owner = owner;
    D.no = D.no.filter((n) => !same(n, L));
    recallAll();
    for (const X of live.values()) if (X.w === w.id && !lastOf(X) && (X.st === "done" || X.st === "err" || X.st === "run")) result(X, X.st, X.at);
    save(); return { ok: true, id: w.id };
  }
  function decline(id) {
    const L = live.get(id); if (!L) return false;
    D.no.push({ src: L.src, project: L.project, p: L.p }); recallAll(); save(); return true;
  }
  function update(id, d) {
    const w = byId(id); if (!w || !d) return { ok: false };
    if ("name" in d) { const n = cut(d.name, 60); if (!n) return { ok: false, error: "Give it a name." }; w.name = n; }
    if ("produces" in d) w.produces = cut(d.produces, 80);
    if ("owner" in d) { w.owner = cut(d.owner, 40); if (w.owner) D.owner = w.owner; }
    if ("checkedBy" in d) w.checkedBy = cut(d.checkedBy, 40);
    save(); return { ok: true };
  }
  function remove(id) {
    const w = byId(id); if (!w) return false;
    for (const p of w.ps) D.no.push({ src: w.src, project: w.project, p });            // it was removed on purpose: never proposed again
    D.workflows = D.workflows.filter((x) => x !== w); D.results = D.results.filter((r) => r.w !== id);
    for (const c of D.commits) c.wfs = c.wfs.filter((x) => x !== id);
    recallAll(); save(); return true;
  }
  // "not this one": the conversation was taken for a workflow by mistake
  function detach(conv) {
    const L = live.get(conv), w = L && L.w && byId(L.w); if (!w) return false;
    w.out = (w.out || []).concat(L.h).slice(-60);
    D.results = D.results.filter((r) => !(r.c === L.h && r.w === w.id));
    L.w = null; recall(L); L.sug = null; save(); return true;
  }

  /* ---------- what a member of a company shares (company.js): the names of their workflows, what they did with each result,
     and when, their commitments, what they wrote when they were stuck and the context they give to their month. Nothing else is in it: no tool, no folder, no title of
     a conversation, not even the results they have not signed ---------- */
  function share() {
    const t = now(), from = t - KEEP_DAYS * DAY;
    return { v: 1, t, wf: D.workflows.map((w) => ({ id: w.id, name: w.name })), res: D.results.filter((r) => r.v && r.t > from && byId(r.w)).slice(-3000).map((r) => ({ w: r.w, t: r.t, v: r.v, vt: r.vt, ...(r.k ? { k: r.k } : {}) })),
      com: D.commits.map(({ id, title, n, due0, due, created, done, dropped, said }) => ({ id, title, n, due0, due, created, ...(done ? { done } : {}), ...(dropped ? { dropped } : {}), said: said.map((s) => ({ ...s })) })), ...(D.ctx ? { ctx: { ...D.ctx } } : {}) };
  }

  /* ---------- the Workflows page ---------- */
  // this week's commitments and the ones already set for later, by date
  function week() {
    const d = today(), wk = Core.monday(d), L = D.commits.filter((c) => !c.dropped && (Core.inWeek(c, wk, d) || c.due > d)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
    return L.map((c) => { const R = filled(c); return { ...c, wfs: c.wfs.filter((id) => byId(id)).map((id) => ({ id, name: byId(id).name })), made: R.length, marks: R.slice(0, 40).map((r) => r.v), now: Core.inWeek(c, wk, d), late: Core.late(c, d), asking: !!Core.asking(c) }; });
  }
  function view() {
    const t = now(), from = t - SEEN_DAYS * DAY;
    const line = (r) => ({ id: r.id, w: r.w, t: r.t, st: r.st, open: !!r.open, v: r.v || "", vt: r.vt || 0, sign: toSign(r) && !r.v && r.t > t - SIGN_DAYS * DAY });
    return {
      owner: D.owner || "", today: today(), commits: week(), ctx: D.ctx || null,
      todo: D.results.filter((r) => toSign(r) && !r.v && r.t > t - SIGN_DAYS * DAY && byId(r.w)).sort((a, b) => b.t - a.t).slice(0, 40).map((r) => ({ ...line(r), name: byId(r.w).name, src: byId(r.w).src })),
      list: D.workflows.map((w) => {
        const R = D.results.filter((r) => r.w === w.id && (r.t || r.t0) > from), ended = R.filter((r) => r.t);
        return { id: w.id, name: w.name, src: w.src, project: w.project, produces: w.produces, owner: w.owner, checkedBy: w.checkedBy, created: w.created, solo: !!w.solo, down: w.down || 0, ask: w.ask || null, fix: w.fix || null,
          runs: ended.length, n: Object.fromEntries(VERDICTS.map((v) => [v, ended.filter((r) => r.v === v).length])), sign: ended.filter((r) => line(r).sign).length, running: R.some((r) => r.st === "run"), last: ended.length ? Math.max(...ended.map((r) => r.t)) : 0,
          results: ended.sort((a, b) => b.t - a.t).slice(0, 40).map(line) };
      }).sort((a, b) => (b.last || b.created) - (a.last || a.created))
    };
  }

  load();
  return { touch, forget, rename, of, opened, openedResult, verdict, refOf, fix, skipFix, create, decline, update, remove, detach, view, share, commit, stuck, settle, finish, drop, context, flush: () => { if (timer) write(); }, _data: () => D };
}
module.exports = { createWork, words, alike };
