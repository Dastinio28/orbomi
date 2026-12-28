// "Individual or team?", asked until there is an answer, with real clicks in the real app.
// node tools/ask-test.js <team code>   (needs playwright in NODE_PATH)   Test data only: nothing touches your Orbomi.
const fs = require("fs"), os = require("os"), path = require("path"), { _electron } = require("playwright");
const APP = path.join(__dirname, ".."), EXE = process.env.ELECTRON || path.join(APP, "node_modules", "electron", "dist", "electron.exe"), OUT = fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-ask-")), CODE = process.argv[2];
if (!CODE) { console.error("Give a team code: node tools/ask-test.js <code>"); process.exit(2); }
const sleep = (t) => new Promise((r) => setTimeout(r, t)), isHub = (w) => /hub\.html/.test(w.url());
let bad = 0; const check = (n, ok) => { if (!ok) bad++; console.log((ok ? "PASS  " : "FAIL  ") + n); };
const until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await sleep(200); } return false; };
async function run(name, port, seed, args = []) {
  const dir = (n) => { const d = path.join(OUT, name, n); fs.mkdirSync(d, { recursive: true }); return d; }, file = path.join(dir("data"), "orbomi.json");
  if (seed) fs.writeFileSync(file, JSON.stringify({ onboarded: true, tourDone: true, settings: { hideInShares: false }, ...seed }));
  const app = await _electron.launch({ executablePath: EXE, args: [APP, ...args], env: { ...process.env, ORBOMI_USERDATA: dir("data"), ORBOMI_CLI_DIR: dir("cli"), ORBOMI_CLAUDE_DIR: dir("claude"), ORBOMI_CODEX_DIR: dir("codex"), ORBOMI_AGENT_PORT: String(port), ORBOMI_SELFTEST: "" } });
  return {
    store: () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { return {}; } },
    seen: () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => /hub\.html/.test(w.webContents.getURL()) && w.isVisible())),
    open: () => app.evaluate(({ app: a }) => { a.emit("second-instance", {}, []); }),   // a click on her icon
    hub: async () => { await until(() => app.windows().some(isHub), 25000); const h = app.windows().find(isHub); await h.waitForFunction(() => !!window.__hubTest); return h; },
    asked: (h) => h.evaluate(() => { const w = document.querySelector("#welcome"); return !w.hidden && w.classList.contains("ask"); }),
    shot: (h, n) => h.screenshot({ path: path.join(OUT, n + ".png") }),
    quit: async () => { await sleep(500); await app.evaluate(({ app: a }) => a.exit(0)).catch(() => {}); await sleep(1500); }
  };
}
const jobs = {
  async team() {
    let a = await run("team", 47871, {}), h = await a.hub();
    check("never answered: the app opens by itself on the question", await until(async () => await a.seen() && await a.asked(h), 25000)); await sleep(1200); await a.shot(h, "1-ask");
    check("only that question: no step, no Back", await h.isHidden("#welcome .w-mode .date") && await h.isHidden("#w-back") && await h.innerText("#w-next") === "Done");
    await a.quit(); a = await run("team", 47871); h = await a.hub(); await sleep(9000); check("closed without an answer: it does not open by itself again", !(await a.seen()));
    await a.open(); check("but asks when the person opens it", await until(async () => await a.seen() && await a.asked(h))); await sleep(900);
    await h.click('.mode[data-mode="team"]'); await sleep(600); await a.shot(h, "2-team"); check("Team: Join the team", await h.innerText("#w-next") === "Join the team");
    await h.click("#w-next"); check("without a code: told so", (await h.innerText("#w-err")).length > 10);
    await h.fill("#w-code", CODE); await h.click("#w-next"); check("the right code: back to the app", await until(() => h.isHidden("#welcome"))); check("in the team, on this PC", await until(() => a.store().mode === "team" && !!a.store().team.id)); await sleep(600); await a.shot(h, "3-joined");
    await a.quit(); a = await run("team", 47871); h = await a.hub(); await a.open(); await until(a.seen); await sleep(1500); check("in a team: not asked any more", !(await a.asked(h))); await a.quit();
  },
  async individual() {
    let a = await run("individual", 47872, {}), h = await a.hub(); await until(async () => await a.seen() && await a.asked(h), 25000); await sleep(1200);
    await h.click("#w-next"); check("Individual: one click and it is done", await until(() => h.isHidden("#welcome")) && await until(() => a.store().mode === "individual"));
    await a.quit(); a = await run("individual", 47872); h = await a.hub(); await a.open(); await until(a.seen); await sleep(1500); check("Individual: not asked any more", !(await a.asked(h))); await a.quit();
  },
  async tour() {
    const a = await run("tour", 47873, { onboarded: false, tourDone: false }); await sleep(20000); check("first launch: the tour is not interrupted", !(await a.seen())); await a.quit();
  }
};
(async () => {
  await Promise.all(Object.entries(jobs).map(([n, f]) => f().catch((e) => { console.log(e.message); check(n + " ran to the end", false); })));
  console.log((bad ? bad + " FAILED" : "ALL GOOD") + "  " + OUT); process.exit(bad ? 1 : 0);
})();
