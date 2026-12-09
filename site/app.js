(() => {
  "use strict";
  const CFG = window.MATCHA_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // price.html loads this file only for the shared shop rail
  const PRICES = document.body.dataset.page === "prices";
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // ------------------------------------------------------------------ translations
  const I18N = {
    en: {
      title: "Matcha Watch",
      subtitle: "Restocks, new releases and discounts from {n} Japanese tea houses",
      a_tg_h: "Telegram alerts", a_tg_tag: "Mobile & desktop", a_tg_p: "Get free alerts for restocks, new arrivals and offers, even after closing this page. Requires the Telegram app.", a_tg_btn: "Join Telegram channel", a_mob: "Browser alerts aren’t available on mobile yet. Join our Telegram channel to receive alerts.", a_br_h: "Browser alerts", a_br_tag: "Beta · Desktop only", a_br_p: "Once alerts are enabled, keep this tab open. You can switch to another tab and still receive alerts. Alerts may be delayed or missed.", a_br_support: "Supports Chrome, Edge, Firefox and Safari on desktop.", no_tw: "Not shipping to Taiwan now", ship_hk: "Ships to HK", ship_tw: "Ships to Taiwan", ship_tip: "Marukyu's shipping countries when this was spotted", ship_now: "Where Marukyu can ship right now (checked every 15 minutes)", a_br_tip: "Tip: stop the browser putting this tab to sleep. Chrome: Settings → Performance → \"Always keep these sites active\" → Add → sipu-matcha.github.io. Edge: Settings → System and performance → \"Never put these sites to sleep\" → Add.", a_o1: "Restocks & offers for saved variants", a_o2: "New arrivals from all tea shops", a_o3: "Offers & price drops from all tea shops", a_o4: "All matcha restocks", a_o5: "All matcha sell-outs", a_freq: "You may receive frequent alerts.", get_alerts: "Get alerts", intro_k: "Japanese matcha guide · live stock", intro_h: "Find your matcha", intro_p: "Taste notes, prices and restock history for the matcha at 13 Japanese tea shops - search, browse, or take the quiz.", iq_h: "What kind of matcha person are you?", iq_p: "New to matcha or deep into it, a 1-minute quiz finds the matcha that suits you - from what's in stock now.", iq_t1: "New to matcha", iq_t2: "Seasoned drinkers", iq_go: "Take the quiz", quiz_link: "Matcha personality quiz", quiz_short: "Quiz", close_btn: "Close", rv_sources: "{n} sources", rv_rule: "Flavour notes are shown only when at least 2 reviews agree.", privacy_note: "We count anonymous page views with Cloudflare Web Analytics - no cookies and no personal data.", tg_h: "Telegram channel - phones and computers", tg_p: "Get restocks, new releases and sales on your phone, even with this page closed. Free - you only need the Telegram app. Other followers can't see you.", tg_btn: "Follow on Telegram", mobile_unsupported_tg: "Browser notifications don't work on phones - follow the Telegram channel below instead.", beta: "Beta", beta_note: "Beta: works only in a computer browser (Chrome, Edge, Firefox or Safari) while this page is open. Phones are not supported. Notifications may arrive late or be missed.", mobile_unsupported: "Not available on phones: iPhone and Android browsers can't show these notifications. Open this site on a computer to use them.", tab_activity: "Activity", tab_stock: "Stock", tab_watch: "My watchlist",
      chip_restock: "Restocks", chip_new: "New releases", chip_sale: "Discounts", chip_soldout: "Sell-outs", chip_news: "Announcements",
      se_all: "All series", se_classic: "Classic series", se_special: "Special series",
      so_default: "Classics first", so_stock: "Sort: in stock first",
      cur_hkd: "Prices in HK$", cur_twd: "Prices in NT$", cur_usd: "Prices in US$", cur_none: "Original prices only", rate_note: "≈ converted at {d} exchange rates (approximate)", so_price_asc: "Price: low → high", so_price_desc: "Price: high → low", so_new: "Newest first", so_old: "Oldest first",
      special: "Special", t_flavour: "Flavour", t_bitter: "Bitterness", t_use: "Good for", t_reviews: "Reviews online", t_aroma: "Aroma", t_official: "from the shop's description", t_from_reviews: "(reviews)", src_rv: "Reviews", src_off: "Shop", notes_from_rv: "{a} from online reviews", notes_from_off: "{a} from the shop", t_from_official: "(official)",
      bitter_low: "low", bitter: "noticeable",
      tags: { umami: "umami", sweet: "sweet", mellow: "smooth & mellow", rich: "rich / full-bodied", light: "light", fresh: "fresh & bright",
        nutty: "nutty", seaweed: "seaweed / marine", grassy: "grassy / vegetal", floral: "floral", creamy: "creamy", roasted: "roasted",
        fruity: "fruity", cocoa: "cocoa / chocolate", sesame: "sesame", tart: "slightly tart", caramel: "caramel / toffee", astringent: "bitter / astringent", aromatic: "highly aromatic", lingering: "long finish", pine: "piney / woodsy" },
      aromas: { floral: "floral", seaweed: "seaweed / sea breeze", grassy: "fresh grass / spinach", nutty: "nutty", roasted: "toasty / roasted",
        sweet: "sweet", creamy: "creamy", aromatic: "strongly fragrant", pine: "pine" },
      uses: { koicha: "koicha (thick tea)", usucha: "usucha (thin tea)", latte: "lattes", cooking: "cooking & baking", cold: "cold / iced",
        daily: "everyday drinking", ceremony: "tea ceremony" },
      matcha_only: "Matcha tea only", search_ph: "Search e.g. 小倉山, Sayaka, 30g…", all_brands: "All brands",
      st_any: "Any status", st_in: "In stock", st_out: "Sold out", st_sale: "On sale", st_restocked: "Restocked before",
      watch_hint: "Tap ☆ next to any size to watch it. While this page is open you'll get a browser notification when a watched size restocks or goes on sale. For alerts when the page is closed, use",
      watch_hint_link: "phone push, RSS or calendar",
      unofficial: "Unofficial fan project - not affiliated with or endorsed by any of the shops listed. Shop names and logos belong to their owners. Shops can ask to be removed via the feedback button.", footer: "Checked automatically (Marukyu about every 15 minutes, other shops every 30) from each shop's public product pages. Always confirm on the official shop before buying. {marukyu} Hatoya's online shop doesn't sell within Japan, so it is tracked in Hong Kong (HK$) and Taiwan (NT$) prices.",
      push_h: "Phone push (free, no account)",
      push_p: "Install the ntfy app (iOS / Android) from ntfy.sh, tap “+”, and subscribe to this topic:",
      browser_h: "Browser notifications", browser_p: "Star sizes in the Stock tab, keep this page open, and allow notifications.",
      allow_notif: "Enable browser alerts", notif_on: "Notifications on ✓", notif_blocked: "Blocked – allow in browser settings", notif_unsupported: "Not supported in this browser",
      cal_h: "Sale calendar", cal_p: "Adds Morihan's monthly sale (every 20th) with a reminder the evening before.", cal_btn: "Add to calendar (.ics)",
      rss_h: "RSS feed", rss_p: "Every restock, release and discount as a feed.", copy: "Copy", copied: "Copied", done: "Close",
      in_stock: "in stock", sold_out: "sold out", unknown: "unknown", intl_shop: "international shop", browser_how: "Keep this page open in a Chrome tab - you can switch to other tabs or windows and the alerts still pop up. The page fetches new data every 5 minutes (shops are checked every 15-30 minutes). Tip: so Chrome never puts the tab to sleep, open Chrome Settings → Performance → \"Always keep these sites active\" → Add → sipu-matcha.github.io.", np_watched: "Sizes I starred (☆): restock, sale or price drop", np_new: "New matcha releases (any shop)", np_sale: "Discounts and price drops (any shop)", np_soldout: "Every sell-out (any matcha - can be many)", np_restock: "Every restock (any matcha - can be many)", test_notif: "Test notification", n_sent: "Sent ✓", n_test_no: "test {n}", n_test: "Notifications are working.", n_more: "…and {n} more changes", watch_hint_short: "Tap ☆ next to any size to watch it. While this page is open, your browser will notify you when a watched size restocks or goes on sale.", p_in: "in stock", p_out: "sold out", p_unk: "unknown", p_count: "products", sizes_line: "{i} of {s} sizes in stock", to_prices: "Prices", posted_at: "Posted by the shop", member_expired: "Member login expired - update the MARUKYU_COOKIE secret", new_badge: "NEW", st_new: "New (listed in the last month)", summary: "<b>{b}</b> shops · <b>{s}</b> matcha products · <b class=\"ok\">{i}</b> in stock · <b class=\"bad\">{o}</b> sold out", summary_unk: "{u} unknown", summary_sale: "{n} on sale", member_off: "Member login not active - stock can't be read", shop_updated_at: "Shop data updated", detected_at: "Spotted by our check",
      time_note: "Times show when our automatic check (Marukyu about every 15 min, other shops every 30) spotted the change - not a restock or sale time announced by the shop. The actual change may have happened up to one check earlier.", on_sale: "on sale", listed: "listed", sizes: "sizes",
      next_sale: "Next sale: {d}", stock_hidden: "Stock needs member login · tracking sizes & prices", check_failed: "Last updated: {t}", never_updated: "Not updated yet",
      b_in: "In stock", b_out: "Sold out", b_unk: "Stock n/a", from: "from ",
      mk_member: "Marukyu Koyamaen shows stock only to members, so its stock is checked with a member account, about every 2 hours per product.",
      mk_guest: "Marukyu Koyamaen shows stock only to members; its sizes and prices are tracked but stock shows as unknown.",
      g_in: "In stock", g_some: "{n} of {m} sizes in stock", g_out: "Sold out", g_unk: "Stock unknown",
      hist_restock: "Restocked {n}× · last {t}", hist_soldout: "Sold out {t}", hist_re_today: "Restocked today {t}",
      tab_watch_short: "Watchlist", language: "Language", alerts_sub: "Hear about restocks first", all_shops: "All shops", n_shops: "{n} shops",
      popular_in: "Most popular in stock", checked_every: "Checked {t} · every 15-30 min", tag_new: "+{n} new", tag_re: "+{n} restock", tag_sale: "{n} on sale",
      h_in: "{i} of {n} matcha in stock", tile_re: "Restocked today", tile_new: "New releases", tile_sale: "On sale", tile_watch: "My watchlist",
      watch_of: " of {m} in stock", watch_in: "{x} is in stock →", watch_out: "Nothing in stock right now", watch_none: "Star a size to watch it →", rail_show: "Show all {n} shops", rail_hide: "Hide shop list", rail_more: "Scroll for more shops", next_in: "Next check in ~{n} min", next_soon: "Next check any moment",
      open_shop: "Open shop ↗", open_size: "Open this size on the official shop", checked_at: "checked {t}", chip_in: "In", chip_out: "Sold out", chip_unk: "Unknown",
      tag_in: "In stock", tag_out: "Sold out", tag_unk: "Stock unknown", tag_some: "{n}/{m} sizes", fl_sale: "Sale", fl_re: "Restocked {t}",
      count: "{g} products · {s} sizes · {i} sizes in stock",
      no_match: "No items match.", no_watch: "You're not watching anything yet. Open the Stock tab and tap ☆ next to a size.",
      no_events: "No changes yet. The first check records what's in stock; restocks, new releases and discounts show up here from the next check on.",
      no_events_filtered: "No matching changes in the past 7 days.",
      updated: "updated {t}", no_data: "no data yet", load_fail: "could not load data",
      just_now: "just now", min_ago: "{n} min ago", h_ago: "{n} h ago", d_ago: "{n} d ago",
      watch: "Watch", unwatch: "Stop watching", single: "—",
      n_ev: { ship: "Shipping update", restock: "Back in stock now", new: "Newly listed", sale: "On sale", price_drop: "Price dropped", soldout: "Just sold out", scheduled: "Sale day today" }, n_tap: "Click to open the official shop", colon: ": ", ev: { ship: "Shipping", news: "Announcement", restock: "Restocked", new: "New", sale: "On sale", price_drop: "Price drop", soldout: "Sold out", sale_end: "Sale ended", price_up: "Price up", scheduled: "Sale day" },
      n_back: "Back in stock", n_sale: "On sale {p} (was {r})", n_drop: "Price drop {o} → {p}",
      back_in_shop: "back in the shop", removed: "removed from the shop",
    },
    zh: {
      title: "抹茶庫存追蹤",
      subtitle: "追蹤日本 {n} 家茶舖的補貨、新品及優惠",
      a_tg_h: "Telegram 通知", a_tg_tag: "手機及電腦適用", a_tg_p: "免費接收補貨、新品及優惠通知，關閉此網頁後亦可收到。需使用 Telegram 應用程式。", a_tg_btn: "加入 Telegram 頻道", a_mob: "手機暫不支援瀏覽器通知，請加入 Telegram 頻道接收通知。", a_br_h: "瀏覽器通知", a_br_tag: "測試版 · 僅限電腦", a_br_p: "開啟通知後，請保持此網頁分頁開啟；切換至其他分頁亦可接收。通知可能延遲或遺漏。", a_br_support: "支援電腦版 Chrome、Edge、Firefox 及 Safari。", no_tw: "暫停寄台灣", ship_hk: "寄香港", ship_tw: "寄台灣", ship_tip: "偵測到變動時丸久小山園可寄送的地區", ship_now: "丸久小山園目前可寄送的地區（每 15 分鐘確認一次）", a_br_tip: "提示：避免瀏覽器令此分頁休眠。Chrome：設定 →「效能」→ 在「一律保持啟用的網站」新增 sipu-matcha.github.io。Edge：設定 →「系統與效能」→ 在「永不讓這些網站進入睡眠狀態」新增。", a_o1: "已收藏規格的補貨及優惠", a_o2: "所有茶舖的新品", a_o3: "所有茶舖的優惠及減價", a_o4: "所有抹茶補貨", a_o5: "所有抹茶售罄", a_freq: "通知可能較頻密。", get_alerts: "接收通知", intro_k: "日本抹茶圖鑑・即時庫存", intro_h: "找到你的抹茶", intro_p: "13 間日本茶舖的抹茶口味、價錢和補貨紀錄——可以搜尋、逐款瀏覽，或做個測驗。", iq_h: "你是哪一種抹茶人？", iq_p: "新手想入門、老手想找新口味都適用——1 分鐘測驗，從現貨中推薦最適合你的抹茶。", iq_t1: "新手入門", iq_t2: "老手尋新", iq_go: "開始測驗", quiz_link: "抹茶人格測驗", quiz_short: "測驗", close_btn: "關閉", rv_sources: "{n} 個來源", rv_rule: "風味標籤只列出至少兩篇評價一致的描述。", privacy_note: "本網站使用 Cloudflare Web Analytics 統計匿名瀏覽次數，不使用 cookies，亦不收集個人資料。", tg_h: "Telegram 頻道・手機及電腦適用", tg_p: "即使關閉網頁，手機都會收到補貨、新品及優惠通知。免費，只需 Telegram 應用程式；其他追蹤者看不到你。", tg_btn: "在 Telegram 追蹤", mobile_unsupported_tg: "手機無法使用瀏覽器通知，請改用下面的 Telegram 頻道。", beta: "測試版", beta_note: "測試版：只適用於電腦瀏覽器（Chrome、Edge、Firefox、Safari），並需保持網頁開啟；手機暫不支援。通知可能會延遲或遺漏。", mobile_unsupported: "手機暫不支援：iPhone 及 Android 瀏覽器無法顯示這類通知，請在電腦上開啟本網站使用。", tab_activity: "最新動態", tab_stock: "庫存", tab_watch: "我的關注",
      chip_restock: "補貨", chip_new: "新品", chip_sale: "優惠", chip_soldout: "售罄", chip_news: "官方公告",
      se_all: "所有系列", se_classic: "經典系列", se_special: "特別系列",
      so_default: "經典優先", so_stock: "排序：有貨優先",
      cur_hkd: "價格顯示：港幣", cur_twd: "價格顯示：新台幣", cur_usd: "價格顯示：美元", cur_none: "只顯示原價", rate_note: "≈ 按 {d} 匯率換算（約數）", so_price_asc: "價格：低至高", so_price_desc: "價格：高至低", so_new: "最新上架", so_old: "最早上架",
      special: "特別", t_flavour: "風味", t_bitter: "苦澀味", t_use: "適合", t_reviews: "網上評價", t_aroma: "香氣", t_official: "根據官方商品介紹", t_from_reviews: "（評價）", src_rv: "評價", src_off: "官方", notes_from_rv: "{a}來自網上評價", notes_from_off: "{a}來自官方", t_from_official: "（官方）",
      bitter_low: "低", bitter: "明顯",
      tags: { umami: "旨味", sweet: "甘甜", mellow: "圓潤順滑", rich: "濃郁醇厚", light: "清淡", fresh: "清新明亮",
        nutty: "堅果香", seaweed: "海苔／海藻味", grassy: "青草／蔬菜味", floral: "花香", creamy: "奶滑", roasted: "焙炒香",
        fruity: "果香", cocoa: "可可／朱古力", sesame: "芝麻香", tart: "微酸", caramel: "焦糖／太妃糖香", astringent: "帶苦澀", aromatic: "香氣濃郁", lingering: "餘韻悠長", pine: "松木香" },
      aromas: { floral: "花香", seaweed: "海苔／海風香", grassy: "青草／菠菜香", nutty: "堅果香", roasted: "烘焙香",
        sweet: "甜香", creamy: "奶香", aromatic: "香氣濃郁", pine: "松木香" },
      uses: { koicha: "濃茶", usucha: "薄茶", latte: "抹茶拿鐵", cooking: "烹飪及烘焙", cold: "冷泡／冰飲",
        daily: "日常飲用", ceremony: "茶道" },
      matcha_only: "只顯示抹茶", search_ph: "搜尋，例如：小倉山、初昔、30g…", all_brands: "所有品牌",
      st_any: "所有狀態", st_in: "有貨", st_out: "售罄", st_sale: "優惠中", st_restocked: "曾經補貨",
      watch_hint: "按任何規格旁的 ☆ 即可關注。網頁開啟期間，關注的規格補貨或減價時，瀏覽器會通知你。如需在網頁關閉時收到通知，請使用",
      watch_hint_link: "手機推送、RSS 或日曆",
      unofficial: "非官方粉絲項目・與本站列出的任何茶舖無關，亦未獲其認可。茶舖名稱及標誌屬各自擁有者。茶舖如希望被移除，可透過意見回饋聯絡我們。", footer: "系統自動檢查各茶舖（丸久小山園約每 15 分鐘，其他茶舖每 30 分鐘）的公開商品頁面。購買前請以官方網店為準。{marukyu}八十八良葉舎（Hatoya）的網店不向日本境內銷售，因此以香港（HK$）及台灣（NT$）價格追蹤。",
      push_h: "手機推送（免費，毋須註冊）",
      push_p: "從 ntfy.sh 安裝 ntfy 應用程式（iOS／Android），按「＋」並訂閱以下主題：",
      browser_h: "瀏覽器通知", browser_p: "在「庫存」分頁為規格加上星號，保持網頁開啟並允許通知。",
      allow_notif: "開啟瀏覽器通知", notif_on: "已開啟通知 ✓", notif_blocked: "已封鎖，請在瀏覽器設定中允許", notif_unsupported: "此瀏覽器不支援通知",
      cal_h: "優惠日曆", cal_p: "加入森半每月 20 日的優惠日，並於前一晚提醒。", cal_btn: "加入日曆（.ics）",
      rss_h: "RSS 訂閱", rss_p: "所有補貨、新品及優惠消息。", copy: "複製", copied: "已複製", done: "關閉",
      in_stock: "有貨", sold_out: "售罄", unknown: "不明", intl_shop: "國際網店", browser_how: "保持本網頁在 Chrome 分頁開啟即可，期間可切換到其他分頁或視窗，通知照樣彈出。網頁每 5 分鐘讀取一次最新資料（本站每 15 至 30 分鐘檢查各茶舖）。提示：為免 Chrome 令分頁休眠，請到 Chrome 設定 →「效能」→ 在「一律保持啟用的網站」新增 sipu-matcha.github.io。", np_watched: "我加了 ☆ 的規格：補貨、優惠或減價", np_new: "新品上架（所有茶舖）", np_sale: "優惠及減價（所有茶舖）", np_soldout: "所有售罄（任何抹茶，數量可能很多）", np_restock: "所有補貨（任何抹茶，數量可能很多）", test_notif: "測試通知", n_sent: "已發送 ✓", n_test_no: "測試 {n}", n_test: "通知功能正常運作。", n_more: "……另有 {n} 項變動", watch_hint_short: "按任何規格旁的 ☆ 即可關注。網頁開啟期間，關注的規格補貨或減價時，瀏覽器會通知你。", p_in: "款有貨", p_out: "款售罄", p_unk: "款不明", p_count: "款", sizes_line: "{s} 個規格中 {i} 個有貨", to_prices: "價格走勢", posted_at: "官網發佈於", member_expired: "會員登入已過期，請更新 MARUKYU_COOKIE", new_badge: "NEW 新品", st_new: "新品（近 1 個月上架）", summary: "<b>{b}</b> 家茶舖・<b>{s}</b> 款抹茶・<b class=\"ok\">{i}</b> 款有貨・<b class=\"bad\">{o}</b> 款售罄", summary_unk: "{u} 款不明", summary_sale: "{n} 款優惠中", member_off: "會員登入未生效，暫時無法讀取庫存", shop_updated_at: "官網資料更新", detected_at: "本站偵測到",
      time_note: "時間為本站自動檢查（丸久小山園約每 15 分鐘，其他茶舖每 30 分鐘）偵測到變動的時間，並非官方公佈的補貨或優惠時間；實際變動可能早於此時間（最多約一次檢查的間隔）。", on_sale: "優惠中", listed: "已上架", sizes: "個規格",
      next_sale: "下次優惠：{d}", stock_hidden: "庫存需會員登入・追蹤規格及價格", check_failed: "最後更新：{t}", never_updated: "尚未更新",
      b_in: "有貨", b_out: "售罄", b_unk: "庫存不明", from: "",
      mk_member: "丸久小山園只向會員顯示庫存，因此以會員帳戶檢查，每件商品約每 2 小時更新一次。",
      mk_guest: "丸久小山園只向會員顯示庫存；現時只追蹤規格及價格，庫存顯示為「不明」。",
      g_in: "有貨", g_some: "{m} 個規格中 {n} 個有貨", g_out: "售罄", g_unk: "庫存不明",
      hist_restock: "曾補貨 {n} 次・上次 {t}", hist_soldout: "{t}售罄", hist_re_today: "今日 {t} 補貨",
      tab_watch_short: "關注清單", language: "語言", alerts_sub: "第一時間知道補貨", all_shops: "所有茶舖", n_shops: "{n} 家茶舖",
      popular_in: "最受歡迎・現有貨", checked_every: "{t} 檢查・每 15 至 30 分鐘", tag_new: "+{n} 新品", tag_re: "+{n} 補貨", tag_sale: "{n} 款優惠",
      h_in: "{n} 款抹茶中 {i} 款有貨", tile_re: "今日補貨", tile_new: "新品", tile_sale: "優惠中", tile_watch: "我的關注",
      watch_of: "／{m} 個有貨", watch_in: "{x} 有貨 →", watch_out: "暫時全部售罄", watch_none: "為規格加 ☆ 即可關注 →", rail_show: "顯示全部 {n} 家茶舖", rail_hide: "收起茶舖列表", rail_more: "向下捲動查看更多茶舖", next_in: "下次更新：約 {n} 分鐘後", next_soon: "即將更新",
      open_shop: "前往官網 ↗", open_size: "在官網查看此規格", checked_at: "{t} 檢查", chip_in: "有貨", chip_out: "售罄", chip_unk: "不明",
      tag_in: "有貨", tag_out: "售罄", tag_unk: "庫存不明", tag_some: "{n}/{m} 規格", fl_sale: "優惠", fl_re: "{t} 補貨",
      count: "{g} 款・{s} 個規格・{i} 個規格有貨",
      no_match: "沒有符合條件的商品。", no_watch: "你尚未關注任何商品。請到「庫存」分頁，按規格旁的 ☆。",
      no_events: "暫時未有變動。首次檢查只記錄現有庫存，之後的補貨、新品及優惠會在這裏顯示。",
      no_events_filtered: "過去 7 日沒有符合篩選條件的動態。",
      updated: "更新於{t}", no_data: "暫無資料", load_fail: "無法載入資料",
      just_now: "剛剛", min_ago: "{n} 分鐘前", h_ago: "{n} 小時前", d_ago: "{n} 日前",
      watch: "關注", unwatch: "取消關注", single: "—",
      n_ev: { ship: "寄送地區更新", restock: "已補貨，現在有貨", new: "剛剛上架", sale: "優惠中", price_drop: "已減價", soldout: "剛剛售罄", scheduled: "今天是優惠日" }, n_tap: "點擊前往官方網店", colon: "：", ev: { ship: "寄送", news: "官方公告", restock: "補貨", new: "新品", sale: "優惠", price_drop: "減價", soldout: "售罄", sale_end: "優惠結束", price_up: "加價", scheduled: "優惠日" },
      n_back: "已補貨", n_sale: "優惠 {p}（原價 {r}）", n_drop: "減價 {o} → {p}",
      back_in_shop: "重新上架", removed: "已下架",
    },
  };
  const initialLang = store.get("mw.lang", null) || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");

  const state = {
    lang: initialLang,
    brands: [], items: [], events: [], updated: null,
    watch: new Set(store.get("mw.watch", [])),
    brandFilter: "",
    tab: store.get("mw.tab", "activity"),
    railOpen: store.get("mw.rail", false),   // phone view: shop list collapsed by default
    cur: store.get("mw.cur", "HKD"),
    types: new Set(store.get("mw.types2", ["restock", "new", "sale", "news"])),
  };
  const T = (k, vars) => {
    let s = I18N[state.lang][k] ?? I18N.en[k] ?? k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace("{" + a + "}", b);
    return s;
  };
  const locale = () => (state.lang === "zh" ? "zh-HK" : "en");
  const TYPE_GROUP = { ship: "restock", restock: "restock", new: "new", sale: "sale", price_drop: "sale", scheduled: "sale", soldout: "soldout", news: "news" };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // links / images from scraped data: only normal web addresses (or this site's own files), never javascript: etc.
  const escUrl = (u) => { const s = String(u ?? "").trim(); return /^(https?:\/\/|\/\/)/i.test(s) || /^[\w][\w./?=&%-]*$/.test(s) ? esc(s) : "#"; };
  const SYMBOL = { JPY: "¥", HKD: "HK$", TWD: "NT$", USD: "US$" };   // used by money() and fmtMoney()
  const money = (n, cur) => (n || n === 0) ? (SYMBOL[cur || "JPY"] || esc(cur + " ")) + Number(n).toLocaleString("en-US") : "";
  const altMoney = (alt) => alt ? Object.entries(alt).map(([c, v]) => money(v.price, c)).join(" · ") : "";
  function ago(iso) {
    if (!iso) return "";
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 90) return T("just_now");
    if (s < 3600) return T("min_ago", { n: Math.round(s / 60) });
    if (s < 86400) return T("h_ago", { n: Math.round(s / 3600) });
    if (s < 86400 * 30) return T("d_ago", { n: Math.round(s / 86400) });
    return new Date(iso).toLocaleDateString(locale());
  }
  const dayKey = (iso) => new Date(iso).toLocaleDateString(locale(), { weekday: "short", month: "short", day: "numeric" });
  const brandById = (id) => state.brands.find((b) => b.id === id) || { name: id, name_ja: "", priority: 99 };
  const brandName = (b) => state.lang === "zh" ? `${b.name_ja || b.name}` : b.name;
  const brandSub = (b) => state.lang === "zh" ? (b.name_ja ? b.name : "") : b.name_ja;

  // ------------------------------------------------------------------ sizes: group variants of one product
  const SIZE_PAREN = /\s*[(（][^()（）]*?(\d+(?:\.\d+)?\s*[gｇ])[^()（）]*[)）]/;
  const SIZE_RE = /[\s　]*[\[［／/]?\s*(\d+(?:\.\d+)?\s*[gｇ](?:\s*[×x]\s*\d+\S*?)?\s*(?:チャック袋入|缶入り?|袋入り?|箱入り?|缶|袋|箱|Box|Bag|Can|box|bag|can)?(?:\s*[（(][^)）]*[)）])?)\s*[\]］]?/;
  function splitSize(it) {
    let name = it.product.trim();
    let size = it.variant && it.variant !== "from" ? it.variant.trim() : "";
    if (size) {
      const i = name.lastIndexOf(size);
      if (i > 0) name = name.slice(0, i) + name.slice(i + size.length).replace(/^入り?/, "");
      name = name.replace(/\s*[(（]\s*(large pack|大容量)?\s*[)）]/i, "");   // "Midori (large pack 100g)" -> "Midori"
      return { base: name.replace(/[\s　／/]+$/, "").trim() || it.product, size };
    }
    let m = name.match(SIZE_PAREN);
    if (m) return { base: name.replace(m[0], "").trim(), size: m[0].trim().replace(/^[(（]|[)）]$/g, "") };
    m = name.match(SIZE_RE);
    if (m && m.index > 0) return { base: (name.slice(0, m.index) + name.slice(m.index + m[0].length)).replace(/[\s　／/]+$/, "").trim(), size: m[1].trim() };
    return { base: name, size: "" };
  }
  function groupItems(list) {
    const groups = new Map();
    for (const it of list) {
      const { base, size } = splitSize(it);
      const key = it.brand + "|" + base;
      if (!groups.has(key)) groups.set(key, { key, brand: it.brand, name: base, image: it.image, url: it.url, kind: it.kind, sizes: [] });
      const g = groups.get(key);
      if (!g.image && it.image) g.image = it.image;
      g.sizes.push({ ...it, size });
    }
    for (const g of groups.values()) {
      g.sizes.sort((a, b) => (a.price || 0) - (b.price || 0));
      g.anyIn = g.sizes.some((s) => s.available === true);
      g.anySale = g.sizes.some((s) => s.regular);
    }
    return [...groups.values()];
  }

  const SPECIAL_RE = /limited|seasonal|special|premium|new year|christmas|celebration|gorigari|single[- ]?(origin|cultivar)|gold|限定|季節|新抹茶|迎春|正月|年賀|口切|大福茶|冷用|受注|竜王戦|記念|単一品種|自園|別製|特撰|ノエル/i;
  const isSpecial = (g) => g.sizes.some((s) => SPECIAL_RE.test(s.product + " " + (s.variant || "")));
  // ---- currency conversion (daily rates: 1 JPY = x HKD / TWD / USD) ----
  let RATES = { JPY: 1, HKD: 0.049, TWD: 0.21, USD: 0.0063 };   // replaced by data/rates.json
  let RATES_DATE = "";
  const toJPY = (n, cur) => n / (RATES[cur || "JPY"] || 1);
  function convert(n, from, to) { return (n || n === 0) ? toJPY(n, from) * (RATES[to] || 1) : null; }
  function fmtMoney(n, cur) {
    if (n == null) return "";
    const dec = cur === "USD" ? (n < 100 ? 2 : 0) : 0;
    return (SYMBOL[cur] || esc(cur + " ")) + Number(n).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  // "≈ HK$185" in the viewer's chosen currency, unless the price is already in it
  function approx(n, from) {
    const to = state.cur;
    if (!to || !n || (from || "JPY") === to) return "";
    return "≈ " + fmtMoney(convert(n, from || "JPY", to), to);
  }
  const groupPrice = (g) => Math.min(...g.sizes.map((s) => s.price ? toJPY(s.price, s.currency) : Infinity));
  // Listing order: the shop's own listing date when it has one; otherwise its product numbers, which some shops
  // issue in sequence (only comparable within the same brand). Items with neither go last.
  function groupListed(g) {
    const ts = g.sizes.map((s) => Date.parse(s.listed_at || "")).filter((x) => !isNaN(x));
    const seq = g.sizes.map((s) => s.listed_seq).filter((x) => typeof x === "number");
    return { t: ts.length ? Math.min(...ts) : null, seq: seq.length ? Math.min(...seq) : null };
  }
  function cmpListed(a, b, dir) {   // dir = -1 newest first, 1 oldest first
    const A = groupListed(a), B = groupListed(b);
    if (A.t != null && B.t != null) return dir * (A.t - B.t);
    if (a.brand === b.brand && A.seq != null && B.seq != null) return dir * (A.seq - B.seq);
    const ka = A.t != null || A.seq != null, kb = B.t != null || B.seq != null;
    return (kb ? 1 : 0) - (ka ? 1 : 0);
  }

  let REVIEWS = [];
  let LINEUP = {};
  let NAMES_ZH = { names: {}, schools: [] };
  let CLASSICS = [];
  const SYNC_MIN = 15;   // a check runs about every 15 minutes (Marukyu each time, other shops every 30 minutes)
  // shop logos for the rail, linked from each shop's own site (a shop without a clear small logo keeps its kanji tile)
  const LOGO = {
    marukyu: "https://www.marukyu-koyamaen.co.jp/english/shop/wp-content/themes/motoan-shop-en/images/favicon.png",
    ippodo: "https://global.ippodo-tea.co.jp/cdn/shop/files/favicon_ippodo.png?width=192",
    yamamasa: "https://yamamasa-koyamaen.com/cdn/shop/files/logo_yoko_320x.png?v=1625548257",
    hoshino: "https://www.hoshitea.com/assets/img/shared/logo.png",
    horii: "https://horiishichimeien.com/cdn/shop/files/logo2022.png?v=2203885685821730293",
    kanbayashi: "https://shop.shunsho.co.jp/Contents/ImagesPkg/touch-icon.png",
    tokichi: "https://tokichi.jp/cdn/shop/files/symbol_inkblack_2127ee73-c64c-4f41-a084-bf2818b49409.svg",
    giontsujiri: "https://shop.giontsujiri.co.jp/cdn/shop/files/android-icon-192x192.png?v=1656923668",
    fukujuen: "https://www.fukujuen.com/img/usr/common/logos/logo_type_01.svg",
    morihan: "https://gigaplus.makeshop.jp/morihan1836/assets/apple-touch-icon.png",
    hatoya: "https://8108global.com/cdn/shop/files/09182E84-1F1F-4A46-8BAB-532959ED3D4D.jpg?v=1738678926&width=200",
    ochamura: "https://www.ochamura.com/Contents/ImagesPkg/favicon/apple-touch-icon.png",
    atami: "logos/atami.png",
  };
  // shop locations for the rail (EN, 中文); Hatoya is tracked through its international shop
  const CITY = { marukyu: ["Uji", "宇治"], ippodo: ["Kyoto", "京都"], yamamasa: ["Uji", "宇治"], hoshino: ["Yame", "八女"], horii: ["Uji", "宇治"],
    kanbayashi: ["Uji", "宇治"], tokichi: ["Uji", "宇治"], giontsujiri: ["Kyoto", "京都"], fukujuen: ["Kyoto", "京都"], morihan: ["Uji", "宇治"],
    hatoya: ["HK$ · NT$ shop", "港幣・台幣網店"], ochamura: ["Fukuoka", "福岡"], atami: ["Atami", "熱海"] };

  // ---- Chinese-version names: original Japanese kanji or a Chinese translation ----
  function longestMatch(list, name) {
    let best = null, len = 0;
    for (const [m, zh] of list || []) {
      if (name.toLowerCase().includes(m.toLowerCase()) && m.length > len) { best = zh; len = m.length; }
    }
    return best;
  }
  function cleanJa(t) {
    return t.replace(/【[^】]*】/g, "").replace(/[(（][ぁ-んァ-ヶー・\s]+[)）]/g, "")
      .replace(SIZE_RE, " ").replace(/[(（]\s*[)）]/g, "").replace(/^\d{4,}\s+/, "").replace(/\s+/g, " ").trim();
  }
  function zhName(g) {
    return zhNameBase(g);
  }
  function zhNameBase(g) {
    let name = g.name.replace(/【EN】/g, "").replace(/_n(?=[\s　【]|$)/g, "").replace(/^\d{4,}\s+/, "").trim();   // drop leading shop product codes
    if (state.lang !== "zh") return name;
    name = name.replace(/【[A-Za-z0-9 &.'-]+】/g, "").trim();   // drop romanised tags like 【OKUMIDORI】
    const ja = g.sizes.find((x) => x.product_ja)?.product_ja;
    if (ja) return cleanJa(ja).replace(/^抹茶[\s　]+/, "");
    name = name.replace(/^抹茶[\s　]+/, "");
    const mapped = longestMatch(NAMES_ZH.names[g.brand], name);
    if (mapped) return mapped;
    const school = longestMatch(NAMES_ZH.schools, name);
    if (school) {
      const m = name.match(/Favored Matcha\s+(.+?)(\s*\(|$)/i);
      const blend = m ? m[1].replace(/\(GOLD\)/i, "（金）").trim() : "";
      const gold = /\(GOLD\)/i.test(name) && !blend.includes("金") ? "（金）" : "";
      return `${school} ${blend}${gold}`.trim();
    }
    return name.replace(/\s*\((Principal matcha|Limited Edition Teas|Matcha for Cooking|Sweetened Matcha)\)/i, "");
  }
  const SIZE_ZH = [[/refill pack/gi, "補充裝"], [/single-serve stick/gi, "獨立條裝"], [/pcs in box/gi, "支盒裝"],
    [/large pack/gi, "大包裝"], [/packets?/gi, "包"], [/\bcans?\b/gi, "罐"], [/\bbox(es)?\b/gi, "盒"], [/\bbags?\b/gi, "袋"],
    [/\bsifter\b/gi, "篩"], [/\bin\b/gi, ""]];
  function sizeLabel(t) {
    if (!t || state.lang !== "zh") return t;
    let out = t;
    for (const [re, zh] of SIZE_ZH) out = out.replace(re, zh);
    return out.replace(/\s+/g, " ").replace(/\(\s*/g, "（").replace(/\s*\)/g, "）").trim();
  }
  function zhTitleForEvent(e) {
    if (e.type === "ship") return (state.lang === "zh" ? e.title_zh : e.title_en) || e.title;
    if (state.lang !== "zh") return e.title;
    const it = state.items.find((x) => x.id === e.id);
    if (!it) return e.title;
    const { base, size } = splitSize(it);
    const name = zhName({ brand: it.brand, name: base, sizes: [it] });
    return size ? `${name} – ${sizeLabel(size)}` : name;
  }
  // position in the brand's core classic lineup (longest matching name wins), or -1
  function lineupIndex(g) {
    const list = LINEUP[g.brand] || [];
    let best = -1, bestLen = 0;
    const name = g.name.toLowerCase();
    list.forEach((m, i) => { const k = m.toLowerCase(); if (name.includes(k) && k.length > bestLen) { best = i; bestLen = k.length; } });
    return best;
  }
  // 0 = core classic lineup, 1 = limited / special editions, 2 = everything else
  const tierOf = (g) => (isSpecial(g) ? 1 : lineupIndex(g) >= 0 ? 0 : 2);
  const reviewFor = (g) => REVIEWS.find((r) => r.brand === g.brand && g.name.toLowerCase().includes(r.match.toLowerCase()));

  // taste notes as an icon trio: a small round icon, the label, then the values as plain text
  const NOTE_ICON = {
    flavour: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19c3-4 6-7 9-9"/>',
    aroma: '<path d="M3 9h10a3 3 0 1 0-3-3"/><path d="M3 14h14a3 3 0 1 1-3 3"/><path d="M3 19h6"/>',
    use: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3c0 1.5 1 1.5 1 3M12.5 3c0 1.5 1 1.5 1 3"/>',
    bitter: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
  };
  function noteCard(label, values, src, icon) {
    return { label, src, html: `<li class="note"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${NOTE_ICON[icon]}</svg></span>` +
      `<b>${esc(label)}</b><span class="nv">${values.map((v) => `<span>${esc(v)}</span>`).join("")}</span></li>` };
  }
  // one quiet line saying where the notes come from
  function notesSource(items) {
    const join = (a) => a.join(state.lang === "zh" ? "、" : ", ");
    const rv = items.filter((x) => x.src === "rv").map((x) => x.label);
    const off = items.filter((x) => x.src !== "rv").map((x) => x.label);
    const parts = [];
    if (rv.length) parts.push(T("notes_from_rv", { a: join(rv) }));
    if (off.length) parts.push(T("notes_from_off", { a: join(off) }));
    return parts.length ? `<p class="notes-src">${esc(parts.join(" · "))}</p>` : "";
  }

  // Keep taste notes consistent: fragrance is an aroma, opposites can't both be true, and at most 4 flavours
  function tidyTaste(tags, aroma) {
    let flavour = tags.filter((k) => !k.startsWith("bitter") && k !== "aromatic");
    for (const [x, y] of [["rich", "light"], ["fresh", "roasted"]]) {
      if (flavour.includes(x) && flavour.includes(y)) flavour = flavour.filter((k) => k !== x && k !== y);
    }
    const ar = [...aroma];
    if (tags.includes("aromatic") && !ar.includes("aromatic")) ar.push("aromatic");
    return { flavour: flavour.slice(0, 4), aroma: ar.slice(0, 4) };
  }

  function tasteBlock(g) {
    let t = g.sizes.find((s) => s.taste && (s.taste.tags?.length || s.taste.use?.length))?.taste;
    if (!t?.use?.length) {   // fall back to what the product name itself says
      const use = [];
      if (/濃茶|koicha/i.test(g.name)) use.push("koicha");
      if (/薄茶|usucha/i.test(g.name)) use.push("usucha");
      if (/食品用|加工用|cooking|culinary|業務用/i.test(g.name)) use.push("cooking");
      if (use.length) t = { tags: t?.tags || [], use };
    }
    const rv = reviewFor(g);
    if (!t && !rv) return "";
    const L = I18N[state.lang];
    const sep = state.lang === "zh" ? "、" : ", ";
    const li = [];
    // Flavour: user reviews first; the shop's own description only when there are no reviews
    if (rv?.tags?.length) {
      const { flavour, aroma } = tidyTaste(rv.tags, rv.aroma || []);
      if (flavour.length) li.push(noteCard(T("t_flavour"), flavour.map((k) => L.tags[k] || k), "rv", "flavour"));
      if (aroma.length) li.push(noteCard(T("t_aroma"), aroma.map((k) => (L.aromas || {})[k] || L.tags[k] || k), "rv", "aroma"));
    } else {
      // shop-description tags: opposites can't both be true, keep at most 4, and fragrance belongs under aroma
      let tags = (t?.tags || []).filter((k) => !k.startsWith("bitter") && k !== "aromatic");
      for (const [x, y] of [["rich", "light"], ["fresh", "roasted"]]) {
        if (tags.includes(x) && tags.includes(y)) tags = tags.filter((k) => k !== x && k !== y);
      }
      tags = tags.slice(0, 4);
      const bitter = (t?.tags || []).find((k) => k.startsWith("bitter"));
      if (tags.length) li.push(noteCard(T("t_flavour"), tags.map((k) => L.tags[k] || k), "off", "flavour"));
      if ((t?.tags || []).includes("aromatic")) li.push(noteCard(T("t_aroma"), [(L.aromas || {}).aromatic || L.tags.aromatic], "off", "aroma"));
      if (bitter) li.push(noteCard(T("t_bitter"), [T(bitter)], "off", "bitter"));
    }
    if (t?.use?.length) li.push(noteCard(T("t_use"), t.use.map((k) => L.uses[k] || k), "off", "use"));
    let html = li.length ? `<ul class="notes">${li.map((x) => x.html).join("")}</ul>` : "";
    if (rv) {
      const pts = rv[state.lang] || rv.en || [];
      const wide = matchMedia("(min-width: 561px)").matches;   // folded on phones to keep cards short
      html += `<details class="rev" ${wide ? "open" : ""}><summary>${T("t_reviews")} (${pts.length})</summary><ul>${pts.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></details>`;
    }
    return html;
  }

  async function getJSON(path) {
    const r = await fetch(path + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(path + " " + r.status);
    return r.json();
  }

  let lastLoad = 0;
  function rememberSeen() {
    const watch = {};
    for (const it of state.items) if (state.watch.has(it.id)) watch[it.id] = { available: it.available, price: it.price, regular: it.regular };
    const lastTs = state.events.reduce((m, e) => ((e.ts || "") > m ? e.ts : m), "");
    store.set("mw.nseen", { at: Date.now(), lastTs, watch });
  }
  async function load() {
    const [b, i, e, r, l, nz, fx, cl] = await Promise.all([getJSON("data/brands.json"), getJSON("data/items.json"), getJSON("data/events.json"),
      getJSON("data/reviews.json").catch(() => ({ reviews: [] })), getJSON("data/lineup.json").catch(() => ({ lineup: {} })),
      getJSON("data/names_zh.json").catch(() => ({ names: {}, schools: [] })),
      getJSON("data/rates.json").catch(() => null), getJSON("data/classics.json").catch(() => ({ classics: [] }))]);
    REVIEWS = r.reviews || [];
    LINEUP = l.lineup || {};
    NAMES_ZH = nz;
    CLASSICS = cl.classics || [];
    if (fx && fx.rates) { RATES = fx.rates; RATES_DATE = fx.updated || ""; }
    const first = !state.items.length;
    let prevItems = new Map(state.items.map((x) => [x.id, x]));
    const prevEventKeys = new Set(state.events.map((e) => e.id + "|" + e.ts + "|" + e.type));
    let isFresh = (e) => !prevEventKeys.has(e.id + "|" + e.ts + "|" + e.type);
    // A tab that Chrome put to sleep (or that was reloaded) starts empty: catch up from what this browser last saw,
    // if that was within the past 6 hours.
    const seen = first ? store.get("mw.nseen", null) : null;
    const catchUp = !!(seen && Date.now() - seen.at < 6 * 3600000);
    if (catchUp) {
      prevItems = new Map(Object.entries(seen.watch || {}));
      isFresh = (e) => (e.ts || "") > (seen.lastTs || "");
    }
    state.brands = b.brands.sort((x, y) => x.priority - y.priority);
    state.items = i.items.filter((x) => !x.missing);
    state.events = e.events;
    state.updated = i.updated;
    lastLoad = Date.now();
    if ((!first || catchUp) && !PRICES) { notifyWatched(prevItems); notifyEvents(isFresh); }
    if (!PRICES) rememberSeen();
    render();
  }

  // ------------------------------------------------------------------ small helpers for the D2 layout
  const sameDay = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();
  const hm = (iso) => new Date(iso).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", hour12: false });
  const cityOf = (id) => { const c = CITY[id]; return c ? (state.lang === "zh" ? c[1] : c[0]) : ""; };
  const matchaItems = (brandId) => state.items.filter((i) => i.kind !== "other" && (!brandId || i.brand === brandId));
  const classicOrder = (a, b) => tierOf(a) - tierOf(b) || (tierOf(a) === 0 ? lineupIndex(a) - lineupIndex(b) : 0) || a.name.localeCompare(b.name, "ja");
  const imgTag = (src, alt = "") => src ? `<img loading="lazy" src="${escUrl(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer">` : "";

  // Up to 3 distinct in-stock blends for the bar tooltip: the classics list first, then blends with reviews
  function popularIn(brandId, groups) {
    const out = [], seen = new Set();
    const inStock = groups.filter((g) => g.anyIn);
    for (const c of CLASSICS.filter((c) => c.brand === brandId)) {
      const g = inStock.find((g) => !seen.has(g.key) && (g.name.toLowerCase().includes(c.official.toLowerCase()) ||
        (g.sizes.some((s) => (s.product_ja || "").includes(c.ja)))));
      if (g) { seen.add(g.key); out.push(state.lang === "zh" ? c.ja : c.en); }
      if (out.length >= 3) return out;
    }
    for (const g of inStock.filter((g) => reviewFor(g)).sort(classicOrder)) {
      if (seen.has(g.key)) continue;
      const label = zhNameBase(g);
      if (out.includes(label)) continue;
      seen.add(g.key); out.push(label);
      if (out.length >= 3) break;
    }
    return out;
  }
  function barHTML(nIn, nOut, tip, all) {
    const labels = `<span class="bl">${nIn ? `<span>${T("b_in")}</span>` : ""}${nOut ? `<span class="r">${T("b_out")}</span>` : ""}</span>`;
    const tipAttr = tip.length ? ` data-tip="${esc(T("popular_in") + "\n" + tip.map((x) => "· " + x).join("\n"))}"` : "";
    return labels + `<span class="bar${all ? " all" : ""}" data-out="${nOut}" style="--o:${nOut}">` +
      (nIn ? `<span style="flex-grow:${nIn}"${tipAttr}>${nIn}</span>` : "") + `</span>`;
  }

  // ------------------------------------------------------------------ rendering
  function applyStatic() {
    document.documentElement.lang = state.lang === "zh" ? "zh-Hant" : "en";
    $$("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      const mk = state.brands.find((b) => b.id === "marukyu");
      el.textContent = k === "subtitle" ? T(k, { n: state.brands.length || 13 })
        : k === "footer" ? T(k, { marukyu: T(mk && mk.stock_visible ? "mk_member" : "mk_guest") }) : T(k);
    });
    $$("[data-i18n-ph]").forEach((el) => (el.placeholder = T(el.dataset.i18nPh)));
    $(".lang .lc").textContent = state.lang === "zh" ? "中文" : "EN";
    $$("[data-setlang]").forEach((b) => {
      const on = b.dataset.setlang === state.lang;
      b.setAttribute("aria-current", String(on));
      b.querySelector(".ck").textContent = on ? "✓" : "";
    });
    TITLE_BASE = state.lang === "zh" ? "Matcha Watch 日本抹茶圖鑑・即時庫存" : "Matcha Watch · Japanese matcha guide & live stock"; setTitle();
    setTab(state.tab);
  }

  function render() {
    if (PRICES) { renderBrands(); return; }
    applyStatic();
    renderBrands();
    renderHead();
    renderTiles();
    renderEvents();
    renderItems();
    renderWatch();
  }

  function brandStats() {
    // Counts come straight from the item list the site shows (matcha only), so the rail always matches the cards.
    // A product (one card, all its sizes) is "in stock" when any size is, "sold out" when every size is.
    const tot = { prods: 0, in: 0, out: 0, unk: 0, sizes: 0, sizesIn: 0, sale: 0, groups: [] };
    for (const b of state.brands) {
      const mine = matchaItems(b.id);
      const groups = groupItems(mine);
      b.groups = groups;
      b.total = groups.length;
      b.in_stock = groups.filter((g) => g.anyIn).length;
      b.sold_out = groups.filter((g) => g.sizes.every((x) => x.available === false)).length;
      b.unknown = b.total - b.in_stock - b.sold_out;
      b.sizes = mine.length;
      b.sizes_in = mine.filter((i) => i.available === true).length;
      b.on_sale = groups.filter((g) => g.anySale).length;
      b.new_n = groups.filter(isNewRelease).length;
      b.re_today = restockedToday().filter((e) => e.brand === b.id).length;
      b.stock_visible = mine.some((i) => i.available != null);
      const pic = groups.slice().sort(classicOrder).find((g) => g.image);
      b.pic = pic ? pic.image : "";
      tot.prods += b.total; tot.in += b.in_stock; tot.out += b.sold_out; tot.unk += b.unknown;
      tot.sizes += b.sizes; tot.sizesIn += b.sizes_in; tot.sale += b.on_sale;
    }
    return tot;
  }

  function brandNote(b) {
    if (b.error && /session expired/i.test(b.error)) return `<span class="bnote err">${esc(T("member_expired"))}</span>`;
    if (b.error) {
      const when = b.last_ok ? new Date(b.last_ok).toLocaleString(locale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
      return `<span class="bnote" title="${esc(b.error)}">${esc(when ? T("check_failed", { t: when }) : T("never_updated"))}</span>`;
    }
    if (b.schedule && b.next_dates?.length) return `<span class="bnote sale">${esc(T("next_sale", { d: new Date(b.next_dates[0] + "T00:00:00").toLocaleDateString(locale(), { month: "short", day: "numeric" }) }))}</span>`;
    if (b.access === "guest") return `<span class="bnote err">${esc(T("member_off"))}</span>`;
    if (b.ship && b.ship.TW === false) return `<span class="bnote err">🚚 ${esc(T("no_tw"))}</span>`;
    return "";
  }

  function renderBrands() {
    const tot = brandStats();
    state.tot = tot;
    const allTip = [];
    for (const b of state.brands) {
      const p = popularIn(b.id, b.groups)[0];
      if (p && allTip.length < 3) allTip.push(`${p} (${brandName(b)})`);
    }
    const checked = state.updated ? T("checked_every", { t: hm(state.updated) }) : T("no_data");
    $("#rail").classList.toggle("collapsed", !state.railOpen);
    let html = `<div class="rail-head"><span class="lbl" style="color:var(--ink)">${esc(T("n_shops", { n: state.brands.length }))}</span>` +
      `<button type="button" class="rail-toggle" data-railtoggle aria-expanded="${state.railOpen}" aria-controls="rail">${esc(state.railOpen ? T("rail_hide") : T("rail_show", { n: state.brands.length }))}<span aria-hidden="true">${state.railOpen ? "▴" : "▾"}</span></button></div>`;
    html += `<button type="button" class="shop all ${state.brandFilter ? "" : "on"}" data-brand="" style="--i:0" ${state.brandFilter ? "" : 'aria-current="true"'}>
      <span class="sn">${esc(T("all_shops"))}<small>${esc(checked)}</small></span><span class="tg"></span>
      <span class="meta">${barHTML(tot.in, tot.out, allTip, true)}</span></button>`;
    state.brands.forEach((b, k) => {
      const kanji = esc((b.name_ja || b.name).slice(0, 1));
      const mono = LOGO[b.id] ? `<span class="mono logo"><img loading="lazy" src="${escUrl(LOGO[b.id])}" alt="" referrerpolicy="no-referrer" data-k="${kanji}" onerror="this.parentNode.classList.remove('logo');this.parentNode.textContent=this.dataset.k"></span>`
        : `<span class="mono">${kanji}</span>`;
      const tag = b.re_today ? `<span class="pill p-re">${esc(T("tag_re", { n: b.re_today }))}</span>`
        : b.new_n ? `<span class="pill p-new">${esc(T("tag_new", { n: b.new_n }))}</span>`
        : b.on_sale ? `<span class="pill p-sale">${esc(T("tag_sale", { n: b.on_sale }))}</span>` : "";
      const sub = [brandSub(b), cityOf(b.id)].filter(Boolean).join(" · ");
      const meta = b.stock_visible ? barHTML(b.in_stock, b.sold_out, popularIn(b.id, b.groups), false)
        : `<span class="na">${esc(T("stock_hidden"))} · ${b.total} ${esc(T("p_count"))}</span>`;
      const on = state.brandFilter === b.id;
      html += `<button type="button" class="shop ${on ? "on" : ""}" data-brand="${esc(b.id)}" style="--i:${Math.min(k + 1, 14)}" ${on ? 'aria-current="true"' : ""}>
        ${mono}<span class="sn">${esc(brandName(b))}<small>${esc(sub)}</small></span><span class="tg">${tag}<span class="go">›</span></span>
        <span class="meta">${meta}${brandNote(b)}</span></button>`;
    });
    html += `<button type="button" class="rail-more" data-railmore tabindex="-1" aria-hidden="true"><span>${esc(T("rail_more"))}</span><b>↓</b></button>`;
    $("#rail").innerHTML = html;
    railScrollHint();
    const fb = $("#f-brand");
    if (fb) {
      fb.innerHTML = `<option value="">${esc(T("all_brands"))} (${tot.prods})</option>` +
        state.brands.map((b) => `<option value="${esc(b.id)}">${esc(brandName(b))} (${b.total})</option>`).join("");
      fb.value = state.brandFilter || "";
    }
  }
  // desktop rail: no scrollbar; a hint at the bottom shows there is more until the end is reached
  function railScrollHint() {
    const r = $("#rail");
    if (r) r.classList.toggle("at-end", r.scrollHeight - r.scrollTop - r.clientHeight < 8);
  }

  function renderHead() {
    const b = state.brandFilter ? brandById(state.brandFilter) : null;
    const n = b ? b.total : state.tot.prods, i = b ? b.in_stock : state.tot.in;
    const title = b ? `${esc(brandName(b))} ${esc(brandSub(b))}` : esc(T("all_shops"));
    $("#heading").innerHTML = `${title}<span>${esc(T("h_in", { i, n }))}</span>`;
    const when = state.updated ? new Date(state.updated).toLocaleString(locale(), { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "";
    const nxt = `<span id="next-sync" class="next-sync">${esc(nextSync())}</span>`;
    const upd = `<span id="updated" title="${esc(when)}">${esc(state.updated ? T("updated", { t: ago(state.updated) }) : T("no_data"))}</span>`;
    $("#headside").innerHTML = b
      ? `<span>${esc([cityOf(b.id), when ? T("checked_at", { t: when }) : ""].filter(Boolean).join(" · "))}</span>${nxt}${b.shop_url ? `<a href="${escUrl(b.shop_url)}" target="_blank" rel="noopener">${esc(T("open_shop"))}</a>` : ""}`
      : `<span>${esc(when)}</span>${upd}${nxt}`;
  }
  // Estimated time to the next shop check: the checker runs about every 30 minutes; this page then picks up
  // the new data on its next refresh (every few minutes).
  function nextSync() {
    if (!state.updated) return "";
    const ms = Date.parse(state.updated) + SYNC_MIN * 60000 - Date.now();
    return ms > 60000 ? T("next_in", { n: Math.ceil(ms / 60000) }) : T("next_soon");
  }

  // Products restocked today that are still in stock after the latest check: a size that restocked and then sold
  // out again today no longer counts. Counted per product (like the in-stock bars), newest event first.
  function restockedToday() {
    const inStock = new Map(state.items.filter((it) => it.available === true)
      .map((it) => [it.id, it.brand + "|" + splitSize(it).base]));
    const seen = new Set();
    return state.events.filter((e) => {
      const product = inStock.get(e.id);
      return e.type === "restock" && e.kind !== "other" && sameDay(e.ts) && product && !seen.has(product) && seen.add(product);
    });
  }
  function renderTiles() {
    const bf = state.brandFilter;
    const groups = groupItems(matchaItems(bf));
    const re = restockedToday().filter((e) => !bf || e.brand === bf);
    const pics = (list) => [...new Set(list.map((x) => x.image).filter(Boolean))].slice(0, 3).map((s) => imgTag(s)).join("");
    const nw = groups.filter(isNewRelease), sale = groups.filter((g) => g.anySale);
    const watched = state.items.filter((it) => state.watch.has(it.id));
    const wIn = watched.filter((it) => it.available === true);
    const wName = wIn.length ? (() => { const it = wIn[0]; const { base } = splitSize(it); return zhNameBase({ brand: it.brand, name: base, sizes: [it] }); })() : "";
    const tile = (go, lbl, n, ph, i) => `<button type="button" class="upd" data-go="${go}" style="--i:${i}"><span class="lbl">${esc(T(lbl))}</span><span class="n">${n}</span><span class="ph">${ph}</span></button>`;
    $("#tiles").innerHTML = tile("activity", "tile_re", re.length, pics(re), 1) + tile("new", "tile_new", nw.length, pics(nw), 2) +
      tile("sale", "tile_sale", sale.length, pics(sale), 3) +
      `<button type="button" class="upd dark" data-go="watch" style="--i:4"><span class="lbl">${esc(T("tile_watch"))}</span>` +
      `<span class="n">${wIn.length}<small>${esc(T("watch_of", { m: watched.length }))}</small></span>` +
      `<span class="line">${esc(!watched.length ? T("watch_none") : wName ? T("watch_in", { x: wName }) : T("watch_out"))}</span></button>`;
  }

  // The shop's own update time when it publishes one per item; otherwise when our check detected the change.
  function whenLabel(e) {
    if (e.type === "news" && e.shop_time) return T("posted_at");
    return e.shop_time ? T("shop_updated_at") : T("detected_at");
  }
  const EV_CHIP = { ship: "c-news", restock: "c-in", soldout: "c-out", new: "c-new", sale: "c-sale", price_drop: "c-sale", scheduled: "c-sale", news: "c-news", sale_end: "c-unk", price_up: "c-unk" };
  // Where the shop could ship when the change was spotted (Marukyu sometimes stops shipping to Taiwan)
  function shipTags(e, tip = "ship_tip") {
    if (!e.ship) return "";
    const tag = (k, lbl) => e.ship[k] == null ? "" :
      `<span class="${e.ship[k] ? "ok" : "no"}">${esc(T(lbl))} ${e.ship[k] ? "✓" : "✗"}</span>`;
    return `<span class="ship" title="${esc(T(tip))}">${tag("HK", "ship_hk")}${tag("TW", "ship_tw")}</span>`;
  }
  // Restock / new rows: the status saved when the change was spotted, else (older rows, e.g. earlier today) the
  // shop's current status, so every Marukyu restock shows whether it can be shipped to HK / Taiwan.
  function eventShip(e) {
    if (e.ship) return shipTags(e);
    const b = brandById(e.brand);
    return (e.type === "restock" || e.type === "new") && b && b.ship ? shipTags({ ship: b.ship }, "ship_now") : "";
  }
  const shipText = (e) => !e.ship ? "" :
    ` · ${T("ship_hk")} ${e.ship.HK ? "✓" : "✗"} · ${T("ship_tw")} ${e.ship.TW ? "✓" : "✗"}`;
  function eventRow(e) {
    const c = e.currency;
    let price = e.price ? `${money(e.price, c)}${e.regular ? ` <s>${money(e.regular, c)}</s>` : e.old_price ? ` <s>${money(e.old_price, c)}</s>` : ""}` : "";
    if (price && e.alt_prices) price += `<small>${esc(altMoney(e.alt_prices))}</small>`;
    else if (price && approx(e.price, c)) price += `<small>${esc(approx(e.price, c))}</small>`;
    const note = e.note === "back in the shop" ? T("back_in_shop") : e.note === "removed from the shop" ? T("removed") : e.note;
    const b = brandById(e.brand);
    const t = e.shop_time || e.ts;
    return `<li class="ev"><a class="th" href="${escUrl(e.url)}" target="_blank" rel="noopener" tabindex="-1">${imgTag(e.image, "")}</a>
      <div class="info"><span class="chip ${EV_CHIP[e.type] || "c-unk"}">${esc(T("ev")[e.type] || e.type)}</span>
        <span class="nm"><a href="${escUrl(e.url)}" target="_blank" rel="noopener">${esc(zhTitleForEvent(e))}</a></span>
        <span class="br">${esc(brandName(b))}${brandSub(b) ? ` <span>· ${esc(brandSub(b))}</span>` : ""}</span>${note ? `<span class="m">${esc(note)}</span>` : ""}${eventShip(e)}</div>
      <div class="right" title="${esc(new Date(t).toLocaleString(locale()))}"><div class="wl">${esc(whenLabel(e))}</div><div class="tm">${esc(hm(t))}</div>
        <div class="ago">${esc(ago(t))}</div>${price ? `<div class="pr">${price}</div>` : ""}</div></li>`;
  }

  function renderEvents() {
    // Past 7 days only, and just the latest change per item (a later change replaces an earlier one).
    const weekAgo = Date.now() - 7 * 86400000;
    const seen = new Set();
    const recent = state.events.filter((e) => {
      if (new Date(e.ts).getTime() < weekAgo || seen.has(e.id)) return false;
      seen.add(e.id);   // events are newest-first, so the first one per item is its latest change
      return true;
    });
    const list = recent.filter((e) =>
      state.types.has(TYPE_GROUP[e.type]) && e.kind !== "other" &&
      (!state.brandFilter || e.brand === state.brandFilter)).slice(0, 300);
    if (!list.length) {
      $("#events").innerHTML = `<li class="empty">${esc(state.events.length ? T("no_events_filtered") : T("no_events"))}</li>`;
      return;
    }
    let html = `<li class="time-note">${esc(T("time_note"))}</li>`, last = "";
    for (const e of list) {
      const d = dayKey(e.ts);
      if (d !== last) { html += `<li class="day lbl">${esc(d)}</li>`; last = d; }
      html += eventRow(e);
    }
    $("#events").innerHTML = html;
  }

  function priceCell(s) {
    const cur = s.currency || "JPY";
    const main = `${s.variant === "from" ? T("from") : ""}${s.regular ? `<s>${money(s.regular, cur)}</s>` : ""}${money(s.price, cur)}`;
    const sm = [];
    if (state.cur && state.cur !== cur) {
      const own = s.alt_prices && s.alt_prices[state.cur];
      const a = own ? fmtMoney(own.price, state.cur) : approx(s.price, cur);
      if (a) sm.push(a);
    }
    if (cur !== "JPY") {
      if (!state.cur && s.alt_prices) sm.push(altMoney(s.alt_prices));
      const y = (s.base_price && s.base_price.price) || (s.price ? Math.round(toJPY(s.price, cur)) : null);
      if (y) sm.push("≈ ¥" + Number(y).toLocaleString("en-US"));
    }
    return main + (sm.length ? `<small>${esc(sm.join(" · "))}</small>` : "");
  }

  function sizeRow(s) {
    const chip = s.available === true ? `<span class="chip c-in">${T("chip_in")}</span>`
      : s.available === false ? `<span class="chip c-out">${T("chip_out")}</span>` : `<span class="chip c-unk">${T("chip_unk")}</span>`;
    let hist = "";
    if (s.available === true && sameDay(s.last_restock)) hist = `<span class="hist g">${esc(T("hist_re_today", { t: hm(s.last_restock) }))}</span>`;
    else {
      const h = [];
      if (s.available === false && s.last_soldout) h.push(T("hist_soldout", { t: ago(s.last_soldout) }));
      if (s.restock_count) h.push(T("hist_restock", { n: s.restock_count, t: ago(s.last_restock) }));
      if (h.length) hist = `<span class="hist">${esc(h.join(" · "))}</span>`;
    }
    const on = state.watch.has(s.id);
    return `<li class="row ${s.available === false ? "o" : ""}">
      <a class="s" href="${escUrl(s.url)}" target="_blank" rel="noopener" title="${esc(T("open_size"))}">${esc(sizeLabel(s.size) || T("single"))}<i aria-hidden="true">↗</i></a>
      <span class="p">${priceCell(s)}</span>${chip}
      <button class="star ${on ? "on" : ""}" data-watch="${esc(s.id)}" type="button" aria-pressed="${on}" aria-label="${esc((on ? T("unwatch") : T("watch")) + " " + s.product + " " + (s.size || ""))}">${on ? "★" : "☆"}</button>
      ${hist}</li>`;
  }

  // "New release" = listed within the last month (30 days):
  //  - the shop's own listing date (listed_at), or
  //  - a release date stated in the title, e.g. 【12月1日発売】 (also counts if it is coming up), or
  //  - for shops that publish no date: when our check first saw it (released_at).
  const DAY = 86400000;
  const NEW_DAYS = 30;
  function statedRelease(t) {
    const m = (t || "").match(/(\d{1,2})月(\d{1,2})日\s*(?:発売|販売開始|より販売|新発売)/);
    if (!m) return null;
    const now = new Date();
    let y = now.getFullYear();
    const mo = +m[1] - 1;
    if (mo - now.getMonth() > 6) y -= 1;        // e.g. "12月" seen in January -> last December
    else if (now.getMonth() - mo > 6) y += 1;   // e.g. "1月" seen in December -> next January
    return new Date(y, mo, +m[2]).getTime();
  }
  function isNewRelease(g) {
    const now = Date.now();
    return g.sizes.some((x) => {
      const t = x.product + " " + (x.variant || "") + " " + (x.product_ja || "");
      const stated = statedRelease(t);
      if (stated != null) return now - stated < NEW_DAYS * DAY;
      if (x.listed_at) return now - Date.parse(x.listed_at) < NEW_DAYS * DAY;
      return !!x.released_at && now - Date.parse(x.released_at) < NEW_DAYS * DAY;
    });
  }
  function groupCard(g, k) {
    const b = brandById(g.brand);
    const img = imgTag(g.image, g.name);
    const known = g.sizes.filter((s) => s.available != null);
    const nIn = g.sizes.filter((s) => s.available === true).length;
    let tag, cls = "";
    if (!known.length) tag = `<span class="tag tg-unk">${T("tag_unk")}</span>`;
    else if (nIn === 0) { tag = `<span class="tag tg-out">${T("tag_out")}</span>`; cls = "out"; }
    else if (nIn === g.sizes.length || g.sizes.length === 1) tag = `<span class="tag tg-in">${T("tag_in")}</span>`;
    else tag = `<span class="tag tg-in">${T("tag_in")} <small>${esc(T("tag_some", { n: nIn, m: g.sizes.length }))}</small></span>`;
    const flags = [];
    if (g.anySale) {
      const off = Math.max(...g.sizes.filter((s) => s.regular && s.price).map((s) => Math.round(100 * (1 - s.price / s.regular))));
      flags.push(`<span class="fl fl-sale">${T("fl_sale")}${off > 0 ? " −" + off + "%" : ""}</span>`);
    }
    if (isSpecial(g)) flags.push(`<span class="fl fl-spc">${T("special")}</span>`);
    if (isNewRelease(g)) flags.push(`<span class="fl fl-new">${T("new_badge")}</span>`);
    const reToday = g.sizes.filter((s) => s.available === true && sameDay(s.last_restock)).map((s) => s.last_restock).sort().pop();
    if (reToday) flags.push(`<span class="fl fl-re">${esc(T("fl_re", { t: hm(reToday) }))}</span>`);
    return `<article class="t ${cls}" style="--i:${Math.min(k || 0, 8)}"><a class="img" href="${escUrl(g.url)}" target="_blank" rel="noopener" tabindex="-1">${img}${tag}${flags.length ? `<span class="fls">${flags.join("")}</span>` : ""}</a>
      <div class="cap"><span class="br">${esc(brandName(b))}${brandSub(b) ? ` <span><i class="dot">· </i>${esc(brandSub(b))}</span>` : ""}</span>
      ${b && b.ship ? shipTags({ ship: b.ship }, "ship_now") : ""}
      <h3 class="nm"><a href="${escUrl(g.url)}" target="_blank" rel="noopener">${esc(zhName(g))}</a></h3>
      ${tasteBlock(g)}
      <ul class="rows">${g.sizes.map(sizeRow).join("")}</ul></div></article>`;
  }

  // Shared by the Stock and Watchlist tabs: search, status, series and sort
  function filterSort(list) {
    const q = $("#q").value.trim().toLowerCase();
    const st = $("#f-status").value;
    const series = $("#f-series").value;
    const sort = $("#f-sort").value;
    const base = list.filter((it) => it.kind !== "other" &&
      (!q || (it.product + " " + it.variant + " " + (it.product_ja || "") + " " + zhName({ brand: it.brand, name: splitSize(it).base, sizes: [it] }) + " " +
        brandById(it.brand).name + " " + brandById(it.brand).name_ja).toLowerCase().includes(q)));
    const groups = groupItems(base).filter((g) => !st ||
      (st === "in" && g.anyIn) || (st === "out" && g.sizes.some((s) => s.available === false)) ||
      (st === "sale" && g.anySale) || (st === "restocked" && g.sizes.some((s) => s.restock_count > 0)) || (st === "new" && isNewRelease(g)))
      .filter((g) => !series || (series === "special") === isSpecial(g));
    const rank = (g) => (g.anySale ? 0 : g.anyIn ? 1 : g.sizes.some((s) => s.available == null) ? 2 : 3);
    const byName = (a, b) => a.name.localeCompare(b.name, "ja");
    const P = (g) => groupPrice(g);   // Infinity when no price is known yet -> always listed last
    const priceCmp = (a, b, dir) => (P(a) === Infinity) - (P(b) === Infinity) || dir * (P(a) - P(b)) || byName(a, b);
    const prio = (g) => brandById(g.brand).priority;
    if (sort === "price_asc") groups.sort((a, b) => priceCmp(a, b, 1));
    else if (sort === "price_desc") groups.sort((a, b) => priceCmp(a, b, -1));
    else if (sort === "stock") {
      // in stock -> stock unknown -> sold out; then the usual brand / classics order
      const sv = (g) => (g.anyIn ? 0 : g.sizes.some((x) => x.available == null) ? 1 : 2);
      groups.sort((a, b) => sv(a) - sv(b) || prio(a) - prio(b) ||
        tierOf(a) - tierOf(b) || (tierOf(a) === 0 ? lineupIndex(a) - lineupIndex(b) : 0) || byName(a, b));
    }
    else if (sort === "new" || sort === "old") {
      const dir = sort === "new" ? -1 : 1;
      // keep brands together (brand order), then listing order inside each brand
      groups.sort((a, b) => prio(a) - prio(b) || cmpListed(a, b, dir) || byName(a, b));
    }
    else groups.sort((a, b) => {
      // brand order, then: core classics (in lineup order) -> limited/special -> others; in-stock first inside a tier
      const ta = tierOf(a), tb = tierOf(b);
      return prio(a) - prio(b) || ta - tb || (ta === 0 ? lineupIndex(a) - lineupIndex(b) : 0) || rank(a) - rank(b) || byName(a, b);
    });
    return groups;
  }

  function renderItems() {
    const groups = filterSort(state.items.filter((it) => !state.brandFilter || it.brand === state.brandFilter));
    const nSizes = groups.reduce((n, g) => n + g.sizes.length, 0);
    const nIn = groups.reduce((n, g) => n + g.sizes.filter((s) => s.available === true).length, 0);
    $("#stock-count").textContent = T("count", { g: groups.length, s: nSizes, i: nIn }) +
      (state.cur && RATES_DATE ? " · " + T("rate_note", { d: new Date(RATES_DATE).toLocaleDateString(locale()) }) : "");
    $("#items").innerHTML = groups.length ? groups.slice(0, 500).map(groupCard).join("") : `<p class="empty">${esc(T("no_match"))}</p>`;
  }

  function renderWatch() {
    $$(".watch-count").forEach((el) => (el.textContent = state.watch.size));
    const all = state.items.filter((it) => state.watch.has(it.id));
    // shop filter: only shops you have starred something from, with how many starred sizes each
    const sel = $("#f-wbrand");
    const counts = new Map();
    all.forEach((it) => counts.set(it.brand, (counts.get(it.brand) || 0) + 1));
    if (state.wbrand && !counts.has(state.wbrand)) state.wbrand = "";
    sel.innerHTML = `<option value="">${esc(T("all_brands"))} (${all.length})</option>` + state.brands.filter((b) => counts.has(b.id))
      .map((b) => `<option value="${esc(b.id)}">${esc(brandName(b))} (${counts.get(b.id)})</option>`).join("");
    sel.value = state.wbrand || "";
    const list = all.filter((it) => !state.wbrand || it.brand === state.wbrand);
    const groups = list.length ? filterSort(list) : [];
    $("#watch-items").innerHTML = groups.length ? groups.map(groupCard).join("")
      : `<p class="empty">${esc(all.length ? T("no_match") : T("no_watch"))}</p>`;
  }

  // Browser notifications from an open page don't work on phones: iOS Safari has no page notifications (only installed
  // web apps with push), and Android Chrome rejects them. iPadOS reports itself as a Mac, hence the touch check.
  const IS_PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  // ------------------------------------------------------------------ alerts for watched sizes
  // Browser notifications. Runs each time the open page fetches fresh data (every few minutes) and only reports
  // changes that arrived since the page last looked - so nothing fires for old news when you first open it.
  const NPREF_DEFAULT = { watched: true, new: true, sale: true, restock: false, soldout: false };   // no official announcements
  const npref = () => ({ ...NPREF_DEFAULT, ...store.get("mw.npref", {}) });
  // Alerts that popped up while the user was on another tab are counted in the tab title, e.g. "(3) Matcha Watch"
  let TITLE_BASE = document.title, unseenAlerts = 0;
  function setTitle() { document.title = (unseenAlerts ? `(${unseenAlerts}) ` : "") + TITLE_BASE; }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && unseenAlerts) { unseenAlerts = 0; setTitle(); }
  });
  // test hook: with ?mwfakenotify in the address, notifications are recorded in window.__n instead of shown
  const FAKE_N = /[?&]mwfakenotify\b/.test(location.search);
  const canNotify = () => FAKE_N || ("Notification" in window && Notification.permission === "granted");
  function show(title, body, url, icon, tag) {
    if (document.visibilityState !== "visible") { unseenAlerts++; setTitle(); }
    if (FAKE_N) { (window.__n = window.__n || []).push({ title, body, tag }); return; }
    try {
      const n = new Notification(title, { body, icon: icon || undefined, tag });
      n.onclick = () => { window.focus(); if (url) window.open(url, "_blank", "noopener"); };
    } catch { /* some mobile browsers only allow notifications from an installed app */ }
  }
  // Same name + size as the cards (both languages), without the shop's category tag such as "(Limited Edition Teas)"
  function notifName(e, it) {
    if (e.type === "ship") return zhTitleForEvent(e);
    if (!it) return e.title;
    const { base, size } = splitSize(it);
    const name = state.lang === "zh" ? zhName({ brand: it.brand, name: base, sizes: [it] })
      : base.replace(/\s*\((?:limited|seasonal|special|new)[^)]*\)\s*$/i, "");
    return size ? `${name} – ${sizeLabel(size)}` : name;
  }
  const N_EMOJI = { ship: "🚚", restock: "🟢", new: "🆕", sale: "🏷️", price_drop: "⬇️", soldout: "🔴", scheduled: "📅" };
  function notifyEvents(isFresh) {
    if (!canNotify()) return;
    const pref = npref();
    const fresh = state.events.filter(isFresh);
    const pick = fresh.filter((e) =>
      (pref.new && e.type === "new") ||
      (pref.sale && (e.type === "sale" || e.type === "price_drop" || e.type === "scheduled") && !state.watch.has(e.id)) ||
      (pref.restock && e.type === "restock" && !state.watch.has(e.id)) ||
      (pref.soldout && e.type === "soldout") ||
      e.type === "ship");          // shipping to HK / Taiwan opened or stopped: rare, always worth knowing
    // Lead with what happened, then the product; the body says it again as a sentence with shop and price.
    pick.slice(0, 5).forEach((e) => {
      const it = state.items.find((x) => x.id === e.id);
      const price = it && it.price ? " · " + money(it.price, it.currency) : "";
      show(`${N_EMOJI[e.type] || "🍵"} ${T("ev")[e.type] || e.type}${T("colon")}${notifName(e, it)}`,
        `${brandName(brandById(e.brand))} · ${(T("n_ev")[e.type]) || ""}${price}${shipText(e)}\n${T("n_tap")}`, e.url, e.image, `${e.id}|${e.type}|${e.ts}`);
    });
    if (pick.length > 5) show("Matcha Watch", T("n_more", { n: pick.length - 5 }), location.href, null, "more|" + state.updated);
  }
  function notifyWatched(prev) {
    if (!canNotify() || !npref().watched) return;
    for (const it of state.items) {
      if (!state.watch.has(it.id)) continue;
      const old = prev.get(it.id);
      if (!old) continue;
      let msg = "", type = "";
      if (old.available === false && it.available === true) { msg = T("n_back"); type = "restock"; }
      else if (it.regular && !old.regular) { msg = T("n_sale", { p: money(it.price, it.currency), r: money(it.regular, it.currency) }); type = "sale"; }
      else if (old.price && it.price && it.price < old.price) { msg = T("n_drop", { o: money(old.price, it.currency), p: money(it.price, it.currency) }); type = "price_drop"; }
      if (!msg) continue;
      show(`⭐ ${T("ev")[type]}${T("colon")}${notifName({ title: it.product }, it)}`,
        `${brandName(brandById(it.brand))} · ${msg}\n${T("n_tap")}`, it.url, it.image, `${it.id}|${type}|${state.updated}`);
    }
  }

  // ------------------------------------------------------------------ events
  function setTab(t) {
    state.tab = t; store.set("mw.tab", t);
    $$(".nav[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    $$(".ftab").forEach((b) => { b.classList.toggle("on", b.dataset.tab === t); b.setAttribute("aria-selected", String(b.dataset.tab === t)); });
    $$(".panel").forEach((p) => (p.hidden = p.id !== "panel-" + t));
    $("#fbar").dataset.view = t;
    $("#type-chips").hidden = t !== "activity";
    $$(".fs").forEach((el) => (el.hidden = t === "activity"));
    $$(".fw").forEach((el) => (el.hidden = t !== "watch"));
    $$(".fb").forEach((el) => (el.hidden = t === "watch"));
    const note = t === "watch" ? T("watch_hint_short") : "";
    $("#fnote").textContent = note; $("#fnote").hidden = !note;
    $$("#type-chips [data-type]").forEach((c) => c.setAttribute("aria-pressed", String(state.types.has(c.dataset.type))));
  }

  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-tab]");
    if (t) return setTab(t.dataset.tab);
    const go = ev.target.closest("[data-go]");
    if (go) {
      const g = go.dataset.go;
      if (g === "new" || g === "sale") { $("#f-status").value = g; renderItems(); renderWatch(); setTab("stock"); }
      else setTab(g);
      $(".ftabs").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      return;
    }
    const w = ev.target.closest("[data-watch]");
    if (w) {
      const id = w.dataset.watch;
      state.watch.has(id) ? state.watch.delete(id) : state.watch.add(id);
      store.set("mw.watch", [...state.watch]);
      if (state.watch.size === 1 && !IS_PHONE && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
      renderItems(); renderWatch(); renderTiles();
      return;
    }
    if (ev.target.closest("[data-railmore]")) {
      const r = $("#rail");
      r.scrollBy({ top: r.clientHeight * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    if (ev.target.closest("[data-railtoggle]")) {
      state.railOpen = !state.railOpen; store.set("mw.rail", state.railOpen);
      renderBrands();
      return;
    }
    const bc = ev.target.closest("[data-brand]");
    if (bc) {
      const id = bc.dataset.brand;
      // on phones, picking a shop folds the list away so the results show
      if (matchMedia("(max-width: 900px)").matches && state.railOpen) { state.railOpen = false; store.set("mw.rail", false); }
      state.brandFilter = !id || state.brandFilter === id ? "" : id;
      if (PRICES) { renderBrands(); window.dispatchEvent(new CustomEvent("mw:brand", { detail: state.brandFilter })); return; }
      render();
      if (matchMedia("(max-width: 900px)").matches) $(".headrow").scrollIntoView({ block: "start" });
      return;
    }
    const lb = ev.target.closest("[data-setlang]");
    if (lb) {
      state.lang = lb.dataset.setlang;
      store.set("mw.lang", state.lang);
      $(".lang").open = false;
      if (!PRICES) render(); else renderBrands();
      return;
    }
    if (PRICES) { if (!ev.target.closest(".lang")) $(".lang").open = false; return; }
    const chip = ev.target.closest("[data-type]");
    if (chip) {
      const k = chip.dataset.type;
      state.types.has(k) ? state.types.delete(k) : state.types.add(k);
      chip.setAttribute("aria-pressed", String(state.types.has(k)));
      store.set("mw.types2", [...state.types]);
      renderEvents();
      return;
    }
    const cp = ev.target.closest("[data-copy]");
    if (cp) {
      const txt = $("#" + cp.dataset.copy).textContent;
      navigator.clipboard?.writeText(txt).then(() => { cp.textContent = T("copied"); setTimeout(() => (cp.textContent = T("copy")), 1500); });
      return;
    }
    if (!ev.target.closest(".lang")) $(".lang").open = false;
  });

  $("#rail").addEventListener("scroll", railScrollHint, { passive: true });
  window.addEventListener("resize", railScrollHint, { passive: true });
  if (PRICES) { load().catch(() => {}); return; }
  $("#q").addEventListener("input", () => { if (state.tab === "activity") setTab("stock"); renderItems(); renderWatch(); });
  $("#f-brand").addEventListener("input", (e) => { state.brandFilter = e.target.value; render(); });
  $("#f-wbrand").addEventListener("input", (e) => { state.wbrand = e.target.value; renderWatch(); });
  ["#f-status", "#f-series", "#f-sort"].forEach((s) => $(s).addEventListener("input", () => { renderItems(); renderWatch(); }));
  $("#f-cur").value = state.cur;
  $("#f-cur").addEventListener("input", (e) => { state.cur = e.target.value; store.set("mw.cur", state.cur); renderItems(); renderWatch(); renderEvents(); });
  $("#btn-alerts").addEventListener("click", () => $("#alerts").showModal());
  document.querySelectorAll("[data-npref]").forEach((cb) => {
    cb.checked = npref()[cb.dataset.npref];
    cb.addEventListener("change", () => { const p = npref(); p[cb.dataset.npref] = cb.checked; store.set("mw.npref", p); });
  });
  // Each press is its own numbered notification (a shared tag would silently replace the previous one).
  let testCount = 0;
  $("#btn-test-notif").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const flash = (text) => { clearTimeout(btn._t); btn.textContent = text; btn._t = setTimeout(() => (btn.textContent = T("test_notif")), 1800); };
    if (!("Notification" in window)) return flash(T("notif_unsupported"));
    if (Notification.permission !== "granted") await Notification.requestPermission();
    if (Notification.permission !== "granted") return flash(T("notif_blocked"));
    testCount += 1;
    show("Matcha Watch", `${T("n_test")} (${T("n_test_no", { n: testCount })})`, null, null, "test-" + Date.now());
    flash(`${T("n_sent")} #${testCount}`);
  });
  $("#btn-notify").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (!("Notification" in window)) { btn.textContent = T("notif_unsupported"); return; }
    const p = await Notification.requestPermission();
    btn.textContent = p === "granted" ? T("notif_on") : T("notif_blocked");
  });

  // ------------------------------------------------------------------ init
  if (CFG.telegramUrl && /^https:\/\/t\.me\//.test(CFG.telegramUrl)) {   // Telegram channel: works on phones too
    $("#tg-opt").hidden = false;
    $("#tg-link").href = CFG.telegramUrl;
  }
  if (IS_PHONE) {
    $("#alerts").classList.add("is-phone");
    const closeBtn = $('#alerts .dlg-foot [value="close"]');
    if (closeBtn) closeBtn.dataset.i18n = "close_btn";   // nothing to set up on a phone, so "Close" instead of "Done"
    $("#mob-warn").hidden = false;
    $$("#alerts [data-npref], #btn-notify, #btn-test-notif").forEach((el) => (el.disabled = true));
  }
  $("#ntfy-topic").textContent = CFG.ntfyTopic || "—";
  $("#rss-url").textContent = new URL("data/feed.xml", location.href).href;
  applyStatic();
  if (location.hash === "#alerts") $("#alerts").showModal();
  if (location.hash === "#watch") { state.tab = "watch"; setTab("watch"); }   // e.g. from the matcha quiz (kept when data loads)
  load().catch((err) => {
    $("#headside").textContent = T("load_fail");
    $("#events").innerHTML = `<li class="empty">${esc(T("load_fail"))} (${esc(err.message)})</li>`;
  });
  setInterval(() => load().catch(() => {}), (CFG.refreshMinutes || 5) * 60 * 1000);
  // background tabs get their timers slowed down by the browser: catch up as soon as the tab is visible again
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastLoad > 2 * 60 * 1000) load().catch(() => {});
  });
  // test hook: with ?mwtest in the address, window.__mwLoad() runs the 5-minute refresh immediately
  if (/[?&]mwtest\b/.test(location.search)) window.__mwLoad = () => load();
  setInterval(() => {
    const u = $("#updated"); if (u && state.updated) u.textContent = T("updated", { t: ago(state.updated) });
    const n = $("#next-sync"); if (n) n.textContent = nextSync();
  }, 20 * 1000);
})();
