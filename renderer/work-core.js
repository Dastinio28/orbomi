/* The rules of the workflows and of the week's commitments, in one place: the file on the PC (work.js), the app, what the leadership
   reads and the demo all count with these lines. Plain rules, no AI. Pure functions: no screen, no disk, no network.
   work: what one person shares, { wf: [{ id, name }], res: [{ w, t, v, vt, k }], com: [commitment] }. Nothing here needs more than that.
   Days are written "2026-12-31", in the person's own time zone. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.OrbomiWork = make(); })(typeof window === "undefined" ? globalThis : window, function () {
"use strict";
const LIMIT = 3, AHEAD = 27;                                              // three commitments a week, decided four weeks ahead at most
const p2 = (n) => String(n).padStart(2, "0");
const day = (t) => { const d = new Date(t); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
const noon = (k) => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12).getTime();
const valid = (k) => typeof k === "string" && /^\d{4}-\d\d-\d\d$/.test(k) && day(noon(k)) === k;
const add = (k, n) => { const d = new Date(noon(k)); d.setDate(d.getDate() + n); return day(d.getTime()); };
const gap = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);            // days from a to b
const weekday = (k) => new Date(noon(k)).getDay();
const monday = (k) => add(k, -((weekday(k) + 6) % 7));
const friday = (k) => { const f = add(monday(k), 4); return f >= k ? f : add(f, 7); };      // the date proposed: this Friday, the next one at the weekend
const nextWork = (k) => { let d = add(k, 1); while (weekday(d) === 0 || weekday(d) === 6) d = add(d, 1); return d; };
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (k) => +k.slice(8, 10) + " " + MON[+k.slice(5, 7) - 1];
// "today", "tomorrow", "Thursday" within the week, "Mon 11 Jan" further
function dateWord(k, today) {
  const n = gap(today, k);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : Math.abs(n) < 7 ? NAMES[weekday(k)] : NAMES[weekday(k)].slice(0, 3) + " " + short(k);
}

/* ---------- a commitment: { id, title, n, due0, due, created, done, dropped, said: [{ d, from, to, text, ask, ok }] } ----------
   n: how many results are expected, 0 when the person checks it off by hand. due0: the date first given, due: the one in force.
   said: "I'm stuck", one line and a date each. ask: the person needs a decision. ok: the day it was settled */
const late = (c, today) => !c.done && !c.dropped && c.due < today;
const open = (c) => !c.done && !c.dropped;
// the week it belongs to: the one of its date, and this one as long as it is late
const inWeek = (c, wk, today) => monday(c.due) === wk || (wk === monday(today) && late(c, today));
const taken = (list, wk, today) => list.filter((c) => !c.dropped && inWeek(c, wk, today));
// the results that fill its boxes: checked or fixed, in the order they were signed
const filled = (work, c) => work.res.filter((r) => r.k === c.id && (r.v === "ok" || r.v === "fix")).sort((a, b) => a.vt - b.vt);
const asking = (c) => (open(c) ? (c.said || []).filter((s) => s.ask && !s.ok).pop() || null : null);

/* ---------- the point of the morning: three sentences at most, from fixed templates ----------
   In this order: a decision is waited for, a delay was said (this week), a date is over without a word, then what moves forward, the
   nearest date first. Each sentence carries the results it was counted from. people: [{ uid, name, work }] */
const ORDER = { ask: 0, moved: 1, late: 2, going: 3 }, NEWS = 7;
const made = (work, c) => { const n = filled(work, c).length; return c.n ? n + " of " + c.n : n + (n === 1 ? " result" : " results"); };
function sentence(p, c, today) {
  const a = asking(c), s = (c.said || [])[(c.said || []).length - 1], t = "“" + c.title + "”", due = dateWord(c.due, today), base = { uid: p.uid, name: p.name, c, due: c.due, results: filled(p.work, c) };
  if (a) return { ...base, kind: "ask", at: a.d, text: p.name + " needs a decision on " + t + ": “" + a.text + "”" };
  if (late(c, today)) return { ...base, kind: "late", at: c.due, text: p.name + "'s " + t + " was due " + due + ": " + (c.n ? made(p.work, c) + " so far." : "not checked off yet.") };
  if (s && !s.ask && gap(s.d, today) < NEWS) return { ...base, kind: "moved", at: s.d, text: s.to === s.from ? p.name + " is stuck on " + t + ", still due " + due + ": “" + s.text + "”" : p.name + " moved " + t + " from " + dateWord(s.from, today) + " to " + due + ": “" + s.text + "”" };
  const n = base.results.length;
  return { ...base, kind: "going", at: c.due, text: c.n ? p.name + " has " + made(p.work, c) + " on " + t + ", due " + due + "." : p.name + " is on " + t + ", due " + due + (n ? ", " + made(p.work, c) + " signed." : ".") };
}
function sentences(p, today) { return ((p.work && p.work.com) || []).filter(open).map((c) => sentence(p, c, today)); }
const byNeed = (a, b) => ORDER[a.kind] - ORDER[b.kind] || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || a.name.localeCompare(b.name);
function brief(people, today) {
  const L = people.flatMap((p) => sentences(p, today)).sort(byNeed), top = L.slice(0, 3), more = L.slice(3).filter((s) => s.kind !== "going"), told = new Set(top.concat(more).map((s) => s.uid));
  const has = (p) => ((p.work && p.work.com) || []).some((c) => !c.dropped && (open(c) || gap(c.due, today) < NEWS));       // something under way, or kept this week
  return { top, more, good: people.filter((p) => !told.has(p.uid) && has(p)).length, silent: people.filter((p) => !told.has(p.uid) && !has(p)).length };
}

/* ---------- a person's month: four facts over 30 days, each with the list it is counted from ----------
   Set against the 30 days before of the same person, and nobody else. No total of the four, no score. */
const MONTH = 30;
// how a commitment ended, and the day it counts for. Dropping it or moving it once its date is over does not erase the date
function outcome(c, today) {
  const miss = (c.said || []).find((s) => s.d > s.from); if (miss) return { day: miss.from, state: "missed", date: miss.from };
  const end = c.done || c.dropped || today;
  if (end > c.due) return { day: c.due, state: "missed", date: c.due };
  return c.done ? { day: c.done, state: "kept", date: c.due } : c.dropped ? { day: c.dropped, state: "dropped", date: c.due } : null;
}
// every date that was moved or that passed: ahead when it was said on that day at the latest
function delays(c, today) {
  const L = (c.said || []).filter((s) => s.d > s.from || s.to > s.from).map((s) => ({ c, day: s.d > s.from ? s.from : s.d, ahead: s.d <= s.from, s }));
  if ((c.done || c.dropped || today) > c.due) L.push({ c, day: c.due, ahead: false, s: null });
  return L;
}
function facts(work, today) {
  const at = (from, to) => {
    const within = (d) => d >= from && d <= to, com = work.com || [], last = (a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0), R = work.res.filter((r) => within(day(r.vt))).sort((a, b) => b.vt - a.vt), used = R.filter((r) => r.v !== "toss"), fixed = R.filter((r) => r.v === "fix");
    const ends = com.map((c) => ({ c, ...(outcome(c, today) || {}) })).filter((x) => x.day && within(x.day)).sort(last), D = com.flatMap((c) => delays(c, today)).filter((x) => within(x.day)).sort(last);
    return { read: { n: used.length, list: used }, fixed: { n: fixed.length, list: fixed }, kept: { n: ends.filter((x) => x.state === "kept").length, of: ends.filter((x) => x.state !== "dropped").length, list: ends }, ahead: { n: D.filter((x) => x.ahead).length, of: D.length, list: D } };
  };
  const from = add(today, 1 - MONTH), now = at(from, today), before = at(add(from, -MONTH), add(from, -1));
  const known = work.res.some((r) => day(r.vt) < from) || (work.com || []).some((c) => c.created < from);        // was there a month before at all?
  return ["read", "fixed", "kept", "ahead"].map((key) => ({ key, n: now[key].n, of: now[key].of, list: now[key].list, before: known ? { n: before[key].n, of: before[key].of } : null }));
}

return { facts, outcome, delays, MONTH, sentences: (p, today) => sentences(p, today).sort(byNeed), brief, LIMIT, AHEAD, day, noon, valid, add, gap, weekday, monday, friday, nextWork, short, dateWord, late, open, inWeek, taken, filled, asking };
});
