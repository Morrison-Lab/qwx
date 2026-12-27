// Give a slide that scrolls some room below its last line, so that line clears
// the menu button, theme picker and slide number (qwx#46).
// A slide that fits gets nothing, so the room never makes a slide scroll.
(function () {
  "use strict";
  // Screen pixels the controls take up at the bottom of the window.
  var ROOM = 48;

  function fit(slide) {
    // A hidden slide has no height; it is fitted when it is shown.
    if (!slide.clientHeight) return;
    var padding = parseFloat(slide.style.paddingBottom) || 0;
    // The content's height without the room added last time. Measuring this
    // way, with the padding left in place, keeps the reader's scroll position.
    var scrolls = /auto|scroll/.test(getComputedStyle(slide).overflowY) &&
      slide.scrollHeight - padding > slide.clientHeight + 1;
    // The slide is scaled to the window, so divide to get slide pixels.
    var room = scrolls ? Math.round(ROOM / (window.Reveal.getScale() || 1)) : 0;
    if (room === padding) return;
    slide.style.boxSizing = room ? "border-box" : "";
    slide.style.paddingBottom = room ? room + "px" : "";
  }

  function start() {
    // The print view lays each slide out on pages, with no controls over it.
    if (/print-pdf|view=print/.test(window.location.search)) return;
    var fitCurrent = function () {
      var slide = window.Reveal.getCurrentSlide();
      if (slide) fit(slide);
    };
    // A block changes size when math is typeset, an image loads, folded code is
    // opened, or its slide is first shown.
    var observer = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        var slide = entry.target.closest("section");
        if (slide) fit(slide);
      });
    });
    window.Reveal.getSlides().forEach(function (slide) {
      Array.prototype.forEach.call(slide.children, function (child) {
        observer.observe(child);
      });
    });
    window.Reveal.on("slidechanged", fitCurrent);
    window.Reveal.on("resize", fitCurrent);
    fitCurrent();
  }

  window.addEventListener("load", function () {
    if (!window.Reveal) return;
    if (window.Reveal.isReady()) start();
    else window.Reveal.on("ready", start);
  });
})();
