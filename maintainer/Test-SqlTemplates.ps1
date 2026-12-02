# Test-SqlTemplates.ps1 - maintainer test of the kit's SQL templates (templates\db-*.template.sql). Runs them in a
# throwaway SQL Server LocalDB instance that it creates and deletes (no other instance is touched), on a small
# Example System schema: every check, the dry run, the real run, a second run, and the end messages the example
# guide quotes. Needs SQL Server Express LocalDB (sqllocaldb.exe).
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File .\Test-SqlTemplates.ps1
param([string]$Templates = (Join-Path (Split-Path -Parent $PSScriptRoot) 'skill\deployment-guide\templates'))
$ErrorActionPreference = 'Stop'
$instance = 'KitSqlTest' + [Guid]::NewGuid().ToString('N').Substring(0, 6)
$scratch = Join-Path $env:TEMP $instance
$pass = 0; $fail = 0
function Note([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++; Write-Host "  ok    $Name" } else { $script:fail++; Write-Host "  FAIL  $Name" -ForegroundColor Red } }

# Runs one batch; returns the PRINT messages and the error (number: message), if any.
function Invoke-Sql([string]$Database, [string]$Sql) {
    $messages = New-Object System.Collections.Generic.List[string]
    $connection = New-Object System.Data.SqlClient.SqlConnection("Data Source=(localdb)\$instance;Initial Catalog=$Database;Integrated Security=True;Pooling=False;Connect Timeout=60")
    $connection.add_InfoMessage([System.Data.SqlClient.SqlInfoMessageEventHandler] { param($s, $e) $messages.Add($e.Message) })
    $err = $null
    try {
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandTimeout = 120
        $command.CommandText = $Sql
        [void]$command.ExecuteNonQuery()
    } catch {
        $e = $_.Exception
        while ($e.InnerException) { $e = $e.InnerException }
        $err = if ($e -is [System.Data.SqlClient.SqlException]) { "$($e.Number): $($e.Message)" } else { $e.Message }
    } finally { $connection.Dispose() }
    return [pscustomobject]@{ Messages = ($messages -join "`n"); Error = $err }
}
function Get-Value([string]$Sql) {
    $connection = New-Object System.Data.SqlClient.SqlConnection("Data Source=(localdb)\$instance;Initial Catalog=EXAMPLEDB;Integrated Security=True;Pooling=False")
    $connection.Open()
    try { $c = $connection.CreateCommand(); $c.CommandText = $Sql; return $c.ExecuteScalar() } finally { $connection.Dispose() }
}
function Read-Template([string]$Name) { return [IO.File]::ReadAllText((Join-Path $Templates $Name)) }
function Set-DryRun([string]$Text, [int]$Value) {
    $out = $Text.Replace('DECLARE @DryRun BIT = 0;', "DECLARE @DryRun BIT = $Value;")
    if ($Value -eq 1 -and $out -eq $Text) { throw 'DECLARE @DryRun BIT = 0; not found' }
    return $out
}

& sqllocaldb create $instance -s | Out-Null
try {
    New-Item -ItemType Directory -Force -Path $scratch | Out-Null
    $r = Invoke-Sql 'master' "CREATE DATABASE EXAMPLEDB ON (NAME = EXAMPLEDB, FILENAME = '$scratch\EXAMPLEDB.mdf') LOG ON (NAME = EXAMPLEDB_log, FILENAME = '$scratch\EXAMPLEDB_log.ldf');"
    if ($r.Error) { throw $r.Error }
    $r = Invoke-Sql 'EXAMPLEDB' @"
CREATE TABLE dbo.Settings (Name NVARCHAR(100) NOT NULL PRIMARY KEY, Value NVARCHAR(MAX) NULL);
CREATE TABLE dbo.Category (CategoryID INT IDENTITY PRIMARY KEY, Name NVARCHAR(100) NOT NULL, Active BIT NOT NULL);
CREATE TABLE dbo.Request (RequestID INT IDENTITY PRIMARY KEY, Created DATETIME NOT NULL DEFAULT GETDATE(), Title NVARCHAR(100) NOT NULL);
CREATE TABLE dbo.RequestHistory (HistoryID INT IDENTITY PRIMARY KEY, RequestID INT NOT NULL REFERENCES dbo.Request (RequestID), Note NVARCHAR(100) NOT NULL);
INSERT INTO dbo.Settings (Name, Value) VALUES (N'PortalAddress', N'https://staging-portal.example.com'), (N'EmailTestAddress', N'qa@example.com'), (N'SupportPhone', N'0000'), (N'EmailTestMode', N'1');
INSERT INTO dbo.Category (Name, Active) VALUES (N'Repairs', 1), (N'Test category', 1);
INSERT INTO dbo.Request (Created, Title) VALUES (DATEADD(DAY, -2, GETDATE()), N'staging 1'), (DATEADD(DAY, -1, GETDATE()), N'staging 2');
INSERT INTO dbo.RequestHistory (RequestID, Note) VALUES (1, N'a'), (1, N'b'), (2, N'c');
"@
    if ($r.Error) { throw $r.Error }

    Write-Host 'db-post-restore.template.sql'
    $post = Read-Template 'db-post-restore.template.sql'
    $r = Invoke-Sql 'master' $post
    Note ($r.Error -like '50101:*Nothing was changed.') 'in master: 50101, nothing changed'
    $r = Invoke-Sql 'EXAMPLEDB' $post
    Note ($r.Error -like '50102:*Nothing was changed.' -and (Get-Value 'SELECT COUNT(*) FROM dbo.Request') -eq 2) 'no restore recorded: 50102, rows kept'

    $r = Invoke-Sql 'master' "BACKUP DATABASE EXAMPLEDB TO DISK = '$scratch\EXAMPLEDB.bak' WITH INIT; RESTORE DATABASE EXAMPLEDB FROM DISK = '$scratch\EXAMPLEDB.bak' WITH REPLACE;"
    if ($r.Error) { throw $r.Error }
    # The read-only query in the example guide's note on mapping the restored copy's database user.
    $r = Invoke-Sql 'EXAMPLEDB' "SELECT name FROM sys.database_principals WHERE type = 'S' AND principal_id > 4 AND sid NOT IN (SELECT sid FROM sys.server_principals);"
    Note (-not $r.Error) "the example guide's orphaned-users query runs"
    $r = Invoke-Sql 'EXAMPLEDB' (Set-DryRun $post 1)
    Note (-not $r.Error -and $r.Messages.Contains('Dry run succeeded. Nothing was changed.') -and (Get-Value 'SELECT COUNT(*) FROM dbo.Request') -eq 2 -and (Get-Value 'SELECT COUNT(*) FROM dbo.RequestHistory') -eq 3) 'dry run: message, rows kept'
    $r = Invoke-Sql 'EXAMPLEDB' $post
    Note (-not $r.Error -and $r.Messages.Contains('Test data removed.') -and (Get-Value 'SELECT COUNT(*) FROM dbo.Request') -eq 0 -and (Get-Value 'SELECT COUNT(*) FROM dbo.RequestHistory') -eq 0) 'real run: Test data removed, rows gone'
    Note ((Get-Value 'SELECT COUNT(*) FROM dbo.Settings') -eq 4 -and (Get-Value 'SELECT COUNT(*) FROM dbo.Category') -eq 2) 'configuration kept'
    $r = Invoke-Sql 'EXAMPLEDB' $post
    Note (-not $r.Error -and $r.Messages.Contains('Test data removed.')) 'second run: same message, nothing to do'
    [void](Invoke-Sql 'EXAMPLEDB' "INSERT INTO dbo.Request (Title) VALUES (N'real');")
    $r = Invoke-Sql 'EXAMPLEDB' $post
    Note ($r.Error -like '50103:*Nothing was changed.' -and (Get-Value 'SELECT COUNT(*) FROM dbo.Request') -eq 1) 'request after the restore: 50103, row kept'
    [void](Invoke-Sql 'EXAMPLEDB' 'DELETE FROM dbo.Request;')

    Write-Host 'db-settings.template.sql'
    $settings = Read-Template 'db-settings.template.sql'
    $r = Invoke-Sql 'EXAMPLEDB' $settings
    Note ($r.Error -like '50202:*EmailTestAddress, SupportPhone. Nothing was changed.' -and (Get-Value "SELECT Value FROM dbo.Settings WHERE Name = N'SupportPhone'") -eq '0000') 'placeholders left: 50202 names them, nothing changed'
    $filled = $settings.Replace("N'<test mailbox>'", "N'golive-test@example.com'").Replace("N'<support phone number>'", "N'+63 2 8000 0000'")
    $r = Invoke-Sql 'EXAMPLEDB' $filled
    Note (-not $r.Error -and $r.Messages.Contains('Production values set.') -and (Get-Value "SELECT Value FROM dbo.Settings WHERE Name = N'PortalAddress'") -eq 'https://exampleportal.example.com' -and (Get-Value "SELECT Value FROM dbo.Settings WHERE Name = N'EmailTestMode'") -eq '1') 'filled in: Production values set, values written, test mode on'
    $r = Invoke-Sql 'EXAMPLEDB' $filled
    Note (-not $r.Error -and $r.Messages.Contains('Production values set.')) 'second run: same message'
    $r = Invoke-Sql 'EXAMPLEDB' $settings.Replace("N'<test mailbox>'", "N'not-an-address'").Replace("N'<support phone number>'", "N'1'")
    Note ($r.Error -like '50202:*EmailTestAddress. Nothing was changed.') 'invalid e-mail: 50202'
    [void](Invoke-Sql 'EXAMPLEDB' "DELETE FROM dbo.Settings WHERE Name = N'SupportPhone';")
    $r = Invoke-Sql 'EXAMPLEDB' $filled
    Note ($r.Error -like '50203:*SupportPhone*Nothing was changed.') 'missing setting row: 50203'
    [void](Invoke-Sql 'EXAMPLEDB' "INSERT INTO dbo.Settings (Name, Value) VALUES (N'SupportPhone', N'0000');")
    $r = Invoke-Sql 'master' $filled
    Note ($r.Error -like '50201:*Nothing was changed.') 'in master: 50201'

    Write-Host 'db-release.template.sql'
    $release = Read-Template 'db-release.template.sql'
    $columnSql = "SELECT COL_LENGTH(N'dbo.Request', N'PdfDownloadedAt')"
    $r = Invoke-Sql 'EXAMPLEDB' (Set-DryRun $release 1)
    $noColumn = (Get-Value $columnSql) -is [DBNull]
    $noSetting = (Get-Value "SELECT COUNT(*) FROM dbo.Settings WHERE Name = N'PdfDownloadEnabled'") -eq 0
    Note ((-not $r.Error) -and $r.Messages.Contains('Dry run succeeded. Nothing was changed.') -and $noColumn -and $noSetting) 'dry run: message, no column, no setting'
    $r = Invoke-Sql 'EXAMPLEDB' $release
    $hasColumn = -not ((Get-Value $columnSql) -is [DBNull])
    $hasSetting = (Get-Value "SELECT COUNT(*) FROM dbo.Settings WHERE Name = N'PdfDownloadEnabled' AND Value = N'1'") -eq 1
    Note ((-not $r.Error) -and $r.Messages.Contains('Release 2 changes applied.') -and $hasColumn -and $hasSetting) 'real run: Release 2 changes applied, column and setting added'
    $r = Invoke-Sql 'EXAMPLEDB' $release
    Note ($r.Error -like '50303: Release 2 is already applied. Nothing was changed.') 'second run: 50303'
    $r = Invoke-Sql 'master' $release
    Note ($r.Error -like '50301:*Nothing was changed.') 'in master: 50301'
    [void](Invoke-Sql 'EXAMPLEDB' "EXEC sp_rename N'dbo.Settings', N'Settings_away';")
    $r = Invoke-Sql 'EXAMPLEDB' $release
    Note ($r.Error -like '50302:*Nothing was changed.') 'release 1 missing: 50302'
    [void](Invoke-Sql 'EXAMPLEDB' "EXEC sp_rename N'dbo.Settings_away', N'Settings';")
}
finally {
    [void](Invoke-Sql 'master' "IF DB_ID(N'EXAMPLEDB') IS NOT NULL BEGIN ALTER DATABASE EXAMPLEDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE EXAMPLEDB; END")
    & sqllocaldb stop $instance -k | Out-Null
    & sqllocaldb delete $instance | Out-Null
    Remove-Item -LiteralPath $scratch -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "passed $pass, failed $fail"
if ($fail -gt 0) { exit 1 }
