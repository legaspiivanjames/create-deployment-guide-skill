# Test-CheckPackage.template.ps1 - TEMPLATE from the Deployment Guide Kit: tests the project's package check script
# before anyone relies on it. It copies a good package (or builds the kit's Example System mock), runs the check and
# expects "Package check: all OK", then breaks one thing at a time and expects the named FIX line. The fake secret it
# plants must never appear in the check's output. Each change is undone before the next.
#
# Adapt the CASES section to the project, then run it with a package that passes:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\Test-CheckPackage.ps1 -Check "$repo\Scripts\Check-<Project>Package.ps1" -GoodPackage <scratch package>
# A good scratch package: the publish block's output, plus stand-ins for what the later preparation steps add (a
# filled-in PACKAGE-INFO.txt, non-empty files with the guide's and the backup's names, production-like addresses).
# Without -GoodPackage it builds the Example System mock package and repository (the kit's own test).
# It works on a copy in -Work (a folder it creates and always deletes; an existing one only if it carries its marker
# file). Database backups (*.bak) are never copied there: small stand-ins take their place.
param(
    [Parameter(Mandatory)][string]$Check,
    [string]$GoodPackage = '',
    [string]$Repo = '',
    [string]$Work = (Join-Path $env:TEMP 'check-package-test'),
    [string]$MockOnly = ''   # the kit's own test: write the Example System mock to <folder>\pkg and <folder>\repo, then stop
)
$ErrorActionPreference = 'Stop'
$pass = 0; $fail = 0
function Note([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++; Write-Host "  ok    $Name" } else { $script:fail++; Write-Host "  FAIL  $Name" -ForegroundColor Red } }

$marker = Join-Path $Work '.check-package-test'
if (Test-Path -LiteralPath $Work) {
    if (-not (Test-Path -LiteralPath $marker)) { throw "$Work exists and isn't a folder this test made. Pass another -Work." }
    Remove-Item -LiteralPath $Work -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $Work | Out-Null
Set-Content -LiteralPath $marker -Value 'made by Test-CheckPackage' -Encoding ASCII
$pkg = Join-Path $Work 'pkg'

# ==================================== CASES: adapt to the project ====================================
$Secret = 'FakeSecret-7Q!x'
# Settings changes (Section:Key = value; $null removes the key), each with the FIX line it must cause.
$JsonCases = @(
    @{ Name = 'a password filled in'; File = 'PORTAL\appsettings.json'; Values = @{ 'PartnerApi:Password' = $Secret }; Expect = 'FIX   PORTAL\appsettings.json has its secrets blank: fill-in found in PartnerApi:Password' },
    @{ Name = 'a connection string filled in'; File = 'ADMIN\appsettings.json'; Values = @{ 'ConnectionStrings:ExampleDb' = "Server=prod;Password=$Secret" }; Expect = 'FIX   ADMIN\appsettings.json has its secrets blank: fill-in found in ConnectionStrings:ExampleDb' },
    @{ Name = 'a placeholder left'; File = 'NIGHTLYSYNC\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = '<Partner API address>' }; Expect = 'FIX   NIGHTLYSYNC\appsettings.json has no placeholders left: PartnerApi:BaseUrl' },
    @{ Name = 'a STAGING address left'; File = 'PORTAL\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = 'https://staging-partner.example.com' }; Expect = 'FIX   PORTAL\appsettings.json names no DEV or STAGING server: PartnerApi:BaseUrl (a STAGING address)' },
    @{ Name = 'an address with a password in it'; File = 'NIGHTLYSYNC\appsettings.json'; Values = @{ 'PartnerApi:BaseUrl' = "https://sync:$Secret@partner-api.example.com" }; Expect = 'FIX   NIGHTLYSYNC\appsettings.json: PartnerApi:BaseUrl holds a user name and password: remove them' }
)
# File changes: Content writes the file at Path (replacing one that is there); Content = $null deletes it.
# (Don't name hashtable keys Add or Remove: $case.Add would return the hashtable's own method.)
$FileCases = @(
    @{ Name = 'a Development settings file'; Path = 'PORTAL\appsettings.Development.json'; Content = '{}'; Expect = 'FIX   no appsettings.Development.json (1 found)' },
    @{ Name = 'a STAGING settings file'; Path = 'ADMIN\appsettings.Staging.json'; Content = '{}'; Expect = 'FIX   no appsettings.Staging.json (1 found)' },
    @{ Name = 'a secret in another settings file'; Path = 'PORTAL\appsettings.Production.json'; Content = '{ "PartnerApi": { "Password": "' + $Secret + '" } }'; Expect = 'FIX   PORTAL\appsettings.Production.json has its secrets blank: fill-in found in PartnerApi:Password' },
    @{ Name = 'PACKAGE-INFO.txt not filled in'; Path = 'PACKAGE-INFO.txt'; Content = 'Prepared by: <your name>'; Expect = 'FIX   PACKAGE-INFO.txt is filled in' },
    @{ Name = 'a script changed'; Path = 'SCRIPTS\01_EXAMPLEDB_check_and_clear_test_data.sql'; Content = '-- changed'; Expect = 'FIX   SCRIPTS\01_EXAMPLEDB_check_and_clear_test_data.sql' },
    @{ Name = 'an extra script'; Path = 'SCRIPTS\99_extra.sql'; Content = '-- extra'; Expect = "FIX   SCRIPTS has no files that aren't in Database Scripts\Production: 99_extra.sql" },
    @{ Name = 'a build for another framework'; Path = 'PORTAL\ExamplePortal.deps.json'; Content = '{ "runtimeTarget": { "name": ".NETCoreApp,Version=v6.0" } }'; Expect = 'FIX   PORTAL\ExamplePortal.deps.json targets .NETCoreApp,Version=v8.0' },
    @{ Name = 'a settings file that is not JSON'; Path = 'ADMIN\appsettings.json'; Content = '{ "AzureAd": { "ClientSecret": "", } '; Expect = 'FIX   ADMIN\appsettings.json is valid JSON' },
    @{ Name = 'a required file missing'; Path = 'NIGHTLYSYNC\NightlySync.exe'; Content = $null; Expect = 'FIX   NIGHTLYSYNC\NightlySync.exe' },
    @{ Name = 'no uploads'; Path = 'ADMIN\Uploads\logo.png'; Content = $null; Expect = 'FIX   ADMIN\Uploads has files (0)' }
)

# The kit's Example System mock: a package that passes, and the repository folder it is compared with.
function New-MockPackage([string]$Pkg, [string]$MockRepo) {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $scripts = Join-Path $MockRepo 'Database Scripts\Production'
    New-Item -ItemType Directory -Force -Path $scripts | Out-Null
    [IO.File]::WriteAllText("$scripts\01_EXAMPLEDB_check_and_clear_test_data.sql", "-- 01`r`nPRINT 'Test data removed.';`r`n", $utf8)
    [IO.File]::WriteAllText("$scripts\02_EXAMPLEDB_production_settings.sql", "-- 02`r`nPRINT 'Production values set.';`r`n", $utf8)
    foreach ($d in 'DATABASE', 'SCRIPTS', 'PORTAL', 'ADMIN\Uploads', 'NIGHTLYSYNC') { New-Item -ItemType Directory -Force -Path (Join-Path $Pkg $d) | Out-Null }
    Copy-Item "$scripts\*" (Join-Path $Pkg 'SCRIPTS')
    [IO.File]::WriteAllText("$Pkg\PACKAGE-INFO.txt", "Example System - production deployment package`r`nPrepared by:     Test`r`n", $utf8)
    foreach ($f in '2026-12-01-production-deployment-guide.docx', '2026-12-01-production-deployment-guide.pdf', 'DATABASE\EXAMPLEDB.bak',
                   'PORTAL\ExamplePortal.dll', 'ADMIN\ExampleAdmin.dll', 'NIGHTLYSYNC\NightlySync.exe', 'ADMIN\Uploads\logo.png') {
        [IO.File]::WriteAllBytes((Join-Path $Pkg $f), [byte[]](1..64))
    }
    foreach ($f in 'PORTAL\web.config', 'ADMIN\web.config') { [IO.File]::WriteAllText((Join-Path $Pkg $f), '<configuration />', $utf8) }
    $deps = '{ "runtimeTarget": { "name": ".NETCoreApp,Version=v8.0" } }'
    foreach ($f in 'PORTAL\ExamplePortal.deps.json', 'ADMIN\ExampleAdmin.deps.json', 'NIGHTLYSYNC\NightlySync.deps.json') { [IO.File]::WriteAllText((Join-Path $Pkg $f), $deps, $utf8) }
    [IO.File]::WriteAllText("$Pkg\PORTAL\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "PartnerApi": { "BaseUrl": "https://partner-api.example.com", "Username": "exampleportal", "Password": "" } }', $utf8)
    [IO.File]::WriteAllText("$Pkg\ADMIN\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "AzureAd": { "Instance": "https://login.microsoftonline.com/", "ClientId": "11111111-2222-3333-4444-555555555555", "ClientSecret": "" } }', $utf8)
    [IO.File]::WriteAllText("$Pkg\NIGHTLYSYNC\appsettings.json", '{ "ConnectionStrings": { "ExampleDb": "" }, "PartnerApi": { "BaseUrl": "https://partner-api.example.com", "Password": "" } }', $utf8)
}
# ============================================= END OF CASES =============================================

if ($MockOnly) {
    New-MockPackage (Join-Path $MockOnly 'pkg') (Join-Path $MockOnly 'repo')
    Remove-Item -LiteralPath $Work -Recurse -Force
    Write-Host "Mock package written to $MockOnly"
    exit 0
}

# Everything below runs in try/finally: the scratch copy in -Work is deleted even when a test throws.
try {
if ($GoodPackage) {
    # Database backups are not copied (they can hold real data): a small stand-in with the same name takes their place.
    $source = (Resolve-Path -LiteralPath $GoodPackage).Path.TrimEnd('\')
    & robocopy $source $pkg /E /XF *.bak /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying $source failed (robocopy exit code $LASTEXITCODE)." }
    $baks = @(Get-ChildItem -LiteralPath $source -Recurse -File -Filter *.bak)
    # The path below the package, by path segments: FullName can be the long form of a short (8.3) $source.
    $depth = @($source -split '\\').Count
    foreach ($bak in $baks) {
        $relative = (@($bak.FullName -split '\\') | Select-Object -Skip $depth) -join '\'
        [IO.File]::WriteAllBytes((Join-Path $pkg $relative), [byte[]](1..64))
    }
    Write-Host "  ($($baks.Count) database backup(s) replaced by stand-ins)"
} else {
    $Repo = Join-Path $Work 'repo'
    New-MockPackage $pkg $Repo
}

function Invoke-Check([string]$Folder = $pkg) {
    $checkArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $Check, '-Package', $Folder)
    if ($Repo) { $checkArgs += @('-Repo', $Repo) }
    $out = & powershell.exe @checkArgs *>&1 | Out-String
    return [pscustomobject]@{ Code = $LASTEXITCODE; Text = $out }
}
function Set-Json([string]$File, [hashtable]$Values) {
    $json = Get-Content -Raw -Encoding UTF8 -LiteralPath $File | ConvertFrom-Json
    foreach ($key in $Values.Keys) {
        $parts = $key -split ':'
        $node = $json
        for ($i = 0; $i -lt $parts.Count - 1; $i++) { $node = $node.($parts[$i]) }
        $last = $parts[-1]
        if ($null -eq $Values[$key]) { $node.PSObject.Properties.Remove($last) }
        elseif ($node.PSObject.Properties[$last]) { $node.$last = $Values[$key] }
        else { $node | Add-Member -NotePropertyName $last -NotePropertyValue $Values[$key] }
    }
    [IO.File]::WriteAllText($File, ($json | ConvertTo-Json -Depth 20), (New-Object System.Text.UTF8Encoding($false)))
}

$first = Invoke-Check
Note ($first.Code -eq 0 -and $first.Text.Contains('Package check: all OK')) "good package: all OK (exit $($first.Code))"
if ($first.Code -ne 0) { Write-Host ($first.Text -split "`r?`n" | Where-Object { $_ -match 'FIX' } | Out-String) }

foreach ($c in $JsonCases) {
    $file = Join-Path $pkg $c.File
    $backup = [IO.File]::ReadAllBytes($file)
    try {
        Set-Json $file $c.Values
        $r = Invoke-Check
        Note ($r.Code -eq 1 -and $r.Text.Contains($c.Expect) -and -not $r.Text.Contains($Secret)) "$($c.Name) -> $($c.Expect)"
    } finally { [IO.File]::WriteAllBytes($file, $backup) }
}
foreach ($c in $FileCases) {
    $file = Join-Path $pkg $c['Path']
    $backup = if (Test-Path -LiteralPath $file) { [IO.File]::ReadAllBytes($file) } else { $null }
    try {
        if ($null -ne $c['Content']) { [IO.File]::WriteAllText($file, $c['Content']) } else { Remove-Item -LiteralPath $file -Force }
        $r = Invoke-Check
        Note ($r.Code -eq 1 -and $r.Text.Contains($c.Expect) -and -not $r.Text.Contains($Secret)) "$($c.Name) -> $($c.Expect)"
    } finally {
        if ($null -ne $backup) { [IO.File]::WriteAllBytes($file, $backup) } elseif (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    }
}

$emptyFolder = Join-Path $Work 'empty'
New-Item -ItemType Directory -Force -Path $emptyFolder | Out-Null
$r = Invoke-Check $emptyFolder
Note ($r.Code -eq 1 -and $r.Text.Contains('FIX   folder SCRIPTS') -and $r.Text.Contains('thing(s) to fix')) 'empty package folder -> FIX lines, exit 1'
$r = Invoke-Check (Join-Path $Work 'missing')
Note ($r.Code -eq 1 -and $r.Text.Contains('The package folder does not exist.')) 'missing package folder -> exit 1'

$last = Invoke-Check
Note ($last.Code -eq 0) 'every change undone: all OK again'
Write-Host "passed $pass, failed $fail"
}
finally {
    Remove-Item -LiteralPath $Work -Recurse -Force -ErrorAction SilentlyContinue
}
if ($fail -gt 0) { exit 1 }
