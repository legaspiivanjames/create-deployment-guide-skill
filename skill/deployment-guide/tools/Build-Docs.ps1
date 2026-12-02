# Build-Docs.ps1 - builds one document with its generator, then has Word update its Contents, save it and export the
# PDF (private Word instance with a watchdog; tools\Invoke-WordJob.ps1), then renders every PDF page to PNG and
# lists the PDF's links.
#
# Example:
#   .\Build-Docs.ps1 -Generator ..\build\build-guide.js -OutDocx ..\2026-12-01-production-deployment-guide.docx `
#                    -NodeModules "$env:LOCALAPPDATA\deployment-guide-kit\node_modules"
# The generator is called as: node <Generator> <GeneratorArgs...> <OutDocx>
# -GeneratorArgs '--release','new' works when this script is called from PowerShell. Through powershell.exe -File (or
# from cmd), PowerShell passes that as one string, so a single comma-separated value is split at the commas.
# Exit code 0 when the .docx, the PDF and the page images were all made.
param(
    [Parameter(Mandatory)] [string]$Generator,
    [Parameter(Mandatory)] [string]$OutDocx,
    [string[]]$GeneratorArgs = @(),
    [string]$NodeModules = '',
    [switch]$NoPdf,
    [switch]$NoRender,
    [int]$RenderWidth = 900,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
$tools = $PSScriptRoot
if ($GeneratorArgs.Count -eq 1 -and $GeneratorArgs[0].Contains(',')) { $GeneratorArgs = $GeneratorArgs[0].Split(',') }
if ($NodeModules) { $env:NODE_PATH = (Resolve-Path -LiteralPath $NodeModules).Path }
$OutDocx = [IO.Path]::GetFullPath($OutDocx)
$outDir = Split-Path -Parent $OutDocx
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

& node $Generator @GeneratorArgs $OutDocx
if ($LASTEXITCODE -ne 0) { Write-Host "The generator failed (exit code $LASTEXITCODE). Nothing else was done."; exit 1 }
if ($NoPdf) { exit 0 }

$pdf = [IO.Path]::ChangeExtension($OutDocx, '.pdf')
$job = & (Join-Path $tools 'Invoke-WordJob.ps1') -DocPath $OutDocx -PdfPath $pdf -TimeoutSeconds $TimeoutSeconds
if (-not $job.PdfComplete) {
    Write-Host "Word step failed: stage '$($job.Stage)', timed out: $($job.TimedOut), error: $($job.Error)"
    Write-Host 'Do it by hand instead: open the .docx in Word, right-click the Contents > Update Field > Update entire table,'
    Write-Host 'save, then File > Save As > PDF > Options > tick "Create bookmarks using: Headings" > OK > Save.'
    exit 1
}
Write-Host ("Word: {0} pages, {1} Contents entries, PDF {2:N0} bytes{3}" -f $job.Pages, @($job.Toc).Count, $job.PdfBytes, $(if ($job.Note) { " ($($job.Note))" } else { '' }))
@($job.Toc) | ForEach-Object { Write-Host "  $_" }

if (-not $NoRender) {
    $png = Join-Path $outDir ('png-' + [IO.Path]::GetFileNameWithoutExtension($OutDocx))
    if (Test-Path -LiteralPath $png) { Remove-Item -LiteralPath $png -Recurse -Force }
    $null = & (Join-Path $tools 'Render-PdfPages.ps1') -PdfPath $pdf -OutDir $png -Width $RenderWidth
    Write-Host ("Rendered {0} pages into {1}" -f @(Get-ChildItem -LiteralPath $png -Filter *.png).Count, $png)
}
& node (Join-Path $tools 'pdf-links.js') $pdf
exit 0
