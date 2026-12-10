/*
 * AloBoss — site de prezentare. Fără dependențe, fără cookie-uri, fără urmărire.
 * - ține minte limba aleasă (localStorage „aloboss-lang”), folosită de pagina rădăcină;
 * - filele „Cum arată”;
 * - descărcarea: citește downloads.json, detectează sistemul și propune kitul potrivit.
 */
(function () {
  "use strict";

  var LANG_KEY = "aloboss-lang";

  // ---------- Limba ----------
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-lang]");
    if (!a) return;
    try {
      localStorage.setItem(LANG_KEY, a.getAttribute("data-lang"));
    } catch (err) {
      /* stocare indisponibilă: alegerea nu se ține minte, linkul merge oricum */
    }
    // păstrează secțiunea curentă la schimbarea limbii
    if (location.hash && a.closest(".langs")) a.setAttribute("href", a.getAttribute("href").split("#")[0] + location.hash);
  });

  // ---------- Antetul ----------
  var top = document.querySelector(".top");
  if (top) {
    var onScroll = function () {
      top.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // ---------- File (Cum arată) ----------
  var tabsRoot = document.querySelector("[data-tabs]");
  if (tabsRoot) {
    var list = tabsRoot.querySelector('[role="tablist"]');
    var tabs = Array.prototype.slice.call(tabsRoot.querySelectorAll('[role="tab"]'));
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    };
    list.hidden = false;
    tabsRoot.classList.add("is-tabbed");
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        select(tab, false);
      });
      tab.addEventListener("keydown", function (e) {
        var j = null;
        if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") j = 0;
        else if (e.key === "End") j = tabs.length - 1;
        if (j !== null) {
          e.preventDefault();
          select(tabs[j], true);
        }
      });
    });
    select(tabs[0], false);
  }

  // ---------- Descărcare ----------
  var root = document.querySelector("[data-dl-root]");
  var textsEl = document.getElementById("i18n-download");
  if (!root || !textsEl) return;
  var tx = JSON.parse(textsEl.textContent);
  var fallbackEl = document.getElementById("downloads-fallback");
  var fallback = fallbackEl ? JSON.parse(fallbackEl.textContent) : null;

  var ICON = {
    download: "M12 3v12M7 10l5 5 5-5M5 21h14",
    monitor: "M4 5h16v11H4zM8 20h8M12 16v4",
  };
  var svgNS = "http://www.w3.org/2000/svg";
  function icon(name) {
    var s = document.createElementNS(svgNS, "svg");
    s.setAttribute("class", "ic");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    var p = document.createElementNS(svgNS, "path");
    p.setAttribute("d", ICON[name]);
    s.appendChild(p);
    return s;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fill(s, vars) {
    return String(s).replace(/\{(\w+)\}/g, function (m, k) {
      return k in vars ? vars[k] : m;
    });
  }
  function isHttpUrl(u) {
    return /^https:\/\//.test(u);
  }

  /** Butonul unei variante: link dacă e publicată, altfel eticheta „În curând” (nu un link stricat). */
  function action(item, data, primary) {
    var url = fill(item.url || "", { version: data.version });
    if (item.published && isHttpUrl(url)) {
      var a = el("a", "btn " + (primary ? "btn--primary" : "btn--secondary btn--sm"));
      a.href = url;
      a.appendChild(icon("download"));
      var v = tx.variants[item.id];
      a.appendChild(el("span", null, primary ? tx.get + " · " + v.os + " " + v.name : tx.get));
      return a;
    }
    var s = el("span", "soon", primary ? tx.variants[item.id].os + " " + tx.variants[item.id].name + " · " + tx.soon : tx.soon);
    s.title = tx.soonTitle;
    return s;
  }

  function renderList(data) {
    var byId = {};
    data.items.forEach(function (i) {
      byId[i.id] = i;
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-variant]"), function (li) {
      var item = byId[li.getAttribute("data-variant")];
      var old = li.lastElementChild;
      if (!item) {
        old.replaceWith(el("span", "soon", tx.soon));
        return;
      }
      old.replaceWith(action(item, data, false));
    });
    var ver = root.querySelector("[data-version]");
    if (ver) ver.textContent = fill(tx.version, { version: data.version });
    var none = root.querySelector("[data-none]");
    if (none) none.hidden = data.items.some(function (i) { return i.published; });
  }

  // Sistemul vizitatorului. Arhitectura Mac-ului se află doar în browserele Chromium; altfel o lăsăm deschisă.
  function detect() {
    var ua = navigator.userAgent || "";
    var uad = navigator.userAgentData;
    var platform = (uad && uad.platform) || navigator.platform || "";
    var touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPadOS
    if ((uad && uad.mobile) || /Android|iPhone|iPad|iPod/i.test(ua) || touchMac) return Promise.resolve({ os: "mobile" });
    var os = /Mac/i.test(platform) || /Macintosh/.test(ua) ? "mac" : /Win/i.test(platform) || /Windows/.test(ua) ? "win" : /CrOS/.test(ua) ? null : /Linux|X11/i.test(platform + ua) ? "linux" : null;
    var res = { os: os, arch: null };
    if (os === "mac" && uad && uad.getHighEntropyValues) {
      return uad.getHighEntropyValues(["architecture"]).then(
        function (v) {
          res.arch = v.architecture === "arm" ? "arm64" : v.architecture === "x86" ? "x64" : null;
          return res;
        },
        function () {
          return res;
        },
      );
    }
    return Promise.resolve(res);
  }

  function renderReco(env, data) {
    var box = document.querySelector("[data-reco]");
    if (!box) return;
    box.textContent = "";
    var cta = document.querySelector("[data-cta-download]");
    var items = data.items.filter(function (i) {
      return i.os === env.os && (env.os !== "mac" || !env.arch || i.arch === env.arch);
    });
    var title, text;
    if (env.os === "mac") {
      title = env.arch ? tx.osNames.mac + " · " + tx.variants[env.arch === "arm64" ? "mac-arm64" : "mac-x64"].name : tx.osNames.mac;
      text = env.arch === "arm64" ? tx.detectedArm : env.arch === "x64" ? tx.detectedIntel : fill(tx.detected, { os: tx.osNames.mac });
    } else if (env.os === "win" || env.os === "linux") {
      title = tx.osNames[env.os];
      text = fill(tx.detected, { os: tx.osNames[env.os] });
    } else {
      title = null;
      text = env.os === "mobile" ? tx.mobile : tx.unknown;
    }

    var ic = el("span", "reco__icon");
    ic.appendChild(icon(title ? "download" : "monitor"));
    var body = el("div", "reco__body");
    body.appendChild(el("div", "reco__label", tx.recommended));
    if (title) body.appendChild(el("div", "reco__title", title));
    body.appendChild(el("p", "reco__text", text));
    box.appendChild(ic);
    box.appendChild(body);
    if (items.length) {
      var actions = el("div", "reco__actions");
      items.forEach(function (i) {
        actions.appendChild(action(i, data, true));
      });
      box.appendChild(actions);
    }
    if (env.os === "mac" && !env.arch) box.appendChild(el("p", "reco__hint", tx.macUnsure));
    box.hidden = false;

    Array.prototype.forEach.call(root.querySelectorAll("[data-os]"), function (col) {
      col.classList.toggle("is-yours", col.getAttribute("data-os") === env.os);
    });
    if (cta && title) {
      cta.querySelector("span").textContent = fill(cta.getAttribute("data-label-for"), { os: tx.osNames[env.os] });
    }
  }

  function load() {
    // downloads.json stă în rădăcina site-ului, un nivel mai sus de pagina limbii.
    if (!/^https?:$/.test(location.protocol) || !window.fetch) return Promise.reject(new Error("offline"));
    return fetch(new URL("../downloads.json", location.href).href, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  var envP = detect();
  load()
    .then(
      function (data) {
        if (!data || !Array.isArray(data.items)) throw new Error("downloads.json");
        renderList(data);
        return data;
      },
      function () {
        // Deschis din fișier sau rețea căzută: rămân datele scrise în pagină la generare.
        return fallback;
      },
    )
    .then(function (data) {
      return envP.then(function (env) {
        if (data) renderReco(env, data);
      });
    })
    .catch(function () {
      var none = root.querySelector("[data-none]");
      if (none) {
        none.textContent = tx.loadError;
        none.hidden = false;
      }
    });
})();
