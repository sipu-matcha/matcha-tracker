"""Price data for the price page (site/price.html).

    python scraper/prices.py backfill    # one-off: official prices from archived shop pages (Internet Archive)
    python scraper/prices.py resale      # refresh resale listings now

run.py calls record_official() on every check and update_resale() once a day.

Files in site/data/:
    price_log.json      our own record of official prices (only changes are stored)
    price_history.json  official prices found in archived copies of the shops' product pages
    resale.json         resale listings (Taiwan marketplace + international resellers) matched to classics.json
"""

import json
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).parent))
from adapters import is_matcha, kind_of  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "site" / "data"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
S = requests.Session()
S.headers.update({"User-Agent": UA, "Accept-Language": "ja,en;q=0.8,zh-TW;q=0.6"})


def load(name, default):
    p = DATA / name
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def save(name, obj):
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def classics():
    return load("classics.json", {"classics": []})["classics"]


def official_item(c, items):
    """The items.json entry for a classic at its reference size (Japanese listing preferred over 【EN】)."""
    cands = [i for i in items if i["brand"] == c["brand"] and not i.get("missing")
             and c["official"].lower() in i["product"].lower()
             and (not c["size"] or c["size"].lower() in (i["product"] + " " + (i.get("variant") or "")).lower())]
    cands.sort(key=lambda i: ("【EN】" in i["product"], "large" in i["product"].lower(), len(i["product"])))
    return cands[0] if cands else None


# --------------------------------------------------------------------------- our own record, every run
def record_official(items, ts):
    log = load("price_log.json", {"prices": {}})
    day = ts[:10]
    changed = 0
    for i in items:
        if i.get("missing") or not i.get("price") or i.get("kind") == "other":
            continue
        cur = i.get("currency", "JPY")
        base = (i.get("base_price") or {}).get("price") if cur != "JPY" else i["price"]
        if not base:
            continue
        rows = log["prices"].setdefault(i["id"], [])
        if not rows or rows[-1][1] != base:
            rows.append([day, base])
            changed += 1
    log["updated"] = ts
    save("price_log.json", log)
    return changed


# --------------------------------------------------------------------------- archived official prices
SHOPIFY_VARIANT = re.compile(r'\{"id":\d+,"price":(\d+),"name":"((?:[^"\\]|\\.)*)","public_title":(null|"((?:[^"\\]|\\.)*)")')


def archived_price(c, html, sku=None):
    """Price (JPY) of the reference size in an archived product page, or None."""
    size = (c["size"] or "").lower()
    if c["brand"] == "marukyu":
        from bs4 import BeautifulSoup
        s = BeautifulSoup(html, "html.parser")
        for r in s.select(".product-form-row"):
            sz = r.select_one(".pa-size dd")
            sk = r.select_one(".pa-sku dd")
            p = r.select_one(".woocs_price_JPY")
            label = (sz.get_text(" ", strip=True) if sz else "").lower()
            code = (sk.get_text(strip=True) if sk else "").upper()
            # older pages may lack the size label: match the product code (SKU) instead
            if p and ((sku and code == sku.upper()) or (label and (not size or size in label))):
                m = re.search(r"[\d,]+", p.get_text())
                if m:
                    return int(m.group().replace(",", ""))
        return None
    found = []
    for m in SHOPIFY_VARIANT.finditer(html):
        cents, name, title = int(m.group(1)), m.group(2), (m.group(4) or "")
        found.append((cents // 100, (name + " " + title).lower()))
    if not found:
        og = re.search(r'og:price:amount"\s+content="([\d.,]+)"', html)
        return int(float(og.group(1).replace(",", ""))) if og else None
    for price, label in found:
        if not size or size in label or len(found) == 1:
            return price
    return None


def backfill(max_snaps=14, only_brand=None):
    items = load("items.json", {"items": []})["items"]
    hist = load("price_history.json", {"history": {}})
    for c in classics():
        if only_brand and c["brand"] != only_brand:
            continue
        if c["brand"] in ("hatoya", "kanbayashi", "fukujuen"):   # non-yen archives / no readable archive
            continue
        it = official_item(c, items)
        if not it:
            print("  no official item for", c["key"])
            continue
        url = re.sub(r"\?.*$", "", it["url"]).replace("https://", "")
        try:
            rows = S.get("http://web.archive.org/cdx/search/cdx", timeout=60, params={
                "url": url, "output": "json", "fl": "timestamp", "filter": "statuscode:200",
                "collapse": "timestamp:6"}).json()[1:]
        except Exception as ex:
            print("  cdx failed", c["key"], ex)
            continue
        stamps = [r[0] for r in rows]
        if len(stamps) > max_snaps:   # spread evenly, always keep the first and last
            step = (len(stamps) - 1) / (max_snaps - 1)
            stamps = sorted({stamps[round(k * step)] for k in range(max_snaps)})
        old = hist["history"].get(c["key"], [])
        keep = [pt for pt in old if len(pt) > 2 and pt[2] != "official"]          # other sources stay
        got = {pt[0]: (pt[1], pt[3] if len(pt) > 3 else None) for pt in old if len(pt) <= 2 or pt[2] == "official"}
        for ts in stamps:
            day = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}"
            if day in got:
                continue
            try:
                html = S.get(f"http://web.archive.org/web/{ts}id_/https://{url}", timeout=60).text
                p = archived_price(c, html, sku=it["key"].split(":")[-1] if c["brand"] == "marukyu" else None)
                if p and p > 50:
                    got[day] = (p, f"https://web.archive.org/web/{ts}/https://{url}")
            except Exception as ex:
                print("   snapshot failed", ts, ex)
            time.sleep(2)
        pts = [[d, v[0], "official", v[1] or f"https://web.archive.org/web/{d.replace('-', '')}/https://{url}"] for d, v in got.items()]
        hist["history"][c["key"]] = sorted(pts + keep)
        print(f"  {c['key']:24} {len(got)} official archived prices")
        save("price_history.json", hist)
    hist["updated"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    hist["source"] = "Internet Archive (web.archive.org) copies of the official product pages"
    save("price_history.json", hist)


# --------------------------------------------------------------------------- Sazen Tea (Uji retailer), 2019-2023
SAZEN_PAGES = {   # a few Sazen product pages per brand; each lists the brand's other teas with "¥ price / grams"
    "marukyu": ["p160-matcha-aoarashi", "p156-matcha-wako", "p154-matcha-unkaku", "p151-matcha-tenju"],
    "yamamasa": ["p825-matcha-samidori", "p823-matcha-ogurayama", "p820-matcha-tennouzan"],
    "horii": ["p337-matcha-uji-mukashi", "p336-matcha-agata-no-shiro"],
}


def sazen_backfill(years=range(2019, 2025), per_year=2):
    """Retail prices on Sazen Tea's archived English pages - fills the years before the official shop pages were archived.
    Points are labelled 'sazen' (a retailer, not the official shop)."""
    hist = load("price_history.json", {"history": {}})
    cl = [c for c in classics() if c["brand"] in SAZEN_PAGES]
    found = {c["key"]: {} for c in cl}
    for brand, pages in SAZEN_PAGES.items():
        mine = [c for c in cl if c["brand"] == brand]
        for page in pages:
            url = f"www.sazentea.com/en/products/{page}.html"
            try:
                rows = S.get("http://web.archive.org/cdx/search/cdx", timeout=60, params={
                    "url": url, "output": "json", "fl": "timestamp", "filter": "statuscode:200", "collapse": "timestamp:6"}).json()[1:]
            except Exception as ex:
                print("  cdx failed", page, ex)
                continue
            stamps = []
            for y in years:
                ys = [r[0] for r in rows if r[0].startswith(str(y))]
                stamps += ys[:: max(1, len(ys) // per_year)][:per_year]
            for ts in stamps:
                try:
                    from bs4 import BeautifulSoup
                    html = S.get(f"http://web.archive.org/web/{ts}id_/https://{url}", timeout=60).text
                    text = BeautifulSoup(html, "html.parser").get_text(" ", strip=True)
                except Exception as ex:
                    print("   snapshot failed", ts, ex)
                    continue
                day = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}"
                for c in mine:
                    m = re.search(r"\b" + re.escape(c["en"]) + r"\b[^¥]{0,260}?¥\s?([\d,]+)\s*/\s*(\d+)", text)
                    if m:
                        price, grams = int(m.group(1).replace(",", "")), int(m.group(2))
                        if grams and price > 100:
                            ref = round(price * c["grams"] / grams)
                            found[c["key"]][day] = [day, ref, "sazen", f"https://web.archive.org/web/{ts}/https://{url}", grams]
                time.sleep(2)
        for c in mine:
            print(f"  {c['key']:24} {len(found[c['key']])} Sazen prices")
    for k, pts in found.items():
        old = [pt for pt in hist["history"].get(k, []) if not (len(pt) > 2 and pt[2] == "sazen")]
        old = [pt if len(pt) > 2 else [pt[0], pt[1], "official", None] for pt in old]
        hist["history"][k] = sorted(old + list(pts.values()))
    hist["updated"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    hist["sources"] = {"official": "Official shop product page, archived by the Internet Archive (web.archive.org)",
                       "sazen": "Sazen Tea (Uji tea retailer) product page, archived by the Internet Archive",
                       "own": "This site's own daily check of the official shop"}
    save("price_history.json", hist)


# --------------------------------------------------------------------------- resale market
RUTEN_QUERY = {"marukyu": "丸久小山園", "ippodo": "一保堂", "yamamasa": "山政小山園", "horii": "堀井七茗園",
               "kanbayashi": "上林春松", "tokichi": "中村藤吉", "giontsujiri": "祇園辻利", "fukujuen": "福壽園 抹茶"}
BRAND_WORDS = {"marukyu": ["marukyu", "koyamaen", "丸久"], "ippodo": ["ippodo", "一保堂"],
               "yamamasa": ["yamamasa", "山政"], "horii": ["horii", "堀井"], "kanbayashi": ["kanbayashi", "上林"],
               "tokichi": ["tokichi", "中村藤吉"], "giontsujiri": ["tsujiri", "辻利"], "fukujuen": ["fukujuen", "福寿園", "福壽園"],
               "hatoya": ["hatoya"]}
RESELLERS = [   # online reseller shops (Shopify search endpoint)
    {"id": "wafuu", "name": "Wafuu", "region": "HK / Macau", "base": "https://wafuu.com", "currency": "JPY"},
    {"id": "japanwithlove", "name": "Japan With Love", "region": "Ships worldwide", "base": "https://japanwithlovestore.com", "currency": "USD"},
    {"id": "japanesetaste", "name": "Japanese Taste", "region": "Ships worldwide", "base": "https://www.japanesetaste.com", "currency": "USD"},
    {"id": "osara", "name": "Osara", "region": "Australia", "base": "https://osara.com.au", "currency": "AUD"},
]
BRAND_JA = {"marukyu": "丸久小山園", "ippodo": "一保堂", "yamamasa": "山政小山園", "horii": "堀井七茗園", "kanbayashi": "上林春松",
            "tokichi": "中村藤吉", "giontsujiri": "辻利", "fukujuen": "福寿園"}


def grams_in(title):
    """Total grams in a listing, counting multi-packs ("40g缶 5個セット", "20g x 3", "30g×2缶")."""
    kg = re.search(r"(\d+(?:\.\d+)?)\s*(?:kg|KG|Kg|公斤|キロ)", title)
    if kg:
        return float(kg.group(1)) * 1000
    m = re.search(r"(\d+(?:\.\d+)?)\s*(?:g|ｇ|G|グラム|克|公克)(?![a-z])", title)
    if not m:
        return None
    g = float(m.group(1))
    q = (re.search(r"(\d+)\s*(?:個|缶|袋|本|箱|点|罐|入り?)\s*(?:セット|組|set)", title, re.I)
         or re.search(r"【\s*(\d+)\s*(?:個|缶|袋)?\s*セット", title)
         or re.search(r"[x×＊*]\s*(\d+)(?!\s*(?:g|ｇ|G))", title[m.end():m.end() + 12]))
    qty = int(q.group(1)) if q else 1
    return g * qty if 1 <= qty <= 50 else g


def matches(c, title, need_brand=True):
    """need_brand=False for reseller-shop searches, where the brand is already part of the search phrase."""
    t = title.lower()
    brand_ok = (not need_brand) or any(w.lower() in t for w in BRAND_WORDS.get(c["brand"], []))
    return any(a.lower() in t for a in c["aliases"]) and brand_ok and is_matcha(title) and kind_of(title) == "powder"



# BigGo price comparison: Hong Kong (collects Carousell 旋轉拍賣 ...) and Taiwan (Shopee 蝦皮, Yahoo拍賣, Coupang, momo ...)
BIGGO = [("https://biggo.hk", "Hong Kong", "HKD"), ("https://biggo.com.tw", "Taiwan", "TWD")]
FLIGHT = re.compile(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', re.S)


def biggo_records(domain, q):
    html = S.get(domain + "/s/" + requests.utils.quote(q), timeout=30).text
    if "Verify to Continue" in html[:3000]:
        return None          # bot check: caller stops using BigGo for this run
    txt = "".join(json.loads('"' + c + '"') for c in FLIGHT.findall(html))
    out = []
    for rc in txt.split('{"nindex":')[1:]:
        t = re.search(r'"title":"((?:[^"\\]|\\.)*)"', rc)
        pr = re.search(r'"price":([\d.]+)', rc)
        cur = re.search(r'"currency":"([A-Z]{3})"', rc)
        st = re.search(r'"store":\{[^{}]*?"name":"([^"]*)"', rc)
        link = re.search(r'"url":"((?:[^"\\]|\\.)*)"', rc)
        if t and pr:
            out.append({"title": json.loads('"' + t.group(1) + '"'), "price": float(pr.group(1)),
                        "currency": cur.group(1) if cur else None, "store": st.group(1) if st else "BigGo",
                        "url": json.loads('"' + link.group(1) + '"') if link else domain})
    return out


def update_resale(force=False):
    res = load("resale.json", {"listings": {}, "updated": None})
    if not force:
        last = max(res.get("updated") or "", res.get("tried") or "")
        if last and datetime.now(timezone.utc) - datetime.fromisoformat(last) < timedelta(hours=20):
            return False
    # note the attempt first: if this scan fails or is cut off, it waits a day instead of retrying on every check
    res["tried"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    save("resale.json", res)
    rates = load("rates.json", {"rates": {"JPY": 1, "HKD": 0.049, "TWD": 0.21, "USD": 0.0063}})["rates"]
    to_jpy = lambda p, cur: round(p / rates.get(cur, 1)) if p else None   # noqa: E731
    cl = classics()
    out = {c["key"]: [] for c in cl}

    def add(c, src, region, title, url, price, cur, available):
        g = grams_in(title)
        out[c["key"]].append({"source": src, "region": region, "title": title[:120], "url": url, "price": price,
                              "currency": cur, "price_jpy": to_jpy(price, cur), "grams": g, "available": available})

    # Ruten 露天 (Taiwan resale marketplace) - one search per brand
    for brand, q in RUTEN_QUERY.items():
        try:
            r = S.get("https://rtapi.ruten.com.tw/api/search/v3/index.php/core/prod", timeout=30,
                      params={"q": q, "type": "direct", "sort": "rnk/dc", "offset": 1, "limit": 40}).json()
            ids = [x["Id"] for x in r.get("Rows", [])]
            prods = []
            for k in range(0, len(ids), 20):
                prods += S.get("https://rtapi.ruten.com.tw/api/prod/v2/index.php/prod", timeout=30,
                               params={"id": ",".join(ids[k:k + 20])}).json()
                time.sleep(1)
            for p in prods:
                for c in cl:
                    if c["brand"] == brand and matches(c, p.get("ProdName", "")):
                        pr = (p.get("PriceRange") or [None])[0]
                        add(c, "露天 Ruten", "Taiwan", p["ProdName"], f"https://www.ruten.com.tw/item/show?{p['ProdId']}",
                            pr, "TWD", (p.get("StockQty") or 0) > 0)
        except Exception as ex:
            print("  ruten failed", brand, ex)
        time.sleep(1.5)

    # Yahoo! Auctions Japan - current listings and items sold in the last ~4 months
    for c in cl:
        bj = BRAND_JA.get(c["brand"])
        name_ja = next((a for a in c["aliases"] if re.search(r"[぀-ヿ一-鿿]", a)), None)
        if not bj or not name_ja:
            continue
        for kind, url in (("listing", "https://auctions.yahoo.co.jp/search/search"),
                          ("sold", "https://auctions.yahoo.co.jp/closedsearch/closedsearch")):
            try:
                html = S.get(url, params={"p": f"{bj} {name_ja}", "n": 50}, timeout=30).text
                m = re.search(r"__NEXT_DATA__[^>]*>(.*?)</script>", html, re.S)
                data = json.loads(m.group(1)) if m else {}
                lst = (((data.get("props", {}).get("pageProps", {}).get("initialState", {}).get("search", {})
                         .get("items", {}).get("listing", {})).get("items")) or [])
                n_added = 0
                for x in lst:
                    title = x.get("title") or ""
                    if not matches(c, title) or not x.get("price"):
                        continue
                    add(c, "Yahoo!オークション", "Japan", title, f"https://auctions.yahoo.co.jp/jp/auction/{x['auctionId']}",
                        x["price"], "JPY", kind == "listing")
                    out[c["key"]][-1]["kind"] = kind
                    out[c["key"]][-1]["date"] = (x.get("endTime") or "")[:10] if kind == "sold" else None
                    n_added += 1
                    if n_added >= 15:
                        break
            except Exception as ex:
                print("  yahoo auctions failed", c["key"], kind, ex)
            time.sleep(2.5)

    # BigGo Hong Kong + Taiwan - gently: one search per brand and site, 10 s apart. BigGo shows a "Verify to
    # Continue" check after bursts of searches; when it appears we stop for the day (never try to get around it)
    # and keep the previous BigGo listings instead.
    BRAND_Q = {"marukyu": "丸久小山園 抹茶", "ippodo": "一保堂 抹茶", "yamamasa": "山政小山園 抹茶", "horii": "堀井七茗園 抹茶",
               "kanbayashi": "上林春松 抹茶", "tokichi": "中村藤吉 抹茶", "giontsujiri": "辻利 抹茶", "fukujuen": "福壽園 抹茶"}
    biggo_blocked = False
    for domain, region, default_cur in BIGGO:
        for brand, q in BRAND_Q.items():
            if biggo_blocked:
                break
            try:
                recs = biggo_records(domain, q)
                if recs is None:
                    biggo_blocked = True
                    print("  BigGo asked for verification - stopping BigGo for today")
                    break
                mine = [c for c in cl if c["brand"] == brand]
                for rec in recs:
                    title = rec["title"]
                    hits = [c for c in mine if matches(c, title)]
                    # a listing must name exactly one classic blend; bundles ("青嵐 五十鈴 又玄") can't be priced per blend
                    named = [c for c in mine if any(a.lower() in title.lower() for a in c["aliases"] if len(a) > 1)]
                    if len(hits) != 1 or len(named) > 1:
                        continue
                    c = hits[0]
                    add(c, f"{rec['store']} (BigGo)", region, title, rec["url"], rec["price"],
                        rec["currency"] or default_cur, True)
                    out[c["key"]][-1]["kind"] = "listing"
            except Exception as ex:
                print("  biggo failed", domain, brand, ex)
            time.sleep(10)
    if biggo_blocked:   # keep yesterday's BigGo rows for blends we couldn't refresh
        for k, rows in res.get("listings", {}).items():
            if k in out and not any("(BigGo)" in x["source"] for x in out[k]):
                out[k] += [x for x in rows if "(BigGo)" in x.get("source", "")]

    # online reseller shops - one search per classic
    for shop in RESELLERS:
        for c in cl:
            try:
                r = S.get(f"{shop['base']}/search/suggest.json", timeout=30,
                          params={"q": c["q"], "resources[type]": "product", "resources[limit]": 10})
                if r.status_code == 429:
                    time.sleep(30)
                    continue
                for p in r.json()["resources"]["results"]["products"]:
                    if matches(c, p["title"], need_brand=False):
                        add(c, shop["name"], shop["region"], p["title"], shop["base"] + p["url"].split("?")[0],
                            float(p["price"]), shop["currency"], bool(p.get("available")))
            except Exception as ex:
                print("  reseller failed", shop["id"], c["key"], ex)
            time.sleep(3)

    for k in out:   # one entry per listing (by its URL, or source + title + price for rows kept from earlier days)
        seen, uniq = set(), []
        for x in out[k]:
            key = x.get("url") or (x.get("source"), x.get("title"), x.get("price"))
            if key not in seen:
                seen.add(key)
                uniq.append(x)
        # Listing links are only used to remove duplicates. They are left out of the published file on purpose:
        # the site never links to resellers (items may be fake), so the raw data shouldn't either.
        out[k] = [{f: v for f, v in x.items() if f != "url"} for x in uniq]
    save("resale.json", {"updated": datetime.now(timezone.utc).replace(microsecond=0).isoformat(), "listings": out,
                         "sources": ["露天 Ruten (Taiwan)"] + [f"{s['name']} ({s['region']})" for s in RESELLERS]})
    print("  resale listings:", sum(len(v) for v in out.values()))
    return True


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "backfill":
        backfill(only_brand=sys.argv[2] if len(sys.argv) > 2 else None)
    elif cmd == "sazen":
        sazen_backfill()
    elif cmd == "resale":
        update_resale(force=True)
    else:
        print(__doc__)
