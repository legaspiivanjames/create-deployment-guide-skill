# Verify-Docs.ps1 - checks a production deployment guide and its package-preparation document (the .docx files after
# the Word step) against their sources. Prints check names and results only; never a secret. From the Deployment
# Guide Kit.
#
# Always checked:
#   - the guide's step table is numbered 1..N, N being the number of steps in its steps.json;
#   - every "step N" in the guide is a step, every "V, step N" a roll-back row, every "guide step N" in the prep doc
#     a guide step;
#   - every "(see note)" links to its own step's note, and every note's number links back to its step;
#   - both documents have a filled-in Contents, and their PDFs exist, are complete and are newer than the .docx.
# Checked from the config file (-Config, a .psd1; see examples\verify.config.example.psd1):
#   - Quotes: each text is in the document AND in one of its source files (end messages, names, check lines);
#   - CodeBoxes: a code box in the document equals its tested file, line for line;
#   - Versions: the version on the cover and in the header, and the date;
#   - Forbidden: patterns that must not appear (DEV or STAGING hosts, old names);
#   - SecretFiles: settings files whose secret values must not appear in either document (compared, never printed).
#
# Example: powershell -NoProfile -ExecutionPolicy Bypass -File .\Verify-Docs.ps1 -Guide ..\guide.docx -Prep ..\prep.docx -Config .\verify.config.psd1
# Exit code 0 when every check passes.
param(
    [Parameter(Mandatory)][string]$Guide,
    [Parameter(Mandatory)][string]$Prep,
    [Parameter(Mandatory)][string]$Config,
    [string]$Repo = ''   # base folder of the config's source paths; default: the config's Root, relative to the config file
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$script:pass = 0; $script:fail = 0
function Check([bool]$Ok, [string]$Name) { if ($Ok) { $script:pass++ } else { $script:fail++; Write-Host "FAIL: $Name" -ForegroundColor Red } }
$wNs = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
$nbsp = [string][char]0x00A0
$dash = [string][char]0x2013

$Guide = (Resolve-Path -LiteralPath $Guide).Path
$Prep = (Resolve-Path -LiteralPath $Prep).Path
$Config = (Resolve-Path -LiteralPath $Config).Path
$cfg = Import-PowerShellDataFile -LiteralPath $Config
if (-not $Repo) {
    $root = if ($cfg.Root) { $cfg.Root } else { '.' }
    $Repo = [IO.Path]::GetFullPath([IO.Path]::Combine((Split-Path -Parent $Config), $root))   # Combine keeps an absolute Root as it is
}

function Read-Part([string]$Docx, [string]$Pattern) {
    $zip = [IO.Compression.ZipFile]::OpenRead($Docx)
    try {
        $texts = foreach ($e in $zip.Entries | Where-Object { $_.FullName -like $Pattern }) {
            $r = New-Object IO.StreamReader($e.Open()); $r.ReadToEnd(); $r.Close()
        }
        return @($texts)
    } finally { $zip.Dispose() }
}
function Get-Xml([string]$Docx) {
    [xml]$x = @(Read-Part $Docx 'word/document.xml')[0]
    $ns = New-Object Xml.XmlNamespaceManager($x.NameTable); $ns.AddNamespace('w', $wNs)
    return @{ Xml = $x; Ns = $ns }
}
function Get-Text($Node, $Ns) { return (($Node.SelectNodes('.//w:t', $Ns) | ForEach-Object { $_.'#text' }) -join '') }
function Get-Paragraphs($Doc) { return @($Doc.Xml.SelectNodes('//w:body//w:p', $Doc.Ns) | ForEach-Object { Get-Text $_ $Doc.Ns }) }
function Read-Source([string]$Relative) {
    $p = Join-Path $Repo $Relative
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $null }
    return [IO.File]::ReadAllText($p)
}
# Rows of the table whose header row is exactly the given titles; each row as its cells.
function Get-TableRows($Doc, [string[]]$Header) {
    foreach ($tbl in $Doc.Xml.SelectNodes('//w:tbl', $Doc.Ns)) {
        $rows = @($tbl.SelectNodes('w:tr', $Doc.Ns))
        if ($rows.Count -eq 0) { continue }
        $first = @($rows[0].SelectNodes('w:tc', $Doc.Ns) | ForEach-Object { Get-Text $_ $Doc.Ns })
        if (($first -join '|') -eq ($Header -join '|')) { return @($rows | Select-Object -Skip 1 | ForEach-Object { , @($_.SelectNodes('w:tc', $Doc.Ns)) }) }
    }
    return $null
}

$g = Get-Xml $Guide
$p = Get-Xml $Prep
$guideParas = Get-Paragraphs $g
$prepParas = Get-Paragraphs $p
$guideText = $guideParas -join "`n"
$prepText = $prepParas -join "`n"
$guideHeaders = (Read-Part $Guide 'word/header*.xml') -join ''
$prepHeaders = (Read-Part $Prep 'word/header*.xml') -join ''
$docs = @{ guide = $guideText; prep = $prepText }
function Get-DocText([string]$In) { if ($In -eq 'both') { return $guideText + "`n" + $prepText } return $docs[$In] }

# ---- 1. Steps, references and links -------------------------------------------------------------------------------
$stepsPath = [IO.Path]::ChangeExtension($Guide, '.steps.json')
Check (Test-Path -LiteralPath $stepsPath) "steps.json next to the guide ($([IO.Path]::GetFileName($stepsPath)))"
$meta = Get-Content -Raw -LiteralPath $stepsPath | ConvertFrom-Json
$stepCount = @($meta.steps.PSObject.Properties).Count
$rbCount = @($meta.rollback.PSObject.Properties).Count
$noteKeys = @($meta.notes)

$stepRows = Get-TableRows $g @('No.', 'Description')
Check ($null -ne $stepRows) 'the guide has a No. | Description step table'
if ($stepRows) {
    $numbers = @($stepRows | Where-Object { $_.Count -eq 2 } | ForEach-Object { Get-Text $_[0] $g.Ns })
    Check (($numbers -join ',') -eq ((1..$stepCount) -join ',')) "step table numbered 1-$stepCount ($($numbers.Count) rows)"
}
$rbRows = Get-TableRows $g @('No.', 'Procedure')
if ($rbCount -gt 0) {
    $rbNumbers = @($rbRows | Where-Object { $_.Count -eq 2 } | ForEach-Object { Get-Text $_[0] $g.Ns })
    Check (($rbNumbers -join ',') -eq ((1..$rbCount) -join ',')) "roll-back table numbered 1-$rbCount"
}

$rbRefs = @([regex]::Matches($guideText, 'V, step (\d+)') | ForEach-Object { [int]$_.Groups[1].Value })
Check (@($rbRefs | Where-Object { $_ -lt 1 -or $_ -gt $rbCount }).Count -eq 0) "every 'V, step N' is a roll-back row 1-$rbCount ($($rbRefs.Count) references)"
$withoutRb = [regex]::Replace($guideText, 'V, step \d+', '')
$refs = @([regex]::Matches($withoutRb, "(?i)\bsteps? (\d+)(?:\s*(?:and|to|$dash)\s*(\d+))?") | ForEach-Object {
    [int]$_.Groups[1].Value; if ($_.Groups[2].Success) { [int]$_.Groups[2].Value } })
$bad = @($refs | Where-Object { $_ -lt 1 -or $_ -gt $stepCount })
Check ($bad.Count -eq 0) "every step reference in the guide is 1-$stepCount ($($refs.Count) references$(if ($bad) { '; bad: ' + ($bad -join ',') }))"
$prepRefs = @([regex]::Matches($prepText, "(?i)guide steps? (\d+)(?:\s*(?:and|to|$dash)\s*(\d+))?") | ForEach-Object {
    [int]$_.Groups[1].Value; if ($_.Groups[2].Success) { [int]$_.Groups[2].Value } })
Check (@($prepRefs | Where-Object { $_ -lt 1 -or $_ -gt $stepCount }).Count -eq 0) "every 'guide step N' in the prep doc is a guide step ($($prepRefs.Count) references)"

$seeText = '(see' + $nbsp + 'note)'
$bookmarks = @($g.Xml.SelectNodes('//w:bookmarkStart', $g.Ns) | ForEach-Object { $_.GetAttribute('name', $wNs) })
$seeLinks = 0; $backLinks = 0; $problems = @()
foreach ($tr in $g.Xml.SelectNodes('//w:tr', $g.Ns)) {
    $tcs = @($tr.SelectNodes('w:tc', $g.Ns)); if ($tcs.Count -ne 2) { continue }
    $num = Get-Text $tcs[0] $g.Ns
    $firstBookmarks = @($tcs[0].SelectNodes('.//w:bookmarkStart', $g.Ns) | ForEach-Object { $_.GetAttribute('name', $wNs) })
    foreach ($h in $tcs[1].SelectNodes('.//w:hyperlink', $g.Ns)) {
        if ((Get-Text $h $g.Ns) -ne $seeText) { continue }
        $seeLinks++
        $key = $h.GetAttribute('anchor', $wNs) -replace '^note_', ''
        if ("$($meta.steps.$key)" -ne $num) { $problems += "step $num links to the note of '$key'" }
        if ($bookmarks -notcontains "note_$key") { $problems += "step $num links to a missing note" }
        if ($firstBookmarks -notcontains "step_$key") { $problems += "step $num has no bookmark to come back to" }
    }
    foreach ($b in $tcs[1].SelectNodes('.//w:bookmarkStart', $g.Ns)) {
        $name = $b.GetAttribute('name', $wNs); if ($name -notlike 'note_*') { continue }
        $backLinks++
        $key = $name -replace '^note_', ''
        $back = @($tcs[0].SelectNodes('.//w:hyperlink', $g.Ns) | Where-Object { $_.GetAttribute('anchor', $wNs) -eq "step_$key" })
        if ($back.Count -ne 1 -or (Get-Text $back[0] $g.Ns) -ne "$($meta.steps.$key)") { $problems += "the note of '$key' doesn't link back to its step" }
    }
}
Check ($seeLinks -eq $noteKeys.Count -and $backLinks -eq $noteKeys.Count -and $problems.Count -eq 0) "$($noteKeys.Count) notes: (see note) links $seeLinks, links back $backLinks$(if ($problems) { '; ' + ($problems -join '; ') })"

# ---- 2. Contents and PDFs ------------------------------------------------------------------------------------------
foreach ($d in @{ Name = 'guide'; Path = $Guide; Doc = $g }, @{ Name = 'prep doc'; Path = $Prep; Doc = $p }) {
    $tocEntries = @($d.Doc.Xml.SelectNodes("//w:p[w:pPr/w:pStyle[starts-with(@w:val, 'TOC')]]", $d.Doc.Ns)).Count
    Check ($tocEntries -gt 0) "$($d.Name): Contents filled in ($tocEntries entries; run the Word step if 0)"
    $pdf = [IO.Path]::ChangeExtension($d.Path, '.pdf')
    $complete = $false
    if (Test-Path -LiteralPath $pdf) {
        $bytes = [IO.File]::ReadAllBytes($pdf)
        $complete = $bytes.Length -gt 1024 -and [Text.Encoding]::ASCII.GetString($bytes, 0, 5) -eq '%PDF-' -and
                    [Text.Encoding]::ASCII.GetString($bytes, $bytes.Length - 1024, 1024) -match '%%EOF' -and
                    (Get-Item -LiteralPath $pdf).LastWriteTime -ge (Get-Item -LiteralPath $d.Path).LastWriteTime.AddMinutes(-5)
    }
    Check $complete "$($d.Name): PDF complete and made from this .docx"
}

# ---- 3. Config: quotes, code boxes, versions, forbidden text, secrets ----------------------------------------------
foreach ($q in @($cfg.Quotes)) {
    if (-not $q) { continue }
    Check ((Get-DocText $q.In).Contains($q.Text)) "$($q.In) quotes '$($q.Text)'"
    $inSource = $false
    foreach ($s in @($q.Sources)) { $t = Read-Source $s; if ($t -and $t.Contains($q.Text)) { $inSource = $true; break } }
    Check $inSource "'$($q.Text)' is in $(@($q.Sources) -join ' or ')"
}
foreach ($c in @($cfg.CodeBoxes)) {
    if (-not $c) { continue }
    $source = Read-Source $c.File
    if ($null -eq $source) { Check $false "code box source $($c.File) exists"; continue }
    $lines = $source.TrimStart([char]0xFEFF) -replace "`r`n", "`n" -replace "`n+$", '' -split "`n"
    $paras = if ($c.In -eq 'guide') { $guideParas } else { $prepParas }
    $ok = $false
    for ($start = 0; $start -le $paras.Count - $lines.Count -and -not $ok; $start++) {
        if ($paras[$start] -ne $lines[0]) { continue }
        $all = $true
        for ($i = 1; $i -lt $lines.Count; $i++) { if ($paras[$start + $i] -ne $lines[$i]) { $all = $false; break } }
        $ok = $all
    }
    Check $ok "$($c.In) holds $($c.File) line for line ($($lines.Count) lines)"
}
if ($cfg.Versions) {
    $v = $cfg.Versions
    $dot = '  ' + [string][char]0x00B7 + '  '
    Check ($guideHeaders.Contains("$($v.GuideHeader)$($dot)Version $($v.Guide)")) "guide header: '$($v.GuideHeader) ... Version $($v.Guide)'"
    Check ($prepHeaders.Contains("$($v.PrepHeader)$($dot)Version $($v.Prep)")) "prep header: '$($v.PrepHeader) ... Version $($v.Prep)'"
    Check ($guideParas -contains $v.Guide -and $guideParas -contains $v.Date) "guide cover: $($v.Guide), $($v.Date)"
    Check ($prepParas -contains $v.Prep -and $prepParas -contains $v.Date) "prep cover: $($v.Prep), $($v.Date)"
}
foreach ($f in @($cfg.Forbidden)) {
    if (-not $f) { continue }
    $hits = @([regex]::Matches((Get-DocText $f.In), $f.Pattern)).Count
    Check ($hits -eq 0) "$($f.In) has no $($f.Why) ($hits found)"
}
$secrets = New-Object System.Collections.Generic.List[string]
foreach ($sf in @($cfg.SecretFiles)) {
    if (-not $sf) { continue }
    $text = Read-Source $sf.File
    if ($null -eq $text) { Check $false "secrets source $($sf.File) exists"; continue }
    $json = $text | ConvertFrom-Json
    foreach ($pattern in @($sf.Keys)) {
        $section, $key = $pattern -split ':', 2
        $node = $json.PSObject.Properties[$section].Value
        if ($null -eq $node) { continue }
        foreach ($prop in $node.PSObject.Properties) {
            if ($prop.Name -notlike $key) { continue }
            $value = [string]$prop.Value
            if ($section -eq 'ConnectionStrings') {
                foreach ($m in [regex]::Matches($value, '(?i)(?:^|;)\s*(?:Password|Pwd|User ID|UID)\s*=\s*([^;]+)')) { $secrets.Add($m.Groups[1].Value.Trim()) }
            } else { $secrets.Add($value) }
        }
    }
}
$distinct = @($secrets | Where-Object { $_.Length -ge 4 } | Select-Object -Unique)
if (@($cfg.SecretFiles).Count -gt 0) {
    foreach ($d in @{ Name = 'guide'; Text = $guideText + $guideHeaders }, @{ Name = 'prep doc'; Text = $prepText + $prepHeaders }) {
        $hits = @($distinct | Where-Object { $d.Text.Contains($_) }).Count
        Check ($hits -eq 0) "$($d.Name) holds none of the $($distinct.Count) secret values from the settings files ($hits found)"
    }
}

Write-Host "passed $script:pass, failed $script:fail"
if ($script:fail -gt 0) { exit 1 }
