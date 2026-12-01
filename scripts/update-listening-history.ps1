# Refresh genuine daily Spotify chart streams from the public source mappings.
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$historyPath = Join-Path $projectRoot 'src/data/listening-history.json'
$history = Get-Content -LiteralPath $historyPath -Raw | ConvertFrom-Json

foreach ($track in $history.tracks) {
    $sourceUri = [uri]$track.sourceUrl
    if ($sourceUri.Scheme -ne 'https' -or $sourceUri.Host -ne 'kworb.net' -or $sourceUri.AbsolutePath -ne ('/spotify/track/' + $track.spotifyId + '.html')) {
        throw ('Unexpected public source for ' + $track.songId)
    }
    $response = Invoke-WebRequest -Uri $sourceUri -TimeoutSec 25
    $tables = [regex]::Matches($response.Content, '(?s)<table\b[^>]*>.*?</table>')
    if ($tables.Count -ne 2 -or $tables[1].Value -notmatch '<th>VN</th>') {
        throw ('Source structure changed for ' + $track.title + '; snapshot not updated.')
    }
    $newPoints = @()
    foreach ($row in [regex]::Matches($tables[1].Value, '(?s)<tr\b[^>]*>(.*?)</tr>')) {
        $dateMatch = [regex]::Match($row.Groups[1].Value, '<td>(\d{4}/\d{2}/\d{2})</td>')
        $streamsMatch = [regex]::Match($row.Groups[1].Value, '<span class="s">([\d,]+)</span>')
        if (-not $dateMatch.Success -or -not $streamsMatch.Success) { continue }
        $date = $dateMatch.Groups[1].Value.Replace('/', '-')
        $parsedDate = [datetime]::ParseExact($date, 'yyyy-MM-dd', [cultureinfo]::InvariantCulture)
        $listens = [long]$streamsMatch.Groups[1].Value.Replace(',', '')
        if ($listens -lt 0 -or $listens -gt 9007199254740991) { throw 'Invalid stream count.' }
        $newPoints += [pscustomobject]@{ date = $parsedDate.ToString('yyyy-MM-dd'); listens = $listens }
    }
    if ($newPoints.Count -lt 7) { throw ('Not enough daily observations for ' + $track.title) }
    $latest = ($newPoints.date | Sort-Object | Select-Object -Last 1)
    if ($latest -lt $track.latestDate) { throw ('Source returned an older snapshot for ' + $track.title) }

    # Preserve previous observations when the source rolls its visible date window.
    $observations = @{}
    foreach ($point in $track.daily) { $observations[$point.date] = $point }
    foreach ($point in $newPoints) { $observations[$point.date] = $point }
    $track.daily = @($observations.Values | Sort-Object date)
    $track.latestDate = $latest
    $titleMatch = [regex]::Match($response.Content, '(?s)<title>(.*?)</title>')
    if ($titleMatch.Success) { $track.sourceTitle = [Net.WebUtility]::HtmlDecode($titleMatch.Groups[1].Value) }
    Write-Output ($track.title + ': ' + $track.daily.Count + ' days, through ' + $latest)
}

$history.updatedAt = ($history.tracks.latestDate | Sort-Object | Select-Object -Last 1)
$history.retrievedOn = [datetime]::UtcNow.ToString('yyyy-MM-dd')
$history.officialSourceUrl = 'https://charts.spotify.com/charts/view/regional-vn-daily/' + $history.updatedAt
# Replace the saved snapshot only after every source has passed validation.
[IO.File]::WriteAllText($historyPath, ($history | ConvertTo-Json -Depth 12) + "`n", [Text.UTF8Encoding]::new($false))
Write-Output 'Saved listening-history.json. Run npm run build before deploying.'