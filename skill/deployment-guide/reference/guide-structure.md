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
