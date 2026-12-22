// Builds every ORBOMI mark. The symbol: the orb comes through the O.
//  - the O is a hoop seen from the side: one whole ring, thicker on the near side
//  - the orb is one ball that goes through it: the near side of the ring passes in front of it
//  - the letters O R B M I are Jost 400 outlines (tools/logo/orbomi-letters.json, made by letters.py);
//    the symbol stands for the second O
// No text, no font, no bitmap: everything below is computed as plain SVG.
// Usage: node tools/logo/make-logo.js            (writes renderer/brand/)
"use strict";
const fs = require("fs"), path = require("path");
const B = path.join(__dirname, "..", "..", "renderer", "brand");
const L = JSON.parse(fs.readFileSync(path.join(__dirname, "orbomi-letters.json"), "utf8"));

const INK = "#322f4f", LAV = "#7d6ad0", LAV_LIGHT = "#9d8bea", LAV_INLINE = "#8b78e0", LIGHT = "#f5f5fb";
const RAD = Math.PI / 180;
const f = (n) => { const s = (Math.round(n * 10) / 10).toString(); return s === "-0" ? "0" : s; };
const pt = (p) => f(p[0]) + " " + f(p[1]);

/* ---------- the symbol, in its own space (centre near 512,512) ----------
   a, b: half axes of the ring; rot: its tilt; near / far: width of the tube on the right and on the left;
   bx, by, r: the orb; gap: air between ring and orb in the flat versions */
const BASE = { a: 146, b: 250, rot: 22, near: 84, far: 54, cx: 446, cy: 512, bx: 588, by: 532, r: 152, gap: 19 };
const WORD = { ...BASE, near: 72, far: 50, gap: 20 };                  // in the wordmark: same colour as the letters' stems
const SMALL = { ...BASE, a: 150, near: 104, far: 80, r: 160, bx: 598, gap: 26 };   // 16 to 48 px: stronger ring, more air

const N = 36;
// a point on an edge of the tube: side +1 outside, -1 inside, 0 middle; k scales the tube width, grow widens it
function edge(p, t, side, k = 1, grow = 0) {
  const c = Math.cos(p.rot * RAD), s = Math.sin(p.rot * RAD);
  let nx = p.b * Math.cos(t), ny = p.a * Math.sin(t); const l = Math.hypot(nx, ny); nx /= l; ny /= l;
  const w = (((p.near + p.far) / 2 + (p.near - p.far) / 2 * Math.cos(t - 12 * RAD)) * k + grow) / 2 * side;
  const x = p.a * Math.cos(t) + nx * w, y = p.b * Math.sin(t) + ny * w;
  return [p.cx + x * c - y * s, p.cy + x * s + y * c];
}
// smooth curve through points (Catmull-Rom); closed or open
function curve(q, closed) {
  const n = q.length, at = (i) => closed ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))];
  let d = "";
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const A = at(i - 1), P = at(i), Q = at(i + 1), E = at(i + 2);
    d += `C${pt([P[0] + (Q[0] - A[0]) / 6, P[1] + (Q[1] - A[1]) / 6])} ${pt([Q[0] - (E[0] - P[0]) / 6, Q[1] - (E[1] - P[1]) / 6])} ${pt(Q)}`;
  }
  return d;
}
function outline(p, side, k, grow) {
  const q = []; for (let i = 0; i < N; i++) q.push(edge(p, i / N * 2 * Math.PI, side, k, grow));
  if (side < 0) q.reverse();                                          // opposite direction: the hole stays a hole with any fill rule
  return "M" + pt(q[0]) + curve(q, true) + "Z";
}
const ring = (p, k = 1, grow = 0) => outline(p, 1, k, grow) + outline(p, -1, k, grow);
// flat orb: the part seen inside the ring and the part that sticks out, cut `gap` away from the near side (real outlines, no mask)
function orbParts(p) {
  return [-1, 1].map((side) => {
    const e = (t) => edge(p, t, side, 1, 2 * p.gap), ins = (t) => { const q = e(t); return Math.hypot(q[0] - p.bx, q[1] - p.by) - p.r; };
    const root = (a, b) => { for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (ins(a) < 0) === (ins(m) < 0) ? a = m : b = m; } return (a + b) / 2; };
    const t0 = root(-Math.PI / 2, 0.1), t1 = root(0.1, Math.PI / 2);     // the near side enters and leaves the orb
    const q = []; for (let i = 0; i <= 8; i++) q.push(e(t0 + (t1 - t0) * i / 8));
    const ang = (z) => Math.atan2(z[1] - p.by, z[0] - p.bx) / RAD, a1 = ang(q[8]), a0 = ang(q[0]);
    const cw = ((a0 - a1) % 360 + 360) % 360, sweep = side < 0 ? 1 : 0, len = sweep ? cw : 360 - cw;   // back along the orb: by the left inside, by the right outside
    return `M${pt(q[0])}${curve(q, false)}A${p.r} ${p.r} 0 ${len > 180 ? 1 : 0} ${sweep} ${pt(q[0])}Z`;
  }).join("");
}
const flat = (p, line, core) => `<path d="${orbParts(p)}" fill="${core}"/><path d="${ring(p)}" fill="${line}"/>`;
// box of the symbol
function box(p) {
  let x0 = p.bx - p.r, x1 = p.bx + p.r, y0 = p.by - p.r, y1 = p.by + p.r;
  for (let i = 0; i < 720; i++) { const q = edge(p, i / 360 * Math.PI, 1); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/* ---------- wordmark layout (font units, cap line at 0, baseline at L.cap) ---------- */
const TRACK = 0.12 * L.upm, WB = box(WORD), MS = L.cap * 1.2 / WB.h;       // the symbol is a little taller than the letters
const PLACE = (() => {
  let x = -L.glyphs.O.x0; const put = {}; let d = "";
  const letter = (ch) => { const g = L.glyphs[ch]; d += shift(g.d, x); x += g.adv + TRACK; };
  for (const ch of "ORB") letter(ch);
  put.x = x + L.glyphs.O.x0 - 26; x = put.x + WB.w * MS + 34 + TRACK;       // side air judged by eye: the ring leans, the orb is round
  for (const ch of "MI") letter(ch);
  put.d = d; put.w = x - TRACK - (L.glyphs.I.adv - L.glyphs.I.x1); put.y = L.cap / 2 - WB.h * MS / 2;
  put.t = `translate(${f(put.x - WB.x0 * MS)} ${f(put.y - WB.y0 * MS)}) scale(${Math.round(MS * 1e4) / 1e4})`;
  return put;
})();
function shift(d, dx) {                                                  // moves an absolute SVG path to the right
  return d.replace(/([MLHVCQZ])([^MLHVCQZ]*)/g, (_, c, args) => {
    const n = (args.match(/-?[\d.]+/g) || []).map(Number);
    if (c === "V" || c === "Z") return c + n.map(f).join(" ");
    return c + n.map((v, i) => f(c === "H" || i % 2 === 0 ? v + dx : v)).join(" ");
  });
}
const VB = { x: -2, y: Math.floor(PLACE.y) - 2, w: Math.ceil(PLACE.w) + 4, h: Math.ceil(WB.h * MS) + 4 };
const vb = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;
const wordmark = (ink, core, attrs = ' xmlns="http://www.w3.org/2000/svg"') =>
  `<svg${attrs} viewBox="${vb}"><path fill="${ink}" d="${PLACE.d}"/><g transform="${PLACE.t}">${flat(WORD, ink, core)}</g></svg>`;
// the symbol alone in a square; scale < 1 leaves room round it, bg draws a rounded tile
function mark(p, line, core, bg = null, scale = 0.96, rx = 0.235) {
  const b = box(p), s = Math.max(b.w, b.h) / scale, x0 = b.cx - s / 2, y0 = b.cy - s / 2;
  const tile = bg ? `<rect x="${f(x0)}" y="${f(y0)}" width="${f(s)}" height="${f(s)}" rx="${f(s * rx)}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(s)} ${f(s)}">${tile}${flat(p, line, core)}</svg>`;
}

/* ---------- glass versions ---------- */
const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" style="stop-color:${c};stop-opacity:${a ?? 1}"/>`).join("");
const blur = (id, s) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(s)}"/></filter>`;
// definitions and drawing of the glass symbol. u: prefix of the ids; g: stops of the ring; hi: strength of its highlights; sh: colour and opacity of the shadows
function glass(p, u, { g, hi = 1, sh = ["#07061a", .5], film = true }) {
  const { bx, by, r } = p, w = (p.near + p.far) / 2, hx = bx - r * .36, hy = by - r * .46;
  const defs = `<linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="330" y1="250" x2="650" y2="790">${stops(g)}</linearGradient>
<radialGradient id="${u}sp" gradientUnits="userSpaceOnUse" cx="${bx}" cy="${by}" r="${f(r * 1.12)}" fx="${f(bx - r * .34)}" fy="${f(by - r * .42)}">${stops([[0, "#e4dfff"], [.34, "#a79bff"], [.72, "#6d60ea"], [1, "#3f36ad"]])}</radialGradient>
<radialGradient id="${u}rm" gradientUnits="userSpaceOnUse" cx="${f(bx - r * .25)}" cy="${f(by - r * .3)}" r="${f(r * 1.32)}">${stops([[.78, "#b9afff", 0], [1, "#cfc8ff", .75]])}</radialGradient>
${film ? `<radialGradient id="${u}fm" gradientUnits="userSpaceOnUse" cx="400" cy="360" r="330">${stops([[0, "#fff", .16], [1, "#fff", .03]])}</radialGradient>` : ""}
<clipPath id="${u}ob"><circle cx="${bx}" cy="${by}" r="${r}"/></clipPath>${blur(u + "b18", 18)}${blur(u + "b9", 9)}${blur(u + "b6", 6)}${blur(u + "b2", 2.4)}`;
  const shade = `style="fill:${sh[0]};opacity:${sh[1]}"`;
  const body = `<circle cx="${bx}" cy="${f(by + r * .2)}" r="${f(r * .98)}" ${shade} filter="url(#${u}b18)"/><path d="${ring(p)}" ${shade} transform="translate(0 24)" filter="url(#${u}b18)"/>
<circle cx="${bx}" cy="${by}" r="${r}" fill="url(#${u}sp)"/><circle cx="${bx}" cy="${by}" r="${r}" fill="url(#${u}rm)"/>
<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(r * .27)}" ry="${f(r * .17)}" fill="#fff" opacity=".92" transform="rotate(-34 ${f(hx)} ${f(hy)})" filter="url(#${u}b2)"/>
${film ? `<path d="${outline(p, -1, 1, 0)}" fill="url(#${u}fm)"/>` : ""}<g clip-path="url(#${u}ob)"><path d="${ring(p)}" fill="#0f0b33" opacity=".62" transform="translate(9 17)" filter="url(#${u}b9)"/></g>
<path d="${ring(p)}" fill="url(#${u}g)"/><path d="${ring(p, .5)}" fill="#fff" style="opacity:${typeof hi === "number" ? .55 * hi : hi}" transform="translate(${f(-w * .056)} ${f(-w * .084)})" filter="url(#${u}b6)"/><path d="${ring(p, .17)}" fill="#fff" opacity=".95" transform="translate(${f(-w * .126)} ${f(-w * .168)})" filter="url(#${u}b2)"/>`;
  return { defs, body };
}
// app icon: the glass symbol on an indigo tile (mask: inside the 80 % safe circle, full bleed)
function iconGlass(mask) {
  const u = "b", b = box(BASE), k = mask ? .92 : 1.2;
  const g = glass(BASE, u, { g: [[0, "#fff"], [.5, "#d6d1ff"], [1, "#8b82ee"]] });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>
<clipPath id="${u}c"><rect width="1024" height="1024" rx="${mask ? 0 : 241}"/></clipPath>
<radialGradient id="${u}bg" cx=".5" cy=".16" r=".98">${stops([[0, "#5450ad"], [.55, "#2b2a56"], [1, "#17162d"]])}</radialGradient>
<linearGradient id="${u}sh" x1="0" y1="0" x2="0" y2="1">${stops([[0, "#fff", .16], [.45, "#fff", 0]])}</linearGradient>
${g.defs}</defs>
<g clip-path="url(#${u}c)"><rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sh)"/>
<g transform="translate(512 512) scale(${k}) translate(${f(-b.cx + 5)} ${f(-b.cy)})">${g.body}</g>
${mask ? "" : `<rect x="3" y="3" width="1018" height="1018" rx="238" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="6"/>`}</g></svg>
`;
}
// wordmark "relief doux": letters lifted by a soft shadow, symbol in glass. Theme colours (same keys as before).
const THEMES = {
  light: { l1: "#3a3870", l2: "#20203f", ls: "#1a1840", lso: .22, q1: "#8d84f4", q2: "#544abf", q3: "#2b2676", q1o: 1, q2o: 1, q3o: 1, qs: "#1a1840", qso: .2, qh: .34 },
  dark:  { l1: "#ffffff", l2: "#d9d6f4", ls: "#05041a", lso: .55, q1: "#ffffff", q2: "#d6d1ff", q3: "#8b82ee", q1o: 1, q2o: 1, q3o: 1, qs: "#05041a", qso: .5, qh: .55 }
};
function wordmarkC(u, v) {
  const g = glass(WORD, u, { g: [[0, v("q1"), v("q1o")], [.5, v("q2"), v("q2o")], [1, v("q3"), v("q3o")]], hi: v("qh"), sh: [v("qs"), v("qso")], film: false });
  const defs = `<linearGradient id="${u}lg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${L.cap}">${stops([[0, v("l1")], [1, v("l2")]])}</linearGradient>
<filter id="${u}lf" x="-5%" y="-30%" width="110%" height="170%"><feDropShadow dx="0" dy="16" stdDeviation="13" style="flood-color:${v("ls")};flood-opacity:${v("lso")}"/></filter>
${g.defs}`;
  return { defs, body: `<path d="${PLACE.d}" fill="url(#${u}lg)" filter="url(#${u}lf)"/>
<g transform="${PLACE.t}">${g.body}</g>` };
}
const PADV = `${VB.x - 70} ${VB.y - 45} ${VB.w + 140} ${VB.h + 120}`;   // room for the shadows in standalone files
const fixedC = (theme) => { const t = THEMES[theme], w = wordmarkC("c", (n) => t[n]); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${PADV}"><defs>${w.defs}</defs>${w.body}</svg>\n`; };
const inlineC = (() => { const w = wordmarkC("__U__", (n) => `var(--wm-${n})`); return `<svg class="wordmark wordmark-c" viewBox="${vb}" role="img" aria-label="ORBOMI" style="overflow:visible"><defs>${w.defs}</defs>${w.body}</svg>`; })();
const css = (sel, t) => `${sel}{${Object.entries(THEMES[t]).map(([k, val]) => `--wm-${k}:${val}`).join(";")}}`;

const out = {
  "orbomi-wordmark.svg": wordmark(INK, LAV) + "\n",
  "orbomi-wordmark-light.svg": wordmark(LIGHT, LAV_LIGHT) + "\n",
  "wordmark-inline.svg": wordmark("currentColor", LAV_INLINE, ' class="wordmark" role="img" aria-label="ORBOMI"'),
  "orbomi-mark.svg": mark(BASE, INK, LAV) + "\n",
  "orbomi-mark-light.svg": mark(BASE, LIGHT, LAV_LIGHT) + "\n",
  "orbomi-icon.svg": mark(BASE, LIGHT, LAV_LIGHT, INK, 0.6) + "\n",
  "orbomi-icon-small.svg": mark(SMALL, "#ffffff", "#a495ff", "#2a2952", 0.8) + "\n",   // 16-48 px: stronger ring, bigger symbol
  "orbomi-icon-maskable.svg": mark(BASE, LIGHT, LAV_LIGHT, INK, 0.5, 0) + "\n",
  "orbomi-icon-glass.svg": iconGlass(false),
  "orbomi-icon-glass-maskable.svg": iconGlass(true),
  "orbomi-wordmark-c.svg": fixedC("light"),
  "orbomi-wordmark-c-light.svg": fixedC("dark"),
  "wordmark-c-inline.svg": inlineC.replace(/\n/g, ""),
  "wordmark-c.css": css(".wordmark-c", "light") + "\n" + css(".wordmark-c.on-dark,.night .wordmark-c,html.night .wordmark-c", "dark") + "\n"
};
for (const [n, s] of Object.entries(out)) fs.writeFileSync(path.join(B, n), s);
console.log("ORBOMI marks ->", B, Object.keys(out).length, "files, wordmark", vb);
