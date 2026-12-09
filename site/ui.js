// Custom dropdowns in the site's own style. Each <select class="flt"> stays in the page (hidden) as the source of
// truth, so existing code that reads .value or listens for "input" keeps working; this only replaces how it looks.
(() => {
  "use strict";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let openDD = null;

  // keep the custom trigger in sync when code sets select.value directly
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(HTMLSelectElement.prototype, "value", {
    configurable: true,
    get() { return desc.get.call(this); },
    set(v) { desc.set.call(this, v); if (this._dd) this._dd.sync(); },
  });

  function enhance(sel) {
    if (sel._dd) return;
    const wrap = document.createElement("span");
    wrap.className = sel.className + " dd";
    if (sel.hidden) wrap.hidden = true;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dd-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    if (sel.getAttribute("aria-label")) btn.setAttribute("aria-label", sel.getAttribute("aria-label"));
    const label = document.createElement("span");
    label.className = "dd-label";
    btn.appendChild(label);
    const menu = document.createElement("ul");
    menu.className = "dd-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    sel.parentNode.insertBefore(wrap, sel);
    wrap.append(btn, menu, sel);
    sel.classList.add("dd-native");
    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");

    let active = -1;
    const opts = () => [...sel.options];
    function sync() {
      const o = sel.options[sel.selectedIndex];
      label.textContent = o ? o.textContent : "";
      if (!menu.hidden) build();
    }
    function build() {
      menu.innerHTML = opts().map((o, i) =>
        `<li role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}" class="${i === active ? "act" : ""}"><span></span><b>${i === sel.selectedIndex ? "✓" : ""}</b></li>`).join("");
      [...menu.children].forEach((li, i) => (li.firstChild.textContent = sel.options[i].textContent));
    }
    function place() {
      menu.classList.remove("right");
      const r = menu.getBoundingClientRect();
      if (r.right > document.documentElement.clientWidth - 8) menu.classList.add("right");
    }
    function open() {
      if (openDD && openDD !== api) openDD.close();
      active = sel.selectedIndex;
      build();
      menu.hidden = false;
      wrap.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
      place();
      openDD = api;
    }
    function close(focus) {
      menu.hidden = true;
      wrap.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
      if (openDD === api) openDD = null;
      if (focus) btn.focus();
    }
    function choose(i) {
      if (i < 0 || i >= sel.options.length) return;
      const changed = sel.selectedIndex !== i;
      sel.selectedIndex = i;
      sync();
      close(true);
      if (changed) {
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    function move(d) {
      const n = sel.options.length;
      active = (active + d + n) % n;
      build();
      const li = menu.children[active];
      if (li) li.scrollIntoView({ block: "nearest", behavior: reduce() ? "auto" : "smooth" });
    }
    btn.addEventListener("click", () => (menu.hidden ? open() : close()));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (menu.hidden) open(); else move(e.key === "ArrowDown" ? 1 : -1);
      } else if ((e.key === "Enter" || e.key === " ") && !menu.hidden) {
        e.preventDefault(); choose(active);
      } else if (e.key === "Escape" && !menu.hidden) {
        e.preventDefault(); close(true);
      } else if (e.key === "Tab" && !menu.hidden) close();
    });
    menu.addEventListener("mousedown", (e) => e.preventDefault());   // keep focus on the button
    menu.addEventListener("click", (e) => {
      const li = e.target.closest("li[data-i]");
      if (li) choose(+li.dataset.i);
    });
    // options are rebuilt by the page (language switch, watchlist shops) -> refresh the label
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true });
    // classes / hidden toggled on the native select follow onto the custom one
    new MutationObserver(() => {
      wrap.hidden = sel.hidden;
      if (sel.hidden) close();
    }).observe(sel, { attributes: true, attributeFilter: ["hidden"] });
    sel.addEventListener("change", sync);
    const api = { sync, close };
    sel._dd = api;
    sync();
  }

  document.addEventListener("click", (e) => { if (openDD && !e.target.closest(".dd.open")) openDD.close(); });
  window.addEventListener("resize", () => openDD && openDD.close());
  document.querySelectorAll("select.flt").forEach(enhance);

  // ------------------------------------------------------------------ feedback button (bottom right, both pages)
  // Reports go to the site owner's private Google Sheet through a Google Apps Script web app (MATCHA_CONFIG.feedbackUrl).
  // Visitors need no account. Screenshots are shrunk in the browser before sending.
  const fbUrl = () => (window.MATCHA_CONFIG || {}).feedbackUrl || "";
  const FB_MAX_IMG = 3;
  const FB = {
    en: { btn: "Feedback", h: "Report an issue / feedback", sub: "No account needed. Only the site owner can read reports. Please don't include personal details.",
      types: { stock: "Stock is wrong", price: "Price is wrong", missing: "A matcha is missing", idea: "Idea / suggestion", other: "Something else" },
      ph: "What did you notice? e.g. Ippodo Sayaka 40g shows sold out but is in stock", add: "Add screenshot", drop: "or paste / drop an image here",
      max: "Up to {n} images", send: "Send", sending: "Sending…", cancel: "Cancel", need: "Please write a short note first.",
      thanks: "Thank you! Your feedback was sent.", fail: "Couldn't send. Please check your connection and try again.", off: "Feedback isn't set up yet.",
      remove: "Remove image", close: "Close" },
    zh: { btn: "意見回饋", h: "回報問題／意見", sub: "毋須任何帳戶。回報只有網站負責人看到，請勿填寫個人資料。",
      types: { stock: "庫存不正確", price: "價格不正確", missing: "缺少某款抹茶", idea: "建議", other: "其他" },
      ph: "你發現了甚麼？例如：一保堂 清香 40g 顯示售罄，但官網有貨", add: "加入截圖", drop: "或在此貼上／拖放圖片",
      max: "最多 {n} 張圖片", send: "送出", sending: "送出中…", cancel: "取消", need: "請先寫一句簡短說明。",
      thanks: "多謝！你的意見已送出。", fail: "未能送出，請檢查網絡後再試。", off: "意見回饋尚未設定。",
      remove: "移除圖片", close: "關閉" },
  };
  const fbLang = () => { try { const v = JSON.parse(localStorage.getItem("mw.lang")); if (v) return v; } catch { /* ignore */ } return (navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en"; };
  const fbEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let fbType = "stock", fbImgs = [], fbNote = "", fbState = "form";   // form | sending | done
  const fab = document.createElement("button");
  fab.type = "button"; fab.className = "fb-fab"; fab.setAttribute("aria-haspopup", "dialog");
  const panel = document.createElement("div");
  panel.className = "fb-panel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false");
  document.body.append(fab, panel);

  // shrink an image file to max 1600px JPEG (keeps uploads small and strips photo metadata)
  function fbShrink(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error("not an image"));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  }
  async function fbAdd(files) {
    for (const f of [...files]) {
      if (fbImgs.length >= FB_MAX_IMG) break;
      try { fbImgs.push(await fbShrink(f)); } catch { /* skip files that aren't images */ }
    }
    fbRender();
  }

  function fbRender() {
    const L = FB[fbLang()] || FB.en;
    fab.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke-linecap="round"/></svg><span>${fbEsc(L.btn)}</span>`;
    fab.setAttribute("aria-label", L.h);
    panel.setAttribute("aria-label", L.h);
    const ta = panel.querySelector("textarea");
    if (ta) fbNote = ta.value;
    if (fbState === "done") {
      panel.innerHTML = `<div class="fb-h">${fbEsc(L.h)}</div><p class="fb-done">✓ ${fbEsc(L.thanks)}</p>
        <div class="fb-foot"><button type="button" class="cta" data-fbclose>${fbEsc(L.close)}</button></div>`;
      return;
    }
    const busy = fbState === "sending";
    panel.innerHTML = `<div class="fb-h">${fbEsc(L.h)}</div><p class="fb-sub">${fbEsc(L.sub)}</p>
      <div class="fb-types" role="radiogroup">${Object.entries(L.types).map(([k, v]) =>
        `<button type="button" class="flt" role="radio" data-fbtype="${k}" aria-checked="${k === fbType}">${fbEsc(v)}</button>`).join("")}</div>
      <textarea class="fb-text" rows="4" maxlength="2000" placeholder="${fbEsc(L.ph)}"></textarea>
      <input type="text" name="website" class="fb-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="fb-drop">
        ${fbImgs.map((src, i) => `<span class="fb-thumb"><img src="${src}" alt=""><button type="button" data-fbrm="${i}" aria-label="${fbEsc(L.remove)}">×</button></span>`).join("")}
        ${fbImgs.length < FB_MAX_IMG ? `<label class="fb-add"><input type="file" accept="image/*" multiple hidden data-fbfile><span>＋ ${fbEsc(L.add)}</span></label>
          <span class="fb-hint">${fbEsc(L.drop)} · ${fbEsc(L.max.replace("{n}", FB_MAX_IMG))}</span>` : ""}
      </div>
      <p class="fb-err" hidden></p>
      <div class="fb-foot"><button type="button" class="cta ghost" data-fbclose>${fbEsc(L.cancel)}</button>
        <button type="button" class="cta" data-fbsend ${busy ? "disabled" : ""}>${fbEsc(busy ? L.sending : L.send)}</button></div>`;
    panel.querySelector("textarea").value = fbNote;
  }
  function fbErr(msg) { const e = panel.querySelector(".fb-err"); if (e) { e.textContent = msg; e.hidden = false; } }
  function fbOpen() { if (fbState === "done") fbState = "form"; fbRender(); panel.hidden = false; fab.setAttribute("aria-expanded", "true"); panel.querySelector("textarea")?.focus(); }
  function fbClose(focus) { if (fbState !== "sending") { const ta = panel.querySelector("textarea"); if (ta) fbNote = ta.value; } panel.hidden = true; fab.setAttribute("aria-expanded", "false"); if (focus) fab.focus(); }

  async function fbSend() {
    const L = FB[fbLang()] || FB.en;
    const text = (panel.querySelector("textarea")?.value || "").trim();
    if (!text) { fbErr(L.need); panel.querySelector("textarea").focus(); return; }
    const FB_URL = fbUrl();
    if (!FB_URL) { fbErr(L.off); return; }
    fbNote = text; fbState = "sending"; fbRender();
    const body = JSON.stringify({ type: FB.en.types[fbType], text, images: fbImgs, hp: panel.querySelector(".fb-hp")?.value || "",
      page: location.pathname.split("/").pop() || "index.html", lang: fbLang(), width: window.innerWidth });
    try {
      // Apps Script web apps don't send CORS headers; a "no-cors" text POST still delivers the report.
      await fetch(FB_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
      fbState = "done"; fbNote = ""; fbImgs = []; fbType = "stock";
      fbRender();
    } catch {
      fbState = "form"; fbRender(); fbErr(L.fail);
    }
  }

  fab.addEventListener("click", () => (panel.hidden ? fbOpen() : fbClose()));
  panel.addEventListener("click", (e) => {
    const t = e.target.closest("[data-fbtype]");
    if (t) { fbType = t.dataset.fbtype; panel.querySelectorAll("[data-fbtype]").forEach((b) => b.setAttribute("aria-checked", String(b === t))); return; }
    const rm = e.target.closest("[data-fbrm]");
    if (rm) { const ta = panel.querySelector("textarea"); if (ta) fbNote = ta.value; fbImgs.splice(+rm.dataset.fbrm, 1); fbRender(); return; }
    if (e.target.closest("[data-fbclose]")) { if (fbState === "done") fbState = "form"; return fbClose(true); }
    if (e.target.closest("[data-fbsend]")) fbSend();
  });
  panel.addEventListener("change", (e) => {
    if (e.target.matches("[data-fbfile]")) { const ta = panel.querySelector("textarea"); if (ta) fbNote = ta.value; fbAdd(e.target.files); }
  });
  panel.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) { e.preventDefault(); const ta = panel.querySelector("textarea"); if (ta) fbNote = ta.value; fbAdd(files); }
  });
  panel.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.items || [])].some((i) => i.kind === "file")) { e.preventDefault(); panel.classList.add("drag"); } });
  panel.addEventListener("dragleave", (e) => { if (!panel.contains(e.relatedTarget)) panel.classList.remove("drag"); });
  panel.addEventListener("drop", (e) => {
    panel.classList.remove("drag");
    if (e.dataTransfer?.files?.length) { e.preventDefault(); const ta = panel.querySelector("textarea"); if (ta) fbNote = ta.value; fbAdd(e.dataTransfer.files); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) fbClose(true); });
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !e.target.closest(".fb-panel, .fb-fab")) fbClose();
    if (e.target.closest("[data-setlang]")) setTimeout(fbRender, 0);
  });
  fbRender();

  // ------------------------------------------------------------------ calm scrolling
  // No reveal-on-scroll (it felt like constant flicker). While the page scrolls, hover effects are paused so cards
  // passing under a still mouse pointer don't zoom / lift one after another.
  (function calmScroll() {
    const root = document.documentElement;
    let t = 0;
    window.addEventListener("scroll", () => {
      if (!t) root.classList.add("is-scrolling");
      clearTimeout(t);
      t = setTimeout(() => { root.classList.remove("is-scrolling"); t = 0; }, 180);
    }, { passive: true });
  })();

  // keep the sticky menu bar's real height in --hdr-h (it wraps to two rows on phones) so the shop list sits just below it
  const hdr = document.querySelector(".hdr");
  if (hdr) {
    const setH = () => document.documentElement.style.setProperty("--hdr-h", Math.round(hdr.getBoundingClientRect().height) + "px");
    setH();
    if ("ResizeObserver" in window) new ResizeObserver(setH).observe(hdr); else window.addEventListener("resize", setH);
  }

  // Cloudflare Web Analytics: cookieless, anonymous page-view counts. Only on the public site (not local previews)
  // and not on the private prices page.
  (function analytics() {
    const token = (window.MATCHA_CONFIG || {}).cfAnalyticsToken;
    const note = document.getElementById("privacy-note");
    if (token && note) note.hidden = false;   // only say we count visits when we actually do
    if (!token || !/\.github\.io$/.test(location.hostname) || document.body.dataset.page === "prices") return;
    const s = document.createElement("script");
    s.defer = true;
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.setAttribute("data-cf-beacon", JSON.stringify({ token }));
    document.head.appendChild(s);
  })();

  // ------------------------------------------------------------------ quiz pop-up (bottom right, above the feedback button)
  // A small copy of the quiz poster; tapping it opens the personality quiz. The x hides it for this visit.
  (() => {
    // not on the quiz itself, and not where the page already has the quiz banner (the main page)
    if (!document.querySelector(".fb-fab") || /matcha-personality-test|finder/.test(location.pathname) || document.getElementById("intro-quiz")) return;
    let hidden = false;
    try { hidden = sessionStorage.getItem("mw.quizpop") === "x"; } catch { /* ignore */ }
    if (hidden) return;
    const zh = fbLang() === "zh";
    const pop = document.createElement("div");
    pop.className = "quiz-pop";
    pop.innerHTML = `<a href="matcha-personality-test" aria-label="${zh ? "你是哪一種抹茶人？做抹茶人格測驗" : "What kind of matcha person are you? Take the matcha personality quiz"}">` +
      `<img src="quiz/cover${zh ? "" : "-en"}.webp" alt="" width="240" height="360" onerror="this.onerror=null;this.src='quiz/cover.webp'"></a>` +
      `<button type="button" class="quiz-pop-x" aria-label="${zh ? "關閉" : "Close"}">×</button>`;
    document.body.append(pop);
    pop.querySelector(".quiz-pop-x").addEventListener("click", () => {
      pop.remove();
      try { sessionStorage.setItem("mw.quizpop", "x"); } catch { /* ignore */ }
    });
    // step aside while the feedback panel is open
    const sync = () => pop.classList.toggle("off", !panel.hidden);
    new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    sync();
  })();

  window.MW_UI = { enhance };
})();
