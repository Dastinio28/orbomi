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
process.exit(T.end());
