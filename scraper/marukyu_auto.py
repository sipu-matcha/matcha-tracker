"""Unattended Marukyu Koyamaen member login for a dedicated account.

Used only when the saved session and MARUKYU_COOKIE no longer work. Everything sensitive comes from
GitHub secrets set by the site owner (nothing is stored in this repo):
  MARUKYU_EMAIL, MARUKYU_PASSWORD     the dedicated Marukyu account
  GMAIL_ADDRESS, GMAIL_APP_PASSWORD   its mailbox, read over IMAP to pick up the emailed login code

The working session is kept between runs in GitHub's private Actions cache (.mk_cache), encrypted with a key
derived from MARUKYU_PASSWORD. Automatic logins are limited to one attempt every 6 hours.
Only form field NAMES and page titles are ever reported (for diagnosing layout changes) - no values.
"""

import base64
import email
import hashlib
import imaplib
import os
import re
import time
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup

ACCOUNT_URL = "https://www.marukyu-koyamaen.co.jp/english/shop/account"
ORIGIN = "https://www.marukyu-koyamaen.co.jp"
CACHE_DIR = Path(os.environ.get("MK_CACHE_DIR", ".mk_cache"))
SESSION_FILE = CACHE_DIR / "session.enc"
ATTEMPT_FILE = CACHE_DIR / "last_attempt.txt"
MIN_GAP = timedelta(hours=6)
RENEW_BEFORE = timedelta(days=2)   # log in again this long before the current session runs out (several tries)
CODE_WAIT_SECONDS = 180
CODE_HINT = re.compile(r"code|otp|token|verif|pin|認証|コード|確認", re.I)


class AutoLoginError(RuntimeError):
    """Raised with a short, non-sensitive stage name; .diag holds form field names for debugging."""
    def __init__(self, stage, diag=None):
        super().__init__(stage)
        self.stage = stage
        self.diag = diag or {}


def configured():
    return all(os.environ.get(k) for k in ("MARUKYU_EMAIL", "MARUKYU_PASSWORD", "GMAIL_ADDRESS", "GMAIL_APP_PASSWORD"))


# ---------------------------------------------------------------- encrypted session cache
def _key():
    from cryptography.fernet import Fernet  # noqa: F401  (imported here so the rest works without it)
    seed = (os.environ.get("MARUKYU_PASSWORD") or "") + "|matcha-watch-session"
    return base64.urlsafe_b64encode(hashlib.sha256(seed.encode("utf-8")).digest())


def load_session():
    try:
        from cryptography.fernet import Fernet
        if SESSION_FILE.exists() and os.environ.get("MARUKYU_PASSWORD"):
            return Fernet(_key()).decrypt(SESSION_FILE.read_bytes()).decode("utf-8")
    except Exception:
        pass
    return ""


def save_session(cookie_header):
    from cryptography.fernet import Fernet
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    SESSION_FILE.write_bytes(Fernet(_key()).encrypt(cookie_header.encode("utf-8")))


def remember(cookie_header_value):
    """Keep a working session in the encrypted cache, whichever way it was obtained (never raises)."""
    if not (cookie_header_value and os.environ.get("MARUKYU_PASSWORD")):
        return False
    try:
        save_session(cookie_header_value)
        return True
    except Exception:
        return False


def merge_cookies(cookie_header_value, session):
    """The Cookie header with any newer values the shop just sent (Set-Cookie lands in session.cookies, but a
    hand-set Cookie header would otherwise keep sending the old ones)."""
    jar = {c.name: c.value for c in session.cookies if "marukyu" in (c.domain or "")}
    out, seen = [], set()
    for part in (cookie_header_value or "").split(";"):
        name, sep, value = part.strip().partition("=")
        if not sep or name in seen:
            continue
        seen.add(name)
        out.append(f"{name}={jar.get(name, value)}")
    out += [f"{n}={v}" for n, v in jar.items() if n not in seen]
    return "; ".join(out)


def login_expiry(cookie_header_value):
    """When the WordPress login cookie stops working (its 2nd '|' field is the expiry time), or None.
    WordPress fixes this time at login - visiting pages does not extend it - so the session must be renewed
    by logging in again before then."""
    from urllib.parse import unquote
    for part in (cookie_header_value or "").split(";"):
        name, _, value = part.strip().partition("=")
        if name.startswith("wordpress_logged_in"):
            bits = unquote(value).split("|")
            if len(bits) >= 4 and bits[1].isdigit():
                return datetime.fromtimestamp(int(bits[1]), timezone.utc)
    return None


def cookie_header(session):
    return "; ".join(f"{c.name}={c.value}" for c in session.cookies if "marukyu" in (c.domain or ""))


def is_logged_in(session):
    r = session.get(ACCOUNT_URL, timeout=40)
    return "customer-logout" in r.text.lower()


# ---------------------------------------------------------------- throttle
def may_attempt(now=None):
    now = now or datetime.now(timezone.utc)
    try:
        last = datetime.fromisoformat(ATTEMPT_FILE.read_text(encoding="utf-8").strip())
        return now - last >= MIN_GAP
    except Exception:
        return True


def mark_attempt(now=None):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    ATTEMPT_FILE.write_text((now or datetime.now(timezone.utc)).isoformat(), encoding="utf-8")


# ---------------------------------------------------------------- forms
def _form_summary(soup):
    out = []
    for f in soup.select("form"):
        names = [i.get("name") or i.get("id") or i.get("type") for i in f.select("input, button, select")]
        out.append({"action": (f.get("action") or "")[:80], "fields": [n for n in names if n][:15]})
    title = soup.title.get_text(strip=True)[:80] if soup.title else ""
    return {"title": title, "forms": out[:6]}


def diag_text(diag):
    """One short line of page facts for the error message: page title and each form's field NAMES (no values)."""
    if not diag:
        return ""
    forms = "; ".join(f"[{','.join(f['fields'][:8])}]" for f in diag.get("forms", []) if f.get("fields"))
    return f" | page: {diag.get('title', '')[:50]} | forms: {forms}"[:220]


def _form_data(form):
    data = {}
    for i in form.select("input[name]"):
        t = (i.get("type") or "text").lower()
        if t in ("checkbox", "radio") and not i.has_attr("checked"):
            continue
        data[i.get("name")] = i.get("value", "")
    return data


def find_code_form(soup):
    """The form asking for the emailed code: a text/number input whose name, id, placeholder or label looks like a code."""
    for f in soup.select("form"):
        if "search" in " ".join(f.get("class") or []) or f.select_one("input[name=s]"):
            continue
        # Some code plugins show the login form again with an extra code box; there the box itself must look
        # like a code field (the form's text alone isn't enough, it may just say "lost your password").
        with_password = f.select_one("input[name=password]") is not None
        for i in f.select("input"):
            t = (i.get("type") or "text").lower()
            if t not in ("text", "number", "tel", "") or i.get("name") in ("username", "password", "email"):
                continue
            label = " ".join(filter(None, [i.get("name"), i.get("id"), i.get("placeholder"), i.get("aria-label"),
                                           i.get("autocomplete")]))
            own = CODE_HINT.search(label) or i.get("autocomplete") == "one-time-code"
            if own or (not with_password and CODE_HINT.search(f.get_text(" ", strip=True))):
                if i.get("name"):
                    return f, i.get("name")
    return None, None


# ---------------------------------------------------------------- mailbox
def extract_code(text):
    """Most likely login code in an email: digits near a 'code' word first, else the first 4-8 digit number."""
    text = re.sub(r"\s+", " ", text or "")
    m = re.search(r"(?:code|コード|認証|確認|otp|pin)[^0-9]{0,40}(\d{4,8})(?!\d)", text, re.I)
    if m:
        return m.group(1)
    m = re.search(r"(?<![\d/:\-])(\d{4,8})(?![\d/:\-])", text)
    return m.group(1) if m else None


def _message_text(msg):
    parts = []
    for p in (msg.walk() if msg.is_multipart() else [msg]):
        ctype = p.get_content_type()
        if ctype in ("text/plain", "text/html") and not p.get("Content-Disposition", "").startswith("attachment"):
            try:
                body = p.get_payload(decode=True).decode(p.get_content_charset() or "utf-8", "replace")
            except Exception:
                continue
            parts.append(BeautifulSoup(body, "html.parser").get_text(" ") if ctype == "text/html" else body)
    return " ".join(parts)


def wait_for_code(since, timeout=CODE_WAIT_SECONDS, imap_factory=None):
    """Poll the Gmail inbox for a Marukyu email received after `since` and return its code."""
    user, pw = os.environ["GMAIL_ADDRESS"], os.environ["GMAIL_APP_PASSWORD"].replace(" ", "")
    deadline = time.time() + timeout
    while time.time() < deadline:
        box = (imap_factory or (lambda: imaplib.IMAP4_SSL("imap.gmail.com", 993)))()
        try:
            box.login(user, pw)
            box.select("INBOX")
            day = (since - timedelta(days=1)).strftime("%d-%b-%Y")
            typ, data = box.search(None, f'(SINCE "{day}" FROM "marukyu")')
            ids = (data[0].split() if typ == "OK" and data and data[0] else [])[-10:]
            for mid in reversed(ids):
                typ, raw = box.fetch(mid, "(RFC822)")
                if typ != "OK" or not raw or not raw[0]:
                    continue
                msg = email.message_from_bytes(raw[0][1])
                try:
                    when = parsedate_to_datetime(msg.get("Date"))
                except Exception:
                    continue
                if when.tzinfo is None:
                    when = when.replace(tzinfo=timezone.utc)
                if when < since - timedelta(seconds=60):
                    continue
                code = extract_code(str(msg.get("Subject", "")) + " " + _message_text(msg))
                if code:
                    return code
        finally:
            try:
                box.logout()
            except Exception:
                pass
        time.sleep(10)
    return None


# ---------------------------------------------------------------- the login
def login(session, sleep=time.sleep, code_waiter=None):
    """Log the dedicated account in. Returns the new Cookie header. Raises AutoLoginError(stage)."""
    if not configured():
        raise AutoLoginError("not configured")
    page = BeautifulSoup(session.get(ACCOUNT_URL, timeout=40).text, "html.parser")
    form = page.select_one("form.woocommerce-form-login")
    if not form:
        raise AutoLoginError("login form not found", _form_summary(page))
    data = _form_data(form)
    data.update({"username": os.environ["MARUKYU_EMAIL"], "password": os.environ["MARUKYU_PASSWORD"],
                 "rememberme": "forever", "login": "Log in"})
    started = datetime.now(timezone.utc)
    r = session.post(urljoin(ACCOUNT_URL, form.get("action") or ACCOUNT_URL), data=data, timeout=40,
                     headers={"Referer": ACCOUNT_URL, "Origin": ORIGIN})
    if "customer-logout" in r.text.lower():
        return cookie_header(session)                     # no code needed this time
    soup = BeautifulSoup(r.text, "html.parser")
    code_form, field = find_code_form(soup)
    if not code_form:
        errors = " ".join(e.get_text(" ", strip=True) for e in soup.select(".woocommerce-error"))
        errors = re.sub(r"\S+@\S+", "[email]", errors)[:140]   # keep the shop's reason, never the address
        stage = ("login refused - shop said: " + errors) if errors else "code page not recognised"
        raise AutoLoginError(stage, _form_summary(soup))
    code = (code_waiter or wait_for_code)(started)
    if not code:
        raise AutoLoginError("no code email arrived", _form_summary(soup))
    payload = _form_data(code_form)
    payload[field] = code
    if "password" in payload:                     # the login form shown again with a code box
        payload.update({"username": os.environ["MARUKYU_EMAIL"], "password": os.environ["MARUKYU_PASSWORD"],
                        "rememberme": "forever"})
        if code_form.select_one("[name=login]"):
            payload["login"] = "Log in"
    action = urljoin(r.url, code_form.get("action") or r.url)
    method = (code_form.get("method") or "post").lower()
    send = session.post if method == "post" else session.get
    r2 = send(action, **({"data": payload} if method == "post" else {"params": payload}), timeout=40,
              headers={"Referer": r.url, "Origin": ORIGIN})
    if "customer-logout" not in r2.text.lower() and not is_logged_in(session):
        raise AutoLoginError("code not accepted", _form_summary(BeautifulSoup(r2.text, "html.parser")))
    return cookie_header(session)
