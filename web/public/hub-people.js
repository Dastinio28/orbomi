/* A person's month: four facts over 30 days, each one unfolds to the list it is counted from, beside the 30 days before of the same person.
   The person and the people they answer to see the same page. People are listed by name, without a figure: nothing here sorts, compares or
   exports them. The counting is in work-core.js; hub.js lends its helpers through window.OrbomiHub. Desktop only, inside a company. */
(function () {
"use strict";
const H = window.OrbomiHub, K = window.OrbomiWork; if (!H || H.WEB || !H.brief) return;
const { $, $$, api, toast } = H;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
let L = H.brief.list(), who = null, opened = new Set();
const FACT = {
  read: ["Results read before use", "Signed Checked or Fixed."],
  fixed: ["Corrections", "Signed Fixed: put right before it was used."],
  kept: ["Commitments kept", "Done by the date in force. A date counts as moved only if it was said before it passed. Dropped ones are listed, not counted."],
  ahead: ["Delays said ahead", "Among the dates that were moved or that passed, those said on the day at the latest."]
};
const num = (key, f) => (f.of === undefined ? String(f.n) : f.of ? f.n + " of " + f.of : key === "kept" ? "None due" : "No delay");

function commitLine(x, today) {
  const li = el("li"), w = (d) => K.dateWord(d, today);
  li.append(el("b", "", { kept: "Kept", missed: "Date passed", dropped: "Dropped, not counted" }[x.state]), el("span", "", "“" + x.c.title + "”"), el("span", "wh", x.state === "kept" ? "due " + w(x.date) + ", done " + w(x.c.done) : x.state === "dropped" ? w(x.c.dropped) : "due " + w(x.date) + (x.c.done ? ", done " + w(x.c.done) : x.c.dropped ? ", dropped " + w(x.c.dropped) : "")));
  return li;
}
function delayLine(x, today) {
  const li = el("li"), w = (d) => K.dateWord(d, today);
  li.append(el("b", "", x.ahead ? "Said ahead" : x.s ? "Said after" : "Not said"), el("span", "", "“" + x.c.title + "”" + (x.s ? ": “" + x.s.text + "”" : "")), el("span", "wh", x.s ? "said " + w(x.s.d) + ", " + w(x.s.from) + " to " + w(x.s.to) : "was due " + w(x.day)));
  return li;
}
function fact(f, p, today) {
  const d = el("details", "pp-f"), s = el("summary"), [name, rule] = FACT[f.key]; d.dataset.key = f.key; d.open = opened.has(f.key);
  d.addEventListener("toggle", () => { if (d.open) opened.add(f.key); else opened.delete(f.key); });
  s.append(el("span", "pp-l", name), el("b", "", num(f.key, f)), el("small", "", f.before ? num(f.key, f.before) + " the month before" : "First month")); d.append(s);
  const b = el("div", "pp-d"); b.append(el("p", "fine", rule));
  if (!f.list.length) b.append(el("p", "fine", f.key === "ahead" ? "No date was moved, none passed." : "Nothing in these 30 days."));
  else if (f.key === "read" || f.key === "fixed") b.append(H.brief.results(f.list, p.work));
  else { const ul = el("ul", "wf-runs"); for (const x of f.list) ul.append((f.key === "kept" ? commitLine : delayLine)(x, today)); b.append(ul); }
  d.append(b); return d;
}
function readers(c) { const m = c.members.find((x) => x.uid === c.me.manager); return (m && m.role !== "leadership" ? m.name + " and the leadership read" : "The leadership reads") + " it as you wrote it."; }
function paint(list) {
  if (list) L = list; const c = H.me(); if (!c || !c.me) return;
  const today = K.day(Date.now()), lead = c.me.role !== "employee", P = L.find((p) => p.uid === who) || L.find((p) => p.uid !== c.uid && lead) || L.find((p) => p.uid === c.uid); if (!P) return;
  who = P.uid; const self = P.uid === c.uid, work = P.work || { wf: [], res: [], com: [] };
  $("#pp").classList.toggle("solo", !lead); $("#pp-names").hidden = !lead;
  if (lead) { const box = $("#pp-names"), had = box.contains(document.activeElement); box.textContent = ""; for (const p of L) { const b = el("button", p.uid === who ? "on" : "", p.name + (p.uid === c.uid ? " (you)" : "")); b.type = "button"; b.dataset.uid = p.uid; if (p.uid === who) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => { who = p.uid; paint(); }); box.append(b); } if (had) $(".on", box).focus(); }
  $("#pp-title").textContent = self ? "My month" : P.name;
  $("#pp-lede").textContent = self ? "Four facts, counted by fixed rules from what you signed and promised. This is the page others see about you." : "Four facts, counted by fixed rules from what was signed and promised. " + P.name + " sees this same page.";
  $("#pp-span").textContent = K.short(K.add(today, 1 - K.MONTH)) + " to " + K.short(today);
  const x = work.ctx, i = $("#pp-ctx-i"); $("#pp-ctx").hidden = !self && !x; $("#pp-ctx-d").textContent = x ? "written " + K.dateWord(x.d, today) : ""; $("#pp-ctx-x").hidden = self; $("#pp-ctx-x").textContent = x ? x.text : ""; $("#pp-ctx-f").hidden = !self;
  if (self && document.activeElement !== i) i.value = x ? x.text : ""; $("#pp-ctx-r").textContent = self ? readers(c) : "";
  const F = $("#pp-facts"); F.textContent = ""; if (P.work) for (const f of K.facts(work, today)) F.append(fact(f, P, today)); else F.append(el("p", "fine", "Nothing shared yet."));
  const S = K.sentences({ ...P, work }, today), now = $("#pp-line"); $("#pp-now").hidden = !S.length; now.textContent = ""; for (const s of S) now.append(H.brief.line(s, work, today));
}
$("#pp-ctx-f").addEventListener("submit", async (e) => { e.preventDefault(); const i = $("#pp-ctx-i"); await api.workContext(i.value); i.blur(); toast(i.value.trim() ? "Saved. It shows above your month." : "Removed."); });
H.people = { paint, open: (uid) => { who = uid; opened.clear(); paint(); H.go("people"); } };
paint();
Object.assign(window.__hubTest, { people: () => ({ who, title: $("#pp-title").textContent, names: $$("#pp-names button").map((b) => b.textContent), facts: $$("#pp-facts .pp-f").map((d) => [...$("summary", d).children].map((x) => x.textContent).join(" | ")), rows: Object.fromEntries($$("#pp-facts .pp-f").map((d) => [d.dataset.key, $$("li", d).map((l) => $("b", l).textContent)])), all: $("#pp-facts").textContent, ctx: $("#pp-ctx").hidden ? "" : $("#pp-ctx-x").textContent || $("#pp-ctx-i").value }) });
})();
