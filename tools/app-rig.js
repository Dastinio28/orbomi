// Starts the real app with test data only, for the tests that use real clicks (work-ui-test.js, company-test.js).
// Its own data folder, its own Claude Code, Codex and command folders, its own port: your Orbomi and your agents are never touched.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, "..");
function playwright() {
  const bases = [...(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean), ROOT, path.join(os.homedir(), "OneDrive", "Desktop", "CLAUDE", "Omniroute")];
  for (const b of bases) { try { return require(require.resolve("playwright", { paths: [b] })); } catch (_) {} }
  throw new Error("Playwright not found. Set NODE_PATH to a node_modules folder that contains it.");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function checker() {
  const st = { bad: 0, n: 0 };
  st.check = (name, ok, more) => { st.n++; if (!ok) st.bad++; console.log((ok ? "PASS  " : "FAIL  ") + name + (more !== undefined && more !== "" ? "  (" + more + ")" : "")); return !!ok; };
  st.end = () => { console.log("\n" + (st.bad ? st.bad + " FAILED of " + st.n : "ALL GOOD, " + st.n + " checks")); return st.bad ? 1 : 0; };
  return st;
}
async function until(f, ms = 8000, step = 120) { const t0 = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t0 > ms) return v; await sleep(step); } }

async function start({ out, name = "app", port = 47897, store = {}, env = {}, args = [], again = null, demo = "", size = [1240, 860] }) {
  const base = again || path.join(out, name + "-" + Date.now()), dir =          // again: the folder of an earlier start, to close and reopen
    (n) => { const d = path.join(base, n); fs.mkdirSync(d, { recursive: true }); return d; };
  const tag = String(port), data = demo ? path.join(os.tmpdir(), "orbomi-demo-" + (demo === "employee" ? "nadia" : "claire") + tag, "data") : dir("data"), file = path.join(data, "orbomi.json");
  if (!again && !demo) fs.writeFileSync(file, JSON.stringify(Object.assign({ onboarded: true, tourDone: true, mode: "individual", settings: { hideInShares: false, theme: "light", wrapAt: "", quiet: false, deskChats: false, agentToast: false } }, store)));
  const app = await playwright()._electron.launch({
    executablePath: process.env.ELECTRON || path.join(ROOT, "node_modules", "electron", "dist", "electron.exe"), args: [ROOT, ...(demo ? ["--demo=" + demo] : []), ...args],
    env: { ...process.env, ORBOMI_USERDATA: data, ORBOMI_CLI_DIR: dir("cli"), ORBOMI_CLAUDE_DIR: dir("claude"), ORBOMI_CODEX_DIR: dir("codex"), ORBOMI_AGENT_PORT: String(port), ORBOMI_SELFTEST: "", ORBOMI_RIG: "1", ORBOMI_DEMO_TAG: tag, ...env }
  });
  // nothing opens on this PC during a test: what would have opened is kept, for the test to read
  await app.evaluate(({ shell }) => { global.__opened = []; shell.openExternal = async (u) => { global.__opened.push(String(u)); }; shell.openPath = async (p) => { global.__opened.push(String(p)); return ""; }; });
  if (process.platform === "darwin") await app.evaluate(({ app: a }) => { a.getApplicationNameForProtocol = () => "Claude"; });   // as on a Mac where the Claude and Codex apps are installed
  const errors = [];
  const page = (re) => until(() => app.windows().find((w) => re.test(w.url())) || null, 60000, 250);
  const mascot = await page(/index\.html/); mascot.on("pageerror", (e) => errors.push("mascot: " + e.message));
  await mascot.evaluate(() => window.orbomi.openHub("home"));
  const hub = await page(/hub\.html/); hub.on("pageerror", (e) => errors.push("hub: " + e.message));
  hub.setDefaultTimeout(8000); mascot.setDefaultTimeout(8000);
  await hub.waitForFunction(() => !!(window.__hubTest && window.OrbomiHub && window.OrbomiHub.work));
  await app.evaluate(({ BrowserWindow }, s) => { const w = BrowserWindow.getAllWindows().find((x) => /hub\.html/.test(x.webContents.getURL())); w.setSize(s[0], s[1]); w.show(); }, size);
  const token = await until(() => { try { return JSON.parse(fs.readFileSync(path.join(data, "agent.json"), "utf8")).token; } catch (_) { return null; } }, 20000);
  const post = (p, body) => fetch("http://127.0.0.1:" + port + p, { method: "POST", headers: { "Content-Type": "application/json", "X-Orbomi-Token": token }, body: JSON.stringify(body) }).then((r) => r.status).catch((e) => "ERR " + e.message);
  const run = async (sid, cwd, prompt) => { await post("/hook/claude", { hook_event_name: "UserPromptSubmit", session_id: sid, cwd, prompt }); await post("/hook/claude", { hook_event_name: "Stop", session_id: sid, cwd }); await sleep(120); };
  return {
    app, hub, mascot, data, base, errors, post, run,
    store: () => JSON.parse(fs.readFileSync(file, "utf8")),
    work: () => JSON.parse(fs.readFileSync(path.join(data, "workflows.json"), "utf8")),
    opened: () => app.evaluate(() => global.__opened),
    shot: async (n, w = hub) => { const f = path.join(out, n + ".png"); for (let i = 0; i < 3; i++) {                                                                  // a window behind another one is not painted: bring it back, try again
      try { await w.screenshot({ path: f, timeout: 4000 }); return f; } catch (e) { if (i === 2) console.log("      no picture " + n + ": " + e.message.split("\n")[0]); await app.evaluate(({ BrowserWindow }) => { const h = BrowserWindow.getAllWindows().find((x) => /hub\.html/.test(x.webContents.getURL())); if (h) { h.showInactive(); h.moveTop(); h.webContents.invalidate(); } }).catch(() => {}); await sleep(300); }
    } return f; },
    go: async (v) => { await hub.evaluate((x) => window.__hubTest.go(x), v); await sleep(450); },
    // where the mouse goes, is it really this element?
    free: (sel) => hub.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 0 && !!e && (e === b || b.contains(e)); }, sel),
    // nothing wider than its page, no text cut in the given boxes
    wide: () => hub.evaluate(() => { const m = document.querySelector("#main"); return m.scrollWidth - m.clientWidth; }),
    stop: async () => { await app.evaluate(({ app: a }) => a.exit(0)).catch(() => {}); await sleep(400); }
  };
}
module.exports = { start, sleep, until, checker, out: (n) => fs.mkdtempSync(path.join(os.tmpdir(), n)) };
