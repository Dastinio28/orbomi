// Checked, Fixed, Tossed in the real app, with real clicks.   node tools/verdict-ui-test.js [folder for the pictures]
// Test data only (tools/app-rig.js). Needs Playwright (NODE_PATH).
"use strict";
const fs = require("fs"), path = require("path");
const rig = require("./app-rig.js");
const T = rig.checker(), check = T.check, { sleep, until } = rig;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-verdict-ui-"); fs.mkdirSync(OUT, { recursive: true });
const ATLAS = "C:\\clients\\client-atlas", ids = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
(async () => {
  let A = await rig.start({ out: OUT, name: "verdict", port: 47896 });
  const W = () => A.hub.evaluate(() => window.__hubTest.work()), one = (s) => '.vd[data-r]' + s;
  const bubble = (re) => until(() => A.mascot.evaluate((src) => { const b = document.querySelector("#bubble"), m = document.querySelector("#bub-more"), x = document.querySelector("#bub-vd"); if (!b.classList.contains("out") && new RegExp(src).test(b.querySelector(".txt").textContent)) return { text: b.querySelector(".txt").textContent, dim: [...x.querySelectorAll("button")].map((k) => k.disabled), act: !document.querySelector("#bub-act").hidden }; if (!m.hidden) m.click(); return null; }, re.source), 12000, 300);
  await A.go("agents");
  await A.run(ids[0], ATLAS, "Weekly client report, 14 December"); await sleep(400);
  check("without a workflow: Viewed, as before", (await A.hub.locator("#cv-sheet .btn", { hasText: "Viewed" }).count()) === 1 && !(await A.hub.locator(".vd").count()));
  await A.hub.locator("#cv-sheet .btn", { hasText: "Make it a workflow" }).click(); await sleep(300); await A.hub.fill("#wf-name", "Client report"); await A.hub.click("#wf-go"); await sleep(700);
  check("the tab says what waits for a word", (await W()).todo === 1 && (await A.hub.locator(".wf-todo li").count()) === 1);

  /* ---- a run ends ---- */
  await A.run(ids[1], ATLAS, "Weekly client report, 21 December");
  let b = await bubble(/is done.*21 December/); check("her bubble: Open first, the three answers dim", b && b.act && b.dim.join() === "true,true,true", JSON.stringify(b)); await A.shot("1-bubble-before", A.mascot);
  await A.hub.click('[data-cvv="board"]'); await sleep(300); await A.hub.click('.cvc[data-id="claude:' + ids[1] + '"]'); await sleep(300);
  const sheet = "#cv-sheet .vd-b"; check("in the app: dim, and no Viewed", (await A.hub.locator(sheet + ":disabled").count()) === 3 && !(await A.hub.locator("#cv-sheet .btn", { hasText: "Viewed" }).count()));
  check("the same row under the card, in Done", (await A.hub.locator(".bcol.st-done .vd.under").count()) === 2); await A.shot("2-board-before");
  await A.mascot.evaluate(() => document.querySelector("#bub-act").click());
  const o = await until(async () => { const l = await A.opened(); return l.length ? l : null; }, 15000); check("Open goes back to the conversation", o && o[0].includes(ids[1]), o && o[0]);
  b = await bubble(/what did you do with it/); check("back from it: her bubble asks, the three answers ready", b && /Client report/.test(b.text) && b.dim.join() === "false,false,false", b && b.text); await A.shot("3-bubble-after", A.mascot);
  check("ready in the app too", (await until(async () => (await A.hub.locator(sheet + ":not(:disabled)").count()) === 3)) === true);
  const cut = await A.hub.evaluate(() => [...document.querySelectorAll(".vd-b")].filter((x) => x.offsetParent && x.scrollWidth > x.clientWidth + 1).length); check("no answer cut short", cut === 0, cut); await A.shot("4-board-after");

  /* ---- answered from her bubble ---- */
  const out = await A.mascot.evaluate(() => { const r = document.querySelector("#bubble").getBoundingClientRect(); return [...document.querySelectorAll("#bub-vd button")].filter((x) => x.getBoundingClientRect().right > r.right - 4 || x.scrollWidth > x.clientWidth + 1).length; }); check("the three answers fit in her bubble", out === 0, out);
  await A.mascot.click('#bub-vd [data-v="fix"]'); let w = await until(async () => { const x = await W(); return x.list[0].n.fix === 1 ? x : null; }); check("Fixed, from her bubble", !!w && w.todo === 1);
  check("pressed in the app", (await until(async () => (await A.hub.locator('#cv-sheet .vd-b.on[data-v="fix"]').count()) === 1)) === true);
  check("her card on the desktop says so too", (await A.mascot.locator('#ag-list .vd-b.on[data-v="fix"]').count()) === 1);

  /* ---- keyboard ---- */
  await A.hub.click('.cvc[data-id="claude:' + ids[0] + '"]'); await sleep(200); await A.hub.click("#cv-sheet .sh-open"); await until(async () => (await A.hub.locator(sheet + ":not(:disabled)").count()) === 3);
  await A.hub.locator("#cv-sheet .sh-open").focus(); await A.hub.locator(sheet).first().focus(); await A.hub.keyboard.press("ArrowRight"); const f = await A.hub.evaluate(() => document.activeElement.dataset.v);
  await A.hub.keyboard.press("ArrowLeft"); await A.hub.keyboard.press("Enter"); w = await until(async () => { const x = await W(); return x.list[0].n.ok === 1 ? x : null; }); check("arrows and Enter in the app", f === "fix" && !!w);
  await A.run(ids[2], ATLAS, "Weekly client report, 28 December"); await sleep(300); await A.hub.evaluate((id) => window.orbomi.convOpen("claude:" + id), ids[2]); await bubble(/what did you do with it/);
  await A.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => /index\.html/.test(x.webContents.getURL())).webContents.send("command", { type: "keys" })); await sleep(500);
  const rows = await A.mascot.evaluate(() => [...document.querySelectorAll("#bubble.keys .kr")].map((x) => x.textContent)); check("the quick keys answer her question", rows.join() === "1Checked,2Fixed,3Tossed", rows.join()); await A.shot("5-keys", A.mascot);
  await A.mascot.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }))); w = await until(async () => { const x = await W(); return x.list[0].n.toss === 1 ? x : null; }); check("3: tossed", !!w && w.todo === 0);

  /* ---- the sheet of the workflow, a restart ---- */
  await A.hub.click('[data-cvv="workflows"]'); await sleep(400); check("the sheet counts the three", (await A.hub.textContent(".wf-count")) === "1 checked · 1 fixed · 1 tossed", await A.hub.textContent(".wf-count")); await A.shot("6-sheet");
  check("nothing wider than the page", (await A.wide()) <= 0); check("no error in the pages", !A.errors.length, A.errors.join(" | ")); await sleep(700);
  const raw = fs.readFileSync(path.join(A.data, "workflows.json"), "utf8"); check("verdicts and times only on the disk", !/weekly|december/i.test(raw) && !raw.includes(ids[1]));
  await A.stop(); A = await rig.start({ out: OUT, again: A.base, port: 47896 }); await A.go("workflows");
  check("there after a restart", (await A.hub.textContent(".wf-count")) === "1 checked · 1 fixed · 1 tossed"); await A.go("agents"); await A.hub.click('[data-cvv="board"]'); await sleep(300);
  check("on the cards too", (await A.hub.locator(".bcol.st-done .vd-b.on").count()) === 3); await A.hub.evaluate(() => window.__hubTest.theme("dark")); await sleep(400); await A.shot("7-night");

  /* ---- answered in the app: she stops asking, everywhere (0.9.8) ---- */
  const Q = () => A.mascot.evaluate(() => { const q = window.__orbomiTest.queue(); return { asks: [q.cur].concat(q.list).filter((k) => k === "verdict").length, keys: !!document.querySelector("#bubble.keys:not(.out)") }; });
  const n = async () => { const x = (await W()).list[0].n; return [x.ok, x.fix, x.toss].join(); };
  const again = async (i, title) => { await A.run(ids[i], ATLAS, title); return until(async () => (await W()).todo === 1); };
  const open = (i) => A.hub.evaluate((id) => window.orbomi.convOpen("claude:" + id), ids[i]), sign = (v) => A.hub.evaluate(async (v) => { return window.orbomi.workVerdict((await window.orbomi.workGet()).todo[0].id, v); }, v);
  await again(0, "Weekly client report, 4 January"); await open(0); let s = await sign("ok"); await sleep(2500);
  check("signed right after Open: she doesn't ask", s && s.ok && (await Q()).asks === 0, JSON.stringify([s, await Q()]));
  await again(1, "Weekly client report, 11 January"); await open(1); await bubble(/what did you do with it/);
  await A.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => /index\.html/.test(x.webContents.getURL())).webContents.send("command", { type: "keys" }));
  const kk = await until(async () => { const q = await Q(); return q.keys ? q : null; }); check("the quick keys are up, her question waits behind", kk && kk.asks === 1, JSON.stringify(kk));
  s = await sign("fix"); const had = await n(); await sleep(400); check("signed in the app: keys and question both leave", s && s.ok && JSON.stringify(await Q()) === '{"asks":0,"keys":false}', JSON.stringify(await Q()));
  await A.mascot.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }))); await sleep(500); check("a key pressed after changes nothing", (await n()) === had, had + " > " + (await n()));
  await A.stop(); console.log("pictures: " + OUT); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
