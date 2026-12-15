"""One fetcher per shop platform. Each returns a list of item dicts:

    key        unique, stable id within the brand (variant level where possible)
    product    product name
    variant    size / variant label ("" if none)
    url        product page
    image      image url or ""
    price      current price in JPY (int) or None
    regular    regular / compare-at price (int) or None -> discount when regular > price
    available  True (buyable) / False (sold out) / None (shop doesn't expose stock)
    kind       "powder" (matcha powder/tea) or "other" (sweets, drinks, ware...)
"""

import collections
import html as htmllib
import json
import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from flavor import clean_text, taste

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36 matcha-stock-tracker"
)
def retrying(session):
    """Shop sites drop the odd connection or answer 'busy' (502/503/504) for a moment; retry those page loads twice
    (after ~5 s and ~10 s, or the shop's own Retry-After) instead of skipping the shop until the next check.
    Only GET/HEAD are retried - logins and form posts are never sent twice."""
    from requests.adapters import HTTPAdapter
    from urllib3.util.retry import Retry
    retry = Retry(total=2, connect=2, read=2, status=2, backoff_factor=5, status_forcelist=(429, 500, 502, 503, 504),
                  allowed_methods=frozenset({"GET", "HEAD"}), respect_retry_after_header=True, raise_on_status=False)
    for scheme in ("https://", "http://"):
        session.mount(scheme, HTTPAdapter(max_retries=retry))
    return session


SESSION = retrying(requests.Session())
SESSION.headers.update({"User-Agent": UA, "Accept-Language": "ja,en;q=0.8"})
POLITE_DELAY = 1.0  # seconds between detail-page requests
STATUS = {}         # per-brand notes for the site, e.g. {"marukyu": "guest"} when the member login isn't active

MATCHA_WORDS = ("matcha", "抹茶", "まっちゃ", "薄茶", "濃茶", "usucha", "koicha")
OTHER_WORDS = (
    # Anything here means "not pure matcha tea" -> hidden by the "Matcha tea only" switch.
    # -- other teas / blends that merely contain matcha
    "抹茶入", "抹茶まぶし", "入り玄米茶", "玄米茶", "煎茶", "白折", "雁が音", "雁ケ音", "かりがね", "ほうじ茶",
    "焙じ茶", "焙煎火入れ", "玉露", "かぶせ茶", "番茶", "麦茶", "和紅茶", "紅茶", "健康茶", "ウーロン", "ティーバッグ",
    "tea bag", "teabag", "沈粉", "日本茶パウダー", "houjicha", "hojicha", "genmaicha", "sencha", "gyokuro",
    # -- sweetened mixes & drinks
    "グリーンティー", "加糖", "sweetened", "uji-shimizu", "砂糖入", "mix", "soda", "クールグリーン", "ラテ", "latte", "オーレ", "ミルク",
    "milk", "ドリンク", "drink", "ボトル", "bottle", "お茶漬け",
    # -- sweets & food
    "チョコ", "ショコラ", "ちゃこれーと", "colate", "choco", "クッキー", "cookie", "ケーキ", "cake", "生大福",
    "だいふく", "daifuku", "パフェ", "ゼリ", "jelly", "プリン", "pudding", "アイス", "ice cream", "氷", "ロール",
    "クレープ", "フィナンシェ", "financier", "ワッフル", "ヴァッフェル", "ダックワーズ", "バウム", "羊羹", "ようかん",
    "わらび", "餅", "団子", "だんご", "ぼうろ", "飴", "あめ", "キャンディ", "candy", "サブレ", "せんべい", "煎餅",
    "カステラ", "スイーツ", "sweets", "菓子", "ソフト", "パウンド", "マドレーヌ", "シュー", "ティラミス", "tiramisu",
    "ガトー", "テリーヌ", "サンド", "ナッツ", "nuts", "うじていら", "マルトベイク", "ベイク", "オチャノタネ", "むうす",
    "ノエル", "はしっこ", "noodle", "そば", "蕎麦", "うどん", "塩", "salt", "lava", "ice box",
    # -- tools, goods, merch
    "茶筅", "chasen", "whisk", "茶碗", "bowl", "茶杓", "chashaku", "ladle", "scoop", "急須", "tumbler", "タンブラー",
    "sieve", "strainer", "ふるい", "篩", "通し缶", "シェイカー", "shaker", "マグ", "mug", "お道具", "teaware",
    "starter kit", "スターター", "線香", "incense", "りっぷ", "リップ", "lip", "t-shirt", "shirt", "tote", "socks",
    "cap", "towel", "ギフト券", "gift card",
)
# words that look like exclusions but are fine inside these matcha names
KEEP_WORDS = ("sifter can", "スターター／", "マッチャスターター", "抹茶大福茶", "お正月用抹茶")


def is_matcha(*texts):
    t = " ".join(x for x in texts if x).lower()
    return any(w in t for w in MATCHA_WORDS)


def kind_of(*texts):
    t = " ".join(x for x in texts if x).lower()
    for k in KEEP_WORDS:
        t = t.replace(k.lower(), " ")
    return "other" if any(w.lower() in t for w in OTHER_WORDS) else "powder"


def yen(text):
    """'¥12,600〜' / '3,780円' / '1100.00' -> 12600 / 3780 / 1100"""
    if text is None:
        return None
    if isinstance(text, (int, float)):
        return int(round(text))
    m = re.search(r"\d[\d,]*(?:\.\d+)?", str(text))
    return int(round(float(m.group(0).replace(",", "")))) if m else None


def get(url, **kw):
    r = SESSION.get(url, timeout=40, **kw)
    r.raise_for_status()
    return r


def soup(url):
    r = get(url)
    r.encoding = r.apparent_encoding if not r.encoding or r.encoding.lower() == "iso-8859-1" else r.encoding
    return BeautifulSoup(r.text, "html.parser"), r.text


def page_desc(d):
    """Official product description from a product page: schema.org data, meta description and
    known description blocks (never navigation menus, which would add false taste tags)."""
    parts = []
    for sc in d.select('script[type="application/ld+json"]'):
        try:
            data = json.loads(sc.string or "")
        except Exception:
            continue
        for obj in data if isinstance(data, list) else [data]:
            if isinstance(obj, dict) and obj.get("@type") in ("Product", ["Product"]) and obj.get("description"):
                parts.append(str(obj["description"]))
    for sel in ('meta[name="description"]', 'meta[property="og:description"]'):
        m = d.select_one(sel)
        if m and m.get("content"):
            parts.append(m["content"])
    for sel in (".woocommerce-product-details__short-description", "#tab-description", "#spec_goods_comment",
                ".gc_commnt", ".productDescription", ".product-description", ".item-description", "#itemDetail",
                ".detail-text", ".goods-comment"):
        for el in d.select(sel):
            parts.append(el.get_text(" ", strip=True))
    return clean_text(" ".join(dict.fromkeys(parts)))


def cached(prev_items, url, field):
    for o in prev_items or []:
        if o.get("url") == url and field in o:
            return o[field]
    return None


# --------------------------------------------------------------------------- Shopify
def shopify(opts):
    base = opts["base"].rstrip("/")
    items, page, data_all = [], 1, []
    while True:
        # Shopify Markets localise price AND availability to the visitor's country, so pin one market.
        # Default: Japan / JPY. Shops that don't sell domestically online (e.g. Hatoya) use another market.
        country, cur = opts.get("country", "JP"), opts.get("currency", "JPY")
        data = get(f"{base}/products.json", params={"limit": 250, "page": page, "country": country, "currency": cur},
                   cookies={"localization": country, "cart_currency": cur}).json()
        products = data.get("products", [])
        if not products:
            break
        data_all.extend(products)
        for p in products:
            tags = p.get("tags") or []
            tags = tags if isinstance(tags, list) else str(tags).split(",")
            if not is_matcha(p["title"], p.get("handle"), p.get("product_type"), " ".join(tags)):
                continue
            if opts.get("only_title") and not re.search(opts["only_title"], p["title"]):
                continue   # e.g. Horii lists every matcha twice (Japanese + international); keep one version
            img = (p.get("images") or [{}])[0].get("src", "")
            ptype = p.get("product_type") or ""
            tst = taste(clean_text(p.get("body_html")))
            # when the shop (re)listed it for sale: seasonal items such as New Year matcha are re-published each year,
            # so published_at reflects the current listing; created_at stays at the first year it was made
            listed = p.get("published_at") or p.get("created_at")
            kind = "other" if re.search(r"Apparel|Clothing|Accessories|Food Items|Cooking & Baking|Candy|Snack", ptype)                 else kind_of(p["title"])
            for v in p.get("variants", []):
                vt = v.get("title") or ""
                vt = "" if vt.lower() == "default title" else vt
                price, cmp_ = yen(v.get("price")), yen(v.get("compare_at_price"))
                items.append({
                    "key": str(v["id"]),
                    "product": p["title"],
                    "variant": vt,
                    "url": f"{base}/products/{p['handle']}?variant={v['id']}",
                    "image": img,
                    "price": price,
                    "regular": cmp_ if cmp_ and price and cmp_ > price else None,
                    "available": bool(v.get("available")),
                    "kind": kind,
                    "currency": cur,
                    "taste": tst,
                    "listed_at": listed,
                })
        if len(products) < 250 or page >= 20:
            break
        page += 1
    # Japanese product names from the brand's Japanese store, matched by SKU (e.g. Ippodo global -> ippodo-tea.co.jp)
    if opts.get("ja_base"):
        try:
            time.sleep(POLITE_DELAY)
            jp = get(f"{opts['ja_base'].rstrip('/')}/products.json", params={"limit": 250}).json().get("products", [])
            ja = {str(v.get("sku")): p["title"] for p in jp for v in p.get("variants", []) if v.get("sku")}
            sku_of = {str(v["id"]): str(v.get("sku")) for p in data_all for v in p.get("variants", [])}
            for it in items:
                t = ja.get(sku_of.get(it["key"], ""))
                if t:
                    it["product_ja"] = t
        except Exception as ex:
            print("  (Japanese names unavailable:", ex, ")")
    # Extra markets only add a second price to show (e.g. Hatoya in TWD); stock comes from the main market.
    for country2, cur2 in opts.get("extra_markets", []):
        prices, page = {}, 1
        while True:
            time.sleep(POLITE_DELAY)
            data = get(f"{base}/products.json", params={"limit": 250, "page": page, "country": country2, "currency": cur2},
                       cookies={"localization": country2, "cart_currency": cur2}).json()
            products = data.get("products", [])
            for p in products:
                for v in p.get("variants", []):
                    pr, cmp_ = yen(v.get("price")), yen(v.get("compare_at_price"))
                    prices[str(v["id"])] = {"price": pr, "regular": cmp_ if cmp_ and pr and cmp_ > pr else None}
            if len(products) < 250 or page >= 20:
                break
            page += 1
        for it in items:
            if it["key"] in prices:
                if cur2 == opts.get("base_currency"):
                    it["base_price"] = prices[it["key"]]          # used only to detect real price changes
                else:
                    it.setdefault("alt_prices", {})[cur2] = prices[it["key"]]
    return items


# --------------------------------------------------------------------------- Marukyu (WooCommerce)
def marukyu_login(session):
    """Become a logged-in member. Two ways, both set by the account owner as environment variables /
    GitHub secrets (never stored in this repo):
      MARUKYU_COOKIE   the Cookie header copied from the owner's own logged-in browser session. Needed when
                       the shop asks for an emailed verification code at login. Lasts until the session ends.
      MARUKYU_EMAIL + MARUKYU_PASSWORD   plain login, only for accounts without a verification code.
    Returns True when logged in."""
    import marukyu_auto as auto   # unattended login for a dedicated account (see marukyu_auto.py)
    account = "https://www.marukyu-koyamaen.co.jp/english/shop/account"

    def works(cookie_header):
        session.cookies.clear()
        session.headers["Cookie"] = cookie_header
        if "customer-logout" in session.get(account, timeout=40).text.lower():
            return True
        session.headers.pop("Cookie", None)
        return False

    def keep(cookie_header, how):
        # Whatever login worked, use the shop's newest cookie values from now on and keep them in the encrypted
        # cache, so the next run starts from this session (the cookie secret is only the fallback).
        header = auto.merge_cookies(cookie_header, session)
        session.headers["Cookie"] = header
        auto.remember(header)
        STATUS["marukyu_login"] = how
        renew_early(header)
        return True

    def renew_early(header):
        # WordPress login cookies end at a fixed time, however often they are used. Log in again with the dedicated
        # account during the last 2 days, while the current session still works - a failed try costs nothing.
        ends = auto.login_expiry(header)
        if not ends:
            return
        left = ends - datetime.now(timezone.utc)
        print(f"  marukyu: session good for about {left.total_seconds() / 86400:.1f} more days")
        if left > auto.RENEW_BEFORE or not auto.configured() or not auto.may_attempt():
            return
        auto.mark_attempt()
        fresh = retrying(requests.Session())
        fresh.headers.update({k: v for k, v in session.headers.items() if k.lower() != "cookie"})
        try:
            new = auto.login(fresh)
        except auto.AutoLoginError as ex:
            print(f"::warning::Marukyu early re-login failed ({ex.stage}){auto.diag_text(ex.diag)} - current "
                  "session still works; next try in 6 hours")
            return
        session.headers["Cookie"] = new
        auto.remember(new)
        STATUS["marukyu_login"] = "automatic login (early renewal)"
        print("  marukyu: renewed the session automatically")

    # 1) the session saved by an earlier login (private, encrypted Actions cache)
    saved = auto.load_session()
    if saved and works(saved):
        return keep(saved, "saved session")
    # 2) the cookie copied by hand from the owner's browser
    cookie = (os.environ.get("MARUKYU_COOKIE") or "").strip()
    if cookie.lower().startswith("cookie:"):
        cookie = cookie[7:].strip()
    if cookie and works(cookie):
        return keep(cookie, "cookie secret")
    # 3) automatic login with the dedicated account (email code read from its Gmail inbox)
    if auto.configured():
        if not auto.may_attempt():
            raise RuntimeError("Marukyu session expired - automatic login is resting (one try every 6 hours)")
        auto.mark_attempt()
        session.cookies.clear()
        try:
            header = auto.login(session)
        except auto.AutoLoginError as ex:
            STATUS["marukyu_diag"] = {"autologin": ex.stage, **ex.diag}
            raise RuntimeError(f"Marukyu session expired - automatic login failed ({ex.stage}){auto.diag_text(ex.diag)}")
        auto.remember(header)
        session.headers["Cookie"] = header   # same form as a saved session from here on
        STATUS["marukyu_login"] = "automatic login"
        print("  marukyu: logged in automatically")
        return True
    if cookie:
        raise RuntimeError("Marukyu session expired or invalid - log in again in your browser and update "
                           "MARUKYU_COOKIE")
    email, pw = os.environ.get("MARUKYU_EMAIL"), os.environ.get("MARUKYU_PASSWORD")
    if not (email and pw):
        return False
    url = "https://www.marukyu-koyamaen.co.jp/english/shop/account"
    page = BeautifulSoup(session.get(url, timeout=40).text, "html.parser")
    form = page.select_one("form.woocommerce-form-login")
    if not form:
        raise RuntimeError("Marukyu login form not found")
    data = {i.get("name"): i.get("value", "") for i in form.select("input[name]") if i.get("type") != "checkbox"}
    data.update({"username": email, "password": pw, "rememberme": "forever", "login": "Log in"})
    r = session.post(urljoin(url, form.get("action") or url), data=data, timeout=40,
                     headers={"Referer": url, "Origin": "https://www.marukyu-koyamaen.co.jp"})
    low = r.text.lower()
    if re.search(r"verification code|one[- ]time (code|password)|authentication code|two[- ]factor|2fa|"
                 r"認証コード|確認コード|ワンタイム", low) and "customer-logout" not in low:
        raise RuntimeError("Marukyu asked for a verification code after the password - unattended login is "
                           "not possible with this account")
    ok = "woocommerce-form-login" not in r.text or "customer-logout" in low
    if not ok:
        # Show the shop's own reason (e.g. unknown email / wrong password), with the email blanked out.
        res = BeautifulSoup(r.text, "html.parser")
        msgs = [e.get_text(" ", strip=True) for e in res.select(".woocommerce-error, .woocommerce-notices-wrapper li, "
                                                                 ".woocommerce-message, .woocommerce-info")]
        reason = " | ".join(m for m in msgs if m and "limited availability" not in m.lower())[:300]
        reason = reason.replace(email, "<your email>") if email else reason
        raise RuntimeError(f"Marukyu login failed (HTTP {r.status_code}): {reason or 'no message from the shop'}")
    return True


def _marukyu_row_stock(row):
    txt = row.get_text(" ", strip=True).lower()
    if any(w in txt for w in ("out of stock", "sold out", "在庫切れ", "品切れ", "売り切れ", "unavailable")):
        return False
    if row.select_one("input[name*=quantity], input[type=number], select[name*=quantity], button[name=add-to-cart], "
                      "button.single_add_to_cart_button, .add_to_cart_button, input[name=add-to-cart]"):
        return True
    if any(w in txt for w in ("in stock", "add to cart", "カートに入れる")):
        return True
    return None


# no trailing slash: the shop redirects ".../shipping/" to ".../shipping", and requests drops a hand-set Cookie
# header when it follows a redirect (the page then comes back logged out)
ACCOUNT_EDIT_SHIPPING = "https://www.marukyu-koyamaen.co.jp/english/shop/account/edit-address/shipping"


MK_SESSION = {}     # the logged-in Marukyu session of this run, so run.py can re-read the shipping list later


def marukyu_read_ship(session=None):
    """Shipping destinations: Marukyu drops a country from its shipping-country list when it can't ship there
    (Taiwan sometimes). The member's shipping-address form carries the same list - one page, no cart involved.
    A short or missing list is ignored rather than reported as a change. Only page facts are recorded for diagnosis
    (address, status, title, form field names) - no account data. Sets STATUS["marukyu_ship"]."""
    session = session or MK_SESSION.get("s")
    if session is None:
        return None
    try:
        time.sleep(POLITE_DELAY * 3.5)
        resp = session.get(ACCOUNT_EDIT_SHIPPING, timeout=40)
        sp = BeautifulSoup(resp.text, "html.parser")
        sel = sp.select_one("select[name=shipping_country]") or sp.select_one("select[name$=_country]")
        codes = {o.get("value") for o in sel.select("option") if o.get("value")} if sel is not None else set()
        if len(codes) >= 10:
            STATUS["marukyu_ship"] = {"HK": "HK" in codes, "TW": "TW" in codes}
        STATUS["marukyu_shipdiag"] = {
            "status": resp.status_code, "path": resp.url.split("marukyu-koyamaen.co.jp")[-1][:80],
            "title": (sp.title.get_text(strip=True)[:60] if sp.title else ""),
            "logged_in": "customer-logout" in resp.text.lower(), "countries": len(codes),
            "selects": [x.get("name") or x.get("id") for x in sp.select("select")][:8],
            "forms": [(f.get("class") or [""])[0] for f in sp.select("form")][:6]}
        print("  marukyu ships to:", STATUS.get("marukyu_ship") or STATUS["marukyu_shipdiag"])
    except Exception as ex:
        STATUS["marukyu_shipdiag"] = {"error": str(ex)[:80]}
        print("  marukyu shipping list unavailable:", str(ex)[:80])
    return STATUS.get("marukyu_ship")


def marukyu(opts):
    """Every size of every matcha. Sizes and prices are public; stock per size is only shown to
    logged-in members, so `available` stays None unless MARUKYU_EMAIL / MARUKYU_PASSWORD are set."""
    session = retrying(requests.Session())
    session.headers.update(SESSION.headers)
    prev = opts.get("_prev") or []          # last known items (passed in by run.py)
    prev_by_url = {}
    for it in prev:
        prev_by_url.setdefault(it["url"], []).append(it)
    batch = int(opts.get("pages_per_run", 24))  # the shop blocks fast bursts (~30 pages), so rotate, slowly
    # Quick pulse (every few minutes between full checks): read only the catalogue pages - as a member they already
    # show which products are in stock - and open a product page only when a product is new or just came back.
    quick = bool(opts.get("_quick"))
    if quick:
        batch = int(opts.get("quick_pages", 6))
    member = marukyu_login(session)
    STATUS["marukyu"] = "member" if member else "guest"
    if not member:
        msg = "Marukyu member login not active: MARUKYU_COOKIE is empty, so stock can't be read (guest mode)"
        print(("::warning::" if os.environ.get("GITHUB_ACTIONS") else "  ") + msg)
    if member and not quick:
        # Diagnostics (no account data): can members see stock for ALL products on one page?
        # 1) stock classes on the logged-in catalogue page, 2) the WooCommerce product feed (403 for guests).
        diag = {}
        try:
            lp = BeautifulSoup(session.get(opts["list_url"], timeout=40).text, "html.parser")
            cls = [c for li in lp.select("li.product") for c in (li.get("class") or []) if "stock" in c or "backorder" in c]
            diag["list_classes"] = dict(collections.Counter(cls))
            diag["list_text_sold_out"] = sum(1 for li in lp.select("li.product")
                                             if re.search(r"sold out|out of stock|在庫切れ", li.get_text(" ", strip=True), re.I))
            api = session.get("https://www.marukyu-koyamaen.co.jp/english/shop/wp-json/wc/store/v1/products",
                              params={"per_page": 2, "type": "variable"}, timeout=40)
            diag["store_api_status"] = api.status_code
            diag["store_api_has_stock"] = "is_in_stock" in api.text or "stock_status" in api.text
        except Exception as ex:
            diag["error"] = str(ex)[:120]
        STATUS["marukyu_diag"] = diag
        print("  marukyu diagnostics:", diag)
    if member:
        MK_SESSION["s"] = session
        marukyu_read_ship(session)     # read on every check, and again just before alerts go out (run.py)
    cards, seen_urls = [], set()
    lis = []
    for n, list_url in enumerate([opts["list_url"]] + list(opts.get("extra_list_urls", []))):
        r = session.get(list_url, timeout=40)
        r.raise_for_status()
        lis += [(li, n > 0) for li in BeautifulSoup(r.text, "html.parser").select("li.product")]
    for li, extra in lis:
        a = li.select_one("a[href]")
        if not a or a["href"] in seen_urls:
            continue
        for sp in li.select(".woocs_price_code:not(.woocs_price_JPY)"):
            sp.decompose()
        name_el = li.select_one(".product-name, .woocommerce-loop-product__title, h4, h2")
        name = name_el.get_text(" ", strip=True) if name_el else li.get_text(" ", strip=True)[:60]
        img = li.select_one("img")
        img = (img.get("data-src") or img.get("src") or "") if img else ""
        flash = li.select_one(".product-flash")
        if flash and flash.get_text(strip=True) not in name:
            name = f"{name} ({flash.get_text(strip=True)})"
        if extra and not is_matcha(name):      # seasonal catalogue also has sencha, sweets... keep matcha only
            continue
        seen_urls.add(a["href"])
        seq = re.search(r"\d+", li.get("id") or "")
        cls = li.get("class") or []
        cards.append((a["href"], name, img, "outofstock" in cls, int(seq.group()) if seq else None, "instock" in cls))

    # Visit order: products we've never seen; then (when logged in) products whose stock is still unknown;
    # then the ones checked longest ago.
    # Visit order: never seen -> (member) products the catalogue marks in stock, so per-size stock and restocks are
    # caught every run -> stock still unknown -> checked longest ago. Out-of-stock products need no visit: the
    # catalogue already says every size is sold out.
    def visit_key(card):
        url, in_stock = card[0], card[5]
        olds = prev_by_url.get(url)
        if not olds:
            return (0, "")
        if member and in_stock:
            return (1, "")
        unknown = member and any(o.get("available") is None for o in olds)
        return (2 if unknown else 3, min((o.get("checked_at") or "") for o in olds))
    if quick:
        def wanted(card):
            olds = prev_by_url.get(card[0])
            if not olds:
                return True                                   # new product
            return member and card[5] and not any(o.get("available") for o in olds)   # just came back in stock
        to_fetch = {c[0] for c in cards if wanted(c)}
        to_fetch = {c[0] for c in sorted((c for c in cards if c[0] in to_fetch), key=visit_key)[:batch]}
    else:
        to_fetch = {c[0] for c in sorted(cards, key=visit_key)[:batch]}

    items, debug_saved, blocked = [], False, False
    for url, name, img, listing_out, seq, _listing_in in cards:
        slug = url.rstrip("/").rsplit("/", 1)[-1]
        rows = None
        if url in to_fetch and not blocked:
            time.sleep(POLITE_DELAY * 3.5)
            resp = session.get(url, timeout=40)
            if resp.status_code in (403, 429):
                blocked = True          # back off for this run; keep last known data
            elif resp.ok:
                d = BeautifulSoup(resp.text, "html.parser")
                form = d.select_one(".variations_form")
                if member and form is not None and not debug_saved and os.environ.get("MARUKYU_DEBUG"):
                    # Saves only the size/stock block of one product page (no account details) to tune the parser.
                    Path(__file__).with_name("marukyu_debug.html").write_text(str(form), encoding="utf-8")
                    debug_saved = True
                rows = d.select(".product-form-row")
                page_taste = taste(page_desc(d))
        if rows is None:
            # not checked this run (or blocked): carry forward what we knew, without the bookkeeping fields
            olds = prev_by_url.get(url)
            if olds:
                for o in olds:
                    keep = {k: o.get(k) for k in ("key", "product", "variant", "url", "image", "price", "regular",
                                                  "available", "kind", "taste")}
                    keep["key"] = o["id"].split(":", 1)[1]
                    keep["product"], keep["image"] = name, img or o.get("image", "")
                    if listing_out:
                        keep["available"] = False
                    keep["carried"] = True
                    keep["listed_seq"] = seq
                    items.append(keep)
            else:
                items.append({"key": f"{slug}:?", "product": name, "variant": "", "url": url, "image": img,
                              "price": None, "regular": None, "available": False if listing_out else None,
                              "kind": kind_of(name), "carried": True})
            continue
        for row in rows:
            for sp in row.select(".woocs_price_code:not(.woocs_price_JPY)"):
                sp.decompose()
            sku = row.select_one(".pa-sku dd")
            size = row.select_one(".pa-size dd")
            price = row.select_one(".price")
            avail = False if listing_out else (_marukyu_row_stock(row) if member else None)
            items.append({
                "key": f"{slug}:{sku.get_text(strip=True) if sku else row.get('data-variation_id', '')}",
                "product": name, "variant": size.get_text(" ", strip=True) if size else "", "url": url,
                "image": img, "price": yen(price.get_text(" ", strip=True)) if price else None, "regular": None,
                "available": avail, "kind": kind_of(name), "taste": page_taste, "listed_seq": seq,
            })
    return items


# --------------------------------------------------------------------------- Hoshino (EC-CUBE 4 + Inertia)
def hoshino(opts):
    items, seen_cls = [], set()
    for cid in opts["category_ids"]:
        page = 1
        while True:
            _, text = soup(f"https://www.hoshitea.com/shop/item?category_id={cid}&page={page}")
            m = re.search(r'data-page="([^"]*)"', text)
            if not m:
                raise RuntimeError("Hoshino page data not found (site layout changed?)")
            props = json.loads(htmllib.unescape(m.group(1)))["props"]
            for p in props.get("products", []):
                if cid != opts["category_ids"][0] and not is_matcha(p.get("name", "")):
                    continue        # limited/seasonal categories: matcha only
                img = ""
                if p.get("product_images"):
                    img = p["product_images"][0].get("image_path") or ""
                for c in p.get("product_classes", []) or []:
                    if not c.get("visible", 1) or c.get("del_flg") or c["id"] in seen_cls:
                        continue
                    seen_cls.add(c["id"])
                    p1, p2 = yen(c.get("price01")), yen(c.get("price02"))
                    price = p2 or p1
                    stock_ok = bool(c.get("stock_unlimited")) or (c.get("stock") or 0) > 0
                    raw_name = p["name"]
                    tst = taste(clean_text(" ".join(str(p.get(k) or "") for k in
                                                    ("description_list", "description_detail", "note"))))
                    if re.search(r"SOLD\s*OUT|品切|売切", raw_name, re.I):
                        stock_ok = False  # the shop marks sold-out items in the product name
                    items.append({
                        "key": str(c["id"]),
                        "product": re.sub(r"[【\[]\s*(SOLD\s*OUT|品切れ?|売切れ?)\s*[】\]]", "", raw_name, flags=re.I).strip(),
                        "variant": c.get("product_code") if len(p.get("product_classes")) > 1 else "",
                        "url": f"https://www.hoshitea.com/shop/item/detail/{p['id']}",
                        "image": img,
                        "price": price,
                        "regular": p1 if p1 and p2 and p1 > p2 else None,
                        "available": stock_ok,
                        "kind": kind_of(p["name"]),
                        "taste": tst,
                        "listed_at": p.get("create_date"),
                        "shop_updated": c.get("update_date"),
                    })
            pg = props.get("pagination") or {}
            if page >= (pg.get("last_page") or 1):
                break
            page += 1
    return items


# --------------------------------------------------------------------------- Kanbayashi Shunsho (w2 Commerce)
def shunsho(opts):
    base = "https://shop.shunsho.co.jp"
    list_url = (f"{base}/Form/Product/ProductList.aspx?shop=0&bid=shunsho&dpcnt=100&swrd="
                + requests.utils.quote(opts.get("keyword", "抹茶")))
    s, _ = soup(list_url)
    products = []
    for it in s.select(".product-list__item"):
        a = it.select_one(".detail__name a[href]")
        if not a:
            continue
        name = a.get_text(" ", strip=True)
        if not is_matcha(name):
            continue
        img = it.select_one("img")
        products.append((name, urljoin(base, a["href"]), urljoin(base, img["src"]) if img else ""))
    items = []
    for name, url, img in products:
        time.sleep(POLITE_DELAY)
        d, _ = soup(url)
        tst = taste(page_desc(d))
        blocks = d.select(".multiVariation__contents-block")
        if not blocks:  # single-variation product page
            blocks = [d]
        for i, b in enumerate(blocks):
            label_el = b.select_one(".multiVariation__color")
            label = label_el.get_text(" ", strip=True) if label_el else ""
            vid = b.select_one("input[id$=hfVariation]")
            cart = b.find("a", id=re.compile(r"lbCartAdd"), string=re.compile("カートに入れる"))
            msg = b.select_one(".valStockMessageMain")
            msg = msg.get_text(" ", strip=True) if msg else ""
            pm = re.search(r"[¥￥]\s*([\d,]+)", label)
            price = yen(pm.group(1)) if pm else None
            items.append({
                "key": vid["value"] if vid else f"{url}#{i}",
                "product": name,
                "variant": re.sub(r"[\s　]*[¥￥][\d,]+.*$", "", label).strip(),
                "url": url,
                "image": img,
                "price": price,
                "regular": None,
                "available": bool(cart) and "在庫切" not in msg and "品切" not in msg,
                "kind": kind_of(name),
                "taste": tst,
            })
    return items


# --------------------------------------------------------------------------- Fukujuen (futureshop)
def fukujuen(opts):
    items = []
    budget = 8  # new description pages fetched per run
    for url in opts["category_urls"]:
        s, _ = soup(url)
        for desc in s.select(".block-goods-detail-j--goods-description"):
            a = desc.select_one(".block-goods-detail-j--goods-name a[href]")
            if not a:
                continue
            card = desc.parent
            name = a.get_text(" ", strip=True)
            var = desc.select_one(".variation-name")
            price_el = desc.select_one(".js-enhanced-ecommerce-goods-price, .block-goods-detail-j--price")
            img = card.select_one("img")
            sold = desc.select_one(".block-goods-detail-j--soldoutcomment")
            sold_txt = sold.get_text(" ", strip=True) if sold else ""
            items.append({
                "key": a["href"].strip("/").rsplit("/", 1)[-1],
                "product": name,
                "variant": var.get_text(" ", strip=True).strip("（）()") if var else "",
                "url": urljoin(url, a["href"]),
                "image": urljoin(url, img.get("data-src") or img.get("src")) if img else "",
                "price": yen(price_el.get_text(" ", strip=True)) if price_el else None,
                "regular": None,
                "available": not ("SOLD" in sold_txt.upper() or "品切" in sold_txt or "売切" in sold_txt),
                "kind": kind_of(name),
            })
            it = items[-1]
            num = re.sub(r"\D", "", it["key"])
            it["listed_seq"] = int(num) if num else None
            tst = cached(opts.get("_prev"), it["url"], "taste")
            if tst is None and budget > 0 and it["kind"] == "powder":
                budget -= 1
                time.sleep(POLITE_DELAY)
                try:
                    tst = taste(page_desc(soup(it["url"])[0]))
                except Exception:
                    tst = None
            if tst is not None:
                it["taste"] = tst
    return items


# --------------------------------------------------------------------------- Morihan (MakeShop) sale page
def morihan(opts):
    """Morihan (MakeShop): sale prices from the sale page, plus per-item stock for matcha tea.
    Each size is its own item page; in stock = 'add to cart' button, sold out = restock-mail button."""
    base = "https://www.tea-and-coffee.shop"
    items = {}

    def code(href):
        return href.rstrip("/").rsplit("/", 1)[-1]

    # 1) matcha items from the shop search (sizes are separate items). The search has several pages (48 results each)
    #    and its order changes, so every page is read - page 1 alone once missed most of the matcha.
    first = opts.get("search_url", f"{base}/view/search?search_keyword=%E6%8A%B9%E8%8C%B6")
    s, _ = soup(first)
    lis = s.select("li.item-list")
    pages = sorted({urljoin(base, a["href"]) for a in s.select("a[href]")
                    if re.search(r"/view/search\?page=\d+", a["href"])},
                   key=lambda u: int(re.search(r"page=(\d+)", u).group(1)))[:8]
    for u in pages:
        time.sleep(POLITE_DELAY)
        lis += soup(u)[0].select("li.item-list")
    for li in lis:
        a = li.select_one(".item-list-name a[href]")
        if not a:
            continue
        name = a.get_text(" ", strip=True)
        if not is_matcha(name):
            continue
        img = li.select_one("img")
        pr = li.select_one(".item-list-price")
        items[code(a["href"])] = {
            "key": code(a["href"]), "product": name, "variant": "", "url": urljoin(base, a["href"]),
            "image": img.get("src", "") if img else "", "price": yen(pr.get_text(" ", strip=True)) if pr else None,
            "regular": None, "available": None, "kind": kind_of(name),
        }

    # 2) sale page: discounted prices
    s, _ = soup(opts["sale_url"])
    for a in s.select("a.sale_item[href]"):
        info = a.select_one(".sale_item_info")
        name = info.get_text(" ", strip=True) if info else ""
        if "茶" not in name and not is_matcha(name):  # skip coffee etc.
            continue
        before, after, off = a.select_one(".before_price"), a.select_one(".after_price"), a.select_one(".price_off")
        price = yen(after.get_text(" ", strip=True)) if after else None
        regular = yen(before.get_text(" ", strip=True)) if before else None
        img = a.select_one("img")
        it = items.setdefault(code(a["href"]), {
            "key": code(a["href"]), "product": name if name.startswith("森半") else "森半 " + name, "variant": "",
            "url": urljoin(opts["sale_url"], a["href"]), "image": img.get("src", "") if img else "",
            "available": None, "kind": kind_of(name)})
        it["price"] = price
        it["regular"] = regular if regular and price and regular > price else None
    for it in items.values():
        num = re.sub(r"\D", "", it["key"])
        it["listed_seq"] = int(num) if num else None

    # 3) stock for matcha tea items (one page each; skip sweets/goods to stay polite)
    for it in items.values():
        if it["kind"] != "powder":
            continue
        time.sleep(POLITE_DELAY)
        try:
            d, _ = soup(it["url"])
        except Exception:
            continue
        it["taste"] = taste(page_desc(d))
        hrefs = [a["href"] for a in d.find_all("a", href=True)]
        cart = any(h.startswith(("#makeshop-item-cart-entry-url", "#makeshop-item-sku-cart-entry-url")) for h in hrefs)
        restock = any(h.startswith(("#makeshop-item-restock-url", "#makeshop-item-sku-restock-url")) for h in hrefs)
        if cart:
            it["available"] = True
        elif restock:
            it["available"] = False
    return list(items.values())


# --------------------------------------------------------------------------- w2 Commerce list pages (Ochamura)
def w2_list(opts):
    """Shops on w2 Commerce whose category list marks sold-out items ('item__soldout'), so one page per
    category gives stock for every item (each size is its own item)."""
    items = []
    for url in opts["category_urls"]:
        s, _ = soup(url)
        for it in s.select(".product-list__item"):
            a = it.select_one(".detail__name a[href]")
            if not a:
                continue
            name = a.get_text(" ", strip=True)
            pid = re.search(r"pid=([^&]+)", a["href"])
            img = it.select_one(".item__image img")
            price = it.select_one(".detail__price--sale, .detail__price--normal")
            regular = it.select_one(".detail__price--normal") if it.select_one(".detail__price--sale") else None
            p, r = (yen(price.get_text(" ", strip=True)) if price else None), (yen(regular.get_text(" ", strip=True)) if regular else None)
            items.append({
                "key": pid.group(1) if pid else a["href"],
                "product": name,
                "variant": "",
                "url": urljoin(url, a["href"]),
                "image": urljoin(url, img["src"]) if img and img.get("src") else "",
                "price": p,
                "regular": r if r and p and r > p else None,
                "available": it.select_one(".item__soldout") is None,
                "kind": kind_of(name),
                "taste": taste(name),
                "listed_seq": int(pid.group(1)) if pid and pid.group(1).isdigit() else None,
            })
    return items


ADAPTERS = {
    "w2_list": w2_list,
    "shopify": shopify,
    "marukyu": marukyu,
    "hoshino": hoshino,
    "shunsho": shunsho,
    "fukujuen": fukujuen,
    "morihan": morihan,
}
