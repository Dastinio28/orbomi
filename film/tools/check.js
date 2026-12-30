// The last check of a film.   node film/tools/check.js film.mp4 [--max 180]
"use strict";
const { spawnSync } = require("child_process"), fs = require("fs");
const f = process.argv[2], mi = process.argv.indexOf("--max"), MAX = mi > 0 ? +process.argv[mi + 1] : Infinity;
if (!f || !fs.existsSync(f)) { console.error("usage: node film/tools/check.js film.mp4 [--max seconds]"); process.exit(2); }
const run = (c, a) => { const r = spawnSync(c, a, { encoding: "utf8", maxBuffer: 1 << 28 }); if (r.error) { console.error(c + " not found: install ffmpeg"); process.exit(2); } return r; };
let bad = 0; const ok = (n, v, more) => { if (!v) bad++; console.log((v ? "PASS  " : "FAIL  ") + n + "  (" + more + ")"); };
const p = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f]).stdout), v = p.streams.find((s) => s.codec_type === "video") || {}, a = p.streams.find((s) => s.codec_type === "audio"), d = +p.format.duration;
ok("length", d <= MAX && d > 5, d.toFixed(1) + " s" + (MAX < Infinity ? ", at most " + MAX : "")); ok("1920x1080 or more, 16:9", v.width >= 1920 && Math.abs(v.width / v.height - 16 / 9) < 0.01, v.width + "x" + v.height);
ok("H.264, yuv420p: opens everywhere", v.codec_name === "h264" && v.pix_fmt === "yuv420p", v.codec_name + " " + v.pix_fmt); ok("has sound", !!a, a ? a.codec_name : "none");
const e = run("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-vf", "scale=480:-2,blackdetect=d=0.7:pix_th=0.06,freezedetect=n=0.0003:d=6", ...(a ? ["-af", "ebur128=peak=true,silencedetect=n=-55dB:d=2.5"] : ["-an"]), "-f", "null", "-"]).stderr;
if (a) { const s = e.slice(e.lastIndexOf("Summary:")), I = +(s.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1], P = +(s.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]; ok("loudness", Math.abs(I + 14) <= 1, I + " LUFS, aim -14"); ok("true peak", P <= -1, P + " dBTP, at most -1"); }
const all = (re) => [...e.matchAll(re)].map((m) => (+m[1]).toFixed(1) + " s");
const b = all(/black_start:([\d.]+)/g), z = all(/freeze_start: ([\d.]+)/g), q = all(/silence_start: ([\d.]+)/g);
ok("no black hole", !b.length, b.join(", ") || "none"); console.log("LOOK  picture still for 6 s or more: " + (z.join(", ") || "never")); if (a) console.log("LOOK  silence of 2.5 s or more: " + (q.join(", ") || "never"));
console.log(bad ? bad + " FAILED" : "ALL GOOD"); process.exit(bad ? 1 : 0);
