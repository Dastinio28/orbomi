// Brings the Mac files of one commit from GitHub's Macs into dist-mac/, once their tests are green: node tools/mac/fetch.js [owner/repo] [commit]
// Token: the one Git already holds for github.com, never stored here. Then: node tools/publish-release.js "notes"
"use strict";
const fs = require("fs"), path = require("path"), { execSync, execFileSync } = require("child_process"), ROOT = path.join(__dirname, "..", ".."), OUT = path.join(ROOT, "dist-mac");
const REPO = process.argv[2] || require(path.join(ROOT, "mac.js")).ID.repo, SHA = process.argv[3] || execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim();
const token = execSync("git credential fill", { input: "protocol=https\nhost=github.com\n\n" }).toString().match(/^password=(.*)$/m)[1].trim(), H = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "orbomi-release" };
const api = async (u) => { const r = await fetch(u.startsWith("https") ? u : `https://api.github.com/repos/${REPO}/actions/${u}`, { headers: H }); if (!r.ok) throw new Error(r.status + " " + u); return r; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0, last = ""; ; i++) {
    const run = (await (await api("runs?per_page=20&head_sha=" + SHA)).json()).workflow_runs.find((r) => r.name === "mac");
    const now = run ? run.status + (run.conclusion ? " " + run.conclusion : "") : "no run yet"; if (now !== last) console.log((last = now), run ? run.html_url : "");
    if (run && run.status === "completed") {
      if (run.conclusion !== "success") throw new Error("the Macs say " + run.conclusion + ": nothing fetched");
      const a = (await (await api(`runs/${run.id}/artifacts`)).json()).artifacts.find((x) => x.name === "mac"), zip = path.join(ROOT, "dist-mac.zip");
      fs.writeFileSync(zip, Buffer.from(await (await api(a.archive_download_url)).arrayBuffer())); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
      if (process.platform === "win32") execFileSync(path.join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", zip, "-C", OUT]); else execFileSync("unzip", ["-qo", zip, "-d", OUT]);
      fs.unlinkSync(zip); console.log(fs.readdirSync(OUT).join("\n")); return;
    }
    if (i > 240) throw new Error("no answer after an hour"); await wait(15000);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
