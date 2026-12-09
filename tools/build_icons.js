// 从 @phosphor-icons/core 的 SVG 里取出路径，生成 assets/js/data/icons.js
// 用法：node tools/build_icons.js path/to/@phosphor-icons/core/assets
const fs = require("fs"), path = require("path");
const dir = process.argv[2];
const names = ["speaker-high", "star", "caret-left", "caret-right", "caret-down", "check", "x", "play", "pause", "stop",
  "arrow-counter-clockwise", "arrow-square-out", "book-open-text", "pencil-simple", "eye", "eye-slash", "trash", "plus",
  "sparkle", "house", "cards", "exam", "user-circle", "headphones", "skip-back", "skip-forward", "repeat-once",
  "calendar-dots", "clock", "fire", "target", "lightning", "notebook", "gear-six", "moon", "sun", "arrow-right",
  "shuffle", "ear", "translate", "text-aa", "list-checks", "highlighter", "info", "flag", "trophy", "waveform",
  "download-simple", "upload-simple", "book-bookmark", "check-circle", "x-circle", "lightbulb", "copy", "sliders-horizontal", "speaker-slash", "arrow-up-right", "arrow-left", "magnifying-glass", "list-bullets"];
const fill = ["star", "house", "cards", "book-open-text", "exam", "user-circle", "play", "pause", "skip-back", "skip-forward", "fire", "speaker-high", "check-circle", "x-circle", "lightning", "sparkle", "highlighter", "headphones"];
const out = {};
const grab = (f) => {
  const s = fs.readFileSync(f, "utf8");
  const ds = [...s.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
  if (!ds.length) throw new Error("no path in " + f);
  return ds.join(" ");
};
names.forEach((n) => { out[n] = grab(path.join(dir, "regular", n + ".svg")); });
fill.forEach((n) => { out[n + "-fill"] = grab(path.join(dir, "fill", n + "-fill.svg")); });
fs.writeFileSync(path.join(__dirname, "..", "assets/js/data/icons.js"),
  "/* Phosphor Icons (MIT) — https://phosphoricons.com ，由 tools/build_icons.js 生成 */\nwindow.ICONS = " + JSON.stringify(out) + ";\n");
console.log(Object.keys(out).length, "icons");
