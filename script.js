(function () {
  "use strict";
  var cfg = window.AMANA || {};
  var $ = function (id) { return document.getElementById(id); };

  document.documentElement.classList.remove("no-js");
  var y = $("year"); if (y) y.textContent = new Date().getFullYear();

  /* ---------- reveal on scroll ---------- */
  var rev = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: .12 });
    rev.forEach(function (el) { io.observe(el); });
  } else { rev.forEach(function (el) { el.classList.add("in"); }); }

  /* ---------- sticky mobile CTA: show after hero, hide near the form ---------- */
  var sticky = $("stickyCta"), hero = $("top"), signSec = $("sign");
  if (sticky && "IntersectionObserver" in window) {
    var heroOut = false, signIn = false;
    var upd = function () { sticky.classList.toggle("show", heroOut && !signIn); };
    new IntersectionObserver(function (e) { heroOut = !e[0].isIntersecting; upd(); }).observe(hero);
    new IntersectionObserver(function (e) { signIn = e[0].isIntersecting; upd(); }, { threshold: 0, rootMargin: "-80px 0px -80px 0px" }).observe(signSec);
  }

  var form = $("signForm");
  var fFirst = $("firstName"), fLast = $("lastName"), fCity = $("city"), fSchool = $("school");
  function val(el) { return (el.value || "").replace(/\s+/g, " ").trim(); }
  function grade() { var g = form.querySelector('input[name="grade"]:checked'); return g ? g.value : ""; }
  form.addEventListener("input", function (e) { var t = e.target; if (t && t.id && $(t.id + "-err") && t.id !== "sigText" && val(t)) setErr(t.id, ""); });

  /* ---------- signature pad (finger / mouse / pen, or typed alternative) ---------- */
  var pad = $("sigPad"), wrap = $("sigWrap"), ctx = pad.getContext("2d");
  var INK = "#0A2A8A", ink = { len: 0, minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };
  var drawing = false, last = null, mode = "draw", cssW = 0, cssH = 0, savedImg = null;

  function resetInk() { ink = { len: 0, minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 }; }
  function sizePad() {
    var r = wrap.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (!r.width || (Math.round(r.width) === cssW && Math.round(r.height) === cssH)) return;
    var snap = ink.len > 0 ? pad.toDataURL() : null, oldW = cssW, oldH = cssH;
    cssW = Math.round(r.width); cssH = Math.round(r.height);
    pad.width = cssW * dpr; pad.height = cssH * dpr;
    ctx = pad.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    if (snap && oldW) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, cssW, cssH); }; im.src = snap; }
  }
  function pos(e) { var r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function grow(p) { ink.minX = Math.min(ink.minX, p.x); ink.maxX = Math.max(ink.maxX, p.x); ink.minY = Math.min(ink.minY, p.y); ink.maxY = Math.max(ink.maxY, p.y); }
  function inked() { $("sigPh").hidden = ink.len > 0; wrap.classList.toggle("has-ink", ink.len > 0); }

  pad.addEventListener("pointerdown", function (e) {
    if (mode !== "draw") return;
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (x) {}
    drawing = true; last = pos(e); grow(last);
    ctx.beginPath(); ctx.arc(last.x, last.y, 1.7, 0, 6.3); ctx.fillStyle = INK; ctx.fill();
    ink.len += 2; inked(); setSigErr("");
  });
  pad.addEventListener("pointermove", function (e) {
    if (!drawing) return;
    e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    evs.forEach(function (ev) {
      var p = pos(ev), mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ink.len += Math.hypot(p.x - last.x, p.y - last.y); grow(p); last = p;
    });
    inked();
  });
  function endDraw(e) { if (!drawing) return; drawing = false; try { pad.releasePointerCapture(e.pointerId); } catch (x) {} updatePaper(); }
  pad.addEventListener("pointerup", endDraw); pad.addEventListener("pointercancel", endDraw);
  pad.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
  pad.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function clearPad() {
    ctx.clearRect(0, 0, cssW, cssH); resetInk(); inked(); updatePaper();
  }
  $("sigClear").addEventListener("click", function () { $("sigText").value = ""; clearPad(); });

  /* typed alternative (for people who cannot draw) */
  var tgl = $("sigTypeToggle");
  tgl.addEventListener("click", function () {
    var on = $("sigTypeBox").hidden;
    $("sigTypeBox").hidden = !on; tgl.setAttribute("aria-expanded", on ? "true" : "false");
    mode = on ? "typed" : "draw"; wrap.classList.toggle("typed", on);
    tgl.textContent = on ? "מעדיפים לצייר? חזרה לחתימה באצבע" : "לא נוח לצייר? אפשר להקליד חתימה";
    $("sigText").value = ""; clearPad();
    if (on) $("sigText").focus();
  });
  $("sigText").addEventListener("input", function () {
    var t = val($("sigText")); clearPad();
    if (!t) return;
    setSigErr("");
    var fam = "Matritsa, Arial", size = Math.min(cssH * .62, 64);
    ctx.save(); ctx.fillStyle = INK; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.direction = "rtl";
    do { ctx.font = "700 " + size + "px " + fam; size -= 2; } while (ctx.measureText(t).width > cssW - 32 && size > 14);
    var w = ctx.measureText(t).width, x = (cssW - w) / 2, y = cssH * .52;
    ctx.fillText(t, x, y); ctx.restore();
    ink.len = 500; ink.minX = x; ink.maxX = x + w; ink.minY = y - size * .6; ink.maxY = y + size * .6;
    inked(); updatePaper();
  });
  if (document.fonts && document.fonts.load) document.fonts.load("700 40px PloniYad");

  /* export: crop to the ink, scale down, transparent PNG (small enough for one sheet cell) */
  function exportSig() {
    var pad8 = 10, x = Math.max(0, ink.minX - pad8), y = Math.max(0, ink.minY - pad8),
        w = Math.min(cssW - x, ink.maxX - ink.minX + 2 * pad8), h = Math.min(cssH - y, ink.maxY - ink.minY + 2 * pad8);
    var dpr = pad.width / cssW, scale = 1, out = "";
    for (var k = 0; k < 4; k++) {
      var c = document.createElement("canvas"), tw = Math.max(40, Math.round(w * scale)), th = Math.max(20, Math.round(h * scale));
      if (tw > 520) { th = Math.round(th * 520 / tw); tw = 520; }
      c.width = tw; c.height = th;
      c.getContext("2d").drawImage(pad, x * dpr, y * dpr, w * dpr, h * dpr, 0, 0, tw, th);
      out = c.toDataURL("image/png");
      if (out.length < 42000) break;
      scale *= .7;
    }
    return out;
  }
  function sigOk() { return mode === "typed" ? ink.len > 0 : (ink.len > 70 && (ink.maxX - ink.minX) > 30); }
  function setSigErr(msg) {
    var b = $("sig-err"); b.hidden = !msg; b.textContent = msg || "";
    $("sigField").classList.toggle("invalid", !!msg);
  }
  function updatePaper() {}   /* (hero card removed; kept as a hook) */

  sizePad();
  window.addEventListener("resize", sizePad);
  if (window.ResizeObserver) new ResizeObserver(sizePad).observe(wrap);

  /* ---------- validation ---------- */
  var rules = [
    ["firstName", function (v) { return v.length >= 2 && /[A-Za-z֐-׿]/.test(v); }, "איך קוראים לך? נא למלא שם פרטי."],
    ["lastName", function (v) { return v.length >= 2 && /[A-Za-z֐-׿]/.test(v); }, "חסר שם משפחה."],
    ["city", function (v) { return v.length >= 2; }, "באיזו עיר את/ה גר/ה?"],
    ["school", function (v) { return v.length >= 2; }, "באיזה בית ספר את/ה לומד/ת?"],
    ["phone", function (v) { var d = v.replace(/[\s\-().]/g, ""); return /^(\+?972|0)5\d{8}$/.test(d) || /^(\+?972|0)[2-4689]\d{7}$/.test(d); }, "נא למלא מספר טלפון ישראלי תקין, למשל 050-1234567."]
  ];
  function setErr(id, msg) {
    var box = $(id + "-err"), wrap = $(id) ? ($(id).closest(".field") || $(id).closest(".check")) : null;
    if (!box) return;
    box.hidden = !msg; box.textContent = msg || "";
    if (wrap) wrap.classList.toggle("invalid", !!msg);
    var inp = $(id); if (inp) inp.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  function validate() {
    var first = null, ok = true;
    rules.forEach(function (r) {
      var el = $(r[0]), bad = !r[1](val(el));
      setErr(r[0], bad ? r[2] : "");
      if (bad) { ok = false; first = first || el; }
    });
    var gBad = !grade();
    var gBox = $("grade-err"); gBox.hidden = !gBad; gBox.textContent = gBad ? "באיזו כיתה את/ה? צריך לבחור אחת." : "";
    form.querySelector(".grades").classList.toggle("invalid", gBad);
    if (gBad) { ok = false; first = first || form.querySelector('input[name="grade"]'); }
    if (!sigOk()) { setSigErr(mode === "typed" ? "הקלידו חתימה כדי להמשיך." : "צריך לחתום עם האצבע בתוך המסגרת, אפשר גם שרבוט קצר."); ok = false; first = first || (mode === "typed" ? $("sigText") : pad); }
    else setSigErr("");
    [["agree", "כדי לחתום צריך לאשר שקראת את האמנה."], ["guardian", "צריך להצהיר שאת/ה בן/בת 18 ומעלה או שההורים שלך יודעים ומסכימים."], ["publish", "כדי להמשיך צריך לאשר את פרסום החתימה בקיר החתימות."], ["privacy", "צריך לאשר את שמירת הפרטים כדי להמשיך."]].forEach(function (c) {
      var el = $(c[0]), bad = !el.checked;
      setErr(c[0], bad ? c[1] : "");
      if (bad) { ok = false; first = first || el; }
    });
    return { ok: ok, first: first };
  }
  rules.forEach(function (r) { $(r[0]).addEventListener("blur", function () { var el = $(r[0]); if (val(el)) setErr(r[0], r[1](val(el)) ? "" : r[2]); }); });
  ["agree", "guardian", "publish", "privacy"].forEach(function (id) { $(id).addEventListener("change", function () { if ($(id).checked) setErr(id, ""); }); });
  form.addEventListener("change", function () { if (grade()) { $("grade-err").hidden = true; form.querySelector(".grades").classList.remove("invalid"); } });

  /* ---------- counter ---------- */
  function showCount(n) {
    if (!(n > 0)) return;
    $("counterNum").textContent = n.toLocaleString("he-IL");
    $("counter").hidden = false;
  }
  if (cfg.countBase > 0) showCount(cfg.countBase);
  if (cfg.sheetEndpoint) {
    fetch(cfg.sheetEndpoint + (cfg.sheetEndpoint.indexOf("?") > -1 ? "&" : "?") + "action=count")
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok) showCount((cfg.countBase || 0) + (d.count || 0)); })
      .catch(function () {});
  }

  /* ---------- public wall: approved signatures only (images, nothing else) ---------- */
  if (cfg.sheetEndpoint) {
    fetch(cfg.sheetEndpoint + (cfg.sheetEndpoint.indexOf("?") > -1 ? "&" : "?") + "action=signatures")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.items || !d.items.length) return;
        var ul = $("wallGrid"), n = 0;
        d.items.forEach(function (it) {
          if (typeof it !== "string" || it.indexOf("data:image/png;base64,") !== 0 || it.length > 60000) return;
          var li = document.createElement("li"), im = document.createElement("img");
          im.src = it; im.alt = "חתימה של חותם/ת"; im.loading = "lazy"; li.appendChild(im); ul.appendChild(li); n++;
        });
        if (n) { ul.hidden = false; $("wallEmpty").hidden = true; }
      }).catch(function () {});
  }

  /* ---------- submit ---------- */
  var busy = false;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    var alertBox = $("formError"); alertBox.hidden = true;
    var res = validate();
    if (!res.ok) {
      alertBox.textContent = "כמעט! חסר עוד משהו קטן — הסימונים באדום יראו לך מה.";
      alertBox.hidden = false;
      if (res.first) res.first.focus(); else alertBox.focus();
      return;
    }
    if ($("website").value) { finish(); return; } // honeypot: pretend success

    var payload = {
      type: "amana",
      firstName: val(fFirst), lastName: val(fLast), city: val(fCity), school: val(fSchool), grade: grade(), phone: val($("phone")),
      signature: exportSig(), signatureMode: mode, publishConsent: $("publish").checked ? "yes" : "no",
      guardianConfirmed: $("guardian").checked ? "yes" : "no", privacyApproved: $("privacy").checked ? "yes" : "no",
      updatesConsent: $("updates").checked ? "yes" : "no", policyVersion: cfg.policyVersion || "",
      signedAt: new Date().toISOString(), page: location.href
    };
    busy = true;
    var btn = $("submitBtn"); btn.disabled = true; btn.textContent = "חותמים…";

    if (!cfg.sheetEndpoint) { setTimeout(finish, 500); return; } // demo mode

    var fd = new URLSearchParams(); Object.keys(payload).forEach(function (k) { fd.append(k, payload[k]); });
    fetch(cfg.sheetEndpoint, { method: "POST", body: fd, mode: "no-cors" })
      .then(function () { finish(); })
      .catch(function () {
        busy = false; btn.disabled = false; btn.textContent = "אני חותם/ת על האמנה";
        alertBox.textContent = "משהו השתבש בשליחה. בדקו חיבור לאינטרנט ונסו שוב.";
        alertBox.hidden = false; alertBox.focus();
      });
  });

  function finish() {
    var name = val(fFirst), sigImg = ink.len ? exportSig() : "";
    if (sigImg) { $("doneSig").src = sigImg; $("doneSigBox").hidden = false; }
    $("doneName").textContent = name;
    form.hidden = true;
    var d = $("done"); d.hidden = false; d.focus();
    d.scrollIntoView({ behavior: "smooth", block: "center" });
    showCount((cfg.countBase || 0) + 1);
    var url = cfg.shareUrl || (location.origin + location.pathname);
    var text = "חתמתי על אמנת האחדות של בני הנוער — כי מה שמחבר אותנו חזק ממה שמפריד. גם את/ה? " + url;
    $("shareWa").href = "https://wa.me/?text=" + encodeURIComponent(text);
    $("shareBtn").onclick = function () {
      if (navigator.share) { navigator.share({ title: "אמנת האחדות", text: text, url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
        var c = $("copied"); c.hidden = false; setTimeout(function () { c.hidden = true; }, 2500);
      }).catch(function () { window.prompt("העתיקו את הקישור:", url); });
    };
  }
})();
