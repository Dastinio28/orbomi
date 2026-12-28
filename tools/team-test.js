// Orbomi for Teams, with real clicks and keys in the real app: the first launch (code, error line, button never covered), then the Team page (leave, join again).
// node tools/team-test.js <team code> [folder of the app]   Test data only: nothing touches your Orbomi.
const fs = require("fs"), os = require("os"), path = require("path");
const { _electron } = require("playwright");
const CODE = process.argv[2], APP = path.resolve(process.argv[3] || path.join(__dirname, "..")), OUT = fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-team-"));
if (!CODE) { console.error("Give a team code: node tools/team-test.js <code>"); process.exit(2); }
const dir = (n) => { const d = path.join(OUT, n); fs.mkdirSync(d, { recursive: true }); return d; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0; const check = (name, ok, more) => { if (!ok) bad++; console.log((ok ? "PASS  " : "FAIL  ") + name + (more ? "  (" + more + ")" : "")); };
(async () => {
  const data = dir("data"), file = path.join(data, "orbomi.json");
  fs.writeFileSync(file, JSON.stringify({ onboarded: true, tourDone: true, settings: { hideInShares: false } }));
  const app = await _electron.launch({ executablePath: process.env.ELECTRON || path.join(__dirname, "..", "node_modules", "electron", "dist", "electron.exe"), args: [APP],
    env: { ...process.env, ORBOMI_USERDATA: data, ORBOMI_CLI_DIR: dir("cli"), ORBOMI_CLAUDE_DIR: dir("claude"), ORBOMI_CODEX_DIR: dir("codex"), ORBOMI_AGENT_PORT: "47898", ORBOMI_SELFTEST: "" } });
  let hub; for (let i = 0; i < 120 && !hub; i++) { hub = app.windows().find((w) => /hub\.html/.test(w.url())); if (!hub) await sleep(500); }
  if (!hub) throw new Error("the hub never opened");
  await hub.waitForFunction(() => !!window.__hubTest);
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => /hub\.html/.test(x.webContents.getURL())); w.setSize(1180, 780); w.show(); });
  const store = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { return {}; } };
  const shot = (n) => hub.screenshot({ path: path.join(OUT, n + ".png") }).catch(() => {});
  // the middle and the corners of the button are really the button, where the mouse goes
  const free = (sel) => hub.evaluate((s) => { const b = document.querySelector(s), r = b.getBoundingClientRect(), pts = [[.5, .5], [.2, .25], [.8, .25], [.2, .75], [.8, .75]]; return r.width > 0 && r.bottom <= innerHeight && pts.every(([x, y]) => { const e = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); return e === b || b.contains(e); }); }, sel);
  const click = (sel) => hub.click(sel, { timeout: 4000 }).catch(() => {}), state = () => hub.evaluate(() => window.__hubTest.welcomeState());
  await sleep(1500); await hub.evaluate(() => window.__hubTest.welcomeOpen()); await sleep(1200);
  check("first launch: Next is free on Individual", await free("#w-next"));
  await click('.mode[data-mode="team"]'); await sleep(900); await shot("1-team");
  check("Team: the button is not covered by the code field", await free("#w-next"));
  const label = await hub.textContent("#w-next"); check("Team: the button says what it does", label === "Join the team", label);
  await hub.keyboard.type("abcd"); await hub.keyboard.press("Enter"); await sleep(900); await shot("2-short");
  const why = await hub.textContent("#w-err"); check("a code too short: told why, button still free", why.length > 10 && await free("#w-next"), why);
  await hub.fill("#w-code", "zzzz-zzzz-zzzz-zzzz-zzzz-zzzz"); await click("#w-next");
  await hub.waitForFunction(() => /No team/.test(document.querySelector("#w-err").textContent), null, { timeout: 15000 }).catch(() => {}); await sleep(600); await shot("3-unknown");
  check("an unknown code: told so, button still free", /No team/.test(await hub.textContent("#w-err")) && await free("#w-next"));
  await hub.fill("#w-code", CODE.toUpperCase()); await click("#w-next");
  await hub.waitForFunction(() => window.__hubTest.welcomeState().step === 1, null, { timeout: 15000 }).catch(() => {}); await sleep(900); await shot("4-joined");
  check("the right code: next step", (await state()).step === 1);
  const t = store().team; check("the team is kept on this PC", !!t && t.id === CODE.toLowerCase().replace(/[^a-z0-9]/g, "") && store().mode === "team", t && t.name);
  for (let i = 0; i < 6 && (await state()).open; i++) { check("step " + (i + 2) + ": button free", await free("#w-next"), await hub.textContent("#w-next")); await click("#w-next"); await sleep(900); }
  check("the first launch ends", !(await state()).open);
  await hub.evaluate(() => window.__hubTest.go("team")); await sleep(900); await shot("5-page");
  check("Team page: the team and its rules", await hub.isVisible("#tm-in") && !!t && (await hub.textContent("#tm-name")) === t.name && (await hub.locator("#tm-pol li").count()) === 6);
  await click("#tm-leave"); await sleep(900); await shot("6-left"); check("leave the team", await hub.isVisible("#tm-form") && !store().team); check("Team page: Join is free", await free("#tm-form button"));
  await hub.fill("#tm-code", CODE); await click("#tm-form button"); await hub.waitForSelector("#tm-in:not([hidden])", { timeout: 15000 }).catch(() => {}); await sleep(600);
  check("join again from the page", !!store().team && await hub.isVisible("#tm-in")); await shot("7-again");
  await app.evaluate(({ app: a }) => a.exit(0)).catch(() => {}); console.log((bad ? bad + " FAILED" : "ALL GOOD") + "  " + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error("ERROR", e.message); process.exit(1); });
