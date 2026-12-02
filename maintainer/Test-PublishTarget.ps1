# Test-PublishTarget.ps1 - maintainer test of templates\PublishSettingsWithoutSecrets.targets and
# templates\Clear-SettingsSecrets.ps1 on a throwaway "dotnet new web" project in a scratch folder: a publish with
# -p:PublishWithoutSecrets=true blanks the listed keys and leaves the source file alone; one without it publishes the
# file unchanged (opt-in); an unlisted password, or a listed key that isn't there, stops the publish.
# Needs the .NET 8 SDK. The fake secrets must never appear in the output.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File .\Test-PublishTarget.ps1
param([string]$Templates = (Join-Path (Split-Path -Parent $PSScriptRoot) 'skill\deployment-guide\templates'))
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:TEMP ('kit-publish-test-' + [Guid]::NewGuid().ToString('N').Substring(0, 6))
$pass = 0; $fail = 0
function Note([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++; Write-Host "  ok    $Name" } else { $script:fail++; Write-Host "  FAIL  $Name" -ForegroundColor Red } }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$secret1 = 'FakeSecret-1Qx'
$secret2 = 'FakeSecret-2Qx'
$settings = @"
{
  "ConnectionStrings": {
    "ExampleDb": "Server=prod;Database=EXAMPLEDB;User ID=app;Password=$secret1"
  },
  "PartnerApi": {
    "BaseUrl": "https://partner-api.example.com",
    "Password": "$secret2"
  },
  "AllowedHosts": "*"
}
"@
function Publish([string]$Keys, [switch]$WithoutSwitch) {
    $csproj = Join-Path $work 'web\web.csproj'
    $text = [IO.File]::ReadAllText($csproj)
    $text = [regex]::Replace($text, '<PublishSecretKeys>.*?</PublishSecretKeys>', "<PublishSecretKeys>$Keys</PublishSecretKeys>")
    [IO.File]::WriteAllText($csproj, $text, $utf8)
    $out = Join-Path $work 'out'
    if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Recurse -Force }
    $publishArgs = @('publish', (Join-Path $work 'web\web.csproj'), '-c', 'Release', '-o', $out)
    if (-not $WithoutSwitch) { $publishArgs += '-p:PublishWithoutSecrets=true' }
    $log = & dotnet @publishArgs 2>&1 | Out-String
    return [pscustomobject]@{ Code = $LASTEXITCODE; Log = $log; Out = $out }
}

try {
    New-Item -ItemType Directory -Force -Path (Join-Path $work 'Scripts') | Out-Null
    Copy-Item (Join-Path $Templates 'PublishSettingsWithoutSecrets.targets'), (Join-Path $Templates 'Clear-SettingsSecrets.ps1') (Join-Path $work 'Scripts')
    & dotnet new web -o (Join-Path $work 'web') -n web --framework net8.0 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'dotnet new web failed' }
    $csproj = Join-Path $work 'web\web.csproj'
    $text = [IO.File]::ReadAllText($csproj)
    $text = $text.Replace('</Project>', "  <PropertyGroup>`r`n    <PublishSecretKeys></PublishSecretKeys>`r`n  </PropertyGroup>`r`n  <Import Project=`"..\Scripts\PublishSettingsWithoutSecrets.targets`" />`r`n</Project>")
    [IO.File]::WriteAllText($csproj, $text, $utf8)
    $source = Join-Path $work 'web\appsettings.json'
    [IO.File]::WriteAllText($source, $settings, $utf8)
    $sourceHash = (Get-FileHash -LiteralPath $source).Hash

    $r = Publish 'ConnectionStrings:ExampleDb;PartnerApi:Password'
    $published = if (Test-Path (Join-Path $r.Out 'appsettings.json')) { Get-Content -Raw (Join-Path $r.Out 'appsettings.json') | ConvertFrom-Json } else { $null }
    Note ($r.Code -eq 0 -and $r.Log.Contains('2 secret value(s) left out: ConnectionStrings:ExampleDb, PartnerApi:Password')) 'publish: 2 secret value(s) left out'
    Note ($published -and $published.ConnectionStrings.ExampleDb -eq '' -and $published.PartnerApi.Password -eq '' -and $published.PartnerApi.BaseUrl -eq 'https://partner-api.example.com') 'published copy: both blank, the address kept'
    Note ((Get-FileHash -LiteralPath $source).Hash -eq $sourceHash) 'source appsettings.json unchanged'
    Note (-not $r.Log.Contains($secret1) -and -not $r.Log.Contains($secret2)) 'no secret in the output'

    $r = Publish 'ConnectionStrings:ExampleDb;PartnerApi:Password' -WithoutSwitch
    $copyHash = if (Test-Path (Join-Path $r.Out 'appsettings.json')) { (Get-FileHash -LiteralPath (Join-Path $r.Out 'appsettings.json')).Hash } else { '' }
    Note ($r.Code -eq 0 -and $copyHash -eq $sourceHash -and -not $r.Log.Contains('left out')) 'without -p:PublishWithoutSecrets=true: the file is published as it is (opt-in)'

    $r = Publish 'ConnectionStrings:ExampleDb'
    Note ($r.Code -ne 0 -and $r.Log.Contains('Passwords would still be published') -and $r.Log.Contains('Password (line') -and -not $r.Log.Contains($secret2)) 'unlisted password: publish stops, names the key only'

    $r = Publish 'ConnectionStrings:ExampleDb;PartnerApi:Password;PartnerApi:ApiKey'
    Note ($r.Code -ne 0 -and $r.Log.Contains('PartnerApi:ApiKey is in') -and $r.Log.Contains('0 times instead of once')) 'listed key not in the file: publish stops'

    [IO.File]::WriteAllText($source, '{ "AllowedHosts": "*" }', $utf8)
    $r = Publish ''
    Note ($r.Code -eq 0 -and $r.Log.Contains('no secrets to leave out, checked only')) 'no keys, no passwords: checked only'
}
finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "passed $pass, failed $fail"
if ($fail -gt 0) { exit 1 }
