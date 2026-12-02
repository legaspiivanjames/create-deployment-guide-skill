# Deployment Guide Kit: how to use it

In your own project, an AI coding agent (Claude Code or OpenAI Codex) prepares a production deployment in the
"Deployment Guide" template format:

- **Deployment files** in your repository: database scripts with guards and a dry run, a package check script, and
  publishing that leaves the passwords out.
- **A package-preparation document** (Word and PDF): the developer's checklist for building the package.
- **A production deployment guide** (Word and PDF) in the template, sections I to VIII.

The two documents look exactly like the samples in `style-sample\`. The kit handles a new system as well as an update
of a system already in production. Its steps are written for .NET, IIS and SQL Server; for other stacks the agent
adapts them.

## What you need

| | For |
|---|---|
| Claude Code or Codex, started in your project's folder, on Windows (Codex on Windows itself, not in WSL) | Everything |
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

## Install it with your agent (quickest)

Tell Claude Code or Codex: "Install the skill from https://github.com/legaspiivanjames/create-deployment-guide-skill",
and add your organization's defaults in short, for example: "Defaults: server deploy01.example.com, server folder
E:\Packages, local folder D:\Packages, install folder D:\Apps, teams Business/Applications/Infrastructure". Without
them, the agent asks for them when you use the skill.

Agent, when you are asked to install this skill, do this in Windows PowerShell:

1. Check `node --version` (18 or later is needed). If Node.js is missing, tell the user to install it and stop.
2. Download `https://github.com/legaspiivanjames/create-deployment-guide-skill/archive/refs/heads/main.zip` into
   `%TEMP%` and unpack it (Windows PowerShell needs
   `[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12` first). Or `git clone` the
   repository into `%TEMP%`.
3. Copy its `skill\deployment-guide` folder into your user skills folder, replacing an older copy:
   `%USERPROFILE%\.claude\skills\deployment-guide` if you are Claude Code,
   `%USERPROFILE%\.agents\skills\deployment-guide` if you are Codex.
4. In that copy, fill in `reference\company-defaults.md` from the defaults the user gave you. Short folder names are
   roots: package folder `<server folder>\<PROJECT>\<RELEASE>`; package location
   `(<server>) (<server folder>\<PROJECT>\<RELEASE>\<FOLDER>)`; local package folder `<local folder>\<PROJECT>`;
   install folders `<install folder>\<PROJECT>\<COMPONENT>\<version>`. Teams come in the order business,
   application, infrastructure. Leave the `<angle brackets>` of any value you weren't given.
5. Install the Node packages, once per PC:
   `npm install --prefix "$env:LOCALAPPDATA\deployment-guide-kit" docx@9.15.1 jszip@3.10.2 "@xmldom/xmldom@0.9.12" xpath@0.0.36`
6. Delete the download from `%TEMP%`. Tell the user where the skill is installed and how to start it: in Claude Code,
   start a new session and type `/deployment-guide` in a project; in Codex, type `$deployment-guide` (Codex picks up
   new skills by itself; restart it if the skill doesn't show).

## Other ways to install it

**A. Copy the skill by hand**

1. Copy the folder `skill\deployment-guide` into your user skills folder, to have it in all your projects:
   `%USERPROFILE%\.claude\skills\deployment-guide` for Claude Code, `%USERPROFILE%\.agents\skills\deployment-guide`
   for Codex. For one project only, put it in the repository as `.claude\skills\deployment-guide` (Claude Code) or
   `.agents\skills\deployment-guide` (Codex), and commit it to share it with the team.
2. In your project, type `/deployment-guide` (Claude Code) or `$deployment-guide` (Codex), or just ask, for example
   "Prepare the production deployment guide for release 2".

**B. As one prompt file**

1. Copy `deployment-guide-prompt.md` anywhere on your PC.
2. Start your agent in your project and say: "Follow the instructions in `C:\<folder>\deployment-guide-prompt.md`".
   It writes the kit's files into `%LOCALAPPDATA%\deployment-guide-kit\kit`, then works as in A. (To use your
   organization's defaults this way, fill in `reference\company-defaults.md` there after the first run.)

## What happens

1. The agent reads your repository, without changing anything, and shows what it found: the components, settings,
   database scripts, jobs and external systems.
2. It asks one round of questions, pre-filled from `company-defaults.md`: the package server and folders, the install
   folders, how the passwords reach the server, who owns what. Confirm or change each one.
3. It shows its plan and waits until you answer "approve".
4. It writes and tests the deployment files, builds both documents (Word runs in the background and leaves your own
   Word windows alone), checks every quoted message and step number, and tells you what is left for you.

With Codex: if it asks you to approve commands that need the network (the Node packages, GitHub) or that start Word
(the Contents and the PDF), approve them.

## What it won't do

- Run queries or change anything on a server: you get the SQL to run yourself.
- Copy anything to or from a server, or commit: you get the list.
- Put a password in a document, the package or the chat.

## Afterwards

The documents' build scripts stay in your repository, in `<docs folder>\build\`. For a new version of the documents,
ask the agent to update the deployment guide: it changes the build script, raises the version and rebuilds.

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
