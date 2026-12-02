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
