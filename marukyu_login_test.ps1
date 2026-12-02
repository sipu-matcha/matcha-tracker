# One-off test of Marukyu member access using your own logged-in browser session.
# You paste the session yourself (hidden); nothing is saved to disk.
# It checks a few Marukyu products and writes scraper\marukyu_debug.html (only the size/stock block of one
# product page - no name, email or address) so the stock parser can be verified.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)

Write-Host "Paste the Cookie value copied from your browser (see README 'Marukyu member stock'), then press Enter."
$sec = Read-Host "Marukyu session cookie (hidden)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$env:MARUKYU_COOKIE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
Remove-Item Env:MARUKYU_EMAIL, Env:MARUKYU_PASSWORD -ErrorAction SilentlyContinue
$env:MARUKYU_DEBUG = "1"
$env:PYTHONIOENCODING = "utf-8"

try {
    python scraper/run.py marukyu
} finally {
    Remove-Item Env:MARUKYU_COOKIE, Env:MARUKYU_DEBUG -ErrorAction SilentlyContinue
}

if (Test-Path scraper\marukyu_debug.html) {
    Write-Host "`nMember access OK - test file saved. Tell Claude it's done." -ForegroundColor Green
} else {
    Write-Host "`nNo test file was created - see the messages above." -ForegroundColor Yellow
}
