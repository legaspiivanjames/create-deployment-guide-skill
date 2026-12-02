# Deployment Guide Kit: how to use it

In your own project, Claude Code prepares a production deployment in the "Deployment Guide" template format:

- **Deployment files** in your repository: database scripts with guards and a dry run, a package check script, and
  publishing that leaves the passwords out.
- **A package-preparation document** (Word and PDF): the developer's checklist for building the package.
- **A production deployment guide** (Word and PDF) in the template, sections I to VIII.

The two documents look exactly like the samples in `style-sample\`. The kit handles a new system as well as an update
of a system already in production. Its steps are written for .NET, IIS and SQL Server; for other stacks Claude adapts
them.

## What you need

| | For |
|---|---|
| Claude Code, started in your project's folder | Everything |
| Node.js 18 or later, with access to npm | Building the Word documents (the packages go to `%LOCALAPPDATA%\deployment-guide-kit`, not your repository) |
| Microsoft Word | Filling in the Contents and saving the PDF (without Word, you do these two by hand) |
| Your project's .NET SDK | Publishing |
| TortoiseSVN (with SubWCRev) or git | The revision recorded in the package |
| SQL Server Express LocalDB (optional) | Testing the database scripts without touching a server |

## Your organization's defaults

`skill\deployment-guide\reference\company-defaults.md` holds the values your deployment documents share: the package
server and its folder, the preparer's local package folder, the production install folders, and the names of the
business, application and infrastructure teams. Fill it in once; values left in `<angle brackets>` are asked for each
time.

## Two ways to run it

**A. As a skill (recommended)**

1. Copy the folder `skill\deployment-guide` to `%USERPROFILE%\.claude\skills\deployment-guide` to have it in all
   your projects, or to `<your repository>\.claude\skills\deployment-guide` for one project (commit it to share it
   with the team).
2. Start Claude Code in your project and type `/deployment-guide`, or just ask, for example "Prepare the production
   deployment guide for release 2".

**B. As one prompt file**

1. Copy `deployment-guide-prompt.md` anywhere on your PC.
2. Start Claude Code in your project and say: "Follow the instructions in `C:\<folder>\deployment-guide-prompt.md`".
   It writes the kit's files into `%LOCALAPPDATA%\deployment-guide-kit\kit`, then works as in A. (To use your
   organization's defaults this way, fill in `reference\company-defaults.md` there after the first run.)

## What happens

1. Claude reads your repository, without changing anything, and shows what it found: the components, settings,
   database scripts, jobs and external systems.
2. It asks one round of questions, pre-filled from `company-defaults.md`: the package server and folders, the install
   folders, how the passwords reach the server, who owns what. Confirm or change each one.
3. It shows its plan and waits until you answer "approve".
4. It writes and tests the deployment files, builds both documents (Word runs in the background and leaves your own
   Word windows alone), checks every quoted message and step number, and tells you what is left for you.

## What it won't do

- Run queries or change anything on a server: you get the SQL to run yourself.
- Copy anything to or from a server, or commit: you get the list.
- Put a password in a document, the package or the chat.

## Afterwards

The documents' build scripts stay in your repository, in `<docs folder>\build\`. For a new version of the documents,
ask Claude to update the deployment guide: it changes the build script, raises the version and rebuilds.

## What's in this folder

| Path | What it is |
|---|---|
| `README.md` | This page |
| `deployment-guide-prompt.md` | The whole kit as one prompt file (generated; don't edit it) |
| `skill\deployment-guide\` | The skill: `SKILL.md`, `reference\` (rules, structure and your organization's defaults), `kit\` (style kit, editing and checking), `tools\` (Word, PDF and settings), `templates\` (scripts), `examples\` (complete example builds) |
| `style-sample\` | The example documents, for both release types: how the results look |
| `maintainer\` | For whoever maintains the kit (below) |

## For the kit's maintainers

After changing anything in `skill\deployment-guide`, run from this folder:

```
node maintainer\build-prompt-file.js
node maintainer\check-kit.js
powershell -NoProfile -ExecutionPolicy Bypass -File maintainer\Test-Kit.ps1 -NodeModules "%LOCALAPPDATA%\deployment-guide-kit\node_modules"
```

The first regenerates the prompt file. The second checks the kit: no names of the project it came from, the
organization's values only in `company-defaults.md`, valid skill frontmatter, existing paths, an up-to-date prompt
file, and an exact round trip through its extractor. The third builds the four example documents with Word, verifies
them (also against deliberately broken copies), and tests the package check, the SQL templates (LocalDB), the publish
target (.NET SDK) and the public export. Add `-UpdateSamples` to refresh `style-sample\`.

`node maintainer\export-public.js <empty folder>` writes a copy for publishing: `company-defaults.md` with
placeholders instead of the organization's values, this page as `README.md`, a fresh prompt file, and the samples
without personal names in their metadata. It runs `check-kit.js` on the copy.
