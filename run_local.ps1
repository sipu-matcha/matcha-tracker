# Run the tracker on this PC: check the shops every 30 minutes and serve the website at http://localhost:8777
# Usage:  powershell -ExecutionPolicy Bypass -File run_local.ps1
# Optional phone push:  $env:NTFY_TOPIC = "your-topic"  (before running)
# Optional Marukyu member login (per-size stock there) - type these yourself in this terminal, never save them in a file:
#   $env:MARUKYU_EMAIL = "you@example.com"; $env:MARUKYU_PASSWORD = Read-Host "Marukyu password"
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:PYTHONIOENCODING = "utf-8"
Set-Location $root

$server = Start-Process python -ArgumentList "-m", "http.server", "8777", "--directory", "site" -PassThru -WindowStyle Hidden
Write-Host "Website: http://localhost:8777  (Ctrl+C to stop)"
try {
    while ($true) {
        Write-Host "`n[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] checking shops..."
        python scraper/run.py
        Start-Sleep -Seconds 1800
    }
} finally {
    Stop-Process -Id $server.Id -ErrorAction SilentlyContinue
}
