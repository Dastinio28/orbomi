// Which level Orbomi draws at on this PC (0.9.2). "auto" = what the PC is (processor, memory) and what one image of her
// really costs here, measured by the mascot's window a few seconds after each start (renderer/perf.js). Remembered in the
// store, so the next start is light from the first image. Nothing leaves the PC.
"use strict";
const os = require("os");
const GB = 1024 ** 3;
function hardware() {
  const env = process.env.ORBOMI_HW ? process.env.ORBOMI_HW.split(",").map(Number) : null;   // tests: "cores,GB"
  let cores = 8, mem = 16;
  try { cores = os.cpus().length || 8; mem = os.totalmem() / GB; } catch (_) {}
  if (env) { cores = env[0] || cores; mem = env[1] || mem; }
  return { cores, mem };
}
// 2 GB to 5.5 GB sold as "4 GB" or less: the app window is not kept in memory
const lowMemory = (hw = hardware()) => hw.mem < 5.5;
function fromHardware(hw = hardware()) { return hw.cores <= 2 || hw.mem < 3.5 || hw.cores <= 4 || lowMemory(hw) ? 1 : 0; }
// one image in ms, at the size she was drawn: a laptop that is fine takes 1 to 5 ms (the chip idles between two images), past 8 it is weak, past 20 it can't keep up
function fromMeasure(m) {
  if (!m) return 0;
  if (m.soft) return 2;
  return m.ms > 20 ? 2 : m.ms > 8 ? 1 : 0;
}
function level(mode, measured, hw = hardware()) {
  if (mode === "full") return 0;
  if (mode === "light") return Math.max(1, fromMeasure(measured));
  return Math.max(fromHardware(hw), fromMeasure(measured));
}
module.exports = { hardware, lowMemory, fromHardware, fromMeasure, level, MODES: ["auto", "full", "light"] };
