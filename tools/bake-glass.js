// Bakes Orbomi's glass once, so slow PCs never compute it: the physical material (clear coat, studio lights, environment)
// is drawn on a sphere for three finishes and stored as six small discs, "diffuse" and "shine" for each.
// renderer/orbomi.js then only needs two texture reads per pixel: colour x diffuse + shine.
// Usage: NODE_PATH=<dir with playwright> node tools/bake-glass.js      -> renderer/glass.js
"use strict";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const R = path.join(__dirname, "..", "renderer");
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto("about:blank");
  await p.addScriptTag({ path: path.join(R, "three.min.js") });
  await p.addScriptTag({ path: path.join(R, "orbomi.js") });
  const g = await p.evaluate(() => {
    const T = window.THREE, N = 512, S = 96, K = window.OrbomiKit; K.setLite(false);
    const r = new T.WebGLRenderer({ antialias: false, alpha: true }); r.outputEncoding = T.LinearEncoding;
    const sc = new T.Scene(); sc.environment = K.makeEnv(r);
    sc.add(new T.HemisphereLight(0xffffff, 0x7f88c4, 0.3));                          // the same lights as in app.js
    const k = new T.DirectionalLight(0xffffff, 0.55); k.position.set(-2.5, 3.5, 4); sc.add(k);
    const m = new T.DirectionalLight(0xffffff, 0.45); m.position.set(1.5, 2, -4); sc.add(m);
    // her camera's direction, from very far: every pixel is seen straight on
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), d = new T.Vector3(0, 0.2, 7.4).normalize();
    cam.position.copy(d.multiplyScalar(20)); cam.lookAt(0, 0, 0);
    const rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType }), buf = new Float32Array(N * N * 4);
    const shot = (o) => { const mat = new T.MeshPhysicalMaterial(o), ms = new T.Mesh(new T.SphereGeometry(1, 256, 192), mat); sc.add(ms); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, buf); sc.remove(ms); return Float32Array.from(buf); };
    const FIN = [{ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.07 }, { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }, { roughness: 0.6, clearcoat: 0 }];
    const c = document.createElement("canvas"); c.width = S * 2; c.height = S * 3; const x = c.getContext("2d"), img = x.createImageData(c.width, c.height), rgb = new Uint8Array(S * 2 * S * 3 * 3);
    FIN.forEach((f, row) => {
      const black = shot(Object.assign({ color: 0, metalness: 0 }, f)), white = shot(Object.assign({ color: 0xffffff, metalness: 0 }, f));
      for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) for (let part = 0; part < 2; part++) {
        // tile -> disc of radius 0.47; outside it the edge colour goes on, so filtering never picks a neighbour
        let u = ((i + 0.5) / S - 0.5) / 0.47, v = (0.5 - (y + 0.5) / S) / 0.47; const l = Math.hypot(u, v); if (l > 0.985) { u *= 0.985 / l; v *= 0.985 / l; }
        const sum = [0, 0, 0]; let n = 0;
        for (let a = -2; a <= 2; a++) for (let e = -2; e <= 2; e++) {                // small box filter
          const px = Math.round((u * 0.5 + 0.5) * N + a), py = Math.round((v * 0.5 + 0.5) * N + e); if (px < 0 || py < 0 || px >= N || py >= N) continue;
          const q = (py * N + px) * 4; if (white[q + 3] < 0.99) continue; n++;
          for (let h = 0; h < 3; h++) sum[h] += part ? black[q + h] : white[q + h] - black[q + h];
        }
        const o = ((row * S + y) * c.width + part * S + i) * 4;
        for (let h = 0; h < 3; h++) img.data[o + h] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, sum[h] / Math.max(1, n)) / 2)));   // square root of half the light: 0 to 2
        img.data[o + 3] = 255;
      }
    });
    x.putImageData(img, 0, 0);
    for (let q = 0; q < S * 2 * S * 3; q++) for (let h = 0; h < 3; h++) rgb[q * 3 + h] = img.data[q * 4 + h];
    let bin = ""; for (let q = 0; q < rgb.length; q += 8192) bin += String.fromCharCode.apply(null, rgb.subarray(q, q + 8192));
    return { png: c.toDataURL("image/png"), raw: btoa(bin), w: S * 2, h: S * 3 };
  });
  await b.close();
  // raw pixels rather than a picture: ready at once, her very first frame already has them
  fs.writeFileSync(path.join(R, "glass.js"), "/* Orbomi's glass, drawn once by tools/bake-glass.js (do not edit by hand) */\nwindow.OrbomiGlass = " + JSON.stringify({ w: g.w, h: g.h, rgb: g.raw }) + ";\n");
  if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(g.png.split(",")[1], "base64"));
  console.log("glass.js", Math.round(g.raw.length / 1024) + " KB");
})().catch((e) => { console.error(e); process.exit(1); });
