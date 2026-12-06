# Runs on the maintainer's PC (via Windows Scheduled Task "WhatsOn cruise ships"),
# because ABP's feed returns 403 to GitHub Actions runners. Fetches the data,
# then commits and pushes data/ only if it changed. Log: scripts/local_fetch_cruise_ships.log
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
Start-Transcript -Path (Join-Path $PSScriptRoot "local_fetch_cruise_ships.log") -Force | Out-Null
try {
    git pull --rebase
    python scripts/fetch_cruise_ships.py
    if ($LASTEXITCODE -ne 0) { throw "fetch script failed" }
    git add data/
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
        git commit -m "Update cruise ships data"
        git push
    } else {
        Write-Output "No changes to commit."
    }
} finally {
    Stop-Transcript | Out-Null
}
