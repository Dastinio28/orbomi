// Are the coloured words of the app readable by day and by night? Measured in the real app.   node tools/contrast-test.js [folder for the pictures]
// 4.5 is the usual floor for small text. Test data only (tools/app-rig.js). Needs Playwright (NODE_PATH).
"use strict";
const fs = require("fs"), path = require("path"), rig = require("./app-rig.js");
const T = rig.checker(), { sleep } = rig, PORT = 47869;
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : rig.out("orbomi-contrast-"); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const A = await rig.start({ out: OUT, name: "contrast", port: PORT }), t = (f, a) => A.hub.evaluate(f, a);
  await A.go("agents"); await t(() => window.orbomi.agentsConnect("claude"));
  await A.post("/hook/claude", { hook_event_name: "UserPromptSubmit", session_id: "c1", cwd: "C:\\work\\api", prompt: "Clean the old logs" });
  const token = JSON.parse(fs.readFileSync(path.join(A.data, "agent.json"), "utf8")).token;
  const ask = () => fetch("http://127.0.0.1:" + PORT + "/hook/claude-perm", { method: "POST", headers: { "Content-Type": "application/json", "X-Orbomi-Token": token }, body: JSON.stringify({ hook_event_name: "PermissionRequest", session_id: "c1", cwd: "C:\\work\\api", tool_name: "Bash", tool_input: { command: "rm -r logs/2025" } }) }).catch(() => {});
  ask(); await sleep(1200); await A.hub.click('.cvc[data-id="claude:c1"]'); await sleep(400);
  // words that only show in some moments: the same markup, put on the page for the measure
  await t(() => { const d = document.createElement("div"); d.id = "ct"; d.innerHTML = '<div class="sh-kv"><div class="wt hot"><dt>Waited</dt><dd>12 min</dd></div></div><span class="pill ok">On</span><div class="int on"><div class="int-top"><div><small>Connected</small></div></div></div><div class="setup ok"><span class="setup-st">Connected</span></div>'; document.querySelector(".pane").append(d); });
  const SEL = [".cvc .ask", ".conn.on .c-txt small", "#ct .wt.hot dd", "#ct .pill.ok", "#ct .int-top small", "#ct .setup-st"];
  for (const theme of ["light", "dark"]) {
    await t((x) => window.__hubTest.theme(x), theme); await sleep(700);
    if (!(await A.hub.locator(SEL[0]).count())) { ask(); await A.hub.waitForSelector(SEL[0]); await sleep(400); }      // a question is only held for 45 seconds
    for (const s of SEL) {
      const r = await t((sel) => {
        const e = document.querySelector(sel); if (!e) return null;
        const num = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; }, lum = (c) => { const f = c.slice(0, 3).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
        const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
        let bg = document.documentElement.classList.contains("dark") ? [44, 49, 88, 1] : [238, 240, 251, 1]; const up = [];          // the pane is a gradient: its lightest (night) or a middling (day) tone
        for (let x = e; x && !x.classList.contains("pane"); x = x.parentElement) up.unshift(num(getComputedStyle(x).backgroundColor));
        up.forEach((c) => { bg = over(c, bg); });
        const a = lum(over(num(getComputedStyle(e).color), bg)), b = lum(bg); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 10) / 10;
      }, s);
      T.check(theme + ": " + s, r >= 4.5, r);
    }
    await A.shot(theme);
  }
  T.check("no error in the pages", !A.errors.length, A.errors.join(" | ")); await A.stop(); process.exit(T.end());
})().catch((e) => { console.error("ERROR", e); process.exit(1); });
