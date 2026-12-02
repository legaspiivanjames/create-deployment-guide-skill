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
