# One-off test of the Marukyu member login. You type your email and password; nothing is saved to disk.
# It checks a few Marukyu products and writes scraper\marukyu_debug.html (only the size/stock block of one
# product page - no name, email or address) so the stock parser can be verified.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)

$env:MARUKYU_EMAIL = Read-Host "Marukyu login email"
$sec = Read-Host "Marukyu password (hidden)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$env:MARUKYU_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
$env:MARUKYU_DEBUG = "1"
$env:PYTHONIOENCODING = "utf-8"

try {
    python scraper/run.py marukyu
} finally {
    Remove-Item Env:MARUKYU_PASSWORD, Env:MARUKYU_EMAIL, Env:MARUKYU_DEBUG -ErrorAction SilentlyContinue
}

if (Test-Path scraper\marukyu_debug.html) {
    Write-Host "`nLogin OK - test file saved. Tell Claude it's done." -ForegroundColor Green
} else {
    Write-Host "`nNo test file was created - see the messages above (login may have failed)." -ForegroundColor Yellow
}
