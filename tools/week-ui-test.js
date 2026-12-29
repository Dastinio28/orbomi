// The week's commitments with real clicks: written, filled by signed results, a fourth refused, stuck, the evening wrap-up.   node tools/week-ui-test.js [folder for the pictures]
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js"), K = require("../renderer/work-core.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-week-ui-"); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  let A = await rig.start({ out: OUT, name: "week", port: 47890 }), hub = A.hub; const today = K.day(Date.now()), D = K.noon(today) / 1000 | 0;
  const week = () => hub.evaluate(() => window.__hubTest.week()), li = (t) => hub.locator("#cm-list li[data-id]", { hasText: t });
  await A.go("tasks"); check("nothing promised yet", /Nothing promised/.test(await hub.textContent("#cm-list"))); await hub.click("#cm-add"); check("no workflow: said, and no number asked", /check it off yourself/.test(await hub.textContent("#cm-wfs")) && await hub.isDisabled("#cm-n")); await hub.click("#cm-cancel");

  /* ---- a workflow, then a commitment on it ---- */
  await A.go("agents"); await A.run("11111111-1111-4111-8111-111111111111", "C:\\clients\\atlas", "Monthly client report, Lumen"); await sleep(400);
  await hub.locator("#cv-sheet .btn", { hasText: "Make it a workflow" }).click(); await sleep(300); await hub.fill("#wf-name", "Monthly client report"); await hub.click("#wf-go"); await sleep(500);
  await A.go("tasks"); await hub.click("#cm-add"); check("this Friday is proposed", (await hub.inputValue("#cm-due")) === K.friday(today));
  await hub.click("#cm-new button[type=submit]"); await until(async () => (await hub.textContent("#cm-err")) !== ""); check("a title is needed", /What will be done/.test(await hub.textContent("#cm-err")));
  await hub.fill("#cm-title", "Client reports"); await hub.fill("#cm-n", "3"); await hub.press("#cm-n", "Enter"); await until(async () => /workflow/.test(await hub.textContent("#cm-err"))); check("a number needs its workflow", /pick the workflow/.test(await hub.textContent("#cm-err")));
  await hub.click("#cm-wfs .chip"); await A.shot("1-form"); await hub.click("#cm-new button[type=submit]"); await until(async () => (await week()).commits.length === 1); check("written down", (await week()).rows.join() === "Client reports" && !(await hub.isVisible("#cm-new")));
  check("three empty boxes", (await hub.locator("#cm-list .cm-bx i").count()) === 3 && !(await hub.locator("#cm-list .cm-bx i.on").count()));

  /* ---- a signed result fills a box ---- */
  const sign = async (sid, v) => { await A.go("agents"); await hub.click('[data-cvv="workflows"]'); const row = hub.locator(".wf-todo li").first(); await row.locator(".btn", { hasText: "Open" }).click(); await until(async () => (await row.locator('.vd-b[data-v="' + v + '"]:not(:disabled)').count()) === 1); await row.locator('.vd-b[data-v="' + v + '"]').click(); await sleep(300); };
  await sign("a1", "ok"); check("told where it counts", /1 of 3 on “Client reports”/.test(await hub.textContent("#toast")), await hub.textContent("#toast"));
  await A.run("22222222-2222-4222-8222-222222222222", "C:\\clients\\atlas", "Monthly client report, Marlow"); await sleep(300); await sign("a2", "fix"); await A.go("tasks"); check("Checked and Fixed: two boxes, each with its mark", (await hub.locator("#cm-list .cm-bx i.on").count()) === 2 && (await hub.locator("#cm-list .v-fix").count()) === 1 && /2 of 3/.test(await li("Client reports").textContent()));

  /* ---- three a week ---- */
  const addOne = async (t, due) => { await hub.click("#cm-add"); await hub.fill("#cm-title", t); if (due) await hub.fill("#cm-due", due); await hub.click("#cm-new button[type=submit]"); await sleep(350); };
  await addOne("January plan"); await addOne("Call the three suppliers"); check("three", (await week()).rows.length === 3); await addOne("One more"); check("a fourth is refused, with the reason", /This week already has its three/.test(await hub.textContent("#cm-err")) && (await week()).rows.length === 3, await hub.textContent("#cm-err")); await A.shot("2-refused");
  await hub.fill("#cm-due", K.add(K.friday(today), 7)); await hub.click("#cm-new button[type=submit]"); await sleep(400); check("next week, yes, under Later", (await week()).rows.length === 4 && /Later/.test(await hub.textContent("#cm-list")));

  /* ---- stuck, settled, done by hand ---- */
  await li("January plan").locator(".btn", { hasText: "I'm stuck" }).click(); await hub.locator(".cm-stuck button[type=submit]").click(); await until(async () => (await hub.locator(".cm-stuck .err").textContent()) !== ""); check("one line is needed", /One line/.test(await hub.locator(".cm-stuck .err").textContent()));
  check("alone, nobody else reads it", !(await hub.locator(".cm-stuck .who").count())); await hub.locator(".cm-stuck .tx").fill("Which budget do we use?"); await hub.locator(".cm-stuck .ck input").check(); await A.shot("3-stuck");
  await A.run("33333333-3333-4333-8333-333333333333", "C:\\clients\\atlas", "Monthly client report, Delta"); await sleep(400); check("what is being typed survives an update", (await hub.locator(".cm-stuck .tx").inputValue()) === "Which budget do we use?");
  await hub.locator(".cm-stuck button[type=submit]").click(); await until(async () => (await hub.locator("#cm-list .cm-said").count()) === 1); check("the line stays under it", /Which budget do we use\?”decision asked today/.test(await li("January plan").textContent()), await li("January plan").textContent());
  await li("January plan").locator(".btn", { hasText: "It's settled" }).click(); await until(async () => !(await hub.locator(".btn", { hasText: "It's settled" }).count())); check("settled", true);
  await li("Call the three").locator(".btn", { hasText: /^Done$/ }).click(); await until(async () => /Done today/.test(await li("Call the three").textContent())); check("done by hand", true); await sleep(200); check("nothing too wide", (await A.wide()) <= 0); await A.shot("4-week");
  await li("One more").locator(".link", { hasText: "Remove" }).click(); await until(async () => (await week()).rows.length === 3); check("a slip leaves at once", true);

  /* ---- the evening wrap-up ---- */
  await hub.click("#wrap-now"); await sleep(400); check("still open: two of the three", (await hub.locator("#wrap-week li b").allTextContents()).sort().join() === "Client reports,January plan"); await hub.locator("#wrap-week li", { hasText: "Client reports" }).locator(".btn", { hasText: "I'm stuck" }).click(); await sleep(250); await A.shot("5-wrap");
  check("the button is really clickable", await A.free("#wrap-week .cm-stuck button[type=submit]") && await A.free("#wrap-go")); await hub.locator("#wrap-week .tx").fill("The source file is late"); await hub.locator("#wrap-week input[type=date]").fill(K.add(today, 5)); await hub.locator("#wrap-week button[type=submit]").click(); await until(async () => (await week()).commits.find((c) => c.title === "Client reports").due === K.add(today, 5)); check("said from the wrap-up, its date moved", true);
  await hub.click("#wrap-cancel"); await hub.evaluate(() => document.documentElement.classList.add("dark")); await sleep(300); await A.shot("6-dark"); await sleep(600);
  check("no error in the pages", !A.errors.length, A.errors.join(" | ")); await A.stop();
  A = await rig.start({ out: OUT, port: 47890, again: A.base }); hub = A.hub; await A.go("tasks"); const L = (await week()).commits; check("still there after a restart, boxes counted again", L.length === 3 && L.find((c) => c.title === "Client reports").made === 2); await A.stop();
  console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
