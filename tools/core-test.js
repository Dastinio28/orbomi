// The point of the morning, as pure rules: which sentences, in which order, with which figures.   node tools/core-test.js
"use strict";
const K = require("../renderer/work-core.js"), { build } = require("../demo.js"), { checker } = require("./app-rig.js");
const T = checker(), check = T.check, today = "2026-12-29", DAY = 864e5;
const com = (id, o) => ({ id, title: "T" + id, n: 4, due0: "2026-12-31", due: "2026-12-31", created: "2026-12-21", said: [], ...o }), res = (k, n, v = "ok") => Array.from({ length: n }, (_, i) => ({ w: "w", t: 1, v, vt: i + 1, k }));
const P = (uid, name, c, r = []) => ({ uid, name, work: { wf: [{ id: "w", name: "W" }], com: c, res: r } }), kinds = (B) => B.top.map((s) => s.uid + ":" + s.kind).join();
const say = (d, from, to, o) => ({ d, t: 1, from, to, text: "Why", ...o });

/* ---- each template ---- */
const one = (c, r) => K.brief([P("a", "Ada", [c], r)], today).top[0];
check("a decision", one(com("1", { said: [say("2026-12-28", "2026-12-31", "2026-12-31", { ask: 1 })] })).text === "Ada needs a decision on “T1”: “Why”");
check("a delay said ahead", one(com("1", { due: "2027-01-04", said: [say("2026-12-28", "2026-12-30", "2027-01-04")] })).text === "Ada moved “T1” from tomorrow to Monday: “Why”");
check("stuck, same date", one(com("1", { said: [say("2026-12-28", "2026-12-31", "2026-12-31")] })).text === "Ada is stuck on “T1”, still due Thursday: “Why”");
check("a date over, without a word", one(com("1", { due: "2026-12-28" }), res("1", 3)).text === "Ada's “T1” was due yesterday: 3 of 4 so far." && one(com("1", { due: "2026-12-28", n: 0 })).text === "Ada's “T1” was due yesterday: not checked off yet.");
check("under way", one(com("1"), res("1", 2).concat(res("1", 1, "fix"), res("1", 5, "toss"), res("2", 3))).text === "Ada has 3 of 4 on “T1”, due Thursday.");
check("without a number", one(com("1", { n: 0 }), res("1", 1)).text === "Ada is on “T1”, due Thursday, 1 result signed." && one(com("1", { n: 0 })).text === "Ada is on “T1”, due Thursday.");
check("a delay a week old is no news any more", one(com("1", { due: "2027-01-04", said: [say("2026-12-22", "2026-12-24", "2027-01-04")] })).kind === "going"); check("once settled, no decision is waited for", one(com("1", { said: [say("2026-12-28", "2026-12-31", "2026-12-31", { ask: 1, ok: today })] })).kind === "going");

/* ---- order and number ---- */
const ask = (id, due = "2026-12-31") => com(id, { due, said: [say("2026-12-28", due, due, { ask: 1 })] }), moved = (id) => com(id, { due: "2027-01-05", said: [say("2026-12-28", "2026-12-30", "2027-01-05")] }), over = (id) => com(id, { due: "2026-12-25" });
check("decision, delay, date over, then the rest", kinds(K.brief([P("a", "A", [com("1")]), P("b", "B", [over("2")]), P("c", "C", [moved("3")]), P("d", "D", [ask("4")])], today)) === "d:ask,c:moved,b:late");
check("the nearest date first", kinds(K.brief([P("a", "A", [com("1", { due: "2027-01-08" })]), P("b", "B", [com("2", { due: "2026-12-30" })])], today)) === "b:going,a:going");
{ const B = K.brief("abcde".split("").map((u) => P(u, u.toUpperCase(), [ask(u)])).concat(P("f", "F", [com("f")]), P("g", "G", [])), today); check("three at most; the urgent ones left are said, not called good", B.top.length === 3 && B.more.length === 2 && B.good === 1 && B.silent === 1); }
{ const B = K.brief([P("a", "A", [com("1", { done: today })]), P("b", "B", [com("2", { dropped: today })]), P("c", "C", [com("3", { done: "2026-12-01", due: "2026-12-02" })]), { uid: "d", name: "D", work: null }], today); check("done this week is good, dropped or old says nothing", !B.top.length && B.good === 1 && B.silent === 3); }

/* ---- the demo: twelve people, three exact sentences, whatever the day ---- */
{ const bad = []; let first = null;
  for (let d = 0; d < 30; d++) {
    const at = K.noon(today) + d * DAY, key = K.day(at), D = build(at), people = D.members.filter((m) => m.uid !== "claire").map((m) => ({ ...m, work: D.lives[m.uid].W.share() })), B = K.brief(people, key), nw = (n) => { let k = key; while (n--) k = K.nextWork(k); return K.dateWord(k, key); };
    const want = ["Nadia Karim needs a decision on “Client onboarding pack”: “Two templates are ready. Which one do we keep?”", "Tom Becker moved “Supplier contracts, first drafts” from " + nw(1) + " to " + nw(4) + ": “Waiting for the legal notes”", "Yuki Tanaka has 7 of 10 on “Monthly client reports”, due " + nw(1) + "."];
    if (B.top.map((s) => s.text).join("\n") !== want.join("\n") || B.more.length || B.good !== 8 || B.silent) bad.push(key + " " + B.top.map((s) => s.text).join(" / ") + B.good + B.silent);
    first = first || B;
    // every figure said is counted again from the person's own file
    for (const s of B.top) { const w = D.lives[s.uid].W, own = w.view().commits.find((c) => c.id === s.c.id); if (own.made !== s.results.length || w._data().results.filter((r) => r.k === s.c.id && r.v !== "toss").length !== s.results.length) bad.push(key + " count " + s.uid); }
  }
  check("thirty mornings, the same three sentences, the same figures as each person's own file", !bad.length, bad.slice(0, 3).join(" | ")); console.log(first.top.map((s) => "      " + s.text).join("\n")); }

/* ---- four facts, counted again by hand ---- */
const at = (d, h = 12) => K.noon(d) + (h - 12) * 36e5, r = (d, v) => ({ w: "w", t: at(d), v, vt: at(d) }), F = (w, d = today) => Object.fromEntries(K.facts({ wf: [], res: [], com: [], ...w }, d).map((f) => [f.key, f]));
{ const f = F({ res: [r("2026-12-29", "ok"), r("2026-11-30", "fix"), r("2026-11-29", "ok"), r("2026-10-31", "fix"), r("2026-10-30", "ok"), r("2026-12-10", "toss")] });
  check("30 days to the day, 30 before: Tossed is not used, so not counted", f.read.n === 2 && f.fixed.n === 1 && f.read.before.n === 2 && f.fixed.before.n === 1, JSON.stringify(f.read.before)); }
check("no month before: nothing to compare with", F({ res: [r("2026-12-29", "ok")] }).read.before === null);
{ const c = (o) => com("x", { created: "2026-12-07", due0: "2026-12-11", due: "2026-12-11", ...o }), k = (o) => { const f = F({ com: [c(o)] }); return [f.kept.n, f.kept.of, f.ahead.n, f.ahead.of].join(); };
  check("done by its date: kept, no delay", k({ done: "2026-12-11" }) === "1,1,0,0"); check("done after it: not kept, not said", k({ done: "2026-12-14" }) === "0,1,0,1"); check("still open after it: the same", k({}) === "0,1,0,1");
  check("moved before the date, then done: kept, said ahead", k({ due: "2026-12-16", done: "2026-12-15", said: [say("2026-12-11", "2026-12-11", "2026-12-16")] }) === "1,1,1,1"); check("moved once it was over: not kept, not ahead, counted once", k({ due: "2026-12-16", done: "2026-12-15", said: [say("2026-12-12", "2026-12-11", "2026-12-16")] }) === "0,1,0,1");
  check("moved, then passed anyway: one said, one not", k({ due: "2026-12-16", said: [say("2026-12-10", "2026-12-11", "2026-12-16")] }) === "0,1,1,2"); check("a decision asked on the same date is no delay", k({ done: "2026-12-11", said: [say("2026-12-09", "2026-12-11", "2026-12-11", { ask: 1 })] }) === "1,1,0,0");
  check("dropped ahead: listed, not counted", k({ dropped: "2026-12-09" }) === "0,0,0,0" && F({ com: [c({ dropped: "2026-12-09" })] }).kept.list.length === 1); check("dropping it once its date is over does not erase it", k({ dropped: "2026-12-14" }) === "0,1,0,1"); check("not over yet: not counted", F({ com: [c({ due: today })] }).kept.of === 0 && F({ com: [c({ due: today, done: today })] }).kept.n === 1); }
{ const D = build(at(today)), bad = [];
  for (const m of D.members) { const w = D.lives[m.uid].W.share(), f = F(w), lo = "2026-11-30", inW = w.res.filter((x) => K.day(x.vt) >= lo), pre = w.res.filter((x) => K.day(x.vt) < lo && K.day(x.vt) >= "2026-10-31");
    if (f.read.n !== inW.filter((x) => x.v !== "toss").length || f.fixed.n !== inW.filter((x) => x.v === "fix").length || f.read.before.n !== pre.filter((x) => x.v !== "toss").length || f.read.n !== f.read.list.length || f.fixed.n !== f.fixed.list.length) bad.push(m.uid + " results");
    if (f.kept.n !== f.kept.list.filter((x) => x.state === "kept").length || f.kept.of !== f.kept.list.filter((x) => x.state !== "dropped").length || f.ahead.n !== f.ahead.list.filter((x) => x.ahead).length || f.ahead.of !== f.ahead.list.length) bad.push(m.uid + " commitments"); }
  check("the demo's twelve people: every fact is the length of its list", !bad.length, bad.join()); check("no result in two facts by mistake, no total, no score", Object.keys(K.facts({ wf: [], res: [], com: [] }, today)[0]).join() === "key,n,of,list,before"); }
process.exit(T.end());
