/* =====================================================================
   كنوز لغتي — منطق التطبيق (أُعيدت كتابته بشكل مقروء مع الحفاظ الكامل)
   ---------------------------------------------------------------------
   محفوظ حرفياً من النسخة الأصلية:
   • النصوص والأسئلة وبنك الأسئلة (js/bank-data.js — دون تغيير)
   • مفتاح التخزين المحلي "konooz-lughati-v2" وبنية بيانات اللاعبين
   • الصفحات وتدفقها: دخول ← رئيسية ← أكنان اللغة ← شرح ← اختبار ← نتيجة
     سباق قراءة بمؤقت، مغامرة مختلطة، إنجازاتي، لوحة شرف، شهادة (100 نقطة)،
     ركن معلمة محمي بسؤال 7×8 وبنك أسئلة قابل للطباعة
   • حساب النقاط: 10 لكل إجابة صحيحة، والأفضل لكل تحدٍّ هو المحفوظ
   الإضافات: تصميم ثلاثي الأبعاد متحرك، صوت معلمة مسجل + نطق حي،
   مزامنة Supabase اختيارية (js/db.js)، تصدير/استيراد التقدم (js/app.js).
===================================================================== */
"use strict";

/* ---------- الثوابت والبيانات (كما هي في الأصل) ---------- */
const BANK = window.KONOOZ_BANK || [];
const GR = ["", "الأول", "الثاني", "الثالث"];
const CAT = { g: "كنز القواعد", l: "كنز الحروف والإملاء", w: "كنز الكلمات والمعاني" };
const ICON = { g: "📚", l: "🔤", w: "🔑" };
const CERT_MIN = 100;
const KEY = "konooz-lughati-v2"; /* ← نفس مفتاح النسخة الأصلية تماماً */
const HERO = "assets/hero.jpg";  /* صورتك الأصلية نفسها، مستخرجة من الملف */
const TEACHER_IMG = "assets/teacher-mascot.jpg";
const TREASURE_IMG = "assets/treasure-3d.jpg"; /* رسم صندوق الكنز ثلاثي الأبعاد المولَّد (إضافة 2) */
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const app = document.getElementById("app");
let mem = { players: {} }, me = null, timer = null, boardToken = 0;
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && s.players) mem = s;
} catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const total = p => Object.values(p.best).reduce((a, b) => a + b, 0);
const pts = n => { const r = n % 100; return n + " " + (r >= 3 && r <= 10 ? "نقاط" : "نقطة"); };
const f = (m, w) => me && me.sex === "f" ? w : m;
/* كل مرحلة مرتبطة بمادتها فقط: g هي الصف المخصص للمهارة، فلا يظهر
    للاعب إلا مواد صفّه حصراً (لا تداخل بين المراحل) */
const skills = c => BANK.filter(s => s.c === c && s.g === me.grade);
const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
const cloudOn = () => window.KDB && KDB.configured();

/* ---------- تنبيهات صغيرة (Toast) ---------- */
let toastTimer = null;
function toast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
}

/* ---------- قصاصات احتفالية (Confetti) خفيفة دون مكتبات ---------- */
const confetti = (() => {
  const cv = document.getElementById("confetti");
  if (!cv || REDUCED) return { burst() {}, rain() {} };
  const ctx = cv.getContext("2d");
  let parts = [], raf = null;
  const COLORS = ["#12a37c", "#e9b949", "#2f9be8", "#ec4899", "#8b5cf6", "#f97316"];
  function resize() { cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener("resize", resize); resize();
  function loop() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.rot += p.vr; p.life -= 0.008;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(p.life, 0); ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(loop);
    else { ctx.clearRect(0, 0, cv.width, cv.height); raf = null; }
  }
  function spawn(x, y, vx, vy, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
      parts.push({
        x, y,
        vx: vx !== undefined ? vx + (Math.random() - 0.5) * 4 : Math.cos(a) * sp,
        vy: vy !== undefined ? vy + (Math.random() - 0.5) * 3 : Math.sin(a) * sp - 3,
        size: 6 + Math.random() * 7, rot: Math.random() * 6.3,
        vr: (Math.random() - 0.5) * 0.25, life: 0.75 + Math.random() * 0.3,
        color: COLORS[Math.floor(Math.random() * COLORS.length)]
      });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  return {
    burst(el) {
      if (!el) return;
      const r = el.getBoundingClientRect();
      spawn(r.left + r.width / 2, r.top + r.height / 2, undefined, undefined, 46);
    },
    rain() { for (let i = 0; i < 5; i++) setTimeout(() => spawn(innerWidth * (0.15 + Math.random() * 0.7), -20, 0, 3.2, 26), i * 170); }
  };
})();
window.KConfetti = confetti;

/* ---------- ميلان ثلاثي الأبعاد للبطاقات والأزرار ---------- */
function attachTilt(scope) {
  if (REDUCED || !window.matchMedia || !matchMedia("(hover:hover)").matches) return;
  scope.querySelectorAll(".tilt, .opt").forEach(el => {
    el.addEventListener("pointermove", ev => {
      if (el.disabled) return;
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      el.style.transform = "perspective(900px) rotateX(" + (-y * 7) + "deg) rotateY(" + (x * 9) + "deg) translateY(-2px)";
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });
}

/* ---------- عدّاد جواهر متحرك ---------- */
function animateCount(el, target) {
  if (!el) return;
  if (REDUCED) { el.textContent = target; return; }
  const t0 = performance.now(), dur = 700;
  (function tick(t) {
    const k = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}

/* ---------- العرض الأساسي (كما في الأصل، مع إيقاف الصوت والمؤقتات) ---------- */
function show(html, nav = true) {
  clearInterval(timer); timer = null;
  boardToken++;
  if (window.KVoice) KVoice.stopAll();
  app.innerHTML = (nav && me
    ? '<nav class="noprint"><button class="p" id="nh">🏠 الرئيسية</button><button class="p" id="na">⭐ إنجازاتي</button><button class="s" id="ns">🔄 تبديل اللاعب</button></nav>'
    : "") + html;
  if (nav && me) { on("nh", () => home()); on("na", mine); on("ns", start); }
  attachTilt(app);
  if (window.KScene) KScene.init(app);
  scrollTo(0, 0);
}

function speakOrToast(text, rate) {
  if (window.KVoice && KVoice.say(text, rate)) return;
  toast("🔊 لا يوجد صوت عربي على هذا الجهاز الآن — جرّب متصفح Chrome أو Edge، وستسمع الأسئلة بصوت المعلمة.");
}

/* ---------- صفحة الدخول (نفس الحقول والمنطق) ---------- */
function start() {
  me = null;
  const cloudNote = cloudOn()
    ? "<p class=\"note\">☁️ نتائجك تُحفظ على هذا الجهاز وتُزامَن سحابياً مع Supabase.</p>"
    : "<p class=\"note\">النتائج محفوظة على هذا المتصفح فقط. لا تكتب اسمك الكامل.</p>";
  show(`
  <div class="hero-wrap tilt"><img class="hero" src="${HERO}" alt="معلمة وطفلان وحروف عربية"><div class="letter-field" data-letters="ض|ص|ق|ل|ط|ت|س" aria-label="فقاعات الحروف الناطقة"></div></div>
  <div class="card tilt"><h2 class="lz">ابدأ رحلتك! 🚀</h2>
    <div class="teacher-box">
      <img src="${TEACHER_IMG}" alt="المعلمة أحلام تحمل كتاباً وتطير حولها الجواهر">
      <div class="bubble lz">
        <b>أهلاً بكم يا أبطال اللغة!</b> أنا معلمتكم أحلام 💚<br>
        اختر اسمك وصفّك، وهيا بنا نجمع الجواهر واحدة تلو الأخرى!
        <div class="row"><button type="button" class="say" id="wl">🔊 اسمع ترحيب المعلمة</button></div>
      </div>
    </div>
    <form id="fm">
      <label for="n">اسم مستعار أو الاسم الأول</label>
      <input id="n" maxlength="20" required autocomplete="off" placeholder="مثال: نجم القراءة">
      <label for="x">أنا</label>
      <select id="x"><option value="m">طالب</option><option value="f">طالبة</option></select>
      <label for="g">الصف</label>
      <select id="g"><option value="1">الأول</option><option value="2">الثاني</option><option value="3">الثالث</option></select>
      <div class="row"><button class="p" type="submit">💎 ابدأ المغامرة</button></div>
    </form>
    ${cloudNote}
  </div>`, false);

  on("wl", () => {
    if (!(window.KVoice && KVoice.playClip("welcome-login",
      "أهلاً وسهلاً بكم يا أبطال كنوز لغتي! أنا معلمتكم، وسنبدأ اليوم مغامرة ممتعة بين الكنوز والجواهر. هيا بنا نتعلم ونلعب ونتألق!")))
      speakOrToast("أهلاً وسهلاً بكم يا أبطال كنوز لغتي!");
  });

  document.getElementById("fm").onsubmit = e => {
    e.preventDefault();
    const n = document.getElementById("n").value.trim();
    if (!n) return;
    const g = +document.getElementById("g").value, x = document.getElementById("x").value, k = g + "|" + n;
    me = mem.players[k] || { name: n, grade: g, best: {} };
    mem.players[k] = me;
    me.sex = x;
    save();
    if (cloudOn()) KDB.syncPlayer(me, save); /* مزامنة صامتة لا تعيق اللعب */
    home(true);
  };
}

/* ---------- الرئيسة ---------- */
function home(announce = false) {
  show(`
  <div class="hero-wrap tilt"><img class="hero low" src="${HERO}" alt="معلمة وطفلان وحروف عربية"><div class="letter-field" data-letters="ض|ص|ق|ل|ط|ت|س" aria-label="فقاعات الحروف الناطقة"></div></div>
  <section class="stage3d noprint" data-scene="carousel" aria-label="جزيرة الكنوز ثلاثية الأبعاد: اسحب لتدويرها ثم اضغط أي لوحة للانتقال">
    <div class="stage3d-head"><h3>🏝️ جزيرة الكنوز ثلاثية الأبعاد</h3>
      <div><button type="button" class="s small-btn ring-btn" data-ring-prev aria-label="تدوير للسابق">⏮</button>
      <button type="button" class="s small-btn ring-btn" data-ring-next aria-label="تدوير للتالي">⏭</button></div></div>
    <div class="stage3d-view"><div class="ring-shadow"></div><div class="ring3d">
      ${["g", "l", "w"].map(c => `<button type="button" class="panel3d tile-${c}" data-go="${c}"><span class="panel-ic">${ICON[c]}</span>${CAT[c]}<small>${skills(c).length} مهارة لصفّك</small></button>`).join("")}
      <button type="button" class="panel3d tile-r" data-go="r"><span class="panel-ic">⏳</span>سباق القراءة<small>اقرأ قبل انتهاء الوقت</small></button>
      <button type="button" class="panel3d tile-x" data-go="mx"><span class="panel-ic">🧩</span>مغامرة مختلطة<small>10 أسئلة عشوائية</small></button>
      <button type="button" class="panel3d tile-b" data-go="bd"><span class="panel-ic">🏆</span>لوحة الشرف<small>أبطال الصف ${GR[me.grade]}</small></button>
      <button type="button" class="panel3d tile-c" data-go="ct"><span class="panel-ic">📜</span>شهادة الإنجاز<small>عند ${pts(CERT_MIN)}</small></button>
    </div></div>
    <p class="stage3d-hint">🖐️ اسحب يمينًا ويسارًا لتدوير الجزيرة، ثم اضغط أي كنز لتفتحه!</p>
  </section>
  <div class="card">
    <div class="chest-scene tilt"><div class="chest-float">
      <div class="chest3d" data-chest data-gems="${total(me)}" role="button" tabindex="0" aria-label="صندوق الكنوز التفاعلي، اضغط لفتحه وإغلاقه">
        <div class="chest-back"></div>
        <div class="chest-gems"><span class="mini-gem mg1"></span><span class="mini-gem mg2"></span><span class="mini-gem mg3"></span><span class="mini-gem mg4"></span><span class="mini-gem mg5"></span></div>
        <div class="chest-body"><span class="chest-lock"></span></div>
        <div class="chest-lid"></div>
        <span class="chest7d-spark cs1">✨</span><span class="chest7d-spark cs2">⭐</span><span class="chest7d-spark cs3">✨</span>
        <span class="chest-shadow"></span>
      </div></div>
      <p class="chest-hint">🎁 صندوق جواهرك… اضغطه ليُفتح!</p>
    </div>
    <h2>أهلًا ${esc(me.name)}! 💎</h2>
    <div class="gems-count"><span class="gem-ic">💎</span> جواهرك: <span id="gemCount">0</span> — الصف ${GR[me.grade]}</div>
    <p class="note">كل مهارة كنز… اختر كنزك وابدأ بجمع الجواهر! ✨</p>
    <div class="grid">
      ${["g", "l", "w"].map(c => `<button class="tile tile-${c} tilt" id="c${c}"><span class="tile-ic">${ICON[c]}</span>${CAT[c]}<small>${skills(c).length} مهارة لصفّك</small></button>`).join("")}
      <button class="tile tile-r tilt" id="rd"><span class="tile-ic">⏳</span>سباق القراءة<small>اقرأ قبل انتهاء الوقت</small></button>
      <button class="tile tile-x tilt" id="mx"><span class="tile-ic">🧩</span>مغامرة مختلطة<small>10 أسئلة عشوائية</small></button>
      <button class="tile tile-b tilt" id="bd"><span class="tile-ic">🏆</span>لوحة الشرف<small>أبطال الصف ${GR[me.grade]}</small></button>
      <button class="tile tile-c tilt" id="ct"><span class="tile-ic">📜</span>شهادة الإنجاز<small>عند ${pts(CERT_MIN)}</small></button>
    </div>
  </div>`);
  animateCount(document.getElementById("gemCount"), total(me));
  for (const c of ["g", "l", "w"]) on("c" + c, () => cat(c));
  on("rd", () => cat("r")); on("mx", mixed); on("bd", board); on("ct", cert);
  if (announce && window.KVoice) {
    KVoice.playClip("welcome-home",
      "أهلاً وسهلاً بك في كنوز لغتي! اختر كنزاً واجمع الجواهر واحدة تلو الأخرى. أنا فخورة بك، وأؤمن أنك ستتألق اليوم!");
  }
}

/* ---------- قوائم المهارات لكل كنز ---------- */
function cat(c) {
  const L = skills(c);
  const colorClass = { g: "tile-g", l: "tile-l", w: "tile-w", r: "tile-r" }[c] || "tile-g";
  const heading = c === "r" ? "سباق القراءة ⏳" : (ICON[c] + " " + CAT[c]);
  show(`<div class="card"><h2>${heading}</h2>
  ${c === "r" ? "<div>اقرأ النص قبل انتهاء الوقت، ثم أجب عن الأسئلة.</div>" : `<div>اختر مهارة، اقرأ شرحها القصير، ثم انطلق في التحدي! 🎯</div>`}
  <div class="grid">
  ${L.map((s, i) => {
    const done = s.t in me.best ? me.best[s.t] : null;
    const full = done !== null && done >= s.q.length * 10;
    return `<button class="tile ${colorClass} tilt skill-btn ${full ? "full" : ""}" data-i="${i}">${s.t}
      <small>${done !== null ? "أفضل نتيجة: " + done / 10 + " من " + s.q.length : (c === "r" ? s.sec + " ثانية" : s.q.length + " أسئلة")}</small>
      ${done !== null ? `<span class="best-chip">${full ? "⭐ أتقنها!" : "💎 " + done + " جوهرة"}</span>` : ""}
    </button>`;
  }).join("")}
  </div></div>`);
  app.querySelectorAll("[data-i]").forEach(b => b.onclick = () => c === "r" ? ready(L[b.dataset.i]) : intro(L[b.dataset.i]));
}

/* ---------- شرح المهارة قبل التحدي ---------- */
function intro(s) {
  show(`<div class="card"><h2>${s.t}</h2><div class="text">${s.r}</div>
  <div class="row">
    <button class="p" id="go">🚀 ابدأ التحدي</button>
    <button class="s" id="bk">رجوع</button>
    <button class="s say" id="sy">🔊 استمع</button>
  </div></div>`);
  on("go", () => quiz(s.t, s.q.map(q => ({ q, r: s.r })), () => cat(s.c)));
  on("bk", () => cat(s.c));
  on("sy", () => speakOrToast(s.r, 0.85));
}

/* ---------- مغامرة مختلطة ---------- */
function mixed() {
  const all = [];
  for (const c of ["g", "l", "w"]) for (const s of skills(c)) for (const q of s.q) all.push({ q, r: s.r, t: s.t });
  quiz("مغامرة مختلطة", shuffle(all).slice(0, 10), home);
}

/* ---------- سباق القراءة ---------- */
function ready(s) {
  show(`<div class="card"><h2>${s.t}</h2>
  <div>الوقت ${s.sec} ثانية. اضغط «ابدأ القراءة» عندما تكون ${f("جاهزًا", "جاهزة")}.</div>
  <div class="row"><button class="p" id="go">📖 ابدأ القراءة</button><button class="s" id="bk">رجوع</button></div></div>`);
  on("bk", () => cat("r"));
  if (window.KVoice) KVoice.playClip("reading-intro",
    "وقت القراءة! اقرأ النص بهدوء وتركيز، وعندما تنتهي اضغط زر أنهيت القراءة.");
  on("go", () => {
    let left = s.sec;
    const next = () => quiz(s.t, s.q.map(q => ({ q, r: "", text: s.r })), () => cat("r"));
    show(`<div class="card"><div class="time" id="tm">⏰ ${left} ثانية</div>
    <div class="bar" id="barWrap"><i id="br" style="width:100%"></i></div>
    <div class="text">${s.r}</div>
    <div class="row end"><button class="p" id="dn">✅ أنهيت القراءة</button></div></div>`);
    on("dn", next);
    timer = setInterval(() => {
      left--;
      if (left <= 0) return next();
      const tm = document.getElementById("tm"), br = document.getElementById("br");
      if (tm) { tm.textContent = "⏰ " + left + " ثانية"; tm.classList.toggle("urgent", left <= 10); }
      if (br) br.style.width = left / s.sec * 100 + "%";
      const bw = document.getElementById("barWrap");
      if (bw) bw.classList.toggle("low", left <= 10);
    }, 1000);
  });
}

/* ---------- محرك الاختبار (نفس منطق الأصل) ---------- */
function quiz(title, items, back) {
  const Q = shuffle(items);
  let i = 0, ok = 0;
  const LETTERS = ["أ", "ب", "ج"];
  (function ask() {
    if (i >= Q.length) return done();
    const it = Q[i], right = it.q[1], o = shuffle(it.q.slice(1));
    show(`<div class="card"><h2>${title}</h2>
    <div>السؤال ${i + 1} من ${Q.length}</div>
    <div class="bar"><i style="width:${(i + 1) / Q.length * 100}%"></i></div>
    <div class="q">${it.q[0]} <button class="s say" id="sy" aria-label="استمع إلى السؤال">🔊 استمع</button></div>
    <div class="opts">${o.map((x, j) => `<button class="opt" data-j="${j}"><span class="letter">${LETTERS[j]}</span><span>${x}</span></button>`).join("")}</div>
    <div id="fb" aria-live="polite"></div></div>`);
    on("sy", () => speakOrToast(it.q[0] + " " + o.join("، "), 0.9));
    app.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      const good = o[b.dataset.j] === right;
      if (good) { ok++; confetti.burst(b); if (window.KVoice) KVoice.praise(); }
      else if (window.KVoice) KVoice.pop(300);
      app.querySelectorAll(".opt").forEach(z => {
        z.disabled = true;
        if (o[z.dataset.j] === right) { z.classList.add("ok"); z.lastElementChild.append(" ✓"); }
      });
      if (!good) { b.classList.add("no"); b.lastElementChild.append(" ✗"); }
      const fb = document.getElementById("fb");
      fb.innerHTML = `<div class="fb">${good ? f("أحسنتَ! ⭐", "أحسنتِ! ⭐") : `محاولة جميلة! الإجابة الصحيحة: ${right}` +
        (it.r ? `<br>تذكّر: ${it.r}` : it.text ? `<br>ارجع إلى النص: ${it.text}` : "")}</div>
        <div class="row end"><button class="p" id="nx">${i + 1 < Q.length ? "التالي ←" : "🏆 النتيجة"}</button></div>`;
      on("nx", () => { i++; ask(); });
      const nx = document.getElementById("nx");
      if (nx) { nx.focus({ preventScroll: true }); nx.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); }
    });
  })();

  function done() {
    const p = ok * 10, old = me.best[title] || 0;
    me.best[title] = Math.max(old, p);
    save();
    const sk = BANK.find(s => s.t === title);
    if (cloudOn()) KDB.saveResult(me, title, p, ok, Q.length, sk ? sk.c : "x", title === "مغامرة مختلطة", save);
    const allRight = ok === Q.length, half = ok * 2 >= Q.length;
    const headline = allRight ? "رائع! إجاباتك كلها صحيحة 💎"
      : half ? f("أحسنتَ! 🌟", "أحسنتِ! 🌟")
      : "محاولة جميلة، " + f("حاول", "حاولي") + " مرة أخرى 🌱";
    show(`<div class="card result-hero">
      <span class="result-gem">${allRight ? "🏆" : half ? "💎" : "🌱"}</span>
      <h2>${headline}</h2>
      <div class="score-big">الإجابات الصحيحة: ${ok} من ${Q.length}</div>
      <div>رصيد التحدي: ${pts(p)}</div>
      <div class="note">تُحسب أفضل نتيجة لك في كل تحدٍّ.</div>
      <div class="row" style="justify-content:center">
        <button class="p" id="ag">🔁 إعادة التحدي</button>
        <button class="s" id="bk">العودة للكنوز</button>
      </div></div>`);
    on("ag", () => title === "مغامرة مختلطة" ? mixed() : quiz(title, items, back));
    on("bk", back);
    if (window.KVoice) {
      if (allRight) { confetti.rain(); KVoice.playClip("celebrate", "رائع رائع! كل إجاباتك صحيحة! أنت نجم من نجوم كنوز لغتي!"); }
      else if (half) KVoice.praise();
      else KVoice.playClip("try-again", "محاولة جميلة! لا بأس أبداً. انظر إلى التلميح وحاول مرة أخرى. التعلم رحلة ممتعة!");
    }
  }
}

/* ---------- إنجازاتي + تصدير/استيراد التقدم ---------- */
function mine() {
  const r = Object.entries(me.best);
  show(`<div class="card"><h2>⭐ إنجازاتي</h2>
  <div class="gems-count">💎 مجموع جواهرك: ${total(me)}</div>
  ${r.length ? `<table><thead><tr><th>التحدي</th><th>أفضل نتيجة</th></tr></thead><tbody>
    ${r.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${pts(v)}</td></tr>`).join("")}</tbody></table>`
    : "<p>لا توجد نتائج بعد. ابدأ أول تحدٍّ!</p>"}
  <div class="row noprint">
    <button class="s small-btn" id="exp">⬇️ تصدير تقدمي (نسخة احتياطية)</button>
    <button class="s small-btn" id="imp">⬆️ استيراد تقدمي</button>
    <input type="file" id="impFile" accept="application/json,.json" hidden>
  </div>
  <p class="note noprint">النسخة الاحتياطية تحمي نتائجك عند تغيير الجهاز أو المتصفح، ويمكن استيرادها هنا لاحقاً.</p>
  </div>`);

  on("exp", () => {
    const blob = new Blob([JSON.stringify({ app: "konooz-lughati", version: 2, exportedAt: new Date().toISOString(), players: mem.players }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "konooz-progress.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast("✅ حُفظت نسخة من تقدمك بنجاح");
  });
  on("imp", () => document.getElementById("impFile").click());
  const fileInput = document.getElementById("impFile");
  if (fileInput) fileInput.onchange = () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const incoming = data && data.players ? data.players : null;
        if (!incoming || typeof incoming !== "object") throw new Error("bad-format");
        let merged = 0;
        for (const [k, p] of Object.entries(incoming)) {
          if (!p || typeof p.name !== "string" || ![1, 2, 3].includes(+p.grade) || !p.best || typeof p.best !== "object") continue;
          const cur = mem.players[k] || { name: p.name, grade: +p.grade, best: {}, sex: p.sex };
          mem.players[k] = cur;
          for (const [t, v] of Object.entries(p.best)) {
            if (typeof v === "number" && v > (cur.best[t] || 0)) cur.best[t] = v;
          }
          merged++;
        }
        if (!merged) throw new Error("empty");
        save();
        if (cloudOn()) for (const p of Object.values(mem.players)) KDB.syncPlayer(p, save);
        toast("🎉 تم استيراد تقدمك بنجاح");
        mine();
      } catch (e) {
        toast("⚠️ هذا الملف ليس نسخة تقدم صالحة من كنوز لغتي");
      }
    };
    reader.readAsText(file);
  };
}

/* ---------- لوحة الشرف (محلية، أو سحابية عند تفعيل Supabase) ---------- */
function board() {
  const myToken = ++boardToken;
  show(`<div class="card"><h2>لوحة الشرف 🏆</h2><p class="note">جارٍ تحميل أبطال الصف ${GR[me.grade]}… ⏳</p></div>`);
  const localRows = () => Object.values(mem.players)
    .filter(p => p.grade === me.grade && total(p) > 0)
    .sort((a, b) => total(b) - total(a)).slice(0, 10)
    .map(p => ({ name: p.name, total: total(p) }));
  const render = (rows, source) => {
    if (myToken !== boardToken) return; /* غادر المستخدم الصفحة */
    const medals = ["🥇", "🥈", "🥉"];
    const note = source === "cloud"
      ? `الصف ${GR[me.grade]} — نتائج السحابة ☁️`
      : `الصف ${GR[me.grade]} — نتائج هذا الجهاز فقط`;
    let body;
    if (!rows.length) {
      body = "<p>لا توجد نتائج بعد. كن أول الفائزين!</p>";
    } else if (rows.length >= 3) {
      const [a, b, c] = rows;
      body = `<div class="podium">
          <div class="pod p2 tilt"><span class="medal">🥈</span><span class="pname">${esc(b.name)}</span>${pts(b.total)}</div>
          <div class="pod p1 tilt"><span class="medal">🥇</span><span class="pname">${esc(a.name)}</span>${pts(a.total)}</div>
          <div class="pod p3 tilt"><span class="medal">🥉</span><span class="pname">${esc(c.name)}</span>${pts(c.total)}</div>
        </div><div class="podium-base"></div>
        ${rows.length > 3 ? `<table><tbody>${rows.slice(3).map((p, i) =>
          `<tr><td>${i + 4}</td><td>${esc(p.name)}</td><td>${pts(p.total)}</td></tr>`).join("")}</tbody></table>` : ""}`;
    } else {
      body = `<table><tbody>${rows.map((p, i) =>
        `<tr><td>${medals[i] || i + 1}</td><td>${esc(p.name)}</td><td>${pts(p.total)}</td></tr>`).join("")}</tbody></table>`;
    }
    show(`<div class="card"><h2>لوحة الشرف 🏆</h2><div class="note">${note}</div>${body}</div>`);
  };
  if (cloudOn()) {
    KDB.fetchBoard(me.grade).then(rows => render(rows && rows.length ? rows : localRows(), rows && rows.length ? "cloud" : "local"));
  } else {
    render(localRows(), "local");
  }
}

/* ---------- شهادة الإنجاز ---------- */
function cert() {
  const t = total(me);
  if (t < CERT_MIN) {
    return show(`<div class="card"><h2>شهادة الإنجاز 📜</h2>
    <img class="side-img" src="${TREASURE_IMG}" alt="صندوق كنز الجواهر">
    <div>اجمع ${pts(CERT_MIN)} لتحصل على شهادتك. رصيدك الآن: ${t}</div>
    <div class="bar" style="margin-top:14px"><i style="width:${t / CERT_MIN * 100}%"></i></div>
    <p class="note">بقي لك ${pts(CERT_MIN - t)}… هيّا يا بطل الكنوز! 💪</p></div>`);
  }
  show(`<div class="cert">
    <img class="cert-img" src="${TREASURE_IMG}" alt="صندوق كنز الجواهر">
    <div>مدرسة الرابعة عشر للطفولة المبكرة</div><h2>شهادة إنجاز</h2><div>كنوز لغتي</div>
    <p>تُمنح هذه الشهادة ${f("للطالب", "للطالبة")}</p><div class="nm">${esc(me.name)}</div>
    <p>${f("لمشاركته المتميزة", "لمشاركتها المتميزة")} في التحديات اللغوية للصف ${GR[me.grade]}، وتحقيق ${pts(t)}.</p>
    <div class="sign"><div>المعلمة<br>أحلام حنتور</div><div>مديرة المدرسة<br>وضحى ال دويس</div></div></div>
    <div class="row noprint" style="justify-content:center"><button class="p" id="pr">🖨️ طباعة الشهادة</button></div>`);
  on("pr", () => print());
  confetti.rain();
  if (window.KVoice) KVoice.playClip("certificate",
    "مبروك! جمعت مئة جوهرة أو أكثر وفزت بشهادة الإنجاز. أنا فخورة بك جداً يا نجم الكنوز!");
}

/* ---------- ركن المعلمة: بوابة وبنك أسئلة ---------- */
function teacher() {
  show(`<div class="card tilt"><h2>👩‍🏫 ركن المعلمة</h2>
  <img class="side-img" src="${TEACHER_IMG}" alt="المعلمة أحلام">
  <form id="tf">
    <label for="a">للكبار فقط: كم ناتج 7 × 8؟</label>
    <input id="a" inputmode="numeric" autocomplete="off">
    <div id="terr"></div>
    <div class="row"><button class="p" type="submit">دخول</button><button type="button" class="s" id="bk">رجوع</button></div>
  </form></div>`, false);
  on("bk", () => me ? home() : start());
  document.getElementById("tf").onsubmit = e => {
    e.preventDefault();
    const v = document.getElementById("a").value.trim();
    if (v === "56" || v === "٥٦") { bank(); return; }
    const err = document.getElementById("terr");
    if (err) err.innerHTML = '<div class="err shake">الإجابة غير صحيحة، حاولي مرة أخرى 🔒</div>';
    document.getElementById("a").focus();
  };
}

function bank() {
  const skillsCount = BANK.filter(s => s.c !== "r").length;
  const textsCount = BANK.filter(s => s.c === "r").length;
  const qCount = BANK.reduce((a, s) => a + s.q.length, 0);
  show(`<div class="card bank"><h2>📚 بنك الأسئلة</h2>
  <div>${skillsCount} مهارة، و${textsCount} نصوص، و${qCount} سؤالًا. الإجابة الصحيحة باللون الأخضر.</div>
  <div class="note">توزيع المهارات على الصفوف مقترح، ويُراجع على المنهج قبل الاعتماد.</div>
  <div class="row noprint"><button class="p" id="pr">🖨️ طباعة</button><button class="s" id="bk">رجوع</button></div>
  ${BANK.map(s => `<section><h3>${s.t}</h3><div class="note" style="margin:0">من الصف ${GR[s.g]}</div><div>${s.r}</div>
    <ol>${s.q.map(q => `<li>${q[0]}<br><b>✓ ${q[1]}</b> &nbsp;◦&nbsp; ${q[2]} &nbsp;◦&nbsp; ${q[3]}</li>`).join("")}</ol></section>`).join("")}
  </div>`, false);
  on("pr", () => print());
  on("bk", () => me ? home() : start());
}

/* ---------- التهيئة ---------- */
if (!BANK.length) {
  show('<div class="card"><h2>تعذّر تحميل بنك الأسئلة</h2><p>تأكد من وجود ملف js/bank-data.js بجوار الصفحة، ثم حدّث الصفحة.</p></div>', false);
} else {
  on("tc", teacher);
  const soundBtn = document.getElementById("soundToggle");
  if (window.KVoice && soundBtn) {
    KVoice.setMuted(KVoice.isMuted());
    soundBtn.onclick = () => {
      const nowMuted = KVoice.setMuted(!KVoice.isMuted());
      toast(nowMuted ? "🔇 تم كتم صوت المعلمة" : "🔊 صوت المعلمة يعمل الآن");
      if (!nowMuted) KVoice.praise();
    };
  }
  document.addEventListener("click", e => {
    const btn = e.target && e.target.closest ? e.target.closest("button") : null;
    if (btn && window.KVoice && !btn.classList.contains("opt") && !btn.classList.contains("panel3d") && !btn.classList.contains("letter-bubble")) KVoice.pop(500);
  });
  start();
}
