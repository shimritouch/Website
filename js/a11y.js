(function () {
  "use strict";

  var KEY = "shimri-a11y";
  var root = document.documentElement;
  var TEXT_LABELS = ["רגיל", "גדול", "גדול מאוד", "הגדול ביותר"];
  var state = { text: 0, contrast: false, links: false, still: false };

  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && typeof saved === "object") {
      state.text = Math.max(0, Math.min(3, Number(saved.text) || 0));
      state.contrast = !!saved.contrast;
      state.links = !!saved.links;
      state.still = !!saved.still;
    }
  } catch (err) {
    /* storage unavailable */
  }

  var prefersReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function apply() {
    root.classList.remove("a11y-text-1", "a11y-text-2", "a11y-text-3");
    if (state.text > 0) root.classList.add("a11y-text-" + state.text);
    root.classList.toggle("a11y-contrast", state.contrast);
    root.classList.toggle("a11y-links", state.links);
    root.classList.toggle("a11y-still", state.still);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      /* storage unavailable */
    }
  }

  function focusables(container) {
    return Array.prototype.filter.call(
      container.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"),
      function (el) {
        return el.offsetParent !== null || el === document.activeElement;
      }
    );
  }

  function trapTab(event, container) {
    if (event.key !== "Tab") return;
    var items = focusables(container);
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  apply();

  window.ShimriA11y = {
    motionBlocked: function () {
      return prefersReduce || state.still;
    },
    focusables: focusables,
    trapTab: trapTab,
  };

  document.addEventListener("DOMContentLoaded", function () {
    var fab = document.querySelector(".a11y-fab");
    var panel = document.getElementById("a11y-panel");
    if (!fab || !panel) return;
    var status = document.getElementById("a11y-text-status");

    function paint() {
      if (status) status.textContent = "גודל טקסט: " + TEXT_LABELS[state.text];
      panel.querySelectorAll("[data-a11y]").forEach(function (button) {
        button.setAttribute("aria-pressed", state[button.getAttribute("data-a11y")] ? "true" : "false");
      });
    }

    function open() {
      panel.hidden = false;
      fab.setAttribute("aria-expanded", "true");
      var first = panel.querySelector("button, a");
      if (first) first.focus();
    }

    function close(returnFocus) {
      if (panel.hidden) return;
      panel.hidden = true;
      fab.setAttribute("aria-expanded", "false");
      if (returnFocus !== false) fab.focus();
    }

    window.ShimriA11y.closePanel = function () {
      close(false);
    };

    fab.addEventListener("click", function () {
      if (panel.hidden) open();
      else close();
    });

    panel.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      trapTab(event, panel);
    });

    document.addEventListener("click", function (event) {
      if (!panel.hidden && !panel.contains(event.target) && !fab.contains(event.target)) close(false);
    });

    function step(delta) {
      state.text = Math.max(0, Math.min(3, state.text + delta));
      apply();
      save();
      paint();
    }

    document.getElementById("a11y-text-inc").addEventListener("click", function () {
      step(1);
    });
    document.getElementById("a11y-text-dec").addEventListener("click", function () {
      step(-1);
    });

    panel.querySelectorAll("[data-a11y]").forEach(function (button) {
      button.addEventListener("click", function () {
        var key = button.getAttribute("data-a11y");
        state[key] = !state[key];
        apply();
        save();
        paint();
      });
    });

    document.getElementById("a11y-reset").addEventListener("click", function () {
      state = { text: 0, contrast: false, links: false, still: false };
      apply();
      save();
      paint();
    });

    document.getElementById("a11y-close").addEventListener("click", function () {
      close();
    });

    paint();
  });
})();
