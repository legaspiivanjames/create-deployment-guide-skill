/*
TEMPLATE from the Deployment Guide Kit - production settings script. Save it as
Database Scripts\Production\02_<DATABASE>_production_settings.sql and change the parts marked ADAPT. Keep: one
<placeholder> per value the DBA fills in (the guide's Attachment B.2 names each one), the check that refuses any value
still holding < or >, checks that stop with "Nothing was changed.", and the end message that the guide quotes.
Never put a password here: passwords stay on the servers (app-pool environment variables, locked secrets files).
The text below is for the kit's fictional Example System (database EXAMPLEDB); it runs as it is on that schema.

02 - EXAMPLEDB database, production database server. Run it after 01.

Replaces the STAGING values that came with the backup with the production ones, in dbo.Settings. These are the values
in Attachment B.2 of the deployment guide. Leaves e-mail in test mode: every e-mail goes to EmailTestAddress until
the guide's go-live step sets EmailTestMode to 0.

BEFORE RUNNING: fill in every value in section 1. The script stops, and changes nothing, while a value still has its
<placeholder> or isn't valid. Running it again with the same values changes nothing.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

-- 1. Production values: fill these in (ADAPT) ----------------------------------------------------------------------
DECLARE
    -- Address of the production portal (already filled in).
    @PortalAddress    NVARCHAR(200) = N'https://exampleportal.example.com',
    -- The test mailbox: it gets every e-mail until go-live.
    @EmailTestAddress NVARCHAR(200) = N'<test mailbox>',
    -- The support number shown on the portal (business team).
    @SupportPhone     NVARCHAR(50)  = N'<support phone number>';

DECLARE @Problems NVARCHAR(MAX), @Message NVARCHAR(2048);
DECLARE @Values TABLE (Name NVARCHAR(100) PRIMARY KEY, Value NVARCHAR(MAX) NULL, Kind VARCHAR(20) NOT NULL);
INSERT INTO @Values (Name, Value, Kind) VALUES
    (N'PortalAddress', @PortalAddress, 'url'),
    (N'EmailTestAddress', @EmailTestAddress, 'email'),
    (N'SupportPhone', @SupportPhone, 'text'),
    (N'EmailTestMode', N'1', 'text');   -- test mode until go-live

-- 2. Checks ----------------------------------------------------------------------------------------------------------
IF DB_NAME() <> N'EXAMPLEDB'
    THROW 50201, 'Run this script in the EXAMPLEDB database. Nothing was changed.', 1;

SELECT @Problems = STRING_AGG(CONVERT(NVARCHAR(MAX), Name), N', ') WITHIN GROUP (ORDER BY Name)
FROM @Values
WHERE Value IS NULL OR LTRIM(RTRIM(Value)) = N'' OR Value LIKE N'%[<>]%'
   OR (Kind = 'url' AND Value NOT LIKE N'https://_%')
   OR (Kind = 'email' AND (Value NOT LIKE N'%_@_%._%' OR Value LIKE N'%[ ;,]%'));
IF @Problems IS NOT NULL
BEGIN
    SET @Message = N'Fill in a valid value for: ' + @Problems + N'. Nothing was changed.';
    THROW 50202, @Message, 1;
END;

SELECT @Problems = STRING_AGG(CONVERT(NVARCHAR(MAX), v.Name), N', ') WITHIN GROUP (ORDER BY v.Name)
FROM @Values AS v
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings AS s WHERE s.Name = v.Name);
IF @Problems IS NOT NULL
BEGIN
    SET @Message = N'These settings are missing from dbo.Settings: ' + @Problems + N'. Restore a newer STAGING backup. Nothing was changed.';
    THROW 50203, @Message, 1;
END;

-- 3. Set the values -------------------------------------------------------------------------------------------------
BEGIN TRANSACTION;
UPDATE s
SET s.Value = v.Value
FROM dbo.Settings AS s
JOIN @Values AS v ON v.Name = s.Name
WHERE s.Value IS NULL OR s.Value <> v.Value;
COMMIT TRANSACTION;

PRINT 'Production values set. Next: take a full backup of EXAMPLEDB.';
