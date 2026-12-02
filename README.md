# Matcha Watch 抹茶在庫ウォッチ

Live site: https://sipu-matcha.github.io/matcha-tracker/

Tracks restocks, new releases and discounts for 13 popular Japanese matcha shops and alerts people by phone push, Telegram, RSS, calendar and browser notifications.

| # | Brand | How it's read | Stock visible? |
|---|---|---|---|
| 1 | Marukyu Koyamaen 丸久小山園 | English shop catalogue plus product pages, about 15 per check in rotation because the shop blocks bursts | Per-size prices always. Per-size stock **only with a member login** (see below) |
| 2 | Ippodo Tea 一保堂茶舖 | Shopify feed (global shop) | Yes, per size |
| 3 | Yamamasa Koyamaen 山政小山園 | Shopify feed (yamamasa-koyamaen.com) | Yes, per size |
| 4 | Hoshino Seichaen 星野製茶園 | Shop page data, matcha category | Yes |
| 5 | Horii Shichimeien 堀井七茗園 | Shopify feed (horiishichimeien.com) | Yes, per size |
| 6 | Kanbayashi Shunsho 上林春松本店 | Search "抹茶" plus each product page | Yes, per size |
| 7 | Nakamura Tokichi 中村藤吉本店 | Shopify feed | Yes |
| 8 | Gion Tsujiri 祇園辻利 | Shopify feed | Yes |
| 9 | Fukujuen 福寿園 | Matcha category page | Yes (SOLD OUT label) |
| 10 | Morihan 森半 | Matcha search plus each item page, the sale page, and a calendar entry for the 20th | Yes, per item. Each size is its own item |
| 11 | Hatoya (8108global.com) | Shopify feed, **Hong Kong market (HK$) with Taiwan prices (NT$)** shown alongside. The Japan market shows everything unavailable | Yes, per size |
| 12 | Ochamura お茶村 (ochamura.com, Yame) | Matcha category page; each item shows a SOLDOUT badge | Yes, per item. Each size is its own item |

## Website features

- **Two languages:** Traditional Chinese and English. Use the 中文/EN button; the site follows the browser language the first time.
- **One card per product:** a large photo, then a row for every size with its price, stock status and a ☆ to watch it.
- **Taste notes:** short point-form bullets. Flavour, bitterness and best use are taken from each shop's own description (`scraper/flavor.py`, tags only). "Reviews say" bullets for popular matchas are hand-curated in `site/data/reviews.json`, with source links.
- **Filters and sorting:** filter by brand, status (in stock, sold out, on sale, restocked before), series (Classic or Special: limited, seasonal, premium or single-cultivar) and "Matcha tea only", which hides blends, sweetened mixes, sweets, tools and merch. Sort by price (low→high or high→low) or by listing date (newest or oldest). Prices in other currencies are roughly converted to yen for sorting only.

## Marukyu member stock (optional)

Marukyu shows stock only to logged-in members, and its International Online Shop emails a verification code at every login. So the checker can't log in by itself. Instead it reuses **your own logged-in browser session**. Anyone who has this session value is logged in as you, so treat it like a password: put it only into the test prompt or a GitHub secret, never in a file or a chat.

1. In Chrome or Edge, log in at https://www.marukyu-koyamaen.co.jp/english/shop/account with your email, password and code. Tick **Remember me** so the session lasts longer.
2. Still on that page, press **F12** to open DevTools, then open the **Network** tab and press **F5** to reload.
3. Click the first request (`account`). Under **Request Headers**, find **Cookie**, then right-click its value and copy it.
4. Test it: run `marukyu_login_test.ps1` and paste the value at the hidden prompt. It should say "Member access OK".
5. Online: add it as the GitHub secret `MARUKYU_COOKIE`.

When the session expires (usually after a few weeks, or if you log out on that browser), the Marukyu card stops updating and shows the time of its **last successful update**. Repeat steps 1–3 and update the secret. Logging out of the shop in that browser ends the session, so close the tab instead.

Accounts without a verification code can use the secrets `MARUKYU_EMAIL` and `MARUKYU_PASSWORD` instead.

**Caution:** Marukyu shows stock only to members, and publishing it may go against the shop's terms and could put the account at risk.

## Run it on this PC

```powershell
pip install -r requirements.txt
powershell -ExecutionPolicy Bypass -File run_local.ps1
```
Then open http://localhost:8777. The script checks every 30 minutes and only works while the PC is on.

## Put it online for free (GitHub Pages + Actions)

1. Create a GitHub repository and push this folder to it.
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions**:
   - Secret `NTFY_TOPIC`: a hard-to-guess name such as `matcha-watch-7f3k2`. Put the same value in `site/config.js`.
   - Optional secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` to post into a Telegram channel.
   - Optional variable `ALERT_KINDS=all` to alert on matcha sweets too. The default is matcha tea only.
4. Under **Actions → Check matcha stock → Run workflow**, run it once. After that it runs every 30 minutes and publishes the site.

## How alerts work

- **The first check is a baseline.** Changes are detected from the second check onwards.
- **Restock:** sold out → in stock, or a product that comes back to the shop.
- **New:** a product appears that wasn't there before. This covers seasonal releases, Horii's scheduled drops and Ippodo's new-year teas.
- **Discount:** a compare-at or regular price above the current price, or a price drop.
- **Sale day:** a reminder on recurring sale dates. Morihan's is the 20th.
- Push alerts are grouped into one message per brand per check. Restocks are sent at high priority.

## Adding a shop (e.g. Hatoya)

Add an entry to `scraper/brands.py`. For a Shopify store, set `adapter: "shopify"` and `options: {"base": "https://shop-domain"}`. Other platforms need a small function in `scraper/adapters.py`.

Please be polite: one check every 30 minutes is plenty. Always confirm stock on the official shop.
