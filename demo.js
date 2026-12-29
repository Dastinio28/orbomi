"use strict";
/* The demo: a made-up company of 12 people, 8 workflows and two months of results, to show Orbomi to a client.
     npm run demo                 as the head of the company (Claire Fontaine)
     npm run demo:employee        as an employee (Nadia Karim)
     Orbomi.exe --demo[=employee] with the installed app
   It runs beside your own Orbomi: its own folder in the temp directory, its data written again at each start, its own port, no shortcut,
   nothing sent anywhere. Everything is played through work.js, the code the real app uses, with a clock moved by hand:
   a figure on the screen can always be counted again from the results below it. */
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { createWork } = require("./work.js");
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

/* one person's Orbomi, lived day by day */
function live(p, at, dir) {
  const [id, name, , , flows] = p, rnd = dice("harborline:" + id), today = midnight(at);
  let clock = today - 60 * DAY, seq = 0;
  const W = createWork({ dir, now: () => clock, me: () => name, memory: true }), made = {};
  const run = (k, t, verdict) => {
    const [title, src, project, produces] = FLOWS[k], c = { id: src + ":" + id + "-" + ++seq, src, project, title, sid: "", cwd: "", url: "", t: (clock = t) };
    W.touch({ ...c, state: "run" }, "run"); clock = t + Math.round((2 + rnd() * 9) * MIN); W.touch({ ...c, t: clock, state: "done" }, "done");
    if (!made[k]) made[k] = W.create({ conv: c.id, name: title, produces, owner: name }).id;
    if (verdict) { clock += Math.round((1 + rnd() * 50) * MIN); W.opened(c.id); W.verdict(W.of(c.id).r.id, verdict); }
    W.forget([c.id]);
  };
  const plan = [];
  for (let d = 60; d >= 1; d--) {
    const day = midnight(today - d * DAY + 12 * H), wd = new Date(day).getDay(); if (!wd || wd === 6) continue;
    for (const [k, week, fix, toss] of flows) for (let n = 0; n < Math.ceil(week / 5); n++) if (rnd() < week / 5 / Math.ceil(week / 5)) { const x = rnd(); plan.push([k, day + 9 * H + Math.floor(rnd() * 8 * 60) * MIN, x < toss ? "toss" : x < toss + fix ? "fix" : "ok"]); }
  }
  plan.sort((a, b) => a[1] - b[1]).forEach((x) => run(...x));
  const api = { W, run, made, set: (t) => { clock = t; }, today, at };
  clock = at; return api;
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
