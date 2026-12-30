// Films the real app, on a clean backdrop, with test data only.   node tools/film/record.js [scene ...] [--out folder]
// Windows only. Needs ffmpeg and Playwright (see film/BRIEF.md). Do not touch the PC while it runs.
// Nothing is drawn by hand: every window, bubble and card is the app itself. Only the backdrop and the cursor are added.
"use strict";
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const rig = require("../app-rig.js"), { sleep, until } = rig;
const argv = process.argv.slice(2), oi = argv.indexOf("--out"), OUT = path.resolve(oi >= 0 ? argv.splice(oi, 2)[1] : path.join(__dirname, "..", "..", "film", "footage"));
const FPS = 30, ATLAS = "C:\\clients\\client-atlas", CRF = "17"; fs.mkdirSync(OUT, { recursive: true });
const TMP = rig.out("orbomi-film-");

const BACK = `<style>html,body{margin:0;height:100%;background:radial-gradient(90% 80% at 24% 12%,#eef0fb 0%,rgba(238,240,251,0) 70%),linear-gradient(160deg,#d3d9f2 0%,#c3cbea 52%,#aab5df 100%)}</style>`;
const CUR = `<style>html,body{margin:0;overflow:hidden;background:transparent}#c{position:absolute;left:0;top:0;width:26px;height:26px;transform:translate(1500px,420px);filter:drop-shadow(0 2px 3px rgba(20,24,50,.45))}
#r{position:absolute;left:-17px;top:-17px;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.75);opacity:0}</style>
<div id=c><div id=r></div><svg viewBox="0 0 26 26" width=26 height=26 style="position:absolute"><path d="M2 1l0 19 5-4.6 3.2 7.4 3.6-1.6-3.2-7.2 6.9-.5z" fill="#14172b" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
<script>let X=innerWidth*.34,Y=innerHeight*.8;const c=document.getElementById("c"),r=document.getElementById("r"),put=()=>c.style.transform="translate("+X+"px,"+Y+"px)";put();
window.to=(x,y,ms)=>new Promise(d=>{const a=X,b=Y,t0=performance.now();(function f(t){const p=Math.max(0,Math.min(1,(t-t0)/ms)),e=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;X=a+(x-a)*e;Y=b+(y-b)*e-Math.sin(Math.PI*p)*18;put();p<1?requestAnimationFrame(f):d()})(t0)});
window.tap=()=>r.animate([{opacity:.9,transform:"scale(.3)"},{opacity:0,transform:"scale(1.25)"}],{duration:420,easing:"ease-out"});
window.vis=v=>{c.style.opacity=v?1:0}</script>`;

async function stage(name, port, hubAt) {
  const big = hubAt ? 150 : 200, tasks = ["Send the Lumen proposal", "Review the portal login", "Prepare Thursday's call"].map((text, i) => ({ id: "film" + i, text, done: false })), st = { tasks, M: hubAt ? { x: 1240, y: 560 } : { x: 860, y: 520 }, settings: { hideInShares: false, theme: "light", wrapAt: "", quiet: false, deskChats: false, agentToast: false, size: big } };
  const A = await rig.start({ out: TMP, name, port, store: st, size: hubAt || [1120, 700] });
  await A.app.evaluate(({ BrowserWindow, screen }, h) => {
    const b = screen.getPrimaryDisplay().bounds, mk = (html, level, thru) => {
      const w = new BrowserWindow({ ...b, frame: false, transparent: thru, backgroundColor: thru ? "#00000000" : "#c9d0ee", hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, webPreferences: { backgroundThrottling: false } });
      w.setAlwaysOnTop(true, "screen-saver"); w.setIgnoreMouseEvents(true); w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html)); w.setBounds(thru ? b : { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height + 8 }); w.showInactive(); return w; };
    const all = BrowserWindow.getAllWindows(), hub = all.find((x) => /hub\.html/.test(x.webContents.getURL())), mas = all.find((x) => /index\.html/.test(x.webContents.getURL()));
    global.__film = { hub, mas, back: mk(h.BACK, 0, false), cur: mk(h.CUR, 0, true), showHub: !!h.hub };
    if (h.hub) { hub.setBounds({ x: 48, y: Math.round((b.height - h.hub[1]) / 2), width: h.hub[0], height: h.hub[1] }); hub.setAlwaysOnTop(true, "screen-saver"); } else hub.hide();
    global.__order = () => { const f = global.__film; f.back.moveTop(); if (f.showHub) f.hub.moveTop(); f.mas.moveTop(); f.cur.moveTop(); };
  }, { BACK, CUR, hub: hubAt });
  await sleep(900); await A.app.evaluate(() => global.__order());
  const cur = await until(() => A.app.windows().find((w) => /^data:/.test(w.url()) && w.url().includes("id%3Dc")) || null, 8000);
  const box = async (page, sel) => { const l = typeof sel === "string" ? page.locator(sel).first() : sel.first(); await l.scrollIntoViewIfNeeded().catch(() => {}); return l.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); };
  A.move = async (page, sel, ms = 800) => { const p = await box(page, sel), o = await A.app.evaluate((_e, m) => { const b = (m ? global.__film.mas : global.__film.hub).getBounds(); return [b.x, b.y]; }, page === A.mascot); await cur.evaluate(([x, y, t]) => window.to(x, y, t), [o[0] + p.x, o[1] + p.y, ms]); };
  A.tap = async (page, sel, ms) => { await A.move(page, sel, ms); await sleep(140); await cur.evaluate(() => window.tap()); const l = typeof sel === "string" ? page.locator(sel).first() : sel.first(); await l.evaluate((e) => { e.click(); if (/INPUT|TEXTAREA/.test(e.tagName)) e.focus(); }); };
  A.type = async (page, sel, text, ms = 45) => { const l = page.locator(sel).first(); await l.fill(""); for (let i = 1; i <= text.length; i++) { await l.fill(text.slice(0, i)); await sleep(ms); } };
  A.away = () => cur.evaluate(() => window.to(innerWidth * .4, innerHeight * .82, 900));
  A.cursor = (v) => cur.evaluate((x) => window.vis(x), v);
  A.T = (f, a) => A.mascot.evaluate(f, a);
  return A;
}

// the screen, without the real mouse; marks = where each thing happens, in seconds, for the editor
async function film(name, A, play) {
  const file = path.join(OUT, name + ".mp4"), marks = [];
  const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "info", "-y", "-filter_complex", "ddagrab=framerate=" + FPS + ":draw_mouse=0,hwdownload,format=bgra,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", CRF, "-g", String(FPS), "-movflags", "+faststart", file], { stdio: ["pipe", "ignore", "pipe"] });
  let log = ""; const on = new Promise((ok, no) => { ff.stderr.on("data", (d) => { log += d; if (/frame=\s*[1-9]/.test(log)) ok(); }); ff.on("exit", () => no(new Error("ffmpeg stopped: " + log.slice(-900)))); }); await on;
  const t0 = Date.now(), end = new Promise((r) => ff.on("exit", r));
  A.mark = (what) => { marks.push({ t: +((Date.now() - t0) / 1000).toFixed(2), what }); };
  let err = null; try { await play(); } catch (e) { err = e; }
  const stop = (Date.now() - t0) / 1000; ff.stdin.write("q"); await end;
  // the film starts about two seconds before ffmpeg says so: the marks are counted from its real first picture
  const len = +require("child_process").spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout, late = Math.max(0, len - stop); marks.forEach((m) => { m.t = +(m.t + late).toFixed(2); });
  fs.writeFileSync(path.join(OUT, name + ".json"), JSON.stringify({ file: name + ".mp4", seconds: +len.toFixed(1), marks }, null, 1));
  if (err) throw err; console.log("filmed  " + name + "  " + marks.length + " marks");
}
const hook = (A, ev, sid, dir, more) => A.post("/hook/claude", Object.assign({ hook_event_name: ev, session_id: sid, cwd: "C:\\work\\" + dir }, more));
const ask = (A, port, sid, dir, command) => { const o = { v: null }; fetch("http://127.0.0.1:" + port + "/hook/claude-perm", { method: "POST", headers: { "Content-Type": "application/json", "X-Orbomi-Token": JSON.parse(fs.readFileSync(path.join(A.data, "agent.json"), "utf8")).token }, body: JSON.stringify({ hook_event_name: "PermissionRequest", session_id: sid, cwd: "C:\\work\\" + dir, tool_name: "Bash", tool_input: { command } }) }).then((r) => r.text()).then((t) => { o.v = /deny/.test(t) ? "deny" : /allow/.test(t) ? "allow" : "none"; }).catch(() => { o.v = "err"; }); return o; };
const bubble = (A, re, ms = 12000) => until(() => A.mascot.evaluate((s) => { const b = document.querySelector("#bubble"), m = document.querySelector("#bub-more"); if (!b.classList.contains("out") && new RegExp(s).test(b.querySelector(".txt").textContent)) return b.querySelector(".txt").textContent; if (m && !m.hidden) m.click(); return ""; }, re.source), ms, 200);
const need = (v, what) => { if (!v) throw new Error("not on screen: " + what); return v; };

const SCENES = {
  /* 1. the heart of it: a focus, three agents finish without a word, one question gets through, the recap gives the rest back */
  async focus() {
    const port = 47861, A = await stage("focus", port); try {
      await sleep(2500); await A.T(() => window.__orbomiTest.qReset());
      await film("1-focus", A, async () => {
        A.mark("Orbomi idle on the desktop"); await sleep(2200);
        A.mark("a 25 minute focus starts"); await A.T(() => window.__orbomiTest.startFocus(25)); await sleep(5200);
        A.mark("two agent turns finish, one deploy fails, three emails arrive: nothing on screen");
        await A.run("s1", "shop", "Fix the cart total"); await sleep(900); await A.run("s1", "shop", "And the tests"); await sleep(700);
        await A.post("/event", { id: "r1", kind: "run", agent: "deploy", project: "C:\\work\\site", state: "run" }); await A.post("/event", { id: "r1", kind: "run", agent: "deploy", project: "C:\\work\\site", state: "err" });
        await A.app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => /index\.html/.test(x.webContents.getURL())); w.webContents.send("command", { type: "mail", m: { from: "Lina", subject: "Signed quote", url: "", kind: "google" }, more: 2 }); });
        await sleep(4200);
        await hook(A, "UserPromptSubmit", "s2", "api", { prompt: "Clean the logs" }); const p = ask(A, port, "s2", "api", "rm -r logs");
        need(await bubble(A, /wants to run/), "the question"); A.mark("an agent needs a decision: the only thing that gets through"); await sleep(3600);
        await A.tap(A.mascot, "#bub-act", 1100); A.mark("Allow once, answered from the desktop"); need(await until(() => p.v === "allow"), "the answer"); await sleep(3600);
        await A.T(() => window.__orbomiTest.age(20 * 60000)); A.mark("the focus ends (cut here: time is moved forward)"); await A.T(() => window.__orbomiTest.finishNow());
        need(await bubble(A, /Kept for you/), "kept for you"); A.mark("one bubble says what was kept"); await sleep(3200);
        await A.tap(A.mascot, "#bub-act", 900); A.mark("the recap: each line with its reason"); await sleep(6500);
      });
    } finally { await A.stop(); }
  },
  /* 2. every agent and assistant in one board */
  async board() {
    const port = 47862, A = await stage("board", port, [1120, 700]); try {
      await A.go("agents"); await sleep(1500); await A.T(() => window.__orbomiTest.qReset()); await sleep(900);
      await film("2-board", A, async () => {
        A.mark("an empty board"); await sleep(1500);
        await hook(A, "UserPromptSubmit", "b1", "shop", { prompt: "Fix the cart total" }); A.mark("agents start working"); await sleep(1300);
        await hook(A, "UserPromptSubmit", "b2", "api", { prompt: "Clean the logs" }); await sleep(1100);
        await hook(A, "UserPromptSubmit", "b3", "docs", { prompt: "Write the setup guide" }); await sleep(2400);
        await hook(A, "Stop", "b1", "shop"); A.mark("one is done"); await sleep(2200);
        await A.T(() => window.__orbomiTest.qReset()); const p = ask(A, port, "b2", "api", "npm publish"); A.mark("one is waiting for a decision"); await sleep(4200);
        const b = await bubble(A, /npm publish/); need(b, "the question"); await A.tap(A.mascot, "#bub-alt", 1100); A.mark("Deny, from the desktop"); need(await until(() => p.v === "deny"), "the answer"); await sleep(3000);
      });
    } finally { await A.stop(); }
  },
  /* 3. a request that comes back becomes a workflow; its result is opened, then signed */
  async workflow() {
    const A = await stage("workflow", 47863, [1120, 700]), h = A.hub; try {
      await A.go("agents"); await A.run("11111111-1111-4111-8111-111111111111", ATLAS, "Weekly client report, 14 December"); await A.run("22222222-2222-4222-8222-222222222222", ATLAS, "Weekly client report, 21 December"); await sleep(1500);
      await film("3-workflow", A, async () => {
        await A.T(() => window.__orbomiTest.qReset()); A.mark("the same request, twice already"); await sleep(2200);
        await A.run("33333333-3333-4333-8333-333333333333", ATLAS, "Weekly client report, 28 December"); need(await until(() => h.evaluate(() => window.__hubTest.work().sug)), "the proposal"); A.mark("third time: Orbomi proposes a workflow"); await sleep(1200); await A.T(() => window.__orbomiTest.qReset()); await sleep(2600);
        await A.tap(h, "#wf-sug .btn.primary", 1000); await sleep(900); A.mark("it gets a name and an owner"); await A.type(h, "#wf-name", "Client report"); await sleep(300); await A.type(h, "#wf-out", "A two-page report"); await sleep(300); await A.type(h, "#wf-owner", "Léa Martin"); await sleep(900);
        await A.tap(h, "#wf-go", 800); A.mark("the workflow exists, its three runs with it"); await sleep(3200);
        const row = h.locator(".wf-todo li").first(); await A.tap(h, row.locator(".btn", { hasText: "Open" }), 1000); A.mark("the result is opened first"); need(await until(async () => (await row.locator('.vd-b[data-v="ok"]:not(:disabled)').count()) === 1, 15000), "the three answers"); await sleep(1200);
        await A.tap(h, row.locator('.vd-b[data-v="ok"]'), 900); A.mark("then signed: Checked, Fixed or Tossed"); await sleep(3600);
      });
    } finally { await A.stop(); }
  },
  /* 4. it broke, it works again, what fixed it; it breaks again: the line is there */
  async lastfix() {
    const A = await stage("lastfix", 47864); let n = 0; const h = A.hub; try {
      const cmd = async (state) => { const id = "run-" + ++n, e = { id, kind: "run", agent: "deploy", project: "C:\\work\\shop" }; await A.post("/event", { ...e, state: "run" }); await A.post("/event", { ...e, state }); await sleep(250); return id; };
      await A.app.evaluate(() => { global.__film.hub.showInactive(); }); await A.go("agents"); const id = await cmd("done"); await h.evaluate((i) => document.querySelector('.cvc[data-id="' + i + '"]').click(), id); await sleep(300);
      await h.evaluate(() => [...document.querySelectorAll("#cv-sheet .btn")].find((b) => /Make it a workflow/.test(b.textContent)).click()); await sleep(300); await h.fill("#wf-name", "Deploy the shop"); await h.evaluate(() => document.querySelector("#wf-go").click()); await sleep(700);
      await A.app.evaluate(() => { global.__film.hub.hide(); global.__order(); }); await A.T(() => window.__orbomiTest.qReset()); await sleep(1500);
      await film("4-last-fix", A, async () => {
        await sleep(1200); await cmd("err"); need(await bubble(A, /failed/), "the failure"); A.mark("the deploy fails"); await sleep(3000);
        await cmd("done"); need(await bubble(A, /works again/), "works again"); A.mark("it works again: what fixed it?"); await sleep(1600);
        await A.move(A.mascot, "#bub-fix input", 900); await A.type(A.mascot, "#bub-fix input", "Renewed the hosting API key"); await sleep(500); await A.mascot.press("#bub-fix input", "Enter"); A.mark("one line, kept"); await A.away(); await sleep(2600);
        await cmd("err"); need(await bubble(A, /Last time/), "last time"); A.mark("it fails again: last time's fix is in the bubble"); await sleep(5000);
      });
    } finally { await A.stop(); }
  },
  /* 5. three commitments a week, at most */
  async week() {
    const A = await stage("week", 47865, [1120, 700]), h = A.hub; try {
      await A.go("tasks"); await A.T(() => window.__orbomiTest.qReset()); await sleep(1500);
      await film("5-week", A, async () => {
        A.mark("nothing promised yet"); await sleep(1500); const add = async (t) => { await A.tap(h, "#cm-add", 800); await sleep(350); await A.type(h, "#cm-title", t, 40); await sleep(300); await A.tap(h, "#cm-new button[type=submit]", 700); await sleep(900); };
        await add("Ship the client portal"); A.mark("a first commitment"); await add("January plan"); await add("Call the three suppliers"); A.mark("three: the week is full"); await sleep(1200);
        await A.tap(h, "#cm-add", 700); await A.type(h, "#cm-title", "One more", 45); await A.tap(h, "#cm-new button[type=submit]", 600); A.mark("a fourth is refused, with the reason"); await sleep(3600);
      });
    } finally { await A.stop(); }
  }
};
(async () => {
  const want = argv.length ? argv : Object.keys(SCENES); let bad = 0;
  for (const s of want) { if (!SCENES[s]) { console.log("unknown scene " + s + " (" + Object.keys(SCENES).join(", ") + ")"); bad++; continue; } try { await SCENES[s](); } catch (e) { bad++; console.error("FAILED  " + s + ": " + e.message.split("\n").slice(0, 4).join(" ")); } }
  console.log(bad ? bad + " failed" : "all filmed in " + OUT); process.exit(bad ? 1 : 0);
})();
