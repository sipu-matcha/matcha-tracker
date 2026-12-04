# Updates the MARUKYU_COOKIE secret on GitHub in one step, then starts a stock check.
# Run it by double-clicking update_marukyu_cookie.cmd (in the same folder).
#
# Before running: log in to the Marukyu shop in your browser, press F12 -> Network -> F5,
# click the first entry, and copy the whole value after "Cookie:" under Request Headers.
# The cookie is typed into a hidden prompt and sent straight to GitHub; it is not saved on this computer.

$repo = "sipu-matcha/matcha-tracker"
Write-Host ""
Write-Host "  Marukyu cookie updater / 丸久小山園 Cookie 更新" -ForegroundColor Green
Write-Host ""

# 1) GitHub CLI (needed once)
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "GitHub CLI (gh) is needed once. Installing it with winget - please confirm the prompts..." -ForegroundColor Yellow
    winget install --id GitHub.cli -e
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
        Write-Host "Could not find gh after installing. Close this window, open it again and retry." -ForegroundColor Red
        Read-Host "Press Enter to close"
        exit 1
    }
}

# 2) Sign in to GitHub (needed once; opens your browser)
gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Sign in to GitHub once (a browser window will open)..." -ForegroundColor Yellow
    gh auth login --hostname github.com --web --git-protocol https
    gh auth status *> $null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "GitHub sign-in did not finish. Please run this again." -ForegroundColor Red
        Read-Host "Press Enter to close"
        exit 1
    }
}

# 3) Paste the cookie (hidden)
$sec = Read-Host "Paste the Marukyu Cookie value, then press Enter (hidden) / 貼上 Cookie 值後按 Enter" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$cookie = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
$cookie = ($cookie -replace '^\s*[Cc]ookie:\s*', '').Trim()

if ($cookie -notmatch 'wordpress_logged_in') {
    Write-Host ""
    Write-Host "That doesn't look like a logged-in Marukyu cookie (no 'wordpress_logged_in' part)." -ForegroundColor Red
    Write-Host "Make sure you are logged in, and copy the whole Cookie value from the first Network entry." -ForegroundColor Red
    $cookie = $null
    Read-Host "Press Enter to close"
    exit 1
}

# 4) Save it as the GitHub secret (sent through stdin, never shown on screen)
$cookie | gh secret set MARUKYU_COOKIE --repo $repo
$ok = ($LASTEXITCODE -eq 0)
$cookie = $null
if (-not $ok) {
    Write-Host "Updating the secret failed - is this GitHub account an owner of $repo ?" -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}
Write-Host "Secret MARUKYU_COOKIE updated. / 已更新。" -ForegroundColor Green

# 5) Start a check now so the fix takes effect within a few minutes
gh workflow run check.yml --repo $repo *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Host "A stock check has started; you'll get a Telegram message when Marukyu works again." -ForegroundColor Green
} else {
    Write-Host "Secret saved. The next scheduled check (within ~30 minutes) will use it." -ForegroundColor Yellow
}
Read-Host "Press Enter to close"
