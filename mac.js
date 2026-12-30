"use strict";
/* Orbomi on a Mac (0.9.7): what Windows calls do on a PC, done the Mac way. Nothing here runs on Windows.
   The rule of this file: Orbomi never makes macOS ask the user for a permission on its own.
   - the app in front and its size come from the window list, which needs no permission. Window titles would need Screen
     Recording or Accessibility: they are not read. Sites are spotted by the browser extension instead
   - saved tokens are encrypted with a key kept in the login Keychain through Apple's own `security` tool, so an update of
     Orbomi never brings the "wants to use your keychain" question back
   - "open at sign-in" is a LaunchAgent of the user
   - updates are downloaded, checked and put in place by Orbomi (electron-updater needs an Apple certificate)
   Two questions are left to macOS itself, once each: showing notifications (the first one), and controlling Spotify or
   Apple Music (the first time Play is used). */
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { execFile, execFileSync, spawn } = require("child_process");
const ID = { product: "Orbomi", appId: "app.veyra.beta", repo: "Dastinio28/orbomi", home: ".orbomi", hook: "orbomi-hook", route: "hook" };
const on = process.platform === "darwin";
const HOME = os.homedir(), LIB = path.join(HOME, "Library");
const run = (cmd, args, o = {}) => new Promise((res) => execFile(cmd, args, { encoding: "utf8", timeout: 20000, ...o }, (err, out, er) => res({ ok: !err, out: String(out || ""), err: String(er || (err && err.message) || "") })));

/* ---------- the window in front (native.js gives the same object on Windows) ---------- */
// the names the rest of Orbomi knows apps by
const PROC = {
  "google chrome": "chrome", "microsoft edge": "msedge", "brave browser": "brave", terminal: "windowsterminal", iterm2: "wezterm-gui", ghostty: "wezterm-gui", kitty: "wezterm-gui", wezterm: "wezterm-gui",
  "visual studio code": "code", "code - insiders": "code - insiders", "intellij idea": "idea64", pycharm: "pycharm64", webstorm: "webstorm64", rider: "rider64", goland: "goland64", clion: "clion64", xcode: "devenv", music: "applemusic"
};
const procOf = (n) => PROC[String(n).toLowerCase()] || String(n);
function native() {
  if (!on) return null;
  const koffi = require("koffi"), FW = "/System/Library/Frameworks/";
  const cf = koffi.load(FW + "CoreFoundation.framework/CoreFoundation"), cg = koffi.load(FW + "CoreGraphics.framework/CoreGraphics"), objc = koffi.load("/usr/lib/libobjc.A.dylib");
  koffi.load(FW + "AppKit.framework/AppKit");
  koffi.struct("VQ_CGRect", { x: "double", y: "double", w: "double", h: "double" });
  const list = cg.func("void* CGWindowListCopyWindowInfo(uint32_t option, uint32_t window)"), rectOf = cg.func("bool CGRectMakeWithDictionaryRepresentation(void* dict, _Out_ VQ_CGRect* rect)"), button = cg.func("bool CGEventSourceButtonState(int32_t state, uint32_t button)");
  const count = cf.func("intptr_t CFArrayGetCount(void* a)"), at = cf.func("void* CFArrayGetValueAtIndex(void* a, intptr_t i)"), get = cf.func("void* CFDictionaryGetValue(void* d, void* k)");
  const num = cf.func("bool CFNumberGetValue(void* n, intptr_t type, _Out_ int32_t* v)"), cstr = cf.func("bool CFStringGetCString(void* s, _Out_ uint8_t* buf, intptr_t size, uint32_t enc)"), mk = cf.func("void* CFStringCreateWithCString(void* alloc, const char* s, uint32_t enc)"), release = cf.func("void CFRelease(void* o)");
  const U8 = 0x08000100, key = (s) => mk(null, s, U8), K = { pid: key("kCGWindowOwnerPID"), name: key("kCGWindowOwnerName"), layer: key("kCGWindowLayer"), bounds: key("kCGWindowBounds"), alpha: key("kCGWindowAlpha") };
  const int = (d, k) => { const n = get(d, k), v = [0]; return n && num(n, 3, v) ? v[0] : 0; };                 // 3 = kCFNumberSInt32Type
  const text = (d, k) => { const s = get(d, k); if (!s) return ""; const b = Buffer.alloc(512); if (!cstr(s, b, b.length, U8)) return ""; return b.toString("utf8", 0, b.indexOf(0)); };
  const cls = objc.func("void* objc_getClass(const char* name)"), sel = objc.func("void* sel_registerName(const char* name)");
  const byPid = objc.func("objc_msgSend", "void*", ["void*", "void*", "int32_t"]), plain = objc.func("objc_msgSend", "bool", ["void*", "void*"]);
  return {
    foreground() {
      const l = list(1 | 16, 0); if (!l) return null;                                        // on screen only, without the desktop: front to back
      try {
        for (let i = 0, n = Number(count(l)); i < n; i++) {
          const d = at(l, i); if (int(d, K.layer) !== 0) continue;                           // 0 = normal windows: not the Dock, the menu bar or her own
          const r = {}, b = get(d, K.bounds); if (!b || !rectOf(b, r) || r.w < 60 || r.h < 60) continue;
          const name = text(d, K.name), pid = int(d, K.pid);
          return { proc: procOf(name), title: name, klass: "", rect: { x: r.x, y: r.y, w: r.w, h: r.h }, pid, caption: false, hwnd: pid };
        }
        return null;
      } finally { release(l); }
    },
    // "Back to work": the app steps back, as with Command H
    minimize(pid) { try {   // hides the whole app; what hide answers is not reliable
      const a = byPid(cls("NSRunningApplication"), sel("runningApplicationWithProcessIdentifier:"), Number(pid)); if (a) plain(a, sel("hide")); return !!a; } catch (_) { return false; } },
    buttons() { try { return button(0, 0) || button(0, 1); } catch (_) { return false; } },
    envChanged: () => true
  };
}

/* ---------- the key that encrypts saved tokens (same shape as Electron's safeStorage) ---------- */
let KEY = null;
function key() {
  if (KEY) return KEY;
  const dir = require("electron").app.getPath("userData"), f = path.join(dir, "secret.key"), svc = ID.product + " data key";
  const parse = (s) => { const b = Buffer.from(String(s || "").trim(), "base64"); return b.length === 32 ? b : null; };
  try { KEY = parse(fs.readFileSync(f, "utf8")); if (KEY) return KEY; } catch (_) {}
  const fresh = crypto.randomBytes(32), test = !!process.env.ORBOMI_USERDATA;                 // tests never touch the Keychain
  const read = () => { try { return parse(execFileSync("/usr/bin/security", ["find-generic-password", "-a", ID.appId, "-s", svc, "-w"], { encoding: "utf8", timeout: 8000, stdio: ["ignore", "pipe", "ignore"] })); } catch (_) { return null; } };
  if (!test) {
    KEY = read(); if (KEY) return KEY;
    try { execFileSync("/usr/bin/security", ["-i"], { input: `add-generic-password -a "${ID.appId}" -s "${svc}" -w "${fresh.toString("base64")}"\n`, timeout: 8000, stdio: ["pipe", "ignore", "ignore"] }); } catch (_) {}      // by stdin: never on a command line
    KEY = read(); if (KEY) return KEY;
  }
  KEY = fresh;                                                                               // no Keychain here (a server, a locked one): a file only this user can read
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, fresh.toString("base64"), { mode: 0o600 });
  return KEY;
}
const safeStorage = {
  isEncryptionAvailable: () => { try { return !!key(); } catch (_) { return false; } },
  encryptString(s) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key(), iv), b = Buffer.concat([c.update(String(s), "utf8"), c.final()]); return Buffer.concat([Buffer.from("M1"), iv, c.getAuthTag(), b]); },
  decryptString(b) { b = Buffer.from(b); if (b.toString("latin1", 0, 2) !== "M1") throw new Error("not ours"); const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(2, 14)); d.setAuthTag(b.subarray(14, 30)); return Buffer.concat([d.update(b.subarray(30)), d.final()]).toString("utf8"); }
};

/* ---------- open at sign-in ---------- */
const agentFile = () => path.join(process.env.ORBOMI_AGENTS_DIR || path.join(LIB, "LaunchAgents"), ID.appId + ".login.plist");
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${ID.appId}.login</string>
  <key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>--login</string></array>
  <key>AssociatedBundleIdentifiers</key><string>${ID.appId}</string>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
  <key>ProcessType</key><string>Interactive</string>
  <key>RunAtLoad</key><true/>
</dict></plist>
`;
const autostart = () => fs.existsSync(agentFile());
function setAutostart(yes) { if (!yes) return fs.rmSync(agentFile(), { force: true }); fs.mkdirSync(path.dirname(agentFile()), { recursive: true }); fs.writeFileSync(agentFile(), plist()); }
// the app was moved since: the entry follows it
function refreshAutostart() { try { if (autostart() && fs.readFileSync(agentFile(), "utf8") !== plist()) setAutostart(true); } catch (_) {} }

/* ---------- browsers, links, terminals ---------- */
const appDir = (name) => ["/Applications", path.join(HOME, "Applications")].map((d) => path.join(d, name + ".app")).find((f) => fs.existsSync(f)) || null;
const browser = (id) => appDir(id === "edge" ? "Microsoft Edge" : "Google Chrome");
const openBrowser = (app) => spawn("/usr/bin/open", ["-a", app], { detached: true, stdio: "ignore" }).unref();
const hasProto = async (p) => { try { return !!require("electron").app.getApplicationNameForProtocol(p + "://"); } catch (_) { return false; } };
const sh = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
// a small file Terminal opens by itself: driving Terminal from here would need a permission
function openTerminal(cwd, command) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "orbomi-")), "open.command");
  fs.writeFileSync(f, `#!/bin/zsh -l\nrm -f ${sh(f)}\ncd ${sh(cwd)} && clear\n${command}\nexec /bin/zsh -l\n`, { mode: 0o700 });
  spawn("/usr/bin/open", [f], { detached: true, stdio: "ignore" }).unref();
  return true;
}
/* The extension: Chrome loads it from a folder. Inside the app it would vanish at each update, so it has its own place */
function extDir(src, data) {
  const to = path.join(data, "extension"), v = (d) => { try { return fs.readFileSync(path.join(d, "manifest.json"), "utf8") + fs.readFileSync(path.join(d, "shared.js"), "utf8"); } catch (_) { return ""; } };
  try { if (v(to) !== v(src)) fs.cpSync(src, to, { recursive: true, force: true }); return to; } catch (_) { return src; }
}

/* ---------- music: Spotify and Apple Music, when they are open ---------- */
const PLAYERS = ["Spotify", "Music"];
async function media(act, re) {
  const sessions = [];
  for (const p of PLAYERS) {
    const app = p === "Music" ? "Apple Music" : p; if (re && !new RegExp(re, "i").test(app)) continue;
    if (!(await run("/usr/bin/pgrep", ["-x", p])).ok) continue;                               // never opens a player just to look at it
    const st = await run("/usr/bin/osascript", ["-e", `tell application "${p}" to return player state as string`], { timeout: 60000 }); if (!st.ok) continue;
    const status = /playing/i.test(st.out) ? "Playing" : /paused/i.test(st.out) ? "Paused" : "Stopped"; let result = "none";
    if (act === "play" && status !== "Playing" || act === "pause" && status === "Playing") result = act + ":" + ((await run("/usr/bin/osascript", ["-e", `tell application "${p}" to ${act}`])).ok ? "True" : "False");
    sessions.push({ app, status, result });
  }
  return { ok: true, sessions, acted: sessions.some((s) => /:True$/.test(s.result)) };
}

/* ---------- the team set by an IT department: a configuration profile (TeamCode), or a file for every user ---------- */
async function policyCode() {
  for (const f of [path.join("/Library/Managed Preferences", os.userInfo().username, ID.appId + ".plist"), "/Library/Managed Preferences/" + ID.appId + ".plist"]) {
    if (!fs.existsSync(f)) continue; const r = await run("/usr/bin/plutil", ["-extract", "TeamCode", "raw", f]); if (r.ok && r.out.trim()) return r.out.trim();
  }
  try { const j = JSON.parse(fs.readFileSync("/Library/Application Support/" + ID.product + "/team.json", "utf8")); return j.team || j.teamCode || null; } catch (_) { return null; }
}

/* ---------- Claude Code hooks and `orbomi run`: two small shell scripts in ~/.orbomi/bin ---------- */
const binDir = () => path.join(HOME, ID.home, "bin"), dataDir = () => path.join(LIB, "Application Support", ID.product);
const HEAD = (d) => `DIR="$HOME/Library/Application Support/${ID.product}"\n${d}PORT=; TOKEN=\nif [ -f "$DIR/agent.env" ]; then PORT=$(sed -n 's/^PORT=//p' "$DIR/agent.env" | tr -d '\\r'); TOKEN=$(sed -n 's/^TOKEN=//p' "$DIR/agent.env" | tr -d '\\r'); fi\n`;
const HOOK = `#!/bin/sh
# Run by Claude Code each time something happens. Orbomi open: the event goes to its local door (127.0.0.1).
# Orbomi closed: the event waits in inbox.jsonl until it opens. Prints nothing, always exits 0: an agent is never slowed or stopped.
SRC="\${1:-claude}"; [ "$SRC" = dismiss ] && exit 0
${HEAD('if [ "$2" = --dir ] && [ -n "$3" ]; then DIR="$3"; fi\n')}T=$(mktemp -t orbomi) || exit 0
trap 'rm -f "$T"' EXIT
cat > "$T"
if [ -n "$PORT" ] && curl -sf -m 3 -o /dev/null -X POST -H "X-Orbomi-Token: $TOKEN" -H "Content-Type: application/json" --data-binary "@$T" "http://127.0.0.1:$PORT/${ID.route}/$SRC" 2>/dev/null; then exit 0; fi
{ IFS= read -r APP; IFS= read -r JS; } < "$DIR/app-path" 2>/dev/null || exit 0
[ -x "$APP" ] && ELECTRON_RUN_AS_NODE=1 "$APP" "$JS" keep "$SRC" "$DIR" < "$T" >/dev/null 2>&1
exit 0
`;
const CLI = `#!/bin/sh
# orbomi run <command>: reports its start and its end to Orbomi, exit code unchanged
[ "$1" = run ] && shift
[ $# -eq 0 ] && { echo "Usage: orbomi run <command>"; exit 1; }
${HEAD("")}ID="run-$$-$(date +%s)"
esc() { printf %s "$1" | tr -d '\\000-\\037' | sed 's/\\\\/\\\\\\\\/g; s/"/\\\\"/g'; }
NAME=$(esc "$(basename "$1")"); WHERE=$(esc "$PWD")
tell() { [ -n "$PORT" ] && curl -s -m 2 -o /dev/null -X POST -H "X-Orbomi-Token: $TOKEN" -H "Content-Type: application/json" --data "{\\"id\\":\\"$ID\\",\\"agent\\":\\"$NAME\\",\\"kind\\":\\"run\\",\\"state\\":\\"$1\\",\\"project\\":\\"$WHERE\\"}" "http://127.0.0.1:$PORT/event" >/dev/null 2>&1; }
tell run
"$@"; RC=$?
if [ $RC -eq 0 ]; then tell done; else tell err; fi
exit $RC
`;
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== s) fs.writeFileSync(f, s); fs.chmodSync(f, 0o755); };
// where the hook finds Orbomi when it is closed: written at each start, so moving or updating the app changes nothing
function notePath(dir) { try { fs.writeFileSync(path.join(dir, "app-path"), process.execPath + "\n" + __filename + "\n"); } catch (_) {} }
// ~/.orbomi/bin joins the PATH of new terminals, with one marked line
function addToPath() {
  const mark = "# Orbomi: the `orbomi` command", line = `\n${mark}\nexport PATH="$HOME/${ID.home}/bin:$PATH"\n`;
  for (const n of [".zprofile", ...[".bash_profile"].filter((x) => fs.existsSync(path.join(HOME, x)))]) { const f = path.join(HOME, n), t = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : ""; if (!t.includes(`$HOME/${ID.home}/bin`)) fs.appendFileSync(f, line); }
}
// the app run as a small program by the hook, while Orbomi is closed (same rules as hook/orbomi-hook.cs)
async function keep(src, dir) {
  const b = JSON.parse(fs.readFileSync(0, "utf8")), f = path.join(dir, "inbox.jsonl"), ev = b.hook_event_name;
  if (src !== "claude" || !["UserPromptSubmit", "Stop", "Notification", "SessionEnd"].includes(ev)) return;
  if (typeof b.prompt === "string") b.prompt = b.prompt.slice(0, 200); delete b.last_assistant_message; delete b["last-assistant-message"];
  const e = { src, t: Date.now(), body: b };
  if (ev === "Stop") { const t = await require("./agents.js").readTranscript(b.transcript_path); if (t) { if (t.q) t.q = t.q.slice(0, 200); e.tr = t; } }
  if (fs.existsSync(f) && fs.statSync(f).size > 8 * 1024 * 1024) return;
  fs.appendFileSync(f, JSON.stringify(e) + "\n");
}

/* ---------- updates ---------- */
const bundle = () => { const m = process.execPath.match(/^(.*?\.app)\/Contents\/MacOS\//); return m ? m[1] : null; };
const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/* Same events as electron-updater, so main.js drives both the same way. The new app is downloaded next to the data, its
   sha512 and its signature are checked, and it takes the place of the old one once Orbomi has quit. */
function createUpdater({ version, dir, log, feed }) {
  const H = {}, emit = (n, a) => (H[n] || []).forEach((f) => f(a)), base = feed || `https://github.com/${ID.repo}/releases/latest/download/`, tmp = path.join(dir, "update");
  let ready = null, busy = false, placed = false;
  async function check() {
    const app = bundle();
    if (busy || ready || !app) return;
    if (/^\/Volumes\/|\/AppTranslocation\//.test(app)) return log("not in Applications yet: no updates from here");
    busy = true;
    try {
      emit("checking-for-update");
      const r = await fetch(base + "latest-mac.json", { cache: "no-store" }); if (!r.ok) throw new Error("latest-mac.json " + r.status);
      const j = await r.json(), f = j.files && j.files[process.arch === "arm64" ? "arm64" : "x64"];
      if (!f || !/^\d+\.\d+\.\d+$/.test(j.version) || !/^[\w.-]+\.zip$/.test(f.name) || !newer(j.version, version)) return emit("update-not-available");
      fs.accessSync(path.dirname(app), fs.constants.W_OK);
      emit("update-available", { version: j.version });
      fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
      const zip = path.join(tmp, "app.zip"), res = await fetch(base + f.name); if (!res.ok) throw new Error(f.name + " " + res.status);
      const h = crypto.createHash("sha512"), out = fs.createWriteStream(zip), total = Number(f.size) || 1; let n = 0, said = -1;
      for await (const c of res.body) { h.update(c); n += c.length; if (!out.write(c)) await new Promise((ok) => out.once("drain", ok)); const p = Math.min(100, Math.floor(n / total * 100)); if (p !== said) { said = p; emit("download-progress", { percent: p }); } }
      await new Promise((ok, no) => { out.on("error", no); out.end(ok); });
      if (h.digest("base64") !== f.sha512) throw new Error("the download is not the published file");
      if (!(await run("/usr/bin/ditto", ["-x", "-k", zip, tmp], { timeout: 120000 })).ok) throw new Error("can't unpack");
      fs.rmSync(zip, { force: true });
      const name = fs.readdirSync(tmp).find((x) => x.endsWith(".app")), next = name && path.join(tmp, name); if (!next) throw new Error("no app inside");
      const info = path.join(next, "Contents", "Info.plist"), val = async (k) => (await run("/usr/bin/plutil", ["-extract", k, "raw", info])).out.trim();
      if (await val("CFBundleIdentifier") !== ID.appId || await val("CFBundleShortVersionString") !== j.version) throw new Error("not the expected app");
      const sig = await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", next], { timeout: 60000 }); if (!sig.ok) throw new Error("signature: " + sig.err.slice(0, 200));
      ready = { next, app }; emit("update-downloaded", { version: j.version });
    } catch (e) { emit("error", e); } finally { busy = false; }
  }
  // waits for Orbomi to be gone, swaps the two apps, puts the old one back if anything fails
  function place(reopen) {
    if (!ready || placed) return; placed = true;
    const script = `i=0; while kill -0 "$1" 2>/dev/null && [ $i -lt 150 ]; do sleep 0.2; i=$((i+1)); done
kill -0 "$1" 2>/dev/null && exit 1
rm -rf "$4/old.app"
if mv "$3" "$4/old.app"; then if mv "$2" "$3"; then echo "$(date -u +%FT%TZ) in place" >> "$4/../update.log"; else rm -rf "$3"; mv "$4/old.app" "$3"; echo "$(date -u +%FT%TZ) could not be put in place" >> "$4/../update.log"; fi; fi
rm -rf "$4"
[ "$5" = 1 ] && /usr/bin/open "$3"
exit 0`;
    spawn("/bin/sh", ["-c", script, "orbomi-update", String(process.pid), ready.next, ready.app, tmp, reopen ? "1" : "0"], { detached: true, stdio: "ignore", cwd: "/" }).unref();
  }
  return { on: (n, f) => { (H[n] = H[n] || []).push(f); }, checkForUpdates: check, quitAndInstall() { place(true); require("electron").app.quit(); }, installOnQuit: () => place(false) };
}

/* ---------- the menu bar: without an Edit menu, copy and paste do nothing in a Mac app ---------- */
function menu(open, close) {
  return [{ label: ID.product, submenu: [{ role: "about" }, { type: "separator" }, { label: "Open " + ID.product, accelerator: "Command+O", click: open }, { type: "separator" }, { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" }, { role: "quit" }] },
    { role: "editMenu" }, { label: "Window", submenu: [{ role: "minimize" }, { role: "zoom" }, { label: "Close", accelerator: "Command+W", click: close }, { role: "togglefullscreen" }] }];
}

module.exports = { on, ID, native, safeStorage, autostart, setAutostart, refreshAutostart, browser, openBrowser, hasProto, openTerminal, extDir, media, policyCode, binDir, dataDir, HOOK, CLI, put, notePath, addToPath, createUpdater, menu, newer, procOf };
if (process.argv[2] === "keep" && process.env.ELECTRON_RUN_AS_NODE) keep(process.argv[3], process.argv[4]).catch(() => {});
