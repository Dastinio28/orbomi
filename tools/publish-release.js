// Publishes dist/ (Windows) and dist-mac/ (the "mac" artifact of the mac workflow) as a GitHub release of Dastinio28/orbomi (node tools/publish-release.js "notes").
// A draft until every file is there: the download links and the installed apps never meet a half-filled release.
// Token: the one Git already holds for github.com (git credential fill), never stored here.
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const pkg = require("../package.json"), tag = "v" + pkg.version, REPO = "Dastinio28/orbomi";
const token = execSync("git credential fill", { input: "protocol=https\nhost=github.com\n\n" }).toString().match(/^password=(.*)$/m)[1].trim();
const H = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "orbomi-release" };
const dist = path.join(__dirname, "..", "dist"), mac = path.join(__dirname, "..", "dist-mac");
// The old download links (…/Vulqen-Setup.exe, …/Veyra-Setup.exe) keep working: the same installer is uploaded under those names too.
const assets = [["Orbomi-Setup.exe"], ["Orbomi-Setup.exe.blockmap"], ["latest.yml"], ["Orbomi-beta.exe"], ["Orbomi-Team.msi"], ["Orbomi-Extension.zip"], ["Orbomi-Setup.exe", "Vulqen-Setup.exe"], ["Orbomi-Setup.exe", "Veyra-Setup.exe"]];
const MAC = ["Orbomi-mac-arm64.zip", "Orbomi-mac-x64.zip", "Orbomi-mac-arm64.dmg", "Orbomi-mac-x64.dmg", "latest-mac.json"];
{ const need = (f) => { if (!fs.existsSync(f)) throw new Error("missing: " + f); return f; }, sha = (f) => require("crypto").createHash("sha512").update(fs.readFileSync(f)).digest("base64");
  MAC.forEach((n) => need(path.join(mac, n))); const j = JSON.parse(fs.readFileSync(path.join(mac, "latest-mac.json"), "utf8"));
  if (j.version !== pkg.version || Object.values(j.files).some((x) => sha(path.join(mac, x.name)) !== x.sha512)) throw new Error("dist-mac is not " + pkg.version + ": download the artifact of this version's mac workflow");
  const y = fs.readFileSync(need(path.join(dist, "latest.yml")), "utf8"); if (!y.includes("version: " + pkg.version) || !y.includes(sha(need(path.join(dist, "Orbomi-Setup.exe"))))) throw new Error("dist is not " + pkg.version + ": run npm run build:win"); }
(async () => {
  const notes = process.argv[2] || "Orbomi " + pkg.version;
  let r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: H });   // the list, not /tags: it also shows a draft left by a failed run
  let rel = ((await r.json()) || []).find((x) => x.tag_name === tag) || null;
  if (!rel) {
    r = await fetch(`https://api.github.com/repos/${REPO}/releases`, { method: "POST", headers: H, body: JSON.stringify({ tag_name: tag, name: "Orbomi " + pkg.version, body: notes, draft: true }) });
    rel = await r.json(); if (!r.ok) throw new Error(JSON.stringify(rel));
  }
  let bad = 0;
  for (const [file, name = file, dir = dist] of [...assets, ...MAC.map((n) => [n, n, mac])]) {
    const f = path.join(dir, file); if (!fs.existsSync(f)) { console.log("skip", file); continue; }
    const old = (rel.assets || []).find((a) => a.name === name);
    if (old) await fetch(old.url, { method: "DELETE", headers: H });
    const up = await fetch(rel.upload_url.replace(/\{.*\}$/, "") + "?name=" + encodeURIComponent(name), { method: "POST", headers: { ...H, "Content-Type": "application/octet-stream" }, body: fs.readFileSync(f) });
    if (!up.ok) bad++;
    console.log(up.ok ? "uploaded" : "FAILED", name, up.status);
  }
  if (bad) throw new Error(bad + " upload(s) failed: run it again" + (rel.draft ? ", the release is still a draft" : ""));
  r = await fetch(`https://api.github.com/repos/${REPO}/releases/${rel.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ draft: false, make_latest: "true" }) });
  if (!r.ok) throw new Error(await r.text()); rel = await r.json();
  console.log(rel.html_url);
})().catch((e) => { console.error(e); process.exit(1); });
