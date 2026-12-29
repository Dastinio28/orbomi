// Workflows in the real app, with real clicks and the real Claude Code hook door.   node tools/work-ui-test.js [folder for the pictures]
// Test data only (tools/app-rig.js). Needs Playwright (NODE_PATH).
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-work-ui-"); fs.mkdirSync(OUT, { recursive: true });
const ATLAS = "C:\\clients\\client-atlas";
(async () => {
  let A = await rig.start({ out: OUT, name: "work" });
  const t = (f, ...a) => A.hub.evaluate(f, ...a), W = () => t(() => window.__hubTest.work());
  await A.go("agents");

  /* ---- 1. spotted on the third request ---- */
  await A.run("s1", ATLAS, "Weekly client report, 14 December"); await A.run("s2", ATLAS, "Weekly client report 21 December");
  check("twice: nothing proposed", !(await W()).sug);
  await A.run("s3", ATLAS, "Weekly client report for December 28");
  const sug = await until(async () => (await W()).sug); check("third time: Orbomi proposes it above the board", /came back 3 times in 30 days/.test(sug), sug);
  // finished agents speak first; "+N" brings the next word
  const bub = await until(() => A.mascot.evaluate(() => { const b = document.querySelector("#bubble"), m = document.querySelector("#bub-more"); if (!b.classList.contains("out") && /came back 3 times/.test(b.textContent)) return b.querySelector(".txt").textContent; if (!m.hidden) m.click(); return ""; }), 9000, 400);
  check("she says it once on the desktop", !!bub, bub); await A.shot("1-proposed"); await A.shot("1-bubble", A.mascot);
  await A.hub.click("#wf-sug .btn.primary"); await sleep(500);
  check("the form opens with the title as a name", (await A.hub.inputValue("#wf-name")).startsWith("Weekly client report"));
  await A.hub.fill("#wf-name", ""); await A.hub.click("#wf-go"); check("no name: the form stays", await A.hub.isVisible("#wf-new"));
  await A.hub.fill("#wf-name", "Client report"); await A.hub.fill("#wf-out", "A two-page report"); await A.hub.fill("#wf-owner", "Léa Martin"); await A.shot("2-form"); await A.hub.click("#wf-go"); await sleep(700);
  let w = await W(); check("created, shown in the Workflows tab", w.showing && w.rows.join() === "Client report", w.rows.join()); check("the three conversations of the hour are its runs", w.list[0] && w.list[0].runs === 3, w.list[0] && w.list[0].runs);
  check("the owner checks by default", w.list[0].checkedBy === "Léa Martin"); await A.shot("3-workflows");
  await A.run("s4", ATLAS, "Weekly client report, 4 January"); w = await until(async () => { const x = await W(); return x.list[0].runs === 4 ? x : null; }); check("the next one is recognised on its own", !!w);

  /* ---- the sheet: fields saved, "not this one" ---- */
  await A.hub.fill("#wfe-produces", "A report the client signs"); await A.hub.press("#wfe-produces", "Enter"); await until(async () => (await W()).list[0].produces === "A report the client signs");
  check("a field changed in the sheet is kept", (await W()).list[0].produces === "A report the client signs");
  await A.hub.click('[data-cvv="board"]'); await sleep(300); await A.hub.click('.cvc[data-id="claude:s4"]'); await sleep(300);
  check("a conversation says which workflow it belongs to", /Run of\s*Client report/.test(await A.hub.textContent("#cv-sheet .wf-tag"))); await A.shot("4-sheet");
  await A.hub.click("#cv-sheet .wf-tag .soft"); await sleep(500); check("not this one: taken out", (await W()).list[0].runs === 3 && !(await A.hub.locator("#cv-sheet .wf-tag").count()));

  /* ---- no thanks, never again ---- */
  for (const i of [1, 2, 3]) await A.run("n" + i, "C:\\clients\\news", "Translate the newsletter");
  await until(async () => /newsletter/.test((await W()).sug)); await A.hub.click("#wf-sug .btn.ghost"); await sleep(500); check("no thanks: gone", !(await W()).sug);
  await A.run("n4", "C:\\clients\\news", "Translate the newsletter again"); await sleep(600); check("no thanks: not proposed again for that one", !(await W()).sug);

  /* ---- keyboard, widths, night ---- */
  await A.hub.click('.cvc[data-id="claude:n4"]'); await A.hub.locator("#cv-sheet .btn", { hasText: "Make it a workflow" }).focus(); await A.hub.keyboard.press("Enter"); await sleep(500); check("made by hand from the keyboard", await A.hub.isVisible("#wf-new")); await A.hub.keyboard.press("Escape"); await sleep(200); check("Escape closes the form", !(await A.hub.isVisible("#wf-new")));
  await A.hub.click('[data-cvv="workflows"]'); await sleep(300); check("nothing wider than the page", (await A.wide()) <= 0, await A.wide());
  await t(() => window.__hubTest.theme("dark")); await sleep(500); await A.shot("5-night"); await t(() => window.__hubTest.theme("light"));

  /* ---- what is on the disk, and a restart ---- */
  await sleep(900); const raw = fs.readFileSync(path.join(A.data, "workflows.json"), "utf8");
  check("workflows.json holds no text of a conversation", !/weekly|december|newsletter|translate/i.test(raw), raw.length + " characters");
  check("no error in the pages", !A.errors.length, A.errors.join(" | ")); await A.stop();
  A = await rig.start({ out: OUT, again: A.base }); await A.go("workflows"); w = await A.hub.evaluate(() => window.__hubTest.work());
  check("there after a restart", w.rows.join() === "Client report" && w.list[0].runs === 3, w.rows.join() + " " + (w.list[0] || {}).runs);
  await A.stop(); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
