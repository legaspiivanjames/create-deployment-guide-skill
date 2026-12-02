'use strict';
// build-prep.example.js - EXAMPLE package-preparation document for the fictional "Example System" (see
// build-guide.example.js), built with the kit. It is the developer's checklist for building the package that the
// production deployment guide installs: every step ends with a "Check:" line, and every code box sets $repo and/or
// $pkg so it can run on its own.
//
// Copy it to <docs folder>\build\build-prep.js and replace the content. Keep the code boxes tied to tested files: the
// publish block is read from its own .ps1 file, so the document always shows exactly what was tested.
//
// Windows paths: write them in normal '...' strings with doubled backslashes when they sit inside `code` markup.
// String.raw`...` is fine for code-box lines, but never with a backtick inside or a backslash at the very end.
//
// Usage: node build-prep.example.js --release new|update --guide-steps <guide.steps.json> --publish-block <file.ps1> <out.docx>
const fs = require('fs');
const path = require('path');
const kit = require(fs.existsSync(path.join(__dirname, 'doc-kit.js')) ? path.join(__dirname, 'doc-kit.js') : path.join(__dirname, '..', 'kit', 'doc-kit.js'));
const {
  para, bullet, h1, h2, table, note, codeBlock, spacer, stepList, checkLine,
  coverPage, contentsPage, readSteps, headerText, createDocument, save,
} = kit;

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const release = arg('--release');
const guideStepsPath = arg('--guide-steps');
const publishBlockPath = arg('--publish-block');
const OUT = args[args.length - 1];
if (!['new', 'update'].includes(release) || !guideStepsPath || !publishBlockPath || !/\.docx$/i.test(OUT || '')) {
  console.error('Usage: node build-prep.example.js --release new|update --guide-steps <guide.steps.json> --publish-block <file.ps1> <out.docx>');
  process.exit(1);
}
const NEW = release === 'new';

// The guide's step numbers, as its build wrote them: a renumbered guide can't leave this document behind.
const guide = readSteps(guideStepsPath);
// The publish block, line for line as tested. It must start with the $repo and $pkg lines.
const readLines = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
const publishBlock = readLines(publishBlockPath);

const VERSION = '1.0';
const DATE = '1 December 2026';
const GUIDE_VERSION = '1.0';
const PROJECT = 'Example System';
const GUIDE_FILE = '2026-12-01-production-deployment-guide';
const RELEASE_DIR = NEW ? 'RELEASE_1' : 'RELEASE_2';
const REPO_DIR = 'C:\\Source\\EXAMPLESYSTEM';
// From reference/company-defaults.md (the example uses fictional ones): the package server and the package folders.
const PKG_SERVER = 'deploy01.example.com';
const LOCAL_PKG = 'D:\\Packages\\EXAMPLESYSTEM';
const SERVER_PKG = 'E:\\Packages\\EXAMPLESYSTEM\\' + RELEASE_DIR;
const TARGET = `\\\\${PKG_SERVER}\\E$\\Packages\\EXAMPLESYSTEM\\` + RELEASE_DIR;
const STAGING_DB = 'stagingsql.example.com';    // STAGING's database server
const STAGING_WEB = 'stagingweb.example.com';   // STAGING's application server
const REPO = `$repo = '${REPO_DIR}'`;
const PKG = `$pkg = '${LOCAL_PKG}'`;
if (publishBlock[0] !== REPO || publishBlock[1] !== PKG) throw new Error('The publish block must start with the $repo and $pkg lines');

// The steps of section 3, in order. Text anywhere in the document refers to them by key (STEP.check), never by a
// typed number; stepHeading() refuses a step out of this order.
const ORDER = NEW
  ? ['commit', 'backup', 'publish', 'uploads', 'addresses', 'info', 'check', 'copyOut']
  : ['commit', 'publish', 'addresses', 'info', 'check', 'copyOut'];
const STEP = Object.fromEntries(ORDER.map((key, i) => [key, i + 1]));
let headed = 0;
const stepHeading = (key, title) => {
  if (ORDER[headed] !== key) throw new Error(`Step ${headed + 1} should be "${ORDER[headed]}", not "${key}"`);
  headed += 1;
  return h2(`Step ${STEP[key]} \u2013 ${title}`);
};

const children = [];
const add = (...items) => children.push(...items.flat());

// ---------- cover and contents ----------
add(coverPage({
  kicker: 'PREPARATION GUIDE',
  title: PROJECT,
  subtitle: 'Production deployment package',
  tagline: 'How to prepare the files that the Production Deployment Guide installs',
  info: [
    ['Version', VERSION],
    ['Date', DATE],
    ['For', 'The developer who prepares the package'],
    ['Goes with', `Production Deployment Guide, version ${GUIDE_VERSION} (\`${GUIDE_FILE}.docx\`)`],
    ['Result', `\`${LOCAL_PKG}\` on your PC, copied to \`${SERVER_PKG}\` on ${PKG_SERVER}`],
  ],
  noteText: NEW
    ? 'The package holds a full copy of the STAGING database. Keep it on company machines, don\u2019t send it by e-mail or chat, and delete your local copy after the deployment. It holds no passwords: publishing leaves them out, and the deployer enters them on the production server.'
    : 'The package holds no passwords: publishing leaves them out, and production keeps the ones already set.',
}));
add(contentsPage());

// ---------- 1. About ----------
add(
  h1('1. About this document', { pageBreak: true }),
  para(`This document tells you how to build the package that the Production Deployment Guide, version ${GUIDE_VERSION}, installs. You build it on your PC, check it with the check script in the working copy, and copy it to the package server, where the deployers take it from. Do the steps in order; each one ends with a check.`),
  note(`On ${PKG_SERVER}, use only \`${SERVER_PKG}\`. Other folders there can belong to live environments: copy nothing into them and take nothing from them.`, 'warn'),
  spacer(120),
  h2('1.1 The finished package'),
  table([2900, 5440, 1500], ['In the package', 'Contents', 'Made in'], NEW ? [
    ['(package root)', 'The guide (`.docx` and `.pdf`) and `PACKAGE-INFO.txt`', `Step ${STEP.info}`],
    ['`DATABASE`', '`EXAMPLEDB.bak`, a COPY_ONLY backup of the STAGING database', `Step ${STEP.backup}`],
    ['`SCRIPTS`', 'The post-restore scripts `01` and `02`', `Step ${STEP.publish}`],
    ['`PORTAL`, `ADMIN`, `NIGHTLYSYNC`', 'The three builds, with the production addresses and blank passwords; `ADMIN` with its `Uploads` folder from STAGING', `Steps ${STEP.publish} to ${STEP.addresses}`],
  ] : [
    ['(package root)', 'The guide (`.docx` and `.pdf`) and `PACKAGE-INFO.txt`', `Step ${STEP.info}`],
    ['`SCRIPTS`', 'The release script `01_EXAMPLEDB_release_2.sql`', `Step ${STEP.publish}`],
    ['`PORTAL`, `ADMIN`, `NIGHTLYSYNC`', 'The three builds, with the production addresses and blank passwords', `Steps ${STEP.publish} and ${STEP.addresses}`],
  ]),
  spacer(120),
  h2('1.2 Copying from this document'),
  bullet('Copy commands from the **.docx** file. The PDF breaks long lines in two, which breaks the commands.'),
  bullet('The commands are for Windows PowerShell. Each block sets `$repo` or `$pkg` first, so you can run any block on its own.'),
);

// ---------- 2. Before you start ----------
add(
  h1('2. Before you start'),
  table([6340, 3500], ['You need', 'For'], [
    ['TortoiseSVN, with `SubWCRev.exe` (it comes with TortoiseSVN)', `Step ${STEP.commit}`],
    ['The .NET 8 SDK, or Visual Studio 2022', `Step ${STEP.publish}`],
    ...(NEW ? [
      [`SQL Server Management Studio, with a login to STAGING (\`${STAGING_DB}\`) that can run BACKUP DATABASE`, `Step ${STEP.backup}`],
      [`Read access to \`\\\\${STAGING_DB}\\D$\``, `Step ${STEP.backup}`],
      [`Read access to \`\\\\${STAGING_WEB}\\D$\``, `Step ${STEP.uploads}`],
    ] : []),
    [`Access to \`\\\\${PKG_SERVER}\\E$\``, `Step ${STEP.copyOut}`],
    ['The production address of the Partner API, from the Partner team', `Step ${STEP.addresses}`],
  ]),
  spacer(120),
  bullet(`Start with an empty \`${LOCAL_PKG}\`. If an earlier try left files there, delete them first, so nothing old ends up in the package.`),
);

// ---------- 3. Steps ----------
add(h1('3. Prepare the package'));

add(
  stepHeading('commit', 'Commit and update the working copy'),
  stepList([
    `In File Explorer, right-click \`${REPO_DIR}\` > **TortoiseSVN** > **Check for modifications**, and tick **Show unversioned files**.`,
    'Add the new files that belong to the release (right-click > **Add**). Leave out `bin`, `obj` and other build output.',
    'Commit. Then right-click the folder > **SVN Update**.',
    'Check the working copy:',
  ]),
  codeBlock([`SubWCRev.exe '${REPO_DIR}'`]),
  spacer(120),
  checkLine('\u201CLast committed at revision\u201D and \u201CUpdated to revision\u201D show the same number, and there is no \u201CLocal modifications found\u201D line. Write the revision down for `PACKAGE-INFO.txt`.'),
);

if (NEW) {
  const bakName = 'EXAMPLEDB_for_PRODUCTION_yyyymmdd.bak';
  add(
    stepHeading('backup', 'Back up the STAGING database'),
    stepList([`In SSMS, connect to **${STAGING_DB}** and run this. Replace \`yyyymmdd\` with today\u2019s date in both places.`]),
    codeBlock([
      'BACKUP DATABASE [EXAMPLEDB]',
      `TO DISK = N'D:\\Backup\\${bakName}'`,
      'WITH COPY_ONLY, INIT, CHECKSUM, COMPRESSION, STATS = 10;',
      'GO',
      'RESTORE VERIFYONLY',
      `FROM DISK = N'D:\\Backup\\${bakName}'`,
      'WITH CHECKSUM;',
      'GO',
    ]),
    spacer(120),
    stepList(['Copy the file into the package as `EXAMPLEDB.bak`. Use the same date as in the SQL:'], { continueList: true }),
    codeBlock([
      PKG,
      `$bak = '\\\\${STAGING_DB}\\D$\\Backup\\${bakName}'`,
      'New-Item -ItemType Directory -Force -Path "$pkg\\DATABASE" | Out-Null',
      'Copy-Item $bak "$pkg\\DATABASE\\EXAMPLEDB.bak"',
      '(Get-Item $bak).Length; (Get-Item "$pkg\\DATABASE\\EXAMPLEDB.bak").Length',
    ]),
    spacer(120),
    checkLine('the SSMS messages end with \u201CBACKUP DATABASE successfully processed\u201D and \u201CThe backup set on file 1 is valid\u201D, and the two sizes printed by the last line are equal.'),
  );
}

add(
  stepHeading('publish', 'Publish the applications'),
  codeBlock(publishBlock),
  spacer(120),
  checkLine('each publish ends without errors and prints a line `Published appsettings.json from \u2026` with the number of `secret value(s) left out`.'),
);

if (NEW) {
  add(
    stepHeading('uploads', 'Copy the Example Admin uploads from STAGING'),
    stepList([`Copy the files uploaded in STAGING\u2019s Example Admin, on **${STAGING_WEB}**. This only reads that folder:`]),
    codeBlock([
      PKG,
      `$stagingAdmin = '\\\\${STAGING_WEB}\\D$\\Apps\\EXAMPLESYSTEM\\ADMIN\\1.0'`,
      'robocopy "$stagingAdmin\\Uploads" "$pkg\\ADMIN\\Uploads" /E /R:1 /W:1 /NP',
      '"robocopy exit code: $LASTEXITCODE"',
    ]),
    spacer(120),
    checkLine('robocopy\u2019s exit code is between 0 and 7 (8 or higher means some files failed), and `ADMIN\\Uploads` has the images.'),
  );
}

add(
  stepHeading('addresses', 'Set the production addresses'),
  stepList(['Open the settings files:']),
  codeBlock([
    PKG,
    'notepad "$pkg\\PORTAL\\appsettings.json"',
    'notepad "$pkg\\NIGHTLYSYNC\\appsettings.json"',
  ]),
  spacer(120),
  stepList(['In each file, change only these values, then save:'], { continueList: true }),
  table([3400, 3400, 3040], ['File', 'Setting', 'Value'], [
    ['`PORTAL\\appsettings.json`', '`PartnerApi:BaseUrl`', 'The production Partner API (Partner team)'],
    ['`NIGHTLYSYNC\\appsettings.json`', '`PartnerApi:BaseUrl`', 'As in the portal'],
  ]),
  spacer(120),
  bullet('Leave the blank values blank, and every other value as published.'),
  bullet('Keep each value in "double quotes", and leave nothing after the last `}`.'),
  checkLine(`step ${STEP.check}\u2019s check script lists these addresses for you to compare, and refuses DEV and STAGING ones.`),
);

add(
  stepHeading('info', 'Add the guide and PACKAGE-INFO.txt'),
  codeBlock([
    REPO, PKG,
    `Copy-Item "$repo\\docs\\deployment\\${GUIDE_FILE}.docx", "$repo\\docs\\deployment\\${GUIDE_FILE}.pdf" "$pkg\\"`,
    'notepad "$pkg\\PACKAGE-INFO.txt"',
  ]),
  spacer(120),
  stepList(['Notepad asks to create `PACKAGE-INFO.txt`: click **Yes**, paste this, replace every value in angle brackets, and save.']),
  codeBlock([
    `${PROJECT} - production deployment package`,
    'Prepared by:     <your name>',
    'Prepared on:     <date and time>',
    `SVN revision:    <revision from step ${STEP.commit}>`,
    ...(NEW ? [`Database backup: EXAMPLEDB_for_PRODUCTION_<yyyymmdd>.bak from STAGING (${STAGING_DB}), finished <date and time>`] : ['Release:         2']),
    `Guide:           Production Deployment Guide, version ${GUIDE_VERSION}`,
    NEW
      ? `Settings files:  production addresses; passwords blank (set on the server, guide steps ${guide.S.poolSecrets} to ${guide.S.jobSecretsLock})`
      : 'Settings files:  production addresses; passwords blank (production keeps its own)',
  ]),
  spacer(120),
  checkLine(`the guide\u2019s cover says Version ${GUIDE_VERSION}, and \`PACKAGE-INFO.txt\` has no angle brackets left.`),
);

add(
  stepHeading('check', 'Check the package'),
  codeBlock([
    REPO,
    'powershell -NoProfile -ExecutionPolicy Bypass -File "$repo\\Scripts\\Check-ExampleSystemPackage.ps1"',
  ]),
  spacer(120),
  checkLine('every line says `OK`, the addresses listed are production\u2019s, and the last line is `Package check: all OK`. Correct each `FIX` line, then run the check again.'),
);

add(
  stepHeading('copyOut', `Copy the package to ${PKG_SERVER}`),
  stepList([
    `If \`${TARGET}\` already holds an older package, delete that \`${RELEASE_DIR}\` folder first. Only that folder.`,
    'Copy:',
  ]),
  codeBlock([
    PKG,
    `$target = '${TARGET}'`,
    'robocopy $pkg $target /E /R:1 /W:1 /NP',
    '"robocopy exit code: $LASTEXITCODE"',
    '(Get-ChildItem $pkg -Recurse -File).Count',
    '(Get-ChildItem $target -Recurse -File).Count',
  ]),
  spacer(120),
  checkLine('robocopy\u2019s exit code is between 0 and 7, and the two file counts are equal.'),
);

// ---------- 4. After the copy ----------
add(
  h1('4. After the copy'),
  bullet(`Tell the deployers the package is ready, and send them the guide, version ${GUIDE_VERSION}.`),
  bullet(NEW
    ? `Keep \`${LOCAL_PKG}\` until the deployment is confirmed, then delete it: it holds a copy of the STAGING database.`
    : `Keep \`${LOCAL_PKG}\` until the deployment is confirmed, then delete it.`),
);

// ---------- Appendix A. Troubleshooting ----------
add(
  h1('Appendix A. Troubleshooting', { pageBreak: true }),
  table([3900, 5940], ['Problem', 'What to do'], [
    ['SubWCRev shows \u201CLocal modifications found\u201D', `Commit or revert those changes (TortoiseSVN > Check for modifications), then do step ${STEP.commit} again.`],
    ...(NEW ? [['BACKUP fails: \u201COperating system error 5 (Access is denied)\u201D', 'SQL Server can\u2019t write to that folder. Use the instance\u2019s backup folder.']] : []),
    ['robocopy exit code 8 or higher', 'Some files failed. Read robocopy\u2019s error lines, fix the cause (usually access), and run it again.'],
    ['Check: a folder or a file is missing', 'Do again the step that makes it: section 1.1 says which step makes what.'],
    ['Check: \u201CPACKAGE-INFO.txt is filled in\u201D fails', `Replace every value in angle brackets in \`PACKAGE-INFO.txt\` (step ${STEP.info}).`],
    ['Check: a `SCRIPTS` file doesn\u2019t match', `Publish again (step ${STEP.publish}) after the SVN Update of step ${STEP.commit}.`],
    ['Check: \u201CSCRIPTS has no files that aren\u2019t in \u2026\u201D fails', `Delete the files it names from the package\u2019s \`SCRIPTS\` folder, or publish again into an empty folder (step ${STEP.publish}).`],
    ['Check: \u201C\u2026 targets .NETCoreApp,Version=v8.0\u201D fails', 'A build targets another .NET version. Tell the development team: the guide\u2019s requirements must match the builds.'],
    ['Check: \u201Cno appsettings.Development.json\u201D or \u201Cno appsettings.Staging.json\u201D fails', 'Delete the file: production never reads it.'],
    ['Check: \u201C\u2026 is valid JSON\u201D fails', 'A quote or a comma is missing, or something is after the last `}`. Fix it in Notepad.'],
    ['Check: \u201C\u2026 has its secrets blank\u201D fails', 'A value was typed into a setting it names. Clear it: the deployer enters it on the server.'],
    ['Check: \u201C\u2026 has no placeholders left\u201D fails', `Replace the \`<\u2026>\` value of the setting it names with the production value (step ${STEP.addresses}).`],
    ['Check: \u201C\u2026 names no DEV or STAGING server\u201D fails', `Set the setting it names to production\u2019s value (step ${STEP.addresses}).`],
    ['Check: \u201C\u2026 holds a user name and password\u201D fails', `Remove the user name and password from that address (step ${STEP.addresses}): they belong on the server.`],
    ...(NEW ? [['Check: \u201CADMIN\\Uploads has files\u201D fails', `Copy the uploads again (step ${STEP.uploads}).`]] : []),
  ]),
);

if (headed !== ORDER.length) throw new Error(`Only ${headed} of the ${ORDER.length} steps were written`);

const doc = createDocument({
  creator: 'Example System development team',
  title: `${PROJECT} - Preparing the Production Deployment Package`,
  description: `How to prepare the files that the Production Deployment Guide installs, version ${VERSION}`,
  headerText: headerText(PROJECT, 'Production Package Preparation', VERSION),
  stepNumbering: true,
  children,
});
save(doc, OUT).then((bytes) => console.log(`Wrote ${OUT} (${bytes} bytes); ${ORDER.length} steps.`))
  .catch((err) => { console.error(err); process.exit(1); });
