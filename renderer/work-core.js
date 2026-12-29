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

return { LIMIT, AHEAD, day, noon, valid, add, gap, weekday, monday, friday, nextWork, short, dateWord, late, open, inWeek, taken, filled, asking };
});
