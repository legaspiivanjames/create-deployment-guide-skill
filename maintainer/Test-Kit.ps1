# Test-Kit.ps1 - the kit's full test, for its maintainers. Run it after build-prompt-file.js and check-kit.js:
#   powershell -NoProfile -ExecutionPolicy Bypass -File maintainer\Test-Kit.ps1 -NodeModules "%LOCALAPPDATA%\deployment-guide-kit\node_modules"
# 1. Every .ps1 of the kit parses and is ASCII.        5. Verify-Docs.ps1 fails on four deliberately broken copies.
# 2. check-kit.js passes.                              6. The package check template passes its harness (mock and
# 3. The four example documents build, with Word.         -GoodPackage); list-setting-keys.js never prints a value.
# 4. Verify-Docs.ps1 passes on all four.               7. The SQL templates pass in LocalDB (skipped without it).
#                                                      8. The publish target works (skipped without the .NET SDK).
# -UpdateSamples copies the four documents (docx and pdf) into style-sample\ when everything passed.
# Works in a scratch folder under %TEMP% and deletes it at the end (-Keep keeps it).
param(
    [string]$NodeModules = $env:NODE_PATH,
    [switch]$UpdateSamples,
    [switch]$Keep
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$root = Split-Path -Parent $PSScriptRoot
$skill = Join-Path $root 'skill\deployment-guide'
$work = Join-Path $env:TEMP ('kit-test-' + [Guid]::NewGuid().ToString('N').Substring(0, 6))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$results = New-Object System.Collections.Generic.List[object]
function Add-Result([string]$Part, [bool]$Ok, [string]$Detail = '') {
    $results.Add([pscustomobject]@{ Part = $Part; Ok = $Ok; Detail = $Detail })
    Write-Host ("{0,-5} {1} {2}" -f $(if ($Ok) { 'ok' } else { 'FAIL' }), $Part, $Detail) -ForegroundColor $(if ($Ok) { 'Gray' } else { 'Red' })
}
function Invoke-Child([string]$File, [string[]]$Arguments) {
    # Windows PowerShell turns a child's error output into error records: 'Continue' keeps them as text to report.
    $ErrorActionPreference = 'Continue'
    $out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $File @Arguments *>&1 | Out-String
    return [pscustomobject]@{ Code = $LASTEXITCODE; Text = $out }
}
if (-not $NodeModules -or -not (Test-Path -LiteralPath (Join-Path $NodeModules 'docx'))) { throw 'Pass -NodeModules: the folder that holds node_modules\docx.' }
$env:NODE_PATH = $NodeModules

try {
    # 1. PowerShell files parse and are ASCII.
    foreach ($f in Get-ChildItem -LiteralPath $root -Recurse -File -Filter *.ps1) {
        $tokens = $null; $errors = $null
        [void][Management.Automation.Language.Parser]::ParseFile($f.FullName, [ref]$tokens, [ref]$errors)
        $ascii = -not ([IO.File]::ReadAllBytes($f.FullName) | Where-Object { $_ -gt 126 } | Select-Object -First 1)
        Add-Result "parse $($f.Name)" (@($errors).Count -eq 0 -and $ascii) $(if (-not $ascii) { 'not ASCII' } elseif (@($errors).Count) { $errors[0].Message })
    }

    # 2. check-kit.js
    $out = & node (Join-Path $PSScriptRoot 'check-kit.js') 2>&1 | Out-String
    Add-Result 'check-kit.js' ($LASTEXITCODE -eq 0) (($out -split "`r?`n" | Where-Object { $_ }) | Select-Object -Last 1)

    # 3. Build the four examples with Word.
    $samples = Join-Path $work 'samples'
    $docs = @{}
    foreach ($release in 'new', 'update') {
        $guide = Join-Path $samples "example-$release-production-deployment-guide.docx"
        $prep = Join-Path $samples "example-$release-production-package-preparation.docx"
        $steps = [IO.Path]::ChangeExtension($guide, '.steps.json')
        $null = & (Join-Path $skill 'tools\Build-Docs.ps1') -Generator (Join-Path $skill 'examples\build-guide.example.js') -GeneratorArgs '--release', $release -OutDocx $guide -NodeModules $NodeModules
        Add-Result "build $release guide" ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath ([IO.Path]::ChangeExtension($guide, '.pdf'))))
        $null = & (Join-Path $skill 'tools\Build-Docs.ps1') -Generator (Join-Path $skill 'examples\build-prep.example.js') -GeneratorArgs '--release', $release, '--guide-steps', $steps, '--publish-block', (Join-Path $skill 'examples\publish-block.example.ps1') -OutDocx $prep -NodeModules $NodeModules
        Add-Result "build $release prep doc" ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath ([IO.Path]::ChangeExtension($prep, '.pdf'))))
        $docs[$release] = @{ Guide = $guide; Prep = $prep; Steps = $steps }
    }

    # 4. Verify-Docs.ps1 on both releases.
    $verify = Join-Path $skill 'kit\Verify-Docs.ps1'
    $configNew = Join-Path $skill 'examples\verify.config.example.psd1'
    $r = Invoke-Child $verify @('-Guide', $docs.new.Guide, '-Prep', $docs.new.Prep, '-Config', $configNew)
    Add-Result 'verify new' ($r.Code -eq 0) (($r.Text -split "`r?`n" | Where-Object { $_ }) -join ' / ')
    $configUpdate = Join-Path $work 'verify.update.psd1'
    $quote = { param($in, $text, $source) "        @{ In = '$in'; Text = '$text'; Sources = @('$source') }" }
    $lines = @(
        '@{',
        "    Root = '$skill'",
        '    Quotes = @(',
        (& $quote 'guide' 'Dry run succeeded. Nothing was changed.' 'templates\db-release.template.sql'),
        (& $quote 'guide' 'Release 2 changes applied.' 'templates\db-release.template.sql'),
        (& $quote 'guide' 'Release 2 is already applied. Nothing was changed.' 'templates\db-release.template.sql'),
        (& $quote 'prep' 'secret value(s) left out' 'templates\Clear-SettingsSecrets.ps1'),
        (& $quote 'prep' 'Package check: all OK' 'templates\Check-Package.template.ps1'),
        '    )',
        "    CodeBoxes = @( @{ In = 'prep'; File = 'examples\publish-block.example.ps1' } )",
        "    Versions = @{ Guide = '1.0'; Prep = '1.0'; Date = '1 December 2026'; GuideHeader = 'Production Deployment Guide'; PrepHeader = 'Production Package Preparation' }",
        "    Forbidden = @( @{ In = 'both'; Pattern = '(?i)staging-|dev-|localhost'; Why = 'DEV or STAGING host names' } )",
        "    SecretFiles = @( @{ File = 'examples\dev-settings.example.json'; Keys = @('ConnectionStrings:*', 'PartnerApi:Password', 'AzureAd:ClientSecret') } )",
        '}'
    )
    [IO.File]::WriteAllText($configUpdate, ($lines -join "`r`n"))
    $r = Invoke-Child $verify @('-Guide', $docs.update.Guide, '-Prep', $docs.update.Prep, '-Config', $configUpdate)
    Add-Result 'verify update' ($r.Code -eq 0) (($r.Text -split "`r?`n" | Where-Object { $_ }) -join ' / ')

    # 5. Broken copies must fail with the right message.
    $meta = Get-Content -Raw -LiteralPath $docs.new.Steps | ConvertFrom-Json
    $count = @($meta.steps.PSObject.Properties).Count
    $faults = @(
        @{ Name = 'a step number out of range'; Doc = 'Guide'; Find = "go-live (step $($meta.steps.goLive))"; Replace = 'go-live (step 99)'; Expect = "FAIL: every step reference in the guide is 1-$count" },
        @{ Name = 'a broken (see note) link'; Doc = 'Guide'; Find = 'w:anchor="note_copy"'; Replace = 'w:anchor="note_gone"'; Expect = 'notes: (see note) links' },
        @{ Name = 'a secret in the guide'; Doc = 'Guide'; Find = 'Take a full backup of '; Replace = 'Take a full backup of Fake-Dev-Password-123 '; Expect = 'FAIL: guide holds none of the' },
        @{ Name = 'a changed line in a code box'; Doc = 'Prep'; Find = '-p:SelfContained=false'; Replace = '-p:SelfContained=true'; Expect = 'FAIL: prep holds examples\publish-block.example.ps1 line for line' }
    )
    $i = 0
    foreach ($f in $faults) {
        $i++
        $dir = Join-Path $work "fault-$i"
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        foreach ($p in $docs.new.Guide, $docs.new.Prep, $docs.new.Steps, [IO.Path]::ChangeExtension($docs.new.Guide, '.pdf'), [IO.Path]::ChangeExtension($docs.new.Prep, '.pdf')) { Copy-Item -LiteralPath $p -Destination $dir }
        $target = Join-Path $dir ([IO.Path]::GetFileName($docs.new[$f.Doc]))
        $zip = [IO.Compression.ZipFile]::Open($target, 'Update')
        try {
            $entry = $zip.GetEntry('word/document.xml')
            $reader = New-Object IO.StreamReader($entry.Open()); $xml = $reader.ReadToEnd(); $reader.Close()
            $found = ([regex]::Matches($xml, [regex]::Escape($f.Find))).Count
            $entry.Delete()
            $writer = New-Object IO.StreamWriter($zip.CreateEntry('word/document.xml').Open(), (New-Object Text.UTF8Encoding($false)))
            $writer.Write($xml.Replace($f.Find, $f.Replace)); $writer.Close()
        } finally { $zip.Dispose() }
        $r = Invoke-Child $verify @('-Guide', (Join-Path $dir ([IO.Path]::GetFileName($docs.new.Guide))), '-Prep', (Join-Path $dir ([IO.Path]::GetFileName($docs.new.Prep))), '-Config', $configNew)
        Add-Result "broken copy: $($f.Name)" ($found -eq 1 -and $r.Code -eq 1 -and $r.Text.Contains($f.Expect)) "(text found $found time(s))"
    }

    # 6-8. Templates and tools.
    $harness = Join-Path $skill 'templates\Test-CheckPackage.template.ps1'
    $checkTemplate = Join-Path $skill 'templates\Check-Package.template.ps1'
    $r = Invoke-Child $harness @('-Check', $checkTemplate, '-Work', (Join-Path $work 'check-package'))
    Add-Result 'package check template' ($r.Code -eq 0) (($r.Text -split "`r?`n" | Where-Object { $_ }) | Select-Object -Last 1)
    $mock = Join-Path $work 'mock'
    $null = Invoke-Child $harness @('-Check', $checkTemplate, '-Work', (Join-Path $work 'check-mock'), '-MockOnly', $mock)
    $r = Invoke-Child $harness @('-Check', $checkTemplate, '-Work', (Join-Path $work 'check-good'), '-GoodPackage', (Join-Path $mock 'pkg'), '-Repo', (Join-Path $mock 'repo'))
    Add-Result 'package check harness with -GoodPackage' ($r.Code -eq 0 -and $r.Text.Contains('1 database backup(s) replaced by stand-ins') -and -not (Test-Path -LiteralPath (Join-Path $work 'check-good'))) (($r.Text -split "`r?`n" | Where-Object { $_ }) | Select-Object -Last 1)

    $keys = Join-Path $work 'keys'
    New-Item -ItemType Directory -Force -Path (Join-Path $keys 'Legacy'), (Join-Path $keys 'Web') | Out-Null
    [IO.File]::WriteAllText((Join-Path $keys 'Legacy\web.config'), '<configuration><connectionStrings><add name="LegacyDb" connectionString="Server=x;Password=Fake-Kit-Secret-1" /></connectionStrings><appSettings><add key="ApiKey" value="Fake-Kit-Secret-2" /></appSettings></configuration>')
    [IO.File]::WriteAllText((Join-Path $keys 'Web\appsettings.json'), "{`r`n  // a comment`r`n  `"Api`": { `"Password`": `"Fake-Kit-Secret-3`", },`r`n}")
    $out = & node (Join-Path $skill 'tools\list-setting-keys.js') $keys 2>&1 | Out-String
    Add-Result 'list-setting-keys.js prints names, never values' ($LASTEXITCODE -eq 0 -and $out.Contains('connectionStrings:LegacyDb') -and $out.Contains('appSettings:ApiKey') -and $out.Contains('Api:Password') -and -not $out.Contains('Fake-Kit-Secret'))
    # The public export, with the samples just built; then the copy's own check, which has no private name lists.
    $public = Join-Path $work 'public'
    $ErrorActionPreference = 'Continue'
    $out = & node (Join-Path $PSScriptRoot 'export-public.js') $public --samples $samples 2>&1 | Out-String
    $exportOk = ($LASTEXITCODE -eq 0) -and $out.Contains('Public copy written') -and -not (Test-Path -LiteralPath (Join-Path $public 'maintainer\private'))
    $out2 = & node (Join-Path $public 'maintainer\check-kit.js') $public 2>&1 | Out-String
    $copyOk = $LASTEXITCODE -eq 0
    $ErrorActionPreference = 'Stop'
    Add-Result 'public export (no private names, placeholders for the company defaults)' ($exportOk -and $copyOk) ((($out -split "`r?`n" | Where-Object { $_ -match 'passed|FAIL' }) + ($out2 -split "`r?`n" | Where-Object { $_ -match 'passed|FAIL' })) -join ' / ')

    if (Get-Command sqllocaldb -ErrorAction SilentlyContinue) {
        $r = Invoke-Child (Join-Path $PSScriptRoot 'Test-SqlTemplates.ps1') @()
        Add-Result 'SQL templates (LocalDB)' ($r.Code -eq 0) (($r.Text -split "`r?`n" | Where-Object { $_ }) | Select-Object -Last 1)
    } else { Write-Host 'skip  SQL templates: no sqllocaldb' }
    if (Get-Command dotnet -ErrorAction SilentlyContinue) {
        $r = Invoke-Child (Join-Path $PSScriptRoot 'Test-PublishTarget.ps1') @()
        Add-Result 'publish target (.NET SDK)' ($r.Code -eq 0) (($r.Text -split "`r?`n" | Where-Object { $_ }) | Select-Object -Last 1)
    } else { Write-Host 'skip  publish target: no dotnet' }

    [int]$total = $results.Count
    [int]$failed = @($results | Where-Object { -not $_.Ok }).Count
    [int]$passed = $total - $failed
    if ($UpdateSamples -and $failed -eq 0) {
        $target = Join-Path $root 'style-sample'
        New-Item -ItemType Directory -Force -Path $target | Out-Null
        Get-ChildItem -LiteralPath $target -File | Where-Object { $_.Extension -in '.docx', '.pdf' } | Remove-Item -Force
        foreach ($d in $docs.Values) {
            foreach ($p in $d.Guide, $d.Prep) { Copy-Item -LiteralPath $p, ([IO.Path]::ChangeExtension($p, '.pdf')) -Destination $target }
        }
        Write-Host "style-sample updated: $(@(Get-ChildItem -LiteralPath $target -File).Count) files"
    }
    Write-Host ''
    Write-Host "Kit test: $passed passed, $failed failed"
    if ($failed -gt 0) { exit 1 }
}
finally {
    if (-not $Keep) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue } else { Write-Host "Kept $work" }
}
