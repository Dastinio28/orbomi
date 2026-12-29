// What the agents really say, and the rules of the recap, without the app.   node tools/recap-test.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const rig = require("./app-rig.js"), RC = require("../renderer/recap.js"), T = rig.checker(), check = T.check, { sleep } = rig;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-recap-"));
Object.assign(process.env, { ORBOMI_AGENT_PORT: "47876", ORBOMI_CLI_DIR: path.join(dir, "cli"), ORBOMI_CLAUDE_DIR: path.join(dir, "claude"), ORBOMI_CODEX_DIR: path.join(dir, "codex") });
const { createAgents } = require("../agents.js");
(async () => {
  const said = [], S = createAgents({ dir, onChange: (_l, c) => { if (c) said.push(c); }, onConv() {}, onExt() {}, extState: () => ({}), permAsk: () => true, permAtAgent: () => false });
  await S.start(); const t = S._test, H = (ev, sid, more) => t.fromClaude(Object.assign({ hook_event_name: ev, session_id: sid, cwd: "C:\\w\\" + sid }, more)), st = (sid) => S.convGet("claude:" + sid);
  const ask = (sid, command, more) => fetch("http://127.0.0.1:47876/hook/claude-perm", { method: "POST", headers: { "Content-Type": "application/json", "X-Orbomi-Token": t.token() }, body: JSON.stringify(Object.assign({ hook_event_name: "PermissionRequest", session_id: sid, cwd: "C:\\w\\" + sid, tool_name: "Bash", tool_input: { command } }, more)) }).then(async (r) => r.status === 200 ? (await r.json()).hookSpecificOutput.decision.behavior : r.status);

  // 1. real signals
  for (const type of ["auth_success", "elicitation_complete", "agent_completed", "quota_auto_resume_fired", "plugin_notification", "something_new"]) { await H("UserPromptSubmit", type); await H("Notification", type, { notification_type: type, message: "Needs permission? no" }); check(type + " is not a question", st(type).state === "run", st(type).state); }
  for (const [type, m] of [["permission_prompt", "x"], ["elicitation_dialog", "x"], ["agent_needs_input", "x"], ["", "Claude needs your permission to use Bash"]]) { const id = "q" + type; await H("UserPromptSubmit", id); await H("Notification", id, { notification_type: type || undefined, message: m }); check((type || "an older version's sentence") + " is one", st(id).state === "wait"); }
  await H("UserPromptSubmit", "esc"); await H("Notification", "esc", { notification_type: "idle_prompt", message: "Claude is waiting for your input" }); check("stopped without an end: unknown, neither done nor a question", st("esc").state === "idle", st("esc").msg);
  await H("PostToolUse", "esc", { tool_name: "Read", tool_input: {} }); check("it moves again: working", st("esc").state === "run");
  t.fromEvent({ id: "x1", agent: "tool", state: "paused?" }); check("a state nobody knows is said unknown", S.list().find((a) => a.id === "x1").state === "idle");
  await H("UserPromptSubmit", "quiet"); await H("UserPromptSubmit", "asks"); await H("Notification", "asks", { notification_type: "permission_prompt" }); for (const id of ["quiet", "asks"]) t.conv("claude:" + id).t -= t.stale + 1000; said.length = 0; t.expire();
  check("15 minutes of silence: unknown, without a word", st("quiet").state === "idle" && said.every((c) => c.quiet), st("quiet").msg); check("a question stays a question", st("asks").state === "wait");

  // 2. every question keeps its place
  await H("UserPromptSubmit", "p", { prompt_id: "A" }); said.length = 0;
  const a1 = ask("p", "one"); await sleep(80); const a2 = ask("p", "two"); await sleep(80); const a3 = ask("p", "three"); await sleep(80);
  check("three questions at once: three kept, one bubble", S.perms().length === 3 && said.length === 1, S.perms().length + ", " + said.length); check("the oldest is shown", st("p").perm.what === "one" && st("p").perm.more === 2);
  await H("PostToolUse", "p", { tool_name: "Read", tool_input: { file_path: "a.js" } }); check("another tool moving on erases nothing", st("p").state === "wait" && S.perms().length === 3);
  const first = st("p").perm.id; check("Allow once answers the first only", S.permDecide(first, "allow") && (await a1) === "allow" && S.perms().length === 2); check("the next one is asked in its turn", st("p").state === "wait" && st("p").perm.what === "two" && said.length === 2 && /two/.test(said[1].msg));
  check("the same answer twice does nothing", S.permDecide(first, "deny") === false && S.perms().length === 2);
  await H("PostToolUse", "p", { tool_name: "Bash", tool_input: { command: "three" } }); check("answered in the terminal: that one leaves, no answer sent", (await a3) === 204 && st("p").perm.what === "two");
  S.permDecide(st("p").perm.id, "deny"); check("the last one denied: it works again", (await a2) === "deny" && st("p").state === "run");
  said.length = 0; await H("Notification", "p", { notification_type: "permission_prompt" }); check("the echo of an answered question is ignored", st("p").state === "run" && !said.length);
  const d1 = ask("p", "same", { tool_use_id: "u1" }); await sleep(60); const d2 = ask("p", "same", { tool_use_id: "u1" }); await sleep(80); check("the same question sent twice counts once", S.perms().length === 1 && (await d1) === 204);
  await H("UserPromptSubmit", "p", { prompt_id: "B" }); await d2; const e1 = ask("p", "new"); await sleep(80); await H("Stop", "p", { prompt_id: "A" }); check("the late end of an older turn doesn't clear the new question", st("p").state === "wait" && S.perms().length === 1);
  await H("Stop", "p", { prompt_id: "B" }); check("the end of this turn does", (await e1) === 204 && st("p").state === "done"); await H("PostToolUse", "p", { tool_name: "Read", tool_input: {} }); check("a tool call received just after the end doesn't start it again", st("p").state === "done");
  S.stop();

  // 3. the recap
  const L = []; RC.add(L, { kind: "done", key: "ag:1", aid: "1", text: "A", t: 10 }); RC.add(L, { kind: "done", key: "ag:1", aid: "1", text: "A", t: 20 }); RC.add(L, { kind: "wait", key: "ag:1", aid: "1", text: "A", t: 15 }); RC.add(L, { kind: "mail", key: "mail", text: "m", t: 5, n: 3 }); RC.add(L, { kind: "err", key: "ag:2", aid: "2", text: "B", t: 7 });
  const live = (s) => () => ({ state: s, seen: false }); let r = RC.rows(L, live("wait"));
  check("two ends of one agent: one row that says 2", r.filter((x) => x.kind === "done").length === 1 && r.find((x) => x.kind === "done").n === 2); check("a question and a result are never merged", r.length === 4); check("the open question comes first", r[0].kind === "wait" && r[0].open);
  check("every row has its reason", r.every((x) => /^(Kept|Came through): /.test(x.why))); check("the line", RC.line(r) === "1 agent still needs you, 1 agent failed, 1 agent finished, 3 emails", RC.line(r));
  r = RC.rows(L, () => ({ state: "done", seen: true })); check("a result opened meanwhile leaves", !r.some((x) => x.kind === "done")); check("an answered question is not open", !r.some((x) => x.open)); for (let i = 0; i < 200; i++) RC.add(L, { kind: "done", key: "k" + i, text: "x", t: i }); check("never more than 60", L.length === 60);
  process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
