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
