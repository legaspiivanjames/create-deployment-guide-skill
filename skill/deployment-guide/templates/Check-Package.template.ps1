# Check-Package.template.ps1 - TEMPLATE from the Deployment Guide Kit.
# Checks a production package before it is copied to the package server. Save it in the project's repository as
# Scripts\Check-<Project>Package.ps1, fill in the CONFIG section (the values below are for the kit's fictional
# "Example System"), test it with Test-CheckPackage.template.ps1, and have the package-preparation document run it
# from the working copy:
#   powershell -NoProfile -ExecutionPolicy Bypass -File "$repo\Scripts\Check-<Project>Package.ps1"
# It only reads. It prints file names, setting names and results. The only values it prints are the addresses in
# section 5, for the preparer to compare: never a password, a username or a connection string.
# Exit code 0 = all OK; 1 = something to fix.
# Options: -Package <folder> for a package elsewhere; -Repo <folder> to compare with another working copy.
param(
    [string]$Package = 'D:\Packages\EXAMPLESYSTEM',
    [string]$Repo = ''
)
if (-not $Repo) { $Repo = Split-Path -Parent $PSScriptRoot }

# ==================================== CONFIG: fill in for the project ====================================
# Folders the package must have.
$Folders = @('DATABASE', 'SCRIPTS', 'PORTAL', 'ADMIN', 'NIGHTLYSYNC')
# Files the package must have (relative to the package), each one not empty.
$RequiredFiles = @(
    'PACKAGE-INFO.txt',
    '2026-12-01-production-deployment-guide.docx', '2026-12-01-production-deployment-guide.pdf',
    'DATABASE\EXAMPLEDB.bak',
    'PORTAL\ExamplePortal.dll', 'PORTAL\web.config', 'PORTAL\appsettings.json',
    'ADMIN\ExampleAdmin.dll', 'ADMIN\web.config', 'ADMIN\appsettings.json',
    'NIGHTLYSYNC\NightlySync.exe', 'NIGHTLYSYNC\appsettings.json'
)
# Package folders that must hold exactly the files of a repository folder (same names, same content). For SCRIPTS,
# the folder that holds this release's scripts only.
$SameAsRepo = [ordered]@{ 'SCRIPTS' = 'Database Scripts\Production' }
# Each build's target framework, from its .deps.json ("runtimeTarget"). A self-contained build ends in "/win-x64".
$Targets = [ordered]@{
    'PORTAL\ExamplePortal.deps.json'    = '.NETCoreApp,Version=v8.0'
    'ADMIN\ExampleAdmin.deps.json'      = '.NETCoreApp,Version=v8.0'
    'NIGHTLYSYNC\NightlySync.deps.json' = '.NETCoreApp,Version=v8.0'
}
# Settings files that must be in the package. Section 4 checks these and every other appsettings*.json it finds.
$SettingsFiles = @('PORTAL\appsettings.json', 'ADMIN\appsettings.json', 'NIGHTLYSYNC\appsettings.json')
# Settings that must be blank in the package, because the server supplies them. Keys are "Section:Key".
function Test-SecretKey([string]$Key) {
    return $Key -like 'ConnectionStrings:*' -or $Key -match '(^|:)(Password|ClientSecret|ApiKey)$'
}
# Settings whose values section 5 lists, for the preparer to compare with the production values.
$AddressKeyPattern = '(^|:)(BaseUrl|SiteAddress|Authority)$'
# Text that marks a DEV or STAGING value (anywhere in a value, any case), and what it means.
$NonProduction = [ordered]@{
    'staging'   = 'a STAGING address'
    'dev-'      = 'a DEV address'
    'localhost' = 'a local address'
}
# Files that must not be anywhere in the package.
$ForbiddenFiles = @('appsettings.Development.json', 'appsettings.Staging.json')
# Checks that only this project needs: call Check <condition> '<what is checked>' for each.
function Test-ProjectSpecific([string]$Package) {
    $uploads = @(Get-ChildItem -LiteralPath (Join-Path $Package 'ADMIN\Uploads') -Recurse -File -ErrorAction SilentlyContinue)
    Check ($uploads.Count -gt 0) "ADMIN\Uploads has files ($($uploads.Count))"
    # A .NET Framework site whose secrets live in a server-only file (see secrets.md), for example:
    # $wc = Join-Path $Package 'LEGACY\web.config'
    # [xml]$x = Get-Content -LiteralPath $wc -Raw
    # Check ($x.configuration.connectionStrings.configSource -eq 'connectionStrings.config') 'LEGACY\web.config reads its connection strings from connectionStrings.config'
    # Check (-not (Test-Path -LiteralPath (Join-Path $Package 'LEGACY\connectionStrings.config'))) 'LEGACY has no connectionStrings.config (it stays on the server)'
}
# ============================================= END OF CONFIG =============================================

$script:problems = 0
function Pass([string]$Text) { Write-Host "  OK    $Text" -ForegroundColor Green }
function Fail([string]$Text) { Write-Host "  FIX   $Text" -ForegroundColor Red; $script:problems++ }
function Check([bool]$Ok, [string]$Text) { if ($Ok) { Pass $Text } else { Fail $Text } }
function Read-Json([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    try { return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop) }
    catch { return $null }
}
function Test-File([string]$Path) {
    return (Test-Path -LiteralPath $Path -PathType Leaf) -and ((Get-Item -LiteralPath $Path).Length -gt 0)
}
# A file's path below a folder. Counts path segments, not characters: Windows can give the same folder as a short
# (8.3) name in one place and a long name in another.
function Get-RelativePath([string]$Folder, [string]$File) {
    $depth = @($Folder.TrimEnd('\') -split '\\').Count
    return ((@($File -split '\\') | Select-Object -Skip $depth) -join '\')
}
function Test-SameFile([string]$A, [string]$B) {
    return (Test-Path -LiteralPath $A -PathType Leaf) -and (Test-Path -LiteralPath $B -PathType Leaf) -and
           ((Get-FileHash -LiteralPath $A).Hash -eq (Get-FileHash -LiteralPath $B).Hash)
}
# Every value in a settings file as "Section:Key" = text.
function Get-Leaves($Node, [string]$Prefix) {
    if ($Node -is [System.Management.Automation.PSCustomObject]) {
        foreach ($p in $Node.PSObject.Properties) {
            $key = if ($Prefix) { "$Prefix`:$($p.Name)" } else { $p.Name }
            Get-Leaves $p.Value $key
        }
    } elseif ($Node -is [System.Array]) {
        for ($i = 0; $i -lt $Node.Count; $i++) { Get-Leaves $Node[$i] "$Prefix`:$i" }
    } else {
        [pscustomobject]@{ Key = $Prefix; Value = [string]$Node }
    }
}

Write-Host "Checking $Package"
if (-not (Test-Path -LiteralPath $Package -PathType Container)) {
    Fail 'The package folder does not exist.'
    exit 1
}
$Package = (Resolve-Path -LiteralPath $Package).Path.TrimEnd('\')

Write-Host '1. Folders and files'
foreach ($f in $Folders) { Check (Test-Path -LiteralPath (Join-Path $Package $f) -PathType Container) "folder $f" }
foreach ($f in $RequiredFiles) { Check (Test-File (Join-Path $Package $f)) $f }
$info = Join-Path $Package 'PACKAGE-INFO.txt'
if (Test-File $info) { Check (-not ((Get-Content -LiteralPath $info -Raw) -match '<[^>]+>')) 'PACKAGE-INFO.txt is filled in' }

Write-Host '2. Files that must match the repository'
foreach ($folder in $SameAsRepo.Keys) {
    $source = Join-Path $Repo $SameAsRepo[$folder]
    if (-not (Test-Path -LiteralPath $source -PathType Container)) { Fail "Cannot find $source to compare $folder"; continue }
    $repoFiles = @(Get-ChildItem -LiteralPath $source -File)
    foreach ($s in $repoFiles) { Check (Test-SameFile (Join-Path $Package "$folder\$($s.Name)") $s.FullName) "$folder\$($s.Name)" }
    $repoNames = @($repoFiles | ForEach-Object { $_.Name })
    $extra = @(Get-ChildItem -LiteralPath (Join-Path $Package $folder) -File -ErrorAction SilentlyContinue | Where-Object { $repoNames -notcontains $_.Name } | ForEach-Object { $_.Name })
    Check ($extra.Count -eq 0) "$folder has no files that aren't in $($SameAsRepo[$folder])$(if ($extra) { ': ' + ($extra -join ', ') })"
}

Write-Host '3. Builds'
foreach ($k in $Targets.Keys) {
    $deps = Read-Json (Join-Path $Package $k)
    $target = if ($deps) { [string]$deps.runtimeTarget.name } else { '(missing)' }
    Check ($target -eq $Targets[$k]) "$k targets $($Targets[$k])"
}

Write-Host '4. Settings files'
foreach ($name in $ForbiddenFiles) {
    $found = @(Get-ChildItem -LiteralPath $Package -Recurse -File -Filter $name -ErrorAction SilentlyContinue)
    Check ($found.Count -eq 0) "no $name ($($found.Count) found)"
}
$addresses = @()
# The listed settings files, then every other appsettings*.json in the package (an appsettings.Production.json too).
$moreSettings = @(Get-ChildItem -LiteralPath $Package -Recurse -File -Filter 'appsettings*.json' -ErrorAction SilentlyContinue |
    Where-Object { $ForbiddenFiles -notcontains $_.Name } | ForEach-Object { Get-RelativePath $Package $_.FullName } |
    Where-Object { $SettingsFiles -notcontains $_ })
foreach ($f in @(@($SettingsFiles) + $moreSettings)) {
    $p = Join-Path $Package $f
    if (-not (Test-File $p)) { continue }   # reported in section 1
    $json = Read-Json $p
    Check ($null -ne $json) "$f is valid JSON"
    if ($null -eq $json) { continue }
    $leaves = @(Get-Leaves $json '')
    $filled = @($leaves | Where-Object { (Test-SecretKey $_.Key) -and $_.Value.Trim() } | ForEach-Object { $_.Key })
    Check ($filled.Count -eq 0) "$f has its secrets blank$(if ($filled) { ': fill-in found in ' + ($filled -join ', ') })"
    $placeholders = @($leaves | Where-Object { $_.Value -match '<[^<>]+>' } | ForEach-Object { $_.Key })
    Check ($placeholders.Count -eq 0) "$f has no placeholders left$(if ($placeholders) { ': ' + ($placeholders -join ', ') })"
    $found = @()
    foreach ($leaf in $leaves) {
        foreach ($marker in $NonProduction.Keys) {
            if ($leaf.Value.IndexOf($marker, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $found += "$($leaf.Key) ($($NonProduction[$marker]))" }
        }
    }
    Check ($found.Count -eq 0) "$f names no DEV or STAGING server$(if ($found) { ': ' + ($found -join ', ') })"
    foreach ($leaf in $leaves | Where-Object { $_.Key -match $AddressKeyPattern }) {
        # An address with a user name and password in it is never printed.
        if ($leaf.Value -match '//[^/@\s]+:[^/@\s]+@') { Fail "$f`: $($leaf.Key) holds a user name and password: remove them"; continue }
        $addresses += '  ' + ("$f $($leaf.Key)").PadRight(56) + $(if ($leaf.Value) { $leaf.Value } else { '(empty)' })
    }
}

Write-Host '5. Addresses in the settings files: compare them with the production values'
$addresses | ForEach-Object { Write-Host $_ }

Write-Host '6. Project-specific checks'
Test-ProjectSpecific $Package

Write-Host ''
if ($script:problems -eq 0) {
    Write-Host 'Package check: all OK' -ForegroundColor Green
    exit 0
}
Write-Host "Package check: $($script:problems) thing(s) to fix" -ForegroundColor Red
exit 1
