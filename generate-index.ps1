# generate-index.ps1
# Run this script once before every deploy whenever you add or remove a subject folder.
# It auto-generates Subjects/index.json from the real folder list so the site
# can discover subjects on any host — even if directory listing is disabled.
#
# Usage (from the project root):
#   .\generate-index.ps1

$subjectsPath = Join-Path $PSScriptRoot "Subjects"
$outputPath   = Join-Path $subjectsPath "index.json"

$folders = Get-ChildItem $subjectsPath -Directory |
           Where-Object { $_.Name -notmatch '^\.' } |
           Sort-Object Name |
           Select-Object -ExpandProperty Name

$json = $folders | ConvertTo-Json -Compress
Set-Content -Path $outputPath -Value $json -Encoding UTF8

Write-Host "Generated $outputPath with $($folders.Count) subject(s):"
$folders | ForEach-Object { Write-Host "  - $_" }
