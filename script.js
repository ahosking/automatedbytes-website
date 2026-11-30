/* Automated Bytes - shared script
   Handles the three-way theme toggle (light / dark / contrast), the
   footer page receipt, the scroll-drawn flow line and the Home-page
   drudgery calculator. No dependencies, no network calls.
   Early theme application happens via an inline snippet in <head>
   on each page (see any HTML file) to avoid a flash of wrong theme;
   this file wires up the interactive control once the DOM is ready. */

(function () {
  "use strict";

  var STORAGE_KEY = "ab-theme";
  var THEMES = ["light", "dark", "contrast"];
  var LABELS = { light: "Light", dark: "Dark", contrast: "High contrast" };

  function getStoredTheme() {
    try {
      var t = localStorage.getItem(STORAGE_KEY);
      return THEMES.indexOf(t) > -1 ? t : null;
    } catch (e) {
      return null;
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* storage unavailable - theme still applies for this view */
    }
    var buttons = document.querySelectorAll("[data-theme-choice]");
    buttons.forEach(function (btn) {
      var isActive = btn.getAttribute("data-theme-choice") === theme;
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function buildToggle(container) {
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Theme");
    THEMES.forEach(function (theme) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = LABELS[theme];
      btn.setAttribute("data-theme-choice", theme);
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () {
        applyTheme(theme);
      });
      container.appendChild(btn);
    });
  }


  /* ---------- Page receipt ----------
     Counts what this page actually did, in this browser, on this visit.
     Nothing is sent anywhere. Static text in the HTML is the no-JS fallback. */
  function setReceipt(key, text) {
    var el = document.querySelector('[data-receipt-item="' + key + '"]');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
  }

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  function fillReceipt() {
    if (!document.querySelector("[data-receipt]") || !window.performance || !performance.getEntriesByType) return;
    var resources = performance.getEntriesByType("resource");
    var nav = performance.getEntriesByType("navigation")[0];
    var third = resources.filter(function (r) {
      try { return new URL(r.name, location.href).origin !== location.origin; }
      catch (e) { return false; }
    }).length;
    setReceipt("third", plural(third, "third-party request", "third-party requests"));

    var cookies = document.cookie ? document.cookie.split(";").filter(function (c) { return c.trim(); }).length : 0;
    setReceipt("cookies", plural(cookies, "cookie", "cookies"));

    var sent = (nav ? nav.transferSize || 0 : 0);
    var size = (nav ? nav.decodedBodySize || 0 : 0);
    resources.forEach(function (r) {
      sent += r.transferSize || 0;
      size += r.decodedBodySize || 0;
    });
    if (sent > 0) {
      setReceipt("weight", Math.max(1, Math.round(sent / 1024)) + " KB transferred");
    } else if (size > 0) {
      setReceipt("weight", Math.round(size / 1024) + " KB, served from cache");
    }
  }

  /* ---------- Flow line ----------
     One continuous line down the right-hand gutter, drawn as you scroll,
     with a step marker at each section boundary - the page as a workflow.
     Wide screens only; static (fully drawn) with reduced motion; never in
     High contrast (hidden in CSS). Purely decorative: aria-hidden. */
  var SVG_NS = "http://www.w3.org/2000/svg";
  var flow = null;

  function buildFlowLine() {
    var main = document.querySelector("main");
    if (!main) return;
    if (flow && flow.svg.parentNode) flow.svg.parentNode.removeChild(flow.svg);
    flow = null;

    var wrap = main.querySelector(".wrap");
    var sections = Array.prototype.slice.call(main.querySelectorAll(":scope > section:not([hidden])"));
    if (!wrap || sections.length < 2) return;

    var mainBox = main.getBoundingClientRect();
    var wrapBox = wrap.getBoundingClientRect();
    var pad = parseFloat(getComputedStyle(wrap).paddingRight) || 0;
    var contentRight = wrapBox.right - pad - mainBox.left;
    var gutter = mainBox.width - contentRight;
    if (gutter < 72) return; // not enough room to stay clear of text

    var cx = contentRight + gutter / 2;
    var r = Math.min(22, gutter / 2 - 14);
    var height = main.scrollHeight;
    var top0 = sections[0].offsetTop + 40;

    var d = "M " + cx + " " + top0;
    var steps = [];
    for (var i = 1; i < sections.length; i++) {
      var y = sections[i].offsetTop;
      // descend, then a small curl (echoing the swirl) across the boundary
      d += " L " + cx + " " + (y - 2 * r);
      d += " C " + cx + " " + (y + r) + ", " + (cx - 2 * r) + " " + (y + r) + ", " + (cx - 2 * r) + " " + y;
      d += " C " + (cx - 2 * r) + " " + (y - 1.4 * r) + ", " + (cx + 0.2 * r) + " " + (y - 1.2 * r) + ", " + cx + " " + (y + 2 * r);
      steps.push({ x: cx - r, y: y });
    }
    d += " L " + cx + " " + (height - 40);

    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "flow-line");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("width", mainBox.width);
    svg.setAttribute("height", height);
    svg.setAttribute("viewBox", "0 0 " + mainBox.width + " " + height);

    function path(cls) {
      var p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("class", cls);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke-width", "2");
      p.setAttribute("stroke-linecap", "round");
      svg.appendChild(p);
      return p;
    }
    path("flow-track");
    var drawn = path("flow-drawn");
    var dots = steps.map(function (s) {
      var c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("cx", s.x);
      c.setAttribute("cy", s.y);
      c.setAttribute("r", "5");
      c.setAttribute("stroke-width", "2");
      c.setAttribute("class", "flow-step");
      svg.appendChild(c);
      return { el: c, y: s.y };
    });
    main.appendChild(svg);

    var length = drawn.getTotalLength();
    drawn.style.strokeDasharray = length;
    flow = { svg: svg, drawn: drawn, dots: dots, length: length, main: main };
    updateFlowLine();
  }

  function updateFlowLine() {
    if (!flow) return;
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var mainTop = flow.main.getBoundingClientRect().top;
    // the "reading line" sits 60% of the way down the viewport
    var reach = still ? Infinity : window.innerHeight * 0.6 - mainTop;
    var height = flow.main.scrollHeight;
    var progress = still ? 1 : Math.max(0, Math.min(1, reach / height));
    flow.drawn.style.strokeDashoffset = flow.length * (1 - progress);
    flow.dots.forEach(function (dot) {
      dot.el.classList.toggle("is-done", dot.y <= reach);
    });
  }

  /* ---------- Drudgery calculator ----------
     Entirely client-side. Hidden in the HTML so no-JS visitors never see
     a dead form; revealed here once it can work. */
  var PERIODS_PER_YEAR = { day: 230, week: 48, month: 12 };

  function initCalculator() {
    var section = document.querySelector("[data-calc]");
    var form = document.querySelector("[data-calc-form]");
    if (!section || !form) return;
    var out = form.querySelector("[data-calc-result]");
    var mail = form.querySelector("[data-calc-mail]");

    function num(name, fallback) {
      var v = parseInt(form.elements[name].value, 10);
      return isFinite(v) && v > 0 ? v : fallback;
    }

    function update() {
      var minutes = num("minutes", 0);
      var times = num("times", 0);
      var people = num("people", 1);
      var period = form.elements.period.value;
      var hours = (minutes * times * PERIODS_PER_YEAR[period] * people) / 60;
      var weeks = hours / 37.5;
      var task = form.elements.task.value.trim();

      out.textContent = "";
      var big = document.createElement("strong");
      big.textContent = (hours >= 10 ? Math.round(hours).toLocaleString() : hours.toFixed(1)) + " hours a year";
      out.appendChild(big);
      out.appendChild(document.createTextNode(
        weeks >= 1
          ? "That's about " + (weeks >= 10 ? Math.round(weeks) : weeks.toFixed(1)) + " working weeks spent on " + (task ? "“" + task + "”" : "this one task") + "."
          : "Small on its own, but these add up across a team."
      ));

      var periodLabel = form.elements.period.options[form.elements.period.selectedIndex].text.toLowerCase();
      var body =
        "Hi,\n\nI'd like to talk about automating a task.\n\n" +
        "Task: " + (task || "(not named yet)") + "\n" +
        "Minutes each time: " + minutes + "\n" +
        "Times per " + periodLabel + ": " + times + "\n" +
        "People doing it: " + people + "\n" +
        "Estimate: about " + Math.round(hours) + " hours a year\n";
      mail.href = "mailto:hello@automatedbytes.com?subject=" +
        encodeURIComponent("Automating: " + (task || "a repetitive task")) +
        "&body=" + encodeURIComponent(body);
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    section.hidden = false;
    update();
  }


  /* ---------- Header: collapsible nav + live height ----------
     Adds the Menu button (narrow screens only, via CSS), keeps --header-h
     in sync so scroll-padding-top always clears the sticky header. */
  function initHeader() {
    var header = document.querySelector(".site-header");
    var inner = header && header.querySelector(".header-inner");
    var nav = header && header.querySelector(".main-nav");
    if (!nav || !inner) return;
    if (!nav.id) nav.id = "primary-nav";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-toggle";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", nav.id);
    btn.innerHTML =
      '<svg class="icon-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
      '<svg class="icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      "<span>Menu</span>";
    inner.insertBefore(btn, nav);
    header.classList.add("nav-collapsible");

    function setOpen(open) {
      header.classList.toggle("nav-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", function () {
      setOpen(!header.classList.contains("nav-open"));
    });
    header.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && header.classList.contains("nav-open")) {
        setOpen(false);
        btn.focus();
      }
    });

    function measure() {
      document.documentElement.style.setProperty("--header-h", Math.ceil(header.getBoundingClientRect().height) + "px");
    }
    measure();
    if (window.ResizeObserver) {
      new ResizeObserver(measure).observe(header);
    } else {
      window.addEventListener("resize", measure);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initHeader();

    var toggle = document.querySelector(".theme-toggle");
    if (toggle) {
      buildToggle(toggle);
    }
    var current =
      document.documentElement.getAttribute("data-theme") ||
      getStoredTheme() ||
      "light";
    applyTheme(current);

    // Mark the current page in the nav for sighted + screen-reader users.
    var here = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".main-nav a, .footer-nav a").forEach(function (a) {
      var href = a.getAttribute("href");
      if (href === here || (here === "" && href === "index.html")) {
        a.setAttribute("aria-current", "page");
      }
    });

    initCalculator();

    // Flow line: build once layout (and fonts) settle; rebuild on resize.
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(buildFlowLine);
    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildFlowLine, 150);
    });
    window.addEventListener("scroll", updateFlowLine, { passive: true });
  });

  // Receipt: count after everything (fonts, images) has loaded.
  window.addEventListener("load", function () {
    setTimeout(fillReceipt, 0);
  });
})();
