/* The week's commitments: three at most, each with a date. On the Tasks page and in the evening wrap-up. Desktop only.
   The data comes from work.js (main process), the rules from work-core.js; hub.js lends its helpers through window.OrbomiHub. */
(function () {
"use strict";
const H = window.OrbomiHub, K = window.OrbomiWork, VS = window.VQStates; if (!H || H.WEB || !H.api.workCommit) return;
const { $, $$, api, toast, say, react } = H;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const btn = (cls, text, run) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", run); return b; };
let W = { list: [], commits: [], today: K.day(Date.now()) }, stuckOn = null;

/* who reads what is written here: said next to the form, before it is sent */
function readers() {
  const c = H.me(); if (!c || !c.me) return "";
  const m = c.members.find((x) => x.uid === c.me.manager), up = m && m.role !== "leadership" ? m.name + " and the leadership" : "The leadership";
  return up + " " + (m && m.role !== "leadership" ? "read" : "reads") + " this line.";
}
const dateBox = (i, v) => { i.type = "date"; i.min = W.today; i.max = K.add(W.today, K.AHEAD); i.value = v; };

/* ---------- one commitment ---------- */
function boxes(c) {
  const s = el("span", "cm-bx"); s.setAttribute("role", "img"); s.setAttribute("aria-label", c.made + " of " + c.n);
  if (c.n > 12) { s.classList.add("bar"); const i = el("i"); i.style.width = Math.min(100, (c.made / c.n) * 100) + "%"; s.append(i); return s; }
  for (let i = 0; i < c.n; i++) { const b = el("i", c.marks[i] ? "on" : ""); if (c.marks[i]) b.innerHTML = VS.vico(c.marks[i]); s.append(b); }
  return s;
}
function dueText(c) {
  if (c.done) return "Done " + K.dateWord(c.done, W.today);
  return (c.late ? "was due " : "by ") + K.dateWord(c.due, W.today);
}
function saidLine(c) {
  const s = c.said[c.said.length - 1]; if (!s || c.done) return null;
  const p = el("p", "cm-said"); p.append("“" + s.text + "”", el("small", "", [s.ask && !s.ok ? "decision asked " + K.dateWord(s.d, W.today) : "said " + K.dateWord(s.d, W.today), s.to !== s.from ? "moved from " + K.dateWord(s.from, W.today) + " to " + K.dateWord(s.to, W.today) : ""].filter(Boolean).join(", ")));
  if (c.asking) p.append(btn("btn sm", "It's settled", () => api.workSettle(c.id)));
  return p;
}
function stuckForm(c, done) {
  const f = el("form", "cm-stuck"); f.autocomplete = "off"; f.dataset.id = c.id;
  const t = el("input"); t.maxLength = 120; t.placeholder = "What is it waiting for?"; t.setAttribute("aria-label", "What is it waiting for?"); t.className = "tx";
  const l = el("label", "", "New date"), d = el("input"); dateBox(d, c.late ? K.nextWork(W.today) : c.due); l.append(d);
  const a = el("label", "ck"), k = el("input"); k.type = "checkbox"; a.append(k, " I need a decision");
  const err = el("p", "fine err"); err.setAttribute("role", "alert"); const go = el("button", "btn primary", "Say it"); go.type = "submit"; const who = readers();
  const g = el("div", "go"); g.append(go, btn("btn ghost", "Cancel", () => done(false))); f.append(t, l, a, g); f.addEventListener("input", () => { err.textContent = ""; }); if (who) f.append(el("p", "fine who", who)); f.append(err);
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); go.disabled = true; const r = await api.workStuck(c.id, { text: t.value, due: d.value, ask: k.checked }).catch(() => null); go.disabled = false;
    if (!r || !r.ok) { err.textContent = (r && r.error) || "That didn't work. Try again."; return; }
    done(true); toast(who ? "Said. They will read it on their Today page." : "Noted, with its new date.");
  });
  return f;
}
function item(c) {
  const li = el("li", (c.done ? "done" : "") + (c.late ? " late" : "")); li.dataset.id = c.id;
  const top = el("div", "cm-top"); top.append(el("b", "", c.title), el("span", "cm-due", dueText(c))); li.append(top);
  const row = el("div", "cm-row");
  if (c.n) row.append(boxes(c), el("span", "cm-n", c.made + " of " + c.n)); else if (c.made) row.append(el("span", "cm-n", c.made + (c.made === 1 ? " result signed" : " results signed")));
  if (c.wfs.length) row.append(el("small", "", c.wfs.map((w) => w.name).join(", ")));
  if (row.childNodes.length) li.append(row);
  const s = saidLine(c); if (s) li.append(s);
  if (stuckOn === c.id && !c.done) { li.append(stuckForm(c, () => { stuckOn = null; paint(); })); return li; }
  const acts = el("div", "cm-acts");
  if (!c.done) {
    if (!c.n) acts.append(btn("btn sm", "Done", async () => { if (await api.workFinish(c.id, true)) react("fait", 1500); }));
    acts.append(btn("btn sm", "I'm stuck", () => { stuckOn = c.id; paint(); const i = $("#cm-list .cm-stuck .tx"); if (i) i.focus(); }));
    const slip = c.created === W.today; let sure = false;
    const x = btn("link soft", slip ? "Remove" : "Drop it", async () => { if (!slip && !sure) { sure = true; x.textContent = "Drop it? It stays written as dropped."; setTimeout(() => { sure = false; x.textContent = "Drop it"; }, 4000); return; } await api.workDrop(c.id); }); acts.append(x);
  } else if (!c.n) acts.append(btn("link soft", "Not done yet", () => api.workFinish(c.id, false)));
  if (acts.childNodes.length) li.append(acts);
  return li;
}
function paint() {
  const ul = $("#cm-list"), typing = ul.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName) && $(".cm-stuck", ul);
  if (typing && stuckOn && W.commits.some((c) => c.id === stuckOn && !c.done)) return;                // someone is writing in it
  ul.textContent = "";
  const now = W.commits.filter((c) => c.now), next = W.commits.filter((c) => !c.now);
  if (!now.length) ul.append(el("li", "none", "Nothing promised for this week yet."));
  for (const c of now) ul.append(item(c));
  if (next.length) { ul.append(el("li", "cm-next", "Later")); for (const c of next) ul.append(item(c)); }
}

/* ---------- the form ---------- */
let picked = new Set();
function chips() {
  const box = $("#cm-wfs"); box.textContent = "";
  if (!W.list.length) { box.append(el("span", "fine", "No workflow yet: you will check it off yourself.")); return; }
  for (const w of W.list.slice(0, 12)) { const b = btn("chip", w.name, () => { if (picked.has(w.id)) picked.delete(w.id); else picked.add(w.id); $("#cm-err").textContent = ""; chips(); const x = $$("#cm-wfs .chip").find((y) => y.dataset.id === w.id); if (x) x.focus(); }); b.dataset.id = w.id; b.setAttribute("aria-pressed", String(picked.has(w.id))); b.classList.toggle("on", picked.has(w.id)); box.append(b); }
}
function form(on) {
  $("#cm-new").hidden = !on; $("#cm-add").hidden = on; if (!on) return;
  picked = new Set(); chips(); $("#cm-title").value = ""; $("#cm-n").value = ""; $("#cm-n").disabled = !W.list.length; dateBox($("#cm-due"), K.friday(W.today)); $("#cm-err").textContent = ""; $("#cm-title").focus();
}
$("#cm-new").addEventListener("input", () => { $("#cm-err").textContent = ""; });
$("#cm-add").addEventListener("click", () => form(true));
$("#cm-cancel").addEventListener("click", () => form(false));
$("#cm-new").addEventListener("submit", async (e) => {
  e.preventDefault(); const r = await api.workCommit({ title: $("#cm-title").value, due: $("#cm-due").value, n: $("#cm-n").value, wfs: [...picked] }).catch(() => null);
  if (!r || !r.ok) { $("#cm-err").textContent = (r && r.error) || "That didn't work. Try again."; return; }
  form(false); say("Written down.");
});

/* ---------- the evening wrap-up: what is still open, and the place to say it's stuck ---------- */
function wrap(box) {
  const L = W.commits.filter((c) => c.now && !c.done); box.hidden = !L.length; box.textContent = ""; if (!L.length) return;
  box.append(el("h3", "wf-h", "This week, still open"));
  const ul = el("ul"); box.append(ul);
  for (const c of L) {
    const li = el("li"); li.dataset.id = c.id; li.append(el("b", "", c.title), el("span", "cm-n", [c.n ? c.made + " of " + c.n : "", dueText(c)].filter(Boolean).join(", ")));
    const b = btn("btn sm", "I'm stuck", () => { b.hidden = true; const f = stuckForm(c, (ok) => { f.remove(); if (ok) setTimeout(() => wrap(box), 150); else b.hidden = false; }); li.append(f); $(".tx", f).focus(); });
    li.append(b); ul.append(li);
  }
}

const take = (v) => { if (!v || !Array.isArray(v.commits)) return; W = v; paint(); };
api.onWork(take);
H.week = { wrap, stuckForm };
if (H.data.work) take(H.data.work); else api.workGet().then(take).catch(() => {});
Object.assign(window.__hubTest, { week: () => ({ commits: W.commits, rows: $$("#cm-list li[data-id] b").map((b) => b.textContent) }) });
})();
