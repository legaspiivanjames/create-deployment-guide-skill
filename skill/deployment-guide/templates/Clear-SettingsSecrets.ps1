<#
.SYNOPSIS
    Writes a copy of an appsettings.json with the listed secrets left blank. Each project that imports
    PublishSettingsWithoutSecrets.targets runs it when publishing, so the files that reach the servers carry no
    passwords. From the Deployment Guide Kit.

.DESCRIPTION
    Called by the PublishSettingsWithoutSecrets target on every publish route (Visual Studio Web Deploy, folder
    publish, dotnet publish). The source file - the repository's appsettings.json - is only read; it keeps its values
    for local runs.

    Each -Keys entry is "Section:Key", for example "PartnerApi:Password". Its value becomes "" in the copy; the rest
    of the file, formatting included, stays as it is. On the servers the applications get the real values from the
    server's own secrets: app-pool environment variables (Section__Key) or a locked secrets file for scheduled jobs.

    Stops with exit code 1, and the publish with it, when:
      - a listed key isn't in the file, for example after a rename: update the project's PublishSecretKeys;
      - any other non-empty Password, ClientSecret or ApiKey value, or a connection string with Password= or Pwd=,
        is left in the copy;
      - the copy isn't valid JSON.
    Prints key names only, never values.

.EXAMPLE
    .\Scripts\Clear-SettingsSecrets.ps1 -Source .\PORTAL\appsettings.json -Destination "$env:TEMP\appsettings.json" -Keys 'ConnectionStrings:ExampleDb;PartnerApi:Password'
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Source,
    [Parameter(Mandatory)][string]$Destination,
    # Semicolon-separated "Section:Key" names. Empty = the file is only checked.
    [string]$Keys = ''
)
$ErrorActionPreference = 'Stop'

# A JSON string literal, escapes included.
$jsonString = '"(?:[^"\\]|\\.)*"'

function Get-LineNumber([string]$Text, [int]$Index) {
    return ($Text.Substring(0, $Index) -split "`n").Count
}

try {
    if (-not (Test-Path -LiteralPath $Source -PathType Leaf)) { throw "${Source} not found." }
    $bytes = [IO.File]::ReadAllBytes($Source)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    $text = [Text.Encoding]::UTF8.GetString($bytes)
    if ($hasBom) { $text = $text.Substring(1) }

    # Blank each listed value inside its own section. Only flat sections (no nested objects) are supported, which
    # covers ConnectionStrings and the usual "Api": { "BaseUrl", "Username", "Password" } sections.
    $cleared = New-Object System.Collections.Generic.List[string]
    foreach ($entry in @($Keys -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })) {
        $parts = @($entry -split ':')
        if ($parts.Count -ne 2 -or -not $parts[0] -or -not $parts[1]) { throw "'${entry}' is not a Section:Key name." }
        $section = $parts[0]
        $key = $parts[1]

        $sectionPattern = '"' + [regex]::Escape($section) + '"\s*:\s*\{(?<body>[^{}]*)\}'
        $sectionMatches = [regex]::Matches($text, $sectionPattern, 'IgnoreCase')
        if ($sectionMatches.Count -eq 0) { throw "Section '${section}' (for ${entry}) is not in ${Source}, or it holds nested objects." }
        if ($sectionMatches.Count -gt 1) { throw "Section '${section}' appears more than once in ${Source}." }
        $body = $sectionMatches[0].Groups['body']

        $keyPattern = '(?<name>"' + [regex]::Escape($key) + '"\s*:\s*)' + $jsonString
        $keyMatches = [regex]::Matches($body.Value, $keyPattern, 'IgnoreCase')
        if ($keyMatches.Count -ne 1) {
            throw "${entry} is in ${Source} $($keyMatches.Count) times instead of once. If it was renamed, update the project's PublishSecretKeys."
        }
        $match = $keyMatches[0]
        $start = $body.Index + $match.Index
        $text = $text.Substring(0, $start) + $match.Groups['name'].Value + '""' + $text.Substring($start + $match.Length)
        $cleared.Add($entry)
    }

    # Safety net: nothing that looks like a password may be left, listed or not.
    $leftovers = New-Object System.Collections.Generic.List[string]
    foreach ($m in [regex]::Matches($text, '"(?<key>Password|ClientSecret|ApiKey)"\s*:\s*"(?<value>(?:[^"\\]|\\.)*)"', 'IgnoreCase')) {
        if ($m.Groups['value'].Value.Trim()) { $leftovers.Add("$($m.Groups['key'].Value) (line $(Get-LineNumber $text $m.Index))") }
    }
    foreach ($m in [regex]::Matches($text, '"(?<key>[^"\\]+)"\s*:\s*"(?<value>(?:[^"\\]|\\.)*)"')) {
        if ($m.Groups['value'].Value -match '(?i)(?:^|;)\s*(?:Password|Pwd)\s*=\s*[^;\s]') {
            $leftovers.Add("$($m.Groups['key'].Value) (line $(Get-LineNumber $text $m.Index))")
        }
    }
    if ($leftovers.Count -gt 0) {
        throw "Passwords would still be published from ${Source}: $($leftovers -join ', '). Add them to the project's PublishSecretKeys."
    }

    # The message of a JSON parse error can quote the file, so it isn't shown.
    try { $null = $text | ConvertFrom-Json }
    catch { throw "The copy of ${Source} is not valid JSON (comments and trailing commas aren't supported here)." }

    $folder = Split-Path -Parent $Destination
    if ($folder -and -not (Test-Path -LiteralPath $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
    [IO.File]::WriteAllText($Destination, $text, (New-Object System.Text.UTF8Encoding($hasBom)))

    $summary = if ($cleared.Count -gt 0) { "$($cleared.Count) secret value(s) left out: $($cleared -join ', ')" } else { 'no secrets to leave out, checked only' }
    Write-Host "Published appsettings.json from ${Source}: ${summary}."
    exit 0
}
catch {
    Write-Host "Clear-SettingsSecrets: error: $($_.Exception.Message)"
    exit 1
}
