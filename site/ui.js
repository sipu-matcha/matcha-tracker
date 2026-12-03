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
  window.MW_UI = { enhance };
})();
