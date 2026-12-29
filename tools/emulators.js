// Starts the Firebase emulators (Firestore with this repo's rules, and Auth) for a test, on free ports, with a made-up project.
// Nothing reaches the real servers and nothing is deployed. Needs the firebase CLI and Java.
// Several tests at once: `node tools/emulators.js` leaves one pair running and prints ORBOMI_TEST_EMU=...; tests started with that variable share it.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), net = require("net"), { spawn, execFileSync } = require("child_process");
const free = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
async function emulators() {
  const shared = (process.env.ORBOMI_TEST_EMU || "").split(","); if (shared.length === 2) return { fs: shared[0], auth: shared[1], project: "demo-orbomi", env: shared.join(), stop() {}, log: () => "" };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-emu-")), P = [await free(), await free(), await free(), await free(), await free()];
  fs.copyFileSync(path.join(__dirname, "..", "firestore.rules"), path.join(dir, "firestore.rules"));
  const at = (port) => ({ host: "127.0.0.1", port });
  fs.writeFileSync(path.join(dir, "firebase.json"), JSON.stringify({ firestore: { rules: "firestore.rules" }, emulators: { firestore: { ...at(P[0]), websocketPort: P[4] }, auth: at(P[1]), hub: at(P[2]), logging: at(P[3]), ui: { enabled: false }, singleProjectMode: false } }));
  const p = spawn("firebase", ["emulators:start", "--only", "firestore,auth", "--project", "demo-orbomi"], { cwd: dir, shell: true, windowsHide: true, env: { ...process.env, CI: "1" } });
  let out = ""; p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { out += d; });
  const stop = () => { try { execFileSync("taskkill", ["/pid", String(p.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true }); } catch (_) {} };      // this process and its own children only
  process.on("exit", stop);
  const t0 = Date.now(); while (!/All emulators ready/.test(out)) { if (Date.now() - t0 > 90000 || p.exitCode !== null) { stop(); throw new Error("emulators: " + out.slice(-1500)); } await new Promise((r) => setTimeout(r, 200)); }
  return { fs: "127.0.0.1:" + P[0], auth: "127.0.0.1:" + P[1], project: "demo-orbomi", env: "127.0.0.1:" + P[0] + ",127.0.0.1:" + P[1], stop, log: () => out };
}
module.exports = { emulators };
if (require.main === module) emulators().then((E) => { console.log("ORBOMI_TEST_EMU=" + E.env); setInterval(() => {}, 1e6); }, (e) => { console.error(e.message); process.exit(1); });
