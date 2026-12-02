# Render-PdfPages.ps1 - renders pages of a PDF to PNG files with the Windows.Data.Pdf API built into Windows 10 and
# later (nothing to install), so the pages can be looked at before the documents are handed over.
# Example: .\Render-PdfPages.ps1 -PdfPath C:\docs\guide.pdf -OutDir C:\docs\png-guide -Width 900
param(
    [Parameter(Mandatory)] [string]$PdfPath,
    [Parameter(Mandatory)] [string]$OutDir,
    [int[]]$Pages,          # 1-based page numbers; empty = every page
    [int]$Width = 900
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTaskGeneric = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asTaskAction = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Operation($op, [Type]$type) { $t = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
function Wait-Action($op) { $t = $asTaskAction.Invoke($null, @($op)); $t.Wait() }

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$file = Wait-Operation ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path -LiteralPath $PdfPath).Path)) ([Windows.Storage.StorageFile])
$pdf = Wait-Operation ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$count = [int]$pdf.PageCount
if (-not $Pages) { $Pages = 1..$count }
$base = [IO.Path]::GetFileNameWithoutExtension($PdfPath)
foreach ($n in $Pages) {
    if ($n -lt 1 -or $n -gt $count) { continue }
    $page = $pdf.GetPage([uint32]($n - 1))
    $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    $opts.DestinationWidth = [uint32]$Width
    $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    Wait-Action ($page.RenderToStreamAsync($stream, $opts))
    $out = Join-Path $OutDir ('{0}-p{1:D2}.png' -f $base, $n)
    $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
    $fs = [IO.File]::Create($out)
    try { $netStream.CopyTo($fs) } finally { $fs.Dispose(); $netStream.Dispose() }
    $page.Dispose()
    $out
}
"Pages in PDF: $count"
