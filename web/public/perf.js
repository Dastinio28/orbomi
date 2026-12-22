/* How much Orbomi draws, by PC (0.9.2). The main process picks a level (perf.js at the root) and gives it to each window
   in its address (?perf=0..2), then live ("perf" message) when it changes:
   0 full: sharp, 60 images a second while she moves, ~20 at rest
   1 light: slow processor, little memory or a weak graphics chip
   2 lighter: no graphics chip at all (Windows draws with the processor), virtual machines, remote desktops
   Same Orbomi, same features at every level: only the image rate, the sharpness and the page's blur effects change. */
(function () {
"use strict";
const L = [
  /*      sharpness  edges     ms between images: moving, at rest, nobody at the PC; the app: moving, at rest, behind another window */
  { dpr: 2,    aa: true,  move: 0,  rest: 44,  away: 200, hubMove: 0,  hubRest: 33,  hubBack: 66 },
  { dpr: 1.5,  aa: true,  move: 30, rest: 80,  away: 400, hubMove: 30, hubRest: 80,  hubBack: 250 },
  { dpr: 1.25, aa: false, move: 45, rest: 140, away: 900, hubMove: 45, hubRest: 160, hubBack: 500 }
];
const P = { level: 0, on: [] };
const ok = (n) => (n === 1 || n === 2 ? n : 0);
const asked = new URLSearchParams(location.search).get("perf");
// the web app picks for itself: no main process there
P.level = asked !== null ? ok(+asked) : /^http/.test(location.protocol) && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || navigator.hardwareConcurrency <= 2) ? 1 : 0;
P.cfg = () => L[P.level];
P.ratio = () => { const r = window.devicePixelRatio || 1; return Math.max(1, Math.min(r, L[P.level].dpr)); };
P.set = (n) => { n = ok(n); if (n === P.level) return; P.level = n; paint(); P.on.forEach((f) => { try { f(n); } catch (_) {} }); };
function paint() { document.documentElement.classList.toggle("lite", P.level > 0); }
paint();
/* A drawing surface that always works: with no 3D at all on this PC, a stand-in that shows her picture, so the rest of the app lives on */
P.renderer = (T, canvas) => {
  const opt = { canvas, antialias: P.cfg().aa, alpha: true, powerPreference: "low-power" };
  try {
    if (/[?&]no3d\b/.test(location.search)) throw new Error("no 3D (test)");
    const r = new T.WebGLRenderer(opt); r.debug.checkShaderErrors = false; return r;
  } catch (e) {
    console.warn("no 3D here: " + e.message);
    let ratio = 1, w = 0; const im = new Image(); im.src = "still.png"; const g = canvas.getContext("2d");
    return { still: true, debug: {}, capabilities: {}, shadowMap: {}, info: { programs: [], render: {}, memory: {} }, setClearColor() {}, compile() {}, dispose() {},
      setPixelRatio(r) { ratio = r; }, setSize(a, b) { w = Math.round(a * ratio); canvas.width = w; canvas.height = Math.round(b * ratio); },
      render(sc) {
        if (!g || !im.complete || !im.naturalWidth) return;
        const v = sc.userData && sc.userData.orbomi, y = v ? v.root.position.y : 0, k = v ? v.world.scale.x : 1, s = w * k;
        g.clearRect(0, 0, w, canvas.height); g.drawImage(im, (w - s) / 2, (w - s) / 2 - y * w * 0.27, s, s);
      } };
  }
};
/* One image of her, timed to the end (the last read waits for the graphics chip): the best of a few, so a busy start does not count */
P.measure = (r, sc, cam) => {
  if (r.still) return { ms: 0, gl: "none", soft: true };
  const gl = r.getContext(), px = new Uint8Array(4), e = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
  let best = 1e9;
  for (let i = 0; i < 7; i++) { const t = performance.now(); r.render(sc, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); best = Math.min(best, performance.now() - t); }
  return { ms: Math.round(best * 100) / 100, gl: name.slice(0, 160), soft: /basic render|swiftshader|llvmpipe|software|warp/i.test(name), px: gl.drawingBufferWidth * gl.drawingBufferHeight };
};
window.OrbomiPerf = P;
})();
