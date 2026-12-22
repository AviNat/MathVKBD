# Checks the MathVKBD files GitHub Pages serves (https://avinat.github.io/MathVKBD/) against the local copies,
# after a push to GitHub. GitHub Pages has no purge: it rebuilds in a minute or two and its cache expires after
# about 10 minutes, so run this again until every file is "same as the local file".
#
#   .\check-published.ps1                              all .js and .html files of this folder
#   .\check-published.ps1 mathQuestion.js mathCheck.js  only these
#
# The browser keeps its own copy too: reload the Moodle page / the builder with Ctrl+F5.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Files)

$base = "https://avinat.github.io/MathVKBD/"
if (-not $Files) {
    $Files = Get-ChildItem -Path $PSScriptRoot -File | Where-Object { $_.Extension -in ".js", ".html" } | ForEach-Object { $_.Name }
}

foreach ($f in $Files) {
    $url = $base + $f
    $local = Join-Path $PSScriptRoot $f
    try {
        $served = (Invoke-WebRequest -Uri $url -UseBasicParsing -Headers @{ "Cache-Control" = "no-cache" }).Content
        if ($served -is [byte[]]) { $served = [System.Text.Encoding]::UTF8.GetString($served) }
    } catch {
        Write-Host ("{0,-28} not published ({1})" -f $f, $_.Exception.Message) -ForegroundColor Yellow
        continue
    }
    if (-not (Test-Path $local)) {
        Write-Host ("{0,-28} published, no local file" -f $f) -ForegroundColor Yellow
        continue
    }
    # line ends aside: GitHub may store LF
    $mine = [System.IO.File]::ReadAllText($local)
    if (($served -replace "`r`n", "`n").TrimStart([char]0xFEFF) -eq ($mine -replace "`r`n", "`n").TrimStart([char]0xFEFF)) {
        Write-Host ("{0,-28} same as the local file" -f $f) -ForegroundColor Green
    } else {
        Write-Host ("{0,-28} different - not pushed yet, or wait a few minutes" -f $f) -ForegroundColor Yellow
    }
}
