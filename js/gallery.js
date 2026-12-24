(function () {
  "use strict";

  var a11y = window.ShimriA11y || {
    motionBlocked: function () {
      return false;
    },
    trapTab: function () {},
  };

  var STANDINS = [
    { src: "assets/images/hero.jpg", pos: "50% 42%", scale: 1 },
    { src: "assets/images/about.jpg", pos: "50% 28%", scale: 1.08 },
    { src: "assets/images/vip.jpg", pos: "50% 55%", scale: 1 },
    { src: "assets/images/hero.jpg", pos: "10% 78%", scale: 1.7 },
    { src: "assets/images/about.jpg", pos: "78% 18%", scale: 1.35 },
    { src: "assets/images/vip.jpg", pos: "18% 72%", scale: 1.4 },
  ];

  var wall = document.querySelector(".voice-wall");
  var pending = document.getElementById("reviews-pending");
  var fan = null;

  function settleReviews() {
    if (!wall) return;
    var frames = wall.querySelectorAll(".gallery-frame");
    var missing = wall.querySelectorAll(".gallery-frame.is-missing");
    var waiting = frames.length > 0 && missing.length === frames.length;
    var shell = wall.closest(".review-fan");
    wall.classList.toggle("is-waiting", waiting);
    wall.setAttribute("aria-hidden", waiting ? "true" : "false");
    if (shell) shell.classList.toggle("is-waiting", waiting);
    if (pending) pending.hidden = !waiting;
    wall.querySelectorAll(".gallery-open").forEach(function (btn) {
      if (waiting) btn.setAttribute("tabindex", "-1");
      else btn.removeAttribute("tabindex");
    });
    missing.forEach(function (frame) {
      var item = frame.closest("li");
      if (item) item.hidden = !waiting;
    });
    if (fan) fan.paint(false);
  }

  document.querySelectorAll(".voice-wall .gallery-frame img").forEach(function (img) {
    var frame = img.closest(".gallery-frame");
    function onMissing() {
      frame.classList.add("is-missing");
      settleReviews();
    }
    img.addEventListener("error", onMissing);
    if (img.complete && img.naturalWidth === 0) onMissing();
  });
  settleReviews();

  function setupFan(list) {
    var shell = list.closest(".review-fan");
    var items = Array.prototype.slice.call(list.children);
    var total = items.length;
    var index = 0;
    var status = shell.querySelector(".review-fan-status");
    var prev = shell.querySelector(".review-fan-prev");
    var next = shell.querySelector(".review-fan-next");

    function offsetOf(i) {
      var raw = (i - index + total) % total;
      if (raw > total / 2) raw -= total;
      return raw;
    }

    function nameOf(i) {
      var img = items[i].querySelector("img");
      return (img && img.getAttribute("alt")) || "";
    }

    function paint(announce) {
      var waiting = list.classList.contains("is-waiting");
      items.forEach(function (item, i) {
        var offset = offsetOf(i);
        var btn = item.querySelector(".gallery-open");
        item.setAttribute("data-offset", String(offset));
        if (waiting) return;
        item.setAttribute("aria-hidden", offset === 0 ? "false" : "true");
        if (!btn) return;
        if (offset === 0) {
          btn.removeAttribute("tabindex");
          btn.setAttribute("aria-current", "true");
        } else {
          btn.setAttribute("tabindex", "-1");
          btn.removeAttribute("aria-current");
        }
      });
      if (status && announce) status.textContent = "תמונה " + (index + 1) + " מתוך " + total + ": " + nameOf(index);
    }

    function go(target, focusCard) {
      if (!total || list.classList.contains("is-waiting")) return;
      index = (target + total) % total;
      paint(true);
      if (focusCard) items[index].querySelector(".gallery-open").focus();
    }

    if (prev) prev.addEventListener("click", function () { go(index - 1, false); });
    if (next) next.addEventListener("click", function () { go(index + 1, false); });

    shell.addEventListener("keydown", function (event) {
      var map = { ArrowLeft: index + 1, ArrowRight: index - 1, Home: 0, End: total - 1 };
      if (!(event.key in map)) return;
      event.preventDefault();
      go(map[event.key], event.target.closest(".gallery-open"));
    });

    var startX = null;
    list.addEventListener("touchstart", function (event) {
      startX = event.touches[0].clientX;
    }, { passive: true });
    list.addEventListener("touchend", function (event) {
      if (startX === null) return;
      var dx = event.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 45) go(dx < 0 ? index + 1 : index - 1, false);
    });

    paint(false);
    return {
      owns: function (btn) {
        return list.contains(btn);
      },
      isFront: function (btn) {
        return items[index] && items[index].contains(btn);
      },
      focusCard: function (btn) {
        var item = btn.closest("li");
        var target = items.indexOf(item);
        if (target >= 0) go(target, false);
      },
      show: function (i) {
        go(i, false);
        return items[index].querySelector(".gallery-open");
      },
      paint: paint,
    };
  }

  var room = null;
  var stage = document.querySelector("[data-room]");
  if (stage) room = setupRoom(stage.closest(".room"), stage);
  if (wall && wall.closest(".review-fan")) fan = setupFan(wall);

  function setupRoom(section, stage) {
    var slides = stage.querySelectorAll(".room-slide");
    var thumbs = section.querySelectorAll(".room-thumb");
    var status = stage.querySelector(".room-status");
    var countNow = section.querySelector(".room-count-now");
    var bar = stage.querySelector(".room-progress span");
    var total = slides.length;
    var index = 0;

    function pad(n) {
      return (n < 10 ? "0" : "") + n;
    }

    function nameOf(i) {
      return slides[i].querySelector(".room-name").textContent;
    }

    function useStandin(i) {
      var slide = slides[i];
      var img = slide.querySelector("img");
      if (img.getAttribute("data-standin") === "1") return;
      var shot = STANDINS[i] || STANDINS[0];
      [img, thumbs[i] && thumbs[i].querySelector("img")].forEach(function (el) {
        if (!el) return;
        el.setAttribute("data-standin", "1");
        el.style.objectPosition = shot.pos;
        el.src = shot.src;
      });
      img.style.scale = String(shot.scale);
      slide.querySelector(".room-open").setAttribute("aria-label", "הגדלת התמונה: תמונת אווירה, " + (i + 1) + " מתוך " + total);
      slide.querySelector(".room-name").textContent = "אווירה";
      if (thumbs[i]) thumbs[i].querySelector(".sr-only").textContent = "תמונת אווירה " + (i + 1);
      if (i === index) paint(false);
    }

    Array.prototype.forEach.call(slides, function (slide, i) {
      var imgs = [slide.querySelector("img"), thumbs[i] && thumbs[i].querySelector("img")];
      imgs.forEach(function (img) {
        if (!img) return;
        img.addEventListener("error", function () {
          if (img.getAttribute("data-standin") !== "1") useStandin(i);
        });
        if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) useStandin(i);
      });
    });

    function paint(announce) {
      Array.prototype.forEach.call(slides, function (slide, i) {
        slide.classList.toggle("is-active", i === index);
      });
      Array.prototype.forEach.call(thumbs, function (thumb, i) {
        if (i === index) thumb.setAttribute("aria-current", "true");
        else thumb.removeAttribute("aria-current");
        thumb.tabIndex = i === index ? 0 : -1;
      });
      if (countNow) countNow.textContent = pad(index + 1);
      if (bar) bar.style.width = ((index + 1) / total) * 100 + "%";
      if (status && announce !== false) status.textContent = "תמונה " + (index + 1) + " מתוך " + total + ": " + nameOf(index);
    }

    function go(target, focusWhere) {
      index = (target + total) % total;
      paint();
      if (focusWhere === "slide") slides[index].querySelector(".room-open").focus();
      if (focusWhere === "thumb" && thumbs[index]) thumbs[index].focus();
    }

    var prev = section.querySelector(".room-prev");
    var next = section.querySelector(".room-next");
    if (prev) prev.addEventListener("click", function () { go(index - 1); });
    if (next) next.addEventListener("click", function () { go(index + 1); });

    Array.prototype.forEach.call(thumbs, function (thumb, i) {
      thumb.addEventListener("click", function () { go(i); });
    });

    function keys(event, focusWhere) {
      var map = { ArrowLeft: index + 1, ArrowRight: index - 1, Home: 0, End: total - 1 };
      if (!(event.key in map)) return;
      event.preventDefault();
      go(map[event.key], focusWhere);
    }
    section.querySelector(".room-thumbs").addEventListener("keydown", function (event) {
      keys(event, "thumb");
    });
    stage.addEventListener("keydown", function (event) {
      if (event.target.closest(".room-open")) keys(event, "slide");
    });

    var startX = null;
    stage.addEventListener("touchstart", function (event) {
      startX = event.touches[0].clientX;
    }, { passive: true });
    stage.addEventListener("touchend", function (event) {
      if (startX === null) return;
      var dx = event.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 45) go(dx < 0 ? index + 1 : index - 1);
    });

    paint(false);
    return {
      owns: function (btn) {
        return stage.contains(btn);
      },
      show: function (i) {
        go(i);
        return slides[index].querySelector(".room-open");
      },
    };
  }

  var lightbox = document.getElementById("lightbox");
  if (!lightbox) return;
  var lbImg = document.getElementById("lightbox-img");
  var lbCaption = document.getElementById("lightbox-caption");
  var lbButtons = [];
  var lbIndex = 0;
  var lbOpener = null;

  function render() {
    var btn = lbButtons[lbIndex];
    if (!btn) return;
    var img = btn.querySelector("img");
    var figure = btn.closest("figure");
    var caption = figure.querySelector(".room-name") || figure.querySelector("figcaption");
    var label = (btn.getAttribute("aria-label") || "").replace(/^הגדלת התמונה:\s*/, "");
    var alt = img ? img.getAttribute("alt") : "";
    lbImg.alt = alt || label;
    lbImg.src = img ? img.getAttribute("src") : "";
    lbImg.style.objectPosition = img ? img.style.objectPosition : "";
    var name = caption ? caption.textContent.trim() : (alt || label);
    lbCaption.textContent = name + " (" + (lbIndex + 1) + " מתוך " + lbButtons.length + ")";
  }

  function open(buttons, index, opener) {
    if (a11y.closePanel) a11y.closePanel();
    lbButtons = buttons;
    lbIndex = index;
    lbOpener = opener;
    render();
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
    lightbox.querySelector(".lightbox-close").focus();
  }

  function close() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lbImg.removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    if (room && lbOpener && room.owns(lbOpener)) lbOpener = room.show(lbIndex);
    if (fan && lbOpener && fan.owns(lbOpener)) lbOpener = fan.show(lbIndex);
    if (lbOpener) lbOpener.focus();
  }

  function step(delta) {
    if (!lbButtons.length) return;
    lbIndex = (lbIndex + delta + lbButtons.length) % lbButtons.length;
    render();
  }

  document.querySelectorAll(".gallery-open").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (fan && fan.owns(btn) && !fan.isFront(btn)) {
        fan.focusCard(btn);
        return;
      }
      if (btn.querySelector(".is-missing")) return;
      var section = btn.closest("section");
      var all = section ? section.querySelectorAll(".gallery-open") : [btn];
      var buttons = Array.prototype.filter.call(all, function (b) {
        return !b.closest("li[hidden]") && !b.querySelector(".is-missing");
      });
      open(buttons, buttons.indexOf(btn), btn);
    });
  });

  lightbox.querySelector(".lightbox-close").addEventListener("click", close);
  lightbox.querySelector(".lightbox-prev").addEventListener("click", function () { step(-1); });
  lightbox.querySelector(".lightbox-next").addEventListener("click", function () { step(1); });
  lightbox.addEventListener("click", function (event) {
    if (event.target === lightbox) close();
  });
  lightbox.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "ArrowLeft") { event.preventDefault(); step(1); return; }
    if (event.key === "ArrowRight") { event.preventDefault(); step(-1); return; }
    a11y.trapTab(event, lightbox);
  });
})();
