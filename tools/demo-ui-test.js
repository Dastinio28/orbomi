// The demo company, as its head and as an employee: every page a client is shown.   node tools/demo-ui-test.js [folder for the pictures]
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js"), { build } = require("../demo.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-demo-ui-"); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const [A, B] = await Promise.all([rig.start({ out: OUT, name: "ceo", port: 47892, demo: "ceo" }), rig.start({ out: OUT, name: "employee", port: 47891, demo: "employee" })]);
  const D = build(), names = D.members.map((m) => m.name), dark = async (X, on) => { await X.hub.evaluate((d) => document.documentElement.classList.toggle("dark", d), on); await sleep(250); };

  /* ---- the company ---- */
  for (const [X, who] of [[A, "Claire Fontaine"], [B, "Nadia Karim"]]) {
    await X.go("company"); const n = await X.hub.locator("#co-list b").allTextContents(); check(who + ": 12 people, by name", n.length === 12 && n.map((s) => s.replace(" (you)", "")).join() === names.join());
    check(who + ": told it is a demo", await X.hub.isVisible("#co-demo")); check(who + ": nothing too wide", (await X.wide()) <= 0);
  }
  check("only the leadership changes roles", (await A.hub.locator("#co-list select").count()) === 24 && !(await B.hub.locator("#co-list select").count()));
  await A.shot("company-ceo"); await B.shot("company-employee"); await dark(A, true); await A.shot("company-ceo-dark"); await dark(A, false);
  { const all = await A.hub.evaluate(() => window.orbomi.companyPeople(true)), own = await B.hub.evaluate(() => window.orbomi.companyPeople(true));
    check("the leadership receives everyone's results, an employee their own", all.length === 12 && all.every((m) => m.work && m.work.res.length) && own.length === 1 && own[0].name === "Nadia Karim");
    check("eight workflows", new Set(all.flatMap((m) => m.work.wf.map((w) => w.name))).size === 8); }
  await A.hub.fill("#co-who", "Someone"); await A.hub.click("#co-inv button"); check("an invitation leads nowhere here", /^demo-/.test(await until(() => A.hub.inputValue("#co-made-c"))));

  /* ---- the employee's own workflows, as in the real app ---- */
  await B.go("agents"); await sleep(300); await B.shot("agents-employee"); await B.hub.click('[data-cvv="workflows"]'); await sleep(300); await B.shot("workflows-employee");
  check("her two workflows, two results to sign", (await B.hub.locator("#cv-wfs .wfr").count()) === 2 && (await B.hub.locator(".wf-todo li").count()) === 2);
  { const li = B.hub.locator(".wf-todo li", { hasText: "Support answers" }); await li.locator(".btn", { hasText: "Open" }).click(); await until(async () => (await li.locator('.vd-b[data-v="ok"]:not(:disabled)').count()) === 1); await li.locator('.vd-b[data-v="ok"]').click(); check("signed in the demo as in the real app, nothing opened", (await until(async () => (await B.hub.locator(".wf-todo li").count()) === 1)) === true && !(await B.opened()).length); }
  await B.hub.click('[data-cvv="board"]'); await B.hub.evaluate(() => { for (const c of window.OrbomiHub.convs()) window.orbomi.convRemove(c.id); }); await until(() => B.hub.evaluate(() => !window.OrbomiHub.convs().length)); await sleep(300);
  check("no conversation left: the workflows stay one click away", await B.hub.isVisible('[data-cvv="workflows"]')); await B.shot("agents-none"); await B.hub.click('[data-cvv="workflows"]'); await sleep(200); check("and open", (await B.hub.locator("#cv-wfs .wfr").count()) === 2);
  await B.go("tasks"); await sleep(200); check("her two commitments", (await B.hub.locator("#cm-list li[data-id] b").allTextContents()).join() === "Client onboarding pack,Support answers, holiday backlog"); await B.shot("week-employee"); check("nothing too wide", (await B.wide()) <= 0);
  // MORE

  check("no error in the pages", !A.errors.length && !B.errors.length, A.errors.concat(B.errors).join(" | "));
  await Promise.all([A.stop(), B.stop()]); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
