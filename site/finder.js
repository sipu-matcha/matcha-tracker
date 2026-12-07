/* Matcha Match - a small taste-matching quiz on top of Matcha Watch's live data.
   Everything runs in the browser: the "tried" list is stored only on this device (localStorage). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const escUrl = (u) => (/^https?:\/\//i.test(u || "") || /^[\w./-]+$/.test(u || "") ? esc(u) : "#");
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // ------------------------------------------------------------------ text
  const I18N = {
    zh: {
      loading: "載入中…", load_fail: "暫時未能載入資料，請稍後再試。",
      s0_h: "搵你的命定抹茶", s0_p: "回答幾條簡單問題，我哋會由 13 間日本茶舖現有貨嘅抹茶入面，配對最啱你口味、飲法同預算嘅幾款。",
      s0_new: "第一次揀", s0_new_d: "未肯定自己鍾意咩口味", s0_more: "試過啲，想搵新口味", s0_more_d: "標記試過嘅，我哋會避開並參考你的喜好",
      s1_h: "你試過邊啲？", s1_p: "撳一下 = 💚 鍾意　兩下 = 😐 一般　三下 = 👎 唔啱　再撳 = 取消。只會儲存喺你部機。",
      s1_search: "搜尋，例如 青嵐、Sayaka、一保堂…", s1_count: "已標記 {n} 款", s1_more: "顯示更多", s1_skip: "略過",
      s2_h: "你通常點飲？", s2_p: "揀一個最常見嘅飲法。",
      u_latte: "抹茶拿鐵", u_latte_d: "加奶都夠味", u_usucha: "薄茶", u_usucha_d: "清飲、日常點茶", u_koicha: "濃茶", u_koicha_d: "濃稠、要夠甘醇",
      u_cold: "冷泡／冰飲", u_cold_d: "夏天清爽", u_cooking: "烘焙甜品", u_cooking_d: "做蛋糕、雪糕",
      s3_h: "拖動抹茶滴，畫出你的口味", s3_p: "上下左右都可以，放喺最似你鍾意嘅位置。",
      ax_t: "甘甜順滑", ax_b: "甘苦焙香", ax_l: "輕盈清新", ax_r: "濃郁醇厚",
      s3_extra: "仲想要（可多選）", c_nutty: "🌰 堅果", c_cocoa: "🍫 可可", c_floral: "🌸 花香", c_seaweed: "🌊 海苔香", c_grassy: "🌿 青草",
      read: { sweet_light: "清甜輕盈", sweet_rich: "甘甜濃郁", bold_light: "清爽帶甘苦", bold_rich: "濃厚帶焙香", mid: "均衡圓潤" },
      s4_h: "預算幾多？", s4_p: "以每 40g 計（約 20 杯）。", s4_any: "唔介意", s4_stock: "只顯示而家有貨", per40: "／40g",
      next: "下一步", back: "返回", see: "睇配對結果",
      r_h: "你的抹茶配對", r_p: "按你的口味、飲法同預算排序。", r_more: "再嚟三款", r_again: "重新配對", r_share: "分享結果", r_nope: "唔啱",
      r_none: "暫時搵唔到合適又有貨嘅抹茶，試吓放寬預算或者取消「只顯示有貨」。",
      r_note: "配對按網上評價及官方描述的口味標籤計算，只供參考；價錢及庫存以官方網店為準。",
      copied: "已複製連結", open: "去官方網店 →", in_stock: "有貨", sold_out: "售罄", restocked: "今日補貨",
      why_like: "似你鍾意嘅「{n}」", why_taste: "{t}", why_use: "啱{u}", why_price: "40g 約 {p}", why_budget: "預算之內",
      tags: { umami: "旨味", sweet: "甘甜", mellow: "圓潤順滑", rich: "濃郁醇厚", light: "清淡", fresh: "清新", creamy: "綿滑",
        nutty: "堅果香", roasted: "烘焙香", grassy: "青草香", floral: "花香", cocoa: "可可", seaweed: "海苔香", lingering: "餘韻長",
        caramel: "焦糖", fruity: "果香", tart: "微酸", aromatic: "香氣足", bitter_low: "苦味輕" },
      uses: { latte: "抹茶拿鐵", usucha: "薄茶", koicha: "濃茶", cold: "冷泡", cooking: "烘焙" },
    },
    en: {
      loading: "Loading…", load_fail: "Couldn't load the data right now. Please try again later.",
      s0_h: "Find your matcha match", s0_p: "Answer a few quick questions and we'll match you with matcha in stock now at 13 Japanese tea shops - by taste, how you drink it and budget.",
      s0_new: "I'm new to this", s0_new_d: "Not sure what I like yet", s0_more: "I've tried some - show me new ones", s0_more_d: "Mark what you've tried; we'll skip those and learn from them",
      s1_h: "Which have you tried?", s1_p: "Tap once = 💚 loved · twice = 😐 okay · three times = 👎 not for me · again = clear. Saved only on this device.",
      s1_search: "Search, e.g. Aoarashi, Sayaka, Ippodo…", s1_count: "{n} marked", s1_more: "Show more", s1_skip: "Skip",
      s2_h: "How do you usually drink it?", s2_p: "Pick the one you make most.",
      u_latte: "Matcha latte", u_latte_d: "Still bold with milk", u_usucha: "Usucha", u_usucha_d: "Thin tea, everyday", u_koicha: "Koicha", u_koicha_d: "Thick tea, needs depth",
      u_cold: "Iced / cold brew", u_cold_d: "Fresh for summer", u_cooking: "Baking & desserts", u_cooking_d: "Cakes, ice cream",
      s3_h: "Drag the drop to draw your taste", s3_p: "Move it anywhere - put it where your ideal cup would be.",
      ax_t: "Sweet & smooth", ax_b: "Bold & roasty", ax_l: "Light & fresh", ax_r: "Rich & deep",
      s3_extra: "Extra notes you like (optional)", c_nutty: "🌰 Nutty", c_cocoa: "🍫 Cocoa", c_floral: "🌸 Floral", c_seaweed: "🌊 Seaweed", c_grassy: "🌿 Grassy",
      read: { sweet_light: "Light and sweet", sweet_rich: "Rich and sweet", bold_light: "Crisp with a bitter edge", bold_rich: "Deep and roasty", mid: "Balanced and smooth" },
      s4_h: "What's your budget?", s4_p: "Per 40g (about 20 cups).", s4_any: "Any", s4_stock: "Only show what's in stock now", per40: " / 40g",
      next: "Next", back: "Back", see: "See my matches",
      r_h: "Your matcha matches", r_p: "Ranked by your taste, how you drink it and budget.", r_more: "Show 3 more", r_again: "Start over", r_share: "Share", r_nope: "Not for me",
      r_none: "No in-stock matcha fits yet - try a higher budget or turn off \"in stock only\".",
      r_note: "Matches use taste tags from online reviews and the shops' own descriptions - a guide, not a promise. Always check price and stock on the official shop.",
      copied: "Link copied", open: "Official shop →", in_stock: "In stock", sold_out: "Sold out", restocked: "Restocked today",
      why_like: "Like the {n} you loved", why_taste: "{t}", why_use: "Good for {u}", why_price: "≈ {p} per 40g", why_budget: "Within budget",
      tags: { umami: "umami", sweet: "sweet", mellow: "smooth", rich: "rich", light: "light", fresh: "fresh", creamy: "creamy",
        nutty: "nutty", roasted: "roasty", grassy: "grassy", floral: "floral", cocoa: "cocoa", seaweed: "seaweed", lingering: "long finish",
        caramel: "caramel", fruity: "fruity", tart: "tart", aromatic: "fragrant", bitter_low: "low bitterness" },
      uses: { latte: "lattes", usucha: "usucha", koicha: "koicha", cold: "iced drinks", cooking: "baking" },
    },
  };
  let lang = store.get("mw.lang", null) || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");
  const T = (k, v) => {
    let s = k.split(".").reduce((o, p) => (o || {})[p], I18N[lang]) ?? k;
    if (v) for (const [a, b] of Object.entries(v)) s = String(s).replaceAll("{" + a + "}", b);
    return s;
  };

  // ------------------------------------------------------------------ data helpers (same rules as the main site)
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
  function cleanJa(t) {
    return t.replace(/【[^】]*】/g, "").replace(/[(（][ぁ-んァ-ヶー・\s]+[)）]/g, "").replace(SIZE_RE, " ").replace(/[(（]\s*[)）]/g, "")
      .replace(/^\d{4,}\s+/, "").replace(/\s+/g, " ").trim();
  }
  const SYMBOL = { JPY: "¥", HKD: "HK$", TWD: "NT$", USD: "US$" };
  let RATES = { JPY: 1, HKD: 0.049, TWD: 0.21, USD: 0.0063 };
  let cur = store.get("mw.cur", "HKD");
  if (!["HKD", "TWD", "JPY"].includes(cur)) cur = "HKD";
  const toCur = (jpy) => jpy * (RATES[cur] || 1);
  const money = (n) => SYMBOL[cur] + Math.round(n).toLocaleString("en-US");

  // ------------------------------------------------------------------ taste profiles
  // dimensions: body (light -> rich), sweet, bitter, roast, fresh, floral, seaweed
  const DIMS = ["body", "sweet", "bitter", "roast", "fresh", "floral", "seaweed"];
  const W = { body: 1.2, sweet: 1.2, bitter: 1.1, roast: 0.9, fresh: 0.8, floral: 0.6, seaweed: 0.6 };
  const TAG_VEC = {
    rich: { body: 1 }, umami: { body: 0.5, sweet: 0.4, seaweed: 0.2 }, creamy: { body: 0.5, sweet: 0.4 }, lingering: { body: 0.3 },
    light: { body: -1, fresh: 0.3 }, fresh: { body: -0.4, fresh: 1 }, grassy: { fresh: 0.8, bitter: 0.3 },
    sweet: { sweet: 1 }, mellow: { sweet: 0.6, bitter: -0.3 }, caramel: { sweet: 0.5, roast: 0.6 },
    bitter: { bitter: 1, sweet: -0.4 }, astringent: { bitter: 1 }, tart: { bitter: 0.4, fresh: 0.3 }, bitter_low: { bitter: -0.8 },
    roasted: { roast: 1 }, nutty: { roast: 0.8 }, cocoa: { roast: 0.8, body: 0.2 },
    floral: { floral: 1 }, fruity: { floral: 0.7 }, aromatic: { floral: 0.4 }, seaweed: { seaweed: 1, body: 0.2 }, pine: { fresh: 0.4 },
  };
  function vec(tags) {
    const v = Object.fromEntries(DIMS.map((d) => [d, 0]));
    for (const t of tags) for (const [d, x] of Object.entries(TAG_VEC[t] || {})) v[d] += x;
    for (const d of DIMS) v[d] = Math.max(-1.2, Math.min(1.2, v[d]));
    return v;
  }
  function dist(a, b) { return Math.sqrt(DIMS.reduce((s, d) => s + W[d] * (a[d] - b[d]) ** 2, 0)); }
  const sim = (a, b) => Math.exp(-(dist(a, b) ** 2) / 3.2);

  // ------------------------------------------------------------------ state
  let PRODUCTS = [];        // one entry per product (sizes grouped), with taste vector, uses, price per 40g
  let BRANDS = {};
  const S = {
    step: 0, mode: null, use: null, x: 0, y: 0, moved: false, chips: new Set(), budget: 0, inStock: true,
    tasted: store.get("mw.tasted", {}), nope: new Set(), shown: 0,
  };
  const saveTasted = () => store.set("mw.tasted", S.tasted);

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
      groups.get(key).sizes.push({ ...it, size });
    }
    PRODUCTS = [...groups.values()].map((g) => {
      const rv = reviews.reviews.find((r) => r.brand === g.brand && g.name.toLowerCase().includes(r.match.toLowerCase()));
      const desc = g.sizes.find((s) => s.taste?.tags?.length)?.taste?.tags || [];
      const tags = rv ? [...rv.tags, ...(rv.aroma || [])] : desc;
      const useRaw = new Set(g.sizes.flatMap((s) => s.taste?.use || []));
      if (/濃茶|koicha/i.test(g.name)) useRaw.add("koicha");
      if (/薄茶|usucha/i.test(g.name)) useRaw.add("usucha");
      if (/食品用|加工用|cooking|culinary|業務用|製菓/i.test(g.name)) useRaw.add("cooking");
      if (/latte|ラテ/i.test(g.name)) useRaw.add("latte");
      // cheapest price per 40g (in yen) among sizes with a known weight
      let per40 = null;
      for (const s of g.sizes) {
        const gr = grams(s.size || s.product);
        if (s.price && gr) { const jpy = s.price / (RATES[s.currency || "JPY"] || 1) * (40 / gr); if (per40 == null || jpy < per40) per40 = jpy; }
      }
      const ja = g.sizes.find((s) => s.product_ja)?.product_ja;
      const zh = ja ? cleanJa(ja).replace(/^抹茶[\s　]+/, "") : longestMatch(names.names?.[g.brand], g.name);
      const inStock = g.sizes.some((s) => s.available === true);
      const best = g.sizes.find((s) => s.available === true) || g.sizes[0];
      return {
        key: g.key, brand: g.brand,
        en: g.name.replace(/【[^】]*】/g, "").replace(/[(（][ぁ-んァ-ヶー・\s]+[)）]/g, "").replace(/\s*\((Principal matcha|Limited Edition Teas)\)/i, "")
          .replace(/_n(?=[\s　【]|$)/g, "").replace(/^\d{4,}\s+/, "").replace(SIZE_RE, " ").replace(/[\s　／/]+$/, "").replace(/\s+/g, " ").trim() || g.name,
        minG: Math.min(...g.sizes.map((s) => grams(s.size || s.product) || Infinity)),
        zh: zh || null, img: g.sizes.find((s) => s.image)?.image || "", url: best.url, tags, hasTaste: tags.length > 0, reviewed: !!rv,
        v: vec(tags), use: useRaw, per40, inStock, restocked: g.sizes.some((s) => s.available === true && s.last_restock && new Date(s.last_restock).toDateString() === today),
      };
    });
  }
  const pname = (p) => (lang === "zh" && p.zh ? p.zh : p.en);
  const shopName = (p) => { const b = BRANDS[p.brand] || {}; return lang === "zh" ? (b.name_ja || b.name) : b.name; };

  // ------------------------------------------------------------------ matching
  function useFit(p, u) {
    const has = (k) => p.use.has(k);
    const bold = p.v.bitter + p.v.roast + Math.max(0, p.v.body) * 0.5;
    const cheap = p.per40 != null && p.per40 < 2500;
    switch (u) {
      case "latte": return has("latte") || has("cooking") || has("daily") ? 1 : (bold > 0.6 || cheap ? 0.75 : has("koicha") ? 0.35 : 0.55);
      case "usucha": return has("usucha") || has("ceremony") || has("daily") ? 1 : has("koicha") ? 0.85 : has("cooking") ? 0.3 : 0.6;
      case "koicha": return has("koicha") ? 1 : (p.v.sweet > 0.6 && p.v.bitter < 0.2 && p.v.body > 0.3 ? 0.6 : 0.25);
      case "cold": return has("cold") ? 1 : (p.v.fresh > 0.3 || p.v.sweet > 0.5 ? 0.75 : 0.55);
      case "cooking": return has("cooking") || has("latte") ? 1 : (bold > 0.6 || cheap ? 0.7 : 0.35);
      default: return 0.7;
    }
  }
  function target() {
    // pad: x = body (left light, right rich); y: top sweet & smooth, bottom bold, bitter & roasty
    const pad = { body: S.x, sweet: -S.y * 0.9 + 0.2, bitter: Math.max(0, S.y) * 0.9 - Math.max(0, -S.y) * 0.4, roast: Math.max(0, S.y) * 0.7,
      fresh: Math.max(0, -S.x) * 0.6, floral: 0, seaweed: 0 };
    for (const c of S.chips) {
      if (c === "nutty" || c === "cocoa") pad.roast = Math.max(pad.roast, 0.8);
      if (c === "floral") pad.floral = 1;
      if (c === "seaweed") pad.seaweed = 1;
      if (c === "grassy") pad.fresh = Math.max(pad.fresh, 0.9);
    }
    const loved = PRODUCTS.filter((p) => S.tasted[p.key] === "love" && p.hasTaste);
    if (!loved.length) return pad;
    const avg = Object.fromEntries(DIMS.map((d) => [d, loved.reduce((s, p) => s + p.v[d], 0) / loved.length]));
    const k = S.moved ? 0.5 : 0.8;     // if the drop wasn't moved, lean mostly on what they loved
    const out = Object.fromEntries(DIMS.map((d) => [d, avg[d] * k + pad[d] * (1 - k)]));
    // extra notes the user asked for always count in full, even when blended with what they loved
    const CHIP_DIM = { nutty: "roast", cocoa: "roast", grassy: "fresh", floral: "floral", seaweed: "seaweed" };
    for (const c of S.chips) { const d = CHIP_DIM[c]; if (d) out[d] = Math.max(out[d], pad[d]); }
    return out;
  }
  function rank() {
    const tgt = target();
    const loved = PRODUCTS.filter((p) => S.tasted[p.key] === "love" && p.hasTaste);
    const disliked = PRODUCTS.filter((p) => S.tasted[p.key] === "no" && p.hasTaste);
    const budgetJPY = S.budget ? S.budget / (RATES[cur] || 1) : null;
    return PRODUCTS.filter((p) => p.hasTaste && !S.tasted[p.key] && !S.nope.has(p.key) && (!S.inStock || p.inStock))
      .map((p) => {
        const taste = sim(tgt, p.v);
        const use = useFit(p, S.use);
        let budget = 0.7;
        if (budgetJPY && p.per40 != null) budget = p.per40 <= budgetJPY ? 1 : Math.exp(-((p.per40 - budgetJPY) / budgetJPY) * 3);
        else if (!budgetJPY) budget = 1;
        let score = 0.52 * taste + 0.26 * use + 0.17 * budget + (p.reviewed ? 0.03 : 0) + (p.restocked ? 0.02 : 0);
        // bulk-only products (smallest pack over 300g) suit baking, not drinking at home
        if (p.minG > 300 && p.minG !== Infinity && S.use !== "cooking") score -= 0.12;
        const dis = disliked.length ? Math.max(...disliked.map((d) => sim(d.v, p.v))) : 0;
        if (dis > 0.75) score -= (dis - 0.75) * 0.8;
        const like = loved.length ? loved.map((l) => [l, sim(l.v, p.v)]).sort((a, b) => b[1] - a[1])[0] : null;
        return { p, score, taste, use, budget, like };
      })
      .sort((a, b) => b.score - a.score);
  }
  function pickSet(ranked, from) {
    // 3 at a time, preferring different shops so the set feels varied
    const out = [], used = new Set();
    for (const r of ranked.slice(from)) {
      if (out.length >= 3) break;
      if (used.has(r.p.brand) && ranked.slice(from).filter((x) => !used.has(x.p.brand)).length > 3 - out.length) continue;
      out.push(r); used.add(r.p.brand);
    }
    return out;
  }
  function reasons(r) {
    const p = r.p, out = [];
    if (r.like && r.like[1] > 0.6) out.push(T("why_like", { n: pname(r.like[0]) }));
    const top = p.tags.filter((t) => I18N[lang].tags[t]).slice(0, 3).map((t) => T("tags." + t));
    if (top.length) out.push(T("why_taste", { t: top.join(lang === "zh" ? "、" : ", ") }));
    if (S.use && r.use >= 0.75) out.push(T("why_use", { u: T("uses." + S.use) }));
    if (p.per40 != null) out.push(T("why_price", { p: money(toCur(p.per40)) }) + (S.budget && r.budget === 1 ? " · " + T("why_budget") : ""));
    return out;
  }

  // ------------------------------------------------------------------ rendering
  const STEPS = ["start", "tried", "use", "taste", "budget", "result"];
  function dots() {
    const seq = S.mode === "more" ? STEPS : STEPS.filter((s) => s !== "tried");
    const at = seq.indexOf(STEPS[S.step]);
    $("#dots").innerHTML = seq.map((_, i) => `<i class="${i === at ? "on" : i < at ? "done" : ""}"></i>`).join("");
  }
  function curPills() {
    $("#curs").innerHTML = ["HKD", "TWD", "JPY"].map((c) => `<button type="button" class="pill-btn ${c === cur ? "on" : ""}" data-cur="${c}">${SYMBOL[c]}</button>`).join("");
  }
  function go(step) { S.step = step; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function next() { go(S.step === 0 && S.mode !== "more" ? 2 : S.step + 1); }
  function back() { go(S.step === 2 && S.mode !== "more" ? 0 : Math.max(0, S.step - 1)); }
  const navRow = (nextLabel, disabled) => `<div class="nav-row"><button type="button" class="ghost" data-act="back">← ${esc(T("back"))}</button>` +
    `<button type="button" class="fgo" data-act="next" ${disabled ? "disabled" : ""}>${esc(nextLabel || T("next"))}</button></div>`;

  function render() {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
    document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
    dots(); curPills();
    const app = $("#app");
    const name = STEPS[S.step];
    if (name === "start") {
      app.innerHTML = `<section class="step"><img class="hero-cup" src="sipu-cup.svg" alt=""><h1>${esc(T("s0_h"))}</h1><p class="fsub">${esc(T("s0_p"))}</p>
        <div class="big-choices">
          <button type="button" class="choice" data-mode="new"><span class="em">🌱</span><b>${esc(T("s0_new"))}</b><span class="d">${esc(T("s0_new_d"))}</span></button>
          <button type="button" class="choice" data-mode="more"><span class="em">🍵</span><b>${esc(T("s0_more"))}</b><span class="d">${esc(T("s0_more_d"))}</span></button>
        </div></section>`;
    } else if (name === "tried") {
      app.innerHTML = `<section class="step"><h2>${esc(T("s1_h"))}</h2><p class="fsub">${esc(T("s1_p"))}</p>
        <input class="t-search" id="tq" type="search" placeholder="${esc(T("s1_search"))}" value="${esc(S.q || "")}">
        <div class="t-grid" id="tgrid"></div>
        <div class="nav-row"><button type="button" class="ghost" data-act="back">← ${esc(T("back"))}</button><span class="t-count" id="tcount"></span>
        <button type="button" class="fgo" data-act="next">${esc(T("next"))}</button></div></section>`;
      renderTried();
      $("#tq").addEventListener("input", (e) => { S.q = e.target.value; renderTried(); });
    } else if (name === "use") {
      const U = [["latte", "🥛"], ["usucha", "🍵"], ["koicha", "🫖"], ["cold", "🧊"], ["cooking", "🍰"]];
      app.innerHTML = `<section class="step"><h2>${esc(T("s2_h"))}</h2><p class="fsub">${esc(T("s2_p"))}</p>
        <div class="big-choices uses">${U.map(([k, e]) => `<button type="button" class="choice ${S.use === k ? "on" : ""}" data-use="${k}"><span class="em">${e}</span><b>${esc(T("u_" + k))}</b><span class="d">${esc(T("u_" + k + "_d"))}</span></button>`).join("")}</div>
        ${navRow(null, !S.use)}</section>`;
    } else if (name === "taste") {
      const C = ["nutty", "cocoa", "floral", "seaweed", "grassy"];
      app.innerHTML = `<section class="step"><h2>${esc(T("s3_h"))}</h2><p class="fsub">${esc(T("s3_p"))}</p>
        <div class="map-wrap"><div class="pad" id="pad" role="slider" aria-label="${esc(T("s3_h"))}" tabindex="0">
          <span class="fax t">${esc(T("ax_t"))}</span><span class="fax b">${esc(T("ax_b"))}</span><span class="fax l">${esc(T("ax_l"))}</span><span class="fax r">${esc(T("ax_r"))}</span>
          <span class="drop ${S.moved ? "" : "idle"}" id="drop"></span></div>
          <div><div class="taste-read" id="read"></div><span class="lbl2">${esc(T("s3_extra"))}</span>
          <div class="chips">${C.map((c) => `<button type="button" class="fchip ${S.chips.has(c) ? "on" : ""}" data-chip="${c}">${esc(T("c_" + c))}</button>`).join("")}</div></div></div>
        ${navRow()}</section>`;
      setupPad();
    } else if (name === "budget") {
      const max = Math.round(toCur(12000) / 10) * 10, min = Math.round(toCur(1000) / 10) * 10, stepV = cur === "JPY" ? 100 : cur === "TWD" ? 50 : 10;
      const val = S.budget || 0;
      app.innerHTML = `<section class="step"><h2>${esc(T("s4_h"))}</h2><p class="fsub">${esc(T("s4_p"))}</p>
        <div class="budget-val" id="bv"></div>
        <input type="range" id="br" min="${min - stepV}" max="${max}" step="${stepV}" value="${val || min - stepV}" aria-label="${esc(T("s4_h"))}">
        <div class="scale"><span>${esc(T("s4_any"))}</span><span>${money(toCur(12000))}</span></div>
        <label class="switch"><input type="checkbox" id="stk" ${S.inStock ? "checked" : ""}> ${esc(T("s4_stock"))}</label>
        ${navRow(T("see"))}</section>`;
      const br = $("#br");
      const show = () => { const v = +br.value; S.budget = v < min ? 0 : v; $("#bv").innerHTML = S.budget ? `${esc(money(S.budget))}<small>${esc(T("per40"))}</small>` : esc(T("s4_any")); };
      br.addEventListener("input", show); show();
      $("#stk").addEventListener("change", (e) => { S.inStock = e.target.checked; });
    } else {
      renderResults();
    }
  }

  function renderTried() {
    const q = (S.q || "").trim().toLowerCase();
    let list = PRODUCTS.filter((p) => p.hasTaste);
    if (q) list = list.filter((p) => (p.en + " " + (p.zh || "") + " " + shopName(p) + " " + (BRANDS[p.brand]?.name || "")).toLowerCase().includes(q));
    else list = list.filter((p) => p.reviewed || S.tasted[p.key]);   // popular blends first; search shows everything
    // marked ones first, then by shop popularity (the site's shop order), then reviewed classics before others
    const pri = (p) => BRANDS[p.brand]?.priority ?? 99;
    list.sort((a, b) => (S.tasted[b.key] ? 1 : 0) - (S.tasted[a.key] ? 1 : 0) || pri(a) - pri(b) || (b.reviewed - a.reviewed));
    const BADGE = { love: "💚", ok: "😐", no: "👎" };
    $("#tgrid").innerHTML = list.slice(0, 90).map((p) => {
      const st = S.tasted[p.key] || "";
      return `<button type="button" class="t-card ${st}" data-tk="${esc(p.key)}" aria-pressed="${!!st}">${st ? `<span class="badge">${BADGE[st]}</span>` : ""}` +
        `<img loading="lazy" src="${escUrl(p.img)}" alt="" referrerpolicy="no-referrer"><span class="fnm">${esc(pname(p))}</span><span class="sh">${esc(shopName(p))}</span></button>`;
    }).join("");
    $("#tcount").textContent = T("s1_count", { n: Object.keys(S.tasted).length });
  }

  function setupPad() {
    const pad = $("#pad"), drop = $("#drop");
    const place = () => {
      drop.style.left = ((S.x + 1) / 2) * 100 + "%"; drop.style.top = ((S.y + 1) / 2) * 100 + "%";
      const R = T("read");
      const k = Math.abs(S.x) < 0.25 && Math.abs(S.y) < 0.25 ? "mid" : (S.y <= 0 ? "sweet" : "bold") + "_" + (S.x <= 0 ? "light" : "rich");
      $("#read").textContent = R[k];
    };
    const setFrom = (e) => {
      const r = pad.getBoundingClientRect();
      S.x = Math.max(-0.92, Math.min(0.92, ((e.clientX - r.left) / r.width) * 2 - 1));
      S.y = Math.max(-0.92, Math.min(0.92, ((e.clientY - r.top) / r.height) * 2 - 1));
      S.moved = true; drop.classList.remove("idle"); place();
    };
    pad.addEventListener("pointerdown", (e) => { pad.setPointerCapture(e.pointerId); setFrom(e); });
    pad.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") { if (pad.hasPointerCapture(e.pointerId)) setFrom(e); } });
    pad.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!d) return; e.preventDefault();
      S.x = Math.max(-0.92, Math.min(0.92, S.x + d[0])); S.y = Math.max(-0.92, Math.min(0.92, S.y + d[1])); S.moved = true; drop.classList.remove("idle"); place();
    });
    place();
  }

  function renderResults() {
    const ranked = rank();
    const set = pickSet(ranked, S.shown);
    const app = $("#app");
    const cards = set.map((r) => {
      const p = r.p, pct = Math.max(55, Math.min(98, Math.round(55 + 45 * r.score)));
      const stock = p.inStock ? `<span class="stock-in">${esc(p.restocked ? T("restocked") : T("in_stock"))}</span>` : `<span class="stock-out">${esc(T("sold_out"))}</span>`;
      return `<article class="res-card"><img loading="lazy" src="${escUrl(p.img)}" alt="" referrerpolicy="no-referrer">
        <div><h3>${esc(pname(p))}</h3><div class="fshop">${esc(shopName(p))} · ${stock}</div>
        <ul class="why">${reasons(r).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div class="res-side"><div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
          <a href="${escUrl(p.url)}" target="_blank" rel="noopener">${esc(T("open"))}</a>
          <button type="button" class="nope" data-nope="${esc(p.key)}">👎 ${esc(T("r_nope"))}</button></div></article>`;
    }).join("");
    app.innerHTML = `<section class="step"><div class="res-head"><div><h2>${esc(T("r_h"))}</h2><p class="fsub" style="margin:0">${esc(T("r_p"))}</p></div></div>
      <div class="res-grid">${cards || `<div class="empty-r">${esc(T("r_none"))}</div>`}</div>
      <div class="res-actions">
        ${ranked.length > S.shown + 3 ? `<button type="button" class="fgo" data-act="more">${esc(T("r_more"))}</button>` : ""}
        <button type="button" class="sec" data-act="share">🔗 ${esc(T("r_share"))}</button>
        <button type="button" class="sec" data-act="again">↺ ${esc(T("r_again"))}</button>
        <a class="sec" href="index.html" style="text-decoration:none">Matcha Watch →</a>
      </div><p class="note-s">${esc(T("r_note"))}</p></section>`;
  }

  // share link: answers only (never the tried list)
  function shareUrl() {
    const q = new URLSearchParams({ u: S.use || "", x: S.x.toFixed(2), y: S.y.toFixed(2), c: [...S.chips].join(","), b: S.budget ? Math.round(S.budget / (RATES[cur] || 1)) : 0, s: S.inStock ? 1 : 0 });
    return location.origin + location.pathname + "#" + q.toString();
  }
  function fromHash() {
    if (!location.hash.includes("u=")) return false;
    const q = new URLSearchParams(location.hash.slice(1));
    S.use = q.get("u") || null; S.x = +q.get("x") || 0; S.y = +q.get("y") || 0; S.moved = true;
    S.chips = new Set((q.get("c") || "").split(",").filter(Boolean)); S.budget = +q.get("b") ? toCur(+q.get("b")) : 0; S.inStock = q.get("s") !== "0";
    S.mode = "new"; S.step = STEPS.indexOf("result");
    return true;
  }
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  // ------------------------------------------------------------------ events
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button, [data-act]");
    if (!t) return;
    if (t.dataset.lang) { lang = t.dataset.lang; store.set("mw.lang", lang); render(); return; }
    if (t.dataset.cur) { cur = t.dataset.cur; store.set("mw.cur", cur); render(); return; }
    if (t.dataset.mode) { S.mode = t.dataset.mode; next(); return; }
    if (t.dataset.use) { S.use = t.dataset.use; render(); setTimeout(next, 180); return; }
    if (t.dataset.chip) { const c = t.dataset.chip; S.chips.has(c) ? S.chips.delete(c) : S.chips.add(c); t.classList.toggle("on"); return; }
    if (t.dataset.tk) {
      const order = ["", "love", "ok", "no"], k = t.dataset.tk;
      const n = order[(order.indexOf(S.tasted[k] || "") + 1) % order.length];
      if (n) S.tasted[k] = n; else delete S.tasted[k];
      saveTasted();
      const BADGE = { love: "💚", ok: "😐", no: "👎" };
      t.className = "t-card " + n; t.setAttribute("aria-pressed", String(!!n));
      t.querySelector(".badge")?.remove();
      if (n) t.insertAdjacentHTML("afterbegin", `<span class="badge">${BADGE[n]}</span>`);
      $("#tcount").textContent = T("s1_count", { n: Object.keys(S.tasted).length });
      return;
    }
    if (t.dataset.nope) { S.nope.add(t.dataset.nope); renderResults(); return; }
    const act = t.dataset.act;
    if (act === "next") next();
    else if (act === "back") back();
    else if (act === "more") { S.shown += 3; renderResults(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (act === "again") { Object.assign(S, { use: null, x: 0, y: 0, moved: false, chips: new Set(), budget: 0, inStock: true, nope: new Set(), shown: 0, mode: null }); history.replaceState(null, "", location.pathname); go(0); }
    else if (act === "share") {
      const url = shareUrl();
      history.replaceState(null, "", url);
      try {
        if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: T("r_h"), url });
        else { await navigator.clipboard.writeText(url); toast(T("copied")); }
      } catch { /* cancelled */ }
    }
  });

  // ------------------------------------------------------------------ start
  $("#app").innerHTML = `<section class="step"><p class="fsub">${esc(T("loading"))}</p></section>`;
  load().then(() => { fromHash(); render(); })
    .catch(() => { $("#app").innerHTML = `<section class="step"><p class="fsub">${esc(T("load_fail"))}</p></section>`; });
  // test hook: ?mwtest exposes the ranking for automated checks
  if (/[?&]mwtest\b/.test(location.search)) window.__mm = { S, rank, PRODUCTS: () => PRODUCTS, target };
})();
