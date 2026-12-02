'use strict';
// doc-kit.js - style kit of the Deployment Guide Kit, for docx-js 9.15.1 (npm package "docx").
//
// Builds Word documents in the look of the "Deployment Guide" template: section headings I-VIII in red over a red rule,
// Segoe UI text, tables with a pink header row and grey group rows, code boxes, amber and red note boxes, a clickable
// "(see note)" on every step that has an explanation, the Outcome checkboxes and the IT Approval table.
// The production deployment guide and the package-preparation document both use it, so the two look the same.
//
// Mini markup, accepted by every text argument:
//   **bold**   `code`   ~~grey italic~~
//   {{see:KEY}}        "(see note)": a link to the note of step KEY (StepBook adds these for you)
//   {{bm:ID}}          places the bookmark ID
//   {{link:ID|text}}   text that links to the bookmark ID
// `code` can't hold a backtick, and **bold** can't hold an asterisk: put such text in codeBlock() or cellCode().
//
// Usage (NODE_PATH must reach the docx package):
//   const kit = require('<path>/doc-kit.js');
//   const book = new kit.StepBook();  book.group('...'); book.step('key', 'One action.'); ...
//   const doc = kit.createDocument({ title, headerText: kit.headerText('Project', 'Production Deployment Guide', '1.0'), children });
//   kit.save(doc, 'out.docx');
// See examples/build-guide.example.js and examples/build-prep.example.js for complete documents.
const fs = require('fs');
const docx = require('docx');

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, AlignmentType, HeadingLevel, LevelFormat, PageNumber, Header, Footer,
  TableOfContents, VerticalAlign, TableLayoutType, HeightRule, InternalHyperlink, Bookmark,
} = docx;

// ---------- design tokens ----------
const FONT = 'Segoe UI';
const MONO = 'Consolas';
const C = {
  red: '9F1C2E', rule: 'C8102E', text: '1F2937', code: '374151', muted: '6B7280',
  border: 'CDD3DB', headFill: 'F6E3E6', groupFill: 'ECEFF3', labelFill: 'F4F5F7',
  noteFill: 'FFF7E5', noteBar: 'D99A00', warnFill: 'FDECEE', warnBar: 'C8102E',
};
const PAGE_W = 12240, PAGE_H = 15840, MARGIN_X = 1200;   // US Letter, in twentieths of a point (DXA)
const W = PAGE_W - 2 * MARGIN_X;                           // 9840 DXA of usable width: every table adds up to this
const STEP_W = [720, 9120];                                // No. | Description
const CENTER_FIRST = [AlignmentType.CENTER];

// The template's fixed wording.
const TEMPLATE = {
  I: 'I. Features and Changes Description',
  II: 'II. System Requirements',
  III: 'III. Impacted IT Resources / Services',
  IV: 'IV. Detailed Installation, Configuration and Execution Steps',
  V: 'V. Detailed Roll-back Plan',
  VI: 'VI. Attachments',
  VII: 'VII. Outcome',
  VIII: 'VIII. IT Approval',
  inSequence: '(in proper sequence)',
  executionSteps: 'Execution Steps (includes: Clean-up & Roll-back plan for application)',
  outcome: ['Completed as planned', 'Completed but with deviations from plan', 'Rolled-back', 'Aborted'],
  approvalHeader: ['', 'Name', 'Department', 'Signature', 'Date'],
};

// Section III's items A to H, each with the team that fills it in. The team names come from
// reference/company-defaults.md: iiiLabels({ business: '...', application: '...', infrastructure: '...' }).
const III_ITEMS = [
  ['A', 'A. Services affected:', 'business'],
  ['B', 'B. Potential change/s in system behavior:', 'business'],
  ['C', 'C. List of impacted reports as applicable:', 'application'],
  ['D', 'D. List of impacted applications:', 'application'],
  ['E', 'E. Systems/Server affected:', 'infrastructure'],
  ['F', 'F. List of Impacted network resources:', 'infrastructure'],
  ['G', 'G. List of impacted database resources:', 'infrastructure'],
  ['H', 'H. Impact to infrastructure (Active Directory, VLAN, Server IP address, New production servers, Qos settings, DHCP scope, etc.)', 'infrastructure'],
];
function iiiLabels(teams) {
  for (const role of ['business', 'application', 'infrastructure']) {
    if (!teams || !teams[role]) throw new Error(`iiiLabels needs the ${role} team's name (reference/company-defaults.md)`);
  }
  return Object.fromEntries(III_ITEMS.map(([letter, text, role]) => [letter, `${text} (${teams[role]})`]));
}

// ---------- text ----------
const SEE_NOTE = '(see\u00A0note)';   // a no-break space keeps the marker on one line

function runs(text, o = {}) {
  const size = o.size || 20;
  const color = o.color || C.text;
  return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~|\{\{(?:see|bm|link):[^}]+\}\})/g).filter(Boolean).map((part) => {
    const tag = /^\{\{(see|bm|link):([^}]+)\}\}$/.exec(part);
    if (tag) {
      const [, kind, arg] = tag;
      if (kind === 'see') {
        return new InternalHyperlink({ anchor: `note_${arg}`, children: [new TextRun({ text: SEE_NOTE, italics: true, font: FONT, size: size - 1, color: C.muted })] });
      }
      if (kind === 'bm') return new Bookmark({ id: arg, children: [] });
      const [anchor, label] = arg.split('|');
      return new InternalHyperlink({ anchor, children: [new TextRun({ text: label, font: FONT, size, color, bold: o.bold })] });
    }
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return new TextRun({ text: part.slice(2, -2), bold: true, font: FONT, size, color });
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return new TextRun({ text: part.slice(1, -1), font: MONO, size: size - 1, color: C.code });
    }
    if (part.length > 4 && part.startsWith('~~') && part.endsWith('~~')) {
      return new TextRun({ text: part.slice(2, -2), italics: true, font: FONT, size: size - 1, color: C.muted });
    }
    return new TextRun({ text: part, font: FONT, size, color, bold: o.bold, italics: o.italics });
  });
}

// A body paragraph. Options: size, color, bold, italics, align, keepNext, keepLines, indent, before, after, line.
function para(text, o = {}) {
  return new Paragraph({
    children: runs(text, o),
    alignment: o.align,
    keepNext: o.keepNext,
    keepLines: o.keepLines,
    indent: o.indent,
    spacing: { before: o.before ?? 0, after: o.after ?? 120, line: o.line ?? 276 },
  });
}

// A bullet (level 0) or a dash (level 1).
function bullet(text, level = 0, o = {}) {
  return new Paragraph({
    children: runs(text, o),
    numbering: { reference: 'bullets', level },
    keepNext: o.keepNext,
    spacing: { before: 0, after: o.after ?? 50, line: 270 },
  });
}

// Section heading (I. to VIII., or 1., 2. ...). Options: pageBreak, suffix (smaller text after it).
function h1(text, o = {}) {
  const children = [new TextRun({ text, font: FONT, size: 30, bold: true, color: C.red })];
  if (o.suffix) children.push(new TextRun({ text: ' ' + o.suffix, font: FONT, size: 18, bold: true, color: C.red }));
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: !!o.pageBreak,
    keepNext: true,
    keepLines: true,
    spacing: { before: o.pageBreak ? 0 : 400, after: 160 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.rule, space: 4 } },
    children,
  });
}
function h2(text, o = {}) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    pageBreakBefore: !!o.pageBreak,
    keepNext: true,
    keepLines: true,
    spacing: { before: o.pageBreak ? 0 : 300, after: 110 },
    children: [new TextRun({ text, font: FONT, size: 24, bold: true, color: C.red })],
  });
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    keepNext: true,
    keepLines: true,
    spacing: { before: 220, after: 90 },
    children: [new TextRun({ text, font: FONT, size: 21, bold: true, color: C.text })],
  });
}
// A bold line that stays with what follows (the owner groups of II, the items A-H of III).
function label(text) {
  return new Paragraph({ keepNext: true, spacing: { before: 160, after: 50 }, children: runs(text, { bold: true }) });
}
function spacer(after = 140) {
  return new Paragraph({ spacing: { before: 0, after, line: 240 }, children: [] });
}
// II and III: { group: 'Owner' } rows become bold labels, the others bullets. A row is 'text' or ['text'].
function checklist(rows) {
  return rows.map((row) => (row.group !== undefined ? label(row.group) : bullet(Array.isArray(row) ? row[0] : row)));
}

// ---------- tables ----------
const line = (color = C.border, size = 4) => ({ style: BorderStyle.SINGLE, size, color });
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

// One cell. content: a string (markup allowed), a Paragraph, or an array of them (one paragraph each).
function cell(content, width, o = {}) {
  const items = Array.isArray(content) ? content : [content];
  const children = items.map((item) => (item instanceof Paragraph ? item : new Paragraph({
    children: runs(item, { size: o.size || 18, bold: o.bold, color: o.color }),
    alignment: o.align,
    keepNext: o.keepNext,
    spacing: { before: 0, after: 40, line: 260 },
  })));
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    columnSpan: o.span,
    shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
    margins: { top: 70, bottom: 50, left: 110, right: 110 },
    verticalAlign: o.valign || VerticalAlign.TOP,
    borders: o.borders,
    children,
  });
}

// A table. widths must add up to W (9840). header: column titles, or null for none. rows: arrays of cell contents,
// or { group: 'title' } for a grey row across all columns.
// Options: align (per column, e.g. CENTER_FIRST), firstColFill, firstColBold, rowHeight, borderColor, borderSize,
// keepTogether (moves the whole table to the next page rather than splitting it).
function table(widths, header, rows, o = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  if (total !== W) throw new Error(`Table width ${total} != ${W}: ${JSON.stringify(header)}`);
  const trs = [];
  if (header) {
    trs.push(new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: header.map((h, i) => cell(h, widths[i], { bold: true, fill: C.headFill, align: o.align?.[i], keepNext: o.keepTogether })),
    }));
  }
  for (const [rowIndex, row] of rows.entries()) {
    const keepNext = !!o.keepTogether && rowIndex < rows.length - 1;
    if (row.group !== undefined) {
      trs.push(new TableRow({
        cantSplit: true,
        children: [cell(row.group, total, { span: widths.length, bold: true, fill: C.groupFill, keepNext: true })],
      }));
      continue;
    }
    if (row.length !== widths.length) throw new Error(`Row has ${row.length} cells, table has ${widths.length} columns: ${JSON.stringify(row).slice(0, 80)}`);
    trs.push(new TableRow({
      cantSplit: true,
      height: o.rowHeight ? { value: o.rowHeight, rule: HeightRule.ATLEAST } : undefined,
      children: row.map((value, i) => cell(value, widths[i], {
        fill: o.firstColFill && i === 0 ? C.labelFill : undefined,
        bold: o.firstColBold && i === 0,
        align: o.align?.[i],
        keepNext,
      })),
    }));
  }
  const edge = line(o.borderColor || C.border, o.borderSize || 4);
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    borders: { top: edge, bottom: edge, left: edge, right: edge, insideHorizontal: edge, insideVertical: edge },
    rows: trs,
  });
}

// Ruled lines to write on (Outcome remarks).
function writingLines(count) {
  const ruled = line('AEB6C1');
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    layout: TableLayoutType.FIXED,
    borders: { top: NONE, left: NONE, right: NONE, insideVertical: NONE, insideHorizontal: ruled, bottom: ruled },
    rows: Array.from({ length: count }, () => new TableRow({
      height: { value: 480, rule: HeightRule.ATLEAST },
      children: [new TableCell({ width: { size: W, type: WidthType.DXA }, children: [new Paragraph({ children: [] })] })],
    })),
  });
}

// A note box: kind 'note' (amber bar) or 'warn' (red bar). content: text with markup, or an array of paragraphs.
function note(content, kind = 'note') {
  const fill = kind === 'warn' ? C.warnFill : C.noteFill;
  const bar = kind === 'warn' ? C.warnBar : C.noteBar;
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    layout: TableLayoutType.FIXED,
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({
      cantSplit: true,
      children: [cell(content, W, {
        fill, size: 19,
        borders: { left: { style: BorderStyle.SINGLE, size: 24, color: bar }, top: NONE, bottom: NONE, right: NONE },
      })],
    })],
  });
}

// A command or query block as its own table. lines: plain text, no markup (ASCII only, so it copies cleanly).
function codeBlock(lines) {
  const frame = line('D5D9DF');
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    layout: TableLayoutType.FIXED,
    borders: { top: frame, bottom: frame, left: frame, right: frame, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({
      cantSplit: true,
      children: [new TableCell({
        width: { size: W, type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F5F6F8' },
        margins: { top: 110, bottom: 110, left: 170, right: 170 },
        children: lines.map((l) => new Paragraph({
          spacing: { before: 0, after: 0, line: 264 },
          children: [new TextRun({ text: l, font: MONO, size: 17, color: C.text })],
        })),
      })],
    })],
  });
}

// Command lines inside a step's cell: shaded paragraphs that read as one block. Use inside a step: [text, ...cellCode([...])].
function cellCode(lines) {
  return lines.map((l, i) => new Paragraph({
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F0F2F5' },
    indent: { left: 60, right: 60 },
    spacing: { before: i === 0 ? 60 : 0, after: i === lines.length - 1 ? 60 : 0, line: 252 },
    children: [new TextRun({ text: l.length ? l : ' ', font: MONO, size: 16, color: C.text })],
  }));
}
// One indented line inside a step's cell.
function cellLine(text) {
  return new Paragraph({ children: runs(text, { size: 18 }), indent: { left: 300 }, spacing: { before: 0, after: 20, line: 260 } });
}

function checkbox(text) {
  return new Paragraph({
    indent: { left: 360 },
    spacing: { before: 0, after: 160 },
    children: [
      new TextRun({ text: '\u2610', font: 'Segoe UI Symbol', size: 30, color: C.red }),
      new TextRun({ text: '   ' + text, font: FONT, size: 21, color: C.text }),
    ],
  });
}

// ---------- the package-preparation document: numbered sub-steps and "Check:" lines ----------
// Needs createDocument({ stepNumbering: true }). continueList: true keeps counting after a code box in between.
let listInstance = 0;
function stepList(items, o = {}) {
  if (!o.continueList) listInstance += 1;
  return items.map((s) => new Paragraph({
    numbering: { reference: 'steps', level: 0, instance: listInstance },
    spacing: { after: 100, line: 276 },
    children: runs(s),
  }));
}
function checkLine(text) {
  return para('**Check:** ' + text, { before: 60, after: 160 });
}

// ---------- cover, contents, Outcome, IT Approval ----------
// info: [[label, value], ...] for the table under the title. noteText: optional note under the table.
function coverPage({ kicker = 'DEPLOYMENT GUIDE', title, subtitle, tagline, info, noteText, noteKind = 'note' }) {
  return [
    new Paragraph({ spacing: { before: 3000, after: 0 }, children: [] }),
    new Paragraph({
      spacing: { after: 160 },
      children: [new TextRun({ text: kicker, font: FONT, size: 22, bold: true, color: C.rule, characterSpacing: 40 })],
    }),
    new Paragraph({
      spacing: { after: 80 },
      children: [new TextRun({ text: title, font: FONT, size: 64, bold: true, color: C.text })],
    }),
    new Paragraph({
      spacing: { after: 240 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: C.rule, space: 10 } },
      children: [new TextRun({ text: subtitle, font: FONT, size: 34, color: C.red })],
    }),
    para(tagline, { color: C.muted, size: 22, after: 560 }),
    table([2600, 7240], null, info, { firstColFill: true, firstColBold: true }),
    ...(noteText ? [spacer(240), note(noteText, noteKind)] : []),
  ];
}

// The Contents page. Word fills it in when the document is opened in Word and the table is updated (tools/word-job.ps1).
function contentsPage() {
  return [
    new Paragraph({
      pageBreakBefore: true,
      spacing: { before: 0, after: 240 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.rule, space: 4 } },
      children: [new TextRun({ text: 'Contents', font: FONT, size: 30, bold: true, color: C.red })],
    }),
    new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
  ];
}

function outcomeSection({ title = TEMPLATE.VII } = {}) {
  return [
    h1(title, { pageBreak: true }),
    spacer(80),
    ...TEMPLATE.outcome.map(checkbox),
    para('**Remarks:**', { before: 240, after: 0, keepNext: true }),
    writingLines(3),
  ];
}

function approvalSection({ title = TEMPLATE.VIII, rows = 4 } = {}) {
  return [
    h1(title),
    table([1840, 2700, 2000, 1900, 1400], TEMPLATE.approvalHeader,
      Array.from({ length: rows }, () => ['', '', '', '', '']),
      { firstColFill: true, rowHeight: 760, borderColor: 'A9B2BE', borderSize: 6 }),
  ];
}

// ---------- steps, notes and roll-back rows, by key ----------
// Steps are numbered in the order they are added. Everything else refers to them by key (book.S.key), so adding or
// moving a step renumbers every reference. An unknown key throws, so no reference can print "undefined".
function strictProxy(target, what) {
  return new Proxy(target, {
    get(t, key) {
      if (typeof key === 'string' && key !== 'toJSON' && !(key in t)) throw new Error(`Unknown ${what}: ${key}`);
      return t[key];
    },
  });
}

class StepBook {
  constructor() {
    this._steps = {};
    this._rows = [];
    this._notes = {};
    this._rollback = null;
    this._rb = {};
    this._stepTableBuilt = false;
    this.S = strictProxy(this._steps, 'step');
    this.RB = strictProxy(this._rb, 'roll-back row');
  }

  // A grey row naming the server and the team, e.g. 'Database - production database server (DBA)'.
  group(title) { this._rows.push({ group: title }); }

  // One step: one action, with its expected result or exact end message. desc: text, or [text, ...cellLine()/cellCode()].
  step(key, desc) {
    if (key in this._steps) throw new Error(`Duplicate step key: ${key}`);
    const number = Object.keys(this._steps).length + 1;
    this._steps[key] = number;
    this._rows.push({ key, number, desc });
    return number;
  }

  get count() { return Object.keys(this._steps).length; }
  range(a, b) { return `${this.S[a]}\u2013${this.S[b]}`; }

  // { stepKey: () => 'why the step is done ...' }: the explanations for Attachment E. A function can name step and
  // roll-back numbers (book.S.x, book.RB.y), which are only known once everything is added.
  notes(map) {
    if (this._stepTableBuilt) throw new Error('Add the notes before building the step table: their steps get a (see note) link.');
    for (const [key, value] of Object.entries(map)) {
      if (!(key in this._steps)) throw new Error(`Note for an unknown step: ${key}`);
      if (key in this._notes) throw new Error(`Second note for step ${key}`);
      this._notes[key] = value;
    }
  }

  // [[key, text], ...] in roll-back order. Returns book.RB (key -> row number).
  rollback(list) {
    this._rollback = list;
    list.forEach(([key], i) => {
      if (key in this._rb) throw new Error(`Duplicate roll-back key: ${key}`);
      this._rb[key] = i + 1;
    });
    return this.RB;
  }

  // Rows for IV: a step with a note gets "(see note)" and a bookmark on its number for the note's link back.
  stepRows() {
    this._stepTableBuilt = true;
    return this._rows.map((r) => {
      if (r.group !== undefined) return { group: r.group };
      const hasNote = r.key in this._notes;
      const marker = hasNote ? ` {{see:${r.key}}}` : '';
      const content = Array.isArray(r.desc) ? [r.desc[0] + marker, ...r.desc.slice(1)] : r.desc + marker;
      return [hasNote ? `{{bm:step_${r.key}}}${r.number}` : String(r.number), content];
    });
  }
  stepTable(header = ['No.', 'Description']) {
    return table(STEP_W, header, this.stepRows(), { align: CENTER_FIRST });
  }
  rollbackTable(header = ['No.', 'Procedure'], o = {}) {
    if (!this._rollback) throw new Error('Call rollback([...]) before rollbackTable()');
    const rows = this._rollback.map(([, text], i) => [String(i + 1), typeof text === 'function' ? text() : text]);
    return table(STEP_W, header, rows, { align: CENTER_FIRST, keepTogether: true, ...o });
  }
  // Attachment E: one row per note, by step number. The number links back to the step.
  notesTable(header = ['Step', 'Note']) {
    const rows = Object.keys(this._notes)
      .sort((a, b) => this._steps[a] - this._steps[b])
      .map((key) => {
        const value = this._notes[key];
        return [`{{link:step_${key}|${this._steps[key]}}}`, `{{bm:note_${key}}}${typeof value === 'function' ? value() : value}`];
      });
    return table(STEP_W, header, rows, { align: CENTER_FIRST });
  }

  toJSON(extra = {}) {
    return { steps: { ...this._steps }, notes: Object.keys(this._notes), rollback: { ...this._rb }, ...extra };
  }
  // Writes <document>.steps.json next to the .docx: the prep document and the checks read the step numbers from it.
  writeStepsJson(docxPath, extra = {}) {
    const out = docxPath.replace(/\.docx$/i, '.steps.json');
    fs.writeFileSync(out, JSON.stringify(this.toJSON(extra), null, 2));
    return out;
  }
}

// Reads a guide's steps.json. S.key and RB.key throw on an unknown key, like the StepBook's.
function readSteps(jsonPath) {
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  return { raw, S: strictProxy(raw.steps, 'guide step'), RB: strictProxy(raw.rollback || {}, 'guide roll-back row') };
}

// ---------- header, footer, document ----------
function headerText(project, documentName, version) {
  return `${project}  \u00B7  ${documentName}  \u00B7  Version ${version}`;
}
function makeHeader(text) {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E8C3C9', space: 4 } },
      children: [new TextRun({ text, font: FONT, size: 16, color: C.muted })],
    })],
  });
}
function makeFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: C.muted })],
    })],
  });
}

// creator, title, description: document properties. headerText: from headerText(). children: everything, in order.
// stepNumbering: true for a document that uses stepList() (the package-preparation document).
function createDocument({ creator = '', title = '', description = '', headerText: header, children, stepNumbering = false }) {
  const numbering = [{
    reference: 'bullets',
    levels: [
      { level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } } } },
      { level: 1, format: LevelFormat.BULLET, text: '\u2013', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 800, hanging: 260 } } } },
    ],
  }];
  if (stepNumbering) {
    numbering.push({
      reference: 'steps',
      levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
        style: { run: { bold: true, color: C.red }, paragraph: { indent: { left: 360, hanging: 360 } } } }],
    });
  }
  return new Document({
    creator,
    title,
    description,
    styles: {
      default: {
        document: { run: { font: FONT, size: 20, color: C.text }, paragraph: { spacing: { after: 0, line: 276 } } },
        heading1: { run: { font: FONT, size: 30, bold: true, color: C.red }, paragraph: { spacing: { before: 400, after: 160 }, keepNext: true, keepLines: true } },
        heading2: { run: { font: FONT, size: 24, bold: true, color: C.red }, paragraph: { spacing: { before: 300, after: 110 }, keepNext: true, keepLines: true } },
        heading3: { run: { font: FONT, size: 21, bold: true, color: C.text }, paragraph: { spacing: { before: 220, after: 90 }, keepNext: true, keepLines: true } },
      },
      paragraphStyles: [
        { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 20, bold: true, color: C.text }, paragraph: { spacing: { before: 140, after: 40 } } },
        { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 19, color: C.text }, paragraph: { spacing: { before: 0, after: 30 }, indent: { left: 360 } } },
      ],
    },
    numbering: { config: numbering },
    sections: [{
      properties: {
        titlePage: true,
        page: {
          size: { width: PAGE_W, height: PAGE_H },
          margin: { top: 1300, right: MARGIN_X, bottom: 1200, left: MARGIN_X, header: 600, footer: 600 },
        },
      },
      headers: { default: makeHeader(header || ''), first: new Header({ children: [new Paragraph({ children: [] })] }) },
      footers: { default: makeFooter(), first: makeFooter() },
      children,
    }],
  });
}

function save(doc, outPath) {
  return Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync(outPath, buffer);
    return buffer.length;
  });
}

module.exports = {
  docx, FONT, MONO, C, W, STEP_W, CENTER_FIRST, TEMPLATE, SEE_NOTE, iiiLabels,
  runs, para, bullet, h1, h2, h3, label, spacer, checklist,
  cell, table, writingLines, note, codeBlock, cellCode, cellLine, checkbox,
  stepList, checkLine, coverPage, contentsPage, outcomeSection, approvalSection,
  StepBook, readSteps, headerText, createDocument, save,
};
