/* 你是哪一種抹茶人？ What kind of matcha person are you?
   A personality quiz on top of Matcha Watch's live stock data. Everything runs in the browser;
   the "tried" list and answers stay on this device (localStorage). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const escUrl = (u) => (/^https?:\/\//i.test(u || "") || /^[\w./-]+$/.test(u || "") ? esc(u) : "#");
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ================================================================== characters
  // Artwork by Sipu Matcha (site/chars/*.png). wash = soft watercolour behind the poster, accent = type colour.
  const CHARS = {
    chasen:  { wash: "#f1e4c4", accent: "#9b7a3e", buddies: ["tin", "koicha"] },
    latte:   { wash: "#e8f3d2", accent: "#5e9a2e", buddies: ["dango", "kakigori"] },
    koicha:  { wash: "#d7e8c0", accent: "#3f7426", buddies: ["chasen", "tin"] },
    dango:   { wash: "#f8dde2", accent: "#c26a7c", buddies: ["latte", "pudding"] },
    kakigori:{ wash: "#e0f0ea", accent: "#4f9a86", buddies: ["latte", "mochi"] },
    tin:     { wash: "#e1eecb", accent: "#4f8a2a", buddies: ["chasen", "koicha"] },
    mochi:   { wash: "#ecf6d4", accent: "#6ea83a", buddies: ["pudding", "kakigori"] },
    pudding: { wash: "#eef5cf", accent: "#7aa232", buddies: ["mochi", "dango"] },
  };
  const ORDER = ["chasen", "latte", "koicha", "dango", "kakigori", "tin", "mochi", "pudding"];
  const charImg = (id, cls = "") => `<img class="${cls}" src="chars/${id}.png" alt="" draggable="false">`;
  // the taste-map drop, drawn to match the watercolour characters
  const dropSVG = `<svg viewBox="0 0 58 58" xmlns="http://www.w3.org/2000/svg"><path d="M29 4 C19 19 9 27 9 38 a20 20 0 0 0 40 0 C49 27 39 19 29 4 z" fill="#8cc63f" stroke="#5e9a2e" stroke-width="2"/>` +
    `<path d="M15 40 a14 14 0 0 0 14 13" fill="none" stroke="#6fae35" stroke-width="5" stroke-linecap="round" opacity=".5"/>` +
    `<circle cx="22" cy="37" r="2.4" fill="#4a3828"/><circle cx="36" cy="37" r="2.4" fill="#4a3828"/><path d="M25.5 43 q3.5 3 7 0" fill="none" stroke="#4a3828" stroke-width="2" stroke-linecap="round"/>` +
    `<ellipse cx="21" cy="26" rx="3" ry="5" fill="#fff" opacity=".6"/></svg>`;

  // ================================================================== text (written Chinese + English)
  const I18N = {
    zh: {
      loading: "載入中…", load_fail: "暫時未能載入資料，請稍後再試。", next: "下一步", back: "返回", skip: "略過", see: "查看結果",
      tip_h: "怎樣標記", tip1: "點一下", tip2: "兩下", tip3: "三下", tip_f: "再點一下取消", st: { love: "喜歡", ok: "一般", no: "不合", none: "未試" },
      me: {
        when: { morning: "晨間", afternoon: "午後", work: "專注", night: "深夜", weekend: "週末" },
        style: { latte: "拿鐵", usucha: "薄茶", koicha: "濃茶", cold: "冰抹茶", cooking: "甜點" },
        type: "{w}{s}派",
        drink: { latte: "抹茶拿鐵", usucha: "一碗薄茶", koicha: "濃茶", cold: "冰抹茶", cooking: "抹茶甜點" },
        milk: { dairy: "配鮮奶", oat: "配燕麥奶", soy: "配豆奶", other: "" },
        freq: { occ: "偶爾想起才來一杯，抹茶對你來說是客串嘉賓，不是常駐演員", weekly: "每週兩三杯，剛好是「我有好好照顧自己」的份量",
          daily: "每天一杯，少了它，一天好像還沒開機", multi: "一天不只一杯，血液裡大概有三成是抹茶" },
        cook: { occ: "偶爾心血來潮才開爐", weekly: "每週動手兩三次", daily: "幾乎天天都在做", multi: "廚房基本上是你的第二個家" },
        time: { morning: "鬧鐘一響，第一件事是刷茶，咖啡只能排第二", afternoon: "每到下午三點，腦袋就自動發出抹茶訊號",
          work: "工作越忙越要喝，抹茶是你的隱藏版生產力工具", night: "夜深人靜才是你的抹茶時間。今天辛苦了，這杯是獎勵", weekend: "平日太趕，抹茶要留到週末才配得上你的悠閒" },
        sweet: { none: "不加糖，糖只會打擾你和茶的二人世界", little: "微甜剛好，人生和抹茶都不用太甜", very: "越甜越快樂，苦味請自動退場" },
        wk: { cafe: "週末行程只有一個：去下一間還沒打卡的咖啡店", home: "理想的週末是在家慢慢刷一碗茶，外面的世界可以等等", bake: "週末的廚房就是你的實驗室，抹茶粉是主角",
          outdoor: "週末出門三寶：鑰匙、錢包、一杯冰抹茶（次序可以倒轉）", stay: "週末追劇配甜品，沙發就是你的頭等艙" },
        taste: "口味偏{t}",
        scent: "從你的口味地圖看，你會喜歡帶{s}的抹茶，",
        scentTags: { floral: "#花香控", nutty: "#堅果焙香派", umami: "#海苔旨味", fresh: "#青草系", creamy: "#奶香控" },
        new: "剛開始認識抹茶？很好，最好玩的部分正要開始。",
        like: "你是{n}，因為你{r}。",
        why: {
          use: { latte: "奶香和茶香缺一不可", usucha: "喜歡刷一碗薄茶", koicha: "越濃越對味", cold: "偏愛冰涼的抹茶", cooking: "愛用抹茶做甜點" },
          freq: { occ: "想起才喝、不急不忙", weekly: "每週來兩三杯", daily: "每天都要一杯", multi: "一天不只一杯" },
          sweet: { none: "不加糖", little: "喜歡微甜", very: "甜度不能少" },
          time: { morning: "用抹茶開啟早晨", afternoon: "下午茶少不了它", work: "靠它專注工作", night: "愛在夜晚喝一杯療癒自己", weekend: "週末才慢慢享受" },
          wk: { cafe: "愛到處探索咖啡店", home: "喜歡在家刷茶", bake: "週末都泡在廚房裡", outdoor: "喜歡帶著冰飲出門", stay: "週末宅家追劇配甜品" },
          taste: { sweet_light: "偏愛清甜輕盈", sweet_rich: "偏愛甘甜濃郁", bold_light: "偏愛甘苦清爽", bold_rich: "偏愛濃厚焙香", mid: "口味均衡" },
          level: "剛開始認識抹茶",
        },
        loved: "你喜歡的「{n}」也出賣了你的口味。",
        tags: {
          use: { latte: "#拿鐵控", usucha: "#刷刷刷", koicha: "#越濃越好", cold: "#加冰才是正義", cooking: "#抹茶甜點控" },
          freq: { occ: "#想起才喝", weekly: "#每週小確幸", daily: "#一日一杯", multi: "#一天不只一杯" },
          sweet: { none: "#無糖主義", little: "#微甜剛好", very: "#甜度不能少" },
          time: { morning: "#一日之計在於茶", afternoon: "#下午茶時間", work: "#工作燃料", night: "#夜貓子", weekend: "#週末限定" },
          wk: { cafe: "#咖啡店巡禮", home: "#在家刷茶", bake: "#廚房實驗室", outdoor: "#手上一杯冰", stay: "#宅家療癒" },
          taste: { sweet_light: "#清甜系", sweet_rich: "#甘甜濃郁", bold_light: "#甘苦清爽", bold_rich: "#濃厚焙香", mid: "#均衡派" },
          milk: { oat: "#燕麥奶派", soy: "#豆奶派", dairy: "#鮮奶派" },
          new: "#抹茶新手",
        },
      },
      for_you: "FOR YOU", match: "配對 {p}%", more: "詳細資料", less: "收起",
      t_flavour: "風味", t_aroma: "香氣", t_bitter: "苦澀味", t_use: "適合", bitter: "明顯", t_reviews: "網上評價", t_sizes: "規格及庫存",
      notes_from_rv: "{a}來自網上評價", notes_from_off: "{a}來自官方", chip_in: "有貨", chip_out: "售罄", chip_unk: "不明", bitter_low: "低",
      aromas: { floral: "花香", seaweed: "海苔／海風香", grassy: "青草／菠菜香", nutty: "堅果香", roasted: "烘焙香", sweet: "甜香", creamy: "奶香", aromatic: "香氣濃郁", pine: "松木香" },
      uses_full: { koicha: "濃茶", usucha: "薄茶", latte: "抹茶拿鐵", cooking: "烹飪及烘焙", cold: "冷泡／冰飲", daily: "日常飲用", ceremony: "茶道" }, poster_alt: "MATCHA WATCH 你是哪一種抹茶人？抹茶人格測驗",
      intro_h: "你是哪一種抹茶人？", intro_p: "回答幾個小問題，看看你的抹茶人格，再從 13 間日本茶舖的現貨中，找出最適合你的一款。", fact1: "8 種抹茶人格", fact2: "約 1–2 分鐘", start: "開始",
      q: "問題 {n}",
      level_h: "你和抹茶的關係是…", level: { new: ["剛開始接觸", "還在摸索自己喜歡甚麼"], regular: ["已經常常喝", "想發掘未試過的新口味"] },
      freq_h: "你多久喝一次抹茶？", freq: { occ: ["偶爾想起才喝", "一個月幾次"], weekly: ["每週兩三杯", "有空就來一杯"], daily: ["每天一杯", "生活的一部分"], multi: ["每天兩杯以上", "沒有抹茶不行"] },
      use1_h: "你最常怎樣喝？", use2_h: "還會怎樣喝？", use2_p: "可以再選一個，或直接略過。",
      use: { latte: ["抹茶拿鐵", "加奶也要夠味"], usucha: ["薄茶", "清飲，每天刷一碗"], koicha: ["濃茶", "濃稠、旨味十足"], cold: ["手搖／冰飲", "手搖飲、冰抹茶、冷泡都算"], cooking: ["甜點烘焙", "蛋糕、雪糕、曲奇"] },
      milk_h: "你通常配哪種奶？", milk: { dairy: ["牛奶", "鮮奶、全脂或低脂"], oat: ["燕麥奶", "帶穀物香"], soy: ["豆奶", "豆香明顯"], other: ["其他／不一定", "看心情"] },
      sweet_h: "你的抹茶通常…", sweet: { none: ["完全不加糖", "要喝出茶本身的味道"], little: ["微甜就好", "一點點糖漿或蜜"], very: ["越甜越好", "甜才是快樂"] },
      taste_h: "拖動抹茶滴，畫出你喜歡的味道", taste_p: "點一下或拖動到最接近你理想一杯的位置。",
      ax: { t: "甘甜順口", b: "甘苦焙香", l: "清爽輕盈", r: "濃郁醇厚" },
      read: { sweet_light: "清甜輕盈", sweet_rich: "甘甜濃郁", bold_light: "清爽帶甘苦", bold_rich: "濃厚帶焙香", mid: "均衡圓潤" },
      near: "口味接近：{n}",
      aroma_h: "你最喜歡哪種香氣？", aroma_p: "最多選兩個，也可以略過。",
      aroma: { floral: ["花香果香", "清雅、帶點花果氣息"], nutty: ["堅果焙香", "烘烤、可可般的香氣"], umami: ["海苔旨味", "鮮甜、帶海風般的回甘"],
        fresh: ["青草清新", "新鮮嫩葉的清爽"], creamy: ["奶香甘甜", "圓潤柔和，像牛奶糖"] },
      body_h: "你喜歡抹茶入口的口感是…", body: { light: ["清爽輕盈", "像茶一樣順口"], mid: ["圓潤適中", "不輕不重剛剛好"], rich: ["濃稠厚實", "越濃越過癮"] },
      why_scent: "帶{n}",
      time_h: "抹茶通常在甚麼時候出場？", time: { morning: ["起床後", "一天的開機鍵"], afternoon: ["午後", "下午茶時間"], work: ["工作或讀書時", "專注提神"], night: ["夜晚", "放鬆時刻"], weekend: ["週末", "慢慢享受"] },
      wk_h: "一個理想的週末，你會…", wk: { cafe: ["到處探索咖啡店", "順便打卡"], home: ["在家慢慢刷一碗茶", "享受安靜時光"], bake: ["動手做甜點", "廚房就是遊樂場"], outdoor: ["出門走走", "手上一杯冰飲"], stay: ["躲在家追劇", "配一點甜品"] },
      bud_h: "一罐 30g 的抹茶，你的預算是？", bud_p: "大部分茶舖一罐約 20–40g。", bud_any: "不限", bud_max: "最多 {p}", per30: "／30g",
      tried_h: "你試過哪些抹茶？", tried_p: "點一下 = 💚 喜歡　兩下 = 😐 一般　三下 = 👎 不合口味　再點 = 取消。只會儲存在你的裝置。", tried_q: "搜尋，例如 青嵐、Sayaka、一保堂…", tried_n: "已標記 {n} 款",
      you_are: "你是…", conc: "抹茶濃度指數", month: "每月用量", month_v: "約 {g}g", pack: "每包最好不超過 {p}", lucky: "幸運茶具", radar: "口味雷達", persona: "抹茶人格",
      your_matcha: "你的命定抹茶", buddies: "最佳茶友", foot: "你是哪一種抹茶人？",
      r_h: "為你推薦的抹茶", r_p: "按你的口味、喝法、用量和預算排序，現貨優先。", r_more: "再推薦三款", r_nope: "不合口味", r_open: "官方網店 →",
      ideal_h: "你的理想抹茶", ideal_p: "最合你口味，但暫時售罄。加入關注，補貨時通知你。", star: "☆ 加入關注", starred: "★ 已加入關注", tg: "Telegram 補貨通知", my_watch: "查看我的關注清單 →", watch_n: "已關注 {n} 款",
      save: "儲存圖片", save_receipt: "儲存小票圖片", ss_h: "你的抹茶人格小票", ss_tip: "長按圖片即可儲存到相簿", ss_share: "儲存／分享", ss_dl: "下載圖片", ss_close: "關閉", print: "列印小票", dl_sticker: "下載我的角色貼紙", tab_receipt: "人格小票", tab_stickers: "角色貼紙",
      g_h: "把抹茶日常，貼起來。", g_p: "八款角色・紙感邊框・透明背景 PNG", g_all: "下載全部 8 款", g_png: "下載 PNG", credits: "素材來源", share: "分享連結", again: "再玩一次",
      rp_btn: "結果不準確？回報給我們", rp_h: "哪裡不準確？", rp_types: { character: "角色不像我", taste: "口味分析不準", picks: "推薦的抹茶不合適", other: "其他" },
      rp_ph: "可以簡單說說原因，例如：我很少喝拿鐵，但結果是抹茶拿鐵", rp_note: "會連同你的測驗答案一併匿名送出，不含任何個人資料。", rp_send: "送出", rp_sending: "送出中…",
      rp_thanks: "多謝！我們會用你的意見改善測驗。", rp_fail: "未能送出，請稍後再試。", saving: "正在產生圖片…", saved: "圖片已儲存", save_fail: "未能產生圖片，請直接截圖保存。", copied: "已複製連結",
      in_stock: "有貨", sold_out: "售罄", restocked: "今日補貨",
      why_like: "和你喜歡的「{n}」相似", why_taste: "符合你選的「{n}」口味", why_use: "適合{u}", why_price: "30g 約 {p}", why_budget: "預算之內", why_pack: "{s} 裝，份量剛好", why_caf: "低咖啡因，晚上也適合",
      none: "暫時找不到合適又有貨的抹茶，試試放寬預算。",
      note: "測驗答案會以匿名方式記錄（不含任何個人資料），用來改善推薦。人格結果只供娛樂。推薦按網上評價及官方描述的口味標籤計算；價錢及庫存以官方網店為準。",
      tags: { umami: "旨味", sweet: "甘甜", mellow: "圓潤順滑", rich: "濃郁醇厚", light: "清淡", fresh: "清新", creamy: "綿滑", nutty: "堅果香", roasted: "焙香",
        grassy: "青草香", floral: "花香", cocoa: "可可", seaweed: "海苔香", lingering: "餘韻悠長", caramel: "焦糖", fruity: "果香", tart: "微酸", aromatic: "香氣足", bitter_low: "苦味輕" },
      uses: { latte: "抹茶拿鐵", usucha: "薄茶", koicha: "濃茶", cold: "冰飲", cooking: "烘焙" },
      rd: ["甘甜", "花香", "清爽", "苦韻", "焙香", "濃郁"],
      packs: { s: "20g 小罐", m: "30–40g 罐", l: "100g 袋", xl: "100g 以上大包裝" },
      chars: {
        chasen: { name: "茶筅", type: "晨間儀式派", tags: ["#一日之計在於茶", "#刷刷刷", "#儀式感滿分"], lucky: "茶杓",
          desc: "你和茶筅一樣，每天都要先把自己「刷」醒。比起結果，你更享受刷茶的過程，一碗細緻的薄茶就是你的開機鍵。" },
        latte: { name: "抹茶拿鐵", type: "奶泡社交派", tags: ["#下午茶主持人", "#拉花控", "#打卡必備"], lucky: "奶泡器",
          desc: "你喜歡抹茶，也喜歡和人分享抹茶。奶香、甜度和顏值缺一不可，一杯好看的拿鐵就能讓整個下午亮起來。" },
        koicha: { name: "濃茶碗", type: "濃度狂熱派", tags: ["#越濃越好", "#苦也是一種甜", "#抹茶原教旨主義"], lucky: "樂燒茶碗",
          desc: "你對抹茶的要求只有一個字：濃。稀稀的抹茶滿足不了你，要像濃湯一樣稠、旨味在口中久久不散才算合格。" },
        dango: { name: "三色糰子", type: "甜點至上派", tags: ["#抹茶甜點雷達", "#甜度不能少", "#烘焙小能手"], lucky: "篩粉器",
          desc: "對你來說，抹茶最好的歸宿是蛋糕、雪糕和糰子。一看到「抹茶限定」就走不動，廚房裡永遠有一罐料理用抹茶。" },
        kakigori: { name: "抹茶刨冰", type: "清涼派", tags: ["#加冰才是正義", "#夏天限定靈魂", "#冷泡也可以"], lucky: "雪克杯",
          desc: "你相信抹茶加冰才是王道。冷泡、冰拿鐵還是刨冰都難不倒你，那份清爽微苦是你對抗炎熱的秘密武器。" },
        tin: { name: "茶罐", type: "囤貨派", tags: ["#一天不只一杯", "#補貨通知常駐", "#冰箱有抹茶專區"], lucky: "密封茶罐",
          desc: "抹茶不是你的興趣，而是日常必需品。冰箱裡有專屬的抹茶區，補貨通知一響，你總是第一個下單。" },
        mochi: { name: "抹茶麻糬", type: "隨緣新手派", tags: ["#想起才喝", "#慢慢入門", "#軟軟的也很好"], lucky: "小罐裝",
          desc: "你和抹茶的關係輕鬆自在，偶爾來一杯就很滿足。從溫和帶甜的抹茶開始，慢慢就會找到最喜歡的味道。" },
        pudding: { name: "抹茶布丁", type: "深夜療癒派", tags: ["#夜貓子", "#一天的獎勵", "#慢慢喝"], lucky: "暖手茶杯",
          desc: "對你來說，抹茶是一天結束時的療癒時光。你喜歡溫和順口、不太刺激的味道，配一點甜，然後好好休息。" },
      },
    },
    en: {
      loading: "Loading…", load_fail: "Couldn't load the data right now. Please try again later.", next: "Next", back: "Back", skip: "Skip", see: "View results",
      tip_h: "How to mark", tip1: "Tap once", tip2: "Twice", tip3: "Three times", tip_f: "Tap again to clear", st: { love: "Loved", ok: "Okay", no: "Not for me", none: "Not tried" },
      me: {
        when: { morning: "Morning", afternoon: "Afternoon", work: "Focus-time", night: "Late-night", weekend: "Weekend" },
        style: { latte: "latte", usucha: "usucha", koicha: "koicha", cold: "iced matcha", cooking: "matcha dessert" },
        type: "{w} {s} lover",
        drink: { latte: "a matcha latte", usucha: "a bowl of usucha", koicha: "koicha", cold: "iced matcha", cooking: "matcha in desserts and bakes" },
        milk: { dairy: " with dairy milk", oat: " with oat milk", soy: " with soy milk", other: "" },
        freq: { occ: "now and then - matcha is a guest star, not a series regular", weekly: "two or three a week, the exact dose of \"I'm looking after myself\"",
          daily: "once a day; without it the day doesn't quite boot up", multi: "more than once a day - your bloodstream is roughly 30% matcha" },
        cook: { occ: "whenever inspiration strikes", weekly: "two or three times a week", daily: "almost every day", multi: "practically nonstop - the kitchen is your second home" },
        time: { morning: "The alarm goes off and the whisk comes out; coffee can wait its turn", afternoon: "Around 3pm your brain sends out the matcha signal",
          work: "The busier it gets, the more you drink - it's your secret productivity tool", night: "Late at night is matcha o'clock: a well-earned reward", weekend: "Weekdays are too rushed; matcha deserves your slow weekends" },
        sweet: { none: "none at all - it would only get between you and your tea", little: "just a little; life and matcha needn't be too sugary", very: "the more the merrier - bitterness, please see yourself out" },
        wk: { cafe: "Weekend plan: the next café you haven't been to yet", home: "Ideal weekend: whisking a bowl at home while the world waits", bake: "Weekends turn your kitchen into a lab, with matcha as the star",
          outdoor: "Weekend essentials: keys, wallet, iced matcha (not necessarily in that order)", stay: "Weekend: shows, sweets, and the sofa as first class" },
        taste: "Taste-wise you lean {t}",
        scent: "Going by your taste map, you'll enjoy matcha with {s} notes. ",
        scentTags: { floral: "#FloralNotes", nutty: "#NuttyRoasty", umami: "#UmamiSeaweed", fresh: "#FreshAndGrassy", creamy: "#CreamySweet" },
        new: "New to matcha? Good - the fun part starts now.",
        like: "You're the {n} because you {r}.",
        why: {
          use: { latte: "need that creamy, milky hit", usucha: "like whisking a bowl of usucha", koicha: "want it as thick as soup", cold: "like it iced", cooking: "love baking with matcha" },
          freq: { occ: "drink it when the mood strikes", weekly: "have a few cups a week", daily: "need one every day", multi: "drink more than one a day" },
          sweet: { none: "skip the sugar", little: "like it lightly sweet", very: "love it sweet" },
          time: { morning: "start your mornings with it", afternoon: "never skip tea break", work: "rely on it to focus", night: "unwind with it at night", weekend: "save it for slow weekends" },
          wk: { cafe: "love café hopping", home: "like whisking at home", bake: "spend weekends in the kitchen", outdoor: "head out with an iced drink", stay: "stay in with shows and sweets" },
          taste: { sweet_light: "lean light and sweet", sweet_rich: "lean rich and sweet", bold_light: "lean crisp and bitter", bold_rich: "lean deep and roasty", mid: "like it balanced" },
          level: "are just starting out",
        },
        loved: "Loving {n} gives your taste away too.",
        tags: {
          use: { latte: "#LatteLover", usucha: "#WhiskWhiskWhisk", koicha: "#StrongerIsBetter", cold: "#IceIsRight", cooking: "#MatchaDessertFan" },
          freq: { occ: "#WhenIFeelLikeIt", weekly: "#WeeklyTreat", daily: "#OneADay", multi: "#MoreThanOneCup" },
          sweet: { none: "#NoSugar", little: "#JustABitSweet", very: "#SweetTooth" },
          time: { morning: "#TeaFirstThing", afternoon: "#TeaBreak", work: "#FocusFuel", night: "#NightOwl", weekend: "#WeekendOnly" },
          wk: { cafe: "#CafeHopper", home: "#HomeWhisker", bake: "#KitchenLab", outdoor: "#IcedOnTheGo", stay: "#CosyNightIn" },
          taste: { sweet_light: "#LightAndSweet", sweet_rich: "#RichAndSweet", bold_light: "#CrispAndBitter", bold_rich: "#DeepAndRoasty", mid: "#Balanced" },
          milk: { oat: "#OatMilk", soy: "#SoyMilk", dairy: "#DairyMilk" },
          new: "#MatchaNewbie",
        },
      },
      for_you: "FOR YOU", match: "{p}% match", more: "Details", less: "Hide",
      t_flavour: "Flavour", t_aroma: "Aroma", t_bitter: "Bitterness", t_use: "Good for", bitter: "noticeable", t_reviews: "Reviews online", t_sizes: "Sizes & stock",
      notes_from_rv: "{a} from online reviews", notes_from_off: "{a} from the shop", chip_in: "In", chip_out: "Sold out", chip_unk: "Unknown", bitter_low: "low",
      aromas: { floral: "floral", seaweed: "seaweed / sea breeze", grassy: "fresh grass / spinach", nutty: "nutty", roasted: "toasty / roasted", sweet: "sweet", creamy: "creamy", aromatic: "strongly fragrant", pine: "pine" },
      uses_full: { koicha: "koicha (thick tea)", usucha: "usucha (thin tea)", latte: "lattes", cooking: "cooking & baking", cold: "cold / iced", daily: "everyday drinking", ceremony: "tea ceremony" }, poster_alt: "MATCHA WATCH - Find your matcha personality! Matcha personality quiz",
      intro_h: "What kind of matcha person are you?", fact1: "8 matcha personalities", fact2: "1-2 minutes", intro_p: "Answer a few quick questions to find your matcha personality - and the matcha in stock now at 13 Japanese tea shops that suits you best. Takes 1-2 minutes.", start: "Start",
      q: "Question {n}",
      level_h: "You and matcha are…", level: { new: ["Just getting started", "Still finding what I like"], regular: ["Old friends", "I want to discover something new"] },
      freq_h: "How often do you drink matcha?", freq: { occ: ["Now and then", "A few times a month"], weekly: ["2-3 cups a week", "Whenever I have time"], daily: ["One a day", "Part of my routine"], multi: ["Two or more a day", "Can't live without it"] },
      use1_h: "How do you usually drink it?", use2_h: "Any other way you drink it?", use2_p: "Pick one more, or skip.",
      use: { latte: ["Matcha latte", "Still bold with milk"], usucha: ["Usucha", "Thin tea, whisked daily"], koicha: ["Koicha", "Thick, deep umami"], cold: ["Tea-shop / iced drinks", "Bubble tea, iced matcha, cold brew"], cooking: ["Baking & desserts", "Cakes, ice cream, cookies"] },
      milk_h: "Which milk do you use?", milk: { dairy: ["Dairy", "Whole or skim"], oat: ["Oat", "Toasty, grainy"], soy: ["Soy", "Noticeably beany"], other: ["Other / it varies", "Depends on my mood"] },
      sweet_h: "Your matcha is usually…", sweet: { none: ["Unsweetened", "I want to taste the tea"], little: ["Lightly sweet", "A little syrup or honey"], very: ["The sweeter the better", "Sweet = happy"] },
      taste_h: "Drag the drop to draw your taste", taste_p: "Tap or drag to where your ideal cup would be.",
      ax: { t: "Sweet & smooth", b: "Bold & roasty", l: "Light & fresh", r: "Rich & deep" },
      read: { sweet_light: "Light and sweet", sweet_rich: "Rich and sweet", bold_light: "Crisp with a bitter edge", bold_rich: "Deep and roasty", mid: "Balanced and smooth" },
      near: "Tastes like: {n}",
      aroma_h: "Which aromas do you like most?", aroma_p: "Pick up to two, or skip.",
      aroma: { floral: ["Floral & fruity", "Delicate, a hint of flowers"], nutty: ["Nutty & roasty", "Toasty, cocoa-like"], umami: ["Seaweed & umami", "Savoury-sweet, oceanic finish"],
        fresh: ["Fresh & grassy", "Bright young leaves"], creamy: ["Creamy & sweet", "Smooth and soft, milky-caramel"] },
      body_h: "How full-bodied do you like it?", body: { light: ["Light & clean", "Easy, like tea"], mid: ["Smooth & medium", "Not too light, not too heavy"], rich: ["Thick & full", "The denser the better"] },
      why_scent: "{n} notes",
      time_h: "When does matcha usually happen?", time: { morning: ["After waking up", "My start button"], afternoon: ["Afternoon", "Tea-break time"], work: ["Working or studying", "Focus fuel"], night: ["Evening", "Wind-down time"], weekend: ["Weekends", "Taking it slow"] },
      wk_h: "Your ideal weekend is…", wk: { cafe: ["Café hopping", "And a photo or two"], home: ["Whisking a bowl at home", "Quiet me-time"], bake: ["Baking something", "The kitchen is my playground"], outdoor: ["Out and about", "Iced drink in hand"], stay: ["Bingeing shows at home", "With something sweet"] },
      bud_h: "Your budget for a 30g tin?", bud_p: "Most shops sell tins of about 20-40g.", bud_any: "No limit", bud_max: "Up to {p}", per30: " / 30g",
      tried_h: "Which have you tried?", tried_p: "Tap once = 💚 loved · twice = 😐 okay · three times = 👎 not for me · again = clear. Saved only on this device.", tried_q: "Search, e.g. Aoarashi, Sayaka, Ippodo…", tried_n: "{n} marked",
      you_are: "You are…", conc: "Matcha intensity", month: "Monthly use", month_v: "≈ {g}g", pack: "Packs up to {p}", lucky: "Lucky tea tool", radar: "Taste radar", persona: "Matcha persona",
      your_matcha: "Your matcha", buddies: "Matcha buddies", foot: "What kind of matcha person are you?",
      r_h: "Matcha picked for you", r_p: "Ranked by taste, how you drink it, how much and budget - in stock first.", r_more: "3 more picks", r_nope: "Not for me", r_open: "Official shop →",
      ideal_h: "Your ideal matcha", ideal_p: "Your best taste match, but sold out right now. Watch it to get a restock alert.", star: "☆ Watch it", starred: "★ Watching", tg: "Telegram restock alerts", my_watch: "See my watchlist →", watch_n: "{n} watched",
      save: "Save image", save_receipt: "Save receipt image", ss_h: "Your matcha receipt", ss_tip: "Press and hold the picture to save it to your photos", ss_share: "Save / share", ss_dl: "Download", ss_close: "Close", print: "Print receipt", dl_sticker: "Download my sticker", tab_receipt: "Receipt", tab_stickers: "Stickers",
      g_h: "Stick your matcha days on.", g_p: "Eight characters · paper border · transparent PNG", g_all: "Download all 8", g_png: "Download PNG", credits: "Material credits", share: "Share link", again: "Play again",
      rp_btn: "Result not right? Tell us", rp_h: "What wasn't right?", rp_types: { character: "The character isn't me", taste: "Taste analysis is off", picks: "Recommended matcha don't fit", other: "Something else" },
      rp_ph: "A few words on why, e.g. I rarely drink lattes but got Matcha Latte", rp_note: "Sent anonymously together with your quiz answers - no personal details.", rp_send: "Send", rp_sending: "Sending…",
      rp_thanks: "Thank you! We'll use this to improve the quiz.", rp_fail: "Couldn't send - please try again later.", saving: "Making your image…", saved: "Image saved", save_fail: "Couldn't make the image - take a screenshot instead.", copied: "Link copied",
      in_stock: "In stock", sold_out: "Sold out", restocked: "Restocked today",
      why_like: "Like the {n} you loved", why_taste: "Matches your \"{n}\" taste", why_use: "Good for {u}", why_price: "≈ {p} per 30g", why_budget: "Within budget", why_pack: "{s} - right amount for you", why_caf: "Low caffeine - fine for evenings",
      none: "No in-stock matcha fits yet - try a higher budget.",
      note: "Quiz answers are recorded anonymously (no personal details) to improve the picks. The personality is just for fun. Picks use taste tags from online reviews and the shops' own descriptions; always check price and stock on the official shop.",
      tags: { umami: "umami", sweet: "sweet", mellow: "smooth", rich: "rich", light: "light", fresh: "fresh", creamy: "creamy", nutty: "nutty", roasted: "roasty",
        grassy: "grassy", floral: "floral", cocoa: "cocoa", seaweed: "seaweed", lingering: "long finish", caramel: "caramel", fruity: "fruity", tart: "tart", aromatic: "fragrant", bitter_low: "low bitterness" },
      uses: { latte: "lattes", usucha: "usucha", koicha: "koicha", cold: "iced drinks", cooking: "baking" },
      rd: ["Sweet", "Floral", "Light", "Bitter", "Roasty", "Rich"],
      packs: { s: "a 20g tin", m: "a 30-40g tin", l: "a 100g bag", xl: "100g+ packs" },
      chars: {
        chasen: { name: "Chasen", type: "The Morning Ritualist", tags: ["#TeaFirstThing", "#WhiskWhiskWhisk", "#RitualMode"], lucky: "Bamboo scoop",
          desc: "Like a bamboo whisk, you need a good whisk to wake up. You enjoy the making as much as the drinking - a careful bowl of usucha is your power button." },
        latte: { name: "Matcha Latte", type: "The Social Butterfly", tags: ["#TeaBreakHost", "#LatteArtFan", "#PicsOrItDidntHappen"], lucky: "Milk frother",
          desc: "You love matcha and love sharing it. Creamy, sweet and pretty - one good-looking latte lights up your whole afternoon." },
        koicha: { name: "Koicha Bowl", type: "The Intensity Addict", tags: ["#StrongerIsBetter", "#BitterIsSweet", "#MatchaPurist"], lucky: "Raku tea bowl",
          desc: "Your one rule for matcha: strong. Thin tea won't do - it should be thick as soup, with umami that lingers." },
        dango: { name: "Dango", type: "Dessert First", tags: ["#MatchaDessertRadar", "#SweetEnough", "#HomeBaker"], lucky: "Flour sifter",
          desc: "For you, matcha's true home is cake, ice cream and dango. 'Matcha limited edition' stops you in your tracks, and there's always a tin of cooking matcha in your kitchen." },
        kakigori: { name: "Matcha Kakigori", type: "The Cool One", tags: ["#IceIsRight", "#SummerSoul", "#ColdBrewToo"], lucky: "Shaker",
          desc: "Matcha over ice is your way. Cold brew, iced latte or shaved ice - that crisp, gentle bitterness is your secret weapon against the heat." },
        tin: { name: "Tea Tin", type: "The Stockpiler", tags: ["#MoreThanOneCup", "#RestockAlertsOn", "#MatchaShelfInTheFridge"], lucky: "Airtight canister",
          desc: "Matcha isn't a hobby, it's a daily essential. There's a matcha shelf in your fridge, and when a restock alert pings you're first to order." },
        mochi: { name: "Matcha Mochi", type: "The Easy-going Beginner", tags: ["#WhenIFeelLikeIt", "#LearningSlowly", "#SoftIsFine"], lucky: "A small tin",
          desc: "You and matcha keep it relaxed - a cup now and then is plenty. Start with something gentle and a little sweet, and your favourite will find you." },
        pudding: { name: "Matcha Pudding", type: "The Night-time Comfort", tags: ["#NightOwl", "#TodaysReward", "#SlowSips"], lucky: "Warm mug",
          desc: "Matcha is how you unwind at the end of the day. You like it smooth and gentle, with a little sweetness - then a good rest." },
      },
    },
  };
  let lang = store.get("mw.lang", null) || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");
  const T = (k, v) => {
    let s = k.split(".").reduce((o, p) => (o == null ? o : o[p]), I18N[lang]);
    if (s == null) s = k;
    if (v && typeof s === "string") for (const [a, b] of Object.entries(v)) s = s.replaceAll("{" + a + "}", b);
    return s;
  };

  // ================================================================== data (same rules as the main site)
  const SIZE_PAREN = /\s*[(（][^()（）]*?(\d+(?:\.\d+)?\s*[gｇ])[^()（）]*[)）]/;
  const SIZE_RE = /[\s　]*[\[［／/]?\s*(\d+(?:\.\d+)?\s*[gｇ](?:\s*[×x]\s*\d+\S*?)?\s*(?:チャック袋入|缶入り?|袋入り?|箱入り?|缶|袋|箱|Box|Bag|Can|box|bag|can)?(?:\s*[（(][^)）]*[)）])?)\s*[\]］]?/;
  function splitSize(it) {
    let name = it.product.trim();
    let size = it.variant && it.variant !== "from" ? it.variant.trim() : "";
    if (size) {
      const i = name.lastIndexOf(size);
      if (i > 0) name = name.slice(0, i) + name.slice(i + size.length).replace(/^入り?/, "");
      name = name.replace(/\s*[(（]\s*(large pack|大容量)?\s*[)）]/i, "");
      return { base: name.replace(/[\s　／/]+$/, "").trim() || it.product, size };
    }
    let m = name.match(SIZE_PAREN);
    if (m) return { base: name.replace(m[0], "").trim(), size: m[0].trim().replace(/^[(（]|[)）]$/g, "") };
    m = name.match(SIZE_RE);
    if (m && m.index > 0) return { base: (name.slice(0, m.index) + name.slice(m.index + m[0].length)).replace(/[\s　／/]+$/, "").trim(), size: m[1].trim() };
    return { base: name, size: "" };
  }
  function grams(text) {
    const m = String(text || "").match(/(\d+(?:\.\d+)?)\s*(kg|ｋｇ|[gｇ])(?:\s*[×x]\s*(\d+))?/i);
    return m ? parseFloat(m[1]) * (/k/i.test(m[2]) ? 1000 : 1) * (m[3] ? parseInt(m[3], 10) : 1) : null;
  }
  function longestMatch(list, name) {
    let best = null, len = 0;
    for (const [m, zh] of list || []) if (name.toLowerCase().includes(m.toLowerCase()) && m.length > len) { best = zh; len = m.length; }
    return best;
  }
  const cleanJa = (t) => t.replace(/【[^】]*】/g, "").replace(/[(（][ぁ-んァ-ヶー・\s]+[)）]/g, "").replace(SIZE_RE, " ").replace(/[(（]\s*[)）]/g, "")
    .replace(/^\d{4,}\s+/, "").replace(/\s+/g, " ").trim();
  const SYMBOL = { JPY: "¥", HKD: "HK$", TWD: "NT$", USD: "US$" };
  let RATES = { JPY: 1, HKD: 0.049, TWD: 0.21, USD: 0.0064 };
  let cur = store.get("mw.cur", "HKD");
  if (!SYMBOL[cur]) cur = "HKD";
  const toCur = (jpy) => jpy * (RATES[cur] || 1);
  const money = (n) => SYMBOL[cur] + Math.round(n).toLocaleString("en-US");

  // taste profile: body (light->rich), sweet, bitter, roast, fresh, floral, seaweed
  // taste profile: body (light->rich), sweet, bitter, roast, fresh (fresh / grassy), floral, seaweed (umami / marine), nutty
  const DIMS = ["body", "sweet", "bitter", "roast", "fresh", "floral", "seaweed", "nutty"];
  const WT = { body: 1.2, sweet: 1.2, bitter: 1.1, roast: 0.9, fresh: 0.8, floral: 0.6, seaweed: 0.6, nutty: 0.6 };
  const TAG_VEC = {
    rich: { body: 1 }, umami: { body: 0.4, sweet: 0.3, seaweed: 0.5 }, creamy: { body: 0.5, sweet: 0.4 }, lingering: { body: 0.3 },
    light: { body: -1, fresh: 0.3 }, fresh: { body: -0.4, fresh: 1 }, grassy: { fresh: 1, bitter: 0.2 },
    sweet: { sweet: 1 }, mellow: { sweet: 0.6, bitter: -0.3 }, caramel: { sweet: 0.5, nutty: 0.4, roast: 0.3 },
    bitter: { bitter: 1, sweet: -0.4 }, astringent: { bitter: 1 }, tart: { bitter: 0.4, fresh: 0.3 }, bitter_low: { bitter: -0.8 },
    roasted: { roast: 1, floral: -0.3 }, nutty: { nutty: 1, roast: 0.2 }, cocoa: { nutty: 0.5, roast: 0.5, body: 0.2 },
    floral: { floral: 1, roast: -0.3 }, fruity: { floral: 0.7 }, aromatic: { floral: 0.4 }, seaweed: { seaweed: 1, body: 0.2 }, pine: { fresh: 0.4 },
  };
  function vec(tags) {
    const v = Object.fromEntries(DIMS.map((d) => [d, 0]));
    for (const t of tags) for (const [d, x] of Object.entries(TAG_VEC[t] || {})) v[d] += x;
    for (const d of DIMS) v[d] = clamp(v[d], -1.2, 1.2);
    return v;
  }
  const dist = (a, b) => Math.sqrt(DIMS.reduce((s, d) => s + WT[d] * (a[d] - b[d]) ** 2, 0));
  const sim = (a, b) => Math.exp(-(dist(a, b) ** 2) / 3.2);
  // stricter match for recommendations: a clearly different taste should score low
  const tasteSim = (a, b) => Math.exp(-(dist(a, b) ** 2) / 1.4);

  let PRODUCTS = [], BRANDS = {};
  async function getJSON(p) { const r = await fetch(p + "?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw new Error(p); return r.json(); }
  async function load() {
    const [items, reviews, names, rates, brands] = await Promise.all([getJSON("data/items.json"), getJSON("data/reviews.json"),
      getJSON("data/names_zh.json").catch(() => ({ names: {} })), getJSON("data/rates.json").catch(() => null), getJSON("data/brands.json")]);
    if (rates?.rates) RATES = rates.rates;
    BRANDS = Object.fromEntries(brands.brands.map((b) => [b.id, b]));
    const today = new Date().toDateString();
    const groups = new Map();
    for (const it of items.items) {
      if (it.missing || it.kind === "other") continue;
      const { base, size } = splitSize(it);
      const key = it.brand + "|" + base;
      if (!groups.has(key)) groups.set(key, { key, brand: it.brand, name: base, sizes: [] });
      groups.get(key).sizes.push({ ...it, size, g: grams(size || it.product) });
    }
    PRODUCTS = [...groups.values()].map((g) => {
      const rv = reviews.reviews.find((r) => r.brand === g.brand && g.name.toLowerCase().includes(r.match.toLowerCase()));
      const desc = g.sizes.find((s) => s.taste?.tags?.length)?.taste?.tags || [];
      const tags = rv ? [...rv.tags, ...(rv.aroma || [])] : desc;
      const use = new Set(g.sizes.flatMap((s) => s.taste?.use || []));
      if (/濃茶|koicha/i.test(g.name)) use.add("koicha");
      if (/薄茶|usucha/i.test(g.name)) use.add("usucha");
      if (/食品用|加工用|cooking|culinary|業務用|製菓/i.test(g.name)) use.add("cooking");
      if (/latte|ラテ/i.test(g.name)) use.add("latte");
      let per30 = null;
      for (const s of g.sizes) if (s.price && s.g) { const jpy = s.price / (RATES[s.currency || "JPY"] || 1) * (30 / s.g); if (per30 == null || jpy < per30) per30 = jpy; }
      const ja = g.sizes.find((s) => s.product_ja)?.product_ja;
      const zh = ja ? cleanJa(ja).replace(/^抹茶[\s　]+/, "") : longestMatch(names.names?.[g.brand], g.name);
      const en = g.name.replace(/【[^】]*】/g, "").replace(/[(（][ぁ-んァ-ヶー・\s]+[)）]/g, "").replace(/\s*\((Principal matcha|Limited Edition Teas)\)/i, "")
        .replace(/_n(?=[\s　【]|$)/g, "").replace(/^\d{4,}\s+/, "").replace(SIZE_RE, " ").replace(/[\s　／/]+$/, "").replace(/\s+/g, " ").trim() || g.name;
      const inSizes = g.sizes.filter((s) => s.available === true);
      return {
        key: g.key, brand: g.brand, en, zh: zh || null, img: g.sizes.find((s) => s.image)?.image || "", rv: rv || null, shopTags: desc, shopUse: [...use],
        url: (inSizes[0] || g.sizes[0]).url, sizes: g.sizes, tags, hasTaste: tags.length > 0, reviewed: !!rv, v: vec(tags), use, per30,
        minG: Math.min(...g.sizes.map((s) => s.g || Infinity)), inStock: inSizes.length > 0,
        lowCaf: /low caffeine|caffeine[- ]?less|decaf|低カフェ|カフェインレス|低咖啡因/i.test(g.name + " " + (ja || "")),
        restocked: inSizes.some((s) => s.last_restock && new Date(s.last_restock).toDateString() === today),
      };
    });
  }
  const pname = (p) => (lang === "zh" && p.zh ? p.zh : p.en);
  const shopName = (p) => { const b = BRANDS[p.brand] || {}; return lang === "zh" ? (b.name_ja || b.name) : b.name; };

  // ================================================================== answers + scoring
  const A = { level: null, freq: null, use1: null, use2: null, milk: null, sweet: null, x: 0, y: 0, moved: false, aroma: [], body: null, time: null, wk: null, budget: 0,
    tasted: {}, nope: new Set(), shown: 0 };
  // every quiz starts blank: earlier "tried" marks are not kept (and old saved ones are cleared)
  try { localStorage.removeItem("mw.tasted"); } catch { /* private mode */ }

  // points each answer gives each character. How you usually drink it leads; when, the ideal weekend, how often,
  // sweetness and the taste map (Q7) refine it. Every character can be reached from several answers.
  const PTS = {
    use: { latte: { latte: 3 }, usucha: { chasen: 3 }, koicha: { koicha: 3 }, cold: { kakigori: 3 }, cooking: { dango: 3 } },
    freq: { occ: { mochi: 2.5, pudding: 0.5 }, weekly: { latte: 0.5, kakigori: 0.5, mochi: 1 }, daily: { chasen: 1, tin: 2 }, multi: { tin: 3.5, koicha: 1 } },
    sweet: { none: { koicha: 1, chasen: 1, tin: 1.5 }, little: { mochi: 1.5, pudding: 1, chasen: 0.5 }, very: { dango: 1.5, latte: 1, pudding: 1.5 } },
    time: { morning: { chasen: 2, tin: 1 }, afternoon: { latte: 1, dango: 1.5 }, work: { tin: 3 }, night: { pudding: 3 }, weekend: { mochi: 1.5, kakigori: 1 } },
    wk: { cafe: { latte: 2.5 }, home: { chasen: 1.5, tin: 0.5, koicha: 0.5 }, bake: { dango: 2.5 }, outdoor: { kakigori: 2.5 }, stay: { pudding: 2.5, mochi: 1 } },
  };
  const W = { use: 1.3, use2: 0.4, freq: 0.9, sweet: 0.8, time: 0.9, wk: 0.9, taste: 1 };
  // Q7 taste map: each corner of the map suits different characters
  function tastePts() {
    const { x, y } = A;
    if (Math.abs(x) < 0.25 && Math.abs(y) < 0.25) return { mochi: 1.5, chasen: 0.5 };
    const o = {};
    const add = (c, v) => { o[c] = (o[c] || 0) + v; };
    if (y < -0.25) { add("pudding", 1); x > 0.2 ? (add("latte", 1), add("dango", 1)) : (add("mochi", 1), add("kakigori", 0.5)); }
    if (y > 0.25) { x > 0.2 ? (add("koicha", 2), add("tin", 0.5)) : (add("chasen", 1), add("kakigori", 0.5)); }
    if (x < -0.35) add("kakigori", 1);
    if (x > 0.35 && y >= -0.25) add("koicha", 0.5);
    return o;
  }
  // ties go to the types that are rarer by design, so the common ones don't win every draw
  const TIE = ["pudding", "mochi", "kakigori", "tin", "latte", "dango", "koicha", "chasen"];
  // character scores, plus how much each answer added to each character (used to explain the result)
  function scoreChars() {
    const s = Object.fromEntries(ORDER.map((c) => [c, 0]));
    const by = {};   // by[question][character] = points
    const add = (q, o, k) => { for (const [c, p] of Object.entries(o || {})) { s[c] += p * k; ((by[q] ||= {})[c] = (by[q][c] || 0) + p * k); } };
    add("use", PTS.use[A.use1], W.use); add("use2", PTS.use[A.use2], W.use2); add("freq", PTS.freq[A.freq], W.freq); add("sweet", PTS.sweet[A.sweet], W.sweet);
    add("time", PTS.time[A.time], W.time); add("wk", PTS.wk[A.wk], W.wk); add("taste", tastePts(), W.taste);
    if (A.level === "new") add("level", { mochi: 1.5 }, 1);
    // a very sweet tooth doesn't fit the purist types, and an unsweetened one doesn't fit the dessert types
    if (A.sweet === "very") { s.koicha -= 1.5; s.chasen -= 1; }
    if (A.sweet === "none") { s.dango -= 1; s.pudding -= 0.5; }
    // tie-break: how you drink it, then the rarer types
    const core = Object.fromEntries(ORDER.map((c) => [c, (PTS.use[A.use1] || {})[c] || 0]));
    const cid = TIE.reduce((best, c) => (s[c] > s[best] + 1e-9 || (Math.abs(s[c] - s[best]) < 1e-9 && core[c] > core[best]) ? c : best), TIE[0]);
    // which answers made it this character, strongest first
    const why = Object.entries(by).map(([q, o]) => [q, o[cid] || 0]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([q]) => q);
    return { cid, why };
  }
  const character = () => scoreChars().cid;
  // monthly use = cups a month x grams per cup (koicha needs about twice as much powder as usucha)
  const CUPS = { occ: 4, weekly: 10, daily: 30, multi: 60 };
  const G_PER_CUP = { usucha: 2, latte: 3.3, koicha: 4, cold: 2, cooking: 3 };   // a cafe-strength latte takes about 3-4g
  const monthlyG = () => Math.max(5, Math.round(((CUPS[A.freq] || 10) * (G_PER_CUP[A.use1] || 2)) / 5) * 5);
  // opened matcha is best within about a month, so the pack should not be much bigger than a month's use
  // (40g is the smallest common tin, so that is always allowed)
  const maxPack = () => Math.max(40, Math.floor((monthlyG() * 1.3) / 10) * 10);
  // ...and not so small that a heavy drinker would need a stack of them: at least about a sixth of a month's use
  // (60g a month -> 20g+, 240g a month -> 40g+), and no single-serve sticks/sachets once they drink most days
  const minPack = () => (monthlyG() >= 60 ? Math.max(20, Math.floor(monthlyG() / 6 / 10) * 10) : 0);
  const STICK = /stick|sachet|スティック|個包装|分包|individually/i;
  // never recommended: to-go packets (owner rule)
  const TOGO = /to[\s-]?go|携帯用|持ち歩き/i;
  // which taste tags count as each aroma in the scent question
  const SCENT_TAGS = { floral: ["floral", "fruity"], nutty: ["nutty", "roasted", "cocoa", "caramel"], umami: ["umami", "seaweed"],
    fresh: ["fresh", "grassy", "pine"], creamy: ["creamy", "mellow", "sweet"] };
  // The taste map also tells us which aromas they'd enjoy (up = sweet & smooth, down = bold & roasty,
  // left = light & fresh, right = rich & deep). The two strongest become their scent preference.
  function mapScents() {
    if (A.aroma && A.aroma.length) return A.aroma;          // (older shared links may carry chosen aromas)
    if (!A.moved) return [];
    const up = clamp(-A.y, 0, 1), down = clamp(A.y, 0, 1), left = clamp(-A.x, 0, 1), right = clamp(A.x, 0, 1);
    const w = { floral: up * 0.55 + left * 0.45, creamy: up * 0.55 + right * 0.45, umami: right * 0.75 + (1 - Math.abs(A.y)) * right * 0.25,
      nutty: down * 0.55 + right * 0.45, fresh: left * 0.6 + down * 0.4 };
    return Object.entries(w).filter(([, v]) => v >= 0.3).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  }
  // The receipt's taste radar (six axes, each opposite its opposite: sweet-bitter, floral-roasty, light-rich),
  // as 0-1 values. The same shape is worked out for every matcha, and picks must look like the person's own radar.
  function radarOf(t) {
    const light = clamp(-t.body * 0.8 + t.fresh * 0.4, -1.2, 1.2);
    return [t.sweet, t.floral, light, t.bitter, t.roast, t.body].map((v) => clamp((v + 0.6) / 1.6, 0.08, 1));
  }
  const radarGap = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;   // 0 = same shape
  const CULINARY = /料理|加工用|製菓|食品用|業務用|culinary|cooking|for baking|ingredient/i;
  const packKey = (g) => (g <= 15 ? "s" : g <= 70 ? "m" : g <= 140 ? "l" : "xl");
  // matcha intensity index = 50% how much they drink (monthly grams from Q2 + Q3)
  //                         + 25% drink style (Q3/Q4: koicha strongest, baking lightest)
  //                         + 25% taste (Q7 map: rich and bold score high; Q6: unsweetened adds, very sweet takes off)
  function intensity() {
    const amount = clamp(Math.log2(monthlyG() / 10) / Math.log2(24) * 100, 0, 100);   // 10g -> 0, 240g -> 100
    const STYLE = { koicha: 100, usucha: 70, latte: 40, cold: 35, cooking: 25 };
    const style = A.use2 ? (STYLE[A.use1] ?? 50) * 0.75 + (STYLE[A.use2] ?? 50) * 0.25 : (STYLE[A.use1] ?? 50);
    const taste = clamp(((A.x + 1) / 2) * 50 + ((A.y + 1) / 2) * 50 + ({ none: 15, little: 0, very: -15 }[A.sweet] || 0), 0, 100);
    return Math.round(clamp(0.5 * amount + 0.25 * style + 0.25 * taste, 5, 99));
  }

  // what the user's ideal cup tastes like
  function padVec() {
    // the taste map: up = sweet & smooth, down = bold & roasty, left = light & fresh, right = rich & deep.
    // Opposites stay opposite: sweet vs bitter, floral (light, sweet side) vs roasty (bold side), grassy vs rich, seaweed vs nutty.
    const up = Math.max(0, -A.y), down = Math.max(0, A.y), left = Math.max(0, -A.x), right = Math.max(0, A.x);
    return { body: A.x, sweet: -A.y * 0.9 + 0.2, bitter: down * 0.9 - up * 0.4, roast: down * 0.7 - up * 0.2,
      fresh: left * 0.6 - right * 0.2, floral: up * 0.35 + left * 0.2 - down * 0.3, seaweed: right * 0.45 * (1 - down * 0.5) + left * 0.1,
      nutty: down * 0.35 + right * 0.15 - up * 0.1 };
  }
  function target() {
    const t = padVec();
    if (A.sweet === "very") { t.sweet += 0.35; t.bitter -= 0.3; }
    if (A.sweet === "none") t.bitter += 0.1;
    // richness question: sets the light-rich target more precisely than the taste map alone
    if (A.body) t.body = t.body * 0.4 + { light: -0.8, mid: 0, rich: 0.85 }[A.body] * 0.6;
    // aroma question
    for (const k of mapScents()) {
      if (k === "floral") { t.floral += 0.8; t.roast -= 0.2; }
      if (k === "nutty") { t.nutty += 0.8; t.roast += 0.3; t.floral -= 0.2; }
      if (k === "umami") { t.seaweed += 0.8; t.body += 0.15; }
      if (k === "fresh") { t.fresh += 0.8; }
      if (k === "creamy") { t.sweet += 0.3; t.body += 0.1; t.bitter -= 0.2; }
    }
    if ((A.use1 === "latte" || A.use2 === "latte") && (A.milk === "oat" || A.milk === "soy")) { t.body += 0.3; t.bitter += 0.2; t.roast += 0.2; }
    const loved = PRODUCTS.filter((p) => A.tasted[p.key] === "love" && p.hasTaste);
    if (!loved.length) return t;
    const avg = Object.fromEntries(DIMS.map((d) => [d, loved.reduce((s, p) => s + p.v[d], 0) / loved.length]));
    const k = A.moved ? 0.45 : 0.75;
    return Object.fromEntries(DIMS.map((d) => [d, avg[d] * k + t[d] * (1 - k)]));
  }
  function useFit(p, u) {
    if (!u) return 0.7;
    const has = (k) => p.use.has(k);
    const bold = p.v.bitter + p.v.roast + Math.max(0, p.v.body) * 0.5;
    const cheap = p.per30 != null && p.per30 < 1900;
    switch (u) {
      case "latte": return has("latte") || has("cooking") || has("daily") ? 1 : (bold > 0.6 || cheap ? 0.75 : has("koicha") ? 0.35 : 0.55);
      case "usucha": return has("usucha") || has("ceremony") || has("daily") ? 1 : has("koicha") ? 0.85 : has("cooking") ? 0.3 : 0.6;
      case "koicha": return has("koicha") ? 1 : (p.v.sweet > 0.6 && p.v.bitter < 0.2 && p.v.body > 0.3 ? 0.6 : 0.25);
      case "cold": return has("cold") ? 1 : (p.v.fresh > 0.3 || p.v.sweet > 0.5 ? 0.75 : 0.55);
      case "cooking": return has("cooking") || has("latte") ? 1 : (bold > 0.6 || cheap ? 0.7 : 0.35);
      default: return 0.7;
    }
  }
  function rank(includeSoldOut) {
    const tgt = target();
    const loved = PRODUCTS.filter((p) => A.tasted[p.key] === "love" && p.hasTaste);
    const disliked = PRODUCTS.filter((p) => A.tasted[p.key] === "no" && p.hasTaste);
    const budgetJPY = A.budget ? A.budget / (RATES[cur] || 1) : null;
    const want = monthlyG(), cap = maxPack(), low = minPack(), scents = mapScents(), myRadar = radarOf(tgt);
    const disSim = (p) => (disliked.length ? Math.max(...disliked.map((d) => sim(d.v, p.v))) : 0);
    const out = [];
    for (const p of PRODUCTS) {
      // Q11: tried ones are not suggested again, and anything tasting close to a "not for me" is dropped
      if (!p.hasTaste || A.tasted[p.key] || A.nope.has(p.key) || !(includeSoldOut || p.inStock) || disSim(p) > 0.8) continue;
      if (TOGO.test(p.en + " " + (p.zh || "") + " " + p.sizes.map((x) => x.product).join(" "))) continue;
      // pack size: only sizes that would be finished within about a month of opening
      if (low > 0 && STICK.test(p.en + " " + (p.zh || "") + " " + p.sizes.map((x) => x.product).join(" "))) continue;
      const sizes = p.sizes.filter((x) => x.g && x.g <= cap && x.g >= low && (includeSoldOut || x.available === true));
      if (!sizes.length) continue;
      // size matters least: suggest the standard tin (closest to 30g, the smaller one on a tie) rather than a big bag;
      // packFit (closeness to a month's use) is only used for the "right amount" note
      let bestSize = null, std = Infinity;
      for (const x of sizes) { const d = Math.abs(Math.log(x.g / 30)); if (d < std - 1e-9 || (Math.abs(d - std) < 1e-9 && x.g < bestSize.g)) { std = d; bestSize = x; } }
      const packFit = Math.exp(-Math.abs(Math.log(bestSize.g / Math.max(want, 20))) * 0.8);
      // price per 30g of that size; Q10 budget is a hard limit on it
      const per30 = bestSize.price ? bestSize.price / (RATES[bestSize.currency || "JPY"] || 1) * (30 / bestSize.g) : null;
      if (budgetJPY && (per30 == null || per30 > budgetJPY)) continue;
      // culinary / cooking grade only for people who bake with it (or who set a really low budget)
      if (CULINARY.test(p.en + " " + (p.zh || "")) && A.use1 !== "cooking" && !(budgetJPY && budgetJPY < 2200)) continue;
      // budget is a price level, not just a ceiling: someone with a HK$260 budget wants something near it,
      // not the cheapest powder. Fit = 1 from about 55% of the budget up, falling to 0 at about 20%.
      const budgetFit = budgetJPY && per30 != null ? clamp((per30 / budgetJPY - 0.2) / 0.35, 0, 1) : null;
      // Q7 taste map (pulled towards what they loved in Q11) carries the most weight
      // the aromas they picked: how many of them this matcha actually has (from reviews, else the shop's description)
      const scentHits = scents.filter((k) => SCENT_TAGS[k].some((t) => p.tags.includes(t)));
      const taste = scents.length ? 0.7 * tasteSim(tgt, p.v) + 0.3 * (scentHits.length / scents.length) : tasteSim(tgt, p.v);
      // a strong flavour they did not ask for (roasty, bitter) or a missing sweetness they did ask for is a clash
      const clash = Math.max(0, p.v.roast - tgt.roast - 0.5) + Math.max(0, p.v.bitter - tgt.bitter - 0.6) + Math.max(0, tgt.sweet - p.v.sweet - 0.9)
        + Math.max(0, Math.abs(p.v.body - tgt.body) - 1.2);
      // how they drink it MOST (Q3) leads; the extra way (Q4) only adds a little
      const fit1 = useFit(p, A.use1), fit2 = A.use2 ? useFit(p, A.use2) : null;
      const use = fit2 == null ? fit1 : fit1 * 0.8 + fit2 * 0.2;
      // priority: budget level -> taste (flavour and aroma); pack size doesn't count (how they drink it is a filter below)
      let score = budgetFit != null
        ? 0.45 * budgetFit + 0.4 * taste + 0.15 * use
        : 0.6 * taste + 0.4 * use;
      score += (p.reviewed ? 0.03 : 0) + (p.restocked ? 0.02 : 0) - 0.5 * clash;
      if (A.time === "night") score += p.lowCaf ? 0.08 : 0;
      // no budget given: for baking a premium ceremonial grade is wasted, so lean towards good value
      if (budgetFit == null && per30 != null && A.use1 === "cooking") score -= clamp((per30 - 2500) / 12000, 0, 0.2);
      const dis = disSim(p);
      if (dis > 0.55) score -= (dis - 0.55) * 0.8;
      const like = loved.length ? loved.map((l) => [l, sim(l.v, p.v)]).sort((a, b) => b[1] - a[1])[0] : null;
      if (like) score += 0.08 * like[1];
      out.push({ p, score, taste, clash, use, fit1, budget: 1, like, bestSize, packFit, per30, scentHits, gap: radarGap(myRadar, radarOf(p.v)) });
    }
    // only suggest matcha that suits the way they drink it most (e.g. koicha-grade for koicha drinkers),
    // as long as there are enough of those to choose from
    // and always list the ones that suit it ahead of the rest
    const ok = (r) => !A.use1 || r.fit1 >= 0.75;
    let list = out.filter(ok);
    if (list.length < 3) list = out;
    // radar filter: keep matcha whose taste radar looks like the person's (average gap per axis up to 0.2);
    // if too few are that close, keep the 12 closest
    const close = list.filter((r) => r.gap <= 0.2);
    list = close.length >= 6 ? close : [...list].sort((a, b) => a.gap - b.gap).slice(0, 12);
    return list.sort((a, b) => (ok(b) - ok(a)) || b.score - a.score);
  }
  // Variety: the ranking stays, but matcha that score about the same are shuffled per person (a fixed random "seed"
  // for each quiz, so the result doesn't change on reload, language switch or "more picks"). Close scores swap
  // freely; clearly better matches stay ahead. Then at most one pick per shop.
  function seeded(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
  const VARIETY = 0.12;
  function varied(ranked) {
    const rnd = seeded(A.seed || 1);
    // only matcha close to the best match take part in the shuffle; weaker ones keep their place behind them
    const best = ranked.length ? ranked[0].score : 0;
    const keyed = ranked.map((r) => [r, r.score >= best - 0.25 && r.clash < 0.2 ? r.score - VARIETY * Math.log(-Math.log(Math.max(1e-9, rnd()))) : r.score - 1]);
    return keyed.sort((a, b) => b[1] - a[1]).map(([r]) => r);
  }
  function pickSet(ranked, from) {
    const out = [], used = new Set(), rest = varied(ranked).slice(from);
    for (const r of rest) {
      if (out.length >= 3) break;
      if (used.has(r.p.brand) && rest.filter((x) => !used.has(x.p.brand) && !out.includes(x)).length >= 3 - out.length) continue;
      out.push(r); used.add(r.p.brand);
    }
    return out;
  }
  function reasons(r) {
    const p = r.p, out = [];
    if (r.like && r.like[1] > 0.6) out.push(T("why_like", { n: pname(r.like[0]) }));
    if (r.scentHits && r.scentHits.length) out.push(T("why_scent", { n: r.scentHits.map((k) => T("aroma." + k)[0]).join(lang === "zh" ? "、" : " & ") }));
    if (r.taste > 0.55 && !r.clash) out.push(T("why_taste", { n: T("read." + tasteKey()) }));
    const top = p.tags.filter((t) => I18N[lang].tags[t]).slice(0, 3).map((t) => T("tags." + t));
    if (top.length) out.push(top.join(lang === "zh" ? "、" : ", "));
    const u = A.use1 && useFit(p, A.use1) >= 0.75 ? A.use1 : !A.use1 && A.use2 && useFit(p, A.use2) >= 0.75 ? A.use2 : null;
    if (u) out.push(T("why_use", { u: T("uses." + u) }));
    if (A.time === "night" && p.lowCaf) out.push(T("why_caf"));
    if (r.bestSize?.g && r.packFit >= 0.55) out.push(T("why_pack", { s: (r.bestSize.g >= 1000 ? r.bestSize.g / 1000 + "kg" : r.bestSize.g + "g") }));
    if (r.per30 != null) out.push(T("why_price", { p: money(toCur(r.per30)) }) + (A.budget ? " · " + T("why_budget") : ""));
    return out;
  }

  // ================================================================== screens
  const SCREENS = () => {
    const s = ["intro", "level", "freq", "use1", "use2"];
    if (["latte", "cold"].includes(A.use1) || ["latte", "cold"].includes(A.use2)) s.push("milk");
    s.push("sweet", "taste", "time", "wk", "budget");
    if (A.level === "regular") s.push("tried");
    s.push("result");
    return s;
  };
  let at = "intro";
  const app = $("#app");
  // Phones often reload a page that was in the background (e.g. after taking a screenshot and switching to a chat app).
  // Keep the quiz where it was for a couple of hours so the result (or the question you were on) comes back;
  // "play again" clears it, and an old one is ignored, so a new visit still starts blank.
  const KEEP_MS = 2 * 3600 * 1000;
  function saveProgress() {
    if (at === "intro") { try { localStorage.removeItem("mw.quiz"); } catch { /* ignore */ } return; }
    const { nope, ...rest } = A;
    store.set("mw.quiz", { t: Date.now(), at, A: { ...rest, nope: [...nope] } });
  }
  function restoreProgress() {
    const s = store.get("mw.quiz", null);
    if (!s || !s.A || Date.now() - s.t > KEEP_MS) return false;
    Object.assign(A, s.A, { nope: new Set(s.A.nope || []) });
    at = s.at;
    return true;
  }
  addEventListener("pagehide", saveProgress);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveProgress(); });
  // Anonymous quiz statistics: when someone finishes the quiz, one row (answers + result, nothing that identifies
  // them) goes to the site owner's private Google Sheet via the same Apps Script as the feedback form.
  // Skipped when the browser asks not to be tracked. Opening a shared result link or reloading doesn't count again.
  // anonymous statistics -> the owner's Google Sheet (skipped with Do Not Track / Global Privacy Control)
  function postStat(obj) {
    const url = (window.MATCHA_CONFIG || {}).feedbackUrl;
    if (!url || navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true) return;
    fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(obj), keepalive: true }).catch(() => {});
  }
  // "show other picks" on the results page: which set they saw, and which set they asked for instead
  function logMore(before, after) {
    try {
      postStat({ kind: "quiz_more", v: "20261210", qid: A.qid || "", lang, round: Math.round(A.shown / 3), character: character(),
        use1: A.use1, budget: A.budget ? Math.round(A.budget / (RATES[cur] || 1)) : 0,
        before: before.map((x) => x.p.en), after: after.map((x) => x.p.en) });
    } catch { /* statistics must never break the quiz */ }
  }
  function logQuiz() {
    try {
      // random id for this result only (links "show other picks" rows to it; nothing about the person)
      A.qid = Math.random().toString(36).slice(2, 10); saveProgress();
      const me = profile(), picks = pickSet(rank(false), 0);
      const count = (v) => Object.values(A.tasted).filter((x) => x === v).length;
      const body = { kind: "quiz", v: "20261210", qid: A.qid, lang, device: matchMedia("(pointer: coarse)").matches ? "phone" : "computer", steps: SCREENS().length - 2,
        a: { level: A.level, freq: A.freq, use1: A.use1, use2: A.use2, milk: A.milk, sweet: A.sweet, x: +A.x.toFixed(2), y: +A.y.toFixed(2), moved: A.moved,
          time: A.time, wk: A.wk, aroma: mapScents().join("+"), body: A.body, budget: A.budget ? Math.round(A.budget / (RATES[cur] || 1)) : 0, loved: count("love"), ok: count("ok"), no: count("no") },
        r: { character: character(), type: me.type, tags: me.tags.join(" "), intensity: intensity(), month: monthlyG(), picks: picks.map((x) => x.p.en) } };
      postStat(body);
    } catch { /* statistics must never break the quiz */ }
  }
  function go(name) {
    if (at === "intro" && name !== "intro" && !A.seed) A.seed = 1 + Math.floor(Math.random() * 2e9);
    if (name === "result" && at !== "result") setTimeout(logQuiz, 0); at = name; saveProgress(); render(); window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  function step(d) { const s = SCREENS(); go(s[clamp(s.indexOf(at) + d, 0, s.length - 1)]); }

  // little pictures on the answer cards: the owner's characters (milk answers keep simple emoji)
  const ICONS = {
    level: { new: "mochi", regular: "tin" }, freq: { occ: "mochi", weekly: "latte", daily: "chasen", multi: "tin" },
    use: { latte: "latte", usucha: "chasen", koicha: "koicha", cold: "kakigori", cooking: "dango" }, milk: { dairy: "🥛", oat: "🌾", soy: "🫘", other: "🎲" },
    sweet: { none: "koicha", little: "mochi", very: "dango" }, time: { morning: "chasen", afternoon: "latte", work: "tin", night: "pudding", weekend: "mochi" },
    wk: { cafe: "latte", home: "chasen", bake: "dango", outdoor: "kakigori", stay: "pudding" },
  };
  // the little matcha drop that walks along the progress line (same drawing as the taste-map drop)
  const walkerSVG = `<svg viewBox="0 0 58 58" aria-hidden="true"><path d="M29 4 C19 19 9 27 9 38 a20 20 0 0 0 40 0 C49 27 39 19 29 4 z" fill="#8cc63f" stroke="#283b26" stroke-width="2.5"/>` +
    `<circle cx="22" cy="37" r="2.4" fill="#283b26"/><circle cx="36" cy="37" r="2.4" fill="#283b26"/><path d="M25.5 43 q3.5 3 7 0" fill="none" stroke="#283b26" stroke-width="2" stroke-linecap="round"/>` +
    `<ellipse cx="21" cy="26" rx="3" ry="5" fill="#fff" opacity=".7"/></svg>`;
  const flagSVG = `<svg class="flag" viewBox="0 0 24 34" aria-hidden="true"><path d="M3 33 V3" stroke="#283b26" stroke-width="2" stroke-linecap="round"/><path d="M4 3 L21 9 L4 15 Z" fill="#2f4a22" stroke="#283b26" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const SLIP = `<span class="slip" aria-hidden="true"></span>`;
  // question screen: progress line with the walking drop, a character + question number, the question, then the footer
  function shell(title, hint, body, opts = {}) {
    const s = SCREENS().filter((x) => x !== "intro" && x !== "result");
    const i = s.indexOf(at), n = s.length, two = (k) => String(k).padStart(2, "0");
    const dots = s.map((_, k) => `<span class="dot${k <= i ? " done" : ""}">${k === i ? `<span class="walker">${walkerSVG}</span>` : ""}</span>`).join("");
    const prog = `<div class="prog" role="img" aria-label="${esc(T("q", { n: i + 1 }))} / ${n}"><span class="prog-count">${two(i + 1)} / ${two(n)}</span>` +
      `<div class="track"><span class="trail"></span>${dots}${flagSVG}</div></div>`;
    const head = `<div class="qhead"><span class="qbadge">${charImg(ORDER[Math.max(i, 0) % ORDER.length], "qchar")}<b>Q${i + 1}</b></span>` +
      `<div><h2>${esc(title)}</h2>${hint ? `<p class="hint">${esc(hint)}</p>` : ""}</div></div>`;
    const nav = `<div class="row"><button type="button" class="back" data-act="back">← ${esc(T("back"))}</button>` +
      (opts.skip ? `<button type="button" class="skip" data-act="skip">${esc(T("skip"))}</button>` : "") +
      `<button type="button" class="cta" data-act="next"${opts.need && !A[opts.need] ? " disabled" : ""}>${esc(opts.next || T("next"))} →</button></div>`;
    return `<div class="q qs${opts.cls ? " " + opts.cls : ""}">${prog}${head}<div class="qbody">${body}</div>${nav}</div>`;
  }
  // answers are torn paper slips; the chosen one turns green and tilts
  function optsHTML(group, field, keys) {
    return `<div class="opts">${keys.map((k) => {
      const [t, d] = T(`${group}.${k}`), on = A[field] === k;
      return `<button type="button" class="opt${on ? " on" : ""}" data-set="${field}" data-val="${k}" aria-pressed="${on}">${SLIP}<span class="slip tint" aria-hidden="true"></span>` +
        `<span class="ot"><b>${esc(t)}</b><small>${esc(d)}</small></span></button>`;
    }).join("")}</div>`;
  }

  function render() {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
    document.body.classList.toggle("receipt-bg", at === "result");
    document.body.classList.toggle("kraft-bg", at !== "result");
    switch (at) {
      case "intro":
        // the poster is the cover; tapping its 開始測驗 circle starts the quiz
        // English uses its own poster (quiz/cover-en.webp); until that file exists it falls back to the Chinese one plus an English line
        app.innerHTML = `<div class="cover${lang === "en" ? " en" : ""}"><div class="poster-wrap"><img class="poster" src="quiz/cover${lang === "en" ? "-en" : ""}.webp" width="780" height="1170" alt="${esc(T("poster_alt"))}"
          onerror="this.onerror=null;this.src='quiz/cover.webp';this.closest('.cover').classList.add('fallback')">
          <button type="button" class="start" data-act="next" aria-label="${esc(T("start"))}"></button></div>
          ${lang === "en" ? `<p class="cover-en">${esc(T("intro_p"))}</p><button type="button" class="cta cover-en" data-act="next">${esc(T("start"))} →</button>` : ""}</div>`;
        break;
      case "level": app.innerHTML = shell(T("level_h"), "", optsHTML("level", "level", ["new", "regular"]), { need: "level" }); break;
      case "freq": app.innerHTML = shell(T("freq_h"), "", optsHTML("freq", "freq", ["occ", "weekly", "daily", "multi"]), { need: "freq" }); break;
      case "use1": app.innerHTML = shell(T("use1_h"), "", optsHTML("use", "use1", ["latte", "usucha", "koicha", "cold", "cooking"]), { need: "use1" }); break;
      case "use2": {
        const keys = ["latte", "usucha", "koicha", "cold", "cooking"].filter((k) => k !== A.use1);
        app.innerHTML = shell(T("use2_h"), T("use2_p"), optsHTML("use", "use2", keys), { skip: true });
        break;
      }
      case "milk": app.innerHTML = shell(T("milk_h"), "", optsHTML("milk", "milk", ["dairy", "oat", "soy", "other"]), { need: "milk" }); break;
      case "sweet": app.innerHTML = shell(T("sweet_h"), "", optsHTML("sweet", "sweet", ["none", "little", "very"]), { need: "sweet" }); break;
      case "taste":
        app.innerHTML = shell(T("taste_h"), T("taste_p"), `<div class="tw"><div class="pad" id="pad" role="slider" tabindex="0" aria-label="${esc(T("taste_h"))}">
            <span class="ln lv"></span><span class="ln lh"></span>
            <span class="ax t">${esc(T("ax.t"))}</span><span class="ax b">${esc(T("ax.b"))}</span><span class="ax l">${esc(T("ax.l"))}</span><span class="ax r">${esc(T("ax.r"))}</span>
            <span class="drop ${A.moved ? "" : "idle"}" id="drop">${dropSVG}</span></div>
            <div><p class="read" id="read"></p><p class="read-s" id="near"></p></div></div>`);
        setupPad();
        break;
      case "aroma": {
        // up to two; tapping a third replaces the oldest
        app.innerHTML = shell(T("aroma_h"), T("aroma_p"), `<div class="opts">${Object.keys(T("aroma")).map((k) => {
          const [t, d] = T("aroma." + k), on = A.aroma.includes(k);
          return `<button type="button" class="opt${on ? " on" : ""}" data-aroma="${k}" aria-pressed="${on}">${SLIP}<span class="slip tint" aria-hidden="true"></span>` +
            `<span class="ot"><b>${esc(t)}</b><small>${esc(d)}</small></span></button>`;
        }).join("")}</div>`, { skip: true });
        break;
      }
      case "body": app.innerHTML = shell(T("body_h"), "", optsHTML("body", "body", ["light", "mid", "rich"]), { need: "body" }); break;
      case "time": app.innerHTML = shell(T("time_h"), "", optsHTML("time", "time", ["morning", "afternoon", "work", "night", "weekend"]), { need: "time" }); break;
      case "wk": app.innerHTML = shell(T("wk_h"), "", optsHTML("wk", "wk", ["cafe", "home", "bake", "outdoor", "stay"]), { need: "wk" }); break;
      case "budget": {
        const stepV = cur === "JPY" ? 100 : cur === "TWD" ? 20 : cur === "USD" ? 1 : 5;
        // range: about HK$80 to HK$400 per 30g (in the chosen currency); the far right end means 400+ / no limit
        const hkd = RATES.HKD || 0.049, lo = toCur(80 / hkd), hi = toCur(400 / hkd);
        const min = Math.round(lo / stepV) * stepV, max = Math.round(hi / stepV) * stepV;
        app.innerHTML = shell(T("bud_h"), T("bud_p"), `<div class="budbox">${SLIP}<div class="bb">
          <div class="cur">${Object.keys(SYMBOL).map((c) => `<button type="button" class="${c === cur ? "on" : ""}" data-cur="${c}">${SYMBOL[c]}</button>`).join("")}</div>
          <div class="bud" id="bv"></div><input class="bud-range" type="range" id="br" min="${min}" max="${max + stepV}" step="${stepV}" value="${A.budget ? clamp(A.budget, min, max) : max + stepV}" aria-label="${esc(T("bud_h"))}">
          <div class="scale"><span>${money(min)}</span><span>${money(max)}+</span></div></div></div>`,
        { next: A.level === "regular" ? T("next") : T("see") });
        const br = $("#br");
        // upper limit: slide left to cap the price; the far right means no limit
        const show = () => {
          const v = +br.value; A.budget = v > max ? 0 : v;
          br.style.setProperty("--p", ((v - +br.min) / (+br.max - +br.min)) * 100 + "%");
          $("#bv").innerHTML = A.budget ? `${esc(T("bud_max", { p: money(A.budget) }))}<small>${esc(T("per30"))}</small>` : esc(T("bud_any"));
        };
        br.addEventListener("input", show); show();
        break;
      }
      case "tried":
        app.innerHTML = shell(T("tried_h"), "", `<div class="tipbox"><p class="tip-h">${esc(T("tip_h"))}</p><div class="tips">` +
          [["tip1", "love"], ["tip2", "ok"], ["tip3", "no"]].map(([a, b]) => `<span>${esc(T(a))}<i class="pill st-${b}">${esc(T("st." + b))}</i></span>`).join("") +
          `</div><p class="tip-f">${esc(T("tip_f"))}</p></div>
          <input class="tq" id="tq" type="search" placeholder="${esc(T("tried_q"))}" value="${esc(A.q || "")}" aria-label="${esc(T("tried_q"))}">
          <div class="tlist">${SLIP}<div class="tg" id="tg"></div></div><p class="tcount" id="tn"></p>`, { next: T("see"), skip: true, cls: "tried-s" });
        renderTried();
        $("#tq").addEventListener("input", (e) => { A.q = e.target.value; renderTried(); });
        break;
      case "result": renderResult(); break;
    }
  }

  const triedPill = (st) => `<span class="pill st-${st || "none"}">${esc(T("st." + (st || "none")))}</span>`;
  function renderTried() {
    const q = (A.q || "").trim().toLowerCase();
    let list = PRODUCTS.filter((p) => p.hasTaste);
    list = q ? list.filter((p) => (p.en + " " + (p.zh || "") + " " + shopName(p) + " " + (BRANDS[p.brand]?.name || "")).toLowerCase().includes(q))
      : list.filter((p) => p.reviewed || A.tasted[p.key]);
    const pri = (p) => BRANDS[p.brand]?.priority ?? 99;
    list.sort((a, b) => (A.tasted[b.key] ? 1 : 0) - (A.tasted[a.key] ? 1 : 0) || pri(a) - pri(b) || (b.reviewed - a.reviewed));
    $("#tg").innerHTML = list.slice(0, 90).map((p) => {
      const st = A.tasted[p.key] || "";
      return `<button type="button" class="tc ${st}" data-tk="${esc(p.key)}" aria-pressed="${!!st}"><span class="tph">${p.img ? `<img loading="lazy" src="${escUrl(p.img)}" alt="" referrerpolicy="no-referrer">` : ""}</span>` +
        `<span class="tn"><span class="s">${esc(shopName(p))}</span><b class="n">${esc(pname(p))}</b></span>${triedPill(st)}</button>`;
    }).join("");
    $("#tn").textContent = T("tried_n", { n: Object.keys(A.tasted).length });
  }

  // the taste reading; the richness answer (if given) decides light vs rich over the taste map's left-right position
  const tasteKey = () => {
    const x = A.body ? { light: -0.6, mid: A.x * 0.3, rich: 0.6 }[A.body] : A.x;
    return Math.abs(x) < 0.25 && Math.abs(A.y) < 0.25 ? "mid" : (A.y <= 0 ? "sweet" : "bold") + "_" + (x <= 0 ? "light" : "rich");
  };
  function setupPad() {
    const pad = $("#pad"), drop = $("#drop");
    const named = PRODUCTS.filter((p) => p.reviewed);
    const place = () => {
      drop.style.left = ((A.x + 1) / 2) * 100 + "%"; drop.style.top = ((A.y + 1) / 2) * 100 + "%";
      $("#read").textContent = T("read." + tasteKey());
      const pv = padVec();
      const near = named.map((p) => [p, sim(pv, p.v)]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([p]) => `${shopName(p)} ${pname(p)}`);
      $("#near").textContent = near.length ? T("near", { n: near.join(lang === "zh" ? "、" : ", ") }) : "";
    };
    const setFrom = (e) => {
      const r = pad.getBoundingClientRect();
      A.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -0.88, 0.88);
      A.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -0.88, 0.88);
      A.moved = true; drop.classList.remove("idle"); place();
    };
    pad.addEventListener("pointerdown", (e) => { pad.setPointerCapture(e.pointerId); pad.style.cursor = "grabbing"; setFrom(e); });
    pad.addEventListener("pointermove", (e) => { if (pad.hasPointerCapture(e.pointerId)) setFrom(e); });
    pad.addEventListener("pointerup", () => { pad.style.cursor = ""; });
    pad.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!d) return; e.preventDefault();
      A.x = clamp(A.x + d[0], -0.88, 0.88); A.y = clamp(A.y + d[1], -0.88, 0.88); A.moved = true; drop.classList.remove("idle"); place();
    });
    place();
  }

  // ================================================================== result: café receipt / stationery collage
  // (design from the Sipu "editable handoff": real paper, tape and cup photos, characters as paper stickers;
  //  all text, numbers and the radar stay live HTML/SVG)
  const sticker = (id, cls = "") => `<img class="paper-sticker ${cls}" src="chars/${id}.png" alt="" draggable="false">`;
  function radarSVG() {
    const vals = radarOf(target());
    const N = vals.length, C0 = 120, R = 73;
    const pt = (i, sc = 1) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [C0 + Math.cos(a) * R * sc, C0 + Math.sin(a) * R * sc]; };
    const poly = (sc) => Array.from({ length: N }, (_, i) => pt(i, sc).map((n) => n.toFixed(1)).join(",")).join(" ");
    return `<svg viewBox="0 0 240 240" role="img" aria-label="${esc(T("radar"))}">` +
      [1, 2 / 3, 1 / 3].map((sc) => `<polygon points="${poly(sc)}" class="radar-grid"/>`).join("") +
      Array.from({ length: N }, (_, i) => `<line x1="${C0}" y1="${C0}" x2="${pt(i)[0].toFixed(1)}" y2="${pt(i)[1].toFixed(1)}" class="radar-spoke"/>`).join("") +
      `<polygon points="${vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(",")).join(" ")}" class="radar-value"/>` +
      T("rd").map((l, i) => { const [x, y] = pt(i, 1.29); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`; }).join("") +
      `</svg>`;
  }
  const BARS = [2, 1, 3, 1, 2, 4, 1, 2, 2, 1, 3, 1, 4, 2, 1, 2, 3, 1, 2, 1, 4, 1, 2, 3, 1, 2, 4, 1];
  let view = "receipt";

  // The type label, hashtags and personality paragraph all come from the person's own answers, and from the SAME
  // answers that decided their character, so the character, its label and its hashtags always tell one story:
  //  - hashtags: the answers that counted most towards their character (strongest first), topped up with other telling ones;
  //  - label: "when + how they drink" when their drink decided the character, otherwise the character's own type;
  //  - paragraph: why they are this character (their two strongest reasons), then a line per remaining answer.
  function profile() {
    const M = I18N[lang].me, zh = lang === "zh", tk = tasteKey();
    const { cid, why } = scoreChars();
    const ct = T("chars." + cid);
    const val = { use: A.use1, use2: A.use2, freq: A.freq, sweet: A.sweet, time: A.time, wk: A.wk, taste: tk, level: A.level === "new" ? "new" : null };
    const tagOf = (q) => q === "level" ? (val.level ? M.tags.new : null) : q === "use2" ? M.tags.use[A.use2] : (M.tags[q] || {})[val[q]];
    const whyOf = (q) => q === "level" ? (val.level ? M.why.level : null) : q === "use2" ? M.why.use[A.use2] : (M.why[q] || {})[val[q]];
    // hashtags: reasons for the character first, then the most telling of the rest
    const TELL = { time: { night: 3, work: 2.5, morning: 2, weekend: 2, afternoon: 1.5 }, wk: { cafe: 2.5, bake: 2.5, outdoor: 2.5, stay: 2.5, home: 2 },
      sweet: { none: 2.5, very: 2.5, little: 0.8 }, freq: { multi: 3, occ: 2, daily: 1.8, weekly: 1 } };
    const rest = ["use", "time", "wk", "sweet", "freq", "taste"].filter((q) => !why.includes(q))
      .sort((a, b) => ((TELL[b] || {})[val[b]] || (b === "use" ? 2.8 : 1)) - ((TELL[a] || {})[val[a]] || (a === "use" ? 2.8 : 1)));
    let tags = [...why, ...rest].map(tagOf).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i).slice(0, 3);
    // a chosen aroma replaces the least telling hashtag
    const sc0 = mapScents()[0];
    if (sc0 && M.scentTags[sc0] && !why.slice(0, 3).includes("taste")) tags = [...tags.slice(0, 2), M.scentTags[sc0]];
    if (A.milk && ["latte", "cold"].includes(A.use1) && tags.length < 3 && M.tags.milk[A.milk]) tags.push(M.tags.milk[A.milk]);
    // label
    const type = why[0] === "use" && A.time && A.use1 ? M.type.replace("{w}", M.when[A.time]).replace("{s}", M.style[A.use1]) : ct.type;
    // paragraph
    const reasons = why.map(whyOf).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i).slice(0, 2);
    const used = new Set(why.slice(0, 2));
    const end = zh ? "。" : ". ";
    const parts = [];
    if (reasons.length) parts.push(M.like.replace("{n}", ct.name).replace("{r}", reasons.join(zh ? "、" : " and ")).replace(/[。.]$/, ""));
    if (A.use1 === "cooking" && A.freq) parts.push(used.has("use") ? (zh ? `而且${M.cook[A.freq]}` : `You're at it ${M.cook[A.freq]}`)
      : (zh ? `你最愛用抹茶做甜點，${M.cook[A.freq]}` : `You mostly bake with matcha, ${M.cook[A.freq]}`));
    else if (A.use1 && A.freq && used.has("use")) {
      const milk = A.milk && ["latte", "cold"].includes(A.use1) ? M.milk[A.milk] : "";
      parts.push(zh ? `${milk ? "平時" + milk + "，" : "你"}${M.freq[A.freq]}` : `You drink it${milk ? milk + "," : ""} ${M.freq[A.freq]}`);
    } else if (A.use1 && A.freq) parts.push(zh ? `你最常喝${M.drink[A.use1]}${A.milk && ["latte", "cold"].includes(A.use1) ? M.milk[A.milk] : ""}，${M.freq[A.freq]}`
      : `You mostly drink ${M.drink[A.use1]}${A.milk && ["latte", "cold"].includes(A.use1) ? M.milk[A.milk] : ""}, ${M.freq[A.freq]}`);
    if (A.time && !used.has("time")) parts.push(M.time[A.time]);
    // taste already given as a reason: only add the sweetness
    if (A.sweet && used.has("taste") && !used.has("sweet")) parts.push(zh ? M.sweet[A.sweet] : "Sugar-wise, " + M.sweet[A.sweet]);
    else if (A.sweet && !used.has("taste"))
      parts.push(M.taste.replace("{t}", zh ? T("read." + tk) : T("read." + tk).toLowerCase()) + (zh ? "，" : "; sugar-wise, ") + M.sweet[A.sweet]);
    const sc = mapScents();
    if (sc.length) {
      const names = sc.map((k) => T("aroma." + k)[0]).join(zh ? "、" : " and ");
      parts.push((zh ? M.scent.replace("{s}", names) + "這一口香就是你的心頭好" : M.scent.replace("{s}", names.toLowerCase()).trim()).replace(/[。.]$/, ""));
    }
    if (A.wk && !used.has("wk")) parts.push(M.wk[A.wk]);
    let desc = parts.map((x) => x + end).join("").trim();
    const loved = PRODUCTS.filter((p) => A.tasted[p.key] === "love");
    if (loved.length) desc += (zh ? "" : " ") + M.loved.replace("{n}", pname(loved[0]));
    if (A.level === "new" && !used.has("level")) desc += (zh ? "" : " ") + M.new;
    return { type, tags, desc };
  }

  function renderResult() {
    shot = null;
    const cid = character(), C = CHARS[cid], ct = T("chars." + cid), me = profile();
    const inStock = rank(false), all = rank(true);
    const picks = pickSet(inStock, A.shown);
    const ideal = all[0] && !all[0].p.inStock ? all[0] : null;
    const top = picks[0] || inStock[0];
    const g = monthlyG();
    const toolbar = `<nav class="app-toolbar" aria-label="${esc(T("tab_receipt"))}">
      <button type="button" data-view="receipt" aria-pressed="${view === "receipt"}">${esc(T("tab_receipt"))}</button>
      <button type="button" data-view="stickers" aria-pressed="${view === "stickers"}">${esc(T("tab_stickers"))} <span>08</span></button></nav>`;
    if (view === "stickers") {
      app.innerHTML = `<div class="rc pop">${toolbar}<section class="sticker-gallery">
        <header><p class="receipt-kicker">THE MATCHA FAMILY</p><h1>${esc(T("g_h"))}</h1><p>${esc(T("g_p"))}</p></header>
        <a class="action primary download-all" href="receipt/matcha-paper-stickers.zip" download>${esc(T("g_all"))} <span aria-hidden="true">↓</span></a>
        <div class="sticker-grid">${ORDER.map((c) => `<article class="sticker-card">${sticker(c)}<h2>${esc(T("chars." + c).name)}</h2><p>${esc(T("chars." + c).type)}</p>
          <a href="receipt/stickers/${c}-sticker.png" download="${c}-paper-sticker.png">${esc(T("g_png"))} <span aria-hidden="true">↘</span></a></article>`).join("")}</div>
      </section><p class="materials-credit"><a href="receipt/credits.html">${esc(T("credits"))}</a></p></div>`;
      return;
    }
    const best = top && (top.bestSize || top.p.sizes.find((x) => x.available) || top.p.sizes[0]);
    const tea = top ? `<section class="tea-ticket">
        <img class="tape ticket-tape" src="receipt/materials/tape-green-short.webp" alt="" aria-hidden="true">
        <a class="tea-ticket-content" href="${escUrl(top.p.url)}" target="_blank" rel="noopener">
          <div class="tea-illustration">${top.p.img ? `<img class="product-image p-tin" src="${escUrl(top.p.img)}" alt="" referrerpolicy="no-referrer">` : sticker("tin")}</div>
          <div class="tea-details"><h2>${esc(T("your_matcha"))}</h2><h3>${esc(pname(top.p))}</h3>
            <p class="tea-origin">${esc([best?.g ? best.g + "g" : "", best?.price ? money(toCur(best.price / (RATES[best.currency || "JPY"] || 1))) : ""].filter(Boolean).join(" · "))}</p>
            <p class="tea-brand">${esc(shopName(top.p))}</p></div>
          <span class="tea-arrow" aria-hidden="true">↗</span></a></section>` : "";
    const receipt = `<div class="receipt-shot" id="poster"><div class="receipt-stage">
      <div class="collage-decor" aria-hidden="true"><div class="kraft-backer"></div>
        <img class="receipt-tape" src="receipt/materials/tape-green-long.webp" alt=""></div>
      <article class="receipt">
        <header class="receipt-header"><p class="wordmark">MATCHA WATCH</p><p class="receipt-kicker">PERSONALITY RECEIPT</p><div class="receipt-rule"></div></header>
        <section class="result-hero"><div class="hero-copy"><p class="eyebrow">${esc(T("you_are"))}</p><h1 class="${[...ct.name].length > 3 || lang === "en" ? "long" : ""}">${esc(ct.name)}</h1>
          <p class="personality-name"><span class="type-pill"><span class="tp-dot" aria-hidden="true"></span>${esc(me.type || ct.type)}</span></p><ul class="result-tags">${(me.tags.length ? me.tags : ct.tags).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          ${sticker(cid, "hero-sticker")}</section>
        <div class="receipt-rule"></div>
        <div class="flavour-and-metrics"><section class="taste-radar"><h2>${esc(T("radar"))}</h2>${radarSVG()}</section>
          <dl class="result-metrics">
            <div><dt>${esc(T("conc"))}</dt><dd class="metric-percent">${intensity()}<span>%</span></dd></div>
            <div><dt>${esc(T("month"))}</dt><dd class="metric-grams">${lang === "zh" ? "約 " : "≈ "}${g}<span>g</span></dd></div>
            <div><dt>${esc(T("lucky"))}</dt><dd class="metric-teaware">${esc(ct.lucky)}</dd></div></dl></div>
        <div class="receipt-rule"></div>
        <section class="personality-note"><h2>${esc(T("persona"))}</h2><p>${esc(me.desc || ct.desc)}</p></section>
        ${tea}
        <section class="tea-friends"><h2>${esc(T("buddies"))}</h2><div class="friends-row">
          ${C.buddies.map((b) => `<figure>${sticker(b)}<figcaption><span class="pill r-pill">${esc(T("chars." + b).name)}</span></figcaption></figure>`).join("")}</div></section>
        <footer class="receipt-footer"><div class="receipt-rule"></div>
          <div class="receipt-bars" aria-hidden="true">${BARS.map((w) => `<i style="width:${w}px"></i>`).join("")}</div>
          <p>THANK YOU FOR BEING YOU</p><span>@SIPU.MATCHA</span></footer>
      </article></div></div>`;

    // the stock page's full card content: flavour / aroma / bitterness / good for, online reviews, every size
    const NOTE_ICON = {
      flavour: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19c3-4 6-7 9-9"/>',
      aroma: '<path d="M3 9h10a3 3 0 1 0-3-3"/><path d="M3 14h14a3 3 0 1 1-3 3"/><path d="M3 19h6"/>',
      use: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3c0 1.5 1 1.5 1 3M12.5 3c0 1.5 1 1.5 1 3"/>',
      bitter: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    };
    const note = (label, values, icon) => `<li class="rnote"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${NOTE_ICON[icon]}</svg></span>` +
      `<b>${esc(label)}</b><span class="nv">${values.map((v) => `<span>${esc(v)}</span>`).join("")}</span></li>`;
    const L = I18N[lang], tl = (k) => L.tags[k] || k;
    const drop = (list) => { let f = list.filter((k) => !k.startsWith("bitter") && k !== "aromatic");
      for (const [x, y] of [["rich", "light"], ["fresh", "roasted"]]) if (f.includes(x) && f.includes(y)) f = f.filter((k) => k !== x && k !== y);
      return f.slice(0, 4); };
    function details(p) {
      const li = [], from = { rv: [], off: [] };
      if (p.rv?.tags?.length) {
        const fl = drop(p.rv.tags), ar = [...(p.rv.aroma || [])];
        if (p.rv.tags.includes("aromatic") && !ar.includes("aromatic")) ar.push("aromatic");
        if (fl.length) { li.push(note(T("t_flavour"), fl.map(tl), "flavour")); from.rv.push(T("t_flavour")); }
        if (ar.length) { li.push(note(T("t_aroma"), ar.slice(0, 4).map((k) => L.aromas[k] || tl(k)), "aroma")); from.rv.push(T("t_aroma")); }
      } else {
        const fl = drop(p.shopTags || []), bitter = (p.shopTags || []).find((k) => k.startsWith("bitter"));
        if (fl.length) { li.push(note(T("t_flavour"), fl.map(tl), "flavour")); from.off.push(T("t_flavour")); }
        if ((p.shopTags || []).includes("aromatic")) { li.push(note(T("t_aroma"), [L.aromas.aromatic], "aroma")); from.off.push(T("t_aroma")); }
        if (bitter) { li.push(note(T("t_bitter"), [L[bitter] || bitter], "bitter")); from.off.push(T("t_bitter")); }
      }
      const uses = p.shopUse?.length ? p.shopUse : [...p.use];
      if (uses.length) { li.push(note(T("t_use"), uses.map((k) => L.uses_full[k] || k), "use")); from.off.push(T("t_use")); }
      const join = (a) => a.join(lang === "zh" ? "、" : ", ");
      const src = [from.rv.length ? T("notes_from_rv", { a: join(from.rv) }) : "", from.off.length ? T("notes_from_off", { a: join(from.off) }) : ""].filter(Boolean).join(" · ");
      const pts = p.rv ? (p.rv[lang] || p.rv.en || []) : [];
      const rows = p.sizes.slice().sort((a, b) => (a.g || 0) - (b.g || 0)).map((x) => {
        const jpy = x.price ? x.price / (RATES[x.currency || "JPY"] || 1) : null;
        const chip = x.available === true ? `<span class="chip c-in">${esc(T("chip_in"))}</span>` : x.available === false ? `<span class="chip c-out">${esc(T("chip_out"))}</span>` : `<span class="chip c-unk">${esc(T("chip_unk"))}</span>`;
        const on = (store.get("mw.watch", []) || []).includes(x.id);
        return `<li class="srow${x.available === false ? " o" : ""}"><a class="s" href="${escUrl(x.url)}" target="_blank" rel="noopener">${esc(x.size || (x.g ? x.g + "g" : "–"))} <i aria-hidden="true">↗</i></a>` +
          `<span class="sp">${jpy ? money(toCur(jpy)) + (cur !== "JPY" ? `<small>¥${Math.round(jpy).toLocaleString("en-US")}</small>` : "") : ""}</span>${chip}` +
          `<button type="button" class="rec-star sm${on ? " on" : ""}" data-star="${esc(x.id)}" aria-pressed="${on}" aria-label="${esc(on ? T("starred") : T("star"))}">${on ? "★" : "☆"}</button></li>`;
      }).join("");
      return (li.length ? `<ul class="notes">${li.join("")}</ul>` : "") + (src ? `<p class="notes-src">${esc(src)}</p>` : "") +
        (pts.length ? `<div class="rev"><p class="rev-h">${esc(T("t_reviews"))} (${pts.length})</p><ul>${pts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "") +
        `<p class="rev-h">${esc(T("t_sizes"))}</p><ul class="srows">${rows}</ul>`;
    }
    const recCard = (r, isIdeal) => {
      const p = r.p, pct = clamp(Math.round(55 + 45 * r.score), 55, 98);
      const stock = `<span class="stock-badge${p.inStock ? "" : " out"}"><span class="tp-dot" aria-hidden="true"></span>${esc(p.inStock ? (p.restocked ? T("restocked") : T("in_stock")) : T("sold_out"))}</span>`;
      const sz = r.bestSize || p.sizes.find((x) => x.available) || p.sizes[0];
      const jpy = sz?.price ? sz.price / (RATES[sz.currency || "JPY"] || 1) : null;
      const price = [sz?.g ? sz.g + "g" : "", jpy ? money(toCur(jpy)) : ""].filter(Boolean).join(" · ");
      const local = jpy && cur !== "JPY" ? ` <span class="rec-local">¥${Math.round(jpy).toLocaleString("en-US")}</span>` : "";
      const watchId = (r.bestSize || p.sizes[0]).id;
      const watching = (store.get("mw.watch", []) || []).includes(watchId);
      return `<article class="rec"><div class="rec-top"><div class="rec-ph">${p.img ? `<img loading="lazy" src="${escUrl(p.img)}" alt="" referrerpolicy="no-referrer">` : ""}${stock}</div>
        <div class="rec-info"><div class="rec-row"><p class="rec-shop">${esc(shopName(p))}</p><span class="rec-pct">${esc(T("match", { p: pct }))}</span></div>
        <h3>${esc(pname(p))}</h3>${price ? `<p class="rec-price">${esc(price)}${local}</p>` : ""}
        <div class="rec-tags">${reasons(r).map((x) => `<span class="pill r-pill">${esc(x)}</span>`).join("")}</div>
        <button type="button" class="rec-more-h" data-expand="1" aria-expanded="false"><span>${esc(T("more"))}</span><i aria-hidden="true">⌄</i></button></div></div>
        <div class="rec-more" hidden>${details(p)}</div>
        <div class="rec-act"><a class="rec-open" href="${escUrl(p.url)}" target="_blank" rel="noopener">${esc(T("r_open"))}</a>
        <button type="button" class="rec-star${watching ? " on" : ""}" data-star="${esc(watchId)}" aria-pressed="${watching}" aria-label="${esc(watching ? T("starred") : T("star"))}">${watching ? "★" : "☆"}</button>
        ${isIdeal ? `<a class="rec-tg" href="https://t.me/sipumatchawatch" target="_blank" rel="noopener">${esc(T("tg"))}</a>`
          : `<button type="button" class="rec-nope" data-nope="${esc(p.key)}">${esc(T("r_nope"))}</button>`}</div></article>`;
    };
    app.innerHTML = `<div class="rc pop">${receipt}
      <div class="result-actions">
        <button type="button" class="action primary" data-act="save">${esc(T("save_receipt"))} <span aria-hidden="true">↓</span></button>
        <button type="button" class="action" data-act="share">${esc(T("share"))}</button>
        <button type="button" class="action" data-act="again">↺ ${esc(T("again"))}</button></div>
      <div class="report"><button type="button" class="report-btn" data-act="report" aria-expanded="false">${esc(T("rp_btn"))}</button>
        <form class="report-form" id="report-form" hidden>
          <p class="rp-h">${esc(T("rp_h"))}</p>
          <div class="rp-types">${Object.entries(T("rp_types")).map(([k, v], i) => `<label><input type="radio" name="rp" value="${k}"${i === 0 ? " checked" : ""}> ${esc(v)}</label>`).join("")}</div>
          <label class="rp-lbl" for="rp-text">${esc(T("rp_h"))}</label>
          <textarea id="rp-text" rows="3" maxlength="1500" placeholder="${esc(T("rp_ph"))}"></textarea>
          <input type="text" name="website" class="rp-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
          <p class="rp-note">${esc(T("rp_note"))}</p>
          <button type="submit" class="action primary">${esc(T("rp_send"))}</button>
        </form></div>
      <section class="recs"><div class="receipt-rule"></div>
        <p class="r-kicker">${esc(T("for_you"))}</p><h2>${esc(T("r_h"))}</h2><p class="hint">${esc(T("r_p"))}</p>
        ${picks.length ? picks.map((r) => recCard(r, false)).join("") : `<p class="hint">${esc(T("none"))}</p>`}
        ${inStock.length > A.shown + 3 ? `<button type="button" class="action" data-act="more">${esc(T("r_more"))}</button>` : ""}
        ${ideal ? `<h2 style="margin-top:24px">${esc(T("ideal_h"))}</h2><p class="hint">${esc(T("ideal_p"))}</p>${recCard(ideal, true)}` : ""}
        ${watchLink()}
        <p class="note">${esc(T("note"))}</p></section>
      <p class="materials-credit"><a href="receipt/credits.html">${esc(T("credits"))}</a></p></div>`;
    // phones: get the receipt picture ready now (after the page has settled), so "save" can open the share sheet at once
    if (isIOS()) setTimeout(() => { if (at === "result" && !shot && $("#poster")) prepareShot(); }, 1200);
  }

  // link to the main site's watchlist tab (shows each watched tin with its photo and shop link)
  function watchLink() {
    const n = (store.get("mw.watch", []) || []).length;
    return `<a class="action watch-link" id="watch-link" href="./#watch" ${n ? "" : "hidden"}>★ ${esc(T("watch_n", { n }))} · ${esc(T("my_watch"))}</a>`;
  }

  // ================================================================== save / share
  // The Chinese font comes from Google Fonts in ~100 small pieces (by character range). For the saved
  // image, fetch only the pieces the poster's own characters need and embed them, so the picture keeps the font.
  const FONT_CSS = "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;500;600;700&family=Noto+Sans+TC:wght@300;400;500;700&display=swap";
  async function fontEmbedCSS(el) {
    const css = await (await fetch(FONT_CSS)).text();
    const codes = new Set([...(el.innerText + "0123456789%/．。，、～~·…→").replace(/\s/g, "")].map((c) => c.codePointAt(0)));
    const inRange = (range) => range.split(",").some((part) => {
      const m = part.trim().replace(/^U\+/i, "").split("-");
      if (m[0].includes("?")) { const lo = parseInt(m[0].replace(/\?/g, "0"), 16), hi = parseInt(m[0].replace(/\?/g, "F"), 16); return [...codes].some((c) => c >= lo && c <= hi); }
      const lo = parseInt(m[0], 16), hi = m[1] ? parseInt(m[1], 16) : lo;
      return [...codes].some((c) => c >= lo && c <= hi);
    });
    const blocks = css.match(/@font-face\s*{[^}]*}/g) || [];
    const used = blocks.filter((b) => { const r = b.match(/unicode-range:\s*([^;]+);/); return !r || inRange(r[1]); });
    const out = await Promise.all(used.map(async (b) => {
      const u = b.match(/url\((https:[^)]+)\)/);
      if (!u) return "";
      const blob = await (await fetch(u[1])).blob();
      const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
      return b.replace(u[1], data);
    }));
    return out.join("\n");
  }
  // Saving the receipt as a picture, on computers and phones:
  // - the picture is drawn from an off-screen copy of the receipt (so the page doesn't jump), twice on Safari
  //   (it often leaves pictures out of the first drawing), at 2x on phones (within phone picture-size limits);
  // - phones: the picture is prepared in the background as soon as the result shows, so tapping the button can open
  //   the phone's own share sheet straight away (iPhone: "Save Image"; Android: save to gallery / Drive). Phones only
  //   allow that sheet right after a tap, which is why it must be ready beforehand. If it isn't, a fallback sheet
  //   shows the picture (press and hold to save);
  // - computers: the PNG downloads.
  const isPhone = () => matchMedia("(pointer: coarse)").matches;
  // iPhone / iPad (iPadOS reports itself as a Mac, so also check for a touch screen)
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const isSafari = () => /Safari/.test(navigator.userAgent) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/.test(navigator.userAgent);
  async function renderPoster() {
    const src = $("#poster");
    if (!src || !window.htmlToImage) throw new Error("not ready");
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    // same width as on screen, so the picture is laid out exactly like the page
    host.style.cssText = `position:fixed;left:-12000px;top:0;pointer-events:none;width:${Math.round(src.getBoundingClientRect().width - parseFloat(getComputedStyle(src).paddingLeft) - parseFloat(getComputedStyle(src).paddingRight)) + 60}px;`;
    const el = src.cloneNode(true);
    el.removeAttribute("id");
    el.classList.add("shooting");
    host.appendChild(el); document.body.appendChild(host);
    try {
      // shop photos can't be copied into an image directly (no cross-site permission): use the public image relay wsrv.nl
      const tin = el.querySelector(".p-tin"), orig = tin && tin.getAttribute("src");
      if (tin && /^https?:\/\//.test(orig)) {
        tin.crossOrigin = "anonymous";
        tin.src = "https://wsrv.nl/?url=" + encodeURIComponent(orig.replace(/^https?:\/\//, "")) + "&w=240&h=240&fit=contain&bg=white&output=png";
      }
      await Promise.race([Promise.all([...el.querySelectorAll("img")].map((im) => im.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 5000))]);
      let fonts = "";
      try { fonts = await fontEmbedCSS(el); } catch { /* falls back to the default font */ }
      const ratio = isPhone() ? 2 : 3;
      const base = fonts ? { pixelRatio: ratio, fontEmbedCSS: fonts } : { pixelRatio: ratio };
      const noTin = { filter: (n) => !(n.classList && n.classList.contains("p-tin")) };
      const draw = async (opts) => {
        if (isSafari()) { try { await window.htmlToImage.toPng(el, opts); } catch { /* warm-up only */ } }
        return window.htmlToImage.toPng(el, opts);
      };
      try { return await draw({ ...base, cacheBust: true }); }
      catch {
        try { return await draw({ ...base, ...noTin }); }
        catch { return await draw({ pixelRatio: ratio, skipFonts: true, ...noTin }); }
      }
    } finally { host.remove(); }
  }
  // the prepared picture for the receipt on screen: { promise, url, blob, file } (cleared whenever the result is redrawn)
  let shot = null;
  function prepareShot() {
    const name = `matcha-type-${character()}.png`;
    const s = { name };
    s.promise = renderPoster().then(async (url) => {
      s.url = url; s.blob = await (await fetch(url)).blob(); s.file = new File([s.blob], name, { type: "image/png" });
      return s;
    });
    s.promise.catch(() => { if (shot === s) shot = null; });
    shot = s;
    return s;
  }
  const canShareFile = (f) => !!(f && navigator.canShare && navigator.canShare({ files: [f] }));
  function downloadURL(url, name) {
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  // iPhone / iPad: the share sheet ("Save Image" saves to Photos). Everything else (Android, computers): straight download.
  function saveImage() {   // runs inside the tap, so a ready picture can open the share sheet immediately
    if (isIOS() && shot?.file && canShareFile(shot.file)) {
      navigator.share({ files: [shot.file], title: T("foot") }).catch((err) => { if (err && err.name !== "AbortError") saveSheet(shot); });
      return;
    }
    (async () => {
      toast(T("saving"));
      let s;
      try { s = await (shot || prepareShot()).promise; } catch { return toast(T("save_fail")); }
      if (!isIOS()) { downloadURL(URL.createObjectURL(s.blob), s.name); return toast(T("saved")); }
      try { if (!canShareFile(s.file)) throw new Error("no share"); await navigator.share({ files: [s.file], title: T("foot") }); }
      catch (err) { if (!err || err.name !== "AbortError") saveSheet(s); }
    })();
  }
  // fallback on phones that can't open the share sheet: show the picture to press and hold
  function saveSheet(s) {
    document.querySelectorAll(".toast, .save-sheet").forEach((x) => x.remove());
    const sheet = document.createElement("div");
    sheet.className = "save-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", T("save_receipt"));
    sheet.innerHTML = `<div class="ss-card"><p class="ss-h">${esc(T("ss_h"))}</p><img class="ss-img" src="${s.url}" alt="${esc(T("foot"))}">
      <p class="ss-tip">${esc(T("ss_tip"))}</p>
      <div class="ss-act"><button type="button" class="action primary" data-ss="dl">${esc(T("ss_dl"))}</button>
        <button type="button" class="action" data-ss="close">${esc(T("ss_close"))}</button></div></div>`;
    document.body.appendChild(sheet);
    const close = () => { sheet.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) return close();
      const b = e.target.closest("[data-ss]");
      if (!b) return;
      if (b.dataset.ss === "close") return close();
      downloadURL(URL.createObjectURL(s.blob), s.name);
    });
    sheet.querySelector("[data-ss]").focus();
  }
  function shareUrl() {
    const q = new URLSearchParams({ lv: A.level || "", f: A.freq || "", u1: A.use1 || "", u2: A.use2 || "", m: A.milk || "", s: A.sweet || "",
      x: A.x.toFixed(2), y: A.y.toFixed(2), t: A.time || "", w: A.wk || "", b: A.budget ? Math.round(A.budget / (RATES[cur] || 1)) : 0, sd: A.seed || 0, ar: (A.aroma || []).join(","), bd: A.body || "" });
    return location.origin + location.pathname + "#" + q.toString();
  }
  function fromHash() {
    if (!location.hash.includes("f=")) return false;
    const q = new URLSearchParams(location.hash.slice(1));
    Object.assign(A, { level: q.get("lv") || "new", freq: q.get("f") || null, use1: q.get("u1") || null, use2: q.get("u2") || null, milk: q.get("m") || null,
      sweet: q.get("s") || null, x: +q.get("x") || 0, y: +q.get("y") || 0, moved: true, time: q.get("t") || null, wk: q.get("w") || null,
      budget: +q.get("b") ? toCur(+q.get("b")) : 0, seed: +q.get("sd") || 0, aroma: (q.get("ar") || "").split(",").filter((k) => SCENT_TAGS[k]), body: q.get("bd") || null });
    at = "result";
    return true;
  }
  // "result not right" reports: go to the feedback Sheet like the site's feedback button, with the answers + result attached
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("#report-form");
    if (!f) return;
    e.preventDefault();
    const url = (window.MATCHA_CONFIG || {}).feedbackUrl, btn = f.querySelector("[type=submit]");
    if (!url) return toast(T("rp_fail"));
    const kind = (f.querySelector("input[name=rp]:checked") || {}).value || "other";
    const me = profile(), picks = pickSet(rank(false), 0).map((x) => x.p.en);
    const note = f.querySelector("textarea").value.trim();
    const text = [`[${T("rp_types")[kind]}] ${note || "-"}`, "",
      `Result: ${character()} · ${me.type} · ${me.tags.join(" ")} · intensity ${intensity()}% · ${monthlyG()}g/month`,
      `Picks: ${picks.join(" / ") || "-"}`,
      `Answers: level=${A.level} freq=${A.freq} drink=${A.use1}${A.use2 ? "+" + A.use2 : ""} milk=${A.milk || "-"} sweet=${A.sweet} taste=(${A.x.toFixed(2)},${A.y.toFixed(2)}) scents=${mapScents().join("+") || "-"} when=${A.time} weekend=${A.wk} budget=${A.budget ? money(A.budget) : "none"} tried(love/ok/no)=${["love", "ok", "no"].map((v) => Object.values(A.tasted).filter((x) => x === v).length).join("/")}`,
      `Link: ${shareUrl()}`].join(String.fromCharCode(10));
    btn.disabled = true; btn.textContent = T("rp_sending");
    try {
      await fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ type: "Quiz result", text, page: "matcha-personality-test", lang, width: innerWidth, hp: f.querySelector(".rp-hp").value }) });
      f.outerHTML = `<p class="rp-thanks">✓ ${esc(T("rp_thanks"))}</p>`;
    } catch { btn.disabled = false; btn.textContent = T("rp_send"); toast(T("rp_fail")); }
  });
  function toast(msg) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ================================================================== events
  // a recommendation card opens into the full stock-page details (tap anywhere on its top part, or "Details")
  function toggleRec(card) {
    const more = card.querySelector(".rec-more"), btn = card.querySelector(".rec-more-h"), open = more.hidden;
    more.hidden = !open; card.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open)); btn.querySelector("span").textContent = open ? T("less") : T("more");
  }
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) { const top = !e.target.closest("a") && e.target.closest(".rec-top"); if (top) toggleRec(top.closest(".rec")); return; }
    if (t.dataset.lang) { lang = t.dataset.lang; store.set("mw.lang", lang); render(); return; }
    if (t.dataset.cur) { const jpy = A.budget ? A.budget / (RATES[cur] || 1) : 0; cur = t.dataset.cur; store.set("mw.cur", cur); A.budget = jpy ? toCur(jpy) : 0; render(); return; }
    if (t.dataset.set) {
      const f = t.dataset.set, v = t.dataset.val;
      A[f] = f === "use2" && A.use2 === v ? null : v;
      if (f === "use1" && A.use2 === v) A.use2 = null;
      t.closest(".opts").querySelectorAll(".opt").forEach((b) => { const on = b === t && A[f] === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      const nb = $("[data-act=next]"); if (nb) nb.disabled = false;
      return;
    }
    if (t.dataset.aroma) {
      const k = t.dataset.aroma;
      A.aroma = A.aroma.includes(k) ? A.aroma.filter((x) => x !== k) : [...A.aroma, k].slice(-2);
      t.closest(".opts").querySelectorAll("[data-aroma]").forEach((b) => { const on = A.aroma.includes(b.dataset.aroma); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      return;
    }
    if (t.dataset.tk) {
      const order = ["", "love", "ok", "no"], k = t.dataset.tk;
      const n = order[(order.indexOf(A.tasted[k] || "") + 1) % order.length];
      if (n) A.tasted[k] = n; else delete A.tasted[k];
      t.className = "tc " + n; t.setAttribute("aria-pressed", String(!!n));
      t.querySelector(".pill").outerHTML = triedPill(n);
      $("#tn").textContent = T("tried_n", { n: Object.keys(A.tasted).length });
      return;
    }
    if (t.dataset.expand) { toggleRec(t.closest(".rec")); return; }
    if (t.dataset.nope) { A.nope.add(t.dataset.nope); renderResult(); return; }
    if (t.dataset.view) { view = t.dataset.view; renderResult(); return; }
    if (t.dataset.star) {
      const w = new Set(store.get("mw.watch", []) || []), id = t.dataset.star;
      w.has(id) ? w.delete(id) : w.add(id);
      store.set("mw.watch", [...w]);
      if (t.classList.contains("rec-star")) { t.textContent = w.has(id) ? "★" : "☆"; t.setAttribute("aria-label", w.has(id) ? T("starred") : T("star")); t.setAttribute("aria-pressed", String(w.has(id))); }
      else t.textContent = w.has(id) ? T("starred") : T("star");
      t.classList.toggle("on", w.has(id));
      const wl = $("#watch-link");
      if (wl) wl.outerHTML = watchLink();
      return;
    }
    const act = t.dataset.act;
    if (act === "next") step(1);
    else if (act === "skip") { if (at === "use2") A.use2 = null; if (at === "aroma") A.aroma = []; step(1); }
    else if (act === "back") step(-1);
    else if (act === "more") { const before = pickSet(rank(false), A.shown); A.shown += 3; logMore(before, pickSet(rank(false), A.shown)); renderResult(); }
    else if (act === "save") saveImage();
    else if (act === "print") window.print();
    else if (act === "share") {
      const url = shareUrl();
      history.replaceState(null, "", url);
      try {
        if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: T("foot"), url });
        else { await navigator.clipboard.writeText(url); toast(T("copied")); }
      } catch { /* cancelled */ }
    } else if (act === "report") {
      const f = $("#report-form"); f.hidden = !f.hidden; t.setAttribute("aria-expanded", String(!f.hidden));
      if (!f.hidden) f.querySelector("textarea").focus();
    } else if (act === "again") {
      Object.assign(A, { level: null, freq: null, use1: null, use2: null, milk: null, sweet: null, x: 0, y: 0, moved: false, time: null, wk: null, budget: 0, tasted: {}, q: "", nope: new Set(), shown: 0, seed: 0, aroma: [], body: null, qid: "" });
      view = "receipt"; history.replaceState(null, "", location.pathname); try { localStorage.removeItem("mw.quiz"); } catch { /* ignore */ } go("intro");
    }
  });

  // ================================================================== start
  app.innerHTML = `<div class="q"><section class="qcard"><p class="hint">${esc(T("loading"))}</p></section></div>`;
  load().then(() => { if (!fromHash()) restoreProgress(); render(); })
    .catch(() => { app.innerHTML = `<div class="q"><section class="qcard"><p class="hint">${esc(T("load_fail"))}</p></section></div>`; });
  // test hook: ?mwtest exposes internals for automated checks
  if (/[?&]mwtest\b/.test(location.search)) window.__mq = { A, character, rank, pickSet, go, PRODUCTS: () => PRODUCTS, ORDER };
})();
