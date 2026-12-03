# Opens the private prices page on this computer with the latest data.
# The prices page is not published on the public site; it only runs here.
Set-Location $PSScriptRoot
git pull -q
$port = 8777
$busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $busy) {
    Start-Process python -ArgumentList "-m", "http.server", "$port", "--bind", "127.0.0.1", "--directory", "site" -WindowStyle Minimized
    Start-Sleep -Seconds 2
}
Start-Process "http://localhost:$port/price.html"
Write-Host "Prices page opened at http://localhost:$port/price.html (only this computer can see it)."
Write-Host "To stop the local server later, close the minimized python window."
