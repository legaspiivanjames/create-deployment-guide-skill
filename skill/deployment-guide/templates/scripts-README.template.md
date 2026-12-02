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
