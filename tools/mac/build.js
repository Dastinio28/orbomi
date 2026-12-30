// Builds Orbomi for Mac, on a Mac (GitHub Actions, .github/workflows/mac.yml): node tools/mac/build.js
// out: dist-mac/Orbomi-mac-{arm64,x64}.{zip,dmg} and latest-mac.json (read by install.sh and by the installed apps).
// No Apple certificate: the app gets a local ("ad hoc") signature, which Macs with an Apple chip need to start it at all.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", ".."), pkg = require(path.join(ROOT, "package.json")), { ID } = require(path.join(ROOT, "mac.js")), OUT = path.join(ROOT, "dist-mac");
const FILE = ID.product.replace(/ /g, "-"), SCHEMES = process.env.MAC_SCHEMES ? process.env.MAC_SCHEMES.split(",") : ["orbomi", "vulqen"];
const sh = (c, a) => execFileSync(c, a, { cwd: ROOT, stdio: "inherit" });
(async () => {
  const { build, Platform, Arch } = require("electron-builder"), files = {};
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const arch of ["arm64", "x64"]) {
    const b = JSON.parse(JSON.stringify(pkg.build)); for (const k of ["win", "nsis", "msi", "portable", "publish"]) delete b[k];
    Object.assign(b, {
      directories: { output: "dist-mac/" + arch }, npmRebuild: false, compression: "normal", electronVersion: pkg.build.electronVersion || pkg.devDependencies.electron,
      files: b.files.map((f) => f.replace("/!(win32_x64)", "")), asarUnpack: [],      // koffi also looks for its binary in Resources/koffi: only the one of this chip goes there
      extraResources: [...b.extraResources.filter((r) => r.from === "extension"), { from: `node_modules/koffi/build/koffi/darwin_${arch}`, to: `koffi/build/koffi/darwin_${arch}` }],
      protocols: [{ name: ID.product, schemes: SCHEMES }],
      mac: { target: ["dmg"], icon: "build/icon.png", category: "public.app-category.productivity", identity: "-", hardenedRuntime: false, gatekeeperAssess: false, artifactName: `${FILE}-mac-${arch}.\${ext}`, extendInfo: { NSAppleEventsUsageDescription: "Orbomi plays and pauses your playlist when you click Play or Pause." } },
      dmg: { sign: false, title: ID.product, writeUpdateInfo: false }
    });
    await build({ targets: Platform.MAC.createTarget("dmg", Arch[arch]), config: b, publish: "never", projectDir: ROOT });
    const dir = path.join(OUT, arch), app = fs.readdirSync(dir).filter((d) => /^mac/.test(d)).map((d) => path.join(dir, d, ID.product + ".app")).find((f) => fs.existsSync(f)), name = `${FILE}-mac-${arch}.zip`, zip = path.join(OUT, name);
    if (!fs.existsSync(path.join(app, "Contents/Resources/koffi/build/koffi/darwin_" + arch, "koffi.node"))) throw new Error("koffi.node is not in the app: " + JSON.stringify(fs.readdirSync(path.join(ROOT, "node_modules/koffi"))));
    sh("codesign", ["--verify", "--deep", "--strict", app]);
    sh("ditto", ["-c", "-k", "--norsrc", "--noextattr", "--keepParent", app, zip]);
    fs.renameSync(path.join(dir, `${FILE}-mac-${arch}.dmg`), path.join(OUT, `${FILE}-mac-${arch}.dmg`));
    const z = fs.readFileSync(zip); files[arch] = { name, size: z.length, sha512: crypto.createHash("sha512").update(z).digest("base64") };
  }
  fs.writeFileSync(path.join(OUT, "latest-mac.json"), JSON.stringify({ version: pkg.version, files }, null, 1) + "\n");
  console.log(fs.readFileSync(path.join(OUT, "latest-mac.json"), "utf8"));
})().catch((e) => { console.error(e); process.exit(1); });
