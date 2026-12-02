'use strict';
// docx-edit.js - targeted edits to a .docx that people have already changed in Word, where rebuilding it from its
// generator would throw their changes away. Edits document.xml (and header XML) in place.
//
// The rule: every lookup must match exactly the expected number of places, or it throws and nothing is written.
// Work on a copy, compare extractText() before and after, and open the result in Word before replacing the original.
//
// Packages: jszip@3.10.2, @xmldom/xmldom@0.9.12, xpath@0.0.36 (NODE_PATH must reach them).
// Text arguments take the kit's markup: **bold**, `code`, ~~grey italic~~. New runs copy the formatting of the
// paragraph's own runs of the same kind (plain, bold, code, italic), or of the fallback runs you pass.
//
// Example:
//   const d = require('./docx-edit.js');
//   const pkg = await d.openDocx('guide.docx');
//   const doc = await d.getXml(pkg, 'word/document.xml');
//   d.replaceText(d.bodyOf(doc), 'Version 1.0', 'Version 1.1', 1);
//   const row = d.findRow(d.tablesOf(doc)[3], 'Old row text', { startsWith: true });
//   d.addRowAfter(row, row, ['`NEWFOLDER`', 'What it holds', '12']);
//   await d.saveDocx(pkg, 'guide-edited.docx');
const fs = require('fs');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const xpath = require('xpath');

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const select = xpath.useNamespaces({ w: W });

async function openDocx(path) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path));
  return { zip, xml: {}, path };
}

// Parsed XML of one part, e.g. 'word/document.xml' or 'word/header1.xml'. Saved by saveDocx().
async function getXml(pkg, name) {
  if (!pkg.xml[name]) {
    const file = pkg.zip.file(name);
    if (!file) throw new Error(`No ${name} in ${pkg.path}`);
    pkg.xml[name] = new DOMParser().parseFromString(await file.async('string'), 'text/xml');
  }
  return pkg.xml[name];
}

async function saveDocx(pkg, outPath) {
  for (const [name, doc] of Object.entries(pkg.xml)) {
    pkg.zip.file(name, new XMLSerializer().serializeToString(doc));
  }
  const buf = await pkg.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  fs.writeFileSync(outPath, buf);
}

const pText = (p) => select('.//w:t', p).map((t) => t.textContent).join('');

function findParas(scope, text, { startsWith = false } = {}) {
  return select('.//w:p', scope).filter((p) => {
    const t = pText(p);
    return startsWith ? t.startsWith(text) : t === text;
  });
}

// The one paragraph whose text equals (or starts with) text. Throws unless there is exactly one.
function findPara(scope, text, opts) {
  const list = findParas(scope, text, opts);
  if (list.length !== 1) throw new Error(`Expected 1 paragraph for "${text.slice(0, 70)}", found ${list.length}`);
  return list[0];
}

function runStyle(r) {
  const rpr = select('./w:rPr', r)[0];
  if (!rpr) return 'plain';
  const font = select('./w:rFonts/@w:ascii', rpr)[0];
  if (font && font.value === 'Consolas') return 'code';
  if (select('./w:b', rpr).length) return 'bold';
  if (select('./w:i', rpr).length) return 'italic';
  return 'plain';
}

// "plain **bold** `code` ~~italic~~" -> [['plain', 'plain '], ['bold', 'bold'], ...]
function segs(str) {
  return String(str).split(/(\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~)/g).filter(Boolean).map((part) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return ['bold', part.slice(2, -2)];
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return ['code', part.slice(1, -1)];
    if (part.length > 4 && part.startsWith('~~') && part.endsWith('~~')) return ['italic', part.slice(2, -2)];
    return ['plain', part];
  });
}

function newRun(doc, text, rprTemplate) {
  const r = doc.createElementNS(W, 'w:r');
  if (rprTemplate) r.appendChild(rprTemplate.cloneNode(true));
  const t = doc.createElementNS(W, 'w:t');
  t.setAttribute('xml:space', 'preserve');
  t.appendChild(doc.createTextNode(text));
  r.appendChild(t);
  return r;
}

// Run formatting comes from the paragraph's own runs first, then from the fallback { style: rPr } you pass.
function templatesOf(p, fallback) {
  const tpl = new Map();
  for (const r of select('./w:r', p)) {
    const k = runStyle(r);
    if (!tpl.has(k)) tpl.set(k, select('./w:rPr', r)[0] || null);
  }
  for (const [k, v] of Object.entries(fallback || {})) if (!tpl.has(k)) tpl.set(k, v);
  return tpl;
}
// rPr of the first run of each kind in a paragraph: a fallback for a paragraph that lacks one.
function runTemplates(p) {
  return Object.fromEntries(templatesOf(p, {}));
}

function appendSegs(p, str, tpl) {
  for (const [style, text] of segs(str)) {
    if (!tpl.has(style)) throw new Error(`No run template for style "${style}" in "${str.slice(0, 50)}"; pass a fallback`);
    p.appendChild(newRun(p.ownerDocument, text, tpl.get(style)));
  }
}

// Replaces the paragraph's runs with str.
function setRuns(p, str, fallback) {
  const tpl = templatesOf(p, fallback);
  for (const n of select('./w:r|./w:hyperlink|./w:proofErr', p)) p.removeChild(n);
  appendSegs(p, str, tpl);
}
// Adds str at the end of the paragraph.
function addRuns(p, str, fallback) {
  appendSegs(p, str, templatesOf(p, fallback));
}
function appendText(p, suffix) {
  const ts = select('./w:r/w:t', p);
  if (!ts.length) throw new Error('appendText: paragraph has no text run');
  const last = ts[ts.length - 1];
  last.textContent = last.textContent + suffix;
  last.setAttribute('xml:space', 'preserve');
}

// Replaces text that sits inside single w:t nodes. Throws unless it finds exactly `expected` nodes.
// (Word may split a sentence across runs: if the text isn't found, replace a shorter piece, or use setRuns.)
function replaceText(scope, oldS, newS, expected = 1) {
  const hits = select('.//w:t', scope).filter((t) => t.textContent.includes(oldS));
  if (hits.length !== expected) throw new Error(`replaceText: "${oldS.slice(0, 70)}" found in ${hits.length} runs, expected ${expected}`);
  for (const t of hits) {
    t.textContent = t.textContent.split(oldS).join(newS);
    t.setAttribute('xml:space', 'preserve');
  }
}

function stripBookmarks(node) {
  for (const n of select('.//w:bookmarkStart|.//w:bookmarkEnd', node)) n.parentNode.removeChild(n);
}

// A new paragraph after anchor, shaped like cloneFrom (spacing, numbering), with the text str.
function addParaAfter(anchor, cloneFrom, str, fallback) {
  const np = cloneFrom.cloneNode(true);
  stripBookmarks(np);
  setRuns(np, str, fallback);
  anchor.parentNode.insertBefore(np, anchor.nextSibling);
  return np;
}

// paras: a string, or an array of strings (one per paragraph in the cell).
function setCell(tc, paras, fallback) {
  const list = Array.isArray(paras) ? paras : [paras];
  const ps = select('./w:p', tc);
  const first = ps[0];
  for (let j = 1; j < ps.length; j++) tc.removeChild(ps[j]);
  const source = first.cloneNode(true);
  setRuns(first, list[0], fallback);
  let prev = first;
  for (let j = 1; j < list.length; j++) {
    const np = source.cloneNode(true);
    setRuns(np, list[j], fallback);
    tc.insertBefore(np, prev.nextSibling);
    prev = np;
  }
}

// A new table row after anchorRow, shaped like cloneFromRow, one entry per cell.
function addRowAfter(anchorRow, cloneFromRow, cells, fallback) {
  const nr = cloneFromRow.cloneNode(true);
  stripBookmarks(nr);
  const tcs = select('./w:tc', nr);
  if (tcs.length !== cells.length) throw new Error(`addRowAfter: row has ${tcs.length} cells, got ${cells.length}`);
  tcs.forEach((tc, i) => setCell(tc, cells[i], fallback));
  anchorRow.parentNode.insertBefore(nr, anchorRow.nextSibling);
  return nr;
}

const rowText = (tr) => select('./w:tc', tr).map((tc) => select('./w:p', tc).map(pText).filter((s) => s.trim()).join(' \u00B6 ')).join(' || ');

// The row of tbl whose cell (default: the first) equals or starts with text. Exactly one must match.
function findRow(tbl, text, { startsWith = false, cell = 0 } = {}) {
  const rows = select('./w:tr', tbl).filter((tr) => {
    const tcs = select('./w:tc', tr);
    if (tcs.length <= cell) return false;
    const t = select('./w:p', tcs[cell]).map(pText).join(' \u00B6 ');
    return startsWith ? t.startsWith(text) : t === text;
  });
  if (rows.length !== 1) throw new Error(`findRow: expected 1 row for "${text.slice(0, 60)}", found ${rows.length}`);
  return rows[0];
}

const bodyOf = (doc) => select('/w:document/w:body', doc)[0];
const tablesOf = (doc) => select('/w:document/w:body/w:tbl', doc);

// Plain-text view, one line per paragraph or table row, for comparing before and after an edit.
function extractText(doc) {
  const lines = [];
  for (const child of Array.from(bodyOf(doc).childNodes)) {
    if (child.nodeType !== 1) continue;
    if (child.localName === 'p') {
      const t = pText(child);
      if (t.trim()) lines.push(t);
    } else if (child.localName === 'tbl') {
      lines.push('[table]');
      for (const tr of select('./w:tr', child)) lines.push('  | ' + rowText(tr));
      lines.push('[/table]');
    } else if (child.localName === 'sdt') {
      lines.push('[contents]');
    }
  }
  return lines.join('\n') + '\n';
}

module.exports = {
  W, select, openDocx, getXml, saveDocx, pText, findParas, findPara, runStyle, segs, setRuns, addRuns, appendText,
  replaceText, addParaAfter, setCell, addRowAfter, rowText, findRow, bodyOf, tablesOf, extractText, stripBookmarks,
  runTemplates,
};
