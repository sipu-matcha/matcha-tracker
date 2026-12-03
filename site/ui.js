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
  // Reports go to the project's public GitHub issues as a pre-filled form; nothing is sent until the person submits it there.
  const FB_REPO = "https://github.com/sipu-matcha/matcha-tracker/issues/new";
  const FB = {
    en: { btn: "Feedback", h: "Report an issue / feedback", sub: "Opens a pre-filled report on GitHub (needs a free GitHub account). Reports are public, so please don't include personal details.",
      types: { stock: "Stock is wrong", price: "Price is wrong", missing: "A matcha is missing", idea: "Idea / suggestion", other: "Something else" },
      ph: "What did you notice? e.g. Ippodo Sayaka 40g shows sold out but is in stock", send: "Continue on GitHub ↗", cancel: "Cancel", need: "Please write a short note first." },
    zh: { btn: "意見回饋", h: "回報問題／意見", sub: "會在 GitHub 開啟已填好的回報（需要免費 GitHub 帳戶）。回報內容公開可見，請勿填寫個人資料。",
      types: { stock: "庫存不正確", price: "價格不正確", missing: "缺少某款抹茶", idea: "建議", other: "其他" },
      ph: "你發現了甚麼？例如：一保堂 清香 40g 顯示售罄，但官網有貨", send: "前往 GitHub 送出 ↗", cancel: "取消", need: "請先寫一句簡短說明。" },
  };
  const fbLang = () => { try { const v = JSON.parse(localStorage.getItem("mw.lang")); if (v) return v; } catch { /* ignore */ } return (navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en"; };
  const fbEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let fbType = "stock";
  const fab = document.createElement("button");
  fab.type = "button"; fab.className = "fb-fab"; fab.setAttribute("aria-haspopup", "dialog");
  const panel = document.createElement("div");
  panel.className = "fb-panel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false");
  document.body.append(fab, panel);
  function fbRender() {
    const L = FB[fbLang()] || FB.en;
    fab.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke-linecap="round"/></svg><span>${fbEsc(L.btn)}</span>`;
    fab.setAttribute("aria-label", L.h);
    const note = panel.querySelector("textarea")?.value || "";
    panel.setAttribute("aria-label", L.h);
    panel.innerHTML = `<div class="fb-h">${fbEsc(L.h)}</div><p class="fb-sub">${fbEsc(L.sub)}</p>
      <div class="fb-types" role="radiogroup">${Object.entries(L.types).map(([k, v]) =>
        `<button type="button" class="flt" role="radio" data-fbtype="${k}" aria-checked="${k === fbType}" aria-pressed="${k === fbType}">${fbEsc(v)}</button>`).join("")}</div>
      <textarea class="fb-text" rows="4" maxlength="1500" placeholder="${fbEsc(L.ph)}"></textarea>
      <p class="fb-err" hidden>${fbEsc(L.need)}</p>
      <div class="fb-foot"><button type="button" class="cta ghost" data-fbclose>${fbEsc(L.cancel)}</button><button type="button" class="cta" data-fbsend>${fbEsc(L.send)}</button></div>`;
    panel.querySelector("textarea").value = note;
  }
  function fbOpen() { fbRender(); panel.hidden = false; fab.setAttribute("aria-expanded", "true"); panel.querySelector("textarea").focus(); }
  function fbClose(focus) { panel.hidden = true; fab.setAttribute("aria-expanded", "false"); if (focus) fab.focus(); }
  fab.addEventListener("click", () => (panel.hidden ? fbOpen() : fbClose()));
  panel.addEventListener("click", (e) => {
    const t = e.target.closest("[data-fbtype]");
    if (t) { fbType = t.dataset.fbtype; panel.querySelectorAll("[data-fbtype]").forEach((b) => { const on = b === t; b.setAttribute("aria-checked", on); b.setAttribute("aria-pressed", on); }); return; }
    if (e.target.closest("[data-fbclose]")) return fbClose(true);
    if (e.target.closest("[data-fbsend]")) {
      const L = FB[fbLang()] || FB.en;
      const text = panel.querySelector("textarea").value.trim();
      if (!text) { panel.querySelector(".fb-err").hidden = false; panel.querySelector("textarea").focus(); return; }
      const page = location.pathname.split("/").pop() || "index.html";
      const title = `[${FB.en.types[fbType]}] ${text.replace(/\s+/g, " ").slice(0, 60)}`;
      const body = `**Type:** ${FB.en.types[fbType]}\n\n**Details:**\n${text}\n\n---\nPage: ${page} · Language: ${fbLang()} · Screen: ${window.innerWidth}px wide`;
      window.open(`${FB_REPO}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`, "_blank", "noopener");
      panel.querySelector("textarea").value = "";
      fbClose(true);
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) fbClose(true); });
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !e.target.closest(".fb-panel, .fb-fab")) fbClose();
    if (e.target.closest("[data-setlang]")) setTimeout(() => { fbRender(); if (panel.hidden) return; }, 0);
  });
  fbRender();

  window.MW_UI = { enhance };
})();
