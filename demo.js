"use strict";
/* The demo: a made-up company of 12 people, 8 workflows and two months of results and commitments, to show Orbomi to a client.
     npm run demo                 as the head of the company (Claire Fontaine)
     npm run demo:employee        as an employee (Nadia Karim)
     Orbomi.exe --demo[=employee] with the installed app
   It runs beside your own Orbomi: its own folder in the temp directory, its data written again at each start, its own port, no shortcut,
   nothing sent anywhere. Everything is played through work.js, the code the real app uses, with a clock moved by hand:
   a figure on the screen can always be counted again from the results below it. */
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { createWork } = require("./work.js"), Core = require("./renderer/work-core.js");
const DAY = 864e5, H = 3600000, MIN = 60000;

const NAME = "Harborline";
// name, role, answers to, workflows (how many a week, share fixed, share tossed)
const PEOPLE = [
  ["claire", "Claire Fontaine", "leadership", "", [["tender", 1, 0.3, 0.1]]],
  ["marcus", "Marcus Reed", "manager", "claire", [["stock", 2, 0.2, 0.05]]],
  ["ines", "Ines Duarte", "manager", "claire", [["report", 2, 0.25, 0.05]]],
  ["nadia", "Nadia Karim", "employee", "ines", [["report", 3, 0.25, 0.05], ["support", 5, 0.2, 0.1]]],
  ["tom", "Tom Becker", "employee", "marcus", [["contract", 3, 0.45, 0.1]]],
  ["yuki", "Yuki Tanaka", "employee", "ines", [["report", 4, 0.15, 0.05]]],
  ["paul", "Paul Lambert", "employee", "marcus", [["delay", 4, 0.1, 0.05], ["stock", 1, 0.2, 0]]],
  ["sofia", "Sofia Rossi", "employee", "ines", [["support", 6, 0.2, 0.1]]],
  ["omar", "Omar Haddad", "employee", "marcus", [["invoice", 5, 0.1, 0.05]]],
  ["emma", "Emma Lindqvist", "employee", "claire", [["job", 2, 0.35, 0.15]]],
  ["victor", "Victor Lopes", "employee", "marcus", [["delay", 3, 0.15, 0.05], ["invoice", 2, 0.1, 0]]],
  ["hannah", "Hannah Weiss", "employee", "ines", [["tender", 2, 0.4, 0.1]]]
];
const FLOWS = {
  report: ["Monthly client report", "claude", "client-reports", "A two-page report per client"],
  support: ["Support answers", "chatgpt", "", "A reply ready to send"],
  contract: ["Contract first draft", "claude", "contracts", "A draft for the lawyer"],
  delay: ["Delivery delay notice", "chatgpt", "", "A message to the client"],
  stock: ["Weekly stock note", "codex", "stock", "One page every Monday"],
  invoice: ["Invoice follow-up", "claudeai", "", "A reminder per late invoice"],
  job: ["Job post draft", "chatgpt", "", "An advert to publish"],
  tender: ["Tender summary", "claudeai", "", "The ten lines that matter"]
};

// always the same company, whatever the day it is shown
function dice(seed) { let a = crypto.createHash("md5").update(seed).digest().readUInt32LE(0); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/* The week under way, written by hand so that the demo always tells the same story: what each one promised and what is already signed.
   title, workflow, results expected (0: checked off by hand), verdicts so far, due (working days from today), said: [line, days it moves, decision?] */
const WEEK = {
  claire: [["Answer the North quay tender", "tender", 0, ["fix"], 3]],
  marcus: [["Stock notes, both warehouses", "stock", 2, ["ok", "ok"], 1]],
  ines: [["Year-end reports, second reading", "report", 4, ["ok", "fix", "ok"], 3]],
  nadia: [["Client onboarding pack", "report", 5, ["ok", "fix"], 2, ["Two templates are ready. Which one do we keep?", 0, true]], ["Support answers, holiday backlog", "support", 12, ["ok", "ok", "fix", "ok", "toss", "ok", "ok", "fix", "ok", "ok"], 4]],
  tom: [["Supplier contracts, first drafts", "contract", 6, ["ok", "fix", "fix", "ok"], 1, ["Waiting for the legal notes", 3, false]]],
  yuki: [["Monthly client reports", "report", 10, ["ok", "ok", "fix", "ok", "ok", "ok", "ok"], 1]],
  paul: [["Delay notices, all carriers", "delay", 5, ["ok", "ok", "ok", "fix", "ok"], 1]],
  sofia: [["Support answers, returns", "support", 15, ["ok", "ok", "ok", "fix", "ok", "toss", "ok", "ok", "ok", "fix", "ok", "ok"], 3]],
  omar: [["Late invoices of the month", "invoice", 8, ["ok", "ok", "ok", "ok", "fix", "ok", "ok", "ok"], 2]],
  emma: [["Two job posts online", "job", 2, ["fix", "ok"], 1]],
  victor: [["Delay notices, north route", "delay", 4, ["ok", "ok", "ok"], 3]],
  hannah: [["Tender summaries, three files", "tender", 3, ["fix", "fix"], 4]]
};
// what three of them want known when their month is read
const CONTEXT = {
  nadia: "The holiday backlog came on top of the reports from mid-month. Support first, reports the week after.",
  tom: "Two suppliers still send the old contract template: those drafts always need fixes.",
  emma: "Off on Fridays since the start of the month."
};
const WAITS = ["Waiting for the client's figures", "The source file came late", "One more round of corrections", "Waiting for a signature"];

/* one person's Orbomi, lived day by day through work.js */
function live(p, at, dir) {
  const [id, name, , , flows] = p, rnd = dice("harborline:" + id), today = midnight(at), key = Core.day(at);
  let clock = today - 60 * DAY, seq = 0;
  const W = createWork({ dir, now: () => clock, me: () => name, memory: true }), made = {};
  const run = (k, t, verdict) => {
    const [title, src, project, produces] = FLOWS[k], c = { id: src + ":" + id + "-" + ++seq, src, project, title, sid: "", cwd: "", url: "", t: (clock = t) };
    W.touch({ ...c, state: "run" }, "run"); clock = t + Math.round((2 + rnd() * 9) * MIN); W.touch({ ...c, t: clock, state: "done" }, "done");
    if (!made[k]) made[k] = W.create({ conv: c.id, name: title, produces, owner: name }).id;
    if (verdict) { clock += Math.round((1 + rnd() * 20) * MIN); W.opened(c.id); W.verdict(W.of(c.id).r.id, verdict); }
    W.forget([c.id]);
  };
  const T = (k, h) => Core.noon(k) + (h - 12) * H, back = (n) => { let d = key; while (n) { d = Core.add(d, -1); if (Core.weekday(d) % 6) n--; } return d; }, fwd = (n) => { let d = key; while (n--) d = Core.nextWork(d); return d; };
  const plan = [], on = (t, f) => plan.push([t, f]), first = back(5);                                 // the week under way starts five working days ago
  const commit = (t, d) => { let c = null; on(t, () => { clock = t; c = W.commit(d()).id; }); return { stuck: (u, s) => on(u, () => { clock = u; W.stuck(c, s); }), drop: (u) => on(u, () => { clock = u; W.drop(c); }) }; };

  // the weeks behind: ordinary days, one promise a week, most of them kept
  let n = 0, wk = Core.monday(Core.add(key, -58)), row = 0;
  for (; Core.add(wk, 9) < first; wk = Core.add(wk, 7), row++) {
    const count = {}, main = flows[row % flows.length][0];
    for (let i = 0; i < 5; i++) for (const [k, week, fix, toss] of flows) for (let j = 0; j < Math.ceil(week / 5); j++) if (rnd() < week / 5 / Math.ceil(week / 5)) { const x = rnd(), v = x < toss ? "toss" : x < toss + fix ? "fix" : "ok"; if (v !== "toss") count[k] = (count[k] || 0) + 1; const t = T(Core.add(wk, i), 9.5 + rnd() * 7); on(t, () => run(k, t, v)); }
    if (!count[main] || !row) continue;
    const x = rnd(), monday = wk, friday = Core.add(wk, 4), slip = x > 0.8, c = commit(T(monday, 9), () => ({ title: FLOWS[main][0] + ", week of " + Core.short(monday), n: count[main] + (slip ? 1 : 0), wfs: [made[main]], due: friday }));
    if (x > 0.97) c.drop(T(Core.add(wk, 3), 17)); else if (slip) { if (x < 0.93) c.stuck(T(Core.add(wk, 3), 16), { text: WAITS[n++ % WAITS.length], due: Core.add(wk, 9) }); const t = T(Core.add(wk, 8), 9.2); on(t, () => run(main, t, "ok")); }
  }
  for (; Core.add(wk, 0) < first; wk = Core.add(wk, 7)) for (let i = 0; i < 5; i++) if (Core.add(wk, i) < first) for (const [k, week] of flows) if (rnd() < week / 5) { const t = T(Core.add(wk, i), 10 + rnd() * 6), v = rnd() < 0.2 ? "fix" : "ok"; on(t, () => run(k, t, v)); }

  // the week under way
  for (const [title, k, want, verdicts, due, said] of WEEK[id] || []) {
    const c = commit(T(first, 9), () => ({ title, n: want, wfs: [made[k]], due: fwd(due) }));
    verdicts.forEach((v, i) => { const t = T(back(5 - Math.floor((i * 5) / verdicts.length)), 9.6 + (i % 4) * 1.7 + rnd()); on(t, () => run(k, t, v)); });
    if (said) c.stuck(T(back(1), 17.5), { text: said[0], due: fwd(due + said[1]), ask: said[2] });
  }
  if (CONTEXT[id]) on(T(back(3), 17), () => { clock = T(back(3), 17); W.context(CONTEXT[id]); });
  plan.sort((x, y) => x[0] - y[0]).forEach((x) => x[1]());
  clock = at; return { W, run, made, set: (t) => { clock = t; }, today, at };
}

// what each one is on right now: two results to sign, one answer on its way
const TALKS = {
  nadia: [["claude", "Monthly client report, Lumen", "client-reports", "done", 14], ["chatgpt", "Support answers, refund", "", "done", 6], ["claudeai", "Questions for the Thursday call", "", "run", 1]],
  claire: [["claudeai", "Tender summary, harbour", "", "done", 9], ["chatgpt", "Agenda of the January meeting", "", "run", 1]]
};
const SRC = { claude: "Claude Code", claudeai: "Claude", chatgpt: "ChatGPT", codex: "Codex" };
const talks = (who, at) => (TALKS[who] || []).map(([src, title, project, state, ago], i) => { const t = at - ago * MIN, t0 = t - 4 * MIN, done = state === "done"; return { id: src + ":demo-" + i, src, name: SRC[src], project, title, state, msg: done ? "finished" : "", t0, t, unread: done, turns: [{ t0, t1: done ? t : 0, steps: 0 }], hist: done ? [["run", t0], ["done", t]] : [["run", t0]], nT: 1, sid: "demo" }; });

function build(at = Date.now()) {
  const dir = path.join(os.tmpdir(), "orbomi-demo-none"), lives = {};
  for (const p of PEOPLE) lives[p[0]] = live(p, at, dir);
  return { name: NAME, lives, members: PEOPLE.map(([uid, name, role, manager]) => ({ uid, name, role, manager })).sort((a, b) => a.name.localeCompare(b.name)) };
}

/* the same doors as company.js, without a server: changes stay in this window */
function demoCompany(who, D) {
  const works = {}; for (const m of D.members) if (m.uid !== who) works[m.uid] = D.lives[m.uid].W.share();
  const me = () => D.members.find((m) => m.uid === who), no = { ok: false, error: "This is the demo: nobody joins or leaves." };
  const mine = () => D.members.filter((x) => x.uid === who || me().role === "leadership" || (me().role === "manager" && x.manager === who));
  return {
    demo: true, create: async () => no, join: async () => no, leave: async () => no, remove: async () => no, refresh: async () => false, push: async () => true,
    invite: async (d) => ({ ok: true, name: d.name, code: "demo-demo-demo-demo-demo-demo-demo-demo-demo-demo-demo" }),
    setMember: async (uid, d) => { const m = D.members.find((x) => x.uid === uid); if (!m || uid === "claire") return { ok: false, error: "Claire Fontaine started the company and stays in the leadership." }; if (d.role) m.role = d.role; if ("manager" in d) m.manager = d.manager === uid ? "" : d.manager; return { ok: true }; },
    pull: async () => Object.fromEntries(mine().filter((m) => m.uid !== who).map((m) => [m.uid, works[m.uid]])),
    view: () => ({ id: "demo", name: D.name, owner: "claire", uid: who, me: me(), members: D.members, mine: mine().map((m) => m.uid) })
  };
}

/* before anything else in main.js: the demo's own folder, ports and settings, so that it never touches the real ones */
let running = null;
function early(argv, env) {
  const a = argv.find((x) => /^--demo(=|$)/.test(x)); if (!a) return null;
  const who = /employee/.test(a) ? "nadia" : "claire", base = path.join(os.tmpdir(), "orbomi-demo-" + who + String(env.ORBOMI_DEMO_TAG || "").replace(/\W/g, "")), data = path.join(base, "data");
  fs.mkdirSync(data, { recursive: true });
  Object.assign(env, { ORBOMI_USERDATA: data, ORBOMI_CLAUDE_DIR: path.join(base, "claude"), ORBOMI_CODEX_DIR: path.join(base, "codex"), ORBOMI_CLI_DIR: path.join(base, "cli"), ORBOMI_AGENT_PORT: env.ORBOMI_AGENT_PORT || "47888" });
  const at = Date.now(), D = build(at), L = D.lives[who];
  fs.writeFileSync(path.join(data, "workflows.json"), JSON.stringify(L.W._data()));
  fs.writeFileSync(path.join(data, "conversations.json"), JSON.stringify(talks(who, at)));
  fs.writeFileSync(path.join(data, "orbomi.json"), JSON.stringify({ onboarded: true, tourDone: true, mode: "individual", tasks: [], settings: { hideInShares: false, theme: "light", wrapAt: "18:30", quiet: false, deskChats: false, agentToast: false, keys: { palette: "", focus: "", task: "", brk: "", sleep: "" } } }));
  running = { who, D }; return running;
}
module.exports = { early, build, demoCompany, running: () => running, PEOPLE, FLOWS, NAME };
