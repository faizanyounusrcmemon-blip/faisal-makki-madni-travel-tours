/* Royal Edition v2 — presentation helpers (no site logic touched) */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ready(fn){ doc.readyState === "loading" ? doc.addEventListener("DOMContentLoaded", fn) : fn(); }

  ready(function () {
    // ---- progress bar + back-to-top ----
    var bar = doc.createElement("div"); bar.id = "mm-progress"; doc.body.appendChild(bar);
    var top = doc.createElement("button"); top.id = "mm-top"; top.type = "button";
    top.setAttribute("aria-label", "Back to top");
    top.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
    top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
    doc.body.appendChild(top);

    var header = doc.querySelector("header");
    var links = [].slice.call(doc.querySelectorAll("nav a.nav-link"));
    var sections = links.map(function (a) { return doc.querySelector(a.getAttribute("href")); });

    var ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY || 0;
        var h = root.scrollHeight - innerHeight;
        bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
        top.classList.toggle("show", y > 700);
        if (header) header.classList.toggle("mm-scrolled", y > 40);
        var cur = -1;
        sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < 140) cur = i; });
        links.forEach(function (a, i) { a.classList.toggle("mm-active", i === cur); });
        ticking = false;
      });
    }
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    onScroll();

    // ---- hero ornaments ----
    var hero = doc.getElementById("home");
    if (hero) {
      ["a", "b", "c"].forEach(function (c) {
        var o = doc.createElement("span"); o.className = "mm-orb " + c; o.setAttribute("aria-hidden", "true"); hero.appendChild(o);
      });
      var starSvg = '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width=".6" aria-hidden="true">' +
        '<rect x="20" y="20" width="60" height="60"/><rect x="20" y="20" width="60" height="60" transform="rotate(45 50 50)"/>' +
        '<circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="18"/>' +
        '<rect x="34" y="34" width="32" height="32" transform="rotate(22.5 50 50)"/></svg>';
      ["l", "r"].forEach(function (c) {
        var s = doc.createElement("div"); s.className = "mm-star " + c; s.innerHTML = starSvg; hero.appendChild(s);
      });
      var cue = doc.createElement("a"); cue.className = "mm-scrollcue"; cue.href = "#about";
      cue.setAttribute("aria-label", "Scroll down"); hero.appendChild(cue);
    }

    // ---- scroll reveal ----
    if (reduce || !("IntersectionObserver" in window)) return;
    root.classList.add("mm-js");

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("mm-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    function watch(el, i) {
      if (!el || el.classList.contains("mm-reveal")) return;
      el.classList.add("mm-reveal");
      el.style.setProperty("--mm-delay", Math.min((i || 0) * 0.08, 0.5) + "s");
      io.observe(el);
    }

    doc.querySelectorAll("section:not(#home) .section-intro").forEach(function (el) { watch(el, 0); });
    doc.querySelectorAll("#home + section > div > div").forEach(watch);
    doc.querySelectorAll("#about .grid > *, #gallery .grid > *, #calculator .premium-panel, #contact .premium-panel")
      .forEach(function (el, i) { watch(el, i % 4); });

    function watchGrid(grid) {
      [].slice.call(grid.children).forEach(function (c, i) {
        if (c.tagName === "P") return; // loading / empty message
        watch(c, i % 6);
      });
    }
    doc.querySelectorAll(".content-grid").forEach(function (grid) {
      watchGrid(grid);
      new MutationObserver(function () { watchGrid(grid); }).observe(grid, { childList: true });
    });

    // safety net: never leave content hidden
    setTimeout(function () {
      doc.querySelectorAll(".mm-reveal:not(.mm-in)").forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < innerHeight * 1.2) el.classList.add("mm-in");
      });
    }, 2500);
  });
})();
