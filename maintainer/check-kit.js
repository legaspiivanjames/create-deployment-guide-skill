'use strict';
// check-kit.js - checks the kit itself. Run it after build-prompt-file.js:
//   node maintainer/check-kit.js [kit folder] [--public]
//   1. No names of the project the kit came from, in any text file (the lists: maintainer/private/source-names.js).
//   2. The organization's own values (package server, folders, team names) appear only in
//      reference/company-defaults.md and the prompt file that embeds it; with --public, nowhere at all, including
//      the sample documents' contents and metadata.
//   3. SKILL.md has valid frontmatter (name, description).
//   4. Every kit path that SKILL.md and the reference pages mention exists.
//   5. deployment-guide-prompt.md is up to date (equals what build-prompt-file.js builds now).
//   6. Its extractor writes back every skill file, unchanged.
//   7. Code files are ASCII, without a byte-order mark.
// Exit code 0 when everything passes. --public reads the .docx samples with jszip (NODE_PATH must reach it).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { buildPrompt, skillFiles, skillDir, promptPath, EXTRACTOR, KIT_ROOT } = require('./build-prompt-file.js');

const args = process.argv.slice(2);
const PUBLIC = args.includes('--public');
const ROOT = args.find((a) => !a.startsWith('--')) ? path.resolve(args.find((a) => !a.startsWith('--'))) : KIT_ROOT;
const SKILL = skillDir(ROOT);
const OUT = promptPath(ROOT);

let pass = 0, fail = 0;
const check = (ok, name) => { if (ok) pass++; else { fail++; console.log('FAIL: ' + name); } };

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? (e.name === '.git' ? [] : walk(path.join(dir, e.name))) : [path.join(dir, e.name)]));
}
const TEXT = /\.(md|js|ps1|psd1|sql|json|targets|txt|gitattributes)$/i;
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const files = walk(ROOT).filter((f) => TEXT.test(f) || path.basename(f) === '.gitattributes');

// ---- 1-2. The names lists live in maintainer/private/source-names.js, which is never published: a published copy
// has no lists, so these two checks pass there by design (export-public.js runs them, with the lists, before that).
let FORBIDDEN = [], ORG = [], ALLOWED = [];
try {
  ({ FORBIDDEN, ORG, ALLOWED = [] } = require('./private/source-names.js'));
} catch {
  console.log('No maintainer/private/source-names.js here: the name checks are skipped.');
}
// INSTALL-FOR-TEAMMATES.md (the message teammates send their agent) and INSTALL-BY-HAND.md (the PowerShell fallback)
// are internal, never exported: they carry the organization's defaults.
const ORG_ALLOWED = PUBLIC ? [] : ['skill/deployment-guide/reference/company-defaults.md', 'deployment-guide-prompt.md',
  'INSTALL-FOR-TEAMMATES.md', 'INSTALL-BY-HAND.md'];
const defaultsFile = path.join(skillDir(ROOT), 'reference', 'company-defaults.md');
const norm = (t) => t.replace(/\r\n/g, '\n').replace(/\n+$/, '');
const byHand = path.join(ROOT, 'INSTALL-BY-HAND.md');
if (fs.existsSync(byHand)) {
  const block = /\$defaults = @'\r?\n([\s\S]*?)\r?\n'@/.exec(fs.readFileSync(byHand, 'utf8'));
  check(!!block && norm(block[1]) === norm(fs.readFileSync(defaultsFile, 'utf8')), 'INSTALL-BY-HAND.md writes exactly reference/company-defaults.md');
}
const installDoc = path.join(ROOT, 'INSTALL-FOR-TEAMMATES.md');
if (fs.existsSync(installDoc)) {
  // The message names every default, folders by their root (the part before \<PROJECT>), except the derived
  // package-location row.
  const message = (/```text\r?\n([\s\S]*?)\r?\n```/.exec(fs.readFileSync(installDoc, 'utf8')) || [null, ''])[1];
  const values = [...fs.readFileSync(defaultsFile, 'utf8').matchAll(/^\| (.+?) \| (.+?) \|\s*$/gm)]
    .filter((m) => !/^(Setting|---|How the guide writes)/.test(m[1]))
    .map((m) => (/`([^`]+)`/.exec(m[2]) || [null, m[2].trim()])[1].split('\\<')[0]);
  const missing = values.filter((v) => !message.includes(v));
  check(values.length >= 7 && missing.length === 0, `the install message names every company default (${missing.length ? 'missing: ' + missing.join(', ') : values.length + ' values'})`);
}
const SELF = ['maintainer/private/source-names.js'];   // holds both lists

for (const f of files) {
  if (SELF.includes(rel(f))) continue;
  const text = ALLOWED.reduce((t, re) => t.replace(re, ''), fs.readFileSync(f, 'utf8'));
  const hits = FORBIDDEN.filter(([re]) => re.test(text)).map(([, why]) => why);
  check(hits.length === 0, `${rel(f)} names nothing of the source project (${[...new Set(hits)].join(', ')})`);
  if (!ORG_ALLOWED.includes(rel(f))) {
    const org = ORG.filter(([re]) => re.test(text)).map(([, why]) => why);
    check(org.length === 0, `${rel(f)} holds none of the organization's own values (${[...new Set(org)].join(', ')})${PUBLIC ? '' : ': they belong in company-defaults.md'}`);
  }
}

// Word lock files (~$name.docx) hold the name of whoever opened the document: never keep or publish one.
const lockFiles = walk(ROOT).filter((f) => path.basename(f).startsWith('~$')).map(rel);
check(lockFiles.length === 0, `no Word lock files (~$...)${lockFiles.length ? ': ' + lockFiles.join(', ') : ''}`);

// The sample documents of a public copy: every XML part of each .docx (contents and metadata), and each PDF's metadata.
if (PUBLIC) {
  const samples = fs.existsSync(path.join(ROOT, 'style-sample')) ? walk(path.join(ROOT, 'style-sample')) : [];
  const docxFiles = samples.filter((f) => /\.docx$/i.test(f));
  let JSZip = null;
  try { JSZip = require('jszip'); } catch { check(docxFiles.length === 0, 'jszip is reachable (NODE_PATH) to read the .docx samples'); }
  const pending = [];
  for (const f of docxFiles) {
    if (!JSZip) break;
    pending.push(JSZip.loadAsync(fs.readFileSync(f)).then(async (zip) => {
      let text = '';
      for (const name of Object.keys(zip.files).filter((n) => /\.xml$|\.rels$/i.test(n))) text += await zip.file(name).async('string');
      const hits = [...FORBIDDEN, ...ORG].filter(([re]) => re.test(text)).map(([, why]) => why);
      check(hits.length === 0, `${rel(f)} (contents and metadata) holds no private name or value (${[...new Set(hits)].join(', ')})`);
    }));
  }
  // A PDF's text comes from its .docx (checked above); its metadata is what Word adds: the document information and
  // the XMP packet. Only those are read here, because compressed page data can match short names by chance.
  for (const f of samples.filter((x) => /\.pdf$/i.test(x))) {
    const raw = fs.readFileSync(f).toString('latin1');
    const info = [...raw.matchAll(/\/(?:Author|Creator|Producer|Title|Subject|Keywords)\s*\(([^)]*)\)/g)].map((m) => m[1]);
    const xmp = [...raw.matchAll(/<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/g)].map((m) => m[0]);
    const text = [...info, ...xmp].join('\n');
    const hits = [...FORBIDDEN, ...ORG].filter(([re]) => re.test(text)).map(([, why]) => why);
    check(info.length > 0 && hits.length === 0, `${rel(f)} has no private name or value in its metadata (${[...new Set(hits)].join(', ')})`);
  }
  Promise.all(pending).then(finish).catch((e) => { check(false, 'reading the .docx samples: ' + e.message); finish(); });
} else {
  finish();
}

function finish() {
  // ---- 3. Frontmatter.
  const skillMd = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(skillMd);
  check(!!fm, 'SKILL.md starts with --- frontmatter ---');
  const name = fm && /^name: (.+)$/m.exec(fm[1]);
  const description = fm && /^description: (.+)$/m.exec(fm[1]);
  check(!!name && name[1].trim() === 'deployment-guide', 'frontmatter name is deployment-guide');
  check(!!description && description[1].length > 50 && description[1].length <= 1024, `frontmatter description is 50-1024 characters (${description ? description[1].length : 0})`);

  // ---- 4. Paths mentioned in the instructions.
  const docs = ['SKILL.md', ...fs.readdirSync(path.join(SKILL, 'reference')).map((f) => 'reference/' + f)];
  const mentioned = new Set();
  for (const d of docs) {
    const text = fs.readFileSync(path.join(SKILL, d), 'utf8');
    for (const m of text.matchAll(/(?:^|[\s`(<>/])((?:kit|reference|templates|examples|tools)\/[A-Za-z0-9_.-]+\.[a-z0-9]+)/gm)) mentioned.add(m[1]);
  }
  for (const p of mentioned) check(fs.existsSync(path.join(SKILL, p)), `${p} (mentioned in the instructions) exists`);
  check(mentioned.size >= 10, `the instructions mention the kit's files (${mentioned.size} paths)`);

  // ---- 5. The prompt file is current.
  const onDisk = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  check(onDisk === buildPrompt(ROOT), 'deployment-guide-prompt.md is up to date (run build-prompt-file.js)');

  // ---- 6. Round trip through the extractor.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-extract-'));
  try {
    fs.writeFileSync(path.join(tmp, 'extract-kit.js'), EXTRACTOR.join('\n') + '\n');
    const outDir = path.join(tmp, 'kit');
    const said = execFileSync(process.execPath, [path.join(tmp, 'extract-kit.js'), OUT, outDir], { encoding: 'utf8' });
    const expected = skillFiles(ROOT);
    check(said.startsWith(`${expected.length} files written`), `extractor reports ${expected.length} files (${said.trim()})`);
    for (const f of expected) {
      const p = path.join(outDir, ...f.rel.split('/'));
      const got = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      check(got !== null && got.replace(/\r\n/g, '\n').replace(/\n+$/, '') === f.text && !/[^\r]\n/.test(got), `extracted ${f.rel} equals the skill's file (CRLF)`);
    }
    check(walk(outDir).length === expected.length, 'the extractor writes nothing else');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // ---- 7. Code files: ASCII, no byte-order mark.
  for (const f of files.filter((x) => /\.(js|ps1|psd1|sql|json|targets)$/i.test(x))) {
    const bytes = fs.readFileSync(f);
    check(!bytes.some((b) => b > 0x7e), `${rel(f)} is ASCII, without a byte-order mark`);
  }

  console.log(`passed ${pass}, failed ${fail}`);
  process.exit(fail ? 1 : 0);
}
