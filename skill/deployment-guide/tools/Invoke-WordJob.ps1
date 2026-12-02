# Invoke-WordJob.ps1 - watchdog around word-job.ps1. Runs it in a child PowerShell; afterwards, or on a timeout,
# stops only the Word process that child started (never a Word the user opened). Word sometimes drops the COM
# connection right after a PDF export; the export then counts as done when the PDF is complete.
# Prints one result object: TimedOut, Ok, Stage, Pages, Toc, Note, Error, PdfBytes, PdfComplete, StoppedWord.
# Example: .\Invoke-WordJob.ps1 -DocPath C:\docs\guide.docx -PdfPath C:\docs\guide.pdf
param(
    [Parameter(Mandatory)] [string]$DocPath,
    [string]$PdfPath,
    [switch]$NoSave,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
$tools = $PSScriptRoot
$stamp = [guid]::NewGuid().ToString('N').Substring(0, 8)
$resultPath = Join-Path $env:TEMP "word-job-result-$stamp.json"
$pidPath = Join-Path $env:TEMP "word-job-pid-$stamp.txt"
$jobArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $tools 'word-job.ps1'),
             '-DocPath', $DocPath, '-ResultPath', $resultPath, '-PidPath', $pidPath)
if ($PdfPath) { $jobArgs += @('-PdfPath', $PdfPath) }
if ($NoSave) { $jobArgs += '-NoSave' }
$quoted = $jobArgs | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }
$started = Get-Date
$proc = Start-Process -FilePath 'powershell.exe' -ArgumentList $quoted -PassThru -WindowStyle Hidden
$timedOut = -not $proc.WaitForExit($TimeoutSeconds * 1000)
if ($timedOut) { try { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } catch { } }

# Stop the child's own Word if it is still running: only a WINWORD that started after this job began.
$stoppedWord = 0
if (Test-Path -LiteralPath $pidPath) {
    foreach ($id in ((Get-Content -LiteralPath $pidPath -Raw).Trim() -split ',' | Where-Object { $_ })) {
        $w = Get-Process -Id ([int]$id) -ErrorAction SilentlyContinue
        if ($w -and $w.ProcessName -eq 'WINWORD' -and $w.StartTime -ge $started.AddSeconds(-2)) {
            if (-not $w.WaitForExit(10000)) {
                try { Stop-Process -Id $w.Id -Force -ErrorAction SilentlyContinue; $stoppedWord++ } catch { }
            }
        }
    }
}
# A Word that was stopped leaves its lock file (~$ plus the name, short names whole, long ones without their first two
# characters) next to the document. It holds the user's name, so it must not stay where it can be committed.
$docItem = Get-Item -LiteralPath $DocPath -ErrorAction SilentlyContinue
if ($docItem) {
    $lockNames = @('~$' + $docItem.Name)
    if ($docItem.Name.Length -gt 2) { $lockNames += '~$' + $docItem.Name.Substring(2) }
    foreach ($lockName in $lockNames) {
        $lock = Join-Path $docItem.DirectoryName $lockName
        if ((Test-Path -LiteralPath $lock) -and (Get-Item -LiteralPath $lock -Force).Length -lt 1024) {
            Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue
        }
    }
}
$result = if (Test-Path -LiteralPath $resultPath) { Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json } else { $null }

$pdfBytes = 0
$pdfComplete = $false
if ($PdfPath -and (Test-Path -LiteralPath $PdfPath)) {
    Start-Sleep -Milliseconds 500
    $bytes = [IO.File]::ReadAllBytes($PdfPath)
    $pdfBytes = $bytes.Length
    if ($bytes.Length -gt 1024) {
        $head = [Text.Encoding]::ASCII.GetString($bytes, 0, 5)
        $tail = [Text.Encoding]::ASCII.GetString($bytes, $bytes.Length - 1024, 1024)
        $pdfComplete = ($head -eq '%PDF-') -and ($tail -match '%%EOF')
    }
}
[pscustomobject]@{
    TimedOut    = $timedOut
    Ok          = [bool]($result -and $result.ok)
    Stage       = if ($result) { $result.stage } else { 'no result file' }
    Pages       = if ($result) { $result.pages } else { $null }
    Toc         = if ($result) { @($result.toc) } else { @() }
    Note        = if ($result) { $result.note } else { $null }
    Error       = if ($result) { $result.error } else { $null }
    PdfBytes    = $pdfBytes
    PdfComplete = $pdfComplete
    StoppedWord = $stoppedWord
}
Remove-Item -LiteralPath $resultPath, $pidPath -Force -ErrorAction SilentlyContinue
