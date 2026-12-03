/* Accessibility widget: display preferences that persist in localStorage. */
(function () {
  "use strict";

  var KEY = "kulanu-a11y";
  var root = document.documentElement;
  var MAX_ZOOM = 3;
  var ZOOM_LABELS = ["100%", "112%", "125%", "150%"];

  /* key, label, icon path (24x24 viewBox, stroke icons) */
  var OPTS = [
    ["contrast", "ניגודיות גבוהה", '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'],
    ["invert", "ניגודיות הפוכה", '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 3h18v18z" fill="currentColor" stroke="none"/>'],
    ["gray", "גווני אפור", '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6" fill="currentColor" fill-opacity=".35"/>'],
    ["links", "הדגשת קישורים", '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
    ["heads", "הדגשת כותרות", '<path d="M5 5v14M19 5v14M5 12h14"/>'],
    ["font", "פונט קריא", '<path d="M4 19 10 5l6 14M6.5 14h7"/><path d="M18 19v-7M16 14h4" />'],
    ["spacing", "ריווח שורות ואותיות", '<path d="M8 5h12M8 12h12M8 19h12"/><path d="M4 8V4m0 0L2.5 5.5M4 4l1.5 1.5M4 16v4m0 0-1.5-1.5M4 20l1.5-1.5"/>'],
    ["cursor", "סמן גדול", '<path d="M5 3l5 17 2.5-6.5L19 11z" fill="currentColor"/>'],
    ["guide", "סרגל קריאה", '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M3 4h18M3 20h18" />'],
    ["focus", "הדגשת מיקוד מקלדת", '<rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>'],
    ["still", "עצירת אנימציות", '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>']
  ];

  var state = load();

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "{}");
      return s && typeof s === "object" ? s : {};
    } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function apply() {
    for (var z = 1; z <= MAX_ZOOM; z++) root.classList.remove("a11y-zoom-" + z);
    if (state.zoom) root.classList.add("a11y-zoom-" + state.zoom);
    OPTS.forEach(function (o) {
      root.classList.toggle("a11y-" + o[0] + (o[0] === "guide" ? "-on" : ""), !!state[o[0]]);
    });
  }
  apply();

  /* build UI after DOM is ready */
  function build() {
    var wrap = document.createElement("div");
    wrap.className = "a11y-root";

    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "a11y-fab";
    fab.setAttribute("aria-label", "פתיחת תפריט נגישות");
    fab.setAttribute("aria-haspopup", "dialog");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "a11yPanel");
    fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="7.2" r="1.3" fill="currentColor" stroke="none"/><path d="M6.8 9.6c3.4 1 6.6 1 10.4 0M12 10.2v3.6M12 13.8l-2.4 4.6M12 13.8l2.4 4.6"/></svg>';

    var panel = document.createElement("div");
    panel.className = "a11y-panel";
    panel.id = "a11yPanel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "a11yTitle");
    panel.hidden = true;

    var html = '<div class="a11y-head"><h2 id="a11yTitle">כלי נגישות</h2><button type="button" class="a11y-close" aria-label="סגירת תפריט הנגישות">&times;</button></div>' +
      '<div class="a11y-body">' +
      '<div class="a11y-size" role="group" aria-label="גודל טקסט"><span>גודל טקסט</span>' +
      '<button type="button" data-zoom="-1" aria-label="הקטנת טקסט">A&minus;</button>' +
      '<span class="a11y-level" id="a11yLevel" aria-live="polite"></span>' +
      '<button type="button" data-zoom="1" aria-label="הגדלת טקסט">A+</button></div>' +
      '<div class="a11y-grid">';
    OPTS.forEach(function (o) {
      html += '<button type="button" class="a11y-opt" data-key="' + o[0] + '" aria-pressed="false">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + o[2] + '</svg><span>' + o[1] + '</span></button>';
    });
    html += '</div></div><div class="a11y-foot">' +
      '<button type="button" class="a11y-reset">איפוס כל ההגדרות</button>' +
      '<a class="a11y-link" href="accessibility.html">הצהרת נגישות</a></div>';
    panel.innerHTML = html;

    var guide = document.createElement("div");
    guide.className = "a11y-guide";
    guide.setAttribute("aria-hidden", "true");

    wrap.appendChild(fab);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    document.body.appendChild(guide);

    var level = panel.querySelector("#a11yLevel");
    var minus = panel.querySelector('[data-zoom="-1"]');
    var plus = panel.querySelector('[data-zoom="1"]');

    function refresh() {
      var z = state.zoom || 0;
      level.textContent = ZOOM_LABELS[z];
      minus.disabled = z <= 0;
      plus.disabled = z >= MAX_ZOOM;
      panel.querySelectorAll(".a11y-opt").forEach(function (b) {
        b.setAttribute("aria-pressed", state[b.dataset.key] ? "true" : "false");
      });
    }
    refresh();

    function open() {
      panel.hidden = false;
      fab.setAttribute("aria-expanded", "true");
      panel.querySelector(".a11y-close").focus();
    }
    function close(returnFocus) {
      panel.hidden = true;
      fab.setAttribute("aria-expanded", "false");
      if (returnFocus) fab.focus();
    }

    fab.addEventListener("click", function () { panel.hidden ? open() : close(true); });
    panel.querySelector(".a11y-close").addEventListener("click", function () { close(true); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) close(true);
    });

    panel.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.zoom) {
        state.zoom = Math.max(0, Math.min(MAX_ZOOM, (state.zoom || 0) + parseInt(b.dataset.zoom, 10)));
      } else if (b.dataset.key) {
        state[b.dataset.key] = !state[b.dataset.key];
        /* contrast modes exclude each other */
        if (b.dataset.key === "contrast" && state.contrast) state.invert = false;
        if (b.dataset.key === "invert" && state.invert) state.contrast = false;
      } else if (b.classList.contains("a11y-reset")) {
        state = {};
      } else { return; }
      save(); apply(); refresh();
    });

    /* reading guide follows pointer / finger */
    function move(y) { guide.style.top = Math.max(0, y - 22) + "px"; }
    window.addEventListener("pointermove", function (e) { if (state.guide) move(e.clientY); }, { passive: true });
    window.addEventListener("touchmove", function (e) { if (state.guide && e.touches[0]) move(e.touches[0].clientY); }, { passive: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
