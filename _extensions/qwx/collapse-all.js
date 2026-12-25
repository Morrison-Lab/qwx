// A floating button that folds, or opens, every collapsible box on the page
// (Morrison-Lab/rme#763): collapsible callouts and <details> blocks, such as
// folded code, inside the page's main content.
//
// The button offers "Collapse all" while any box is open, and "Expand all"
// once every box is folded. A page with no box gets no button.
(function () {
  "use strict";

  function root() {
    return document.querySelector("main") || document.body;
  }

  function callouts() {
    return Array.from(root().querySelectorAll(".callout-collapse"));
  }

  function details() {
    return Array.from(root().querySelectorAll("details"));
  }

  function anyOpen() {
    return (
      callouts().some(function (el) { return el.classList.contains("show"); }) ||
      details().some(function (el) { return el.open; })
    );
  }

  // The box or block at the top of the view. Folding boxes above it moves it,
  // so the page scrolls by the same distance to keep the reader's place.
  function placeInView() {
    var top = 0;
    var header = document.querySelector("#quarto-header");
    if (header) top = Math.max(0, header.getBoundingClientRect().bottom);
    var blocks = root().querySelectorAll(
      "h1, h2, h3, h4, h5, h6, p, li, pre, table, figure, .callout, details"
    );
    for (var i = 0; i < blocks.length; i++) {
      var box = blocks[i].getBoundingClientRect();
      if (box.height > 0 && box.bottom > top + 1) {
        // A block inside a box is about to be hidden: hold the outermost box.
        var el = blocks[i];
        var outer = el;
        while (el && el !== root()) {
          if (el.matches(".callout, details")) outer = el;
          el = el.parentElement;
        }
        return { el: outer, top: outer.getBoundingClientRect().top };
      }
    }
    return null;
  }

  // Fold or open one callout at once. Bootstrap's own show() and hide() finish
  // later, even with no transition, so a quick second click would be lost and
  // the page could not yet be measured. This sets the state they end in.
  function setCallout(el, open) {
    el.classList.toggle("show", open);
    document.querySelectorAll('[data-bs-toggle="collapse"]').forEach(function (trigger) {
      var target = trigger.getAttribute("data-bs-target");
      if (!target || !el.matches(target)) return;
      trigger.classList.toggle("collapsed", !open);
      trigger.setAttribute("aria-expanded", String(open));
    });
    // Widgets that size themselves when a box opens listen for this.
    var done = open ? "shown.bs.collapse" : "hidden.bs.collapse";
    el.dispatchEvent(new CustomEvent(done, { bubbles: true }));
  }

  function setAll(open) {
    var place = window.scrollY > 0 ? placeInView() : null;
    callouts().forEach(function (el) {
      if (el.classList.contains("show") !== open) setCallout(el, open);
    });
    details().forEach(function (el) { el.open = open; });
    if (place) {
      window.scrollBy({
        top: place.el.getBoundingClientRect().top - place.top,
        behavior: "instant"
      });
    }
    // Plots drawn while folded have no size until told to measure again.
    if (open) window.dispatchEvent(new Event("resize"));
  }

  function build() {
    if (document.querySelector(".qwx-collapse-all")) return;
    if (!(callouts().length || details().length)) return;

    var button = document.createElement("button");
    button.type = "button";
    button.className = "qwx-collapse-all btn btn-sm btn-outline-secondary";
    var icon = document.createElement("i");
    icon.setAttribute("aria-hidden", "true");
    var text = document.createElement("span");
    text.className = "qwx-collapse-all-text";
    button.appendChild(icon);
    button.appendChild(text);

    function refresh() {
      var open = anyOpen();
      var label = open ? "Collapse all" : "Expand all";
      icon.className = open ? "bi bi-arrows-collapse" : "bi bi-arrows-expand";
      text.textContent = label;
      // A narrow screen hides the text, so the name and tooltip carry it.
      button.setAttribute("aria-label", label);
      button.title = label;
    }

    button.addEventListener("click", function () {
      setAll(!anyOpen());
      refresh();
    });
    // A reader can also open or fold one box at a time.
    root().addEventListener("shown.bs.collapse", refresh);
    root().addEventListener("hidden.bs.collapse", refresh);
    // `toggle` does not bubble, so listen on the way down.
    root().addEventListener("toggle", refresh, true);

    refresh();
    document.body.appendChild(button);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
