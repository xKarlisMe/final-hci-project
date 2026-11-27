# Rebuilds the deliverable PDFs (slide deck + HCI brief) from their HTML sources with headless Chrome.
# Run from any folder:  powershell -ExecutionPolicy Bypass -File ".\final\build-pdfs.ps1"
# The usability report (Deliverable 3) is printed from the usability kit in your own browser,
# because its data lives in that browser's storage: open usability-kit/index.html -> Data tab -> Print / Save as PDF.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$chrome = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) { throw 'Chrome or Edge not found.' }

$out = Join-Path $root 'pdf'
New-Item -ItemType Directory -Force $out | Out-Null
$profileDir = Join-Path $env:TEMP 'dfa-pdf-build'

$jobs = @(
  @{ src = 'deck\deck.html';         pdf = '1-Final-Defense-Slide-Deck.pdf' },
  @{ src = 'brief\hci-brief.html';   pdf = '4-Emerging-HCI-Architectural-Ethical-Brief.pdf' }
)
$ErrorActionPreference = 'Continue'   # Chrome reports progress on stderr; don't treat it as a failure
foreach ($j in $jobs) {
  $url = ([System.Uri](Join-Path $root $j.src)).AbsoluteUri
  $target = Join-Path $out $j.pdf
  & $chrome --headless=new --disable-gpu --no-first-run --user-data-dir="$profileDir" --allow-file-access-from-files `
    --no-pdf-header-footer --virtual-time-budget=5000 --print-to-pdf="$target" $url 2>$null | Out-Null
  Start-Sleep -Milliseconds 500
  if (Test-Path $target) { Write-Host "Built $($j.pdf)" } else { Write-Warning "Failed: $($j.pdf)" }
}
