# Deployment Guide Kit - single-file prompt

> Generated from `skill/deployment-guide` by `maintainer/build-prompt-file.js`. Don't edit it by hand.

You are working in a project's repository. The user wants the project's production deployment prepared in the
"Deployment Guide" template format: the deployment files, a package-preparation document and a production
deployment guide (Word and PDF). This file holds the instructions and every file of the kit that does it.

**Do this first. Don't read past the end of this section:** what follows is file content for the extractor
(30 files, about 210 KB).

1. Save the JavaScript below as `extract-kit.js` in a scratch folder outside the repository.
2. Run it, with the full path of this file and the target folder:
   - Windows PowerShell: `node extract-kit.js "<full path of this file>" "$env:LOCALAPPDATA\deployment-guide-kit\kit"`
   - cmd: `node extract-kit.js "<full path of this file>" "%LOCALAPPDATA%\deployment-guide-kit\kit"`
   - Git Bash: `node extract-kit.js "<full path of this file>" "$LOCALAPPDATA/deployment-guide-kit/kit"`

   It prints `30 files written to ...`.
3. Read `SKILL.md` in that folder and follow it. `<kit>` in it means that folder.

```js
'use strict';
// extract-kit.js - writes the files embedded in deployment-guide-prompt.md into a folder (Windows line endings).
// Usage: node extract-kit.js <deployment-guide-prompt.md> <target folder>
const fs = require('fs');
const path = require('path');
const [src, target] = process.argv.slice(2);
if (!src || !target) { console.error('Usage: node extract-kit.js <deployment-guide-prompt.md> <target folder>'); process.exit(1); }
const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/);
let count = 0;
for (let i = 0; i < lines.length; i++) {
  const m = /^<!-- kit-file: (.+?) -->$/.exec(lines[i]);
  if (!m) continue;
  if (m[1].split('/').includes('..') || path.isAbsolute(m[1])) throw new Error('Bad path: ' + m[1]);
  const fence = /^(`{4,})/.exec(lines[i + 1])[1];
  const body = [];
  let j = i + 2;
  for (; lines[j] !== fence; j++) {
    if (j >= lines.length) throw new Error('Unclosed block: ' + m[1]);
    body.push(lines[j]);
  }
  const out = path.join(target, ...m[1].split('/'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, body.join('\r\n') + '\r\n');
  count++;
  i = j;
}
console.log(count + ' files written to ' + path.resolve(target));
```

<!-- KIT FILES: everything below is read by extract-kit.js -->

<!-- kit-file: SKILL.md -->
````markdown
---
name: deployment-guide
description: Prepares a production deployment of a .NET / IIS / SQL Server project in the "Deployment Guide" template format - the deployment files (database scripts, a package check script, publishing without passwords), a package-preparation document and a production deployment guide (Word and PDF, sections I-VIII, red headings). Use when asked for a deployment guide, deployment plan, deployment package, release or go-live steps, or production deployment documents, for a new system or an update of one in production.
---

# Deployment Guide Kit

For the project in the current repository and one release to production, you produce:

1. **Deployment files** in the repository: the release's database scripts, a package check script, publishing that leaves passwords out, and a README for the scripts.
2. **A package-preparation document** (Word and PDF): the developer's checklist for building the package that the deployers install.
3. **A production deployment guide** (Word and PDF): the deployers' guide in the "Deployment Guide" template, sections I to VIII.

Both documents are built with this kit's style kit and must look exactly like the documents the examples build (`examples/`; the kit's maintainers keep them built in a `style-sample` folder).

`<kit>` below is this skill's folder: the one holding this SKILL.md (when you run from the single prompt file, the folder you extracted the kit into).

**Read now:** `<kit>/reference/writing-rules.md`. **Read when you get there:** `reference/company-defaults.md` and `reference/secrets.md` (step 3), `reference/pitfalls.md` (before step 5), `reference/guide-structure.md` and `reference/prep-structure.md` (step 6).

## Ground rules (they hold for the whole task)

- **Facts come from the repository.** Check every name, path, setting, message and number in the code, the project files and the scripts. A value you can't find there is a `<PLACEHOLDER>` that goes on the user's list; never invent server names, accounts or addresses.
- **No secrets anywhere:** not in the documents, the package, the chat or your tool output. Never print a settings file, publish profile or connection string that may hold a password, not even masked: list setting names with `tools/list-setting-keys.js`, and print counts or true/false. Compare secrets by hash or by "is it in the text", never by showing them.
- **Servers, shares and databases are read-only for you.** Hand the user any database query as plain SQL to run. Change nothing on a server unless the user explicitly asks you to, for that action.
- **Builds come from the repository**, never from a live environment's folder, and nothing is ever written into a live folder. Runtime data the system needs (uploaded files) may be read from STAGING by the preparer.
- **Plan first.** Show the plan in chat and wait for the user to answer "approve" before you write files.
- **Keep the repository's conventions:** line endings, encodings, folder layout, naming. `.ps1` files are ASCII only (Windows PowerShell 5.1 reads them as ANSI). Code shown in the documents is ASCII only.
- **Don't commit.** List what the user must add and commit.
- **Dates** are written like "1 December 2026".

## 1. Set up

Commands below are for Windows PowerShell. In cmd, write `%LOCALAPPDATA%` for `$env:LOCALAPPDATA`; in Git Bash, `$LOCALAPPDATA`.

1. Check `node --version` (18 or later) and `npm --version`.
2. Install the packages outside the repository, once per PC (keep the quotes: in PowerShell an unquoted `@xmldom/...` is read as splatting):
   `npm install --prefix "$env:LOCALAPPDATA\deployment-guide-kit" docx@9.15.1 jszip@3.10.2 "@xmldom/xmldom@0.9.12" xpath@0.0.36`
   Keep docx at 9.15.1: the style was matched with that version. Before a `node` call that loads the kit, set `$env:NODE_PATH = "$env:LOCALAPPDATA\deployment-guide-kit\node_modules"`; Build-Docs.ps1 does it for you with `-NodeModules`.
3. Check that Microsoft Word is installed for automation: `Test-Path 'Registry::HKEY_CLASSES_ROOT\Word.Application'` is True. Without Word, the user updates the Contents and saves the PDF by hand (Build-Docs.ps1 prints how).
4. Run the kit's PowerShell scripts as `powershell -NoProfile -ExecutionPolicy Bypass -File <script> ...`, so a Restricted execution policy doesn't stop them.

## 2. Discover (read-only)

Read the repository and post an inventory in chat, as tables:

- **Components:** every project that gets deployed: web site (ASP.NET Core, or .NET Framework with `web.config`), console job, worker or Windows service; target framework; self-contained or not; runtime identifier; how it is hosted (IIS site, Task Scheduler, Windows service); publish profiles (names only).
- **Settings:** `node <kit>/tools/list-setting-keys.js <repository folder>` lists the keys of every `appsettings*.json` and `web.config` (connection strings and app settings) and whether each is set, never a value. Then find the keys the code actually reads (`GetConnectionString`, `Configuration["..."]`, `GetSection`, options classes, `ConfigurationManager`). Mark each key *secret*, *address* or *other*. Flag keys no code reads (an unused connection string still holds a login), and every `appsettings.<Environment>.json` that gets published.
- **Database:** the scripts folder, the newest script, whether a full schema script exists (if not, a new system starts from a restored STAGING copy), the objects this release changes, SQL Server Agent jobs, Database Mail, the application's database user.
- **Jobs, tasks and services:** console programs, their arguments, the account they run as, any installer scripts; Windows services and how they are installed.
- **External systems:** APIs (addresses, how they authenticate), other databases, mail, SMS, single sign-on (Microsoft Entra ID redirect URIs such as `/signin-oidc` and `/signout-callback-oidc`, app roles, Graph permissions).
- **Hosts:** site names, bindings, certificates; anything customers' browsers load from another host (it must be reachable from the internet).
- **Already there:** deploy scripts, earlier deployment documents (reuse their names), the docs folder, a test mode the system has (for example e-mail to a test address).
- **Version control:** SVN (`SubWCRev.exe <folder>`) or git (`git status`, `git rev-parse HEAD`), and whether the working copy has uncommitted changes.

## 3. Decide: one round of questions

Read `reference/company-defaults.md` and `reference/secrets.md`, then ask the user in one round: with your question tool if you have one (AskUserQuestion in Claude Code: several questions per call, the recommended option first), otherwise in one chat message with numbered questions. **Pre-fill each answer from `company-defaults.md`; a value still in `<angle brackets>` there is not set, so ask for it without a default. The user confirms or changes each one:**

| Decision | Default (confirm) |
|---|---|
| Release | New system, or update of a system in production; release name; document version 1.0 |
| Package | Prepared in the preparer's local package folder, copied to the package folder on the package server (company-defaults.md). Check, read-only, that the folder doesn't clash with anything already on that server |
| Production | The install folders of company-defaults.md, one version folder per release (version folders make the update and its roll-back a path switch); data the sites write (uploads) in a folder outside the version folders; host names; app pools: No Managed Code (ASP.NET Core) or v4.0 (.NET Framework), Integrated, Enable 32-Bit Applications False |
| Database | New system: restore a COPY_ONLY backup of STAGING, then guarded post-restore scripts. Update: full backup, then the release scripts; sites offline during the scripts only if the running version can't work with the changed database |
| Secrets | The project's own mechanism if it has one; otherwise app-pool environment variables for ASP.NET Core sites, a server-only config file for .NET Framework sites, a locked secrets file for jobs (see secrets.md) |
| People | Owners of each part: the business, application and infrastructure teams of company-defaults.md, the DBA, other teams; who prepares the package; if the system has a test mode, go-live in test mode first and switch it off after the verification |
| Documents | Folder (an existing docs folder, else `docs\deployment\`); file names `<yyyy-mm-dd>-production-deployment-guide` and `<yyyy-mm-dd>-production-package-preparation` |

## 4. Plan, then wait for "approve"

Print the plan in chat: every file you will create or change (scripts, check script, project files, documents, build folder), the guide's step groups, the open values with their owners, and how you will test each part. Wait for "approve". An answer to a question is not an approval.

## 5. Deployment files

Read `reference/pitfalls.md` first. Make the build folder now, `<docs folder>\build\`: it holds the publish block and, later, the document builds.

- **Database scripts** in a folder of their own for this release (for example `Database Scripts\Release 2\`), so the package carries only this release's scripts. Start from `templates/db-post-restore.template.sql` (new system), `db-settings.template.sql` (production values with `<placeholders>`) and `db-release.template.sql` (update); number them `01_`, `02_`. Each has a header saying what it checks, changes and keeps; guards that stop with "Nothing was changed."; `SET XACT_ABORT ON` and one transaction; one end message for the guide to quote. Scripts that remove or change data have `@DryRun BIT = 0`; the settings script refuses `<placeholders>` instead. Test them in a throwaway SQL Server LocalDB instance on a minimal copy of the schema (`sqllocaldb create <name>`; delete it after). Without LocalDB, give the user the scripts to try with `@DryRun = 1` on DEV.
- **Publishing without passwords:** copy `templates/PublishSettingsWithoutSecrets.targets` and `templates/Clear-SettingsSecrets.ps1` into the repository's `Scripts\`; add to each deployed ASP.NET Core project `<PublishSecretKeys>` (its secret keys), the `<Import>`, and `<Content Update="appsettings.Development.json" CopyToPublishDirectory="Never" />`. The target only acts on a publish with `-p:PublishWithoutSecrets=true`, so the team's DEV and STAGING publishing is unchanged; tell the user so. Test with `dotnet publish <project> -c Release -p:PublishWithoutSecrets=true -o <temp folder>`: the copy has the keys blank, the source file is unchanged.
- **The publish block:** `<docs folder>\build\publish-block.ps1`, the commands the prep doc shows: it starts with the `$repo` and `$pkg` lines, publishes every component with `-p:PublishWithoutSecrets=true`, and copies this release's scripts into `$pkg\SCRIPTS`. Run it once with `$pkg` pointing at a scratch folder.
- **Package check:** `templates/Check-Package.template.ps1` becomes `Scripts\Check-<Project>Package.ps1` (fill in its CONFIG). Test it with `templates/Test-CheckPackage.template.ps1` (adapt its CASES), passing `-GoodPackage` a scratch package: the publish block's output plus what the later prep steps add, as stand-ins (any non-empty files with the guide's file names and the backup's name, a filled-in PACKAGE-INFO.txt, production-like addresses such as `https://partner-api.example.com`). All OK, then every case gives its FIX line, and the fake secret is never printed.
- **Scripts README** from `templates/scripts-README.template.md`, next to the scripts. Developer maintenance rules go here and in script comments, never in the documents.

## 6. The two documents

Copy into `<docs folder>\build\`: `kit/doc-kit.js`, `kit/Verify-Docs.ps1`, and everything in `tools/`. Then write there:

- `build-guide.js`, starting from `examples/build-guide.example.js`, following `reference/guide-structure.md`.
- `build-prep.js`, from `examples/build-prep.example.js`, following `reference/prep-structure.md`.
  The examples build both release types behind `--release`; your copies build only this release, so remove that option.
- `verify.config.psd1`, from `examples/verify.config.example.psd1`: quote every end message and check line the documents show, the code boxes (`publish-block.ps1`), the versions, forbidden DEV/STAGING names, and the repository's settings files as `SecretFiles`.
- `README.md` (or the repository's usual format) with the build and verify commands of steps 7 and 8, so anyone can rebuild later.

Build the guide first: it writes `<guide>.steps.json`, which the prep doc reads for guide step numbers.

## 7. Build and look

From the build folder (the generators' arguments are one comma-separated value, because `-File` passes it as one string):

```
powershell -NoProfile -ExecutionPolicy Bypass -File .\Build-Docs.ps1 -Generator .\build-guide.js -OutDocx ..\<guide>.docx -NodeModules "$env:LOCALAPPDATA\deployment-guide-kit\node_modules"
powershell -NoProfile -ExecutionPolicy Bypass -File .\Build-Docs.ps1 -Generator .\build-prep.js -GeneratorArgs "--guide-steps,..\<guide>.steps.json,--publish-block,.\publish-block.ps1" -OutDocx ..\<prep>.docx -NodeModules "$env:LOCALAPPDATA\deployment-guide-kit\node_modules"
```

Build-Docs.ps1 runs Word in a private instance with a watchdog (it never touches the user's Word windows), updates the Contents, saves, exports the PDF with bookmarks and links, and renders every page to PNG in `png-<name>\`. Look at the cover, the Contents, the first step page, the notes and the last page, and compare them with the examples' pages (build them the same way with `--release,new` if you need them). Fix and rebuild until they match. Delete the `png-*` folders when you are done.

## 8. Verify

```
powershell -NoProfile -ExecutionPolicy Bypass -File .\Verify-Docs.ps1 -Guide ..\<guide>.docx -Prep ..\<prep>.docx -Config .\verify.config.psd1
node .\pdf-links.js ..\<guide>.pdf
```

Every check must pass. The PDF must show the Contents links, one "(see note)" link per note and one link back per note. Also check by reading: every component, setting, job and external system in the inventory is covered (installed, configured, verified, rolled back or stated as unchanged), and every change in IV has its undo in V.

## 9. Report

Tell the user, briefly:

- What was made, with the paths.
- What was tested, and how.
- The open values (placeholders) with their owners.
- What to `svn add` or commit.
- The next steps: commit; prepare the package with the prep doc; send the guide to the business and infrastructure teams for their drafts in III.

## Later revisions

Change the generator, raise the version (1.0, 1.1, ...) and the date, and rebuild with Build-Docs.ps1; then run Verify-Docs.ps1. If people edited the .docx in Word and their changes must stay, edit a copy with `kit/docx-edit.js` (every edit must match exactly once), compare its `extractText()` before and after, open it in Word, then replace the original. Keep only the current documents in the docs folder.
````

<!-- kit-file: reference/company-defaults.md -->
````markdown
# Company defaults

The values your organization uses in its deployment documents. Fill them in once, before you use the skill; the
session then pre-fills its questions with them (SKILL.md step 3), and the user confirms or changes each one. A value
still in `<angle brackets>` is not set: the session asks for it, with no default.

| Setting | Value |
|---|---|
| Package server | `<package server>` |
| Package folder on the package server | `<folder on the package server>\<PROJECT>\<RELEASE>` |
| How the guide writes the package location | `(<package server>) (<folder on the package server>\<PROJECT>\<RELEASE>\<FOLDER>)`, in bold |
| Preparer's local package folder | `<local package folder>\<PROJECT>` |
| Production install folders | `<install folder>\<PROJECT>\<COMPONENT>\<version>` |
| Business team: section III items A and B; agrees the test transactions | `<business team>` |
| Application team: section III items C and D (usually the developers) | `<application team>` |
| Infrastructure team: section III items E to H; servers, DNS, certificates and firewall in II and IV | `<infrastructure team>` |

In a build script, the teams go into `kit.iiiLabels({ business, application, infrastructure })` and into the owner
names in brackets; the package location goes into the steps and attachments.
````

<!-- kit-file: reference/guide-structure.md -->
````markdown
# The production deployment guide: section by section

The "Deployment Guide" template, sections I to VIII. `examples/build-guide.example.js` builds a complete guide in this
shape for both release types (`--release new` and `--release update`); start from it. Team names in brackets below,
such as "(infrastructure team)", stand for the names in `company-defaults.md`.

## Cover and Contents

- `coverPage({ title, subtitle, tagline, info, noteText })`. Kicker DEPLOYMENT GUIDE; title: the system's name;
  subtitle: "Initial production deployment" or "Release <n> — production update"; tagline: what is deployed.
- Info table: Version, Date, Environment (Production), Change type, Prepared by (the team).
- Note: "No passwords or keys appear in this guide. The deployer enters them on <server> (IV steps <range>)."
- `contentsPage()`: Word fills it in during the Word step.

## I. Features and Changes Description

- One paragraph: what the system does, or what this release changes. For a new system end with
  "**This is the first production deployment: everything below is new.**"
- A table: Part | What it does (new system) or Part | What changes (update), one row per component and database.
- New system: one sentence on where the passwords are kept (app-pool variables, locked jobs file).
- The external systems it connects to, and which of them change.

## II. System Requirements

"All of these must be in place before IV step <prereq>. The owner of each group is in brackets." Then
`checklist([...])`, one `{ group }` per owner:

- **Production application server (infrastructure team):** Windows Server and IIS version; the ASP.NET Core Hosting Bundle for every
  target framework in the deployed projects (one bundle per major version); for .NET Framework sites, .NET Framework
  4.8 and IIS's ASP.NET 4.8 feature; time zone if the code depends on it; local disks for anything run by SYSTEM; an
  administrator account for the deployer.
- **Production database server (DBA):** SQL Server version (2017 or later if the scripts use STRING_AGG); SQL Server
  Agent if there are jobs; Database Mail if used; the application's login (its name is needed when the restored
  copy's database user is mapped to it) and its rights.
- **Each external system (its team):** accounts, addresses, approvals for changes on their side.
- **Microsoft Entra ID (Entra administrator), if the system signs in with it:** redirect URIs (`/signin-oidc`,
  `/signout-callback-oidc`) on the production host; a client secret; API permissions with admin consent; app role
  values the code expects; users assigned.
- **Network and certificates (infrastructure team):** a certificate for every host name; firewall rules written as
  source → destination (port); internet reachability for anything customers' browsers load.
- An update lists only what is new, and says so: "No new accounts, passwords, certificates or firewall rules".

## III. Impacted IT Resources / Services

A note that the business and infrastructure items are drafts from the development team, for those teams to confirm
(see the example). Then, with `const III = kit.iiiLabels(TEAMS)`, for A to H: `label(III.X)` and its bullets. D lists
every application with "Service Impacting: Yes/No; Require Downtime: Yes/No". Write "None" where nothing applies.

## IV. Detailed Installation, Configuration and Execution Steps

`h1(T.IV, { suffix: T.inSequence })`, then `para(T.executionSteps)`, then one paragraph: where the package is, which
attachment has the values, and that a step marked ~~(see note)~~ is explained in the notes attachment. Then
`book.stepTable()`.

Group rows name the server and the team. Each step is one action with its expected result. The two patterns:

**New system**

1. Preparation (Deployer): check II and the values attachment.
2. Database (DBA): copy the STAGING backup from the package to the database server's backup folder (SQL Server
   usually can't read the package share); restore it as a new database; map the copy's database user to the
   production application login (a restored database keeps STAGING's users, whose logins don't exist on the new
   server); copy the SCRIPTS folder; script 01 twice (`@DryRun` 1, then 0); fill in and run script 02; any job
   scripts; a full backup.
3. Application server: files and IIS (infrastructure team, Deployer): DNS records; copy the folders (one `cellLine` per folder and
   its target); each IIS site (physical path; binding https, port 443, host name, Require Server Name Indication,
   certificate); the pools (.NET CLR Version: No Managed Code for ASP.NET Core, v4.0 for .NET Framework; Integrated;
   Enable 32-Bit Applications False); folder rights (`icacls`) for any folder the site writes to. Put such data
   folders outside the version folders where the application allows it.
4. Passwords (Deployer): as decided (secrets.md).
5. Check the sites (Deployer, business team): browse each site; sign in.
6. Scheduled tasks and services (Deployer): create each task (settings in an attachment) or run its installer; check
   the first run. A Windows service: copy its folder, install it (its own installer, or `sc.exe create`, which needs a
   space after each `=`), set its account and recovery, start it, check its log.
7. Verification (QA with the business team): one test transaction from start to end, agreed with the business team,
   and how it is cleaned up.
8. Go-live (Deployer), if the system has a test mode: switch it off.

**Update**

1. Preparation (Deployer).
2. Database (DBA): a full backup with a known name; copy the SCRIPTS folder; each release script twice (`@DryRun` 1,
   then 0). If the running version can't work with the changed database, take the sites offline before the scripts
   (stop them in IIS, or put an `app_offline.htm` in each site's folder) and bring them back with the switch; III D
   then says "Require Downtime: Yes".
3. Application server: new version folders (Deployer): disable the tasks; stop the services; copy each site's current
   version folder to the new version with `robocopy <old> <new> /E /SEC` (`/SEC` keeps folder rights such as a
   pool's write right); keep a copy of each job and service folder; copy the package's files over the new folders.
4. IIS: switch to the new version (Deployer): set each site's Physical path to the new folder and recycle its pool;
   start the services; enable the tasks.
5. Verification (QA with the business team): browse; check this release's change, agreed with the business team.

## V. Detailed Roll-back Plan

`h1(T.V, { suffix: T.inSequence })`, one sentence on what the roll-back restores, `book.rollbackTable()`, then a
note on what is left in place on purpose.

- New system: disable the tasks; stop the services, sites and pools; take the database offline (keep it and the
  backup for investigation); remove or redirect DNS if required; browse to confirm.
- Update: disable the tasks; set the physical paths back to the old version folders and recycle; copy back data the
  sites wrote into the new version folders since the switch (`robocopy <new>\Uploads <old>\Uploads /E /XO`), unless
  that data lives outside the version folders; restore the backup (or run the release's undo script); put the job and
  service folders back, start the services and enable the tasks; browse to confirm the old version.

Build the roll-back list with `book.rollback([[key, text], ...])`, so steps and notes can say "V, step
${RB.key}".

## VI. Attachments

- **A. Deployment package:** where it is and which document prepared it; a table In the package | Contents | Steps
  (the steps from keys); a sentence that the settings files already hold the production addresses and no passwords.
- **B. Values to have ready:** "No passwords appear in this guide." B.1 the passwords: where each one goes (pool,
  variable name or secrets file) and who owns it, never the value; B.2 the values of the settings script, with each
  script variable's name; B.3 the values of external systems, if any.
- **C. Jobs and scheduled tasks:** name, schedule, what it runs, account; group rows per server.
- **D. Test items from STAGING** (new system restored from STAGING): a read-only query that lists the test items, for
  the business team to confirm what to switch off.
- **E. Notes on the steps:** "Why a step is done, and what to know about it. The steps in IV are complete without
  these notes." then `book.notesTable()`, then `h3('If something goes wrong')` and a table What you see | What to do.

## VII. Outcome and VIII. IT Approval

`...outcomeSection(), ...approvalSection()`: always the same.

## Document

`createDocument({ creator, title, description, headerText: headerText(project, 'Production Deployment Guide',
version), children })`, then `book.writeStepsJson(out, { ... })` and `save(doc, out)`.
````

<!-- kit-file: reference/pitfalls.md -->
````markdown
# Pitfalls, learned the hard way

## Deployments

- **Copying a build over an installed folder replaces its settings files** (`appsettings.json`, `web.config`). Keep
  server-only values out of those files (secrets.md), or make the update skip them, in the step itself.
- **`appsettings.Development.json` is published by default**, and so is any other `appsettings.<Environment>.json`.
  Exclude the DEV and STAGING ones in the project file; the package check refuses them and checks every other one.
- **A publish target that blanks passwords on every publish breaks DEV and STAGING** if they still read their
  passwords from the published file. Keep it opt-in (`-p:PublishWithoutSecrets=true`) until every environment gets
  its secrets from the server.
- **`robocopy /E` doesn't copy folder rights.** A version folder copied without `/SEC` loses grants such as the pool's
  write right on an uploads folder, and the site fails to save files after the switch.
- **Data the sites write inside a version folder splits** between the old and the new folder after an update or a
  roll-back. Keep it outside the version folders, or copy it back in the roll-back.
- **Unused connection strings keep logins.** They travel with every publish until someone removes them.
- **HTTP Error 500.30** means the app didn't start: a 64-bit build in a pool with Enable 32-Bit Applications = True,
  a missing Hosting Bundle, or a setting the app needs at startup (often a password not entered yet).
- **A restored STAGING copy carries STAGING's data.** A guarded post-restore script clears it, and test items left in
  configuration are listed for the business team (a read-only query in the attachments).
- **What customers' browsers load must be reachable from the internet**, including images served by an internal admin
  site.
- **Tasks that run as SYSTEM can't see mapped drives or network shares**: install them on the server's own disks.
- **Task Scheduler and time zones:** a task created with `New-ScheduledTaskTrigger -At` stores the time with a UTC
  offset and ticks "Synchronize across time zones". In a script, set the trigger's StartBoundary as local time without
  an offset, or create the task in the Task Scheduler window.
- **A package folder next to a live environment's folder** invites copying the wrong files. The prep doc names the one
  folder to use and the live ones to leave alone.
- **The roll-back must point at the right steps.** Number everything from keys; older guides have restored "the
  backup from step 2" when the backup was step 1, or never taken.
- **Robocopy exit codes 0 to 7 mean success**; 8 or higher means some files failed.

## Databases

- **Restore a new system's database as a new database in one step** ("restore ... as a new database named X"), rather
  than "create X, then restore over it".
- **SQL Server reads backups with its own service account**, which usually can't open the package share: copy the
  backup to the database server first.
- **A restored database keeps its old server's users**, whose logins don't exist on the new server (orphaned users):
  map the application's user to the production login (`ALTER USER ... WITH LOGIN = ...`).
- **One scripts folder for every release** makes each package carry all the old scripts. Keep each release's scripts
  in a folder of their own.
- **A column added in a script can't be used by name later in the same batch:** run those statements through
  `EXEC sys.sp_executesql`.
- `STRING_AGG` needs SQL Server 2017 or later; say so in II if a script uses it.
- **`RETURN` inside `BEGIN TRY` ends the batch**, so the end message after the transaction doesn't print on a dry run.
  That is how the templates show "Dry run succeeded" instead of the real end message.

## Documents

- **Commands copied from the PDF break** where lines wrap. Tell readers to copy from the .docx.
- **Typographic quotes and dashes break commands.** Code boxes are ASCII only.
- **`.ps1` files must be ASCII:** Windows PowerShell 5.1 reads a file without a byte-order mark as ANSI, and a dash or
  quote from Word turns into garbage.
- **The Contents stay empty until Word updates them.** Run the Word step (Build-Docs.ps1), or update the field by hand,
  before handing the documents over.
- **Word drops the COM connection right after a successful PDF export** (RPC_E_DISCONNECTED) on some PCs. Judge the
  export by the PDF (starts with `%PDF-`, ends with `%%EOF`), and stop only the Word process you started.
- **A Word that was stopped leaves a lock file** (`~$` and the document's name) next to the document. It holds the
  user's name: never commit or publish one. Build-Docs.ps1 deletes the one it caused.
- **Keep the build scripts with the documents**, in the repository. Generators left in a temporary folder are lost,
  and the next revision has to be redone by hand.
- **Quoted messages drift.** When a script's message changes, the guide must change too: Verify-Docs.ps1 compares
  every quote with its source.

## Scripting

- **`powershell.exe -File script.ps1 -List 'a','b'` passes one string**, not two: call the script from PowerShell
  (`& .\script.ps1`), or split a comma-separated value inside it.
- **In PowerShell, a hashtable key named `Add` or `Remove` is hidden by the method of the same name** (`$h.Add` returns
  the method). Use other key names, or `$h['Add']`.
- **PowerShell unrolls a one-element array on return:** `(Get-Thing)[0]` then indexes into the string. Wrap calls in
  `@(...)`.
- **JavaScript `String.raw`:** a backtick inside it, or a backslash right before its closing backtick, breaks it. For
  Windows paths inside `code` markup, use normal strings with doubled backslashes.
- **docx-js table widths must add up to the usable page width** (9840 for US Letter with the kit's margins); the kit
  throws otherwise.
- **A shell's working folder can change under you.** Use full paths in commands that create or delete files.
- **Short (8.3) and long paths mix:** `%TEMP%` can be `C:\Users\ABCDEF~1\...` while `Get-ChildItem` returns
  `FullName` in long form. Never cut a path by another path's length; count path segments instead.
- **In Windows PowerShell, a child process's error output becomes error records**, which stop a script running with
  `$ErrorActionPreference = 'Stop'`. Capture child output with that preference set to `'Continue'`.
- **Environment variables differ by shell:** `%LOCALAPPDATA%` works in cmd only; PowerShell needs
  `$env:LOCALAPPDATA`, Git Bash `$LOCALAPPDATA`. In PowerShell, quote npm's scoped packages (`"@xmldom/xmldom@..."`):
  an unquoted `@name` is splatting.
- **A Restricted execution policy blocks `.\script.ps1`.** Run scripts as
  `powershell -NoProfile -ExecutionPolicy Bypass -File <script>`.
- **Reading a settings file to learn its keys prints its passwords.** Use `tools/list-setting-keys.js`, which prints
  names only.
````

<!-- kit-file: reference/prep-structure.md -->
````markdown
# The package-preparation document: section by section

The developer who prepares the package follows it on their own PC. `examples/build-prep.example.js` builds a complete
one for both release types; start from it. It reads the guide's `steps.json` (guide step numbers) and the tested
publish block file.

## Cover and Contents

`coverPage({ kicker: 'PREPARATION GUIDE', title, subtitle: 'Production deployment package', tagline: 'How to prepare
the files that the Production Deployment Guide installs', info, noteText })`. Info: Version, Date, For ("The developer
who prepares the package"), Goes with (the guide's name, version and file name), Result (the local folder and the
package-server folder). Note: if the package holds a database copy, how to treat it (company machines only, no e-mail
or chat, delete after the deployment); and that it holds no passwords.

## 1. About this document

- One paragraph: what the document builds, that each step ends with a check, and where the package goes.
- A warning note (`note(..., 'warn')`): which folder on the package server to use, and which live folders next to it
  to leave alone.
- **1.1 The finished package:** In the package | Contents | Made in (step numbers from keys).
- **1.2 Copying from this document:** copy from the .docx, not the PDF; every block sets `$repo` or `$pkg` first.

## 2. Before you start

A table You need | For (tools, SDKs, logins, shares, the production addresses and who gives them), then: start with
an empty local package folder.

## 3. Prepare the package

Each step: `h2('Step N – Title')` from the declared step order, numbered sub-steps (`stepList`), code boxes,
then `checkLine(...)`. The usual steps:

1. **Commit and update the working copy.** SVN: TortoiseSVN Check for modifications, Add, Commit, SVN Update, then
   `SubWCRev.exe '<repo>'` (check: the two revisions are equal and there are no local modifications). Git:
   `git status` is clean and `git rev-parse HEAD` gives the commit. Write the revision down for PACKAGE-INFO.txt.
2. **Back up the STAGING database** (new system restored from STAGING): `BACKUP DATABASE ... WITH COPY_ONLY, INIT,
   CHECKSUM, COMPRESSION` and `RESTORE VERIFYONLY`, then copy the file into `$pkg\DATABASE` and compare the sizes.
3. **Publish.** One tested block, read from `publish-block.ps1`: every `dotnet publish` with
   `-p:PublishWithoutSecrets=true`, then this release's scripts copied into `$pkg\SCRIPTS`. Check: the "secret
   value(s) left out" line for each project.
4. **Copy runtime data** from STAGING, if the system needs any (uploaded files): robocopy; exit codes 0 to 7 are
   success.
5. **Set the production addresses.** Open the files (a notepad block), then a table File | Setting | Value; "Leave the
   blank values blank, and every other value as published"; "Keep each value in double quotes".
6. **Add the guide and PACKAGE-INFO.txt.** Copy the guide's .docx and .pdf; the PACKAGE-INFO content (from
   `templates/PACKAGE-INFO.template.txt`: keep the "Database backup" line for a new system and the "Release" line for
   an update; name the revision "SVN revision" or "Git commit"), with the guide's step numbers from steps.json. The
   package check refuses a PACKAGE-INFO.txt that still has angle brackets.
7. **Check the package.** `powershell -NoProfile -ExecutionPolicy Bypass -File "$repo\Scripts\Check-<Project>Package.ps1"`.
   Check: every line OK, the listed addresses are production's, the last line is `Package check: all OK`.
8. **Copy the package to the package server** (robocopy to the package folder on the package server, as
   `company-defaults.md` gives them; delete an older package in that folder first, only that folder). Check: exit code
   0 to 7, equal file counts.

An update has no backup or runtime-data step.

## 4. After the copy

Tell the deployers the package is ready and send them the guide; delete the local package after the deployment (it
may hold a database copy).

## Appendix A. Troubleshooting

`h1('Appendix A. Troubleshooting', { pageBreak: true })` and a table Problem | What to do: one row per FIX line the
check script can print ("Check: “… has its secrets blank” fails" ...), plus SubWCRev local
modifications, a missing SDK, BACKUP access denied, share access denied, robocopy exit code 8 or higher.

## Document

`createDocument({ ..., headerText: headerText(project, 'Production Package Preparation', version), stepNumbering:
true, children })`.
````

<!-- kit-file: reference/secrets.md -->
````markdown
# Secrets: keeping passwords out of the documents and the package

The rule: no password, key or connection-string login appears in the documents, the package, the chat or your tool
output. The repository's own settings files may hold DEV or STAGING values (that is the team's choice); never copy
them anywhere, and never print them, not even masked. To compare, use a hash or a true/false check.

## 1. Publishing leaves the passwords out

- Copy `templates/PublishSettingsWithoutSecrets.targets` and `templates/Clear-SettingsSecrets.ps1` into the
  repository's `Scripts\` folder.
- In every deployed project file:

  ```xml
  <PropertyGroup>
    <PublishSecretKeys>ConnectionStrings:ExampleDb;PartnerApi:Password</PublishSecretKeys>
  </PropertyGroup>
  <Import Project="..\Scripts\PublishSettingsWithoutSecrets.targets" />
  <ItemGroup>
    <Content Update="appsettings.Development.json" CopyToPublishDirectory="Never" />
  </ItemGroup>
  ```

  (Adjust the relative path. Keep the project file's line endings.)
- **Opt-in, per publish.** Only a publish with `-p:PublishWithoutSecrets=true` (the production publish block) writes
  a copy of `appsettings.json` with those values blank; it stops if any other password is left, or if a listed key
  isn't in the file. Every other publish is unchanged, so DEV and STAGING sites that still read their passwords from
  the published file keep working. Tell the user this. Once every environment gets its secrets from the server, the
  team can set `<PublishWithoutSecrets>true</PublishWithoutSecrets>` in the project file. Local runs always use the
  repository's file.
- **Limits:** only `appsettings.json` is cleaned, so keep secrets out of any `appsettings.<Environment>.json` that gets
  published (or exclude that file too, like the Development one); the file must be plain JSON, without comments or
  trailing commas; secrets must sit in flat sections (`"Section": { "Key": "..." }`). The script stops with a clear
  message otherwise.
- A connection string that no code reads still holds a login: ask the user before removing it.
- Test: `dotnet publish <project> -c Release -p:PublishWithoutSecrets=true -o <temp folder>`; the copy's listed keys
  are `""`, the source file is unchanged, and the output has a line
  `Published appsettings.json from ...: N secret value(s) left out`.

## 2. The preparer writes the addresses

The published files keep every key. The preparer types the non-secret production values (API addresses, host names)
into the package's settings files (a prep-doc step with a File | Setting | Value table). The package check lists those
addresses for comparison, and refuses DEV and STAGING ones, placeholders and filled-in secrets. The deployers never
edit a settings file.

## 3. The secrets go in on the server: choose with the user

**A. The project's own mechanism**, if it has one (an admin tool, a vault, a script): use it. The guide's passwords
step names it, and Attachment B.1 lists what it asks for.

**B. Default: app-pool environment variables for sites, a locked file for jobs.**

- *Sites.* Each IIS application pool gets environment variables named `Section__Key` (two underscores), for example
  `ConnectionStrings__ExampleDb` or `PartnerApi__Password`. ASP.NET Core reads them as `Section:Key` with the default
  host (`WebApplication.CreateBuilder`): no code change. Check Program.cs first: if the app clears or replaces the
  configuration sources, it may not read them. Needs IIS 10 (Windows Server 2016 or later).
  - The guide step: "In IIS Manager, select the server, open **Configuration Editor** and add the environment
    variables in **Attachment B.1** to the pools." Its note gives the clicks: **Section**
    `system.applicationHost/applicationPools` > **(Collection)** > **...** > select the pool >
    **environmentVariables** > **...** > **Add** one row per variable > close both windows > **Apply**.
  - The values live in IIS's own configuration, readable by administrators only, and survive updates: copying new
    files doesn't touch them.
  - Until the variables are set, a site that needs them fails to start (often HTTP Error 500.30); say so in the
    notes.
- *Jobs* (Task Scheduler, running as SYSTEM): a JSON file with the secret settings in
  `C:\ProgramData\<Project>\Secrets\`, created in Notepad opened as administrator, then locked to Administrators and
  SYSTEM:
  `icacls C:\ProgramData\<Project>\Secrets /inheritance:r /grant:r "*S-1-5-32-544:(OI)(CI)F" "*S-1-5-18:(OI)(CI)F"`
  (the SIDs mean Administrators and SYSTEM in every Windows language). The task starts the job with
  `--config "<file>"`. If the job can't read such a file yet, the change is small; show it to the user and change
  the code only with their approval:

  ```csharp
  var builder = Host.CreateApplicationBuilder(args);        // reads --config <file> from the command line
  var secretsFile = builder.Configuration["config"];
  if (!string.IsNullOrEmpty(secretsFile))
      builder.Configuration.AddJsonFile(secretsFile, optional: false, reloadOnChange: false);
  ```

**C. Fallback: placeholders filled in on the server.** The package's settings files hold `<placeholders>` for the
secrets, and the deployer types the values into the server's copy. Use it only when A and B aren't possible:
passwords then sit in the application folder, and every update must keep the server's settings file (copy the new
files except `appsettings.json`, and say so in the step). The package check must then allow placeholders in the
secret keys and refuse them everywhere else.

## 4. Sites on .NET Framework (web.config)

`ConfigurationManager` reads `web.config`, not environment variables, and the publish target above is for SDK-style
(ASP.NET Core) projects. The usual way for these sites:

- Move the secret sections into a server-only file: `<connectionStrings configSource="connectionStrings.config" />`,
  and for app settings `<appSettings file="secrets.config">` (the file's values override the ones in web.config).
  The repository keeps a DEV copy of that file, which the publish leaves out (Build Action None, or excluded in the
  publish profile); the deployer creates the production one on the server once, from Attachment B.1, and gives
  read access only to the site's pool (`icacls <file> /inheritance:r /grant:r "IIS AppPool\<pool>:R" "*S-1-5-32-544:F"`).
- An update then copies the new files without touching it, so "keep the server's file" needs no extra step; say in
  the step that `connectionStrings.config` stays as it is.
- The package check gets a project-specific test that the file is not in the package and that web.config points to
  it (see the comment in the check template's `Test-ProjectSpecific`).
- The pool is .NET CLR Version v4.0, Integrated. Test the whole pattern on DEV or STAGING before the guide relies on it.

## In the documents

- The guide has one group "Passwords — <server> (Deployer)" with the steps of the chosen way.
- Attachment B.1 lists where each secret goes (pool and variable name, or file and key) and who provides it. Names
  only, never values.
- The cover note says that no passwords appear in the guide, and where they are entered (IV steps ...).
- The prep doc says the package holds no passwords.
````

<!-- kit-file: reference/writing-rules.md -->
````markdown
# Writing rules

The documents are read by people who don't know the code: the deployer, the DBA and the infrastructure team follow
the guide; a developer follows the prep doc. They work through it step by step, often under time pressure. Write for them.

## Steps

- **One action per step**, on one line where possible, with what the reader sees when it worked: "Run
  `01_EXAMPLEDB_release_2.sql` in **EXAMPLEDB**. It ends with `Release 2 changes applied.`" Quote the end message
  exactly as the script prints it. When it goes on with a hint such as "Next: ...", its first sentence is enough.
- **Explanations go in the notes.** Why a step is done, what to watch for, what a message means: put it in the
  notes attachment (`book.notes({ key: () => '...' })`). The step then gets a clickable "(see note)", and the note
  links back. The steps must be complete without the notes.
- **No assumed prerequisites.** Leave out what the reader can take for granted, such as "every script must already
  have run on STAGING". If it matters, the script checks it and refuses with a clear message; the document says
  nothing about it.
- **No maintenance rules for developers in the documents.** "When you add a script, update the check in 01" goes in
  the script's header comment or the scripts README.
- **No history, dates or people in the steps.** No "changed on 12 November", no "known items as of ...", no
  "ask <person>": name the team or role ("the DBA", "the Partner team").
- **Deployers never edit a settings file.** The preparer writes the production addresses into the published files;
  passwords are entered on the server in the passwords steps (see secrets.md).
- **Every change has its undo** in V, or a note saying why it stays.

## Names, numbers and quotes

- **Exact names, copied from the code:** sites, pools, tasks, jobs, files, settings, menu paths, messages. The
  verify script checks every quote against its source file (`verify.config.psd1`).
- **Step numbers only from keys.** In the guide: `book.S.key`, `book.range('a', 'b')`, `book.RB.key` for roll-back
  rows. In the prep doc: `readSteps(<guide>.steps.json).S.key`, and the prep doc's own `STEP.key`. Never type a step
  number: steps get added and moved.
- **Package paths** in the guide are written the way `company-defaults.md` says, in bold; the example writes
  `(deploy01.example.com) (E:\Packages\EXAMPLESYSTEM\RELEASE_1\DATABASE)`.
- **Dates:** "1 December 2026". **Versions:** 1.0 for the first issue, then 1.1, 1.2; on the cover and in the header.

## Markup (doc-kit.js)

- `**bold**` for what the reader clicks or looks for: buttons, menus, site and pool names, database names.
- `` `code` `` for paths, file names, commands, setting names, values and messages.
- `~~grey italic~~` only for the "(see note)" mention in IV's introduction.
- Code boxes (`codeBlock`, `cellCode`) for anything to type or paste. ASCII only: typographic quotes and dashes break
  commands. Every PowerShell block sets its own `$repo` / `$pkg`, so it runs on its own. Test every block before it
  goes in. Long blocks come from a tested file (like `publish-block.ps1`), which the verify script compares line by
  line.

## Layout conventions of the template

- Group rows in the step table name the server and the team: "Database — production database server (DBA)".
- II lists requirements by owner, with the owner in brackets, using the team names of `company-defaults.md`:
  "Production application server (<infrastructure team>)".
- III uses the template's item wording A to H exactly, with the teams of `company-defaults.md`
  (`kit.iiiLabels({ business, application, infrastructure })`). The developers fill in the application team's items
  (C, D); the business and infrastructure items are drafts, with the note saying so.
- VII Outcome and VIII IT Approval are always the same (`outcomeSection()`, `approvalSection()`).
- Attachment letters follow each other (A, B, C ...): drop the ones a release doesn't need and refer to the rest
  through a variable, never a typed letter.

## Language

Plain English, short sentences, active voice ("Copy the folder", not "The folder should be copied"). Say what to do,
not what the reader might want to consider. One term per thing: if the guide says "application server", it never
says "web server" for the same machine.

## The package-preparation document

- Each step ends with a **Check:** line: what the preparer sees when the step worked.
- No build-and-test step: testing belongs before the commit, and publishing builds anyway.
- The package check runs from the working copy (`$repo\Scripts\Check-<Project>Package.ps1`); never paste a script into
  an appendix for people to copy out.
- Appendix A is the troubleshooting table: one row per FIX line the check script can print, plus the common errors.
- Tell readers to copy commands from the .docx: the PDF breaks long lines.
````

<!-- kit-file: kit/doc-kit.js -->
````js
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
````

<!-- kit-file: kit/docx-edit.js -->
````js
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
````

<!-- kit-file: kit/Verify-Docs.ps1 -->
````powershell
# Verify-Docs.ps1 - checks a production deployment guide and its package-preparation document (the .docx files after
# the Word step) against their sources. Prints check names and results only; never a secret. From the Deployment
# Guide Kit.
#
# Always checked:
#   - the guide's step table is numbered 1..N, N being the number of steps in its steps.json;
#   - every "step N" in the guide is a step, every "V, step N" a roll-back row, every "guide step N" in the prep doc
#     a guide step;
#   - every "(see note)" links to its own step's note, and every note's number links back to its step;
#   - both documents have a filled-in Contents, and their PDFs exist, are complete and are newer than the .docx.
# Checked from the config file (-Config, a .psd1; see examples\verify.config.example.psd1):
#   - Quotes: each text is in the document AND in one of its source files (end messages, names, check lines);
#   - CodeBoxes: a code box in the document equals its tested file, line for line;
#   - Versions: the version on the cover and in the header, and the date;
#   - Forbidden: patterns that must not appear (DEV or STAGING hosts, old names);
#   - SecretFiles: settings files whose secret values must not appear in either document (compared, never printed).
#
# Example: powershell -NoProfile -ExecutionPolicy Bypass -File .\Verify-Docs.ps1 -Guide ..\guide.docx -Prep ..\prep.docx -Config .\verify.config.psd1
# Exit code 0 when every check passes.
param(
    [Parameter(Mandatory)][string]$Guide,
    [Parameter(Mandatory)][string]$Prep,
    [Parameter(Mandatory)][string]$Config,
    [string]$Repo = ''   # base folder of the config's source paths; default: the config's Root, relative to the config file
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$script:pass = 0; $script:fail = 0
function Check([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++ } else { $script:fail++; Write-Host "FAIL: $Name" -ForegroundColor Red } }
$wNs = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
$nbsp = [string][char]0x00A0
$dash = [string][char]0x2013

$Guide = (Resolve-Path -LiteralPath $Guide).Path
$Prep = (Resolve-Path -LiteralPath $Prep).Path
$Config = (Resolve-Path -LiteralPath $Config).Path
$cfg = Import-PowerShellDataFile -LiteralPath $Config
if (-not $Repo) {
    $root = if ($cfg.Root) { $cfg.Root } else { '.' }
    $Repo = [IO.Path]::GetFullPath([IO.Path]::Combine((Split-Path -Parent $Config), $root))   # Combine keeps an absolute Root as it is
}

function Read-Part([string]$Docx, [string]$Pattern) {
    $zip = [IO.Compression.ZipFile]::OpenRead($Docx)
    try {
        $texts = foreach ($e in $zip.Entries | Where-Object { $_.FullName -like $Pattern }) {
            $r = New-Object IO.StreamReader($e.Open()); $r.ReadToEnd(); $r.Close()
        }
        return @($texts)
    } finally { $zip.Dispose() }
}
function Get-Xml([string]$Docx) {
    [xml]$x = @(Read-Part $Docx 'word/document.xml')[0]
    $ns = New-Object Xml.XmlNamespaceManager($x.NameTable); $ns.AddNamespace('w', $wNs)
    return @{ Xml = $x; Ns = $ns }
}
function Get-Text($Node, $Ns) { return (($Node.SelectNodes('.//w:t', $Ns) | ForEach-Object { $_.'#text' }) -join '') }
function Get-Paragraphs($Doc) { return @($Doc.Xml.SelectNodes('//w:body//w:p', $Doc.Ns) | ForEach-Object { Get-Text $_ $Doc.Ns }) }
function Read-Source([string]$Relative) {
    $p = Join-Path $Repo $Relative
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $null }
    return [IO.File]::ReadAllText($p)
}
# Rows of the table whose header row is exactly the given titles; each row as its cells.
function Get-TableRows($Doc, [string[]]$Header) {
    foreach ($tbl in $Doc.Xml.SelectNodes('//w:tbl', $Doc.Ns)) {
        $rows = @($tbl.SelectNodes('w:tr', $Doc.Ns))
        if ($rows.Count -eq 0) { continue }
        $first = @($rows[0].SelectNodes('w:tc', $Doc.Ns) | ForEach-Object { Get-Text $_ $Doc.Ns })
        if (($first -join '|') -eq ($Header -join '|')) { return @($rows | Select-Object -Skip 1 | ForEach-Object { , @($_.SelectNodes('w:tc', $Doc.Ns)) }) }
    }
    return $null
}

$g = Get-Xml $Guide
$p = Get-Xml $Prep
$guideParas = Get-Paragraphs $g
$prepParas = Get-Paragraphs $p
$guideText = $guideParas -join "`n"
$prepText = $prepParas -join "`n"
$guideHeaders = (Read-Part $Guide 'word/header*.xml') -join ''
$prepHeaders = (Read-Part $Prep 'word/header*.xml') -join ''
$docs = @{ guide = $guideText; prep = $prepText }
function Get-DocText([string]$In) { if ($In -eq 'both') { return $guideText + "`n" + $prepText } return $docs[$In] }

# ---- 1. Steps, references and links -------------------------------------------------------------------------------
$stepsPath = [IO.Path]::ChangeExtension($Guide, '.steps.json')
Check (Test-Path -LiteralPath $stepsPath) "steps.json next to the guide ($([IO.Path]::GetFileName($stepsPath)))"
$meta = Get-Content -Raw -LiteralPath $stepsPath | ConvertFrom-Json
$stepCount = @($meta.steps.PSObject.Properties).Count
$rbCount = @($meta.rollback.PSObject.Properties).Count
$noteKeys = @($meta.notes)

$stepRows = Get-TableRows $g @('No.', 'Description')
Check ($null -ne $stepRows) 'the guide has a No. | Description step table'
if ($stepRows) {
    $numbers = @($stepRows | Where-Object { $_.Count -eq 2 } | ForEach-Object { Get-Text $_[0] $g.Ns })
    Check (($numbers -join ',') -eq ((1..$stepCount) -join ',')) "step table numbered 1-$stepCount ($($numbers.Count) rows)"
}
$rbRows = Get-TableRows $g @('No.', 'Procedure')
if ($rbCount -gt 0) {
    $rbNumbers = @($rbRows | Where-Object { $_.Count -eq 2 } | ForEach-Object { Get-Text $_[0] $g.Ns })
    Check (($rbNumbers -join ',') -eq ((1..$rbCount) -join ',')) "roll-back table numbered 1-$rbCount"
}

$rbRefs = @([regex]::Matches($guideText, 'V, step (\d+)') | ForEach-Object { [int]$_.Groups[1].Value })
Check (@($rbRefs | Where-Object { $_ -lt 1 -or $_ -gt $rbCount }).Count -eq 0) "every 'V, step N' is a roll-back row 1-$rbCount ($($rbRefs.Count) references)"
$withoutRb = [regex]::Replace($guideText, 'V, step \d+', '')
$refs = @([regex]::Matches($withoutRb, "(?i)\bsteps? (\d+)(?:\s*(?:and|to|$dash)\s*(\d+))?") | ForEach-Object {
    [int]$_.Groups[1].Value; if ($_.Groups[2].Success) { [int]$_.Groups[2].Value } })
$bad = @($refs | Where-Object { $_ -lt 1 -or $_ -gt $stepCount })
Check ($bad.Count -eq 0) "every step reference in the guide is 1-$stepCount ($($refs.Count) references$(if ($bad) { '; bad: ' + ($bad -join ',') }))"
$prepRefs = @([regex]::Matches($prepText, "(?i)guide steps? (\d+)(?:\s*(?:and|to|$dash)\s*(\d+))?") | ForEach-Object {
    [int]$_.Groups[1].Value; if ($_.Groups[2].Success) { [int]$_.Groups[2].Value } })
Check (@($prepRefs | Where-Object { $_ -lt 1 -or $_ -gt $stepCount }).Count -eq 0) "every 'guide step N' in the prep doc is a guide step ($($prepRefs.Count) references)"

$seeText = '(see' + $nbsp + 'note)'
$bookmarks = @($g.Xml.SelectNodes('//w:bookmarkStart', $g.Ns) | ForEach-Object { $_.GetAttribute('name', $wNs) })
$seeLinks = 0; $backLinks = 0; $problems = @()
foreach ($tr in $g.Xml.SelectNodes('//w:tr', $g.Ns)) {
    $tcs = @($tr.SelectNodes('w:tc', $g.Ns)); if ($tcs.Count -ne 2) { continue }
    $num = Get-Text $tcs[0] $g.Ns
    $firstBookmarks = @($tcs[0].SelectNodes('.//w:bookmarkStart', $g.Ns) | ForEach-Object { $_.GetAttribute('name', $wNs) })
    foreach ($h in $tcs[1].SelectNodes('.//w:hyperlink', $g.Ns)) {
        if ((Get-Text $h $g.Ns) -ne $seeText) { continue }
        $seeLinks++
        $key = $h.GetAttribute('anchor', $wNs) -replace '^note_', ''
        if ("$($meta.steps.$key)" -ne $num) { $problems += "step $num links to the note of '$key'" }
        if ($bookmarks -notcontains "note_$key") { $problems += "step $num links to a missing note" }
        if ($firstBookmarks -notcontains "step_$key") { $problems += "step $num has no bookmark to come back to" }
    }
    foreach ($b in $tcs[1].SelectNodes('.//w:bookmarkStart', $g.Ns)) {
        $name = $b.GetAttribute('name', $wNs); if ($name -notlike 'note_*') { continue }
        $backLinks++
        $key = $name -replace '^note_', ''
        $back = @($tcs[0].SelectNodes('.//w:hyperlink', $g.Ns) | Where-Object { $_.GetAttribute('anchor', $wNs) -eq "step_$key" })
        if ($back.Count -ne 1 -or (Get-Text $back[0] $g.Ns) -ne "$($meta.steps.$key)") { $problems += "the note of '$key' doesn't link back to its step" }
    }
}
Check ($seeLinks -eq $noteKeys.Count -and $backLinks -eq $noteKeys.Count -and $problems.Count -eq 0) "$($noteKeys.Count) notes: (see note) links $seeLinks, links back $backLinks$(if ($problems) { '; ' + ($problems -join '; ') })"

# ---- 2. Contents and PDFs ------------------------------------------------------------------------------------------
foreach ($d in @{ Name = 'guide'; Path = $Guide; Doc = $g }, @{ Name = 'prep doc'; Path = $Prep; Doc = $p }) {
    $tocEntries = @($d.Doc.Xml.SelectNodes("//w:p[w:pPr/w:pStyle[starts-with(@w:val, 'TOC')]]", $d.Doc.Ns)).Count
    Check ($tocEntries -gt 0) "$($d.Name): Contents filled in ($tocEntries entries; run the Word step if 0)"
    $pdf = [IO.Path]::ChangeExtension($d.Path, '.pdf')
    $complete = $false
    if (Test-Path -LiteralPath $pdf) {
        $bytes = [IO.File]::ReadAllBytes($pdf)
        $complete = $bytes.Length -gt 1024 -and [Text.Encoding]::ASCII.GetString($bytes, 0, 5) -eq '%PDF-' -and
                    [Text.Encoding]::ASCII.GetString($bytes, $bytes.Length - 1024, 1024) -match '%%EOF' -and
                    (Get-Item -LiteralPath $pdf).LastWriteTime -ge (Get-Item -LiteralPath $d.Path).LastWriteTime.AddMinutes(-5)
    }
    Check $complete "$($d.Name): PDF complete and made from this .docx"
}

# ---- 3. Config: quotes, code boxes, versions, forbidden text, secrets ----------------------------------------------
foreach ($q in @($cfg.Quotes)) {
    if (-not $q) { continue }
    Check ((Get-DocText $q.In).Contains($q.Text)) "$($q.In) quotes '$($q.Text)'"
    $inSource = $false
    foreach ($s in @($q.Sources)) { $t = Read-Source $s; if ($t -and $t.Contains($q.Text)) { $inSource = $true; break } }
    Check $inSource "'$($q.Text)' is in $(@($q.Sources) -join ' or ')"
}
foreach ($c in @($cfg.CodeBoxes)) {
    if (-not $c) { continue }
    $source = Read-Source $c.File
    if ($null -eq $source) { Check $false "code box source $($c.File) exists"; continue }
    $lines = $source.TrimStart([char]0xFEFF) -replace "`r`n", "`n" -replace "`n+$", '' -split "`n"
    $paras = if ($c.In -eq 'guide') { $guideParas } else { $prepParas }
    $ok = $false
    for ($start = 0; $start -le $paras.Count - $lines.Count -and -not $ok; $start++) {
        if ($paras[$start] -ne $lines[0]) { continue }
        $all = $true
        for ($i = 1; $i -lt $lines.Count; $i++) { if ($paras[$start + $i] -ne $lines[$i]) { $all = $false; break } }
        $ok = $all
    }
    Check $ok "$($c.In) holds $($c.File) line for line ($($lines.Count) lines)"
}
if ($cfg.Versions) {
    $v = $cfg.Versions
    $dot = '  ' + [string][char]0x00B7 + '  '
    Check ($guideHeaders.Contains("$($v.GuideHeader)$($dot)Version $($v.Guide)")) "guide header: '$($v.GuideHeader) ... Version $($v.Guide)'"
    Check ($prepHeaders.Contains("$($v.PrepHeader)$($dot)Version $($v.Prep)")) "prep header: '$($v.PrepHeader) ... Version $($v.Prep)'"
    Check ($guideParas -contains $v.Guide -and $guideParas -contains $v.Date) "guide cover: $($v.Guide), $($v.Date)"
    Check ($prepParas -contains $v.Prep -and $prepParas -contains $v.Date) "prep cover: $($v.Prep), $($v.Date)"
}
foreach ($f in @($cfg.Forbidden)) {
    if (-not $f) { continue }
    $hits = @([regex]::Matches((Get-DocText $f.In), $f.Pattern)).Count
    Check ($hits -eq 0) "$($f.In) has no $($f.Why) ($hits found)"
}
$secrets = New-Object System.Collections.Generic.List[string]
foreach ($sf in @($cfg.SecretFiles)) {
    if (-not $sf) { continue }
    $text = Read-Source $sf.File
    if ($null -eq $text) { Check $false "secrets source $($sf.File) exists"; continue }
    $json = $text | ConvertFrom-Json
    foreach ($pattern in @($sf.Keys)) {
        $section, $key = $pattern -split ':', 2
        $node = $json.PSObject.Properties[$section].Value
        if ($null -eq $node) { continue }
        foreach ($prop in $node.PSObject.Properties) {
            if ($prop.Name -notlike $key) { continue }
            $value = [string]$prop.Value
            if ($section -eq 'ConnectionStrings') {
                foreach ($m in [regex]::Matches($value, '(?i)(?:^|;)\s*(?:Password|Pwd|User ID|UID)\s*=\s*([^;]+)')) { $secrets.Add($m.Groups[1].Value.Trim()) }
            } else { $secrets.Add($value) }
        }
    }
}
$distinct = @($secrets | Where-Object { $_.Length -ge 4 } | Select-Object -Unique)
if (@($cfg.SecretFiles).Count -gt 0) {
    foreach ($d in @{ Name = 'guide'; Text = $guideText + $guideHeaders }, @{ Name = 'prep doc'; Text = $prepText + $prepHeaders }) {
        $hits = @($distinct | Where-Object { $d.Text.Contains($_) }).Count
        Check ($hits -eq 0) "$($d.Name) holds none of the $($distinct.Count) secret values from the settings files ($hits found)"
    }
}

Write-Host "passed $script:pass, failed $script:fail"
if ($script:fail -gt 0) { exit 1 }
````

<!-- kit-file: tools/Build-Docs.ps1 -->
````powershell
# Build-Docs.ps1 - builds one document with its generator, then has Word update its Contents, save it and export the
# PDF (private Word instance with a watchdog; tools\Invoke-WordJob.ps1), then renders every PDF page to PNG and
# lists the PDF's links.
#
# Example:
#   .\Build-Docs.ps1 -Generator ..\build\build-guide.js -OutDocx ..\2026-12-01-production-deployment-guide.docx `
#                    -NodeModules "$env:LOCALAPPDATA\deployment-guide-kit\node_modules"
# The generator is called as: node <Generator> <GeneratorArgs...> <OutDocx>
# -GeneratorArgs '--release','new' works when this script is called from PowerShell. Through powershell.exe -File (or
# from cmd), PowerShell passes that as one string, so a single comma-separated value is split at the commas.
# Exit code 0 when the .docx, the PDF and the page images were all made.
param(
    [Parameter(Mandatory)] [string]$Generator,
    [Parameter(Mandatory)] [string]$OutDocx,
    [string[]]$GeneratorArgs = @(),
    [string]$NodeModules = '',
    [switch]$NoPdf,
    [switch]$NoRender,
    [int]$RenderWidth = 900,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
$tools = $PSScriptRoot
if ($GeneratorArgs.Count -eq 1 -and $GeneratorArgs[0].Contains(',')) { $GeneratorArgs = $GeneratorArgs[0].Split(',') }
if ($NodeModules) { $env:NODE_PATH = (Resolve-Path -LiteralPath $NodeModules).Path }
$OutDocx = [IO.Path]::GetFullPath($OutDocx)
$outDir = Split-Path -Parent $OutDocx
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

& node $Generator @GeneratorArgs $OutDocx
if ($LASTEXITCODE -ne 0) { Write-Host "The generator failed (exit code $LASTEXITCODE). Nothing else was done."; exit 1 }
if ($NoPdf) { exit 0 }

$pdf = [IO.Path]::ChangeExtension($OutDocx, '.pdf')
$job = & (Join-Path $tools 'Invoke-WordJob.ps1') -DocPath $OutDocx -PdfPath $pdf -TimeoutSeconds $TimeoutSeconds
if (-not $job.PdfComplete) {
    Write-Host "Word step failed: stage '$($job.Stage)', timed out: $($job.TimedOut), error: $($job.Error)"
    Write-Host 'Do it by hand instead: open the .docx in Word, right-click the Contents > Update Field > Update entire table,'
    Write-Host 'save, then File > Save As > PDF > Options > tick "Create bookmarks using: Headings" > OK > Save.'
    exit 1
}
Write-Host ("Word: {0} pages, {1} Contents entries, PDF {2:N0} bytes{3}" -f $job.Pages, @($job.Toc).Count, $job.PdfBytes, $(if ($job.Note) { " ($($job.Note))" } else { '' }))
@($job.Toc) | ForEach-Object { Write-Host "  $_" }

if (-not $NoRender) {
    $png = Join-Path $outDir ('png-' + [IO.Path]::GetFileNameWithoutExtension($OutDocx))
    if (Test-Path -LiteralPath $png) { Remove-Item -LiteralPath $png -Recurse -Force }
    $null = & (Join-Path $tools 'Render-PdfPages.ps1') -PdfPath $pdf -OutDir $png -Width $RenderWidth
    Write-Host ("Rendered {0} pages into {1}" -f @(Get-ChildItem -LiteralPath $png -Filter *.png).Count, $png)
}
& node (Join-Path $tools 'pdf-links.js') $pdf
exit 0
````

<!-- kit-file: tools/Invoke-WordJob.ps1 -->
````powershell
# Invoke-WordJob.ps1 - watchdog around word-job.ps1. Runs it in a child PowerShell; afterwards, or on a timeout,
# stops only the Word process that child started (never a Word the user opened). Word sometimes drops the COM
# connection right after a PDF export; the export then counts as done when the PDF is complete.
# Prints one result object: TimedOut, Ok, Stage, Pages, Toc, Note, Error, PdfBytes, PdfComplete, StoppedWord.
# Example: .\Invoke-WordJob.ps1 -DocPath C:\docs\guide.docx -PdfPath C:\docs\guide.pdf
param(
    [Parameter(Mandatory)] [string]$DocPath,
    [string]$PdfPath,
    [switch]$NoSave,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
$tools = $PSScriptRoot
$stamp = [guid]::NewGuid().ToString('N').Substring(0, 8)
$resultPath = Join-Path $env:TEMP "word-job-result-$stamp.json"
$pidPath = Join-Path $env:TEMP "word-job-pid-$stamp.txt"
$jobArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $tools 'word-job.ps1'),
             '-DocPath', $DocPath, '-ResultPath', $resultPath, '-PidPath', $pidPath)
if ($PdfPath) { $jobArgs += @('-PdfPath', $PdfPath) }
if ($NoSave) { $jobArgs += '-NoSave' }
$quoted = $jobArgs | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }
$started = Get-Date
$proc = Start-Process -FilePath 'powershell.exe' -ArgumentList $quoted -PassThru -WindowStyle Hidden
$timedOut = -not $proc.WaitForExit($TimeoutSeconds * 1000)
if ($timedOut) { try { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } catch { } }

# Stop the child's own Word if it is still running: only a WINWORD that started after this job began.
$stoppedWord = 0
if (Test-Path -LiteralPath $pidPath) {
    foreach ($id in ((Get-Content -LiteralPath $pidPath -Raw).Trim() -split ',' | Where-Object { $_ })) {
        $w = Get-Process -Id ([int]$id) -ErrorAction SilentlyContinue
        if ($w -and $w.ProcessName -eq 'WINWORD' -and $w.StartTime -ge $started.AddSeconds(-2)) {
            if (-not $w.WaitForExit(10000)) {
                try { Stop-Process -Id $w.Id -Force -ErrorAction SilentlyContinue; $stoppedWord++ } catch { }
            }
        }
    }
}
# A Word that was stopped leaves its lock file (~$ plus the name, short names whole, long ones without their first two
# characters) next to the document. It holds the user's name, so it must not stay where it can be committed.
$docItem = Get-Item -LiteralPath $DocPath -ErrorAction SilentlyContinue
if ($docItem) {
    $lockNames = @('~$' + $docItem.Name)
    if ($docItem.Name.Length -gt 2) { $lockNames += '~$' + $docItem.Name.Substring(2) }
    foreach ($lockName in $lockNames) {
        $lock = Join-Path $docItem.DirectoryName $lockName
        if ((Test-Path -LiteralPath $lock) -and (Get-Item -LiteralPath $lock -Force).Length -lt 1024) {
            Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue
        }
    }
}
$result = if (Test-Path -LiteralPath $resultPath) { Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json } else { $null }

$pdfBytes = 0
$pdfComplete = $false
if ($PdfPath -and (Test-Path -LiteralPath $PdfPath)) {
    Start-Sleep -Milliseconds 500
    $bytes = [IO.File]::ReadAllBytes($PdfPath)
    $pdfBytes = $bytes.Length
    if ($bytes.Length -gt 1024) {
        $head = [Text.Encoding]::ASCII.GetString($bytes, 0, 5)
        $tail = [Text.Encoding]::ASCII.GetString($bytes, $bytes.Length - 1024, 1024)
        $pdfComplete = ($head -eq '%PDF-') -and ($tail -match '%%EOF')
    }
}
[pscustomobject]@{
    TimedOut    = $timedOut
    Ok          = [bool]($result -and $result.ok)
    Stage       = if ($result) { $result.stage } else { 'no result file' }
    Pages       = if ($result) { $result.pages } else { $null }
    Toc         = if ($result) { @($result.toc) } else { @() }
    Note        = if ($result) { $result.note } else { $null }
    Error       = if ($result) { $result.error } else { $null }
    PdfBytes    = $pdfBytes
    PdfComplete = $pdfComplete
    StoppedWord = $stoppedWord
}
Remove-Item -LiteralPath $resultPath, $pidPath -Force -ErrorAction SilentlyContinue
````

<!-- kit-file: tools/list-setting-keys.js -->
````js
'use strict';
// list-setting-keys.js - read-only: lists the setting NAMES in a repository's settings files, and whether each one
// has a value, without ever printing a value. Use it instead of opening settings files that may hold passwords.
// Covers appsettings*.json (comments and trailing commas allowed) and web*.config / app*.config (connection strings,
// app settings, configSource and file attributes). Skips bin, obj, node_modules, .git, .svn, .vs and packages.
// Usage: node list-setting-keys.js <folder>
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root || !fs.existsSync(root)) { console.error('Usage: node list-setting-keys.js <folder>'); process.exit(1); }
const SKIP = new Set(['bin', 'obj', 'node_modules', '.git', '.svn', '.vs', 'packages']);
const SECRET_NAME = /(password|pwd|secret|apikey|api_key|token|credential)/i;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name.toLowerCase())) out.push(...walk(path.join(dir, e.name))); }
    else if (/^appsettings.*\.json$/i.test(e.name) || /^(web|app).*\.config$/i.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

// JSON with // and /* */ comments and trailing commas -> plain JSON. Strings are copied as they are.
function plainJson(text) {
  let out = '', i = 0, inString = false;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (inString) {
      out += c;
      if (c === '\\') { out += n || ''; i += 2; continue; }
      if (c === '"') inString = false;
      i++;
    } else if (c === '"') { inString = true; out += c; i++; }
    else if (c === '/' && n === '/') { while (i < text.length && text[i] !== '\n') i++; }
    else if (c === '/' && n === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i += 2; }
    else { out += c; i++; }
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

// One line per setting: name, set or empty, and "secret?" when the name or the kind of value suggests a secret.
function describe(key, value) {
  const text = value === null || value === undefined ? '' : String(value);
  const secret = /^ConnectionStrings:/i.test(key) || SECRET_NAME.test(key.split(':').pop()) || /(password|pwd)\s*=/i.test(text);
  return `  ${key.padEnd(56)} ${text.trim() ? 'set  ' : 'empty'}${secret ? '  secret?' : ''}`;
}

function leaves(node, prefix, lines) {
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) leaves(v, prefix ? `${prefix}:${k}` : k, lines);
  } else {
    lines.push(describe(prefix, node));
  }
}

function attributes(text) {
  const map = {};
  for (const m of text.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) map[m[1]] = m[2];
  return map;
}

for (const file of walk(root).sort()) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const lines = [];
  if (/\.json$/i.test(file)) {
    try { leaves(JSON.parse(plainJson(text)), '', lines); } catch { lines.push('  (not readable as JSON)'); }
  } else {
    for (const section of ['connectionStrings', 'appSettings']) {
      for (const s of text.matchAll(new RegExp(`<${section}\\b([^>]*?)(/>|>([\\s\\S]*?)</${section}>)`, 'g'))) {
        const own = attributes(s[1]);
        if (own.configSource) lines.push(`  ${section}: read from ${own.configSource}`);
        if (own.file) lines.push(`  ${section}: also read from ${own.file}`);
        for (const a of (s[3] || '').matchAll(/<add\b([^>]*?)\/?>/g)) {
          const at = attributes(a[1]);
          if (section === 'connectionStrings') lines.push(describe(`connectionStrings:${at.name || '?'}`, at.connectionString));
          else lines.push(describe(`appSettings:${at.key || '?'}`, at.value));
        }
      }
    }
  }
  console.log(rel);
  console.log(lines.length ? lines.join('\n') : '  (no settings)');
}
````

<!-- kit-file: tools/pdf-links.js -->
````js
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
````

<!-- kit-file: tools/Render-PdfPages.ps1 -->
````powershell
# Render-PdfPages.ps1 - renders pages of a PDF to PNG files with the Windows.Data.Pdf API built into Windows 10 and
# later (nothing to install), so the pages can be looked at before the documents are handed over.
# Example: .\Render-PdfPages.ps1 -PdfPath C:\docs\guide.pdf -OutDir C:\docs\png-guide -Width 900
param(
    [Parameter(Mandatory)] [string]$PdfPath,
    [Parameter(Mandatory)] [string]$OutDir,
    [int[]]$Pages,          # 1-based page numbers; empty = every page
    [int]$Width = 900
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTaskGeneric = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asTaskAction = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Operation($op, [Type]$type) { $t = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
function Wait-Action($op) { $t = $asTaskAction.Invoke($null, @($op)); $t.Wait() }

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$file = Wait-Operation ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path -LiteralPath $PdfPath).Path)) ([Windows.Storage.StorageFile])
$pdf = Wait-Operation ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$count = [int]$pdf.PageCount
if (-not $Pages) { $Pages = 1..$count }
$base = [IO.Path]::GetFileNameWithoutExtension($PdfPath)
foreach ($n in $Pages) {
    if ($n -lt 1 -or $n -gt $count) { continue }
    $page = $pdf.GetPage([uint32]($n - 1))
    $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    $opts.DestinationWidth = [uint32]$Width
    $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    Wait-Action ($page.RenderToStreamAsync($stream, $opts))
    $out = Join-Path $OutDir ('{0}-p{1:D2}.png' -f $base, $n)
    $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
    $fs = [IO.File]::Create($out)
    try { $netStream.CopyTo($fs) } finally { $fs.Dispose(); $netStream.Dispose() }
    $page.Dispose()
    $out
}
"Pages in PDF: $count"
````

<!-- kit-file: tools/word-job.ps1 -->
````powershell
# word-job.ps1 - one Word job in a private Word instance: open a .docx, update its table of contents and fields,
# save it, and export a PDF with heading bookmarks and working links.
# Run it through Invoke-WordJob.ps1, which adds the watchdog. It never touches a Word window the user has open: if
# it can't tell its own Word process apart from the others, it stops and changes nothing.
# Writes its result as JSON to -ResultPath, and its Word process ID to -PidPath for the watchdog.
param(
    [Parameter(Mandatory)] [string]$DocPath,
    [Parameter(Mandatory)] [string]$ResultPath,
    [Parameter(Mandatory)] [string]$PidPath,
    [string]$PdfPath,
    [switch]$NoSave
)
$ErrorActionPreference = 'Stop'
$result = [ordered]@{ ok = $false; stage = 'start'; pages = $null; toc = @(); pdf = $null; note = $null; error = $null }
function Write-Result { $result | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $ResultPath -Encoding UTF8 }
$word = $null
$doc = $null
try {
    $DocPath = (Resolve-Path -LiteralPath $DocPath).Path
    if ($PdfPath) {
        $PdfPath = [IO.Path]::GetFullPath($PdfPath)
        if (Test-Path -LiteralPath $PdfPath) { Remove-Item -LiteralPath $PdfPath -Force }
    }
    $before = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $word = New-Object -ComObject Word.Application
    $own = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object { $_.Id } | Where-Object { $before -notcontains $_ })
    Set-Content -LiteralPath $PidPath -Value ($own -join ',') -Encoding ASCII
    if ($own.Count -ne 1) {
        # Not a private instance: let go of it untouched rather than risk closing the user's Word.
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
        $word = $null
        throw "Could not identify a private Word instance ($($own.Count) new Word processes). Try again in a moment. Nothing was changed."
    }
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $result.stage = 'open'; Write-Result
    $doc = $word.Documents.Open($DocPath, $false, [bool]$NoSave, $false)
    if ($doc.CompatibilityMode -lt 15) { $doc.SetCompatibilityMode(15) }
    $result.stage = 'toc'; Write-Result
    for ($i = 1; $i -le $doc.TablesOfContents.Count; $i++) { $doc.TablesOfContents.Item($i).Update() }
    [void]$doc.Fields.Update()
    $result.pages = $doc.ComputeStatistics(2)
    for ($i = 1; $i -le $doc.TablesOfContents.Count; $i++) {
        foreach ($p in $doc.TablesOfContents.Item($i).Range.Paragraphs) {
            $t = $p.Range.Text.Trim()
            if ($t) { $result.toc += $t }
        }
    }
    if (-not $NoSave) { $result.stage = 'save'; Write-Result; $doc.Save() }
    if ($PdfPath) {
        $result.stage = 'export-pdf'; Write-Result
        try {
            # 17 = PDF; print quality; whole document; content only; document properties; IRM;
            # 1 = bookmarks from headings; structure tags; bitmaps for missing fonts; not PDF/A.
            $doc.ExportAsFixedFormat($PdfPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1, $true, $true, $false)
        }
        catch [System.Runtime.InteropServices.COMException] {
            # Word can drop the COM connection right after writing the PDF (RPC_E_DISCONNECTED). Only a missing PDF
            # is a failure; Invoke-WordJob.ps1 checks that the PDF is complete and stops the orphaned Word.
            if (-not (Test-Path -LiteralPath $PdfPath)) { throw }
            $result.note = 'Word dropped the connection after writing the PDF.'
            $doc = $null
            $word = $null
        }
        $result.pdf = $PdfPath
    }
    $result.stage = 'close'; Write-Result
    if ($doc) { $doc.Close(0); $doc = $null }
    $result.ok = $true
    $result.stage = 'done'
}
catch {
    $result.error = $_.Exception.Message
}
finally {
    if ($doc) { try { $doc.Close(0) } catch { } }
    if ($word) {
        try { $word.Quit(0) } catch { }
        try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word) } catch { }
    }
    Write-Result
}
````

<!-- kit-file: templates/Check-Package.template.ps1 -->
````powershell
# Check-Package.template.ps1 - TEMPLATE from the Deployment Guide Kit.
# Checks a production package before it is copied to the package server. Save it in the project's repository as
# Scripts\Check-<Project>Package.ps1, fill in the CONFIG section (the values below are for the kit's fictional
# "Example System"), test it with Test-CheckPackage.template.ps1, and have the package-preparation document run it
# from the working copy:
#   powershell -NoProfile -ExecutionPolicy Bypass -File "$repo\Scripts\Check-<Project>Package.ps1"
# It only reads. It prints file names, setting names and results. The only values it prints are the addresses in
# section 5, for the preparer to compare: never a password, a username or a connection string.
# Exit code 0 = all OK; 1 = something to fix.
# Options: -Package <folder> for a package elsewhere; -Repo <folder> to compare with another working copy.
param(
    [string]$Package = 'D:\Packages\EXAMPLESYSTEM',
    [string]$Repo = ''
)
if (-not $Repo) { $Repo = Split-Path -Parent $PSScriptRoot }

# ==================================== CONFIG: fill in for the project ====================================
# Folders the package must have.
$Folders = @('DATABASE', 'SCRIPTS', 'PORTAL', 'ADMIN', 'NIGHTLYSYNC')
# Files the package must have (relative to the package), each one not empty.
$RequiredFiles = @(
    'PACKAGE-INFO.txt',
    '2026-12-01-production-deployment-guide.docx', '2026-12-01-production-deployment-guide.pdf',
    'DATABASE\EXAMPLEDB.bak',
    'PORTAL\ExamplePortal.dll', 'PORTAL\web.config', 'PORTAL\appsettings.json',
    'ADMIN\ExampleAdmin.dll', 'ADMIN\web.config', 'ADMIN\appsettings.json',
    'NIGHTLYSYNC\NightlySync.exe', 'NIGHTLYSYNC\appsettings.json'
)
# Package folders that must hold exactly the files of a repository folder (same names, same content). For SCRIPTS,
# the folder that holds this release's scripts only.
$SameAsRepo = [ordered]@{ 'SCRIPTS' = 'Database Scripts\Production' }
# Each build's target framework, from its .deps.json ("runtimeTarget"). A self-contained build ends in "/win-x64".
$Targets = [ordered]@{
    'PORTAL\ExamplePortal.deps.json'    = '.NETCoreApp,Version=v8.0'
    'ADMIN\ExampleAdmin.deps.json'      = '.NETCoreApp,Version=v8.0'
    'NIGHTLYSYNC\NightlySync.deps.json' = '.NETCoreApp,Version=v8.0'
}
# Settings files that must be in the package. Section 4 checks these and every other appsettings*.json it finds.
$SettingsFiles = @('PORTAL\appsettings.json', 'ADMIN\appsettings.json', 'NIGHTLYSYNC\appsettings.json')
# Settings that must be blank in the package, because the server supplies them. Keys are "Section:Key".
function Test-SecretKey([string]$Key) {
    return $Key -like 'ConnectionStrings:*' -or $Key -match '(^|:)(Password|ClientSecret|ApiKey)$'
}
# Settings whose values section 5 lists, for the preparer to compare with the production values.
$AddressKeyPattern = '(^|:)(BaseUrl|SiteAddress|Authority)$'
# Text that marks a DEV or STAGING value (anywhere in a value, any case), and what it means.
$NonProduction = [ordered]@{
    'staging'   = 'a STAGING address'
    'dev-'      = 'a DEV address'
    'localhost' = 'a local address'
}
# Files that must not be anywhere in the package.
$ForbiddenFiles = @('appsettings.Development.json', 'appsettings.Staging.json')
# Checks that only this project needs: call Check <condition> '<what is checked>' for each.
function Test-ProjectSpecific([string]$Package) {
    $uploads = @(Get-ChildItem -LiteralPath (Join-Path $Package 'ADMIN\Uploads') -Recurse -File -ErrorAction SilentlyContinue)
    Check ($uploads.Count -gt 0) "ADMIN\Uploads has files ($($uploads.Count))"
    # A .NET Framework site whose secrets live in a server-only file (see secrets.md), for example:
    # $wc = Join-Path $Package 'LEGACY\web.config'
    # [xml]$x = Get-Content -LiteralPath $wc -Raw
    # Check ($x.configuration.connectionStrings.configSource -eq 'connectionStrings.config') 'LEGACY\web.config reads its connection strings from connectionStrings.config'
    # Check (-not (Test-Path -LiteralPath (Join-Path $Package 'LEGACY\connectionStrings.config'))) 'LEGACY has no connectionStrings.config (it stays on the server)'
}
# ============================================= END OF CONFIG =============================================

$script:problems = 0
function Pass([string]$Text) { Write-Host "  OK    $Text" -ForegroundColor Green }
function Fail([string]$Text) { Write-Host "  FIX   $Text" -ForegroundColor Red; $script:problems++ }
function Check([bool]$Ok, [string]$Text) { if ($Ok) { Pass $Text } else { Fail $Text } }
function Read-Json([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    try { return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop) }
    catch { return $null }
}
function Test-File([string]$Path) {
    return (Test-Path -LiteralPath $Path -PathType Leaf) -and ((Get-Item -LiteralPath $Path).Length -gt 0)
}
# A file's path below a folder. Counts path segments, not characters: Windows can give the same folder as a short
# (8.3) name in one place and a long name in another.
function Get-RelativePath([string]$Folder, [string]$File) {
    $depth = @($Folder.TrimEnd('\') -split '\\').Count
    return ((@($File -split '\\') | Select-Object -Skip $depth) -join '\')
}
function Test-SameFile([string]$A, [string]$B) {
    return (Test-Path -LiteralPath $A -PathType Leaf) -and (Test-Path -LiteralPath $B -PathType Leaf) -and
           ((Get-FileHash -LiteralPath $A).Hash -eq (Get-FileHash -LiteralPath $B).Hash)
}
# Every value in a settings file as "Section:Key" = text.
function Get-Leaves($Node, [string]$Prefix) {
    if ($Node -is [System.Management.Automation.PSCustomObject]) {
        foreach ($p in $Node.PSObject.Properties) {
            $key = if ($Prefix) { "$Prefix`:$($p.Name)" } else { $p.Name }
            Get-Leaves $p.Value $key
        }
    } elseif ($Node -is [System.Array]) {
        for ($i = 0; $i -lt $Node.Count; $i++) { Get-Leaves $Node[$i] "$Prefix`:$i" }
    } else {
        [pscustomobject]@{ Key = $Prefix; Value = [string]$Node }
    }
}

Write-Host "Checking $Package"
if (-not (Test-Path -LiteralPath $Package -PathType Container)) {
    Fail 'The package folder does not exist.'
    exit 1
}
$Package = (Resolve-Path -LiteralPath $Package).Path.TrimEnd('\')

Write-Host '1. Folders and files'
foreach ($f in $Folders) { Check (Test-Path -LiteralPath (Join-Path $Package $f) -PathType Container) "folder $f" }
foreach ($f in $RequiredFiles) { Check (Test-File (Join-Path $Package $f)) $f }
$info = Join-Path $Package 'PACKAGE-INFO.txt'
if (Test-File $info) { Check (-not ((Get-Content -LiteralPath $info -Raw) -match '<[^>]+>')) 'PACKAGE-INFO.txt is filled in' }

Write-Host '2. Files that must match the repository'
foreach ($folder in $SameAsRepo.Keys) {
    $source = Join-Path $Repo $SameAsRepo[$folder]
    if (-not (Test-Path -LiteralPath $source -PathType Container)) { Fail "Cannot find $source to compare $folder"; continue }
    $repoFiles = @(Get-ChildItem -LiteralPath $source -File)
    foreach ($s in $repoFiles) { Check (Test-SameFile (Join-Path $Package "$folder\$($s.Name)") $s.FullName) "$folder\$($s.Name)" }
    $repoNames = @($repoFiles | ForEach-Object { $_.Name })
    $extra = @(Get-ChildItem -LiteralPath (Join-Path $Package $folder) -File -ErrorAction SilentlyContinue | Where-Object { $repoNames -notcontains $_.Name } | ForEach-Object { $_.Name })
    Check ($extra.Count -eq 0) "$folder has no files that aren't in $($SameAsRepo[$folder])$(if ($extra) { ': ' + ($extra -join ', ') })"
}

Write-Host '3. Builds'
foreach ($k in $Targets.Keys) {
    $deps = Read-Json (Join-Path $Package $k)
    $target = if ($deps) { [string]$deps.runtimeTarget.name } else { '(missing)' }
    Check ($target -eq $Targets[$k]) "$k targets $($Targets[$k])"
}

Write-Host '4. Settings files'
foreach ($name in $ForbiddenFiles) {
    $found = @(Get-ChildItem -LiteralPath $Package -Recurse -File -Filter $name -ErrorAction SilentlyContinue)
    Check ($found.Count -eq 0) "no $name ($($found.Count) found)"
}
$addresses = @()
# The listed settings files, then every other appsettings*.json in the package (an appsettings.Production.json too).
$moreSettings = @(Get-ChildItem -LiteralPath $Package -Recurse -File -Filter 'appsettings*.json' -ErrorAction SilentlyContinue |
    Where-Object { $ForbiddenFiles -notcontains $_.Name } | ForEach-Object { Get-RelativePath $Package $_.FullName } |
    Where-Object { $SettingsFiles -notcontains $_ })
foreach ($f in @(@($SettingsFiles) + $moreSettings)) {
    $p = Join-Path $Package $f
    if (-not (Test-File $p)) { continue }   # reported in section 1
    $json = Read-Json $p
    Check ($null -ne $json) "$f is valid JSON"
    if ($null -eq $json) { continue }
    $leaves = @(Get-Leaves $json '')
    $filled = @($leaves | Where-Object { (Test-SecretKey $_.Key) -and $_.Value.Trim() } | ForEach-Object { $_.Key })
    Check ($filled.Count -eq 0) "$f has its secrets blank$(if ($filled) { ': fill-in found in ' + ($filled -join ', ') })"
    $placeholders = @($leaves | Where-Object { $_.Value -match '<[^<>]+>' } | ForEach-Object { $_.Key })
    Check ($placeholders.Count -eq 0) "$f has no placeholders left$(if ($placeholders) { ': ' + ($placeholders -join ', ') })"
    $found = @()
    foreach ($leaf in $leaves) {
        foreach ($marker in $NonProduction.Keys) {
            if ($leaf.Value.IndexOf($marker, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $found += "$($leaf.Key) ($($NonProduction[$marker]))" }
        }
    }
    Check ($found.Count -eq 0) "$f names no DEV or STAGING server$(if ($found) { ': ' + ($found -join ', ') })"
    foreach ($leaf in $leaves | Where-Object { $_.Key -match $AddressKeyPattern }) {
        # An address with a user name and password in it is never printed.
        if ($leaf.Value -match '//[^/@\s]+:[^/@\s]+@') { Fail "$f`: $($leaf.Key) holds a user name and password: remove them"; continue }
        $addresses += '  ' + ("$f $($leaf.Key)").PadRight(56) + $(if ($leaf.Value) { $leaf.Value } else { '(empty)' })
    }
}

Write-Host '5. Addresses in the settings files: compare them with the production values'
$addresses | ForEach-Object { Write-Host $_ }

Write-Host '6. Project-specific checks'
Test-ProjectSpecific $Package

Write-Host ''
if ($script:problems -eq 0) {
    Write-Host 'Package check: all OK' -ForegroundColor Green
    exit 0
}
Write-Host "Package check: $($script:problems) thing(s) to fix" -ForegroundColor Red
exit 1
````

<!-- kit-file: templates/Clear-SettingsSecrets.ps1 -->
````powershell
<#
.SYNOPSIS
    Writes a copy of an appsettings.json with the listed secrets left blank. Each project that imports
    PublishSettingsWithoutSecrets.targets runs it when publishing, so the files that reach the servers carry no
    passwords. From the Deployment Guide Kit.

.DESCRIPTION
    Called by the PublishSettingsWithoutSecrets target on every publish route (Visual Studio Web Deploy, folder
    publish, dotnet publish). The source file - the repository's appsettings.json - is only read; it keeps its values
    for local runs.

    Each -Keys entry is "Section:Key", for example "PartnerApi:Password". Its value becomes "" in the copy; the rest
    of the file, formatting included, stays as it is. On the servers the applications get the real values from the
    server's own secrets: app-pool environment variables (Section__Key) or a locked secrets file for scheduled jobs.

    Stops with exit code 1, and the publish with it, when:
      - a listed key isn't in the file, for example after a rename: update the project's PublishSecretKeys;
      - any other non-empty Password, ClientSecret or ApiKey value, or a connection string with Password= or Pwd=,
        is left in the copy;
      - the copy isn't valid JSON.
    Prints key names only, never values.

.EXAMPLE
    .\Scripts\Clear-SettingsSecrets.ps1 -Source .\PORTAL\appsettings.json -Destination "$env:TEMP\appsettings.json" -Keys 'ConnectionStrings:ExampleDb;PartnerApi:Password'
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Source,
    [Parameter(Mandatory)][string]$Destination,
    # Semicolon-separated "Section:Key" names. Empty = the file is only checked.
    [string]$Keys = ''
)
$ErrorActionPreference = 'Stop'

# A JSON string literal, escapes included.
$jsonString = '"(?:[^"\\]|\\.)*"'

function Get-LineNumber([string]$Text, [int]$Index) {
    return ($Text.Substring(0, $Index) -split "`n").Count
}

try {
    if (-not (Test-Path -LiteralPath $Source -PathType Leaf)) { throw "${Source} not found." }
    $bytes = [IO.File]::ReadAllBytes($Source)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    $text = [Text.Encoding]::UTF8.GetString($bytes)
    if ($hasBom) { $text = $text.Substring(1) }

    # Blank each listed value inside its own section. Only flat sections (no nested objects) are supported, which
    # covers ConnectionStrings and the usual "Api": { "BaseUrl", "Username", "Password" } sections.
    $cleared = New-Object System.Collections.Generic.List[string]
    foreach ($entry in @($Keys -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })) {
        $parts = @($entry -split ':')
        if ($parts.Count -ne 2 -or -not $parts[0] -or -not $parts[1]) { throw "'${entry}' is not a Section:Key name." }
        $section = $parts[0]
        $key = $parts[1]

        $sectionPattern = '"' + [regex]::Escape($section) + '"\s*:\s*\{(?<body>[^{}]*)\}'
        $sectionMatches = [regex]::Matches($text, $sectionPattern, 'IgnoreCase')
        if ($sectionMatches.Count -eq 0) { throw "Section '${section}' (for ${entry}) is not in ${Source}, or it holds nested objects." }
        if ($sectionMatches.Count -gt 1) { throw "Section '${section}' appears more than once in ${Source}." }
        $body = $sectionMatches[0].Groups['body']

        $keyPattern = '(?<name>"' + [regex]::Escape($key) + '"\s*:\s*)' + $jsonString
        $keyMatches = [regex]::Matches($body.Value, $keyPattern, 'IgnoreCase')
        if ($keyMatches.Count -ne 1) {
            throw "${entry} is in ${Source} $($keyMatches.Count) times instead of once. If it was renamed, update the project's PublishSecretKeys."
        }
        $match = $keyMatches[0]
        $start = $body.Index + $match.Index
        $text = $text.Substring(0, $start) + $match.Groups['name'].Value + '""' + $text.Substring($start + $match.Length)
        $cleared.Add($entry)
    }

    # Safety net: nothing that looks like a password may be left, listed or not.
    $leftovers = New-Object System.Collections.Generic.List[string]
    foreach ($m in [regex]::Matches($text, '"(?<key>Password|ClientSecret|ApiKey)"\s*:\s*"(?<value>(?:[^"\\]|\\.)*)"', 'IgnoreCase')) {
        if ($m.Groups['value'].Value.Trim()) { $leftovers.Add("$($m.Groups['key'].Value) (line $(Get-LineNumber $text $m.Index))") }
    }
    foreach ($m in [regex]::Matches($text, '"(?<key>[^"\\]+)"\s*:\s*"(?<value>(?:[^"\\]|\\.)*)"')) {
        if ($m.Groups['value'].Value -match '(?i)(?:^|;)\s*(?:Password|Pwd)\s*=\s*[^;\s]') {
            $leftovers.Add("$($m.Groups['key'].Value) (line $(Get-LineNumber $text $m.Index))")
        }
    }
    if ($leftovers.Count -gt 0) {
        throw "Passwords would still be published from ${Source}: $($leftovers -join ', '). Add them to the project's PublishSecretKeys."
    }

    # The message of a JSON parse error can quote the file, so it isn't shown.
    try { $null = $text | ConvertFrom-Json }
    catch { throw "The copy of ${Source} is not valid JSON (comments and trailing commas aren't supported here)." }

    $folder = Split-Path -Parent $Destination
    if ($folder -and -not (Test-Path -LiteralPath $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
    [IO.File]::WriteAllText($Destination, $text, (New-Object System.Text.UTF8Encoding($hasBom)))

    $summary = if ($cleared.Count -gt 0) { "$($cleared.Count) secret value(s) left out: $($cleared -join ', ')" } else { 'no secrets to leave out, checked only' }
    Write-Host "Published appsettings.json from ${Source}: ${summary}."
    exit 0
}
catch {
    Write-Host "Clear-SettingsSecrets: error: $($_.Exception.Message)"
    exit 1
}
````

<!-- kit-file: templates/db-post-restore.template.sql -->
````sql
/*
TEMPLATE from the Deployment Guide Kit - post-restore script for a NEW system whose production database starts as a
restored copy of STAGING. Save it as Database Scripts\Production\01_<DATABASE>_check_and_clear_test_data.sql and
change the parts marked ADAPT. Keep: this header (what it checks, removes and keeps), checks that stop with
"Nothing was changed.", SET XACT_ABORT ON, one transaction, @DryRun, and the end message that the guide quotes.
The text below is for the kit's fictional Example System (database EXAMPLEDB); it runs as it is on that schema.

01 - EXAMPLEDB database, production database server. Run it first, right after EXAMPLEDB.bak (the backup of STAGING)
is restored. Checks the restored copy, then removes STAGING's test data, so production starts with no requests.

CHECKS - if one fails, the script stops and changes nothing:
  * It runs in EXAMPLEDB, a restore of EXAMPLEDB is recorded on this server, and no request was made after the
    latest restore. A request made after the restore may be real, so the script refuses a database that is in use.

REMOVES: every request and its history: all rows of dbo.RequestHistory and dbo.Request.
KEEPS:   all configuration: dbo.Settings and dbo.Category.

All or nothing: any failure rolls everything back. EXAMPLEDB.bak itself is untouched, so the restore can be repeated.
Running the script again right after it changes nothing.
To try it first without changing anything, set @DryRun to 1: it does all the work, shows what it would remove and
rolls it back.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @DryRun BIT = 0;

DECLARE @RestoredAt DATETIME;
DECLARE @Removed TABLE (TableName SYSNAME PRIMARY KEY, RowsRemoved BIGINT NOT NULL);

-- 1. Checks (ADAPT: the database name, and the table whose rows show that the copy is in use) -----------------------
IF DB_NAME() <> N'EXAMPLEDB'
    THROW 50101, 'Run this script in the EXAMPLEDB database. Nothing was changed.', 1;

SELECT TOP (1) @RestoredAt = restore_date
FROM msdb.dbo.restorehistory
WHERE destination_database_name = N'EXAMPLEDB'
ORDER BY restore_date DESC;
IF @RestoredAt IS NULL
    THROW 50102, 'No restore of EXAMPLEDB is recorded on this server. Run this script right after restoring EXAMPLEDB.bak. Nothing was changed.', 1;
IF EXISTS (SELECT 1 FROM dbo.Request WHERE Created >= @RestoredAt)
    THROW 50103, 'A request was made after EXAMPLEDB was restored, so it may be real. This script only clears a freshly restored copy. Nothing was changed.', 1;

-- 2. Remove the test data (ADAPT: child tables first, then their parents) ------------------------------------------
BEGIN TRY
    BEGIN TRANSACTION;

    DELETE FROM dbo.RequestHistory;
    INSERT INTO @Removed (TableName, RowsRemoved) VALUES (N'dbo.RequestHistory', @@ROWCOUNT);
    DELETE FROM dbo.Request;
    INSERT INTO @Removed (TableName, RowsRemoved) VALUES (N'dbo.Request', @@ROWCOUNT);

    -- 3. Prove it (ADAPT): anything left means the script is out of date.
    IF EXISTS (SELECT 1 FROM dbo.Request) OR EXISTS (SELECT 1 FROM dbo.RequestHistory)
        THROW 50110, 'Request rows are still there. Everything was rolled back.', 1;

    SELECT TableName, RowsRemoved, @DryRun AS DryRun FROM @Removed ORDER BY TableName;

    IF @DryRun = 1
    BEGIN
        ROLLBACK TRANSACTION;
        PRINT 'Dry run succeeded. Nothing was changed. Set @DryRun to 0 and run the script again.';
        RETURN;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

PRINT 'Test data removed. Next: 02_EXAMPLEDB_production_settings.sql.';
````

<!-- kit-file: templates/db-release.template.sql -->
````sql
/*
TEMPLATE from the Deployment Guide Kit - release script for an UPDATE of a system already in production. Save it as
Database Scripts\Production\01_<DATABASE>_release_<n>.sql and change the parts marked ADAPT. Keep: this header,
checks that stop with "Nothing was changed." (right database, previous release in place, this release not applied
yet), SET XACT_ABORT ON, one transaction, @DryRun, and the end message that the guide quotes.
A column added here can't be used by name later in the same batch: run statements that use it through
EXEC sys.sp_executesql.
The text below is for the kit's fictional Example System (database EXAMPLEDB); it runs as it is on that schema.

01 - EXAMPLEDB database, production database server: release 2. Run it after the full backup in the guide.
Adds what release 2 needs: the column dbo.Request.PdfDownloadedAt and the setting PdfDownloadEnabled (switched on).

CHECKS - if one fails, the script stops and changes nothing:
  * It runs in EXAMPLEDB.
  * Release 1 is in place: dbo.Request and dbo.Settings exist.
  * Release 2 isn't applied yet. Running the script a second time stops here and changes nothing.

All or nothing: any failure rolls everything back. To try it first without changing anything, set @DryRun to 1: it
does all the work and rolls it back.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @DryRun BIT = 0;

-- 1. Checks (ADAPT) --------------------------------------------------------------------------------------------------
IF DB_NAME() <> N'EXAMPLEDB'
    THROW 50301, 'Run this script in the EXAMPLEDB database. Nothing was changed.', 1;
IF OBJECT_ID(N'dbo.Request', N'U') IS NULL OR OBJECT_ID(N'dbo.Settings', N'U') IS NULL
    THROW 50302, 'EXAMPLEDB is not at release 1: dbo.Request or dbo.Settings is missing. Nothing was changed.', 1;
IF COL_LENGTH(N'dbo.Request', N'PdfDownloadedAt') IS NOT NULL
    THROW 50303, 'Release 2 is already applied. Nothing was changed.', 1;

-- 2. Changes (ADAPT) -------------------------------------------------------------------------------------------------
BEGIN TRY
    BEGIN TRANSACTION;

    ALTER TABLE dbo.Request ADD PdfDownloadedAt DATETIME2(0) NULL;
    INSERT INTO dbo.Settings (Name, Value) VALUES (N'PdfDownloadEnabled', N'1');

    -- 3. Prove it (ADAPT).
    IF COL_LENGTH(N'dbo.Request', N'PdfDownloadedAt') IS NULL
       OR NOT EXISTS (SELECT 1 FROM dbo.Settings WHERE Name = N'PdfDownloadEnabled')
        THROW 50310, 'The release 2 changes are incomplete. Everything was rolled back.', 1;

    IF @DryRun = 1
    BEGIN
        ROLLBACK TRANSACTION;
        PRINT 'Dry run succeeded. Nothing was changed. Set @DryRun to 0 and run the script again.';
        RETURN;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

PRINT 'Release 2 changes applied.';
````

<!-- kit-file: templates/db-settings.template.sql -->
````sql
/*
TEMPLATE from the Deployment Guide Kit - production settings script. Save it as
Database Scripts\Production\02_<DATABASE>_production_settings.sql and change the parts marked ADAPT. Keep: one
<placeholder> per value the DBA fills in (the guide's Attachment B.2 names each one), the check that refuses any value
still holding < or >, checks that stop with "Nothing was changed.", and the end message that the guide quotes.
Never put a password here: passwords stay on the servers (app-pool environment variables, locked secrets files).
The text below is for the kit's fictional Example System (database EXAMPLEDB); it runs as it is on that schema.

02 - EXAMPLEDB database, production database server. Run it after 01.

Replaces the STAGING values that came with the backup with the production ones, in dbo.Settings. These are the values
in Attachment B.2 of the deployment guide. Leaves e-mail in test mode: every e-mail goes to EmailTestAddress until
the guide's go-live step sets EmailTestMode to 0.

BEFORE RUNNING: fill in every value in section 1. The script stops, and changes nothing, while a value still has its
<placeholder> or isn't valid. Running it again with the same values changes nothing.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

-- 1. Production values: fill these in (ADAPT) ----------------------------------------------------------------------
DECLARE
    -- Address of the production portal (already filled in).
    @PortalAddress    NVARCHAR(200) = N'https://exampleportal.example.com',
    -- The test mailbox: it gets every e-mail until go-live.
    @EmailTestAddress NVARCHAR(200) = N'<test mailbox>',
    -- The support number shown on the portal (business team).
    @SupportPhone     NVARCHAR(50)  = N'<support phone number>';

DECLARE @Problems NVARCHAR(MAX), @Message NVARCHAR(2048);
DECLARE @Values TABLE (Name NVARCHAR(100) PRIMARY KEY, Value NVARCHAR(MAX) NULL, Kind VARCHAR(20) NOT NULL);
INSERT INTO @Values (Name, Value, Kind) VALUES
    (N'PortalAddress', @PortalAddress, 'url'),
    (N'EmailTestAddress', @EmailTestAddress, 'email'),
    (N'SupportPhone', @SupportPhone, 'text'),
    (N'EmailTestMode', N'1', 'text');   -- test mode until go-live

-- 2. Checks ----------------------------------------------------------------------------------------------------------
IF DB_NAME() <> N'EXAMPLEDB'
    THROW 50201, 'Run this script in the EXAMPLEDB database. Nothing was changed.', 1;

SELECT @Problems = STRING_AGG(CONVERT(NVARCHAR(MAX), Name), N', ') WITHIN GROUP (ORDER BY Name)
FROM @Values
WHERE Value IS NULL OR LTRIM(RTRIM(Value)) = N'' OR Value LIKE N'%[<>]%'
   OR (Kind = 'url' AND Value NOT LIKE N'https://_%')
   OR (Kind = 'email' AND (Value NOT LIKE N'%_@_%._%' OR Value LIKE N'%[ ;,]%'));
IF @Problems IS NOT NULL
BEGIN
    SET @Message = N'Fill in a valid value for: ' + @Problems + N'. Nothing was changed.';
    THROW 50202, @Message, 1;
END;

SELECT @Problems = STRING_AGG(CONVERT(NVARCHAR(MAX), v.Name), N', ') WITHIN GROUP (ORDER BY v.Name)
FROM @Values AS v
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings AS s WHERE s.Name = v.Name);
IF @Problems IS NOT NULL
BEGIN
    SET @Message = N'These settings are missing from dbo.Settings: ' + @Problems + N'. Restore a newer STAGING backup. Nothing was changed.';
    THROW 50203, @Message, 1;
END;

-- 3. Set the values -------------------------------------------------------------------------------------------------
BEGIN TRANSACTION;
UPDATE s
SET s.Value = v.Value
FROM dbo.Settings AS s
JOIN @Values AS v ON v.Name = s.Name
WHERE s.Value IS NULL OR s.Value <> v.Value;
COMMIT TRANSACTION;

PRINT 'Production values set. Next: take a full backup of EXAMPLEDB.';
````

<!-- kit-file: templates/PACKAGE-INFO.template.txt -->
````text
<Project> - production deployment package
Prepared by:     <your name>
Prepared on:     <date and time>
Revision:        <SVN revision or git commit, from step N>
Database backup: <DATABASE>_for_PRODUCTION_<yyyymmdd>.bak from STAGING (<STAGING database server>), finished <date and time>
Release:         <release name>
Guide:           Production Deployment Guide, version <n.n>
Settings files:  production addresses; passwords blank (set on the server, guide steps <a> to <b>)
````

<!-- kit-file: templates/PublishSettingsWithoutSecrets.targets -->
````xml
<Project>
  <!--
    PublishSettingsWithoutSecrets.targets - from the Deployment Guide Kit. Put it in the repository's Scripts folder,
    next to Clear-SettingsSecrets.ps1, and import it in every project that publishes an appsettings.json:

      <PropertyGroup>
        <PublishSecretKeys>ConnectionStrings:ExampleDb;PartnerApi:Password</PublishSecretKeys>
      </PropertyGroup>
      <Import Project="..\Scripts\PublishSettingsWithoutSecrets.targets" />

    It is opt-in, per publish: only a publish with -p:PublishWithoutSecrets=true (the production publish block) ships
    a copy of appsettings.json with the PublishSecretKeys values blank, made by Clear-SettingsSecrets.ps1. Every other
    publish (DEV and STAGING profiles, which may still read their passwords from the published file) is unchanged.
    Once every environment gets its secrets from the server, it can apply to every publish:
    <PublishWithoutSecrets>true</PublishWithoutSecrets> in the project file.
    On the production server the secrets come from the server itself (app-pool environment variables for sites, a
    locked secrets file for jobs). The project's own appsettings.json keeps its values for local runs.

    PublishSecretKeys: semicolon-separated Section:Key names. Empty = the copy is only checked for leftover passwords.
    A listed key that isn't in the file stops the publish, and so does any other password left in the copy.
    Limits: appsettings.json only (keep secrets out of appsettings.<Environment>.json files that get published);
    plain JSON without comments or trailing commas; secrets in flat sections ("Section": { "Key": "..." }).
  -->
  <PropertyGroup>
    <_ClearSettingsSecretsScript>$(MSBuildThisFileDirectory)Clear-SettingsSecrets.ps1</_ClearSettingsSecretsScript>
  </PropertyGroup>

  <Target Name="PublishSettingsWithoutSecrets" AfterTargets="ComputeResolvedFilesToPublishList" Condition="'$(PublishWithoutSecrets)' == 'true'">
    <ItemGroup>
      <_SettingsWithSecrets Include="@(ResolvedFileToPublish)" Condition="'%(ResolvedFileToPublish.RelativePath)' == 'appsettings.json'" />
    </ItemGroup>
    <Error Condition="'@(_SettingsWithSecrets)' == ''" Text="appsettings.json is not in the publish output, so its passwords can't be left out." />

    <PropertyGroup>
      <_SettingsWithoutSecrets>$([MSBuild]::NormalizePath('$(MSBuildProjectDirectory)', '$(IntermediateOutputPath)', 'publish-settings', 'appsettings.json'))</_SettingsWithoutSecrets>
      <!-- Windows PowerShell drops an empty "" argument, so -Keys is passed only when there are keys. -->
      <_PublishSecretKeysArgument Condition="'$(PublishSecretKeys)' != ''">-Keys &quot;$(PublishSecretKeys)&quot;</_PublishSecretKeysArgument>
    </PropertyGroup>

    <Exec Command="powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File &quot;$(_ClearSettingsSecretsScript)&quot; -Source &quot;@(_SettingsWithSecrets->'%(FullPath)')&quot; -Destination &quot;$(_SettingsWithoutSecrets)&quot; $(_PublishSecretKeysArgument)" />

    <ItemGroup>
      <ResolvedFileToPublish Remove="@(_SettingsWithSecrets)" />
      <ResolvedFileToPublish Include="$(_SettingsWithoutSecrets)" RelativePath="appsettings.json" CopyToPublishDirectory="Always" />
    </ItemGroup>
  </Target>
</Project>
````

<!-- kit-file: templates/scripts-README.template.md -->
````markdown
# Production scripts of Example System

<!-- TEMPLATE from the Deployment Guide Kit, filled in for its fictional Example System. Save it as README.md next
     to the production scripts (it travels in the package's SCRIPTS folder) and replace the content. -->

Run these scripts in this order, as the production deployment guide says. Each one is all-or-nothing and can be run
again: a script that stops with a message ending in "Nothing was changed." changed nothing; do what the message says,
then run it again.

| Script | Run it in | What it does | It ends with |
|---|---|---|---|
| `01_EXAMPLEDB_check_and_clear_test_data.sql` | EXAMPLEDB, on the production database server, right after the restore | Checks the restored STAGING copy, then removes its requests | `Test data removed.` |
| `02_EXAMPLEDB_production_settings.sql` | EXAMPLEDB, after 01 | Sets the production values; fill in its section 1 first | `Production values set.` |

## Trying a script first

A script with `DECLARE @DryRun BIT = 0;` near the top can be tried: set it to `1` and run it. It does all its work,
shows what it would change, rolls everything back and ends with `Dry run succeeded. Nothing was changed.` Then set it
back to `0` and run it for real.

## For developers

- Keep every script all-or-nothing (`SET XACT_ABORT ON`, one transaction) and safe to run twice.
- Each check that stops a script ends its message with "Nothing was changed."
- The deployment guide quotes each end message. If you change one, rebuild the guide and run Verify-Docs.ps1.
- When a newer database script must be in the restored copy, add a check for it to 01, so an old backup is refused.
- This folder holds the scripts of one release only: the publish block copies all of it into the package, and the
  package check compares the package with it. Start a new folder for the next release.
````

<!-- kit-file: templates/Test-CheckPackage.template.ps1 -->
````powershell
# Test-CheckPackage.template.ps1 - TEMPLATE from the Deployment Guide Kit: tests the project's package check script
# before anyone relies on it. It copies a good package (or builds the kit's Example System mock), runs the check and
# expects "Package check: all OK", then breaks one thing at a time and expects the named FIX line. The fake secret it
# plants must never appear in the check's output. Each change is undone before the next.
#
# Adapt the CASES section to the project, then run it with a package that passes:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\Test-CheckPackage.ps1 -Check "$repo\Scripts\Check-<Project>Package.ps1" -GoodPackage <scratch package>
# A good scratch package: the publish block's output, plus stand-ins for what the later preparation steps add (a
# filled-in PACKAGE-INFO.txt, non-empty files with the guide's and the backup's names, production-like addresses).
# Without -GoodPackage it builds the Example System mock package and repository (the kit's own test).
# It works on a copy in -Work (a folder it creates and always deletes; an existing one only if it carries its marker
# file). Database backups (*.bak) are never copied there: small stand-ins take their place.
param(
    [Parameter(Mandatory)][string]$Check,
    [string]$GoodPackage = '',
    [string]$Repo = '',
    [string]$Work = (Join-Path $env:TEMP 'check-package-test'),
    [string]$MockOnly = ''   # the kit's own test: write the Example System mock to <folder>\pkg and <folder>\repo, then stop
)
$ErrorActionPreference = 'Stop'
$pass = 0; $fail = 0
function Note([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++; Write-Host "  ok    $Name" } else { $script:fail++; Write-Host "  FAIL  $Name" -ForegroundColor Red } }

$marker = Join-Path $Work '.check-package-test'
if (Test-Path -LiteralPath $Work) {
    if (-not (Test-Path -LiteralPath $marker)) { throw "$Work exists and isn't a folder this test made. Pass another -Work." }
    Remove-Item -LiteralPath $Work -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $Work | Out-Null
Set-Content -LiteralPath $marker -Value 'made by Test-CheckPackage' -Encoding ASCII
$pkg = Join-Path $Work 'pkg'

# ==================================== CASES: adapt to the project ====================================
$Secret = 'FakeSecret-7Q!x'
# Settings changes (Section:Key = value; $null removes the key), each with the FIX line it must cause.
$JsonCases = @(
    @{ Name = 'a password filled in'; File = 'PORTAL\appsettings.json'; Values = @{ 'PartnerApi:Password' = $Secret }; Expect = 'FIX   PORTAL\appsettings.json has its secrets blank: fill-in found in PartnerApi:Password' },
    @{ Name = 'a connection string filled in'; File = 'ADMIN\appsettings.json'; Values = @{ 'ConnectionStrings:ExampleDb' = "Server=prod;Password=$Secret" }; Expect = 'FIX   ADMIN\appsettings.json has its secrets blank: fill-in found in ConnectionStrings:ExampleDb' },
    @{ Name = 'a placeholder left'; File = 'NIGHTLYSYNC\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = '<Partner API address>' }; Expect = 'FIX   NIGHTLYSYNC\appsettings.json has no placeholders left: PartnerApi:BaseUrl' },
    @{ Name = 'a STAGING address left'; File = 'PORTAL\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = 'https://staging-partner.example.com' }; Expect = 'FIX   PORTAL\appsettings.json names no DEV or STAGING server: PartnerApi:BaseUrl (a STAGING address)' },
    @{ Name = 'an address with a password in it'; File = 'NIGHTLYSYNC\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = "https://sync:$Secret@partner-api.example.com" }; Expect = 'FIX   NIGHTLYSYNC\appsettings.json: PartnerApi:BaseUrl holds a user name and password: remove them' }
)
# File changes: Content writes the file at Path (replacing one that is there); Content = $null deletes it.
# (Don't name hashtable keys Add or Remove: $case.Add would return the hashtable's own method.)
$FileCases = @(
    @{ Name = 'a Development settings file'; Path = 'PORTAL\appsettings.Development.json'; Content = '{}'; Expect = 'FIX   no appsettings.Development.json (1 found)' },
    @{ Name = 'a STAGING settings file'; Path = 'ADMIN\appsettings.Staging.json'; Content = '{}'; Expect = 'FIX   no appsettings.Staging.json (1 found)' },
    @{ Name = 'a secret in another settings file'; Path = 'PORTAL\appsettings.Production.json'; Content = '{ "PartnerApi": { "Password": "' + $Secret + '" } }'; Expect = 'FIX   PORTAL\appsettings.Production.json has its secrets blank: fill-in found in PartnerApi:Password' },
    @{ Name = 'PACKAGE-INFO.txt not filled in'; Path = 'PACKAGE-INFO.txt'; Content = 'Prepared by: <your name>'; Expect = 'FIX   PACKAGE-INFO.txt is filled in' },
    @{ Name = 'a script changed'; Path = 'SCRIPTS\01_EXAMPLEDB_check_and_clear_test_data.sql'; Content = '-- changed'; Expect = 'FIX   SCRIPTS\01_EXAMPLEDB_check_and_clear_test_data.sql' },
    @{ Name = 'an extra script'; Path = 'SCRIPTS\99_extra.sql'; Content = '-- extra'; Expect = "FIX   SCRIPTS has no files that aren't in Database Scripts\Production: 99_extra.sql" },
    @{ Name = 'a build for another framework'; Path = 'PORTAL\ExamplePortal.deps.json'; Content = '{ "runtimeTarget": { "name": ".NETCoreApp,Version=v6.0" } }'; Expect = 'FIX   PORTAL\ExamplePortal.deps.json targets .NETCoreApp,Version=v8.0' },
    @{ Name = 'a settings file that is not JSON'; Path = 'ADMIN\appsettings.json'; Content = '{ "AzureAd": { "ClientSecret": "", } '; Expect = 'FIX   ADMIN\appsettings.json is valid JSON' },
    @{ Name = 'a required file missing'; Path = 'NIGHTLYSYNC\NightlySync.exe'; Content = $null; Expect = 'FIX   NIGHTLYSYNC\NightlySync.exe' },
    @{ Name = 'no uploads'; Path = 'ADMIN\Uploads\logo.png'; Content = $null; Expect = 'FIX   ADMIN\Uploads has files (0)' }
)

# The kit's Example System mock: a package that passes, and the repository folder it is compared with.
function New-MockPackage([string]$Pkg, [string]$MockRepo) {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $scripts = Join-Path $MockRepo 'Database Scripts\Production'
    New-Item -ItemType Directory -Force -Path $scripts | Out-Null
    [IO.File]::WriteAllText("$scripts\01_EXAMPLEDB_check_and_clear_test_data.sql", "-- 01`r`nPRINT 'Test data removed.';`r`n", $utf8)
    [IO.File]::WriteAllText("$scripts\02_EXAMPLEDB_production_settings.sql", "-- 02`r`nPRINT 'Production values set.';`r`n", $utf8)
    foreach ($d in 'DATABASE', 'SCRIPTS', 'PORTAL', 'ADMIN\Uploads', 'NIGHTLYSYNC') { New-Item -ItemType Directory -Force -Path (Join-Path $Pkg $d) | Out-Null }
    Copy-Item "$scripts\*" (Join-Path $Pkg 'SCRIPTS')
    [IO.File]::WriteAllText("$Pkg\PACKAGE-INFO.txt", "Example System - production deployment package`r`nPrepared by:     Test`r`n", $utf8)
    foreach ($f in '2026-12-01-production-deployment-guide.docx', '2026-12-01-production-deployment-guide.pdf', 'DATABASE\EXAMPLEDB.bak',
                   'PORTAL\ExamplePortal.dll', 'ADMIN\ExampleAdmin.dll', 'NIGHTLYSYNC\NightlySync.exe', 'ADMIN\Uploads\logo.png') {
        [IO.File]::WriteAllBytes((Join-Path $Pkg $f), [byte[]](1..64))
    }
    foreach ($f in 'PORTAL\web.config', 'ADMIN\web.config') { [IO.File]::WriteAllText((Join-Path $Pkg $f), '<configuration />', $utf8) }
    $deps = '{ "runtimeTarget": { "name": ".NETCoreApp,Version=v8.0" } }'
    foreach ($f in 'PORTAL\ExamplePortal.deps.json', 'ADMIN\ExampleAdmin.deps.json', 'NIGHTLYSYNC\NightlySync.deps.json') { [IO.File]::WriteAllText((Join-Path $Pkg $f), $deps, $utf8) }
    [IO.File]::WriteAllText("$Pkg\PORTAL\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "PartnerApi": { "BaseUrl": "https://partner-api.example.com", "Username": "exampleportal", "Password": "" } }', $utf8)
    [IO.File]::WriteAllText("$Pkg\ADMIN\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "AzureAd": { "Instance": "https://login.microsoftonline.com/", "ClientId": "11111111-2222-3333-4444-555555555555", "ClientSecret": "" } }', $utf8)
    [IO.File]::WriteAllText("$Pkg\NIGHTLYSYNC\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "PartnerApi": { "BaseUrl": "https://partner-api.example.com", "Password": "" } }', $utf8)
}
# ============================================= END OF CASES =============================================

if ($MockOnly) {
    New-MockPackage (Join-Path $MockOnly 'pkg') (Join-Path $MockOnly 'repo')
    Remove-Item -LiteralPath $Work -Recurse -Force
    Write-Host "Mock package written to $MockOnly"
    exit 0
}

# Everything below runs in try/finally: the scratch copy in -Work is deleted even when a test throws.
try {
if ($GoodPackage) {
    # Database backups are not copied (they can hold real data): a small stand-in with the same name takes their place.
    $source = (Resolve-Path -LiteralPath $GoodPackage).Path.TrimEnd('\')
    & robocopy $source $pkg /E /XF *.bak /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying $source failed (robocopy exit code $LASTEXITCODE)." }
    $baks = @(Get-ChildItem -LiteralPath $source -Recurse -File -Filter *.bak)
    # The path below the package, by path segments: FullName can be the long form of a short (8.3) $source.
    $depth = @($source -split '\\').Count
    foreach ($bak in $baks) {
        $relative = (@($bak.FullName -split '\\') | Select-Object -Skip $depth) -join '\'
        [IO.File]::WriteAllBytes((Join-Path $pkg $relative), [byte[]](1..64))
    }
    Write-Host "  ($($baks.Count) database backup(s) replaced by stand-ins)"
} else {
    $Repo = Join-Path $Work 'repo'
    New-MockPackage $pkg $Repo
}

function Invoke-Check([string]$Folder = $pkg) {
    $checkArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $Check, '-Package', $Folder)
    if ($Repo) { $checkArgs += @('-Repo', $Repo) }
    $out = & powershell.exe @checkArgs *>&1 | Out-String
    return [pscustomobject]@{ Code = $LASTEXITCODE; Text = $out }
}
function Set-Json([string]$File, [hashtable]$Values) {
    $json = Get-Content -Raw -Encoding UTF8 -LiteralPath $File | ConvertFrom-Json
    foreach ($key in $Values.Keys) {
        $parts = $key -split ':'
        $node = $json
        for ($i = 0; $i -lt $parts.Count - 1; $i++) { $node = $node.($parts[$i]) }
        $last = $parts[-1]
        if ($null -eq $Values[$key]) { $node.PSObject.Properties.Remove($last) }
        elseif ($node.PSObject.Properties[$last]) { $node.$last = $Values[$key] }
        else { $node | Add-Member -NotePropertyName $last -NotePropertyValue $Values[$key] }
    }
    [IO.File]::WriteAllText($File, ($json | ConvertTo-Json -Depth 20), (New-Object System.Text.UTF8Encoding($false)))
}

$first = Invoke-Check
Note ($first.Code -eq 0 -and $first.Text.Contains('Package check: all OK')) "good package: all OK (exit $($first.Code))"
if ($first.Code -ne 0) { Write-Host ($first.Text -split "`r?`n" | Where-Object { $_ -match 'FIX' } | Out-String) }

foreach ($c in $JsonCases) {
    $file = Join-Path $pkg $c.File
    $backup = [IO.File]::ReadAllBytes($file)
    try {
        Set-Json $file $c.Values
        $r = Invoke-Check
        Note ($r.Code -eq 1 -and $r.Text.Contains($c.Expect) -and -not $r.Text.Contains($Secret)) "$($c.Name) -> $($c.Expect)"
    } finally { [IO.File]::WriteAllBytes($file, $backup) }
}
foreach ($c in $FileCases) {
    $file = Join-Path $pkg $c['Path']
    $backup = if (Test-Path -LiteralPath $file) { [IO.File]::ReadAllBytes($file) } else { $null }
    try {
        if ($null -ne $c['Content']) { [IO.File]::WriteAllText($file, $c['Content']) } else { Remove-Item -LiteralPath $file -Force }
        $r = Invoke-Check
        Note ($r.Code -eq 1 -and $r.Text.Contains($c.Expect) -and -not $r.Text.Contains($Secret)) "$($c.Name) -> $($c.Expect)"
    } finally {
        if ($null -ne $backup) { [IO.File]::WriteAllBytes($file, $backup) } elseif (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    }
}

$emptyFolder = Join-Path $Work 'empty'
New-Item -ItemType Directory -Force -Path $emptyFolder | Out-Null
$r = Invoke-Check $emptyFolder
Note ($r.Code -eq 1 -and $r.Text.Contains('FIX   folder SCRIPTS') -and $r.Text.Contains('thing(s) to fix')) 'empty package folder -> FIX lines, exit 1'
$r = Invoke-Check (Join-Path $Work 'missing')
Note ($r.Code -eq 1 -and $r.Text.Contains('The package folder does not exist.')) 'missing package folder -> exit 1'

$last = Invoke-Check
Note ($last.Code -eq 0) 'every change undone: all OK again'
Write-Host "passed $pass, failed $fail"
}
finally {
    Remove-Item -LiteralPath $Work -Recurse -Force -ErrorAction SilentlyContinue
}
if ($fail -gt 0) { exit 1 }
````

<!-- kit-file: examples/build-guide.example.js -->
````js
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
````

<!-- kit-file: examples/build-prep.example.js -->
````js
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
````

<!-- kit-file: examples/dev-settings.example.json -->
````json
{
  "ConnectionStrings": {
    "ExampleDb": "Server=devsql.example.com;Database=EXAMPLEDB;User ID=example_app_dev;Password=Fake-Dev-Password-123;TrustServerCertificate=True"
  },
  "PartnerApi": {
    "BaseUrl": "https://dev-partner-api.example.com",
    "Username": "exampleportal-dev",
    "Password": "Fake-Partner-Password-456"
  },
  "AzureAd": {
    "ClientId": "11111111-2222-3333-4444-555555555555",
    "ClientSecret": "Fake-Client-Secret-789"
  }
}
````

<!-- kit-file: examples/publish-block.example.ps1 -->
````powershell
$repo = 'C:\Source\EXAMPLESYSTEM'
$pkg = 'D:\Packages\EXAMPLESYSTEM'
dotnet publish "$repo\PORTAL\PORTAL.csproj" -c Release -p:PublishWithoutSecrets=true -o "$pkg\PORTAL"
dotnet publish "$repo\ADMIN\ADMIN.csproj" -c Release -p:PublishWithoutSecrets=true -o "$pkg\ADMIN"
dotnet publish "$repo\NIGHTLYSYNC\NIGHTLYSYNC.csproj" -c Release -p:PublishWithoutSecrets=true -p:SelfContained=false -o "$pkg\NIGHTLYSYNC"
New-Item -ItemType Directory -Force -Path "$pkg\SCRIPTS" | Out-Null
Copy-Item "$repo\Database Scripts\Production\*" "$pkg\SCRIPTS\"
````

<!-- kit-file: examples/verify.config.example.psd1 -->
````powershell
# verify.config.example.psd1 - EXAMPLE configuration of kit\Verify-Docs.ps1 for the fictional Example System
# (new-system release). Copy it next to the project's build scripts as verify.config.psd1 and replace the entries.
# Source paths are relative to Root, which is relative to this file (for a project: usually the repository root).
@{
    Root = '..'

    # Each text must be in the document (In = 'guide', 'prep' or 'both') AND in one of the source files.
    # Quote every end message, check line and name the documents show from code. For a message the code builds at
    # run time, quote the part that is written out in the source.
    Quotes = @(
        @{ In = 'guide'; Text = 'Dry run succeeded. Nothing was changed.'; Sources = @('templates\db-post-restore.template.sql') }
        @{ In = 'guide'; Text = 'Test data removed.'; Sources = @('templates\db-post-restore.template.sql') }
        @{ In = 'guide'; Text = 'Production values set.'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'guide'; Text = '@EmailTestAddress'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'guide'; Text = '@SupportPhone'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'prep'; Text = 'secret value(s) left out'; Sources = @('templates\Clear-SettingsSecrets.ps1') }
        @{ In = 'prep'; Text = 'Package check: all OK'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'has its secrets blank'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'has no placeholders left'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'names no DEV or STAGING server'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'is valid JSON'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'appsettings.Development.json'; Sources = @('templates\Check-Package.template.ps1') }
    )

    # A code box that must equal its tested file, line for line.
    CodeBoxes = @(
        @{ In = 'prep'; File = 'examples\publish-block.example.ps1' }
    )

    # The version on the cover and in the header ("<header name>  .  Version <n>"), and the date on both covers.
    Versions = @{ Guide = '1.0'; Prep = '1.0'; Date = '1 December 2026'; GuideHeader = 'Production Deployment Guide'; PrepHeader = 'Production Package Preparation' }

    # Patterns (regular expressions) that must not appear.
    Forbidden = @(
        @{ In = 'both'; Pattern = '(?i)staging-|dev-|localhost'; Why = 'DEV or STAGING host names' }
        @{ In = 'both'; Pattern = '\{\{|\}\}'; Why = 'kit markup left unconverted' }
    )

    # Settings files with the real (DEV or STAGING) secrets, usually the repository's appsettings.json files: none of
    # their values may appear in the documents. Keys are Section:Key, with * allowed in the key part. Connection
    # strings contribute their Password and User ID. The values are compared, never printed.
    # (The example's file holds fake values.)
    SecretFiles = @(
        @{ File = 'examples\dev-settings.example.json'; Keys = @('ConnectionStrings:*', 'PartnerApi:Username', 'PartnerApi:Password', 'AzureAd:ClientSecret') }
    )
}
````
