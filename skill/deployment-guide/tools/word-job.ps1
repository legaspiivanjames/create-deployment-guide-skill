# word-job.ps1 - one Word job in a private Word instance: open a .docx, update its table of contents and fields,
# save it, and export a PDF with heading bookmarks and working links.
# Run it through Invoke-WordJob.ps1, which adds the watchdog. It never touches a Word window the user has open: if
# it can't tell its own Word process apart from the others, it stops and changes nothing.
# Writes its result as JSON to -ResultPath, and its Word process ID to -PidPath for the watchdog.
param(
    [Parameter(Mandatory)] [string]$DocPath,
    [Parameter(Mandatory)] [string]$ResultPath,
    [Parameter(Mandatory)] [string]$PidPath,
    [string]$PdfPath,
    [switch]$NoSave
)
$ErrorActionPreference = 'Stop'
$result = [ordered]@{ ok = $false; stage = 'start'; pages = $null; toc = @(); pdf = $null; note = $null; error = $null }
function Write-Result { $result | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $ResultPath -Encoding UTF8 }
$word = $null
$doc = $null
try {
    $DocPath = (Resolve-Path -LiteralPath $DocPath).Path
    if ($PdfPath) {
        $PdfPath = [IO.Path]::GetFullPath($PdfPath)
        if (Test-Path -LiteralPath $PdfPath) { Remove-Item -LiteralPath $PdfPath -Force }
    }
    $before = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $word = New-Object -ComObject Word.Application
    $own = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object { $_.Id } | Where-Object { $before -notcontains $_ })
    Set-Content -LiteralPath $PidPath -Value ($own -join ',') -Encoding ASCII
    if ($own.Count -ne 1) {
        # Not a private instance: let go of it untouched rather than risk closing the user's Word.
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
        $word = $null
        throw "Could not identify a private Word instance ($($own.Count) new Word processes). Try again in a moment. Nothing was changed."
    }
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $result.stage = 'open'; Write-Result
    $doc = $word.Documents.Open($DocPath, $false, [bool]$NoSave, $false)
    if ($doc.CompatibilityMode -lt 15) { $doc.SetCompatibilityMode(15) }
    $result.stage = 'toc'; Write-Result
    for ($i = 1; $i -le $doc.TablesOfContents.Count; $i++) { $doc.TablesOfContents.Item($i).Update() }
    [void]$doc.Fields.Update()
    $result.pages = $doc.ComputeStatistics(2)
    for ($i = 1; $i -le $doc.TablesOfContents.Count; $i++) {
        foreach ($p in $doc.TablesOfContents.Item($i).Range.Paragraphs) {
            $t = $p.Range.Text.Trim()
            if ($t) { $result.toc += $t }
        }
    }
    if (-not $NoSave) { $result.stage = 'save'; Write-Result; $doc.Save() }
    if ($PdfPath) {
        $result.stage = 'export-pdf'; Write-Result
        try {
            # 17 = PDF; print quality; whole document; content only; document properties; IRM;
            # 1 = bookmarks from headings; structure tags; bitmaps for missing fonts; not PDF/A.
            $doc.ExportAsFixedFormat($PdfPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1, $true, $true, $false)
        }
        catch [System.Runtime.InteropServices.COMException] {
            # Word can drop the COM connection right after writing the PDF (RPC_E_DISCONNECTED). Only a missing PDF
            # is a failure; Invoke-WordJob.ps1 checks that the PDF is complete and stops the orphaned Word.
            if (-not (Test-Path -LiteralPath $PdfPath)) { throw }
            $result.note = 'Word dropped the connection after writing the PDF.'
            $doc = $null
            $word = $null
        }
        $result.pdf = $PdfPath
    }
    $result.stage = 'close'; Write-Result
    if ($doc) { $doc.Close(0); $doc = $null }
    $result.ok = $true
    $result.stage = 'done'
}
catch {
    $result.error = $_.Exception.Message
}
finally {
    if ($doc) { try { $doc.Close(0) } catch { } }
    if ($word) {
        try { $word.Quit(0) } catch { }
        try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word) } catch { }
    }
    Write-Result
}
