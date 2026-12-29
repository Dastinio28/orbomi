// Two people on two PCs: one starts a company and invites, the other joins and signs a result.   node tools/company-ui-test.js [folder for the pictures]
// The real app against the Firebase emulators (tools/emulators.js), test data only.
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js"), { emulators } = require("./emulators.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-company-ui-"); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const E = await emulators(), env = { ORBOMI_EMU: E.env };
  const [A, B] = await Promise.all([rig.start({ out: OUT, name: "ceo", port: 47894, env }), rig.start({ out: OUT, name: "nadia", port: 47893, env })]);
  const co = (X) => X.hub.evaluate(() => window.__hubTest.company());
  await A.go("company"); check("the page is there", await A.hub.isVisible("#co-out"));
  await A.hub.click("#co-new button"); await until(async () => (await A.hub.textContent("#co-err")) !== ""); check("two names are needed", /name/.test(await A.hub.textContent("#co-err")));
  await A.hub.fill("#co-name", "Harborline"); await A.hub.fill("#co-me", "Claire Fontaine"); await A.shot("1-start"); await A.hub.press("#co-me", "Enter");
  let c = await until(async () => { const x = await co(A); return x && x.me ? x : null; }, 15000); check("started from the keyboard", c && c.name === "Harborline" && c.me.role === "leadership", c && c.me.name);
  await A.hub.fill("#co-who", "Nadia Karim"); await A.hub.click("#co-inv button"); const code = await until(() => A.hub.inputValue("#co-made-c"), 10000); check("an invitation to copy", /^\w{4}(-\w{4}){10}$/.test(code), code); await A.shot("2-invited");

  await B.go("company"); await B.hub.fill("#co-code", code); await B.hub.click("#co-join button"); c = await until(async () => { const x = await co(B); return x && x.me ? x : null; }, 15000);
  check("Nadia joins under her name", c && c.me.name === "Nadia Karim" && c.me.role === "employee"); check("she can't invite or change a role", !(await B.hub.isVisible("#co-inv")) && !(await B.hub.locator("#co-list select").count())); await B.shot("3-joined");

  /* ---- one result, signed on her PC, read on the other ---- */
  await B.go("agents"); await B.run("11111111-1111-4111-8111-111111111111", "C:\\clients\\client-atlas", "Weekly client report, 14 December"); await sleep(500);
  await B.hub.locator("#cv-sheet .btn", { hasText: "Make it a workflow" }).click(); await sleep(300); await B.hub.fill("#wf-name", "Client report"); await B.hub.click("#wf-go"); await sleep(500);
  await B.hub.click('[data-cvv="board"]'); await sleep(300); await B.hub.click("#cv-sheet .sh-open"); await until(async () => (await B.hub.locator('#cv-sheet .vd-b[data-v="fix"]:not(:disabled)').count()) === 1); await B.hub.click('#cv-sheet .vd-b[data-v="fix"]'); await sleep(1500);
  const seen = await until(async () => { const L = await A.hub.evaluate(() => window.orbomi.companyPeople(true)); const n = L.find((m) => m.name === "Nadia Karim"); return n && n.work && n.work.res.length ? n : null; }, 12000, 500);
  check("the leadership reads it: the name of the workflow, Fixed, when", seen && seen.work.wf[0].name === "Client report" && seen.work.res[0].v === "fix", seen && JSON.stringify(seen.work));
  check("nothing else left her PC", seen && Object.keys(seen.work).join() === "v,t,wf,res,com" && Object.keys(seen.work.wf[0]).join() === "id,name" && Object.keys(seen.work.res[0]).join() === "w,t,v,vt" && !/atlas|weekly|december|claude|1111/i.test(JSON.stringify(seen.work)));
  await B.go("company"); await B.hub.click(".co-raw summary"); await sleep(400); check("she can read exactly that", /"name": "Client report"/.test(await B.hub.textContent("#co-raw")) && /"v": "fix"/.test(await B.hub.textContent("#co-raw"))); await B.shot("4-shared");
  check("she reads herself only", (await B.hub.evaluate(() => window.orbomi.companyPeople(true))).map((m) => m.name).join() === "Nadia Karim");

  /* ---- a commitment: a box filled there is filled here; a decision asked there is heard here ---- */
  const core = require("../renderer/work-core.js"), wf = (await B.hub.evaluate(() => window.orbomi.workGet())).list[0].id;
  const id = (await B.hub.evaluate((a) => window.orbomi.workCommit({ title: "Client reports", n: 2, wfs: [a[0]], due: a[1] }), [wf, core.friday(core.day(Date.now()))])).id;
  await B.run("22222222-2222-4222-8222-222222222222", "C:\\clients\\client-atlas", "Weekly client report, 21 December"); await sleep(300); await B.go("agents"); await B.hub.click('[data-cvv="workflows"]'); await sleep(200);
  { const li = B.hub.locator(".wf-todo li").first(); await li.locator(".btn", { hasText: "Open" }).click(); await until(async () => (await li.locator('.vd-b[data-v="ok"]:not(:disabled)').count()) === 1); await li.locator('.vd-b[data-v="ok"]').click(); }
  await B.go("tasks"); await B.hub.locator("#cm-list .btn", { hasText: "I'm stuck" }).click(); check("she knows who will read her line", /The leadership reads this line/.test(await B.hub.textContent(".cm-stuck .who"))); await B.hub.fill(".cm-stuck .tx", "Which template do we keep?"); await B.hub.check(".cm-stuck .ck input"); await B.hub.click(".cm-stuck button[type=submit]"); await sleep(1200);
  { const n = await until(async () => { const x = (await A.hub.evaluate(() => window.orbomi.companyPeople(true))).find((m) => m.name === "Nadia Karim"), k = x && x.work && (x.work.com || [])[0]; return k && k.said.length && core.filled(x.work, k).length ? { k, w: x.work } : null; }, 12000, 500); check("one box of two on both sides", n && core.filled(n.w, n.k).length === 1 && (await B.hub.evaluate(() => window.__hubTest.week().commits[0].made)) === 1 && n.k.id === id); check("her line too", n && core.asking(n.k).text === "Which template do we keep?"); }
  { const b = await until(() => A.mascot.evaluate(() => { const x = document.querySelector("#bub-t") || document.querySelector("#bubble") || document.body; const t = x.textContent; return /needs a decision/.test(t) ? t : ""; }), 9000); check("the leadership hears it from Orbomi", /Nadia Karim needs a decision on “Client reports”/.test(b), b); await A.shot("6-bubble", A.mascot); }
  await A.go("home"); check("and reads it on Today", (await until(async () => (await A.hub.evaluate(() => window.__hubTest.brief())).top[0] === "Nadia Karim needs a decision on “Client reports”: “Which template do we keep?”", 8000)) === true); await A.shot("7-brief");
  await B.go("people"); check("she knows who reads her context", /The leadership reads it as you wrote it/.test(await B.hub.textContent("#pp-ctx-r"))); await B.hub.fill("#pp-ctx-i", "Off on Fridays this month."); await B.hub.click("#pp-ctx-f button"); await sleep(1200); await A.hub.evaluate(() => window.orbomi.companyPeople(true)); await A.go("home"); await A.hub.locator("#bf-list summary").first().click(); await A.hub.locator("#bf-list .link", { hasText: "Nadia Karim's month" }).click(); await sleep(500);
  { const x = await until(async () => { const y = await A.hub.evaluate(() => window.__hubTest.people()); return y.ctx ? y : null; }, 9000), y = await B.hub.evaluate(() => window.__hubTest.people()); check("her context reaches the leadership, on the same page as hers", x && x.ctx === "Off on Fridays this month." && x.title === "Nadia Karim" && x.all === y.all, x && x.facts.join(" | ")); await A.shot("8-month"); }

  /* ---- a role changes, someone is removed ---- */
  await A.go("company"); await until(async () => (await A.hub.locator("#co-list li").count()) === 2); await A.hub.locator('#co-list select[aria-label="Role of Nadia Karim"]').selectOption("manager"); await until(async () => (await co(A)).members.some((m) => m.name === "Nadia Karim" && m.role === "manager"), 8000);
  check("a role changes from the list", (await co(A)).members.some((m) => m.name === "Nadia Karim" && m.role === "manager")); await sleep(300); check("nothing wider than the page", (await A.wide()) <= 0 && (await B.wide()) <= 0); await A.shot("5-people");
  const rm = A.hub.locator("#co-list li .link", { hasText: "Remove" }); await rm.click(); await sleep(100); await A.hub.locator("#co-list li .link").click(); await until(async () => (await co(A)).members.length === 1, 8000); check("removed, after a second click", (await co(A)).members.length === 1);
  await B.hub.evaluate(() => window.orbomi.companyPeople(true)); check("her Orbomi goes back to her alone", (await until(async () => { const x = await co(B); return !x || !x.me; }, 8000)) === true);
  check("no error in the pages", !A.errors.length && !B.errors.length, A.errors.concat(B.errors).join(" | "));
  const f = JSON.stringify(A.store().company || {}); check("the key of the account is not in clear on the disk", /"key":"enc:/.test(f)); await Promise.all([A.stop(), B.stop()]);
  E.stop(); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
