"""Check every shop once, detect changes, write the website's data files and send alerts.

    python scraper/run.py                # check all brands
    python scraper/run.py ippodo horii   # check only these brands

Writes into site/data/:
    items.json     current state of every tracked item (also the memory between runs)
    events.json    newest-first log of restocks, sell-outs, new releases and sales
    brands.json    per-brand status (last check, counts, errors, scheduled sales)
    feed.xml       RSS feed of the events (subscribe in any feed reader)
    calendar.ics   recurring sale dates (e.g. Morihan's 20th) for calendar apps

Push alerts (optional, set as environment variables / GitHub secrets):
    MARUKYU_EMAIL + MARUKYU_PASSWORD   optional Marukyu member login, unlocks per-size stock there
    NTFY_TOPIC                 free phone push via https://ntfy.sh  (anyone can subscribe to the topic)
    TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID   post to a Telegram chat / channel
    ALERT_KINDS                "powder" (default) = only matcha tea itself, "all" = include sweets
"""

import html as htmllib
import json
import collections
import os
import re
import signal
import sys
import time
import traceback
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

import requests

sys.path.insert(0, str(Path(__file__).parent))
from adapters import ADAPTERS  # noqa: E402
from brands import BRANDS  # noqa: E402

JST = timezone(timedelta(hours=9))
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "site" / "data"
# Owner's off switch: while the file TELEGRAM_PAUSED exists in the repo root, nothing is posted to Telegram
# (alerts are still recorded, the site still updates). Delete the file to resume.
if (ROOT / "TELEGRAM_PAUSED").exists():
    os.environ.pop("TELEGRAM_BOT_TOKEN", None)
    print("Telegram paused (TELEGRAM_PAUSED file present)")
SITE_URL = os.environ.get("SITE_URL", "").rstrip("/")
MAX_EVENTS = 1500
ALERT_TYPES = {"restock", "new", "sale", "price_drop", "scheduled", "soldout", "ship"}   # no official announcements
# official announcements worth a phone alert (releases, restocks, sales, limits)
NEWS_ALERT_RE = re.compile(r"抹茶|matcha|販売|発売|再開|入荷|限定|新茶|release|restock|limited|sale|セール|割引|クーポン", re.I)


def now_iso():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def load(name, default):
    p = DATA / name
    if p.exists():
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            pass
    return default


def save(name, obj):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def label(it):
    return it["product"] + (f" – {it['variant']}" if it.get("variant") else "")


def diff_brand(brand, fresh, items, ts, first_run, rebase=False):
    """Update `items` (dict id -> item) in place with `fresh`; return new events."""
    events = []
    bid = brand["id"]
    seen = set()
    # products we only knew as a placeholder (sizes not fetched yet): their sizes appearing isn't "new"
    placeholder_urls = {i["url"] for i in items.values() if i.get("brand") == bid and i["id"].endswith(":?")}

    def ev(kind, it, **extra):
        e = {"ts": ts, "type": kind, "brand": bid, "brand_name": brand["name"], "brand_ja": brand.get("name_ja", ""),
             "id": it["id"], "title": label(it), "url": it["url"], "price": it.get("price"),
             "regular": it.get("regular"), "kind": it.get("kind"), "image": it.get("image", ""),
             "currency": it.get("currency", "JPY"), "alt_prices": it.get("alt_prices"),
             "shop_time": it.get("shop_updated")}   # the shop's own update time, when it publishes a real per-item one
        e.update(extra)
        events.append(e)

    # Products that vanished together in one check (6+ at the same moment) and now reappear together were a misread
    # page, not a delisting + restock: put them back quietly instead of sending a burst of "restock" alerts.
    fresh_ids = {f"{bid}:{f['key']}" for f in fresh}
    back = [i for i in items.values() if i.get("brand") == bid and i.get("missing") and i["id"] in fresh_ids]
    batch = collections.Counter(i.get("missing_since") for i in back)
    quiet_back = {i["id"] for i in back if rebase or (i.get("missing_since") and batch[i["missing_since"]] >= 6)}
    if quiet_back:
        print(f"  {bid}: {len(quiet_back)} products are back after a misread - restored without alerts")

    for f in fresh:
        iid = f"{bid}:{f['key']}"
        seen.add(iid)
        old = items.get(iid)
        cur = dict(f, id=iid, brand=bid, last_seen=ts, missing=False)
        cur["checked_at"] = (old or {}).get("checked_at") if f.get("carried") else ts
        if old is None:
            cur.update(first_seen=ts, last_change=ts, restock_count=0, last_restock=None, last_soldout=None,
                       sale_since=ts if f.get("regular") else None)
            if not first_run and f["url"] not in placeholder_urls and not iid.endswith(":?"):
                cur["released_at"] = ts          # a genuinely new listing -> "NEW" badge on the site
                ev("new", cur, available=f["available"])
                if f.get("regular"):
                    ev("sale", cur)
            items[iid] = cur
            continue

        for k in ("first_seen", "restock_count", "last_restock", "last_soldout", "last_change", "sale_since"):
            cur[k] = old.get(k)
        was, now = old.get("available"), f.get("available")
        if old.get("missing") and iid in quiet_back:
            pass                                  # misread recovered: no events, stock as read now
        elif old.get("missing") and now is not False:
            # product page came back
            if now:
                cur["restock_count"] = (old.get("restock_count") or 0) + 1
                cur["last_restock"] = ts
                ev("restock", cur, note="back in the shop")
            cur["last_change"] = ts
        elif was is False and now is True:
            cur["restock_count"] = (old.get("restock_count") or 0) + 1
            cur["last_restock"] = ts
            cur["last_change"] = ts
            ev("restock", cur)
        elif was is True and now is False:
            cur["last_soldout"] = ts
            cur["last_change"] = ts
            ev("soldout", cur)

        # Discounts and price changes. For converted currencies (e.g. Hatoya's HK$) use the shop's own base
        # price when we have it; with no base price, skip price events rather than report exchange-rate noise.
        converted = (f.get("currency") or "JPY") != "JPY"
        if converted:
            nb, ob = f.get("base_price") or {}, old.get("base_price") or {}
            f_reg, o_reg, np_, op = nb.get("regular"), ob.get("regular"), nb.get("price"), ob.get("price")
        else:
            f_reg, o_reg, np_, op = f.get("regular"), old.get("regular"), f.get("price"), old.get("price")
        if f_reg and not o_reg:
            cur["sale_since"] = ts
            ev("sale", cur)
        elif not f_reg:
            cur["sale_since"] = None
            if o_reg:
                ev("sale_end", cur)
        # ignore tiny moves (< 3%)
        if op and np_ and abs(np_ - op) / op >= 0.03:
            cur["last_change"] = ts
            if np_ < op and not (f_reg and not o_reg):
                ev("price_drop", cur, old_price=old.get("price") if converted else op)
            elif np_ > op:
                ev("price_up", cur, old_price=old.get("price") if converted else op)
        items[iid] = cur

    # items that vanished from the shop listing (delisted or hidden when sold out)
    # Safety net: if more than half of a shop's products vanish in one check, the shop page was almost certainly
    # misread (a layout or sort-order change, a half-loaded page) - not a mass delisting. Keep them as they were and
    # send no "sold out" alerts; a real delisting is still recorded once the listing reads normally again.
    was = [iid for iid, it in items.items() if it.get("brand") == bid and not it.get("missing")]
    gone = [iid for iid in was if iid not in seen]
    if len(was) >= 6 and len(gone) > len(was) / 2:
        print(f"  {bid}: {len(gone)} of {len(was)} products missing from this read - looks like a misread page, "
              "keeping the last known stock")
        return events
    for iid, it in items.items():
        if it.get("brand") == bid and iid not in seen and not it.get("missing"):
            it["missing"] = True
            it["missing_since"] = ts
            if it.get("available"):
                it["last_soldout"] = ts
                ev("soldout", it, note="removed from the shop")
            it["available"] = False if it.get("available") is not None else None
    return events


def check_news(brand, st, ts):
    """Official announcements (shop blog / news page), checked on every run. New posts become 'news' events;
    on the very first check, only posts from the last 7 days are shown."""
    cfg = brand.get("news")
    if not cfg:
        return []
    from adapters import get
    posts = []
    try:
        text = get(cfg["url"]).text
        if cfg["type"] == "atom":
            for e in re.findall(r"<entry>(.*?)</entry>", text, re.S):
                title = re.search(r"<title[^>]*>(.*?)</title>", e, re.S)
                link = re.search(r'<link[^>]*rel="alternate"[^>]*href="([^"]+)"', e) or re.search(r'<link[^>]*href="([^"]+)"', e)
                pub = re.search(r"<published>(.*?)</published>", e)
                if title:
                    t = htmllib.unescape(re.sub(r"<[^>]+>", "", title.group(1))).strip()
                    posts.append({"id": (link.group(1) if link else t), "title": t,
                                  "url": link.group(1) if link else cfg["url"], "published": pub.group(1) if pub else None})
        elif cfg["type"] == "w2news":
            from bs4 import BeautifulSoup
            soup_ = BeautifulSoup(text, "html.parser")
            for a in soup_.select("a[href*='News']"):
                t = a.get_text(" ", strip=True)
                if len(t) > 6:
                    posts.append({"id": t, "title": t, "url": cfg["url"], "published": None})
    except Exception as ex:
        print(f"  news check failed for {brand['id']}: {ex}")
        return []
    seen = set(st.get("news_seen") or [])
    first = not st.get("news_seen")
    evs = []
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    for p in posts:
        if p["id"] in seen:
            continue
        recent = True
        if first:
            try:
                recent = p["published"] and datetime.fromisoformat(p["published"]) >= week_ago
            except Exception:
                recent = False
        if recent:
            evs.append({"ts": ts, "type": "news", "brand": brand["id"], "brand_name": brand["name"],
                        "brand_ja": brand.get("name_ja", ""), "id": f"{brand['id']}:news:{p['id']}", "title": p["title"],
                        "url": p["url"], "kind": "powder", "shop_time": p["published"],
                        "relevant": bool(NEWS_ALERT_RE.search(p["title"]))})
    st["news_seen"] = list(dict.fromkeys([p["id"] for p in posts] + list(seen)))[:200]
    return evs


def scheduled_events(brand, ts, events_log):
    """Emit a 'scheduled' reminder on the day of a recurring sale (once per day)."""
    sch = brand.get("schedule")
    if not sch or sch.get("kind") != "monthly":
        return []
    today = datetime.now(JST).date()
    if today.day != sch["day"]:
        return []
    tag = f"{brand['id']}:schedule:{today.isoformat()}"
    if any(e.get("id") == tag for e in events_log[:300]):
        return []
    return [{"ts": ts, "type": "scheduled", "brand": brand["id"], "brand_name": brand["name"],
             "brand_ja": brand.get("name_ja", ""), "id": tag, "title": sch["label"] + " is on today",
             "url": brand["shop_url"], "kind": "powder"}]


def next_monthly(day, n=12):
    d = datetime.now(JST).date()
    out, y, m = [], d.year, d.month
    if d.day > day:
        m += 1
    while len(out) < n:
        y2, m2 = y + (m - 1) // 12, (m - 1) % 12 + 1
        out.append(datetime(y2, m2, day).date())
        m += 1
    return out


def write_ics():
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//matcha-stock-tracker//EN", "CALSCALE:GREGORIAN",
             "X-WR-CALNAME:Matcha sales & releases", "X-WR-TIMEZONE:Asia/Tokyo"]
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    for b in BRANDS:
        sch = b.get("schedule")
        if not sch or sch.get("kind") != "monthly":
            continue
        first = next_monthly(sch["day"], 1)[0]
        lines += ["BEGIN:VEVENT", f"UID:{b['id']}-monthly-sale@matcha-tracker", f"DTSTAMP:{stamp}",
                  f"DTSTART;VALUE=DATE:{first:%Y%m%d}", f"DTEND;VALUE=DATE:{first + timedelta(days=1):%Y%m%d}",
                  f"RRULE:FREQ=MONTHLY;BYMONTHDAY={sch['day']}", f"SUMMARY:{sch['label']}",
                  f"URL:{b['shop_url']}", f"DESCRIPTION:{b['name']} {b.get('name_ja', '')} – {b['shop_url']}",
                  "BEGIN:VALARM", "TRIGGER:-PT15H", "ACTION:DISPLAY", f"DESCRIPTION:{sch['label']} tomorrow",
                  "END:VALARM", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    (DATA / "calendar.ics").write_text("\r\n".join(lines) + "\r\n", encoding="utf-8")


TYPE_LABEL = {"restock": "Restocked", "new": "New", "sale": "On sale", "price_drop": "Price drop", "news": "Announcement",
              "soldout": "Sold out", "sale_end": "Sale ended", "price_up": "Price up", "scheduled": "Sale day",
              "ship": "Shipping"}


SYMBOL = {"JPY": "¥", "HKD": "HK$", "USD": "US$"}


def money(n, cur):
    return f"{SYMBOL.get(cur or 'JPY', (cur or '') + ' ')}{n:,}"


def fmt_event(e):
    cur = e.get("currency", "JPY")
    p = f" {money(e['price'], cur)}" if e.get("price") else ""
    if e.get("regular"):
        p += f" (was {money(e['regular'], cur)})"
    elif e.get("old_price"):
        p += f" (was {money(e['old_price'], cur)})"
    return f"{TYPE_LABEL.get(e['type'], e['type'])}: {e['brand_name']} – {e['title']}{p}"


def write_feed(events):
    items = []
    for e in events[:200]:
        dt = datetime.fromisoformat(e["ts"])
        items.append(
            f"<item><title>{escape(fmt_event(e))}</title><link>{escape(e.get('url', ''))}</link>"
            f"<guid isPermaLink=\"false\">{escape(e['id'] + '@' + e['ts'] + e['type'])}</guid>"
            f"<category>{e['type']}</category><pubDate>{format_datetime(dt)}</pubDate></item>")
    xml = ("<?xml version=\"1.0\" encoding=\"UTF-8\"?><rss version=\"2.0\"><channel>"
           "<title>Matcha restock &amp; sale alerts</title>"
           f"<link>{escape(SITE_URL or 'https://example.invalid/')}</link>"
           "<description>Restocks, new releases and discounts from popular Japanese matcha shops</description>"
           + "".join(items) + "</channel></rss>")
    (DATA / "feed.xml").write_text(xml, encoding="utf-8")


# Telegram channel message: Chinese label first (the audience is mostly HK / Taiwan), English beside it.
TG_LABEL = {"restock": "🟢 補貨 Restock", "new": "🆕 新品 New", "sale": "🏷️ 優惠 Sale", "price_drop": "🏷️ 減價 Price drop",
            "soldout": "🔴 售罄 Sold out",
            "scheduled": "📅 優惠日 Sale day", "news": "📣 官方公告 Notice", "ship": "🚚 寄送 Shipping"}
SITE_URL = "https://sipu-matcha.github.io/matcha-tracker/"


_KANJI_CACHE = {}


def kanji_name(e):
    """Japanese / Chinese name for shops whose product titles are in English (Marukyu, Ippodo, Hatoya)."""
    title = e.get("title") or ""
    if re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", title):
        return ""                                   # title already has kanji
    if not _KANJI_CACHE:
        _KANJI_CACHE["items"] = {x["id"]: x for x in load("items.json", {"items": []})["items"]}
        _KANJI_CACHE["names"] = load("names_zh.json", {"names": {}}).get("names", {})
    it = _KANJI_CACHE["items"].get(e.get("id")) or {}
    ja = it.get("product_ja") or ""
    if ja:
        ja = re.sub(r"【[^】]*】", "", ja)                                   # 【12月1日発売】 etc.
        ja = re.sub(r"[(（][^)）]*\d+\s*[gｇ][^)）]*[)）]", "", ja)           # (20g箱)
        ja = re.sub(r"[(（][ぁ-んァ-ヶー・\s]+[)）]", "", ja)                 # reading in kana
        ja = re.sub(r"\s*\d+(?:\.\d+)?\s*[gｇ].*$", "", ja)               # trailing size
        ja = re.sub(r"^抹茶[\s　]+", "", ja)                                  # "抹茶 初昔" -> "初昔"
        return re.sub(r"\s+", " ", ja).strip()
    best, best_len = "", 0
    low = title.lower()
    for m, zh in _KANJI_CACHE["names"].get(e.get("brand"), []):
        if m.lower() in low and len(m) > best_len:
            best, best_len = zh, len(m)
    return best


def telegram_text(b, evs):
    esc = lambda t: htmllib.escape(str(t or ""), quote=True)   # noqa: E731
    lines = [f"<b>{esc(b.get('name_ja') or b['name'])} {esc(b['name'])}</b>"]
    order = {"ship": -1, "restock": 0, "new": 1, "sale": 2, "price_drop": 2, "scheduled": 2, "soldout": 9}
    evs = sorted(evs, key=lambda e: order.get(e["type"], 5))
    for e in evs[:12]:
        cur = e.get("currency", "JPY")
        price = f" · {esc(money(e['price'], cur))}" if e.get("price") else ""
        was = e.get("regular") or (e.get("old_price") if e["type"] == "price_drop" else None)
        if was:
            price += f" <s>{esc(money(was, cur))}</s>"
        title = e.get("title") or ""
        kj = kanji_name(e)
        if kj:   # "Aoarashi – 40g can" -> "Aoarashi 青嵐 – 40g can"; "Hatsu-mukashi 20g Box" -> "Hatsu-mukashi 初昔 20g Box"
            head, sep, rest = title.partition(" – ")
            m = None if sep else re.search(r"\s\d+(?:\.\d+)?\s*g\b", title, re.I)
            if m:
                title = f"{title[:m.start()]} {kj}{title[m.start():]}"
            else:
                title = f"{head} {kj}{sep}{rest}"
        name = esc(title)
        link = e.get("url") or ""
        item = f'<a href="{esc(link)}">{name}</a>' if link.startswith("http") else name
        ship = e.get("ship")
        ship_txt = (f"\n　🚚 寄香港 {'✅' if ship.get('HK') else '❌'} · 寄台灣 {'✅' if ship.get('TW') else '❌'}"
                    if ship else "")
        lines.append(f"{TG_LABEL.get(e['type'], esc(TYPE_LABEL.get(e['type'], e['type'])))} · {item}{price}{ship_txt}")
    if len(evs) > 12:
        lines.append(f"…還有 {len(evs) - 12} 項 / and {len(evs) - 12} more")
    lines.append("")
    lines.append(f'<a href="{SITE_URL}">Matcha Watch</a> · 非官方追蹤，請以官網為準 Unofficial, always check the shop')
    return "\n".join(lines)


TG_WELCOME_VERSION = 2
TG_OLD_WELCOME_MARK = "Matcha Watch 抹茶補貨通知"   # text of the first auto-generated welcome (replaced by version 2)
TG_WELCOME = (
    "歡迎來到 Sipu Matcha！🍵\n"
    "這裡為你整理各大茶舖官網的抹茶補貨、新品及優惠資訊。\n\n"
    "本帳號獨立營運，與任何茶舖無關聯。價格及庫存請以官網資訊為準。如發現資訊有誤，歡迎留言或私訊告訴我！\n\n"
    "歡迎追蹤 @sipu.matcha，掌握最新抹茶資訊及欣賞我的藝術創作。🎨\n\n"
    "Welcome to Sipu Matcha! 🍵\n"
    "Find matcha restocks, new releases and deals gathered from tea shops’ official websites.\n\n"
    "Independently run and not affiliated with any shop. Please check official websites for current prices and availability. "
    "Spot an error? Let me know in a comment or DM!\n\n"
    "Follow @sipu.matcha for the latest matcha updates and my art. 🎨\n\n"
    '🌐 <a href="https://sipu-matcha.github.io/matcha-tracker/">抹茶情報網站 · Matcha Tracker</a>\n'
    '📸 <a href="https://www.instagram.com/sipu.matcha/">Instagram · @sipu.matcha</a>\n'
    '💬 <a href="https://www.threads.net/@sipu.matcha">Threads · @sipu.matcha</a>'
)


def telegram_welcome():
    """Channel intro: post the welcome once, pin it, and remove the older auto-generated welcome.
    Pinning / deleting need the bot's admin rights; until they work this retries on each run (cheap), then stops."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not (tg_token and tg_chat):
        return
    api = f"https://api.telegram.org/bot{tg_token}/"
    state = load("telegram.json", {})
    if state.get("chat") not in (None, tg_chat) or state.get("welcomed_chat") not in (None, tg_chat):
        state = {}                                    # a different channel: start over
    changed = False
    try:
        if state.get("welcome_v", 1 if state.get("welcomed_chat") else 0) < TG_WELCOME_VERSION or not state.get("welcome_id"):
            r = requests.post(api + "sendMessage", timeout=20, json={"chat_id": tg_chat, "text": TG_WELCOME, "parse_mode": "HTML",
                                                                   "disable_web_page_preview": True})
            if not r.ok:
                print("  telegram welcome failed:", r.status_code, r.text[:160])
                return
            state.update({"chat": tg_chat, "welcome_v": TG_WELCOME_VERSION, "welcome_id": r.json()["result"]["message_id"],
                          "pinned": False, "old_deleted": False,
                          "welcomed_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat()})
            changed = True
            print("  telegram: welcome posted")
        if not state.get("pinned"):
            r = requests.post(api + "pinChatMessage", timeout=20, json={"chat_id": tg_chat, "message_id": state["welcome_id"],
                                                                      "disable_notification": True})
            if r.ok:
                state["pinned"] = True; changed = True
                print("  telegram: welcome pinned")
            else:
                print("  telegram pin not allowed yet (give the bot 'Edit messages' / 'Pin messages'):", r.text[:120])
        if not state.get("old_deleted") and tg_chat.startswith("@"):
            # find the old auto-generated welcome on the channel's public page (t.me/s/<name>) and delete it
            page = requests.get(f"https://t.me/s/{tg_chat[1:]}", timeout=20, headers={"User-Agent": "Mozilla/5.0"}).text
            old_ids = [int(m.group(1)) for m in re.finditer(r'data-post="[^/"]+/(\d+)"(.{0,6000}?)</div>\s*</div>', page, re.S)
                       if TG_OLD_WELCOME_MARK in m.group(2) and int(m.group(1)) != state.get("welcome_id")]
            ok = True
            for mid in old_ids:
                r = requests.post(api + "deleteMessage", timeout=20, json={"chat_id": tg_chat, "message_id": mid})
                if r.ok:
                    print("  telegram: old welcome removed", mid)
                else:
                    ok = False
                    print("  telegram delete not allowed yet (give the bot 'Delete messages'):", r.text[:120])
            if ok:
                state["old_deleted"] = True; changed = True
    except Exception as ex:
        print("  telegram welcome failed:", ex)
    if changed:
        save("telegram.json", state)


TG_TEST_FILE = Path(__file__).with_name("telegram_test.txt")   # put a new request id in this file to send one test alert


def telegram_test():
    """Owner-requested preview: send one clearly labelled sample restock alert built from real items, then delete it
    on a later run (about 30 minutes later) so followers aren't misled."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not (tg_token and tg_chat):
        return
    api = f"https://api.telegram.org/bot{tg_token}/"
    state = load("telegram.json", {})
    now = datetime.now(timezone.utc)
    changed = False
    try:
        # remove an earlier test message once it has been up for 20+ minutes
        if state.get("test_msg_id") and not state.get("test_deleted"):
            sent_at = datetime.fromisoformat(state.get("test_sent_at", now.isoformat()))
            if now - sent_at > timedelta(minutes=20):
                r = requests.post(api + "deleteMessage", timeout=20, json={"chat_id": tg_chat, "message_id": state["test_msg_id"]})
                state["test_deleted"] = True; changed = True
                print("  telegram: test alert removed" if r.ok else f"  telegram: could not remove test alert: {r.text[:120]}")
        req = TG_TEST_FILE.read_text(encoding="utf-8").strip() if TG_TEST_FILE.exists() else ""
        if req and state.get("test_req") != req:
            pool = [x for x in load("items.json", {"items": []})["items"]
                    if x.get("available") and x.get("kind") != "other" and not x.get("missing")]
            # a shop with English titles first (shows the kanji names), else any shop with something in stock
            pick_brand = next((bid for bid in ("marukyu", "ippodo", "hatoya") if any(x["brand"] == bid for x in pool)),
                              pool[0]["brand"] if pool else None)
            items = [x for x in pool if x["brand"] == pick_brand][:2]
            evs = [{"type": "restock", "id": x["id"], "brand": x["brand"], "url": x["url"], "price": x.get("price"),
                    "currency": x.get("currency", "JPY"),
                    "title": x["product"] + (f" – {x['variant']}" if x.get("variant") else "")} for x in items]
            if not evs:
                print("  telegram test: nothing in stock to use as a sample")
            if evs:
                b = next(x for x in BRANDS if x["id"] == pick_brand)
                text = "🧪 <b>測試訊息 TEST</b> · 非真實補貨，只供預覽 Not a real restock (preview)\n\n" + telegram_text(b, evs)
                r = requests.post(api + "sendMessage", timeout=20, json={"chat_id": tg_chat, "text": text, "parse_mode": "HTML",
                                                                       "disable_web_page_preview": True})
                if r.ok:
                    state.update({"test_req": req, "test_msg_id": r.json()["result"]["message_id"],
                                  "test_sent_at": now.replace(microsecond=0).isoformat(), "test_deleted": False})
                    changed = True
                    print("  telegram: test alert sent")
                else:
                    print("  telegram test failed:", r.status_code, r.text[:160])
    except Exception as ex:
        print("  telegram test failed:", ex)
    if changed:
        save("telegram.json", state)


MK_LOGIN_URL = "https://www.marukyu-koyamaen.co.jp/english/shop/account"
MK_SECRET_URL = "https://github.com/sipu-matcha/matcha-tracker/settings/secrets/actions/MARUKYU_COOKIE"


def marukyu_expired_text():
    return ("⚠️ <b>丸久小山園會員登入已失效</b>\n"
            "Marukyu member login stopped working, so its stock can't be read.\n\n"
            "需用電腦 Needs a computer (phone browsers can't show the cookie)\n"
            "📱 iPhone：用 Chrome Remote Desktop 連到電腦再做 Use Chrome Remote Desktop to reach your computer\n\n"
            f'1. 🔑 <a href="{MK_LOGIN_URL}">重新登入丸久小山園 Log in to Marukyu</a>（需輸入驗證碼 enter the email code）\n'
            "2. F12 → Network → F5 → 第一項 first entry → 複製 Cookie 值 copy the Cookie value\n"
            "3. 電腦上 On a computer: 雙擊 double-click <code>update_marukyu_cookie.cmd</code> 並貼上 and paste\n"
            f'   或 or: 🔐 <a href="{MK_SECRET_URL}">在 GitHub 更新 MARUKYU_COOKIE Update the secret on GitHub</a>\n\n'
            "其他茶舖照常運作 Other shops are unaffected.")


TG_OWNER_TEST_FILE = Path(__file__).with_name("owner_test.txt")   # new request id -> one private test message


def telegram_owner(api, tg_chat, state):
    """The channel creator's Telegram user id (the person who gets private alerts); cached in telegram.json."""
    if state.get("owner_id"):
        return state["owner_id"]
    r = requests.get(api + "getChatAdministrators", params={"chat_id": tg_chat}, timeout=20).json()
    owner = next((a["user"]["id"] for a in r.get("result", []) if a.get("status") == "creator"), None)
    if owner:
        state["owner_id"] = owner
    return owner


def telegram_owner_test():
    """Owner-requested: one private test message, so the owner sees what a login alert looks like.
    Retries on later runs until it goes through (Telegram refuses it until the owner has pressed Start on the bot)."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    req = TG_OWNER_TEST_FILE.read_text(encoding="utf-8").strip() if TG_OWNER_TEST_FILE.exists() else ""
    if not (tg_token and tg_chat and req):
        return
    state = load("telegram.json", {})
    if state.get("owner_test_req") == req:
        return
    api = f"https://api.telegram.org/bot{tg_token}/"
    try:
        owner = telegram_owner(api, tg_chat, state)
        if not owner:
            print("  owner test: channel creator not found")
            return
        h = load("telegram.json", {}).get("health") or {}
        sample = [{"type": "ship", "brand": "marukyu", "title": "暫停寄台灣 ❌ Not shipping to Taiwan now", "url": ""},
                  {"type": "restock", "brand": "marukyu", "title": "Unkaku (Principal matcha) – 40g can", "price": 7120,
                   "url": "https://www.marukyu-koyamaen.co.jp/english/shop/products/1141020c1", "ship": {"HK": True, "TW": False}}]
        b = next(x for x in BRANDS if x["id"] == "marukyu")
        text = ("🧪 <b>測試訊息 TEST</b> · 只發給你 Only sent to you\n"
                + ("✅ 機器人可在頻道發佈及編輯訊息 Bot can post and edit in the channel" if h.get("ok")
                   else "⚠️ 問題 Issues: " + "; ".join(h.get("issues") or ["not checked yet"]))
                + "\n\n下面是「補貨＋同時停寄台灣」的通知樣式 How an alert looks when Taiwan stops during a restock:\n\n"
                + telegram_text(b, sample) + "\n🔄 寄送狀態已於 16:05 (HKT) 更新 Shipping status updated")
        r = requests.post(api + "sendMessage", timeout=20, json={"chat_id": owner, "text": text, "parse_mode": "HTML",
                                                               "disable_web_page_preview": True})
        if r.ok:
            state.update({"owner_test_req": req, "owner_test_ok": True})
            print("  owner test: private message sent")
        else:
            state["owner_test_ok"] = False
            print("  owner test: Telegram refused (press Start on the bot first):", r.text[:120])
    except Exception as ex:
        print("  owner test failed:", ex)
    save("telegram.json", state)


def marukyu_login_watch():
    """Private Telegram message to the channel's creator when the Marukyu member login stops working, and once
    more when it works again. Uses the channel's creator as the recipient (they must have pressed Start on the bot)."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not (tg_token and tg_chat):
        return
    mk = next((b for b in load("brands.json", {"brands": []})["brands"] if b.get("id") == "marukyu"), None)
    if not mk:
        return
    err = str(mk.get("error") or "")
    if "session expired" in err:
        status = "expired"
    elif mk.get("access") == "guest":
        status = "missing"
    elif mk.get("access") == "member" and not err:
        status = "ok"
    else:
        return                                   # other errors (network etc.): don't alarm
    state = load("telegram.json", {})
    last = state.get("mk_status", "ok")
    if status == last:
        return
    if status == "ok" and last not in ("expired", "missing"):
        state["mk_status"] = "ok"; save("telegram.json", state); return
    api = f"https://api.telegram.org/bot{tg_token}/"
    try:
        owner = telegram_owner(api, tg_chat, state)
        if not owner:
            print("  marukyu watch: channel creator not found"); return
        if status == "ok":
            text = "✅ 丸久小山園會員登入已恢復，庫存再次正常追蹤。\nMarukyu member login works again - stock is being tracked."
        else:
            text = marukyu_expired_text()
        r = requests.post(api + "sendMessage", timeout=20, json={"chat_id": owner, "text": text, "parse_mode": "HTML"})
        if r.ok:
            state["mk_status"] = status
            print("  marukyu watch: owner notified (" + status + ")")
        else:
            print("  marukyu watch: can't message the owner yet (press Start on the bot):", r.text[:120])
    except Exception as ex:
        print("  marukyu watch failed:", ex)
    save("telegram.json", state)


ALERT_REPEAT_HOURS = 3


CATCH_UP_HOURS = 6


def notify(new_events, log=(), items=None, ships=None):
    """`log` (the saved event log) and `items` (current stock) let a run catch up on alerts an earlier run recorded but
    never got to send (cut off by a time limit, a crash, Telegram down): within CATCH_UP_HOURS, restocks still in stock
    and new releases are sent late; stale sold-out / price notes are not."""
    want_all = os.environ.get("ALERT_KINDS", "powder").lower() == "all"
    sent_log = load("alerted.json", {})
    now = datetime.now(timezone.utc)
    # a shipping change is a real event every time it happens (Taiwan can stop, return and stop again in one
    # afternoon), so it is keyed by its time too; restocks etc. are keyed by product
    key = lambda e: (f'{e["type"]}|{e.get("id") or e.get("url") or e.get("title", "")}'
                     + (f'|{e.get("ts")}' if e["type"] == "ship" else ""))
    plain = lambda e: f'{e["type"]}|{e.get("id") or e.get("url") or e.get("title", "")}'  # noqa: E731 (older records)
    sent_at = lambda e: max(sent_log.get(key(e), ""), sent_log.get(plain(e), ""))  # noqa: E731
    new_refs = {id(e) for e in new_events}
    since = (now - timedelta(hours=CATCH_UP_HOURS)).isoformat()
    missed = [e for e in log if id(e) not in new_refs and (e.get("ts") or "") >= since
              and e["type"] in ("restock", "new", "ship") and sent_at(e) < e["ts"]
              and (e["type"] != "restock" or ((items or {}).get(e.get("id")) or {}).get("available") is True)]
    if missed:
        print(f"  catching up on {len(missed)} alert(s) an earlier run didn't send")
    alerts = [e for e in list(new_events) + missed if e["type"] in ALERT_TYPES
              and (want_all or e.get("kind") != "other")    # new releases alert even when "coming soon" / sold out
              and (e["type"] != "news" or e.get("relevant"))]  # announcements: only matcha/release/sale-related
    # never send the same alert twice within a few hours (e.g. overlapping runs, or a shop page that flickers)
    recent = (now - timedelta(hours=ALERT_REPEAT_HOURS)).isoformat()
    fresh = [e for e in alerts if sent_log.get(key(e), "") < recent]
    if len(fresh) < len(alerts):
        print(f"  skipped {len(alerts) - len(fresh)} alert(s) already sent in the last {ALERT_REPEAT_HOURS}h")
    alerts = fresh
    # shipping tags always show the status at the moment of sending (an alert held back from an earlier check could
    # otherwise carry an outdated HK / Taiwan tag next to a newer one)
    cur_ship = {b: {"HK": v.get("HK"), "TW": v.get("TW")} for b, v in (ships or {}).items() if v}
    alerts = [{**e, "ship": cur_ship[e["brand"]]} if e.get("ship") and e["brand"] in cur_ship else e for e in alerts]
    week_ago = (now - timedelta(days=7)).isoformat()
    sent_log = {k: v for k, v in sent_log.items() if v >= week_ago}
    for e in alerts:
        sent_log[key(e)] = now.replace(microsecond=0).isoformat()
    save("alerted.json", sent_log)
    if not alerts:
        return 0
    # one message per brand keeps phones from buzzing 40 times
    by_brand = {}
    for e in alerts:
        by_brand.setdefault(e["brand"], []).append(e)
    topic = os.environ.get("NTFY_TOPIC")
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    sent, tg_sent, tg_last = 0, [], None
    for bid, evs in by_brand.items():
        b = next(x for x in BRANDS if x["id"] == bid)
        kinds = sorted({TYPE_LABEL[e["type"]] for e in evs})
        title = f"{b['name']} {b.get('name_ja', '')}: {', '.join(kinds)}"
        body_lines = [fmt_event(e).split(": ", 1)[1].split(" – ", 1)[-1] + f"  [{TYPE_LABEL[e['type']]}]"
                      for e in evs[:12]]
        if len(evs) > 12:
            body_lines.append(f"…and {len(evs) - 12} more")
        body = "\n".join(body_lines)
        link = evs[0]["url"] if len(evs) == 1 else b["shop_url"]
        try:
            if topic:
                requests.post(f"https://ntfy.sh/{topic}", data=body.encode("utf-8"), timeout=20, headers={
                    "Title": title.encode("utf-8"), "Click": link, "Tags": "tea",
                    "Priority": "high" if any(e["type"] == "restock" for e in evs) else "default"})
                sent += 1
            if tg_token and tg_chat:
                r = requests.post(f"https://api.telegram.org/bot{tg_token}/sendMessage", timeout=20, json={
                    "chat_id": tg_chat, "text": telegram_text(b, evs), "parse_mode": "HTML",
                    "disable_web_page_preview": True})   # text only: no copied shop photos
                if not r.ok:
                    print("  telegram failed:", r.status_code, r.text[:200])
                else:
                    sent += 1
                    tg_sent.append({"id": r.json()["result"]["message_id"], "brand": bid,
                                    "ts": now.replace(microsecond=0).isoformat(), "events": evs})
                tg_last = {"ok": r.ok, "at": now.replace(microsecond=0).isoformat(),
                           "error": None if r.ok else f"{r.status_code} {r.text[:120]}"}
                time.sleep(1.5)   # stay well inside Telegram's per-channel rate limit
        except Exception as ex:  # alerts must never break the run
            print("  notify failed:", ex)
            tg_last = {"ok": False, "at": now.replace(microsecond=0).isoformat(), "error": str(ex)[:120]}
    if tg_sent or tg_last:
        st = load("telegram.json", {})
        keep = (now - timedelta(hours=TG_EDIT_HOURS)).isoformat()
        st["recent_alerts"] = ([m for m in st.get("recent_alerts", []) if m.get("ts", "") >= keep] + tg_sent)[-30:]
        if tg_last:
            st["last_send"] = tg_last
        save("telegram.json", st)
    return sent


TG_EDIT_HOURS = 6     # alerts younger than this are corrected in place when a shop's HK / Taiwan shipping changes


def telegram_refresh_shipping(new_events, ships):
    """Marukyu sometimes drops (or restores) Taiwan delivery right in the middle of a restock. When shipping changes,
    re-tag the alerts already posted in the last few hours so none of them still shows the old status."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    changed = {e["brand"] for e in new_events if e["type"] == "ship"}
    if not (tg_token and tg_chat and changed):
        return
    st = load("telegram.json", {})
    hk_time = (datetime.now(timezone.utc) + timedelta(hours=8)).strftime("%H:%M")
    done = 0
    for m in st.get("recent_alerts", []):
        cur = (ships or {}).get(m["brand"])
        if m["brand"] not in changed or not cur:
            continue
        evs = [{**e, "ship": {"HK": cur.get("HK"), "TW": cur.get("TW")}} if e.get("ship") else e
               for e in m["events"] if e["type"] != "ship"]
        old = [e.get("ship") for e in m["events"] if e["type"] != "ship"]
        if not any(e.get("ship") for e in evs) or [e.get("ship") for e in evs] == old:
            continue       # nothing tagged, or already showing the current status (e.g. sent in this same check)
        b = next((x for x in BRANDS if x["id"] == m["brand"]), None)
        if not b:
            continue
        text = telegram_text(b, evs) + f"\n🔄 寄送狀態已於 {hk_time} (HKT) 更新 Shipping status updated"
        try:
            r = requests.post(f"https://api.telegram.org/bot{tg_token}/editMessageText", timeout=20, json={
                "chat_id": tg_chat, "message_id": m["id"], "text": text, "parse_mode": "HTML",
                "disable_web_page_preview": True})
            if r.ok:
                m["events"] = evs; done += 1
            else:
                print("  telegram edit failed:", r.status_code, r.text[:120])
            time.sleep(1.5)
        except Exception as ex:
            print("  telegram edit failed:", ex)
    if done:
        print(f"  telegram: re-tagged shipping on {done} earlier alert(s)")
        save("telegram.json", st)


def telegram_health():
    """Every run, before anything is posted: can the bot still post and edit in the channel? Two silent API calls.
    The result is kept in telegram.json; when it turns bad (or recovers) the channel owner gets one private message."""
    tg_token, tg_chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not (tg_token and tg_chat):
        return None
    api = f"https://api.telegram.org/bot{tg_token}/"
    issues = []
    try:
        me = requests.get(api + "getMe", timeout=20).json()
        if not me.get("ok"):
            issues.append("bot token rejected")
        else:
            cm = requests.get(api + "getChatMember", timeout=20,
                              params={"chat_id": tg_chat, "user_id": me["result"]["id"]}).json()
            r = cm.get("result") or {}
            if not cm.get("ok"):
                issues.append("channel not reachable: " + str(cm.get("description"))[:80])
            elif r.get("status") != "administrator":
                issues.append("bot is not a channel admin")
            else:
                if not r.get("can_post_messages"):
                    issues.append("bot can't post messages")
                if not r.get("can_edit_messages"):
                    issues.append("bot can't edit messages")
    except Exception as ex:
        return None          # network hiccup: say nothing, check again next run
    st = load("telegram.json", {})
    prev = (st.get("health") or {}).get("issues")
    st["health"] = {"ok": not issues, "issues": issues,
                    "checked": datetime.now(timezone.utc).replace(microsecond=0).isoformat()}
    if issues != prev and prev is not None:
        try:
            owner = telegram_owner(api, tg_chat, st)
            text = ("⚠️ <b>Matcha Watch Telegram 有問題</b>\n" + "\n".join("• " + i for i in issues)
                    + "\n\n請到頻道設定 → 管理員 → 機器人，開啟「發佈訊息」及「編輯訊息」權限。"
                    if issues else "✅ <b>Matcha Watch Telegram 已恢復正常</b> Telegram is working again.")
            if owner:
                requests.post(api + "sendMessage", timeout=20, json={"chat_id": owner, "text": text, "parse_mode": "HTML"})
        except Exception:
            pass
    save("telegram.json", st)
    print("  telegram health:", "ok" if not issues else issues)
    return not issues


def update_rates():
    """Daily exchange rates (1 JPY = x HKD/TWD/USD) for the site's currency converter. Keeps the old file on failure."""
    try:
        old = load("rates.json", {})
        if old.get("fetched") and datetime.now(timezone.utc) - datetime.fromisoformat(old["fetched"]) < timedelta(hours=6):
            return
        d = requests.get("https://open.er-api.com/v6/latest/JPY", timeout=20).json()
        if d.get("result") == "success":
            rates = {k: d["rates"][k] for k in ("JPY", "HKD", "TWD", "USD", "AUD") if k in d["rates"]}
            save("rates.json", {"base": "JPY", "rates": rates, "updated": d.get("time_last_update_utc"),
                                "fetched": datetime.now(timezone.utc).isoformat(),
                                "source": "https://www.exchangerate-api.com (open.er-api.com)"})
    except Exception as ex:
        print("  exchange rates unavailable:", ex)


# A shop that stops answering must never hold up the others (or the site update): each shop gets a time limit,
# after which it is skipped for this round with its previous data kept (no false sell-outs).
SHOP_SECONDS = {"marukyu": 420}      # Marukyu may need to wait for an emailed login code
SHOP_SECONDS_DEFAULT = 180


class ShopTimeout(BaseException):   # not an Exception, so a shop adapter's own error handling can't swallow it
    pass


def _alarm(seconds):
    if not hasattr(signal, "SIGALRM"):   # Windows (local runs): no time limit
        return
    if seconds:
        def _raise(*_):
            raise ShopTimeout(f"took over {seconds}s - skipped this round, previous data kept")
        signal.signal(signal.SIGALRM, _raise)
    signal.alarm(seconds)


RESALE_SECONDS = 240

def ship_changes(b, st, ship, ts):
    """Compare a fresh HK / TW shipping reading with the last one; returns 'ship' events and stores the new reading."""
    evs, old = [], st.get("ship") or {}
    for c, zh, en in (("TW", "台灣", "Taiwan"), ("HK", "香港", "Hong Kong")):
        if old.get(c) is not None and ship.get(c) != old.get(c):
            on = bool(ship.get(c))
            t_zh = f"現可寄{zh}" if on else f"暫停寄{zh}"
            t_en = f"Ships to {en} again" if on else f"Not shipping to {en} now"
            evs.append({"ts": ts, "type": "ship", "brand": b["id"], "brand_name": b["name"],
                        "brand_ja": b.get("name_ja", ""), "id": f"{b['id']}:ship:{c}",
                        "title": f"{t_zh} {'✅' if on else '❌'} {t_en}", "title_zh": t_zh, "title_en": t_en,
                        "url": b["shop_url"], "kind": "powder", "country": c, "on": on})
            print(f"  {b['id']}: shipping to {en} {'available again' if on else 'stopped'}")
    st["ship"] = {**ship, "checked": ts}
    return evs


FAST_FOR = timedelta(minutes=30)   # after a Marukyu restock / shipping change, check about every 4 minutes for this long

FULL_EVERY = timedelta(minutes=22)   # due on every 2nd run (runs ~14 min apart) -> a full check about every 30 minutes
QUICK_BRANDS = {"marukyu"}           # ...and these also get a light pulse on every run (about every 15 minutes)


def full_due(st, now):
    try:
        return now - datetime.fromisoformat(st["last_full"].replace("Z", "+00:00")) >= FULL_EVERY
    except Exception:
        return True


def apply_shop_notes(items):
    """Fill in hand-read taste tags (scraper/shop_notes.json) for items whose page gave no tags of their own."""
    try:
        notes = json.loads((ROOT / "scraper" / "shop_notes.json").read_text(encoding="utf-8"))["notes"]
    except Exception as e:  # a broken notes file must never stop the stock check
        print("shop notes skipped:", e)
        return
    for it in items:
        t = it.get("taste") or {}
        if t.get("tags"):
            continue
        name = (it.get("product") or "").lower()
        for n in notes:
            if n["brand"] == it.get("brand") and n["match"].lower() in name:
                it["taste"] = {"tags": list(n["tags"]), "use": list(t.get("use") or n.get("use") or [])}
                break


def main(only=None):
    ts = now_iso()
    now = datetime.now(timezone.utc)
    # Matcha only: anything classified as non-matcha (sweets, tools, other teas, mixes...) is not tracked at all
    items = {i["id"]: i for i in load("items.json", {"items": []})["items"] if i.get("kind") != "other"}
    events_log = [e for e in load("events.json", {"events": []})["events"] if e.get("kind") != "other"]
    brand_state = {b["id"]: b for b in load("brands.json", {"brands": []})["brands"]}
    new_events = []

    for b in BRANDS:
        if only and b["id"] not in only:
            continue
        st = brand_state.get(b["id"], {})
        full = bool(only) or full_due(st, now)
        if not full and b["id"] not in QUICK_BRANDS:
            continue                      # checked fully a few minutes ago - leave this shop alone this run
        if full:
            st["last_full"] = ts
        first_run = not any(i.get("brand") == b["id"] for i in items.values())
        print(f"- {b['name']:28}" + ("" if full else " (quick)"), end=" ", flush=True)
        _alarm(SHOP_SECONDS.get(b["id"], SHOP_SECONDS_DEFAULT))
        try:
            title_only = b["options"].get("only_title")
            if title_only:   # products excluded by a title filter were never really "removed from the shop": forget them silently
                for iid in [k for k, v in items.items() if v.get("brand") == b["id"] and not re.search(title_only, v.get("product", ""))]:
                    del items[iid]
            prev = [i for i in items.values() if i.get("brand") == b["id"] and not i.get("missing")]
            fresh = [f for f in ADAPTERS[b["adapter"]]({**b["options"], "_prev": prev, "_quick": not full})
                     if f.get("kind") != "other"]
            _alarm(0)
            if not fresh:
                raise RuntimeError("no products found (shop layout may have changed)")
            # A shop's reader was changed to see more of the shop (brands.py "reader"): its first read is a fresh
            # starting point - products it now sees for the first time aren't "new", and ones a narrower reader had
            # lost aren't "restocked". No alerts from that one read; normal alerts from the next.
            rebase = bool(b.get("reader")) and st.get("reader") != b.get("reader") and not first_run
            evs = diff_brand(b, fresh, items, ts, first_run or rebase, rebase=rebase)
            if rebase:
                print(f"(new reader '{b['reader']}': starting point, {len(evs)} changes recorded without alerts)", end=" ")
                evs = []
            st["reader"] = b.get("reader")
            st.update(last_ok=ts, error=None)
            from adapters import STATUS
            st["access"] = STATUS.get(b["id"])
            st["diag"] = STATUS.get(b["id"] + "_diag")
            if STATUS.get(b["id"] + "_shipdiag") is not None:
                st["ship_diag"] = STATUS.get(b["id"] + "_shipdiag")
            ship = STATUS.get(b["id"] + "_ship")      # shipping to HK / TW (Marukyu; read on every check)
            if ship is not None:
                evs += ship_changes(b, st, ship, ts)
            if st.get("ship"):
                for e in evs:
                    if e.get("type") in ("restock", "new"):
                        e["ship"] = {"HK": st["ship"].get("HK"), "TW": st["ship"].get("TW")}
            print(f"{len(fresh):4} items, {len(evs)} changes" + (" (baseline)" if first_run else ""))
        except (Exception, ShopTimeout) as ex:
            _alarm(0)
            evs = []
            st.update(error=f"{type(ex).__name__}: {ex}"[:300])
            print("ERROR", st["error"])
            if "session expired" in str(ex):
                print("::warning::Marukyu session expired - copy a fresh cookie into the MARUKYU_COOKIE secret")
            traceback.print_exc(limit=1)
        evs += scheduled_events(b, ts, events_log)
        if full:
            evs += check_news(b, st, ts)
        new_events += evs
        st["last_check"] = ts
        brand_state[b["id"]] = st

    # Marukyu restocked: read its shipping list once more right now, seconds before the alerts go out - it sometimes
    # drops Taiwan in the middle of a restock, after this check's first reading.
    mk_b = next((x for x in BRANDS if x["id"] == "marukyu"), None)
    mk_st = brand_state.get("marukyu")
    if mk_b and mk_st and any(e["brand"] == "marukyu" and e["type"] in ("restock", "new") for e in new_events):
        import adapters
        adapters.STATUS.pop("marukyu_ship", None)
        again = adapters.marukyu_read_ship()
        if again:
            new_events += ship_changes(mk_b, mk_st, again, ts)
            for e in new_events:
                if e["brand"] == "marukyu" and e["type"] in ("restock", "new"):
                    e["ship"] = {"HK": again.get("HK"), "TW": again.get("TW")}
    # restock mode: the next checks come every ~4 minutes for a while (the workflow reads fast_until)
    fast_until = load("brands.json", {}).get("fast_until")
    if any(e["brand"] == "marukyu" and e["type"] in ("restock", "new", "ship") for e in new_events):
        fast_until = (datetime.now(timezone.utc) + FAST_FOR).replace(microsecond=0).isoformat()
        print("  restock mode: quicker checks until", fast_until)

    # brand summary for the site
    brands_out = []
    for b in BRANDS:
        mine = [i for i in items.values() if i.get("brand") == b["id"] and not i.get("missing")]
        st = brand_state.get(b["id"], {})
        sch = b.get("schedule")
        brands_out.append({
            **{k: b[k] for k in ("id", "name", "name_ja", "priority", "watch", "shop_url", "notes_url")},
            "schedule": sch, "next_dates": [d.isoformat() for d in next_monthly(sch["day"], 3)] if sch else [],
            "stock_visible": any(i.get("available") is not None for i in mine),
            "total": len(mine), "in_stock": sum(1 for i in mine if i.get("available")),
            "sold_out": sum(1 for i in mine if i.get("available") is False),
            "unknown": sum(1 for i in mine if i.get("available") is None),
            "on_sale": sum(1 for i in mine if i.get("regular")),
            "last_check": st.get("last_check"), "last_ok": st.get("last_ok"), "error": st.get("error"),
            "last_full": st.get("last_full"), "reader": st.get("reader"),
            "ship": st.get("ship"), "ship_diag": st.get("ship_diag"),
            "access": st.get("access"),
            "diag": st.get("diag"),
            "news_seen": st.get("news_seen") or [],
        })

    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    events_log = [e for e in new_events + events_log if (e.get("ts") or "") >= week_ago][:MAX_EVENTS]
    apply_shop_notes(items.values())
    save("items.json", {"updated": ts, "items": sorted(items.values(), key=lambda i: (i["brand"], i["product"]))})
    save("events.json", {"updated": ts, "events": events_log})
    save("brands.json", {"updated": ts, "brands": brands_out, "fast_until": fast_until})
    # Alerts go out right after the data is saved - before the slower extras below (feed, rates, prices), so a slow
    # extra can never hold back or cancel a restock alert.
    ships_now = {k: v.get("ship") for k, v in brand_state.items()}
    telegram_health()
    sent = notify(new_events, events_log, items, ships_now)
    telegram_refresh_shipping(new_events, ships_now)
    write_feed(events_log)
    update_rates()
    # price page: our own record of official prices (every run) + resale listings (once a day)
    try:
        import prices
        prices.record_official(list(items.values()), ts)
        # the daily resale scan (8-10 minutes of deliberately slow, polite searches) runs in its own workflow,
        # resale.yml, so it never delays a stock check or its alerts
    except (Exception, ShopTimeout) as ex:
        print("  price data failed:", ex)
    write_ics()
    telegram_welcome()
    marukyu_login_watch()
    telegram_owner_test()
    telegram_test()
    print(f"Done: {len(new_events)} new events, {sent} alerts sent.")


if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
