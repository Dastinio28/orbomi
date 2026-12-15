// Builds every ORBOMI mark from the logo Dastan drew (tools/logo/orbomi-logo-source.webp):
//  - the letters O R B M I: traced from that image (tools/logo/orbomi-letters.path, made by trace-letters.py)
//  - the symbol in place of the second O: rebuilt as clean vectors from measures taken on the image
//    (a ring, two crossing orbits, four planets on the ring, two on the inner orbit, a lavender core).
//    Lines stop at the planets, so the marks work on any background (no white fill behind the planets).
// Coordinates are the pixels of the source image (2000 x 1116).
// Usage: node tools/logo/make-logo.js            (writes renderer/brand/)
"use strict";
const fs = require("fs"), path = require("path");
const B = path.join(__dirname, "..", "..", "renderer", "brand");
const LETTERS = fs.readFileSync(path.join(__dirname, "orbomi-letters.path"), "utf8").trim();

const INK = "#322f4f", LAV = "#7d6ad0", LIGHT = "#f5f5fb";
// symbol, measured on the source image
const CX = 1159, CY = 558;
const R = 164.5, RW = 6.4;                // ring: radius (middle of the line), line width
const EA = 152, EB = 92, EP = 1.8, EW = 3.3;   // the two orbits: half axes, shape, line width (tilted +45° and -45°); their tips hide under the planets
const CORE = 55.5;                       // lavender core
const DR = 20, DW = 6.4;                // planets on the ring (at the four diagonals)
const IR = 17, IW = 6.5;                // planets on the +45° orbit (ends of its short axis)
const VB = { x: 303, y: 387, w: 1395, h: 343 };   // wordmark box (ink of the source image + 2 px)
const HALF = R + RW / 2 + 1;             // half size of the symbol

const f = (n) => (Math.round(n * 10) / 10).toString();
const pt = (x, y) => f(x) + " " + f(y);

// ring: four arcs between the planets
function ringPath() {
  const g = 2 * Math.asin(DR / (2 * R)), at = (a) => [CX + R * Math.cos(a), CY + R * Math.sin(a)];
  let d = "";
  for (let i = 0; i < 4; i++) {
    const a0 = Math.PI / 4 + i * Math.PI / 2 + g, a1 = Math.PI / 4 + (i + 1) * Math.PI / 2 - g;
    const p = at(a0), q = at(a1);
    d += `M${pt(...p)}A${f(R)} ${f(R)} 0 0 1 ${pt(...q)}`;
  }
  return d;
}
// orbit tilted by `rot` degrees: a slightly pointed oval (superellipse |u/EA|^EP + |v/EB|^EP = 1), point of parameter t
function orbit(rot, t) {
  const r = rot * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const x = EA * Math.sign(c) * Math.abs(c) ** (2 / EP), y = EB * Math.sign(s) * Math.abs(s) ** (2 / EP);
  return [CX + x * Math.cos(r) - y * Math.sin(r), CY + x * Math.sin(r) + y * Math.cos(r)];
}
const PLANETS = [45, 135, 225, 315].map((a) => [CX + R * Math.cos(a * Math.PI / 180), CY + R * Math.sin(a * Math.PI / 180), DR, DW])
  .concat([90, 270].map((t) => [...orbit(45, t * Math.PI / 180), IR, IW]));
// an orbit as smooth curves (Catmull-Rom through many points), cut where it goes under a planet
function orbitPath(rot) {
  const N = 360, pts = [];
  for (let i = 0; i < N; i++) pts.push(orbit(rot, (i / N) * 2 * Math.PI));
  const hidden = (p) => PLANETS.some(([x, y, r]) => Math.hypot(p[0] - x, p[1] - y) < r);
  let start = pts.findIndex(hidden); if (start < 0) start = 0;
  const runs = []; let cur = [];
  for (let k = 0; k <= N; k++) {
    const p = pts[(start + k) % N];
    if (hidden(p)) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(p);
  }
  if (cur.length > 1) runs.push(cur);
  if (!runs.length) runs.push(pts.concat([pts[0]]));
  let d = "";
  for (const run of runs) {
    const q = run.filter((_, i) => i % 4 === 0 || i === run.length - 1);     // one point in four, then smooth curves through them
    d += "M" + pt(...q[0]);
    for (let i = 0; i < q.length - 1; i++) {
      const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(q.length - 1, i + 2)];
      d += "C" + pt(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6) + " " + pt(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6) + " " + pt(...p2);
    }
  }
  return d;
}
const RING = ringPath(), ORB1 = orbitPath(45), ORB2 = orbitPath(-45);

// the symbol; line = colour of every line, core = fill of the core, extra = attributes added to each line
function symbol(line, core, extra = "", k = 1) {
  return `<path d="${RING}" fill="none" stroke="${line}" stroke-width="${f(RW * k)}"${extra}/>` +
    `<path d="${ORB1}" fill="none" stroke="${line}" stroke-width="${f(EW * (k === 1 ? 1 : k * 1.4))}"${extra}/>` +
    `<path d="${ORB2}" fill="none" stroke="${line}" stroke-width="${f(EW * (k === 1 ? 1 : k * 1.4))}"${extra}/>` +
    PLANETS.map(([x, y, r, w]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="none" stroke="${line}" stroke-width="${f(w * k)}"${extra}/>`).join("") +
    `<circle cx="${CX}" cy="${CY}" r="${CORE}" fill="${core}"/>`;
}
const vb = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;
const wordmark = (ink, core, attrs = ' xmlns="http://www.w3.org/2000/svg"') =>
  `<svg${attrs} viewBox="${vb}"><path fill="${ink}" d="${LETTERS}"/>${symbol(ink, core)}</svg>`;
// the symbol alone in a square; scale < 1 leaves room round it, bg draws a rounded tile
function mark(line, core, bg = null, scale = 0.92, rx = 0.235, k = 1) {
  const s = 2 * HALF / scale, x0 = CX - s / 2, y0 = CY - s / 2;
  const tile = bg ? `<rect x="${f(x0)}" y="${f(y0)}" width="${f(s)}" height="${f(s)}" rx="${f(s * rx)}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(s)} ${f(s)}">${tile}${symbol(line, core, "", k)}</svg>`;
}

/* ---------- glass versions ---------- */
const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" style="stop-color:${c};stop-opacity:${a ?? 1}"/>`).join("");
const blur = (id, s) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(s)}"/></filter>`;
// app icon: the symbol in light glass on an indigo tile (mask: inside the 80 % safe circle, full bleed)
function iconGlass(mask) {
  const u = "b", k = (mask ? 0.774 : 1) * 0.31 * 1024 / HALF;
  const place = `translate(512 512) scale(${f(k * 1000) / 1000}) translate(${-CX} ${-CY})`;
  const g = `<g transform="${place}">
<g opacity=".55" transform="translate(0 ${f(14 / k)})" filter="url(#${u}b18)">${symbol("#07061a", "#07061a")}</g>
${symbol(`url(#${u}g)`, `url(#${u}sp)`)}
<g opacity=".5" transform="translate(${f(-2 / k)} ${f(-3 / k)})" filter="url(#${u}b2)">${symbol("#ffffff", "none")}</g>
<ellipse cx="${CX - 20}" cy="${CY - 22}" rx="17" ry="11" fill="#fff" opacity=".8" transform="rotate(-30 ${CX - 20} ${CY - 22})"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>
<clipPath id="${u}c"><rect width="1024" height="1024" rx="${mask ? 0 : 241}"/></clipPath>
<radialGradient id="${u}bg" cx=".5" cy=".18" r=".95">${stops([[0, "#4f4ca3"], [.55, "#2a2952"], [1, "#17162d"]])}</radialGradient>
<linearGradient id="${u}sh" x1="0" y1="0" x2="0" y2="1">${stops([[0, "#fff", .16], [.45, "#fff", 0]])}</linearGradient>
<linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="${CX - HALF}" y1="${CY - HALF}" x2="${CX + HALF}" y2="${CY + HALF}">${stops([[0, "#ffffff", .98], [.5, "#dcd8ff", .95], [1, "#9a90f0", .92]])}</linearGradient>
<radialGradient id="${u}sp" cx=".5" cy=".5" r=".55" fx=".34" fy=".3">${stops([[0, "#d8d3ff"], [.55, "#7d6ad0"], [1, "#3f37a8"]])}</radialGradient>
${blur(u + "b18", 7)}${blur(u + "b2", 1.2)}</defs>
<g clip-path="url(#${u}c)"><rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sh)"/>${g}
${mask ? "" : `<rect x="3" y="3" width="1018" height="1018" rx="238" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="6"/>`}</g></svg>
`;
}
// wordmark "relief doux": letters lifted by a soft shadow, symbol in glass. Theme colours (same keys as before).
const THEMES = {
  light: { l1: "#3a3870", l2: "#20203f", ls: "#1a1840", lso: .22, q1: "#b0a9ff", q2: "#6f66de", q3: "#2b2676", q1o: 1, q2o: 1, q3o: 1, qs: "#1a1840", qso: .26, qh: .42 },
  dark:  { l1: "#ffffff", l2: "#d9d6f4", ls: "#05041a", lso: .55, q1: "#ffffff", q2: "#cfcaff", q3: "#7d74e6", q1o: .97, q2o: .92, q3o: .9, qs: "#05041a", qso: .6, qh: .55 }
};
function wordmarkC(u, v) {
  const defs = `<linearGradient id="${u}lg" gradientUnits="userSpaceOnUse" x1="0" y1="${VB.y}" x2="0" y2="${VB.y + VB.h}">${stops([[0, v("l1")], [1, v("l2")]])}</linearGradient>
<filter id="${u}lf" x="-5%" y="-30%" width="110%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="5" style="flood-color:${v("ls")};flood-opacity:${v("lso")}"/></filter>
<filter id="${u}qf" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="7" stdDeviation="6" style="flood-color:${v("qs")};flood-opacity:${v("qso")}"/></filter>
<linearGradient id="${u}qg" gradientUnits="userSpaceOnUse" x1="${CX - HALF}" y1="${CY - HALF}" x2="${CX + HALF}" y2="${CY + HALF}">${stops([[0, v("q1"), v("q1o")], [.45, v("q2"), v("q2o")], [1, v("q3"), v("q3o")]])}</linearGradient>
<radialGradient id="${u}sp" cx=".5" cy=".5" r=".55" fx=".34" fy=".3">${stops([[0, "#ddd8ff"], [.55, "#7d6ad0"], [1, "#3f37a8"]])}</radialGradient>`;
  const body = `<path d="${LETTERS}" fill="url(#${u}lg)" filter="url(#${u}lf)"/>
<g filter="url(#${u}qf)">${symbol(`url(#${u}qg)`, `url(#${u}sp)`)}</g>
<ellipse cx="${CX - 18}" cy="${CY - 20}" rx="16" ry="10.5" fill="#fff" style="opacity:${v("qh")}" transform="rotate(-30 ${CX - 18} ${CY - 20})"/>`;
  return { defs, body };
}
const PADV = `${VB.x - 30} ${VB.y - 20} ${VB.w + 60} ${VB.h + 50}`;   // room for the shadows in standalone files
const fixedC = (theme) => { const t = THEMES[theme], w = wordmarkC("c", (n) => t[n]); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${PADV}"><defs>${w.defs}</defs>${w.body}</svg>\n`; };
const inlineC = (() => { const w = wordmarkC("__U__", (n) => `var(--wm-${n})`); return `<svg class="wordmark wordmark-c" viewBox="${vb}" role="img" aria-label="ORBOMI" style="overflow:visible"><defs>${w.defs}</defs>${w.body}</svg>`; })();
const css = (sel, t) => `${sel}{${Object.entries(THEMES[t]).map(([k, val]) => `--wm-${k}:${val}`).join(";")}}`;

const out = {
  "orbomi-wordmark.svg": wordmark(INK, LAV) + "\n",
  "orbomi-wordmark-light.svg": wordmark(LIGHT, LAV) + "\n",
  "wordmark-inline.svg": wordmark("currentColor", LAV, ' class="wordmark" role="img" aria-label="ORBOMI"'),
  "orbomi-mark.svg": mark(INK, LAV) + "\n",
  "orbomi-mark-light.svg": mark(LIGHT, LAV) + "\n",
  "orbomi-icon.svg": mark(LIGHT, LAV, INK, 0.62) + "\n",
  "orbomi-icon-small.svg": mark("#ffffff", "#9a8cf0", "#2a2952", 0.78, 0.235, 2.4) + "\n",   // 16-48 px: thicker lines, bigger symbol
  "orbomi-icon-maskable.svg": mark(LIGHT, LAV, INK, 0.48, 0) + "\n",
  "orbomi-icon-glass.svg": iconGlass(false),
  "orbomi-icon-glass-maskable.svg": iconGlass(true),
  "orbomi-wordmark-c.svg": fixedC("light"),
  "orbomi-wordmark-c-light.svg": fixedC("dark"),
  "wordmark-c-inline.svg": inlineC.replace(/\n/g, ""),
  "wordmark-c.css": css(".wordmark-c", "light") + "\n" + css(".wordmark-c.on-dark,.night .wordmark-c,html.night .wordmark-c", "dark") + "\n"
};
for (const [n, s] of Object.entries(out)) fs.writeFileSync(path.join(B, n), s);
console.log("ORBOMI marks ->", B, Object.keys(out).length, "files");
