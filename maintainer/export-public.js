'use strict';
// export-public.js - writes a copy of the kit for publishing, for example to a public GitHub repository:
//   node maintainer/export-public.js <target folder> [--samples <folder>]     (NODE_PATH must reach jszip)
// --samples takes the .docx and .pdf samples from another folder than style-sample (the kit test's fresh builds).
// The target must be empty, or hold only a .git folder (a fresh clone). The copy has:
//   - skill/, maintainer/ and style-sample/ (docx and pdf), but never maintainer/private/;
//   - reference/company-defaults.md replaced by maintainer/public/company-defaults.md: placeholders instead of the
//     organization's own values;
//   - HOW-TO-USE.md as README.md, and a .gitattributes file;
//   - a fresh deployment-guide-prompt.md, built from the copy;
//   - the .docx samples without personal names in their metadata ("last modified by" becomes the document's
//     creator; the company field is emptied).
// Then it runs check-kit.js --public on the copy, with the private name lists, and stops with an error if anything
// private is left.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const JSZip = require('jszip');
const { buildPrompt, promptPath } = require('./build-prompt-file.js');

const KIT = path.join(__dirname, '..');
const target = process.argv[2] && path.resolve(process.argv[2]);
const samplesAt = process.argv.indexOf('--samples');
const SAMPLES = samplesAt > 0 && process.argv[samplesAt + 1] ? path.resolve(process.argv[samplesAt + 1]) : path.join(KIT, 'style-sample');
if (!target) { console.error('Usage: node maintainer/export-public.js <target folder>'); process.exit(1); }
if (fs.existsSync(target) && fs.readdirSync(target).some((n) => n !== '.git')) {
  console.error(`${target} is not empty: only a .git folder may be there.`);
  process.exit(1);
}

function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (skip && skip(s, e)) continue;
    if (e.isDirectory()) copyDir(s, d, skip); else fs.copyFileSync(s, d);
  }
}

(async () => {
  copyDir(path.join(KIT, 'skill'), path.join(target, 'skill'));
  copyDir(path.join(KIT, 'maintainer'), path.join(target, 'maintainer'), (s, e) => e.isDirectory() && e.name === 'private');
  // Only the documents: never a folder, and never a Word lock file (~$...), which holds the name of whoever opened it.
  copyDir(SAMPLES, path.join(target, 'style-sample'), (s, e) => e.isDirectory() || e.name.startsWith('~$') || !/\.(docx|pdf)$/i.test(e.name));
  fs.copyFileSync(path.join(KIT, 'maintainer', 'public', 'company-defaults.md'),
    path.join(target, 'skill', 'deployment-guide', 'reference', 'company-defaults.md'));
  const readme = fs.readFileSync(path.join(KIT, 'HOW-TO-USE.md'), 'utf8').split('`HOW-TO-USE.md`').join('`README.md`');
  fs.writeFileSync(path.join(target, 'README.md'), readme);
  fs.writeFileSync(path.join(target, '.gitattributes'), ['* text=auto', '*.docx binary', '*.pdf binary', ''].join('\r\n'));

  // Word writes the name of whoever saved a document into its metadata: replace it with the document's creator.
  const samples = path.join(target, 'style-sample');
  for (const name of fs.readdirSync(samples).filter((n) => /\.docx$/i.test(n))) {
    const file = path.join(samples, name);
    const zip = await JSZip.loadAsync(fs.readFileSync(file));
    let core = await zip.file('docProps/core.xml').async('string');
    const creator = (/<dc:creator>([^<]*)<\/dc:creator>/.exec(core) || [null, ''])[1];
    core = core.replace(/<cp:lastModifiedBy>[^<]*<\/cp:lastModifiedBy>/, `<cp:lastModifiedBy>${creator}</cp:lastModifiedBy>`);
    zip.file('docProps/core.xml', core);
    const appFile = zip.file('docProps/app.xml');
    if (appFile) {
      const app = (await appFile.async('string'))
        .replace(/<Company>[^<]*<\/Company>/, '<Company></Company>')
        .replace(/<Manager>[^<]*<\/Manager>/, '<Manager></Manager>');
      zip.file('docProps/app.xml', app);
    }
    fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } }));
  }

  fs.writeFileSync(promptPath(target), buildPrompt(target).split('\n').join('\r\n'));

  try {
    process.stdout.write(execFileSync(process.execPath, [path.join(__dirname, 'check-kit.js'), target, '--public'], { encoding: 'utf8' }));
  } catch (e) {
    process.stdout.write(e.stdout || '');
    console.error('The public copy failed its check. Fix the kit, delete the copy and export again.');
    process.exit(1);
  }
  console.log(`Public copy written to ${target}`);
})().catch((e) => { console.error(e); process.exit(1); });
