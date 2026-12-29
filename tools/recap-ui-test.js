// A focus in the real app: only a question gets through, the rest is in the recap when it ends.   node tools/recap-ui-test.js [folder for the pictures]
// Test data only (tools/app-rig.js). Needs Playwright (NODE_PATH).
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js"), T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-recap-ui-"); fs.mkdirSync(OUT, { recursive: true });
let A = null;
(async () => {
  A = await rig.start({ out: OUT, name: "recap", port: 47877 }); const M = (f, a) => A.mascot.evaluate(f, a);
  const q = () => M(() => window.__orbomiTest.queue()), rc = () => M(() => window.__orbomiTest.recap()), shown = () => M(() => { const b = document.querySelector("#bubble"); return b.classList.contains("out") ? "" : b.querySelector(".txt").textContent; });
  const H = (ev, sid, dir, more) => A.post("/hook/claude", Object.assign({ hook_event_name: ev, session_id: sid, cwd: "C:\\work\\" + dir }, more));
  const ask = (sid, dir, command) => { const o = { v: null }; fetch("http://127.0.0.1:47877/hook/claude-perm", { method: "POST", headers: { "Content-Type": "application/json", "X-Orbomi-Token": JSON.parse(fs.readFileSync(path.join(A.data, "agent.json"), "utf8")).token }, body: JSON.stringify({ hook_event_name: "PermissionRequest", session_id: sid, cwd: "C:\\work\\" + dir, tool_name: "Bash", tool_input: { command } }) }).then(async (r) => { o.v = r.status === 200 ? (await r.json()).hookSpecificOutput.decision.behavior : r.status; }).catch(() => { o.v = "gone"; }); return o; };
  const fits = (sel) => M((s) => { const c = document.querySelector(s), r = c.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && [...c.querySelectorAll("b,small,button,p")].filter((x) => x.offsetParent && !x.closest("ul")).every((x) => { const z = x.getBoundingClientRect(); return z.right <= r.right + 1 && z.bottom <= r.bottom + 1; }) && [...c.querySelectorAll("li *")].every((x) => { const z = x.getBoundingClientRect(); return z.right <= r.right + 1; }); }, sel);
  await sleep(2500); await M(() => { window.__orbomiTest.qReset(); window.__orbomiTest.startFocus(25); }); await sleep(3400);

  await A.run("s1", "shop", "Fix the cart total"); await A.run("s1", "shop", "And the tests"); await A.post("/event", { id: "r1", kind: "run", agent: "deploy", project: "C:\\work\\site", state: "run" }); await A.post("/event", { id: "r1", kind: "run", agent: "deploy", project: "C:\\work\\site", state: "err" });
  await A.app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => /index\.html/.test(x.webContents.getURL())); w.webContents.send("command", { type: "mail", m: { from: "Lina", subject: "Signed quote", url: "", kind: "google" }, more: 2 }); });
  await H("UserPromptSubmit", "s9", "tools", { prompt: "Update the icons" }); await H("Notification", "s9", "tools", { notification_type: "auth_success", message: "Signed in" }); await sleep(700);
  check("a finished turn, a failure, emails, a sign-in: not a word", (await shown()) === "", await shown()); let r = await rc(); check("they are kept", r.rows.length === 3, r.line);
  await H("UserPromptSubmit", "s2", "api", { prompt: "Clean the logs" }); const p1 = ask("s2", "api", "rm -r logs"); await sleep(250); const p2 = ask("s2", "api", "npm publish"); await sleep(900);
  check("a question gets through at once", /wants to run “rm -r logs”/.test(await shown()), await shown()); await A.shot("1-question", A.mascot);
  await A.mascot.click("#bub-act"); await until(() => p1.v); check("Allow once answers the one in the bubble only", p1.v === "allow" && p2.v === null);
  check("then the second one", !!(await until(async () => /npm publish/.test(await shown()), 5000)), await shown()); await A.mascot.click("#bub-alt"); await until(() => p2.v); check("Deny answers the second", p2.v === "deny");
  await sleep(2900); await M(() => window.__orbomiTest.bar(true)); await sleep(900); await M(() => window.__orbomiTest.card("focus")); await sleep(500);
  check("the focus card counts them", (await A.mascot.textContent("#f-kept")) === "3 kept for the end", await A.mascot.textContent("#f-kept")); await A.shot("2-focus-card", A.mascot);

  await M(() => window.__orbomiTest.age(20 * 60000)); await A.mascot.click("#fstop"); await sleep(800); r = await rc();        // twenty minutes later: they used to be gone after 90 seconds
  check("stopped from the card: the recap takes its place, nothing lost", r.card === "recap" && r.rows.length === 4, JSON.stringify(r.rows.map((x) => x.kind + ":" + x.n))); check("two turns, three emails", r.rows.find((x) => x.kind === "done").n === 2 && r.rows.find((x) => x.kind === "mail").n === 3); check("each with its reason", r.rows.every((x) => /^(Kept|Came through)/.test(x.why)));
  check("the card fits in the window", await fits("#card-recap")); await A.shot("3-recap", A.mascot);
  await A.mascot.locator("#rc-list .rc", { hasText: "shop" }).locator("button").click(); await sleep(700); check("Open goes back to the conversation", !(await rc()).rows.some((x) => x.kind === "done")); 
  await M(() => window.__orbomiTest.bar(false)); await sleep(700); let k = await M(() => window.__orbomiTest.keys()); check("the quick keys offer it", k.some((x) => /See the recap/.test(x)), k.join(" | ")); await A.shot("4-keys", A.mascot); await M(() => window.__orbomiTest.keyPress("r")); await sleep(1700); check("R opens it", (await rc()).card === "recap");
  await A.mascot.click("#rc-clear"); await sleep(800); check("Clear empties it and closes the card", !(await rc()).on && !(await rc()).card);

  await M(() => { window.__orbomiTest.qReset(); window.__orbomiTest.startFocus(25); }); await sleep(3400); await A.run("s3", "docs", "Write the guide"); const p3 = ask("s4", "db", "drop table"); await sleep(700); await M(() => window.__orbomiTest.expire()); await M(() => window.__orbomiTest.finishNow()); await sleep(900);
  const b = await shown(); check("the end of a focus says it in one bubble", /Kept for you: 1 agent still needs you, 1 agent finished\./.test(b), b || JSON.stringify([await q(), await rc()])); check("the bubble fits", await M(() => { const x = document.querySelector("#bubble").getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth && x.top >= 0; })); await A.shot("5-end", A.mascot);
  await A.mascot.click("#bub-act"); await sleep(1700); r = await rc(); check("the open question is first", r.card === "recap" && r.rows[0].open && r.rows[0].kind === "wait"); check("the card fits again", await fits("#card-recap")); await A.shot("6-recap-open", A.mascot); check("reading the recap answered nothing", p3.v === null);
  await M(() => window.__orbomiTest.age(61 * 60000)); check("an hour later it is gone", !(await rc()).on); await M(() => window.__orbomiTest.bar(false)); await sleep(700);

  await M(() => { window.__orbomiTest.qReset(); window.__orbomiTest.startFocus(25); }); await sleep(600); await M(() => window.__orbomiTest.stopNow()); await sleep(900); check("nothing kept: nothing said", !/Kept for you/.test(await shown()) && !(await rc()).on, await shown());
  await H("UserPromptSubmit", "s5", "web", { prompt: "Try the menu" }); await H("Notification", "s5", "web", { notification_type: "idle_prompt", message: "Claude is waiting for your input" }); check("no end reported: she says so", !!(await until(async () => /stopped without a result/.test(await shown()), 6000)), await shown());
  await A.go("agents"); await A.hub.click('[data-cvv="board"]'); await sleep(400); check("the board has its Unknown column", (await A.hub.locator(".bcol.st-idle .cvc").count()) === 1 && /Unknown/.test(await A.hub.textContent(".bcol.st-idle h3"))); check("nothing wider than the page", (await A.wide()) <= 0); await A.shot("8-board");
  const disk = fs.readdirSync(A.data).filter((f) => /\.json$/.test(f)).map((f) => fs.readFileSync(path.join(A.data, f), "utf8")).join(""); check("the recap is never written", !/Kept:|Came through/.test(disk)); check("no error in the pages", !A.errors.length, A.errors.join(" | "));
  await A.stop(); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); if (A) A.stop().finally(() => process.exit(1)); else process.exit(1); });
