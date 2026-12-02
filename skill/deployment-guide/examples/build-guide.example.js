'use strict';
// build-guide.example.js - EXAMPLE production deployment guide for a fictional "Example System", built with the kit.
// Example System = Example Portal (customer website) + Example Admin (staff site, Microsoft Entra ID sign-in) on IIS,
// a nightly scheduled task, and the SQL Server database EXAMPLEDB.
//
// Copy it to <docs folder>\build\build-guide.js, keep the structure (the template's sections I-VIII, steps by key, notes in
// Attachment E) and replace the content with the project's own, verified in its repository.
//
// Usage: node build-guide.example.js --release new|update <out.docx>      (NODE_PATH must reach the docx package)
// Also writes <out>.steps.json: the package-preparation document and Verify-Docs.ps1 read the step numbers from it.
const fs = require('fs');
const path = require('path');
const kit = require(fs.existsSync(path.join(__dirname, 'doc-kit.js')) ? path.join(__dirname, 'doc-kit.js') : path.join(__dirname, '..', 'kit', 'doc-kit.js'));
const {
  TEMPLATE: T, iiiLabels, para, bullet, h1, h2, h3, label, spacer, checklist, table, note, codeBlock, cellCode, cellLine,
  coverPage, contentsPage, outcomeSection, approvalSection, StepBook, headerText, createDocument, save,
} = kit;

const args = process.argv.slice(2);
const release = args[args.indexOf('--release') + 1];
const OUT = args[args.length - 1];
if (!['new', 'update'].includes(release) || !/\.docx$/i.test(OUT || '')) {
  console.error('Usage: node build-guide.example.js --release new|update <out.docx>');
  process.exit(1);
}
const NEW = release === 'new';

// ---------- facts (in a real guide, each one is checked in the repository or confirmed by the user) ----------
const VERSION = '1.0';
const DATE = '1 December 2026';
const PROJECT = 'Example System';
// From reference/company-defaults.md (the example uses fictional ones): package server and folder, install folder, teams.
const PKG_SERVER = 'deploy01.example.com';
const PKG_DIR = NEW ? 'E:\\Packages\\EXAMPLESYSTEM\\RELEASE_1' : 'E:\\Packages\\EXAMPLESYSTEM\\RELEASE_2';
const PKG = `(${PKG_SERVER}) (${PKG_DIR}`;          // written as **${PKG}\\FOLDER)** in the steps
const APP = 'D:\\Apps\\EXAMPLESYSTEM';
const TEAMS = { business: 'Business', application: 'Applications', infrastructure: 'Infrastructure' };
const III = iiiLabels(TEAMS);
const BIZ = TEAMS.business, INFRA = TEAMS.infrastructure;
const PORTAL = 'exampleportal.example.com';
const ADMIN = 'exampleadmin.example.com';
const TASK = 'EXAMPLE SYSTEM - NIGHTLY SYNC';
const JOBS_DIR = 'C:\\ProgramData\\ExampleSystem\\Secrets';
const JOBS_FILE = `${JOBS_DIR}\\jobs.secrets.json`;
const LOCK_COMMAND = `icacls ${JOBS_DIR} /inheritance:r /grant:r "*S-1-5-32-544:(OI)(CI)F" "*S-1-5-18:(OI)(CI)F"`;
const UPLOADS_COMMAND = `icacls ${APP}\\ADMIN\\1.0\\Uploads /grant "IIS AppPool\\${ADMIN}:(OI)(CI)M"`;
// Attachment letters: the update has no task or test-item attachment.
const ATT = NEW ? { pkg: 'A', values: 'B', task: 'C', test: 'D', notes: 'E' } : { pkg: 'A', values: 'B', notes: 'C' };

// ---------- IV. steps (first, so every other section can refer to them by key) ----------
const book = new StepBook();
const S = book.S;
let RB;   // roll-back rows, set below; the notes use them

if (NEW) {
  book.group('Preparation (Deployer)');
  book.step('prereq', `Check that everything in **II. System Requirements** is in place, and that the values in **Attachment ${ATT.values}** are ready.`);

  book.group('Database \u2014 production database server (DBA)');
  book.step('copyBak', `Copy \`EXAMPLEDB.bak\` from **${PKG}\\DATABASE)** to this server\u2019s backup folder.`);
  book.step('restore', 'Restore `EXAMPLEDB.bak` from that folder as a new database named **EXAMPLEDB**, with its files in this server\u2019s data and log folders.');
  book.step('dbUser', 'In **EXAMPLEDB**, map the database user `example_app` to the application login (II): `ALTER USER [example_app] WITH LOGIN = [<application login>];`');
  book.step('copyScripts', `Copy the **SCRIPTS** folder from **${PKG}\\SCRIPTS)** to this server.`);
  book.step('script01', 'In SSMS, run `01_EXAMPLEDB_check_and_clear_test_data.sql` in **EXAMPLEDB** twice: first with `@DryRun` set to `1` (it ends with `Dry run succeeded. Nothing was changed.`), then with `@DryRun` set back to `0` (it ends with `Test data removed.`).');
  book.step('script02', `Fill in section 1 of \`02_EXAMPLEDB_production_settings.sql\` from **Attachment ${ATT.values}.2**, then run it in **EXAMPLEDB**. It ends with \`Production values set.\``);
  book.step('backup', 'Take a full backup of **EXAMPLEDB**.');

  book.group(`Application server \u2014 files and IIS (${INFRA}, Deployer)`);
  book.step('dns', `Create the DNS records **${PORTAL}** and **${ADMIN}**, pointing to the production application server.`);
  book.step('copy', [
    `Copy these from **${PKG})** to the production application server:`,
    cellLine(`\`PORTAL\` \u2192 \`${APP}\\PORTAL\\1.0\``),
    cellLine(`\`ADMIN\` \u2192 \`${APP}\\ADMIN\\1.0\`, with its \`Uploads\` folder`),
    cellLine(`\`NIGHTLYSYNC\` \u2192 \`${APP}\\NIGHTLYSYNC\``),
  ]);
  book.step('adminSite', `In IIS Manager, add the website **${ADMIN}**: physical path \`${APP}\\ADMIN\\1.0\`; binding **https**, port **443**, host name \`${ADMIN}\`, **Require Server Name Indication** ticked, and the SSL certificate.`);
  book.step('portalSite', `Add the website **${PORTAL}** the same way, with physical path \`${APP}\\PORTAL\\1.0\` and host name \`${PORTAL}\`.`);
  book.step('pools', [
    `In **Application Pools**, set both new pools, **${ADMIN}** and **${PORTAL}**, to:`,
    cellLine('.NET CLR Version: **No Managed Code**'),
    cellLine('Managed Pipeline Mode: **Integrated**'),
    cellLine('Enable 32-Bit Applications: **False**'),
  ]);
  book.step('uploads', [
    'In a Command Prompt opened as administrator, give the Example Admin pool its uploads folder. The line ends with `Successfully processed 1 files; Failed processing 0 files`.',
    ...cellCode([UPLOADS_COMMAND]),
  ]);

  book.group('Passwords \u2014 production application server (Deployer)');
  book.step('poolSecrets', `In IIS Manager, select the server, open **Configuration Editor** and add the environment variables in **Attachment ${ATT.values}.1** to the two pools.`);
  book.step('jobSecrets', `Open Notepad as administrator, paste the jobs file of **Attachment ${ATT.values}.1**, fill in its values and save it as \`${JOBS_FILE}\`.`);
  book.step('jobSecretsLock', [
    'In the Command Prompt, lock that folder to Administrators and SYSTEM. The line ends with `Successfully processed 1 files; Failed processing 0 files`.',
    ...cellCode([LOCK_COMMAND]),
  ]);

  book.group(`Check the sites (Deployer, ${BIZ})`);
  book.step('adminBrowse', `Browse \`https://${ADMIN}\` and sign in with a Microsoft account that has an Example Admin role: the dashboard appears.`);
  book.step('testItems', `Switch off the STAGING test items in Example Admin (**Attachment ${ATT.test}**).`);
  book.step('portalBrowse', `Browse \`https://${PORTAL}\`: the Example Portal home page appears.`);

  book.group('Scheduled task \u2014 production application server (Deployer)');
  book.step('task', `In Task Scheduler, create the task **${TASK}** with the settings in **Attachment ${ATT.task}**.`);
  book.step('taskRun', `Right-click **${TASK}** > **Run**. After a minute, press **F5**: **Last Run Result** shows \`The operation completed successfully. (0x0)\`.`);

  book.group(`Verification (QA with ${BIZ})`);
  book.step('verifyRequest', `On the portal, submit one test request agreed with ${BIZ}: a reference number appears, and the request shows in Example Admin > **Requests**.`);
  book.step('verifyCancel', `In Example Admin, cancel the test request: it shows as **Cancelled**, and the test mailbox (Attachment ${ATT.values}.2) gets the cancellation e-mail.`);

  book.group('Go-live (Deployer)');
  book.step('goLive', 'In Example Admin > **Settings**, set **EmailTestMode** to `0`.');

  book.notes({
    restore: () => `The backup is a COPY_ONLY copy of STAGING. It carries STAGING\u2019s requests, which script 01 removes, and a few test items, which step ${S.testItems} switches off.`,
    dbUser: () => "A restored database keeps STAGING\u2019s database users, but their logins don\u2019t exist on this server, so the applications couldn\u2019t sign in. Mapping the user to the production login keeps the rights it had on STAGING. This read-only query lists the users left without a login, for the DBA to remove the ones only STAGING needs: `SELECT name FROM sys.database_principals WHERE type = 'S' AND principal_id > 4 AND sid NOT IN (SELECT sid FROM sys.server_principals);`",
    script01: () => 'Script 01 first checks the copy: it runs in EXAMPLEDB, it was restored on this server, and no request was made since the restore. If a check fails, it stops and changes nothing. Then it removes STAGING\u2019s requests and their history, and keeps all configuration. With `@DryRun` set to `1` it does the same work, lists what it would remove and rolls it all back.',
    script02: () => `Script 02 leaves e-mail in test mode until go-live (step ${S.goLive}). It stops, and changes nothing, while a value still has its \`<placeholder>\`. Its values can be changed later in Example Admin > Settings.`,
    copy: () => 'The scheduled task runs as SYSTEM, which can\u2019t see mapped drives or network shares, so every folder must be on the server\u2019s own disks. The settings files in the package already hold the production addresses and no passwords: nobody edits them.',
    pools: () => `IIS Manager creates one pool per site, named after the site. Keep it that way: the passwords of step ${S.poolSecrets} belong to the pool. With **Enable 32-Bit Applications** set to True, the sites fail with HTTP Error 500.30. Until step ${S.poolSecrets} both sites show HTTP Error 500.30 anyway: they have no passwords yet.`,
    poolSecrets: () => 'In Configuration Editor: **Section** `system.applicationHost/applicationPools` > **(Collection)** > **...** > select the pool > **environmentVariables** > **...** > **Add** one row per variable (name and value) > close both windows > **Apply**. The pool restarts with the new values. ASP.NET Core reads a variable named `Section__Key` as the setting `Section:Key`, so the published `appsettings.json` keeps its passwords blank.',
    jobSecretsLock: () => `Only Administrators and SYSTEM can open the folder; the task runs as SYSTEM and reads the file through \`--config\` (Attachment ${ATT.task}). To change a password later, edit the file in Notepad opened as administrator.`,
    taskRun: () => 'This first run is a real run: it sends the requests made so far, which is none before go-live. From then on the task runs every night at 1:00 AM.',
    verifyRequest: () => `The test request is a real production request, so agree it with ${BIZ}. Cancelling it (step ${S.verifyCancel}) is part of the test.`,
    goLive: () => `Until this step every e-mail goes to **EmailTestAddress** (Attachment ${ATT.values}.2). From now on each e-mail goes to the customer\u2019s own address.`,
  });

  RB = book.rollback([
    ['task', `In Task Scheduler on the production application server, disable **${TASK}**.`],
    ['sites', `In IIS, stop the sites **${PORTAL}** and **${ADMIN}** and their application pools.`],
    ['database', `Take the **EXAMPLEDB** database offline. Keep it, and the backup from IV step ${S.backup}, for investigation.`],
    ['dns', `Ask ${INFRA} to remove or redirect the two DNS records, if required.`],
    ['browse', `Browse \`https://${PORTAL}\` and \`https://${ADMIN}\`: Example System no longer appears.`],
  ]);
} else {
  book.group('Preparation (Deployer)');
  book.step('prereq', `Check that everything in **II. System Requirements** is in place, and that the values in **Attachment ${ATT.values}** are ready.`);

  book.group('Database \u2014 production database server (DBA)');
  book.step('backup', 'Take a full backup of **EXAMPLEDB** named `EXAMPLEDB_before_release_2.bak`, and note where it is.');
  book.step('copyScripts', `Copy the **SCRIPTS** folder from **${PKG}\\SCRIPTS)** to this server.`);
  book.step('script01', 'In SSMS, run `01_EXAMPLEDB_release_2.sql` in **EXAMPLEDB** twice: first with `@DryRun` set to `1` (it ends with `Dry run succeeded. Nothing was changed.`), then with `@DryRun` set back to `0` (it ends with `Release 2 changes applied.`).');

  book.group('Application server \u2014 new version folders (Deployer)');
  book.step('taskOff', `In Task Scheduler, disable **${TASK}**.`);
  book.step('folders', [
    'In a Command Prompt opened as administrator, copy the current versions to new folders, and keep a copy of the task\u2019s folder. In each `robocopy` summary, the **FAILED** column shows `0`.',
    ...cellCode([`cd /d ${APP}`, 'robocopy ADMIN\\1.0 ADMIN\\1.1 /E /SEC', 'robocopy PORTAL\\1.0 PORTAL\\1.1 /E /SEC', 'robocopy NIGHTLYSYNC NIGHTLYSYNC_before_release_2 /E /SEC']),
  ]);
  book.step('copyNew', [
    `Copy the files from **${PKG})** into these folders, replacing the files with the same name:`,
    cellLine(`\`ADMIN\` \u2192 \`${APP}\\ADMIN\\1.1\``),
    cellLine(`\`PORTAL\` \u2192 \`${APP}\\PORTAL\\1.1\``),
    cellLine(`\`NIGHTLYSYNC\` \u2192 \`${APP}\\NIGHTLYSYNC\``),
  ]);

  book.group('IIS \u2014 switch to the new version (Deployer)');
  book.step('adminSwitch', `In IIS Manager, open **${ADMIN}** > **Basic Settings** and set the **Physical path** to \`${APP}\\ADMIN\\1.1\`. Then recycle its application pool.`);
  book.step('portalSwitch', `Do the same for **${PORTAL}**, with \`${APP}\\PORTAL\\1.1\`.`);
  book.step('taskOn', `In Task Scheduler, enable **${TASK}**.`);

  book.group(`Verification (QA with ${BIZ})`);
  book.step('adminBrowse', `Browse \`https://${ADMIN}\` and sign in: the dashboard footer shows **Version 1.1**.`);
  book.step('portalBrowse', `Browse \`https://${PORTAL}\`, sign in with a test account agreed with ${BIZ} and open **My Requests**: each request has a **Download as PDF** button.`);
  book.step('verifyPdf', 'Download one request as PDF: the file opens and shows that request.');

  book.notes({
    backup: () => `The roll-back restores this backup (V, step ${RB.database}). Requests made after this step would be lost by that restore, so decide on a roll-back before the sites are back in use.`,
    script01: () => 'Script 01 checks that it runs in EXAMPLEDB, that release 1 is in place and that release 2 isn\u2019t applied yet; if a check fails, it stops and changes nothing. It adds the column `dbo.Request.PdfDownloadedAt` and the setting `PdfDownloadEnabled`. With `@DryRun` set to `1` it does the same work and rolls it all back. Version 1.0 keeps working with the new column, so the sites stay online until the switch.',
    folders: () => `The old folders stay as they are: pointing the sites back to them undoes the update (V, step ${RB.paths}). The new folders start as full copies, so they keep the server\u2019s own files that the package doesn\u2019t have; \`/SEC\` also copies the folder rights, such as the Example Admin pool\u2019s right to write to \`Uploads\`.`,
    copyNew: () => 'The settings files in the package already hold the production addresses and no passwords. The passwords stay in the pools\u2019 environment variables and in the jobs file, which the update doesn\u2019t touch.',
    adminSwitch: () => 'Recycling restarts the site: anyone signed in to Example Admin has to sign in again.',
  });

  RB = book.rollback([
    ['task', `In Task Scheduler, disable **${TASK}**.`],
    ['paths', `In IIS Manager, set the **Physical path** of **${ADMIN}** and **${PORTAL}** back to their \`1.0\` folders, and recycle both application pools.`],
    ['uploads', `In a Command Prompt opened as administrator, copy the files uploaded since the switch back to version 1.0: \`robocopy ${APP}\\ADMIN\\1.1\\Uploads ${APP}\\ADMIN\\1.0\\Uploads /E /XO\`.`],
    ['database', `Restore the backup from IV step ${S.backup} over **EXAMPLEDB** (WITH REPLACE).`],
    ['job', `Copy \`${APP}\\NIGHTLYSYNC_before_release_2\` back over \`${APP}\\NIGHTLYSYNC\`, then enable **${TASK}**.`],
    ['browse', `Browse \`https://${ADMIN}\`: the dashboard footer shows **Version 1.0** again.`],
  ]);
}

// ---------- cover and contents ----------
const cover = coverPage({
  title: PROJECT,
  subtitle: NEW ? 'Initial production deployment' : 'Release 2 \u2014 production update',
  tagline: NEW ? 'New system: Example Portal, Example Admin, database and nightly task' : 'Download of requests as PDF',
  info: [
    ['Version', VERSION],
    ['Date', DATE],
    ['Environment', 'Production'],
    ['Change type', NEW ? 'New system \u2014 first deployment' : 'Update of a system in production'],
    ['Prepared by', 'Example System development team'],
  ],
  noteText: NEW
    ? `No passwords or keys appear in this guide. The deployer enters them on the production application server (IV steps ${book.range('poolSecrets', 'jobSecretsLock')}).`
    : 'No passwords or keys appear in this guide. Release 2 uses the passwords already set on the production servers.',
});

// ---------- I. Features and Changes Description ----------
const sectionI = NEW ? [
  h1(T.I, { pageBreak: true }),
  para('Example System lets customers submit service requests online and follow them. Staff handle the requests in Example Admin, and a nightly task sends them to the Partner API. **This is the first production deployment: everything below is new.**', { keepNext: true }),
  table([2700, 7140], ['Part', 'What it does'], [
    ['Example Portal', `\`https://${PORTAL}\`: customers sign in, submit service requests and follow their status`],
    ['Example Admin', `\`https://${ADMIN}\`: staff site with Microsoft Entra ID sign-in: requests, settings and reports`],
    ['Nightly Sync', `Scheduled task **${TASK}** (daily, 1:00 AM): sends the day\u2019s requests to the Partner API`],
    ['EXAMPLEDB database', 'Requests and configuration, restored from STAGING'],
  ]),
  para('Passwords are kept out of the application folders: in environment variables on the two IIS application pools, and in a locked file for the scheduled task.', { before: 140 }),
] : [
  h1(T.I, { pageBreak: true }),
  para('Release 2 lets customers download a request as a PDF. Nothing else changes: the same sites, application pools, passwords and scheduled task.', { keepNext: true }),
  table([2700, 7140], ['Part', 'What changes'], [
    ['Example Portal', '**My Requests** gets a **Download as PDF** button on each request'],
    ['Example Admin', 'A new setting, **PdfDownloadEnabled**, switches the button on and off; the dashboard footer shows the version'],
    ['Nightly Sync', 'Also sends how many PDFs were downloaded'],
    ['EXAMPLEDB database', 'One new column and one new setting (script 01)'],
  ]),
];

// ---------- II. System Requirements ----------
const sectionII = [
  h1(T.II),
  para(`All of these must be in place before IV step ${S.prereq}. The owner of each group is in brackets.`, { keepNext: true, after: 0 }),
  ...checklist(NEW ? [
    { group: `Production application server (${INFRA})` },
    ['Windows Server 2016 or later, with IIS 10 able to host HTTPS sites'],
    ['ASP.NET Core 8.0 Hosting Bundle, latest patch'],
    ['Local disk `D:` (the scheduled task runs as SYSTEM and can\u2019t use network drives), and an administrator account for the deployer'],
    { group: 'Production database server (DBA)' },
    ['SQL Server 2017 or later'],
    ['A SQL Server login for the applications (its name is needed in IV step ' + S.dbUser + ')'],
    { group: 'Partner API (Partner team)' },
    ['A Partner API user for Example System, and the production Partner API address'],
    { group: 'Microsoft Entra ID (Entra administrator)' },
    [`The Example Admin app registration accepts \`https://${ADMIN}/signin-oidc\` and \`https://${ADMIN}/signout-callback-oidc\``],
    ['A client secret for that registration, and the staff assigned to its app roles'],
    { group: `Network and certificates (${INFRA})` },
    [`An SSL certificate for \`${PORTAL}\` and \`${ADMIN}\` on the production application server`],
    ['Firewall: application server to the database server (SQL Server port), and to HTTPS (443) on the Partner API and `login.microsoftonline.com`'],
    [`\`${PORTAL}\` reachable from the internet; \`${ADMIN}\` from the office network`],
  ] : [
    { group: 'Production database server (DBA)' },
    ['Space for a full backup of EXAMPLEDB'],
    { group: 'Production application server (Deployer)' },
    ['About 300 MB free on `D:` for the new version folders'],
    { group: 'Everything else' },
    ['No new accounts, passwords, certificates or firewall rules'],
  ]),
];

// ---------- III. Impacted IT Resources / Services ----------
const sectionIII = [
  h1(T.III),
  note(`Items marked (${BIZ}) and (${INFRA}) are drafts from the development team, for the ${BIZ} and ${INFRA} teams to confirm.`),
  label(III.A), bullet(NEW ? 'New: **Example System** (Example Portal and Example Admin).' : '**Example System**: Example Portal and Example Admin restart once.'),
  label(III.B), bullet(NEW ? 'Customers can submit service requests online; the Partner API receives them every night.' : 'Customers can download their requests as PDF.'),
  label(III.C), bullet('None'),
  label(III.D),
  bullet(NEW ? 'Example Portal, Example Admin and Nightly Sync (all new): Service Impacting: No; Require Downtime: No'
    : 'Example Portal, Example Admin and Nightly Sync: Service Impacting: Yes, about one minute while each site restarts; Require Downtime: No'),
  label(III.E),
  bullet(NEW ? `Production application server: two IIS sites and application pools (with environment variables), one scheduled task, and the folders \`${APP}\` and \`${JOBS_DIR}\``
    : `Production application server: the new folders \`ADMIN\\1.1\` and \`PORTAL\\1.1\` in \`${APP}\``),
  bullet(NEW ? 'Production database server: the database EXAMPLEDB' : 'Production database server: EXAMPLEDB changes (script 01)'),
  label(III.F), bullet(NEW ? `DNS records for \`${PORTAL}\` and \`${ADMIN}\`, the SSL certificate, and the firewall rules in II` : 'None'),
  label(III.G), bullet(NEW ? 'EXAMPLEDB (new)' : 'EXAMPLEDB (script 01)'),
  label(III.H),
  bullet(NEW ? 'New IIS sites, application pools and HTTPS bindings; one scheduled task that runs as SYSTEM; in Microsoft Entra ID, the redirect URIs in II' : 'None'),
];

// ---------- IV. Steps ----------
const sectionIV = [
  h1(T.IV, { suffix: T.inSequence }),
  para(T.executionSteps, { keepNext: true }),
  para(`Run the steps in order. The package is in **${PKG})** (Attachment ${ATT.pkg}), and the values are in Attachment ${ATT.values}. A step marked ~~(see note)~~ is explained in **Attachment ${ATT.notes}**, under the same step number.`, { after: 160, keepNext: true }),
  book.stepTable(),
];

// ---------- V. Roll-back ----------
const sectionV = [
  h1(T.V, { suffix: T.inSequence }),
  para(NEW ? 'Example System is new, and changes nothing that exists, so the roll-back switches everything new off.'
    : 'The roll-back puts back version 1.0 of the sites and the task, and the database as it was before IV step ' + S.backup + '.', { after: 160, keepNext: true }),
  book.rollbackTable(),
  spacer(),
  note(NEW ? `Left in place, for a retry: the pools\u2019 environment variables and \`${JOBS_DIR}\`.` : 'Left in place, for a retry: the `1.1` folders and the backup.'),
];

// ---------- VI. Attachments ----------
const attachmentA = [
  h2(`${ATT.pkg}. Deployment package`),
  para(`On the package server **${PKG_SERVER}**, in \`${PKG_DIR}\`. The development team prepares it with **Preparing the Production Deployment Package**, version ${VERSION}.`, { keepNext: true }),
  table([2700, 5640, 1500], ['In the package', 'Contents', 'Steps'], NEW ? [
    ['`DATABASE`', '`EXAMPLEDB.bak`: a COPY_ONLY backup of the STAGING database', book.range('copyBak', 'restore')],
    ['`SCRIPTS`', 'The two post-restore scripts, `01` and `02`', book.range('copyScripts', 'script02')],
    ['`PORTAL`', 'Example Portal (.NET 8)', `${S.copy}, ${S.portalSite}`],
    ['`ADMIN`', 'Example Admin (.NET 8), with the `Uploads` folder from STAGING', `${S.copy}, ${S.adminSite}`],
    ['`NIGHTLYSYNC`', 'Nightly Sync (.NET 8)', `${S.copy}, ${S.task}`],
    ['(package root)', 'This guide (.docx and .pdf) and `PACKAGE-INFO.txt`', '\u2014'],
  ] : [
    ['`SCRIPTS`', 'The release script `01_EXAMPLEDB_release_2.sql`', book.range('copyScripts', 'script01')],
    ['`PORTAL`, `ADMIN`, `NIGHTLYSYNC`', 'The three builds of release 2 (.NET 8)', `${S.copyNew}`],
    ['(package root)', 'This guide (.docx and .pdf) and `PACKAGE-INFO.txt`', '\u2014'],
  ]),
  para('The settings files already hold the production addresses. Their passwords are blank: they are set on the server.', { before: 100 }),
];

const attachmentB = NEW ? [
  h2(`${ATT.values}. Values to have ready`),
  para('No passwords appear in this guide. The deployer and the DBA bring these values from the production credentials.', { keepNext: true }),
  h3(`${ATT.values}.1 Passwords (IV steps ${book.range('poolSecrets', 'jobSecretsLock')})`),
  table([2300, 3600, 3940], ['Where', 'Name', 'Production value'], [
    [`Pool **${PORTAL}**`, '`ConnectionStrings__ExampleDb`', 'Connection string to EXAMPLEDB with the application login (II)'],
    ['', '`PartnerApi__Password`', 'The Partner API user\u2019s password (Partner team)'],
    [`Pool **${ADMIN}**`, '`ConnectionStrings__ExampleDb`', 'As for the portal'],
    ['', '`AzureAd__ClientSecret`', 'The client secret of the Example Admin app registration (Entra administrator)'],
  ]),
  para(`The jobs file, \`${JOBS_FILE}\`; replace each value in angle brackets:`, { before: 140, keepNext: true }),
  codeBlock([
    '{',
    '  "ConnectionStrings": {',
    '    "ExampleDb": "Server=<database server>;Database=EXAMPLEDB;User ID=<login>;Password=<password>;TrustServerCertificate=True"',
    '  },',
    '  "PartnerApi": { "Password": "<Partner API password>" }',
    '}',
  ]),
  h3(`${ATT.values}.2 Application settings (script 02, IV step ${S.script02})`),
  para('Fill in section 1 of script 02; the second column names each value there.', { keepNext: true }),
  table([3150, 2150, 4540], ['Setting', 'Script 02 value', 'Production value'], [
    ['`PortalAddress`', '`@PortalAddress`', `\`https://${PORTAL}\` (already filled in)`],
    ['`EmailTestAddress`', '`@EmailTestAddress`', 'The test mailbox: it gets every e-mail until go-live'],
    ['`SupportPhone`', '`@SupportPhone`', `The support number shown on the portal (${BIZ})`],
  ]),
] : [
  h2(`${ATT.values}. Values to have ready`),
  para('Release 2 needs no new passwords or values: the setting `PdfDownloadEnabled` is set to `1` by script 01. The DBA brings the location of the backup of IV step ' + S.backup + '.'),
];

const attachmentC = NEW ? [
  h2(`${ATT.task}. Scheduled task (IV step ${S.task})`),
  table([2700, 7140], ['Setting', 'Value'], [
    ['Name', `\`${TASK}\`, directly in **Task Scheduler Library**`],
    ['Security options', '**SYSTEM**; **Run with highest privileges** ticked'],
    ['Trigger', 'Daily at **1:00 AM**'],
    ['Action: Program/script', `\`${APP}\\NIGHTLYSYNC\\NightlySync.exe\``],
    ['Action: Add arguments', `\`--config "${JOBS_FILE}"\``],
    ['Action: Start in', `\`${APP}\\NIGHTLYSYNC\``],
  ], { firstColFill: true, firstColBold: true }),
  para('The task writes its log to the `logs` folder next to `NightlySync.exe`.', { before: 100 }),
] : [];

const attachmentD = NEW ? [
  h2(`${ATT.test}. Test items from STAGING (IV step ${S.testItems})`),
  para(`The STAGING backup carries a few test items. After IV step ${S.script02}, the DBA runs this read-only query in EXAMPLEDB and sends the ${BIZ} team the result. Switch off, in Example Admin, each item they confirm.`, { keepNext: true }),
  codeBlock([
    "SELECT 'Category' AS Item, CategoryID AS ID, Name, Active",
    'FROM dbo.Category',
    "WHERE Name LIKE '%test%'",
    'ORDER BY ID;',
  ]),
] : [];

const attachmentNotes = [
  h2(`${ATT.notes}. Notes on the steps`),
  para('Why a step is done, and what to know about it. The steps in IV are complete without these notes.', { keepNext: true }),
  book.notesTable(),
  h3('If something goes wrong'),
  table([3700, 6140], ['What you see', 'What to do'], NEW ? [
    ['A site shows HTTP Error 500.30', `Check the pool settings of step ${S.pools}, then the variables of step ${S.poolSecrets}: Event Viewer > Windows Logs > Application names the missing setting.`],
    [`\`icacls\` says \`Access is denied\` (step ${S.jobSecretsLock})`, 'Open the Command Prompt as administrator, then run the line again.'],
    [`Last Run Result isn\u2019t \`0x0\` (step ${S.taskRun})`, `Open the newest file in \`${APP}\\NIGHTLYSYNC\\logs\`: its last lines say what failed.`],
  ] : [
    ['A site shows HTTP Error 500.30', `Set its physical path back to the \`1.0\` folder (V, step ${RB.paths}), then compare the \`1.1\` folder with the package.`],
    [`Script 01 ends with \`Release 2 is already applied. Nothing was changed.\``, 'Nothing to do: go on with the next step.'],
  ]),
];

const sectionVI = [h1(T.VI), ...attachmentA, ...attachmentB, ...attachmentC, ...attachmentD, ...attachmentNotes];

// ---------- document ----------
const doc = createDocument({
  creator: 'Example System development team',
  title: `Deployment Guide \u2013 ${PROJECT} (Production)`,
  description: NEW ? `Initial production deployment of ${PROJECT}, version ${VERSION}.` : `Release 2 of ${PROJECT}, version ${VERSION}.`,
  headerText: headerText(PROJECT, 'Production Deployment Guide', VERSION),
  children: [
    ...cover, ...contentsPage(), ...sectionI, ...sectionII, ...sectionIII, ...sectionIV, ...sectionV, ...sectionVI,
    ...outcomeSection(), ...approvalSection(),
  ],
});

book.writeStepsJson(OUT, { release, version: VERSION });
save(doc, OUT).then((bytes) => console.log(`Wrote ${OUT} (${bytes} bytes); ${book.count} steps, ${book.toJSON().notes.length} notes.`))
  .catch((err) => { console.error(err); process.exit(1); });
