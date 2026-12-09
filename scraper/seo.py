"""Search-engine / AI-readable copies of the site, built at deploy time from site/data (nothing is committed).

    python scraper/seo.py _public

Writes into the deploy folder (default _public):
  stock.html    plain HTML stock list (every shop, every matcha, sizes, stock, price, link to the official shop)
  sitemap.xml   the public pages for Google
  llms.txt      a short plain-text guide for AI assistants
and adds a <noscript> summary to index.html. Browsers with JavaScript (every normal visitor) never show it,
so the live site looks exactly the same; crawlers that don't run JavaScript can still read the content.
The private prices page is never mentioned.
"""

import html
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "site" / "data"
BASE = (os.environ.get("SITE_URL") or "https://sipu-matcha.github.io/matcha-tracker/").rstrip("/") + "/"
HKT = timezone(timedelta(hours=8))
SOCIAL = [("Instagram", "https://www.instagram.com/sipu.matcha/"), ("Threads", "https://www.threads.net/@sipu.matcha"),
          ("Telegram", "https://t.me/sipumatchawatch")]


def load(name, default):
    try:
        return json.loads((DATA / name).read_text(encoding="utf-8-sig"))
    except Exception:
        return default


def esc(s):
    return html.escape(str(s or ""), quote=True)


def safe_url(u):
    u = str(u or "")
    return esc(u) if re.match(r"https?://", u) else "#"


def yen(n, cur="JPY"):
    if not n:
        return ""
    sym = {"JPY": "¥", "HKD": "HK$", "TWD": "NT$", "USD": "US$"}.get(cur or "JPY", (cur or "") + " ")
    return f"{sym}{n:,.0f}"


def when(iso):
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(HKT).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return ""


# Same product grouping as the live site (site/app.js splitSize), so every count here matches the site.
SIZE_PAREN = re.compile(r"\s*[(（][^()（）]*?(\d+(?:\.\d+)?\s*[gｇ])[^()（）]*[)）]")
SIZE_RE = re.compile(r"[\s　]*[\[［／/]?\s*(\d+(?:\.\d+)?\s*[gｇ](?:\s*[×x]\s*\d+\S*?)?\s*(?:チャック袋入|缶入り?|袋入り?|箱入り?|缶|袋|箱|Box|Bag|Can|box|bag|can)?(?:\s*[（(][^)）]*[)）])?)\s*[\]］]?")


def split_size(it):
    name = (it.get("product") or "").strip()
    size = (it.get("variant") or "").strip() if it.get("variant") and it.get("variant") != "from" else ""
    if size:
        i = name.rfind(size)
        if i > 0:
            name = name[:i] + re.sub(r"^入り?", "", name[i + len(size):], count=1)
        name = re.sub(r"\s*[(（]\s*(large pack|大容量)?\s*[)）]", "", name, count=1, flags=re.I)
        return re.sub(r"[\s　／/]+$", "", name).strip() or it.get("product", ""), size
    m = SIZE_PAREN.search(name)
    if m:
        return name.replace(m.group(0), "", 1).strip(), re.sub(r"^[(（]|[)）]$", "", m.group(0).strip())
    m = SIZE_RE.search(name)
    if m and m.start() > 0:
        return re.sub(r"[\s　／/]+$", "", name[:m.start()] + name[m.end():]).strip(), m.group(1).strip()
    return name, ""


def build():
    brands = sorted(load("brands.json", {"brands": []})["brands"], key=lambda b: b.get("priority", 99))
    items_doc = load("items.json", {"items": []})
    items = [i for i in items_doc["items"] if not i.get("missing") and i.get("kind") != "other"]
    events = load("events.json", {"events": []})["events"]
    names = load("names_zh.json", {"names": {}}).get("names", {})
    updated = when(items_doc.get("updated", "")) + " HKT"

    def zh(brand, product):
        best = ""
        for en, z in names.get(brand, []):
            if en.lower() in product.lower() and len(en) > len(best):
                best, hit = en, z
        return hit if best else ""

    # products per shop (sizes grouped under the product)
    shops = []
    for b in brands:
        prods = {}
        for it in items:
            if it.get("brand") == b["id"]:
                base, size = split_size(it)
                prods.setdefault(base, []).append({**it, "variant": size or it.get("variant") or ""})
        rows = []
        for name, sizes in prods.items():
            sizes.sort(key=lambda s: s.get("price") or 0)
            rows.append({"name": name, "zh": zh(b["id"], name), "sizes": sizes, "url": sizes[0].get("url"),
                         "in": any(s.get("available") is True for s in sizes),
                         "out": all(s.get("available") is False for s in sizes)})
        rows.sort(key=lambda r: (not r["in"], r["name"].lower()))
        shops.append({"b": b, "rows": rows, "n_in": sum(r["in"] for r in rows), "n": len(rows)})

    # restocked today (Hong Kong time) and still in stock, one line per product
    today = datetime.now(HKT).date()
    in_stock = {i["id"]: i for i in items if i.get("available") is True}
    restocks, seen = [], set()
    for e in events:
        it = in_stock.get(e.get("id"))
        try:
            day = datetime.fromisoformat(e["ts"].replace("Z", "+00:00")).astimezone(HKT).date()
        except Exception:
            continue
        key = (it["brand"], split_size(it)[0]) if it else None
        if e.get("type") == "restock" and it and day == today and key not in seen:
            seen.add(key)
            restocks.append({**it, "product": key[1]})
    return brands, shops, restocks, updated, items_doc.get("updated", "")


def stock_page(shops, restocks, updated):
    total = sum(s["n"] for s in shops)
    total_in = sum(s["n_in"] for s in shops)
    bname = {s["b"]["id"]: s["b"] for s in shops}
    shop_names = "、".join(s["b"].get("name_ja") or s["b"]["name"] for s in shops)
    desc = (f"日本抹茶即時庫存：{shop_names}等 {len(shops)} 間茶舖，共 {total} 款抹茶，現有 {total_in} 款有貨。"
            f"Live stock of {total} Japanese matcha from {len(shops)} shops, {total_in} in stock.")
    out = [f"""<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>日本抹茶庫存及補貨一覽 Japanese Matcha Stock List · Matcha Watch</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{BASE}stock.html">
<link rel="icon" href="sipu-cup.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:title" content="日本抹茶庫存及補貨一覽 · Matcha Watch">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{BASE}stock.html">
<meta property="og:image" content="{BASE}og.png">
<style>
body{{font:16px/1.6 system-ui,-apple-system,"Segoe UI","Noto Sans TC",sans-serif;color:#24301f;background:#f6f7f1;margin:0}}
main{{max-width:960px;margin:0 auto;padding:24px 16px 48px}}
a{{color:#2f5b22}} h1{{font-size:1.6rem;margin:.2em 0}} h2{{margin:1.8em 0 .3em;font-size:1.25rem}}
.top{{display:inline-block;margin:6px 0 4px;padding:8px 14px;background:#2f5b22;color:#fff;border-radius:999px;text-decoration:none}}
.note,.meta{{color:#5b6653;font-size:.92rem}} table{{width:100%;border-collapse:collapse;margin:.4em 0;font-size:.95rem}}
th,td{{text-align:left;padding:6px 8px;border-bottom:1px solid #dfe5d6;vertical-align:top}} th{{color:#5b6653;font-weight:600}}
.in{{color:#2f6b1f;font-weight:600}} .out{{color:#9a3b2c}} .unk{{color:#777}} ul{{padding-left:1.2em}}
</style>
</head>
<body><main>
<p class="meta"><a href="./">Matcha Watch 日本抹茶圖鑑・即時庫存</a> › 庫存一覽 Stock list</p>
<h1>日本抹茶庫存及補貨一覽<br><small>Japanese matcha stock list</small></h1>
<p>{esc(desc)}</p>
<p class="meta">最後更新 Last updated：{esc(updated)}。每 15–30 分鐘自動更新 Updated automatically every 15–30 minutes.</p>
<a class="top" href="./">打開即時追蹤及補貨通知 Open the live tracker &amp; alerts →</a>
"""]
    out.append("<h2>今日補貨 Restocked today</h2>")
    if restocks:
        out.append("<ul>")
        for it in restocks:
            b = bname.get(it["brand"], {})
            out.append(f'<li><a href="{safe_url(it.get("url"))}" rel="nofollow noopener">{esc(it["product"])}</a> – '
                       f'{esc(b.get("name_ja", ""))} {esc(b.get("name", ""))}</li>')
        out.append("</ul>")
    else:
        out.append("<p class='note'>今日暫未有補貨。No restocks so far today.</p>")

    out.append("<h2>茶舖 Shops</h2><ul>")
    for s in shops:
        b = s["b"]
        out.append(f'<li><a href="#{esc(b["id"])}">{esc(b.get("name_ja", ""))} {esc(b["name"])}</a> – '
                   f'{s["n_in"]} / {s["n"]} 款有貨 in stock</li>')
    out.append("</ul>")

    for s in shops:
        b = s["b"]
        out.append(f'<h2 id="{esc(b["id"])}">{esc(b.get("name_ja", ""))} {esc(b["name"])}</h2>')
        out.append(f'<p class="meta">{s["n_in"]} / {s["n"]} 款有貨 in stock · '
                   f'<a href="{safe_url(b.get("shop_url"))}" rel="nofollow noopener">官方網店 Official shop</a></p>')
        if not s["rows"]:
            continue
        out.append("<table><thead><tr><th>抹茶 Matcha</th><th>規格及價錢 Sizes &amp; price</th><th>庫存 Stock</th></tr></thead><tbody>")
        for r in s["rows"]:
            name = esc(r["name"]) + (f"<br><small>{esc(r['zh'])}</small>" if r["zh"] else "")
            sizes = "<br>".join(esc(" ".join(x for x in [z.get("variant") or "", yen(z.get("price"), z.get("currency"))] if x))
                                for z in r["sizes"])
            stock = "<br>".join(
                '<span class="in">有貨 In stock</span>' if z.get("available") is True
                else '<span class="out">售罄 Sold out</span>' if z.get("available") is False
                else '<span class="unk">不明 Unknown</span>' for z in r["sizes"])
            out.append(f'<tr><td><a href="{safe_url(r["url"])}" rel="nofollow noopener">{name}</a></td>'
                       f"<td>{sizes}</td><td>{stock}</td></tr>")
        out.append("</tbody></table>")

    out.append(f"""<h2>關於 About</h2>
<p class="note">非官方粉絲項目，與以上茶舖無關，亦未獲其認可；購買前請以官方網店為準。
Unofficial fan project, not affiliated with or endorsed by any shop listed. Always confirm on the official shop before buying.</p>
<p class="note">{" · ".join(f'<a href="{u}" rel="noopener">{n}</a>' for n, u in SOCIAL)}</p>
</main></body></html>
""")
    return "\n".join(out)


def noscript_summary(shops, restocks, updated):
    parts = [f'<noscript><section class="seo-summary"><h1>Matcha Watch 日本抹茶圖鑑・即時庫存</h1>'
             f"<p>日本抹茶即時庫存、補貨、新品及優惠通知。Live stock, restock, new-release and discount alerts for "
             f"{len(shops)} Japanese matcha shops. 最後更新 Last updated: {esc(updated)}.</p>"
             f'<p><a href="stock.html">完整庫存一覽 Full stock list</a></p>']
    if restocks:
        parts.append("<h2>今日補貨 Restocked today</h2><ul>" +
                     "".join(f"<li>{esc(it['product'])}</li>" for it in restocks[:30]) + "</ul>")
    parts.append("<h2>茶舖 Shops</h2><ul>")
    for s in shops:
        b = s["b"]
        ins = ", ".join(esc(r["name"]) for r in s["rows"] if r["in"])[:600]
        parts.append(f'<li><a href="stock.html#{esc(b["id"])}">{esc(b.get("name_ja", ""))} {esc(b["name"])}</a>: '
                     f'{s["n_in"]} / {s["n"]} 款有貨 in stock{(" – " + ins) if ins else ""}</li>')
    parts.append("</ul></section></noscript>")
    return "".join(parts)


def llms_txt(shops, updated):
    lines = ["# Matcha Watch 日本抹茶圖鑑・即時庫存", "",
             "> Unofficial, free tracker of stock, restocks, new releases and discounts at popular Japanese matcha shops. "
             "Checked automatically (Marukyu Koyamaen about every 15 minutes, other shops every 30). "
             "Not affiliated with any shop; always confirm on the official shop before buying.", "",
             f"Last updated: {updated}", "",
             "## Pages", "",
             f"- [Live tracker]({BASE}): interactive stock list, latest changes, browser alerts (zh-Hant / English)",
             f"- [Stock list]({BASE}stock.html): plain-HTML list of every shop, matcha, size, price and stock status",
             f"- [Alerts feed (RSS)]({BASE}data/feed.xml): latest restocks, new releases and discounts",
             "- [Telegram alerts](https://t.me/sipumatchawatch): restock / new / discount / sold-out alerts",
             "", "## Shops tracked", ""]
    for s in shops:
        b = s["b"]
        lines.append(f"- {b.get('name_ja', '')} {b['name']}: {s['n_in']} of {s['n']} matcha in stock ({b.get('shop_url', '')})")
    lines += ["", "## Creator", "", "Sipu Matcha - Instagram / Threads @sipu.matcha", ""]
    return "\n".join(lines)


def sitemap(updated_iso):
    day = (updated_iso or datetime.now(timezone.utc).isoformat())[:10]
    urls = [(BASE, "hourly", "1.0"), (BASE + "stock.html", "hourly", "0.8")]
    body = "".join(f"<url><loc>{esc(u)}</loc><lastmod>{day}</lastmod><changefreq>{c}</changefreq><priority>{p}</priority></url>"
                   for u, c, p in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{body}</urlset>\n'


def main(out_dir):
    out = Path(out_dir)
    brands, shops, restocks, updated, updated_iso = build()
    (out / "stock.html").write_text(stock_page(shops, restocks, updated), encoding="utf-8")
    (out / "sitemap.xml").write_text(sitemap(updated_iso), encoding="utf-8")
    (out / "llms.txt").write_text(llms_txt(shops, updated), encoding="utf-8")
    idx = out / "index.html"
    page = idx.read_text(encoding="utf-8")
    marker = "<!-- seo-summary -->"
    added = marker in page
    if added:
        idx.write_text(page.replace(marker, noscript_summary(shops, restocks, updated), 1), encoding="utf-8")
    print(f"seo: stock.html ({sum(s['n'] for s in shops)} matcha), sitemap.xml, llms.txt"
          + (", noscript summary" if added else ", (no summary marker in index.html)"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "_public")
