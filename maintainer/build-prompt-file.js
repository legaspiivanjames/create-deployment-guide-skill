'use strict';
// build-prompt-file.js - regenerates deployment-guide-prompt.md, the single-file form of the skill: a short
// introduction, a small extractor script, then every file of skill/deployment-guide as a fenced block. Run it after
// every change to the skill folder, so the two never drift apart:
//   node maintainer/build-prompt-file.js [kit folder]   (default: this kit; writes <kit>/deployment-guide-prompt.md)
// check-kit.js checks that the file on disk equals what this script builds.
const fs = require('fs');
const path = require('path');

const KIT_ROOT = path.join(__dirname, '..');
const skillDir = (root = KIT_ROOT) => path.join(root, 'skill', 'deployment-guide');
const promptPath = (root = KIT_ROOT) => path.join(root, 'deployment-guide-prompt.md');
const ORDER = ['SKILL.md', 'reference/', 'kit/', 'tools/', 'templates/', 'examples/'];
const LANG = { '.md': 'markdown', '.js': 'js', '.ps1': 'powershell', '.psd1': 'powershell', '.sql': 'sql', '.json': 'json', '.targets': 'xml', '.txt': 'text' };

// The extractor the session saves and runs. Plain JavaScript, no packages.
const EXTRACTOR = [
  "'use strict';",
  '// extract-kit.js - writes the files embedded in deployment-guide-prompt.md into a folder (Windows line endings).',
  '// Usage: node extract-kit.js <deployment-guide-prompt.md> <target folder>',
  "const fs = require('fs');",
  "const path = require('path');",
  'const [src, target] = process.argv.slice(2);',
  "if (!src || !target) { console.error('Usage: node extract-kit.js <deployment-guide-prompt.md> <target folder>'); process.exit(1); }",
  "const lines = fs.readFileSync(src, 'utf8').split(/\\r?\\n/);",
  'let count = 0;',
  'for (let i = 0; i < lines.length; i++) {',
  '  const m = /^<!-- kit-file: (.+?) -->$/.exec(lines[i]);',
  '  if (!m) continue;',
  "  if (m[1].split('/').includes('..') || path.isAbsolute(m[1])) throw new Error('Bad path: ' + m[1]);",
  '  const fence = /^(`{4,})/.exec(lines[i + 1])[1];',
  '  const body = [];',
  '  let j = i + 2;',
  '  for (; lines[j] !== fence; j++) {',
  "    if (j >= lines.length) throw new Error('Unclosed block: ' + m[1]);",
  '    body.push(lines[j]);',
  '  }',
  "  const out = path.join(target, ...m[1].split('/'));",
  '  fs.mkdirSync(path.dirname(out), { recursive: true });',
  "  fs.writeFileSync(out, body.join('\\r\\n') + '\\r\\n');",
  '  count++;',
  '  i = j;',
  '}',
  "console.log(count + ' files written to ' + path.resolve(target));",
];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

// The skill's files, in reading order, as { rel, text } with LF line endings and no trailing newline.
function skillFiles(root = KIT_ROOT) {
  const skill = skillDir(root);
  const rank = (rel) => { const i = ORDER.findIndex((p) => (p.endsWith('/') ? rel.startsWith(p) : rel === p)); return i < 0 ? ORDER.length : i; };
  return walk(skill)
    .map((f) => path.relative(skill, f).split(path.sep).join('/'))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((rel) => ({ rel, text: fs.readFileSync(path.join(skill, rel), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n+$/, '') }));
}

function fenceFor(text) {
  const longest = Math.max(0, ...text.split('\n').map((l) => (/^(`+)/.exec(l) || ['', ''])[1].length));
  return '`'.repeat(Math.max(4, longest + 1));
}

function buildPrompt(root = KIT_ROOT) {
  const files = skillFiles(root);
  const kb = Math.round(files.reduce((n, f) => n + Buffer.byteLength(f.text), 0) / 1024);
  const out = [
    '# Deployment Guide Kit - single-file prompt',
    '',
    '> Generated from `skill/deployment-guide` by `maintainer/build-prompt-file.js`. Don\'t edit it by hand.',
    '',
    'You are working in a project\'s repository. The user wants the project\'s production deployment prepared in the',
    '"Deployment Guide" template format: the deployment files, a package-preparation document and a production',
    'deployment guide (Word and PDF). This file holds the instructions and every file of the kit that does it.',
    '',
    '**Do this first. Don\'t read past the end of this section:** what follows is file content for the extractor',
    `(${files.length} files, about ${kb} KB).`,
    '',
    '1. Save the JavaScript below as `extract-kit.js` in a scratch folder outside the repository.',
    '2. Run it, with the full path of this file and the target folder:',
    '   - Windows PowerShell: `node extract-kit.js "<full path of this file>" "$env:LOCALAPPDATA\\deployment-guide-kit\\kit"`',
    '   - cmd: `node extract-kit.js "<full path of this file>" "%LOCALAPPDATA%\\deployment-guide-kit\\kit"`',
    '   - Git Bash: `node extract-kit.js "<full path of this file>" "$LOCALAPPDATA/deployment-guide-kit/kit"`',
    '',
    `   It prints \`${files.length} files written to ...\`.`,
    '3. Read `SKILL.md` in that folder and follow it. `<kit>` in it means that folder.',
    '',
    '```js',
    ...EXTRACTOR,
    '```',
    '',
    '<!-- KIT FILES: everything below is read by extract-kit.js -->',
    '',
  ];
  for (const f of files) {
    const fence = fenceFor(f.text);
    out.push(`<!-- kit-file: ${f.rel} -->`, fence + (LANG[path.extname(f.rel)] || ''), f.text, fence, '');
  }
  return out.join('\n');
}

module.exports = { buildPrompt, skillFiles, skillDir, promptPath, EXTRACTOR, KIT_ROOT };

if (require.main === module) {
  const root = process.argv[2] ? path.resolve(process.argv[2]) : KIT_ROOT;
  const text = buildPrompt(root);
  fs.writeFileSync(promptPath(root), text.split('\n').join('\r\n'));   // CRLF, like every other file of the kit
  console.log(`Wrote ${promptPath(root)} (${Buffer.byteLength(text)} bytes, ${skillFiles(root).length} files)`);
}
