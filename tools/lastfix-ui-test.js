// What fixed it last time, in the real app: a command that fails, works again, fails again.   node tools/lastfix-ui-test.js [folder for the pictures]
// Test data only (tools/app-rig.js). Needs Playwright (NODE_PATH).
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-lastfix-ui-"); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  // a workflow that already exists: `orbomi run deploy`, in the shop folder
  const A = await rig.start({ out: OUT, name: "lastfix", port: 47898 }); let n = 0;
  const cmd = async (state) => { const id = "run-" + ++n; await A.post("/event", { id, kind: "run", agent: "deploy", project: "C:\\work\\shop", state: "run" }); await A.post("/event", { id, kind: "run", agent: "deploy", project: "C:\\work\\shop", state }); await sleep(250); return id; };
  const W = () => A.hub.evaluate(() => window.__hubTest.work().list[0]);
  const bubble = (re) => until(() => A.mascot.evaluate((src) => { const b = document.querySelector("#bubble"), m = document.querySelector("#bub-more"); if (!b.classList.contains("out") && new RegExp(src).test(b.querySelector(".txt").textContent)) return b.querySelector(".txt").textContent; if (!m.hidden) m.click(); return ""; }, re.source), 12000, 300);
  await A.go("agents"); const id = await cmd("done"); await A.hub.click('.cvc[data-id="' + id + '"]'); await sleep(200);
  await A.hub.locator("#cv-sheet .btn", { hasText: "Make it a workflow" }).click(); await sleep(300); await A.hub.fill("#wf-name", "Deploy the shop"); await A.hub.click("#wf-go"); await sleep(600);

  await cmd("err"); check("it fails: its sheet says since when", (await W()).down > 0 && /failing for/.test(await A.hub.textContent("#cv-wfs .wfr small")), await A.hub.textContent("#cv-wfs .wfr small"));
  await cmd("done"); let b = await bubble(/works again/); check("it works again: she asks what fixed it", /“Deploy the shop” works again, after .*What fixed it\?/.test(b), b);
  const fits = await A.mascot.evaluate(() => { const r = document.querySelector("#bubble").getBoundingClientRect(); return [...document.querySelectorAll("#bub-fix *, #bub-alt")].every((x) => { const q = x.getBoundingClientRect(); return q.width > 0 && q.right <= r.right && q.bottom <= r.bottom; }); }); check("the line fits in her bubble", fits); await A.shot("1-question", A.mascot);
  check("the same question on its sheet", (await A.hub.locator(".wf-ask input").count()) === 1); await A.shot("2-sheet");
  await A.mascot.fill("#bub-fix input", "Renewed the hosting API key"); await A.mascot.press("#bub-fix input", "Enter"); const w = await until(async () => { const x = await W(); return x.fix ? x : null; });
  check("kept from her bubble, with Enter", w && w.fix.text === "Renewed the hosting API key" && !w.ask, w && JSON.stringify(w.fix)); check("the question left the sheet", (await A.hub.locator(".wf-ask").count()) === 0);

  await cmd("err"); b = await bubble(/failed.*Last time/); check("it fails again: her bubble gives the line, who and how long", /“Deploy the shop” failed.*Last time: “Renewed the hosting API key” \(you, \d+ \w+, down /.test(b), b); await A.shot("3-bubble-failed", A.mascot);
  await A.hub.click('[data-cvv="board"]'); await sleep(300); const card = await A.hub.textContent(".bcol.st-err .wf-fix"); check("not under the older failure, already repaired", (await A.hub.locator(".bcol.st-err .cvc").count()) === 2 && (await A.hub.locator(".bcol.st-err .wf-fix").count()) === 1); check("on the card, in Failed", /Last time: “Renewed the hosting API key”you, \d+ \w+, down /.test(card), card); await A.shot("4-board");
  check("on her Agents card", /Renewed the hosting API key/.test(await A.mascot.textContent("#ag-list .cv-fix")));

  await cmd("done"); await bubble(/works again/); await A.mascot.evaluate(() => document.querySelector("#bub-alt").click()); await sleep(500); check("Skip: the question goes, the older line stays", !(await W()).ask && (await W()).fix.text === "Renewed the hosting API key");
  await cmd("done"); await sleep(3500); const again = await A.mascot.evaluate(() => { const b = document.querySelector("#bubble"); return !b.classList.contains("out") && /What fixed it/.test(b.textContent); }); check("skipped: not asked again while it works", !again);
  await A.hub.click('[data-cvv="workflows"]'); await sleep(300); await A.shot("5-sheet"); check("nothing wider than the page", (await A.wide()) <= 0); check("no error in the pages", !A.errors.length, A.errors.join(" | "));
  await A.stop(); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
