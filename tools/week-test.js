// The week's commitments, without the app: three at most, boxes filled by signed results, "I'm stuck", and what is shared.   node tools/week-test.js
"use strict";
const { createWork } = require("../work.js"), K = require("../renderer/work-core.js"), { build, PEOPLE } = require("../demo.js"), { checker } = require("./app-rig.js");
const T = checker(), check = T.check, DAY = 864e5;
/* ---- days ---- */
check("Monday of a Sunday is six days before", K.monday("2027-01-03") === "2026-12-28" && K.monday("2026-12-28") === "2026-12-28");
check("the date proposed: this Friday, the next one at the weekend", K.friday("2026-12-29") === "2027-01-01" && K.friday("2027-01-01") === "2027-01-01" && K.friday("2027-01-02") === "2027-01-08");
check("days through a change of hour", K.add("2027-03-27", 2) === "2027-03-29" && K.gap("2027-03-27", "2027-03-29") === 2 && K.add("2026-10-24", 2) === "2026-10-26");
check("dates in words", ["2026-12-29", "2026-12-30", "2026-12-28", "2027-01-01", "2027-01-11"].map((d) => K.dateWord(d, "2026-12-29")).join() === "today,tomorrow,yesterday,Friday,Mon 11 Jan");
check("an impossible day is refused", !K.valid("2026-02-30") && !K.valid("2026-1-1") && !K.valid("") && K.valid("2028-02-29"));

/* ---- one person ---- */
let now = K.noon("2026-12-29"), n = 0; const W = createWork({ dir: "none", now: () => now, memory: true, me: () => "Nadia Karim" });
const run = (title, v) => { const id = "claude:" + ++n, c = { id, src: "claude", project: "p", title, t: now }; W.touch({ ...c, state: "run" }, "run"); now += 60000; W.touch({ ...c, t: now, state: "done" }, "done"); if (!v) return id; W.opened(id); now += 60000; const r = W.verdict(W.of(id).r.id, v); return { id, rid: W.of(id).r.id, ...r }; };
const first = run("Monthly client report"); const wf = W.create({ conv: first, name: "Monthly client report" }).id; run("Support answers refund"); const w2 = W.create({ conv: "claude:2", name: "Support answers" }).id;
W.opened(first); W.verdict(W.of(first).r.id, "ok");
check("a title and a date are needed", !W.commit({ title: " ", due: "2027-01-01" }).ok && !W.commit({ title: "x", due: "" }).ok && !W.commit({ title: "x", due: "2026-12-28" }).ok && !W.commit({ title: "x", due: "2027-02-20" }).ok);
check("a number needs a workflow to count on", !W.commit({ title: "Reports", n: 3, due: "2027-01-01" }).ok && !W.commit({ title: "Reports", n: 3, wfs: ["zz"], due: "2027-01-01" }).ok);
const a = W.commit({ title: "Client reports", n: 3, wfs: [wf], due: "2027-01-01" }).id, C = (id) => W.view().commits.find((c) => c.id === id);
check("it starts empty: what was signed before doesn't count", C(a).made === 0 && C(a).now);
let r = run("Monthly client report", "ok"); check("Checked fills a box, and says so", C(a).made === 1 && r.k.made === 1 && r.k.n === 3 && r.k.title === "Client reports");
r = run("Monthly client report", "fix"); check("Fixed too", C(a).made === 2 && C(a).marks.join() === "ok,fix"); const toss = run("Monthly client report", "toss"); check("Tossed doesn't", C(a).made === 2 && toss.k === null);
run("Support answers refund", "ok"); check("another workflow neither", C(a).made === 2);
W.verdict(r.rid, "toss"); check("changed for Tossed: the box empties", C(a).made === 1); W.verdict(r.rid, "ok"); check("and back", C(a).made === 2);
r = run("Monthly client report", "ok"); check("three of three: done, that day", C(a).done === "2026-12-29" && r.k.done); W.verdict(r.rid, "toss"); check("no longer done if one is tossed", !C(a).done); W.verdict(r.rid, "ok");
run("Monthly client report", "ok"); check("the next results don't overfill it", C(a).made === 3);

/* ---- three a week ---- */
const b = W.commit({ title: "January plan", due: "2026-12-31" }).id, c = W.commit({ title: "Support backlog", n: 5, wfs: [w2, wf], due: "2027-01-01" }).id;
check("three this week", !!b && !!c); r = W.commit({ title: "One more", due: "2027-01-02" });
check("a fourth is refused, with the reason and the three", !r.ok && r.full && /three/.test(r.error) && /Client reports/.test(r.error) && /January plan/.test(r.error) && /Support backlog/.test(r.error), r.error);
const later = W.commit({ title: "Next week's", due: "2027-01-05" }); check("next week has its own three", later.ok && !C(later.id).now);
check("without a number, it is checked off by hand", W.finish(b, true) && C(b).done === "2026-12-29" && W.finish(b, false) && !C(b).done && !W.finish(c, true));

/* ---- stuck ---- */
check("one line and a date", !W.stuck(c, { text: "", due: "2027-01-04" }).ok && !W.stuck(c, { text: "x", due: "2026-12-01" }).ok); now = K.noon("2026-12-30");
check("said before the date: the date moves, the first one stays written", W.stuck(c, { text: "Waiting for the figures", due: "2027-01-06" }).ok && C(c).due === "2027-01-06" && C(c).due0 === "2027-01-01" && C(c).said[0].from === "2027-01-01" && C(c).said[0].d === "2026-12-30");
W.stuck(b, { text: "Which budget?", due: "2026-12-31", ask: true }); check("a decision is asked", C(b).asking); check("and settled", W.settle(b) && !C(b).asking && !W.settle(b));
now = K.noon("2027-01-05"); check("past its date, it is late and stays in the current week", C(b).late && C(b).now && !C(c).late); check("a closed one can't be stuck", !W.stuck(a, { text: "x", due: "2027-01-06" }).ok);
r = run("Monthly client report", "ok"); check("the earliest open one on that workflow gets the box", C(c).made === 1 && r.k.title === "Support backlog");
const slip = W.commit({ title: "Typo", due: "2027-01-08" }).id; W.drop(slip); check("removed the same day: a slip, it leaves no trace", !W.share().com.some((x) => x.id === slip)); W.drop(b); check("dropped later: it stays written", W.share().com.find((x) => x.id === b).dropped === "2027-01-05" && !C(b));
{ const g = W.commit({ title: "With the other one", n: 1, wfs: [w2], due: "2027-01-08" }).id; W.remove(w2); check("a workflow removed leaves its commitments standing", W.share().com.some((x) => x.id === g) && C(g).wfs.length === 0); }

/* ---- what leaves the PC ---- */
const S = W.share(); check("shared: the title, the number, the dates, what was said. No workflow list, no folder, no tool", S.com.every((x) => Object.keys(x).every((k) => ["id", "title", "n", "due0", "due", "created", "done", "dropped", "said"].includes(k))) && !/"p"|claude/.test(JSON.stringify(S)));
W.context("Off on   Fridays."); check("the context goes with it, in the person's words", W.share().ctx.text === "Off on Fridays." && W.view().ctx.d === "2027-01-05"); W.context(" "); check("and leaves when it is emptied", !("ctx" in W.share()));
check("the same boxes on both sides", K.filled(S, S.com.find((x) => x.id === a)).length === 3 && K.filled(S, S.com.find((x) => x.id === c)).length === C(c).made);

/* ---- the demo tells the same story whatever the day ---- */
{ const at = K.noon("2026-12-29"), story = (t) => { const D = build(t), key = K.day(t); return PEOPLE.map(([id]) => { const w = D.lives[id].W.share(); return id + ":" + w.com.filter((x) => x.due >= key).map((x) => x.title + K.filled(w, x).length + "/" + x.n + !!x.done + x.said.length).join(); }).join("\n"); };
  const ref = story(at), bad = []; for (let d = 1; d <= 45; d++) if (story(at + d * DAY) !== ref) bad.push(d); check("45 days in a row", !bad.length, bad.join()); }
process.exit(T.end());
