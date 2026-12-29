// Workflows without the app: comparing titles, the third time, what is written on the disk.   node tools/work-test.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { createWork, words, alike } = require("../work.js");
const { checker } = require("./app-rig.js");
const T = checker(), check = T.check;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-work-"));
let clock = new Date(2026, 11, 1, 9, 0).getTime(); const DAY = 864e5, H = 3600000;
let said = [], fixed = [], seq = 0;
const make = () => createWork({ dir, now: () => clock, onSuggest: (s) => said.push(s), onFixed: (f) => fixed.push(f), me: () => "Léa" });
let W = make();
const talk = (title, o = {}) => {                     // a conversation, from the question to the answer
  const c = { id: o.id || "claude:s" + ++seq, src: o.src || "claude", project: o.project === undefined ? "client-atlas" : o.project, title, t: clock };
  W.touch({ ...c, state: "run" }, "run"); clock += 60000; W.touch({ ...c, t: clock, state: "done" }, "done"); return c.id;
};
const command = (name, state, o = {}) => { const id = "run-" + ++seq; W.touch({ id, src: "run", project: "shop", title: name, t: clock, state: "run", agentOnly: true }, "run"); clock += 1000; W.touch({ id, src: "run", project: "shop", title: name, t: clock, state, agentOnly: true }, state); return id; };
const disk = () => { W.flush(); return fs.readFileSync(path.join(dir, "workflows.json"), "utf8"); };

// titles
check("dates and small words don't count", words("Weekly report for the client Atlas, 12 December 2026").join() === "weekly,report,client,atla" || words("Weekly report for the client Atlas, 12 December 2026").join() === "weekly,report,client,atlas", words("Weekly report for the client Atlas, 12 December 2026").join());
const near = (a, b) => alike(words(a), words(b));
check("the same report another week", near("Weekly client report, 12 December", "Weekly client reports of December 19"));
check("accents and plurals", near("Résumé des réunions clients", "resume réunion client"));
check("another request in the same folder", !near("Weekly client report", "Fix the login page"));
check("one word in common is not enough", !near("Client newsletter", "Client invoice reminder"));

// the third time
const a1 = talk("Weekly client report, 1 December"); check("first time: nothing proposed", !W.of(a1));
clock += 7 * DAY; const a2 = talk("Weekly client report 8 December"); check("second time: nothing proposed", !W.of(a2));
clock += 7 * DAY; const other = talk("Fix the login page"); const a3 = talk("Weekly client report, 15 December");
check("third time: proposed", W.of(a3) && W.of(a3).sug === 3, JSON.stringify(W.of(a3))); check("said once", said.length === 1 && said[0].id === a3);
check("another request: nothing", !W.of(other));
const b = talk("Weekly client report", { project: "client-boreal" }); check("the same words in another folder: nothing", !W.of(b));
const c4 = talk("Weekly client report", { src: "codex" }); check("the same words with another agent: nothing", !W.of(c4));
W.touch({ id: a3, src: "claude", project: "client-atlas", title: "Weekly client report, 15 December", t: clock, state: "done" }, "title"); check("a title told again is not a fourth time", W.of(a3).sug === 3);

// nothing readable on the disk
let raw = disk();
check("no title and no word of a title in the file", !/weekly|report|login|client report/i.test(raw), raw.length + " characters");

// create it (the older conversations left Orbomi after their hour, as in agents.js)
W.forget([a1, a2]);
check("a name is needed", W.create({ conv: a3, name: "  " }).ok === false);
const made = W.create({ conv: a3, name: "Client report", produces: "A two-page report", owner: "Léa", checkedBy: "" }); check("created", made.ok);
check("the conversation belongs to it", W.of(a3).name === "Client report"); let v = W.view().list[0];
check("the owner checks by default", v.checkedBy === "Léa" && v.owner === "Léa"); check("the run of today is counted", v.runs === 1, v.runs + " run");
clock += 6 * DAY; const a5 = talk("Weekly client report for December 21"); check("the next one finds its place", W.of(a5) && W.of(a5).id === made.id && W.view().list[0].runs === 2);
clock += 60000; W.touch({ id: a5, src: "claude", project: "client-atlas", title: "Weekly client report for December 21", t: clock, state: "run" }, "run"); check("running shows", W.view().list[0].running);
clock += 60000; W.touch({ id: a5, src: "claude", project: "client-atlas", title: "Weekly client report for December 21", t: clock, state: "done" }, "done"); check("a second question in the same conversation is the same result", W.view().list[0].runs === 2);
check("not this one", W.detach(a5) && !W.of(a5) && W.view().list[0].runs === 1);
W.touch({ id: a5, src: "claude", project: "client-atlas", title: "Weekly client report for December 21", t: clock, state: "done" }, "seen"); check("taken out: not proposed as another workflow", !W.of(a5));
raw = disk(); check("only the names given are in the file", /Client report/.test(raw) && !/weekly|login/i.test(raw));

// signed: opened first, then checked, fixed or tossed
clock += DAY; const v1 = talk("Weekly client report, 28 December"); let r1 = W.of(v1).r;
check("a finished run waits for a word", r1 && !r1.open && !r1.v && W.view().todo.some((x) => x.id === r1.id && x.name === "Client report"));
check("not opened: no verdict", W.verdict(r1.id, "ok").ok === false && !W.of(v1).r.v);
check("opened: the question names the workflow", (W.opened(v1) || {}).name === "Client report" && W.of(v1).r.open);
check("an unknown verdict is refused", W.verdict(r1.id, "great").ok === false);
check("checked", W.verdict(r1.id, "ok").ok && W.of(v1).r.v === "ok" && !W.view().todo.some((x) => x.id === r1.id) && W.opened(v1) === null);
check("changed to fixed: one result, one verdict", W.verdict(r1.id, "fix").ok && W.view().list[0].n.fix === 1 && W.view().list[0].n.ok === 0);
{ const n = W.view().list[0].runs, c = { id: v1, src: "claude", project: "client-atlas", title: "Weekly client report, 28 December" };
  clock += 30000; W.touch({ ...c, t: clock, state: "done" }, "done"); check("the end of a turn told twice changes nothing", W.view().list[0].runs === n && W.of(v1).r.v === "fix");
  clock += 60000; W.touch({ ...c, t: clock, state: "run" }, "run"); clock += 60000; W.touch({ ...c, t: clock, state: "done" }, "done"); r1 = W.of(v1).r;
  check("a new question after the verdict is a new result", W.view().list[0].runs === n + 1 && !r1.v && !r1.open);
  W.opened(v1); clock += 60000; W.touch({ ...c, t: clock, state: "run" }, "run"); clock += 60000; W.touch({ ...c, t: clock, state: "done" }, "done");
  check("another turn before the verdict: to open again", W.of(v1).r.id === r1.id && !W.of(v1).r.open); }
{ const c = { id: "grok:abc", src: "grok", project: "", title: "Weekly sales summary", t: clock, state: "done", url: "https://grok.com/c/abc" }; W.touch(c, "done");
  const m = W.create({ conv: c.id, name: "Sales summary" }); check("a chat becomes a workflow by hand", m.ok); const id = W.of(c.id).r.id;
  W.forget([c.id]); check("its conversation left: still a way to open it", W.refOf(id).ref.url === c.url && W.refOf(id).conv === null);
  check("opened from the list, then tossed", W.openedResult(id).name === "Sales summary" && W.verdict(id, "toss").ok); check("signed: the way back is forgotten", !W.refOf(id).ref && !/grok\.com/.test(disk()));
  const c2 = { ...c, id: "grok:def", t: (clock += DAY), url: "https://grok.com/c/def" }; W.touch(c2, "done"); const id2 = W.of(c2.id).r.id; W.forget([c2.id]); clock += 8 * DAY; W = (W.flush(), make());
  check("a week without a word: no longer asked, address gone", !W.view().todo.some((x) => x.id === id2) && !/grok\.com/.test(disk())); W.remove(m.id); }
{ const c = { id: "claude:seen", src: "claude", project: "client-atlas", title: "Weekly client report again", t: clock, state: "done", sid: "s" }; W.touch({ ...c, state: "run" }, "run"); W.touch(c, "seen"); check("in front of them when it ended: counts as opened", W.of(c.id).r.open); }

// no thanks
for (let i = 0; i < 3; i++) { clock += DAY; seq++; talk("Translate the newsletter"); } const n3 = "claude:s" + seq; check("another habit is proposed", W.of(n3) && W.of(n3).sug === 3);
W.decline(n3); check("no thanks: gone", !W.of(n3)); clock += DAY; const n4 = talk("Translate the newsletter again"); check("no thanks: never proposed again for that one", !W.of(n4));

// commands: three runs the same day are one day
for (let i = 0; i < 4; i++) command("deploy", "done"); check("four runs in a day are not a habit", !W.of("run-" + seq));
clock += DAY; command("deploy", "done"); clock += DAY; const d3 = command("deploy", "err"); check("three days: proposed", W.of(d3) && W.of(d3).sug === 3);

// failed, repaired, failed again
{ const m = W.create({ conv: d3, name: "Deploy the shop" }), wf = () => W.view().list.find((x) => x.id === m.id); check("a command becomes a workflow", m.ok);
  command("deploy", "err"); const t0 = clock; check("failing: since when", wf().down === t0 && !wf().ask); clock += 20 * 60000; command("deploy", "err"); check("failing twice: still since the first time", wf().down === t0);
  clock += 5 * 60000; command("deploy", "done"); check("works again: asked once, with how long it lasted", fixed.length === 1 && fixed[0].name === "Deploy the shop" && fixed[0].down === clock - t0 && !!wf().ask, fixed[0] && Math.round(fixed[0].down / 60000) + " min");
  clock += 60000; command("deploy", "done"); check("working still: not asked again", fixed.length === 1);
  check("an empty line is refused, a long one is cut", !W.fix(m.id, " ").ok && W.fix(m.id, "Renewed the API key " + "x".repeat(200)).ok && wf().fix.text.length === 120); check("who wrote it", wf().fix.by === "Léa" && !wf().ask);
  clock += 9 * DAY; const e2 = command("deploy", "err"), o = W.of(e2); check("it fails again: the line comes back, with the time it took", o.fix && o.fix.text.startsWith("Renewed the API key") && o.fix.down === fixed[0].down, o.fix && o.fix.by);
  clock += 60000; const g = command("deploy", "done"); check("repaired: asked again, the line leaves the run", fixed.length === 2 && !W.of(g).fix); check("ignored", W.skipFix(m.id) && !wf().ask && wf().fix.text.startsWith("Renewed"));
  clock += 60000; command("deploy", "done"); check("ignored: not asked until it fails again", fixed.length === 2); clock += 60000; command("deploy", "err"); clock += 60000; command("deploy", "done"); check("it failed again: asked again", fixed.length === 3);
  check("each run of a command counts", wf().runs === wf().results.length && wf().results.filter((r) => r.st === "err").length >= 4, wf().runs); check("a command is never signed", !W.view().todo.some((x) => x.w === m.id)); W.remove(m.id); }

// a new chat gets its address after its first answer
const tmp = "chatgpt:new-1"; W.touch({ id: tmp, src: "chatgpt", project: "", title: "Meeting summary board", t: clock, state: "done" }, "done"); W.rename(tmp, "chatgpt:abc");
W.touch({ id: "chatgpt:abc", src: "chatgpt", project: "", title: "Meeting summary board", t: clock, state: "done" }, "seen"); W.flush();
check("a chat that gets its address counts once", W._data().seen.filter((s) => s.src === "chatgpt").length === 1);

// closing and starting again, a broken file, a month later
const had = JSON.stringify(W.view()); W.flush(); W = make(); v = W.view().list; check("kept after a restart, verdicts too", v.length === 1 && v[0].name === "Client report" && v[0].n.fix === 1 && JSON.stringify(W.view()) === had);
clock += 40 * DAY; W = make(); check("a month later the old requests are forgotten", W._data().seen.length === 0 && W.view().list.length === 1);
check("remove it", W.remove(made.id) && !W.view().list.length);
W.flush(); fs.writeFileSync(path.join(dir, "workflows.json"), "{ broken"); W = make();
check("a broken file is kept aside, Orbomi goes on", W.view().list.length === 0 && fs.existsSync(path.join(dir, "workflows.json.damaged")));
process.exit(T.end());
