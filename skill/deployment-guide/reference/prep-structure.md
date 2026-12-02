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
