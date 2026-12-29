/* The point of the morning, on the Today page: three sentences for the leadership and the managers, about the people they follow.
   At the same place, each person reads the sentences written about them, word for word. Fixed templates (work-core.js), no AI.
   Desktop only, and only inside a company. */
(function () {
"use strict";
const H = window.OrbomiHub, K = window.OrbomiWork, VS = window.VQStates; if (!H || H.WEB || !H.api.companyPeople) return;
const { $, api } = H;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const WORD = { ask: "Decision", moved: "New date", late: "Date over", going: "Under way" };
let L = [], opened = new Set();

const when = (t) => { const d = new Date(t); return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };
// the results a sentence or a fact was counted from, one line each
function results(R, work) {
  const names = Object.fromEntries(((work && work.wf) || []).map((w) => [w.id, w.name])), ul = el("ul", "wf-runs");
  for (const r of R.slice().sort((a, b) => b.vt - a.vt)) { const li = el("li"); li.innerHTML = VS.vico(r.v); li.append(el("b", "", VS.verdict[r.v]), el("span", "", names[r.w] || "A workflow removed since"), el("span", "wh", when(r.vt))); ul.append(li); }
  return ul;
}
function line(s, work, today) {
  const d = el("details", "bf-s k-" + s.kind), sm = el("summary"); d.dataset.key = s.uid + s.c.id; d.dataset.uid = s.uid; d.open = opened.has(d.dataset.key);
  sm.append(el("span", "bf-k", WORD[s.kind]), el("span", "bf-x", s.text)); d.append(sm);
  d.addEventListener("toggle", () => { if (d.open) opened.add(d.dataset.key); else opened.delete(d.dataset.key); });
  const b = el("div", "bf-d"), facts = [s.c.n ? s.results.length + " of " + s.c.n + " signed" : s.results.length + (s.results.length === 1 ? " result signed" : " results signed"), "due " + K.dateWord(s.c.due, today), s.c.due0 !== s.c.due ? "first due " + K.dateWord(s.c.due0, today) : "", "written " + K.dateWord(s.c.created, today)];
  b.append(el("p", "fine", facts.filter(Boolean).join(", ")));
  for (const x of s.c.said || []) { const p = el("p", "cm-said", "“" + x.text + "” "); p.append(el("small", "", K.dateWord(x.d, today) + (x.to !== x.from ? ", moved from " + K.dateWord(x.from, today) + " to " + K.dateWord(x.to, today) : "") + (x.ask ? (x.ok ? ", settled " + K.dateWord(x.ok, today) : ", waiting for a decision") : ""))); b.append(p); }
  b.append(s.results.length ? results(s.results, work) : el("p", "fine", "No result signed yet.")); d.append(b);
  if (H.people && H.view() !== "people") { const go = el("button", "link", s.uid === (H.me() || {}).uid ? "Your month" : s.name + "'s month"); go.type = "button"; go.addEventListener("click", () => H.people.open(s.uid)); b.append(go); }
  return d;
}
const put = (box, S, today) => { box.textContent = ""; for (const s of S) box.append(line(s, (L.find((p) => p.uid === s.uid) || {}).work, today)); };
function paint() {
  const c = H.me(), box = $("#bf"), today = K.day(Date.now()), me = c && c.me; box.hidden = !me; if (!me) return;
  const mine = L.find((p) => p.uid === c.uid), others = L.filter((p) => p.uid !== c.uid), own = mine ? K.sentences(mine, today) : [], lead = me.role !== "employee";
  const more = $("#bf-more"), self = $("#bf-me"), good = $("#bf-good"); more.hidden = self.hidden = true;
  if (lead) {
    const B = K.brief(others, today);
    $("#bf-t").textContent = new Date().getHours() < 12 ? "This morning" : "Today"; $("#bf-src").textContent = "From their commitments and the results they signed";
    put($("#bf-list"), B.top, today);
    if (!others.length) good.textContent = me.role === "manager" ? "Nobody answers to you yet." : "Invite the first person from Settings, Company.";
    else {
      const n = (x) => x + (x === 1 ? " person" : " people");
      good.textContent = [B.more.length ? "" : B.good ? "All good elsewhere: " + n(B.good) + "." : "", B.silent ? n(B.silent) + (B.silent === 1 ? " has" : " have") + " no commitment written." : ""].filter(Boolean).join(" ") || (B.top.length ? "" : "Nothing needs you this morning.");
    }
    if (B.more.length) { more.hidden = false; $("summary", more).textContent = B.more.length + (B.more.length === 1 ? " more needs" : " more need") + " a decision or a look at the date"; put($(".bf-list", more), B.more, today); }
    if (own.length) { self.hidden = false; $("summary", self).textContent = "What is read about you"; put($(".bf-list", self), own, today); }
  } else {
    const m = c.members.find((x) => x.uid === me.manager), who = m && m.role !== "leadership" ? m.name + " and the leadership" : "the leadership";
    $("#bf-t").textContent = "What is read about you"; $("#bf-src").textContent = "Word for word, by " + who;
    put($("#bf-list"), own, today); good.textContent = own.length ? "" : "Nothing this morning. Your commitments are on the Tasks page.";
  }
  good.hidden = !good.textContent;
}
const take = (x) => { if (Array.isArray(x)) { L = x; paint(); if (H.people) H.people.paint(L); } };
api.onPeople(take); api.companyPeople().then(take).catch(() => {});
setInterval(() => paint(), 15 * 60000);                                       // "tomorrow" becomes "today" at midnight
H.brief = { paint, results, line, when, list: () => L };
Object.assign(window.__hubTest, { brief: () => ({ title: $("#bf-t").textContent, shown: !$("#bf").hidden, top: Array.from(document.querySelectorAll("#bf-list .bf-x")).map((x) => x.textContent), good: $("#bf-good").textContent, more: $("#bf-more").hidden ? 0 : document.querySelectorAll("#bf-more .bf-s").length }) });
})();
