(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const I18N = {
    en: {
      title: "Matcha prices", subtitle: "Official prices over the years vs the resale market", to_stock: "Stock",
      cur_hkd: "Prices in HK$", cur_twd: "Prices in NT$", cur_usd: "Prices in US$", cur_none: "Yen only",
      ps_brand: "By brand", ps_rise: "Biggest official price rise", ps_premium: "Biggest resale markup", ps_pergram: "Price per gram",
      all_brands: "All brands",
      how: "Sources — Official price: the shop's own product page for the reference size, at three kinds of time point: archived copies of the official page (Internet Archive, 2023+), archived pages of Sazen Tea, an Uji tea retailer (for 2019–2023, labelled separately), and this site's own check of the official shop (from Dec 2026). Resale: Hong Kong and Taiwan listings collected by the price-comparison site BigGo (Carousell 旋轉拍賣, HKTVmall, Shopee 蝦皮, Yahoo拍賣, Coupang, momo and others; each row names the store), Yahoo! Auctions Japan (current listings and items sold in the last ~4 months), 露天 Ruten (Taiwan), and reseller shops Wafuu (HK/Macau), Japan With Love, Japanese Taste and Osara (Australia); each row shows its date. Markups compare price per gram. Resale listings are not linked and no seller is recommended: they may be counterfeit. Instagram / Threads / Shopee can't be read automatically, so they aren't included.",
      footer: "Exchange rates are daily and approximate. Resale prices exclude shipping; listings can be outdated or sold out. Beware of counterfeits on resale platforms.",
      official: "Official", now: "now", per_g: "/g", since: "since {d}", no_hist: "No older official price found yet",
      resale: "Resale listings", no_resale: "No resale listings found today", markup: "markup", cheaper: "below official",
      size_unknown: "size not stated", out: "sold out", ref: "Reference size: {s}",
      summary: "<b>{n}</b> classic matcha · official prices up <b class=\"bad\">{r}</b> on average since the oldest record · resale averages <b class=\"bad\">{p}</b> above official",
      summary_nores: "<b>{n}</b> classic matcha · official prices up <b class=\"bad\">{r}</b> on average since the oldest record",
      updated: "Resale checked {d}", hist_pts: "{n} price points", show_sources: "show dates & sources", resale_all: "Show all {n} resale records", rec_date: "Record date",
      date_note: "Dates show when each price was found (archived page or this site's check), not when the shop actually changed it.", resale_latest: "Resale market · latest records", markup_basis: "Markup % = resale price per gram vs the latest official price (¥{p}/g)",
      resale_warn: "For price comparison only - not a recommendation. Resale items may be fake, expired or badly stored.",
      src_official: "Official shop page (archived)", src_sazen: "Sazen Tea retailer (archived)", src_own: "Official shop (this site's check)",
      sold_on: "sold {d}", seen_on: "price seen {d}",
      to_prices: "Prices", language: "Language", get_alerts_link: "Get alerts", shop_in: "In stock at shop", shop_out: "Sold out at shop", chart_label: "Official price history", no_classics: "No classic matcha tracked for this shop yet.",
    },
    zh: {
      title: "抹茶價格走勢", subtitle: "官方價格歷年變化 對比 轉售市場價格", to_stock: "庫存",
      cur_hkd: "價格顯示：港幣", cur_twd: "價格顯示：新台幣", cur_usd: "價格顯示：美元", cur_none: "只顯示日圓",
      ps_brand: "按品牌", ps_rise: "官方漲幅最大", ps_premium: "轉售溢價最高", ps_pergram: "每克價格",
      all_brands: "所有品牌",
      how: "資料來源 — 官方價格：茶舖官網參考規格的售價，來自三類時間點：官網商品頁的網頁封存（Internet Archive，2023 年起）、宇治茶葉零售商 Sazen Tea 的網頁封存（2019–2023 年，另行標示）、本站對官網的檢查（2026 年 12 月起）。轉售價格：比價網站 BigGo 收集的香港及台灣商品（旋轉拍賣、HKTVmall、蝦皮、Yahoo拍賣、酷澎、momo 等，每項列明店舖）、Yahoo!拍賣（日本，出售中及最近約 4 個月已售出）、露天拍賣（台灣），以及轉售網店 Wafuu（港澳）、Japan With Love、Japanese Taste、Osara（澳洲）；每項均標示日期。溢價以每克價格比較。本站不提供轉售商品連結，亦不推薦任何賣家：轉售商品可能是假貨。Instagram／Threads／蝦皮無法自動讀取，故未包括在內。",
      footer: "匯率每日更新，換算僅供參考。轉售價格不含運費，商品資料可能過時或已售罄。轉售平台或有假貨，購買時請小心。",
      official: "官方價格", now: "現價", per_g: "／克", since: "自 {d}", no_hist: "暫未找到較舊的官方價格",
      resale: "轉售價格", no_resale: "今日未找到轉售商品", markup: "溢價", cheaper: "低於官方價",
      size_unknown: "未註明規格", out: "售罄", ref: "參考規格：{s}",
      summary: "<b>{n}</b> 款經典抹茶・官方價格自最早記錄平均上升 <b class=\"bad\">{r}</b>・轉售價格平均高於官方 <b class=\"bad\">{p}</b>",
      summary_nores: "<b>{n}</b> 款經典抹茶・官方價格自最早記錄平均上升 <b class=\"bad\">{r}</b>",
      updated: "轉售價格更新於 {d}", hist_pts: "{n} 個價格記錄", show_sources: "顯示日期及來源", resale_all: "顯示全部 {n} 個轉售記錄", rec_date: "記錄日期",
      date_note: "日期為找到該價格的資料日期（網頁封存或本站檢查），並非實際調價日期。", resale_latest: "轉售市場・最新價格記錄", markup_basis: "溢價％＝轉售每克價格 對比 最新官方價格（¥{p}／克）",
      resale_warn: "僅供價格比較，並非推薦。轉售商品可能是假貨、過期或保存不當。",
      src_official: "官網商品頁（網頁封存）", src_sazen: "Sazen Tea 茶葉零售商（網頁封存）", src_own: "官網（本站檢查）",
      sold_on: "{d} 成交", seen_on: "{d} 所見價格",
      to_prices: "價格走勢", language: "語言", get_alerts_link: "接收通知", shop_in: "官網有貨", shop_out: "官網售罄", chart_label: "官方價格走勢", no_classics: "此茶舖暫未有追蹤的經典抹茶。",
    },
  };
  const state = {
    lang: store.get("mw.lang", null) || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en"),
    cur: store.get("mw.cur", "HKD"),
    brand: "", sort: "",
  };
  const T = (k, v) => { let s = I18N[state.lang][k] ?? I18N.en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace("{" + a + "}", b); return s; };
  const locale = () => (state.lang === "zh" ? "zh-HK" : "en");
  const SYMBOL = { JPY: "¥", HKD: "HK$", TWD: "NT$", USD: "US$" };
  let RATES = { JPY: 1, HKD: 0.049, TWD: 0.21, USD: 0.0063 };
  const fmt = (n, cur) => n == null ? "" : (SYMBOL[cur] || cur + " ") + Number(n).toLocaleString("en-US",
    { maximumFractionDigits: cur === "USD" && n < 100 ? 2 : 0, minimumFractionDigits: cur === "USD" && n < 100 ? 2 : 0 });
  const conv = (jpy) => (state.cur && jpy != null ? " ≈ " + fmt(jpy * RATES[state.cur], state.cur) : "");
  const pct = (x) => (x >= 0 ? "+" : "") + Math.round(x * 100) + "%";

  let D = {};

  async function getJSON(p, d) { try { const r = await fetch(p + "?t=" + Date.now(), { cache: "no-store" }); return r.ok ? r.json() : d; } catch { return d; } }

  function officialItem(c) {
    const cands = D.items.filter((i) => i.brand === c.brand && !i.missing &&
      i.product.toLowerCase().includes(c.official.toLowerCase()) &&
      (!c.size || (i.product + " " + (i.variant || "")).toLowerCase().includes(c.size.toLowerCase())));
    cands.sort((a, b) => (a.product.includes("【EN】") - b.product.includes("【EN】")) ||
      (/large/i.test(a.product) - /large/i.test(b.product)) || a.product.length - b.product.length);
    return cands[0] || null;
  }
  const yenOf = (it) => !it ? null : (it.currency && it.currency !== "JPY") ? (it.base_price || {}).price || null : it.price;

  function build() {
    const rows = [];
    for (const c of D.classics) {
      const it = officialItem(c);
      const now = yenOf(it);
      const pts = new Map();   // date -> [price, source, link]
      for (const [d, p, src, link] of (D.hist[c.key] || [])) pts.set(d + "|" + (src || "official"), [p, src || "official", link || null]);
      if (it) for (const [d, p] of (D.log[it.id] || [])) pts.set(d + "|own", [p, "own", it.url]);
      if (now) pts.set(new Date().toISOString().slice(0, 10) + "|own", [now, "own", it ? it.url : null]);
      const series = [...pts.entries()].map(([k, v]) => [k.split("|")[0], v[0], v[1], v[2]])
        .sort((a, b) => a[0].localeCompare(b[0]) || (a[2] === "own") - (b[2] === "own"));
      const first = series[0];
      const rise = first && now && series.length > 1 && first[0] < series[series.length - 1][0] ? now / first[1] - 1 : null;
      const firstSrc = first ? first[2] : null;
      const perg = now && c.grams ? now / c.grams : null;
      const resale = (D.resale[c.key] || []).map((x) => {
        const g = x.grams || null;
        const rp = x.price_jpy != null && g ? x.price_jpy / g : null;
        // markup = resale price per gram vs the LATEST official price per gram; no size stated -> no percentage
        return { ...x, perg: rp, prem: rp && perg ? rp / perg - 1 : null };
      }).sort((a, b) => (a.perg ?? 1e12) - (b.perg ?? 1e12));
      const prems = resale.map((x) => x.prem).filter((x) => x != null);
      rows.push({ c, it, now, series, rise, firstSrc, perg, resale, avgPrem: prems.length ? prems.reduce((a, b) => a + b, 0) / prems.length : null,
        prio: (D.brands.find((b) => b.id === c.brand) || {}).priority || 99 });
    }
    return rows;
  }

  function chart(series) {
    if (series.length < 2) return "";
    const W = 320, H = 150, PL = 8, PR = 8, PT = 22, PB = 22;
    const xs = series.map(([d]) => Date.parse(d)), ys = series.map(([, p]) => p);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const y0 = lo - (hi - lo || lo) * 0.15, y1 = hi + (hi - lo || hi) * 0.1;
    const X = (x) => PL + (x1 === x0 ? 0 : (x - x0) / (x1 - x0)) * (W - PL - PR);
    const Y = (y) => H - PB - (y1 === y0 ? 0 : (y - y0) / (y1 - y0)) * (H - PT - PB);
    let path = "";
    series.forEach(([d, p], k) => {   // step line: a price holds until the next record
      const x = X(Date.parse(d)), y = Y(p);
      path += k === 0 ? `M${x},${y}` : `H${x}V${y}`;
    });
    const xa = X(xs[0]), xb = X(xs[xs.length - 1]), base = H - PB;
    const fill = `${path}V${base}H${xa}Z`;
    // uniform dots; a larger invisible circle makes each easy to point at / tap. Details show in a pop-up.
    const dots = series.map(([d, p, src]) => {
      const x = X(Date.parse(d)), y = Y(p);
      const data = `data-d="${esc(d)}" data-p="¥${p.toLocaleString()}" data-s="${esc(T("src_" + src))}"`;
      return `<circle class="dot" cx="${x}" cy="${y}" r="3.2"/><circle class="hit" cx="${x}" cy="${y}" r="9" ${data}/>`;
    }).join("");
    const f = series[0], l = series[series.length - 1];
    const lab = (x, y, p, end) => `<text class="lab" x="${end ? x - 6 : x + 6}" y="${y - 8}" text-anchor="${end ? "end" : "start"}">¥${p.toLocaleString()}</text>`;
    const ym = (d) => d.slice(0, 7);
    return `<svg class="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("chart_label"))}">
      <path class="fill" d="${fill}"/><path class="ln" d="${path}"/>${dots}
      ${lab(xa, Y(f[1]), f[1], false)}${lab(xb, Y(l[1]), l[1], true)}
      <text x="${PL}" y="${H - 4}" class="ax">${esc(ym(f[0]))}</text>
      <text x="${W - PR}" y="${H - 4}" class="ax" text-anchor="end">${esc(ym(l[0]))}</text></svg>`;
  }

  function card(r, k) {
    const { c, it, now, series, rise, perg, resale } = r;
    const brand = D.brands.find((b) => b.id === c.brand) || { name: c.brand, name_ja: "" };
    const name = state.lang === "zh" ? c.ja : c.en;
    const sub = state.lang === "zh" ? c.en : c.ja;
    const bName = state.lang === "zh" ? brand.name_ja || brand.name : brand.name;
    const bSub = state.lang === "zh" ? (brand.name_ja ? brand.name : "") : brand.name_ja;
    const tag = it && it.available === true ? `<span class="tag tg-in">${T("shop_in")}</span>`
      : it && it.available === false ? `<span class="tag tg-out">${T("shop_out")}</span>` : "";
    const img = it && it.image ? `<a class="img" href="${esc(it.url)}" target="_blank" rel="noopener" tabindex="-1"><img loading="lazy" src="${esc(it.image)}" alt="" referrerpolicy="no-referrer">${tag}</a>` : "";
    const riseBox = rise != null
      ? `<div class="rise ${rise > 0 ? "" : "down"}"><b>${rise > 0 ? "▲" : rise < 0 ? "▼" : ""} ${pct(rise)}</b></div>` : "";
    const riseSrc = rise != null ? `<div class="rise-src">${T("since", { d: esc(series[0][0].slice(0, 7)) })} · ${esc(T("src_" + r.firstSrc))}</div>`
      : `<div class="rise-src">${T("no_hist")}</div>`;
    // Hong Kong first, then Taiwan, then other markets; newest first inside each
    const regionRank = (x) => (/hong kong|macau/i.test(x || "") ? 0 : /taiwan/i.test(x || "") ? 1 : 2);
    const dated = resale.map((x) => ({ x, d: x.kind === "sold" && x.date ? x.date : (D.resaleUpdated || "").slice(0, 10) }))
      .sort((a, b) => regionRank(a.x.region) - regionRank(b.x.region) || b.d.localeCompare(a.d) ||
        (a.x.kind === "sold") - (b.x.kind === "sold")).map((o) => o.x);
    const rowR = (x) => `<div class="rsr">
        <span class="src">${esc(x.source)}<small>${esc(x.region)} · ${x.kind === "sold" && x.date ? esc(T("sold_on", { d: x.date })) : esc(T("seen_on", { d: (D.resaleUpdated || "").slice(0, 10) }))}</small></span>
        <span class="r">${fmt(x.price, x.currency)}${x.currency !== "JPY" && x.price_jpy ? `<small>¥${x.price_jpy.toLocaleString()}</small>` : ""}</span>
        <span class="r">${x.grams ? x.grams + "g" : `<small>${T("size_unknown")}</small>`}${x.perg ? `<small>¥${Math.round(x.perg)}${T("per_g")}</small>` : ""}</span>
        <span class="mk ${x.prem != null && x.prem <= 0 ? "lo" : ""}">${x.prem != null ? pct(x.prem) : ""}</span></div>`;
    const res = dated.length ? `<div class="rs-box"><div class="lbl" style="color:var(--ink)">${T("resale_latest")}</div>
        <div class="rs-warn">⚠ ${T("resale_warn")}</div>${perg ? `<div class="rs-basis">${T("markup_basis", { p: Math.round(perg) })}</div>` : ""}
        <div>${dated.slice(0, 3).map(rowR).join("")}</div>
        ${dated.length > 3 ? `<details class="more"><summary>${T("resale_all", { n: dated.length })}</summary>${dated.slice(3).map(rowR).join("")}</details>` : ""}</div>` : "";
    const pts = series.length ? `<details class="pts"><summary>${T("hist_pts", { n: series.length })} · ${T("show_sources")}</summary><ul class="plist">${series.slice().reverse()
      .map(([d, p, src]) => `<li><span>${esc(d)}</span><span>${esc(T("src_" + src))}</span><span>¥${p.toLocaleString()}</span></li>`).join("")}</ul></details>` : "";
    return `<article class="pr-card" style="--i:${Math.min(k || 0, 8)}">${img}
      <div class="cap"><span class="br">${esc(bName)}${bSub ? ` <span>· ${esc(bSub)}</span>` : ""}</span>
        <h3 class="nm">${it ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(name)}</a>` : esc(name)}</h3>
        <span class="ref">${esc(sub)} · ${T("ref", { s: c.grams + "g" })}</span></div>
      <div class="pr-now"><div><div class="lbl">${T("official")} · ${T("now")}</div>
        <div class="big">${now ? "¥" + now.toLocaleString() : "—"}</div>
        <div class="sub">${[conv(now).replace(/^ /, ""), perg ? "¥" + Math.round(perg) + T("per_g") : ""].filter(Boolean).join(" · ")}</div></div>${riseBox}</div>
      ${riseSrc}
      ${chart(series)}${series.length > 1 ? `<div class="date-note">${T("date_note")}</div>` : ""}
      ${pts}${res}</article>`;
  }

  function render() {
    document.documentElement.lang = state.lang === "zh" ? "zh-Hant" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = T(el.dataset.i18n)));
    document.querySelector(".lang .lc").textContent = state.lang === "zh" ? "中文" : "EN";
    document.querySelectorAll("[data-setlang]").forEach((b) => {
      const on = b.dataset.setlang === state.lang;
      b.setAttribute("aria-current", String(on));
      b.querySelector(".ck").textContent = on ? "✓" : "";
    });
    document.title = T("title") + " · Matcha Watch";
    $("#p-cur").value = state.cur;
    if (!D.classics) return;
    const b = state.brand ? D.brands.find((x) => x.id === state.brand) : null;
    const bName = b ? (state.lang === "zh" ? b.name_ja || b.name : b.name) : "";
    $("#heading").innerHTML = `${esc(b ? bName : T("title"))}<span>${esc(T("subtitle"))}</span>`;
    $("#headside").innerHTML = D.resaleUpdated ? `<span>${esc(T("updated", { d: new Date(D.resaleUpdated).toLocaleDateString(locale()) }))}</span>` : "";
    let rows = build();
    if (state.brand) rows = rows.filter((r) => r.c.brand === state.brand);
    const by = { rise: (r) => -(r.rise ?? -9), premium: (r) => -(r.avgPrem ?? -9), pergram: (r) => -(r.perg ?? 0) };
    if (by[state.sort]) rows.sort((a, b) => by[state.sort](a) - by[state.sort](b));
    else rows.sort((a, b) => a.prio - b.prio);
    $("#classics").innerHTML = rows.length ? rows.map(card).join("") : `<p class="empty">${esc(T("no_classics"))}</p>`;
  }

  // price pop-up for chart dots (hover on desktop, tap on phones)
  const tip = document.createElement("div");
  tip.className = "ptip"; tip.hidden = true; document.body.appendChild(tip);
  function showTip(dot) {
    tip.innerHTML = `<b>${esc(dot.dataset.p)}</b><div>${esc(T("rec_date"))}: ${esc(dot.dataset.d)}</div><div class="muted">${esc(dot.dataset.s)}</div>`;
    tip.hidden = false;
    const r = dot.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = r.left + r.width / 2 - tw / 2 + window.scrollX;
    left = Math.max(8 + window.scrollX, Math.min(left, window.scrollX + document.documentElement.clientWidth - tw - 8));
    let top = r.top + window.scrollY - th - 8;
    if (top < window.scrollY + 4) top = r.bottom + window.scrollY + 8;
    tip.style.left = left + "px"; tip.style.top = top + "px";
  }
  document.addEventListener("mouseover", (e) => { const dot = e.target.closest && e.target.closest(".pchart .hit"); if (dot) showTip(dot); });
  document.addEventListener("mouseout", (e) => { if (e.target.closest && e.target.closest(".pchart .hit")) tip.hidden = true; });
  document.addEventListener("click", (e) => {
    const dot = e.target.closest && e.target.closest(".pchart .hit"); if (dot) showTip(dot); else tip.hidden = true;
    const lb = e.target.closest && e.target.closest("[data-setlang]");
    if (lb) { state.lang = lb.dataset.setlang; store.set("mw.lang", state.lang); render(); }
  });
  window.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });
  window.addEventListener("mw:brand", (e) => { state.brand = e.detail || ""; render(); });

  $("#p-cur").addEventListener("input", (e) => { state.cur = e.target.value; store.set("mw.cur", state.cur); render(); });
  $("#p-sort").addEventListener("input", (e) => { state.sort = e.target.value; render(); });
  render();

  (async () => {
    const [items, classics, hist, log, resale, rates, brands] = await Promise.all([
      getJSON("data/items.json", { items: [] }), getJSON("data/classics.json", { classics: [] }),
      getJSON("data/price_history.json", { history: {} }), getJSON("data/price_log.json", { prices: {} }),
      getJSON("data/resale.json", { listings: {} }), getJSON("data/rates.json", null), getJSON("data/brands.json", { brands: [] })]);
    if (rates && rates.rates) RATES = rates.rates;
    D = { items: items.items, classics: classics.classics, hist: hist.history || {}, log: log.prices || {},
      resale: resale.listings || {}, resaleUpdated: resale.updated, brands: brands.brands };
    render();
  })();
})();
