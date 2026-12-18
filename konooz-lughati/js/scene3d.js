/* =====================================================================
   scene3d.js — مشاهد تفاعلية ثلاثية الأبعاد (CSS 3D + Pointer Events)
   ---------------------------------------------------------------------
   1) جزيرة الكنوز: حلقة 3D دوّارة تُسحب بالفأرة/اللمس، لوحاتها أزرار
      تنقل لنفس صفحات المنصة الأصلية (cat / mixed / board / cert).
   2) فقاعات الحروف: تضغط الحرف فتنطقه المعلمة وينبض ويتناثر منه بريق.
   3) صندوق الكنز: ضغطة تفتح الغطاء بحركة 3D وتظهر الجواهر.
   لا مكتبات خارجية. يحترم prefers-reduced-motion (دوران يدوي فقط).
===================================================================== */
(function () {
  "use strict";

  const LETTER_NAMES = {
    "أ": "ألف", "ب": "باء", "ت": "تاء", "ث": "ثاء", "ج": "جيم", "ح": "حاء",
    "خ": "خاء", "د": "دال", "ذ": "ذال", "ر": "راء", "ز": "زاي", "س": "سين",
    "ش": "شين", "ص": "صاد", "ض": "ضاد", "ط": "طاء", "ظ": "ظاء", "ع": "عين",
    "غ": "غين", "ف": "فاء", "ق": "قاف", "ك": "كاف", "ل": "لام", "م": "ميم",
    "ن": "نون", "هـ": "هاء", "ه": "هاء", "و": "واو", "ي": "ياء"
  };
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let sessions = [];

  function cleanup() {
    sessions.forEach(fn => { try { fn(); } catch (e) {} });
    sessions = [];
  }

  function pop(freq) {
    if (window.KVoice && KVoice.pop) KVoice.pop(freq || 620);
  }

  /* بريق ينطلق من منتصف عنصر (فقاعة حرف / صندوق) */
  function sparkAt(el, count) {
    if (REDUCED || !el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const icons = ["✨", "💎", "⭐", "🔷"];
    for (let i = 0; i < (count || 8); i++) {
      const s = document.createElement("span");
      s.className = "spark";
      s.textContent = icons[i % icons.length];
      s.style.left = cx + "px";
      s.style.top = cy + "px";
      s.style.setProperty("--dx", (Math.random() * 150 - 75) + "px");
      s.style.setProperty("--dy", (Math.random() * -120 - 10) + "px");
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 760);
    }
  }

  /* ---------- 1) حلقة جزيرة الكنوز الدوّارة ---------- */
  function setupCarousel(stage) {
    const view = stage.querySelector(".stage3d-view");
    const ring = stage.querySelector(".ring3d");
    const panels = Array.prototype.slice.call(stage.querySelectorAll(".panel3d"));
    if (!view || !ring || panels.length < 3) return;
    const step = 360 / panels.length;
    let angle = 0, vel = REDUCED ? 0 : 0.14;
    let dragging = false, hovering = false, lastX = 0, moved = 0, suppress = false;
    let raf = null, disposed = false;

    function layout() {
      const w = view.clientWidth || 600;
      const panelW = w < 480 ? 134 : 182;
      const radius = Math.round((panelW / 2) / Math.tan(Math.PI / panels.length));
      ring.style.setProperty("--panel-w", panelW + "px");
      panels.forEach((p, i) => {
        p.style.transform = "rotateY(" + (i * step) + "deg) translateZ(" + radius + "px)";
      });
    }
    function apply() {
      ring.style.transform = "rotateX(-7deg) rotateY(" + angle + "deg)";
    }
    function frame() {
      if (disposed) return;
      if (!dragging && !hovering && !REDUCED) {
        if (Math.abs(vel) < 0.14) vel = 0.14;
        angle += vel;
        apply();
      }
      raf = requestAnimationFrame(frame);
    }
    layout(); apply();
    if (!REDUCED) raf = requestAnimationFrame(frame);

    function onDown(e) {
      dragging = true; moved = 0; lastX = e.clientX; vel = 0;
      view.classList.add("dragging");
      try { view.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function onMove(e) {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      moved += Math.abs(dx);
      angle += dx * 0.32;
      vel = dx * 0.32;
      lastX = e.clientX;
      apply();
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      view.classList.remove("dragging");
      if (moved > 10) {
        suppress = true;
        setTimeout(() => { suppress = false; }, 80);
        if (!REDUCED) vel = Math.max(-2.4, Math.min(2.4, vel)) || 0.14;
      }
    }
    function onEnter() { hovering = true; }
    function onLeave() { hovering = false; }
    function onResize() { layout(); }

    view.addEventListener("pointerdown", onDown);
    view.addEventListener("pointermove", onMove);
    view.addEventListener("pointerup", onUp);
    view.addEventListener("pointercancel", onUp);
    view.addEventListener("pointerenter", onEnter);
    view.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);

    const prevBtn = stage.querySelector("[data-ring-prev]");
    const nextBtn = stage.querySelector("[data-ring-next]");
    function rotateBy(d) {
      angle += d;
      if (REDUCED) apply();
      vel = d > 0 ? 0.14 : -0.14;
      pop(560);
    }
    if (prevBtn) prevBtn.addEventListener("click", () => rotateBy(step));
    if (nextBtn) nextBtn.addEventListener("click", () => rotateBy(-step));

    const actions = {
      g: () => window.cat && window.cat("g"),
      l: () => window.cat && window.cat("l"),
      w: () => window.cat && window.cat("w"),
      r: () => window.cat && window.cat("r"),
      mx: () => window.mixed && window.mixed(),
      bd: () => window.board && window.board(),
      ct: () => window.cert && window.cert()
    };
    panels.forEach(p => {
      p.addEventListener("click", () => {
        if (suppress || disposed) return;
        pop(760);
        sparkAt(p, 6);
        const fn = actions[p.dataset.go];
        if (fn) fn();
      });
    });

    sessions.push(function () {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    });
  }

  /* ---------- 2) فقاعات الحروف الناطقة ---------- */
  function setupLetters(field) {
    if (field.dataset.ready) return;
    field.dataset.ready = "1";
    const letters = (field.dataset.letters || "").split("|").filter(Boolean);
    letters.forEach(ch => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "letter-bubble";
      b.textContent = ch;
      const name = LETTER_NAMES[ch] || ch;
      b.setAttribute("aria-label", "استمع إلى حرف " + name);
      b.addEventListener("click", () => {
        b.classList.remove("bounce");
        void b.offsetWidth; /* إعادة تشغيل الحركة */
        b.classList.add("bounce");
        sparkAt(b, 7);
        let ok = false;
        if (window.KVoice) {
          ok = KVoice.say(name, 0.8);
          if (KVoice.pop) KVoice.pop(680);
        }
        if (!ok && typeof window.toast === "function") {
          window.toast("🔊 اسمع الحرف: " + ch + " — " + name);
        }
      });
      field.appendChild(b);
    });
  }

  /* ---------- 3) صندوق الكنز التفاعلي ---------- */
  function setupChest(el) {
    if (el.dataset.ready) return;
    el.dataset.ready = "1";
    function toggle() {
      const open = el.classList.toggle("open");
      pop(open ? 540 : 420);
      if (open) {
        sparkAt(el, 12);
        const gems = el.dataset.gems;
        if (typeof window.toast === "function") {
          window.toast(gems !== undefined
            ? "🎁 فتحت صندوق الكنوز! جواهرك: " + gems + " 💎"
            : "🎁 فتحت صندوق الكنوز!");
        }
        if (window.KVoice && KVoice.praise) KVoice.praise();
      } else if (typeof window.toast === "function") {
        window.toast("أغلقتَ الصندوق… هيّا اجمع المزيد من الجواهر! ✨");
      }
    }
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  }

  function init(scope) {
    cleanup();
    const root = scope || document;
    root.querySelectorAll('[data-scene="carousel"]').forEach(setupCarousel);
    root.querySelectorAll(".letter-field").forEach(setupLetters);
    root.querySelectorAll("[data-chest]").forEach(setupChest);
  }

  window.KScene = { init: init, cleanup: cleanup, sparkAt: sparkAt };

  /* تهيئة الشاشة الأولى (صفحة الدخول) إن وُجدت عند التحميل */
  if (document.getElementById("app")) init(document.getElementById("app"));
})();
