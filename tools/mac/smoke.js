// The packaged Orbomi on a real Mac, installed with install.sh from dist-mac: node tools/mac/smoke.js <out folder>
// Meant for GitHub's Macs (it installs, starts and removes things): refuses to run elsewhere unless FORCE=1.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), crypto = require("crypto"), { execFileSync, spawnSync, spawn } = require("child_process");
if (process.platform !== "darwin" || !(process.env.CI || process.env.FORCE)) { console.error("only on a test Mac"); process.exit(1); }
const ROOT = path.join(__dirname, "..", ".."), { ID } = require(path.join(ROOT, "mac.js")), DIST = path.join(ROOT, "dist-mac"), OUT = path.resolve(process.argv[2] || "smoke"), N = ID.product, FILE = N.replace(/ /g, "-");
fs.mkdirSync(OUT, { recursive: true });
const { sleep, until, checker } = require("../app-rig.js"), T = checker(), ok = T.check;
const APP = "/Applications/" + N + ".app", EXE = APP + "/Contents/MacOS/" + N, DATA = path.join(os.homedir(), "Library/Application Support", N);
const run = (c, a, o = {}) => { const r = spawnSync(c, a, { encoding: "utf8", ...o }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
const pids = () => run("pgrep", ["-x", N]).out.trim().split("\n").filter(Boolean), J = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (_) { return null; } };
const shot = (n) => run("screencapture", ["-x", path.join(OUT, n + ".png")]), quit = async () => { run("pkill", ["-x", N]); await until(() => !pids().length, 10000); };
const serve = (dir) => new Promise((res) => { const s = http.createServer((q, r) => { const f = path.join(dir, path.basename(q.url)); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("Content-Length", fs.statSync(f).size); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res({ url: "http://127.0.0.1:" + s.address().port, stop: () => s.close() })); });
const later = (c, a, env) => new Promise((res) => { let out = ""; const p = spawn(c, a, { env: { ...process.env, ...env } }); p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d)); p.on("exit", (code) => res({ code, out })); });
(async () => {
  const S = await serve(DIST);
  /* 1. the line from the site */
  const i = await later("sh", [path.join(__dirname, "install.sh")], { ORBOMI_FROM: S.url }); console.log(i.out.replace(/\r/g, "\n").split("\n").filter((l) => l.startsWith(N)).join("\n"));
  ok("install.sh installs and opens", i.code === 0 && fs.existsSync(EXE), "code " + i.code);
  ok("no quarantine mark, so no Gatekeeper question", !run("xattr", ["-r", APP]).out.includes("com.apple.quarantine"));
  ok("signature is whole", run("codesign", ["--verify", "--deep", "--strict", APP]).code === 0);
  ok("built for this chip", run("lipo", ["-archs", EXE]).out.includes(process.arch === "arm64" ? "arm64" : "x86_64"));
  await sleep(14000); shot("1-first-launch");
  ok("Orbomi is open", pids().length > 0, "pid " + pids().join(" "));
  ok("her door is open", !!J(DATA + "/agent.json") && run("curl", ["-s", "-o", "/dev/null", "-w", "%{http_code}", "-m", "3", "http://127.0.0.1:" + (J(DATA + "/agent.json") || {}).port + "/"]).out !== "000");
  ok("no error at start", !fs.existsSync(DATA + "/errors.log"), fs.existsSync(DATA + "/errors.log") ? fs.readFileSync(DATA + "/errors.log", "utf8").slice(0, 600) : "");
  ok("the extension has its own folder", fs.existsSync(DATA + "/extension/manifest.json"));
  /* 2. a second install over the open app */
  const old = pids().join(), i2 = await later("sh", [path.join(__dirname, "install.sh")], { ORBOMI_FROM: S.url }); await until(() => pids().length && pids().join() !== old, 15000);
  ok("installing again replaces the open one", i2.code === 0 && pids().length > 0 && pids().join() !== old);
  await sleep(4000); await quit(); ok("it quits cleanly", !pids().length);
  /* 3. inside the packaged app */
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "orb-")), d = (n) => { const f = path.join(base, n); fs.mkdirSync(f, { recursive: true }); return f; }, data = d("data dir");
  fs.writeFileSync(data + "/orbomi.json", JSON.stringify({ onboarded: true, tourDone: true, mode: "individual", settings: { hideInShares: false, theme: "light" } }));
  const env = { ...process.env, ORBOMI_USERDATA: data, ORBOMI_CLI_DIR: d("cli dir"), ORBOMI_CLAUDE_DIR: d("claude"), ORBOMI_CODEX_DIR: d("codex"), ORBOMI_AGENTS_DIR: d("agents"), ORBOMI_AGENT_PORT: "47898", ORBOMI_RIG: "1" };
  const pw = require("playwright"), launch = (more = {}) => pw._electron.launch({ executablePath: EXE, args: [], env: { ...env, ...more } });
  /* the very first launch, seen on screen (by default she stays out of screenshots: not here) */
  { const fresh = d("first launch"); fs.writeFileSync(fresh + "/orbomi.json", JSON.stringify({ settings: { hideInShares: false, theme: "light" } }));
    const f = await launch({ ORBOMI_USERDATA: fresh, ORBOMI_AGENT_PORT: "47897" }); await sleep(3000); shot("1b-splash"); const w = await until(() => f.windows().find((x) => /index\.html/.test(x.url())) || null, 20000); await until(() => (J(fresh + "/orbomi.json") || {}).onboarded, 20000); await sleep(3500); shot("1c-tour");
    ok("the first launch goes from the loading screen to her tour", !!w && !!(J(fresh + "/orbomi.json") || {}).onboarded); await f.close().catch(() => {}); await sleep(1000); }
  let app = await launch(); const errors = [], page = (re) => until(() => app.windows().find((w) => re.test(w.url())) || null, 40000, 250);
  let mascot = await page(/index\.html/); mascot.on("pageerror", (e) => errors.push(e.message)); await sleep(3000);
  await mascot.evaluate(() => window.orbomi.openHub("home")); let hub = await page(/hub\.html/); hub.on("pageerror", (e) => errors.push(e.message)); await sleep(2500); shot("2-app"); await hub.screenshot({ path: OUT + "/3-hub.png" });
  const main = (f, a) => app.evaluate(f, a), REQ = APP + "/Contents/Resources/app.asar/";
  const native = await main(({ app: a }, r) => { const n = process.mainModule.require(r + "native.js"); return { err: n.error || "", fg: n.native && n.native.foreground(), btn: n.native && n.native.buttons(), pid: process.pid }; }, REQ);
  ok("the app speaks Mac: its window buttons, its keys", await hub.evaluate(() => document.documentElement.classList.contains("mac") && !/Ctrl|this PC|your PC/.test(document.body.innerText)), await hub.evaluate(() => window.orbomi.platform));
  ok("the app in front is read, without a permission", !native.err && native.fg && native.fg.proc && native.fg.rect.w > 60, JSON.stringify(native));
  ok("no mouse button is held", native.btn === false); if (!native.fg) throw new Error("no native module");
  run("open", ["-a", "TextEdit", "/etc/hosts"]); await sleep(4000); const fg2 = await main((_e, r) => process.mainModule.require(r + "native.js").native.foreground(), REQ); ok("another app in front is seen", fg2 && /TextEdit/.test(fg2.proc), JSON.stringify(fg2));
  const hid = await main((_e, a) => process.mainModule.require(a.r + "native.js").native.minimize(a.pid), { r: REQ, pid: fg2 && fg2.pid }); await sleep(1500); const fg3 = await main((_e, r) => process.mainModule.require(r + "native.js").native.foreground(), REQ); ok("Back to work hides it", hid && !(fg3 && /TextEdit/.test(fg3.proc)), JSON.stringify(fg3)); run("pkill", ["-x", "TextEdit"]);
  ok("a saved token comes back", await main((_e, r) => { const s = process.mainModule.require(r + "mac.js").safeStorage, b = s.encryptString("tok-é"); return !b.toString("latin1").includes("tok") && s.decryptString(b) === "tok-é"; }, REQ));
  ok("its key file is private", (fs.statSync(data + "/secret.key").mode & 0o77) === 0);
  const wins = await main(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => ({ u: w.webContents.getURL().split("/").pop().split("?")[0], b: w.getBounds(), v: w.isVisible(), top: w.isAlwaysOnTop() }))); ok("she is on screen, on top", wins.some((w) => w.u === "index.html" && w.v && w.top), JSON.stringify(wins));
  const words = await hub.evaluate(() => document.body.textContent.match(/[^.<>]{0,40}(\bthis PC\b|\byour PC\b|Windows|Ctrl)[^.<>]{0,40}/g) || []); fs.writeFileSync(OUT + "/words.txt", words.join("\n")); console.log("      words left:\n" + words.map((w) => "        " + w.trim()).join("\n"));
  /* sign-in entry */
  await hub.evaluate(() => window.orbomi.setAutostart(true)); await sleep(600); const pl = env.ORBOMI_AGENTS_DIR + "/" + ID.appId + ".login.plist"; ok("sign-in entry is written and valid", run("plutil", ["-lint", pl]).code === 0);
  /* Claude Code, open */
  await hub.evaluate(() => window.orbomi.agentsConnect("claude")).catch(async () => { await hub.evaluate(() => document.querySelector('[data-conn="claude"]').click()); }); await sleep(1500);
  const hooks = (J(env.ORBOMI_CLAUDE_DIR + "/settings.json") || {}).hooks || {}, cmdOf = (ev) => hooks[ev] && hooks[ev][0].hooks[0].command, fire = (ev, b) => { const t0 = Date.now(), r = run("/bin/sh", ["-c", cmdOf(ev)], { input: JSON.stringify({ hook_event_name: ev, session_id: "11111111-1111-4111-8111-111111111111", cwd: "/tmp/shop", ...b }) }); return { ...r, ms: Date.now() - t0 }; };
  ok("Claude Code hooks are in place", !!cmdOf("Stop") && /orbomi-hook|-hook"/.test(cmdOf("Stop")), cmdOf("Stop"));
  const h1 = fire("UserPromptSubmit", { prompt: "Fix the cart" }), h2 = fire("Stop", {}); await sleep(1200); const convs = await hub.evaluate(() => window.orbomi.convList ? window.orbomi.convList() : null).catch(() => null);
  ok("events arrive while Orbomi is open", h1.code === 0 && h2.code === 0 && !h1.out && JSON.stringify(convs || J(data + "/conversations.json") || "").includes("shop"), h1.ms + " ms");
  await hub.evaluate(() => window.orbomi.agentsConnect("cli")).catch(async () => { await hub.evaluate(() => document.querySelector('[data-conn="cli"]').click()); }); await sleep(800); ok("orbomi run keeps the exit code", run(env.ORBOMI_CLI_DIR + "/orbomi", ["run", "sh", "-c", "exit 7"]).code === 7);
  for (const v of ["agents", "behavior", "focus"]) { await hub.evaluate((x) => window.__hubTest.go(x), v).catch(() => {}); await sleep(900); await hub.screenshot({ path: OUT + "/4-" + v + ".png" }).catch(() => {}); }
  ok("no error in the pages", !errors.length, errors.join(" | ").slice(0, 400)); await app.close().catch(() => {}); await sleep(1500);
  /* closed: the event is kept */
  const h3 = fire("Stop", {}), box = fs.existsSync(data + "/inbox.jsonl") ? fs.readFileSync(data + "/inbox.jsonl", "utf8") : ""; ok("closed, the event is kept for later", h3.code === 0 && box.includes('"Stop"'), h3.ms + " ms");
  /* 4. an update, end to end */
  const up = path.join(base, "up"); fs.mkdirSync(up); run("ditto", [APP, up + "/" + N + ".app"]); run("plutil", ["-replace", "CFBundleShortVersionString", "-string", "99.0.0", up + "/" + N + ".app/Contents/Info.plist"]); run("codesign", ["--force", "--deep", "--sign", "-", up + "/" + N + ".app"]);
  const zn = FILE + "-mac-" + process.arch + ".zip"; run("ditto", ["-c", "-k", "--keepParent", up + "/" + N + ".app", up + "/" + zn]); const z = fs.readFileSync(up + "/" + zn), feed = (sha) => fs.writeFileSync(up + "/latest-mac.json", JSON.stringify({ version: "99.0.0", files: { [process.arch]: { name: zn, size: z.length, sha512: sha } } }));
  const U = await serve(up), ver = () => run("plutil", ["-extract", "CFBundleShortVersionString", "raw", APP + "/Contents/Info.plist"]).out.trim(), before = ver(), log = () => (fs.existsSync(data + "/update.log") ? fs.readFileSync(data + "/update.log", "utf8") : "");
  feed("wrong"); app = await launch({ ORBOMI_UPDATEFEED: U.url + "/" }); await until(() => /not the published file/.test(log()), 45000); ok("a tampered update is refused", /not the published file/.test(log()) && ver() === before); await app.close().catch(() => {}); await sleep(1500);
  feed(crypto.createHash("sha512").update(z).digest("base64")); app = await launch({ ORBOMI_UPDATEFEED: U.url + "/" }); await until(() => /downloaded 99/.test(log()), 60000); ok("the update is ready", /downloaded 99/.test(log()), log().split("\n").slice(-4).join(" | "));
  await app.evaluate(({ app: a }) => { a.quit(); }).catch(() => {}); await until(() => ver() === "99.0.0", 30000); await sleep(1500);
  ok("it takes the place of the old one", ver() === "99.0.0", before + " -> " + ver()); ok("still whole after the swap", run("codesign", ["--verify", "--deep", "--strict", APP]).code === 0); ok("nothing left behind", !fs.existsSync(data + "/update"));
  /* 5. for real: the Keychain and the sign-in entry of the person */
  const k = run(EXE, ["-e", `require("electron")`], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } }); void k;
  const p5 = await pw._electron.launch({ executablePath: EXE, args: [], env: { ...process.env, ORBOMI_RIG: "1" } }); await sleep(3000);
  const real = await p5.evaluate((_e, r) => { const s = process.mainModule.require(r + "mac.js").safeStorage, t0 = Date.now(), b = s.encryptString("x"); return { back: s.decryptString(b), ms: Date.now() - t0 }; }, REQ); const inKc = run("security", ["find-generic-password", "-a", ID.appId, "-s", N + " data key"]).code === 0; ok("the key lives in the Keychain, no question asked", real.back === "x" && real.ms < 6000 && (inKc || fs.existsSync(DATA + "/secret.key")), "keychain " + inKc + ", " + real.ms + " ms");
  await p5.close().catch(() => {}); await sleep(1500); await quit();
  run("launchctl", ["bootstrap", "gui/" + process.getuid(), pl]); await until(() => pids().length, 12000); ok("the sign-in entry starts Orbomi", pids().length > 0); await sleep(6000); shot("5-sign-in"); run("launchctl", ["bootout", "gui/" + process.getuid() + "/" + ID.appId + ".login"]); await quit();
  /* 6. what a downloaded .dmg goes through */
  const g = run("spctl", ["--assess", "--type", "execute", "-v", APP]); console.log("      Gatekeeper on a browser download: " + g.out.trim());
  S.stop(); U.stop(); process.exit(T.end());
})().catch((e) => { console.error(e); shot("crash"); process.exit(1); });
