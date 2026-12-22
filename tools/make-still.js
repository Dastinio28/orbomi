// Draws renderer/still.png: Orbomi at rest, shown when a PC has no 3D at all (renderer/perf.js).
// Usage: NODE_PATH=<dir with playwright + sharp> node tools/make-still.js
"use strict";
const path = require("path"), sharp = require("sharp"), { chromium } = require("playwright");
const R = path.join(__dirname, "..", "renderer");
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto("about:blank");
  for (const f of ["perf.js", "three.min.js", "glass.js", "orbomi.js"]) await p.addScriptTag({ path: path.join(R, f) });
  const url = await p.evaluate(() => {
    const T = window.THREE, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(800, 800, false); r.outputEncoding = T.sRGBEncoding; r.setClearColor(0, 0);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, 0.1, 50); cam.position.set(0, 0.1, 7.4); cam.lookAt(0, -0.1, 0);
    const v = new window.OrbomiKit.Orbomi(); v.life = false; sc.add(v.world); for (let i = 1; i < 40; i++) v.update(0.033, i * 0.033);
    r.render(sc, cam); return r.domElement.toDataURL("image/png");
  });
  await b.close();
  const info = await sharp(Buffer.from(url.split(",")[1], "base64")).resize(400, 400).png({ palette: true, quality: 90 }).toFile(path.join(R, "still.png"));
  console.log("still.png", Math.round(info.size / 1024) + " KB");
})().catch((e) => { console.error(e); process.exit(1); });
