'use strict';
// pdf-links.js - read-only: lists the link annotations of a PDF by page, and the pages they open, so you can see that
// the Contents entries, the "(see note)" links and the notes' links back survived the export.
// Handles plain objects and compressed object streams. No packages needed.
// Usage: node pdf-links.js <file.pdf>
const fs = require('fs');
const zlib = require('zlib');

const file = process.argv[2];
if (!file) { console.error('Usage: node pdf-links.js <file.pdf>'); process.exit(1); }
const text = fs.readFileSync(file).toString('latin1');
const objects = new Map();   // object number -> dictionary text

for (const m of text.matchAll(/(\d+)\s+0\s+obj\b([\s\S]*?)\bendobj/g)) objects.set(Number(m[1]), m[2]);

// Objects inside compressed object streams.
for (const [, body] of [...objects]) {
  if (!/\/Type\s*\/ObjStm/.test(body)) continue;
  const n = Number(/\/N\s+(\d+)/.exec(body)[1]);
  const first = Number(/\/First\s+(\d+)/.exec(body)[1]);
  const start = body.indexOf('stream') + 'stream'.length;
  const s = body.slice(start).replace(/^\r?\n/, '');
  const raw = Buffer.from(s.slice(0, s.lastIndexOf('endstream')), 'latin1');
  let data;
  try { data = zlib.inflateSync(raw).toString('latin1'); } catch { continue; }
  const head = data.slice(0, first).trim().split(/\s+/).map(Number);
  for (let i = 0; i < n; i++) {
    const num = head[2 * i], off = head[2 * i + 1];
    const end = i + 1 < n ? head[2 * i + 3] : data.length - first;
    objects.set(num, data.slice(first + off, first + end));
  }
}

const refs = (s) => [...s.matchAll(/(\d+)\s+0\s+R/g)].map((m) => Number(m[1]));
const root = [...objects].find(([, b]) => /\/Type\s*\/Pages\b/.test(b) && !/\/Parent\s/.test(b));
if (!root) { console.error('No page tree found: is this a complete PDF?'); process.exit(1); }
const pages = [];
(function walk(num) {
  const body = objects.get(num) || '';
  if (/\/Type\s*\/Pages\b/.test(body)) refs(/\/Kids\s*\[([^\]]*)\]/.exec(body)[1]).forEach(walk);
  else pages.push(num);
})(root[0]);
const pageOf = (num) => pages.indexOf(num) + 1;

let total = 0;
for (const [i, num] of pages.entries()) {
  const body = objects.get(num);
  let annots = /\/Annots\s*\[([^\]]*)\]/.exec(body)?.[1];
  if (!annots) { const r = /\/Annots\s+(\d+)\s+0\s+R/.exec(body); if (r) annots = objects.get(Number(r[1])); }
  if (!annots) continue;
  const targets = [];
  for (const a of refs(annots)) {
    const ab = objects.get(a) || '';
    if (!/\/Subtype\s*\/Link/.test(ab)) continue;
    const dest = /\/Dest\s*\[\s*(\d+)\s+0\s+R/.exec(ab) || /\/S\s*\/GoTo[\s\S]*?\/D\s*\[\s*(\d+)\s+0\s+R/.exec(ab);
    if (dest) targets.push(pageOf(Number(dest[1])));
    else if (/\/URI/.test(ab)) targets.push('web');
    else targets.push('?');
  }
  if (!targets.length) continue;
  total += targets.length;
  const counts = {};
  for (const t of targets) counts[t] = (counts[t] || 0) + 1;
  console.log(`page ${i + 1}: ${targets.length} link(s) -> ` + Object.entries(counts).map(([p, c]) => `page ${p}${c > 1 ? ` x${c}` : ''}`).join(', '));
}
console.log(`${pages.length} pages, ${total} links`);
