// layout.js — robust + diagnostic
const fs = require("fs");
const path = require("path");
const { csvParse } = require("d3-dsv");
const { pack, hierarchy } = require("d3-hierarchy");

const input = process.argv[2] || "Words.csv";
const csv = fs.readFileSync(path.resolve(input), "utf8");

// Parse CSV (rows excludes the header)
const rowsRaw = csvParse(csv);
console.log("CSV data rows:", rowsRaw.length);
if (rowsRaw.length) console.log("Detected headers:", Object.keys(rowsRaw[0]));

// Normalize fields (accept Word/word, Size/size, Color/color)
const norm = rowsRaw.map((d, i) => {
  const word = String(d.word ?? d.Word ?? "").trim();
  const sizeStr = String(d.size ?? d.Size ?? "").trim();
  // strip thousands separators and stray chars (e.g., "1,200" → "1200")
  const size = Number(sizeStr.replace(/[^\d.\-]/g, ""));
  const color = String(d.color ?? d.Color ?? "").trim();
  return { __row: i + 2, word, size, color, _raw: d };
});

// Quick diagnostics
const badWord = norm.filter(r => !r.word).length;
const badSize = norm.filter(r => !(Number.isFinite(r.size) && r.size > 0)).length;
console.log("Parsed rows:", norm.length);
console.log("Rows with empty 'word':", badWord);
console.log("Rows with bad 'size':", badSize);

// Keep only valid rows
const rows = norm.filter(r => r.word && Number.isFinite(r.size) && r.size > 0);
console.log("Kept rows:", rows.length);
console.log("First 5 kept:", rows.slice(0, 5));

// Build circle pack
const WIDTH = 4096, HEIGHT = 4096;
const root = hierarchy({ children: rows }).sum(d => d.size);
const packed = pack().size([WIDTH, HEIGHT]).padding(1)(root);
const leaves = packed.leaves().map(n => ({
  word: n.data.word,
  size: n.data.size,
  color: n.data.color || undefined,
  x: +n.x, y: +n.y, r: +n.r
}));

const out = { width: WIDTH, height: HEIGHT, count: leaves.length, nodes: leaves };
fs.writeFileSync(path.resolve("layout.json"), JSON.stringify(out));
console.log(`Wrote layout.json with ${leaves.length} circles`);
if (leaves.length <= 1) {
  console.warn("⚠ Only", leaves.length, "circle(s). Check header names (word,size,color), commas as separators, and numeric sizes.");
}
