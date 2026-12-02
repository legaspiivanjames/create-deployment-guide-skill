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
