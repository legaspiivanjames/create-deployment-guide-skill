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
