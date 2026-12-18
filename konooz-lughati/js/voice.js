/* voice.js — صوت المعلمة الشابة المرحة
   ---------------------------------------------------------------------
   طبقتان تعملان معاً:
   1) مقاطع صوتية مسجلة مسبقاً بصوت معلمة عربية شابة مرحة
      (assets/audio/*.mp3) للترحيب والتشجيع والاحتفال.
   2) نطق حيّ عبر Web Speech API بأفضل صوت عربي متاح على جهاز
      الطفل/الطالبة (أولوية ar-SA ثم الأصوات النسائية الناعمة)،
      يُستعمل لقراءة أي سؤال أو شرح يظهر ديناميكياً.
   زر كتم الصوت يحفظ التفضيل في localStorage منفصلاً، ولا يمس بيانات اللعب.
===================================================================== */
(function () {
  "use strict";
  const MUTE_KEY = "konooz-voice-muted";
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) {}

  const synth = window.speechSynthesis || null;
  let currentAudio = null;
  let praiseFlip = false;

  function isMuted() { return muted; }

  function setMuted(v) {
    muted = Boolean(v);
    try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch (e) {}
    if (muted) stopAll();
    document.querySelectorAll("[data-sound-toggle]").forEach(b => {
      b.textContent = muted ? "🔇 صوت المعلمة: صامت" : "🔊 صوت المعلمة: يعمل";
      b.setAttribute("aria-pressed", String(muted));
    });
    return muted;
  }

  function stopAll() {
    if (synth) synth.cancel();
    if (currentAudio) {
      try { currentAudio.pause(); } catch (e) {}
      currentAudio = null;
    }
  }

  /* اختيار أفضل صوت عربي: ar-SA أولاً، ثم النسائي الناعم، ثم المحلي */
  function bestVoice() {
    if (!synth) return null;
    const voices = synth.getVoices().filter(v => /^ar/i.test(v.lang || ""));
    if (!voices.length) return null;
    const femaleHint = /female|salma|layla|amina|husna|maryam|ahlam|sara|woman|ليلى|أحلام|سارة|مريم|سلمى/i;
    voices.sort((a, b) => score(b) - score(a));
    return voices[0];
    function score(v) {
      let s = 0;
      const lang = (v.lang || "").toLowerCase();
      if (lang === "ar-sa") s += 100;
      else if (lang.indexOf("ar") === 0) s += 50;
      if (femaleHint.test(v.name || "")) s += 30;
      if (v.localService) s += 10;
      if (v.default) s += 5;
      return s;
    }
  }

  /* نطق حيّ مرح: نبرة أعلى قليلاً وإيقاع مناسب لقرّاء الصفوف الأولى */
  function say(text, rate) {
    if (muted || !text) return false;
    stopAudioOnly();
    const v = bestVoice();
    if (!v || !synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/_+/g, "، "));
    u.voice = v;
    u.lang = v.lang;
    u.rate = rate || 0.92;
    u.pitch = 1.15;
    synth.speak(u);
    return true;
  }

  function stopAudioOnly() {
    if (currentAudio) {
      try { currentAudio.pause(); } catch (e) {}
      currentAudio = null;
    }
  }

  /* تشغيل مقطع مسجل، وعند غيابه/فشله السقوط اللطيف إلى النطق الحي */
  function playClip(name, fallbackText) {
    if (muted || !name) return false;
    if (synth) synth.cancel();
    stopAudioOnly();
    const audio = new Audio("assets/audio/" + name + ".mp3");
    currentAudio = audio;
    audio.addEventListener("error", () => {
      if (currentAudio === audio) currentAudio = null;
      if (fallbackText) say(fallbackText);
    }, { once: true });
    const p = audio.play();
    if (p && p.catch) p.catch(() => { if (fallbackText) say(fallbackText); });
    return true;
  }

  /* تشجيع متناوب بين مقطعين مسجلين */
  function praise() {
    praiseFlip = !praiseFlip;
    return playClip(praiseFlip ? "praise-2" : "praise-1",
      praiseFlip ? "ممتاز! عقلك يلمع مثل الجواهر. واصل التميز!"
                 : "أحسنت! إجابة رائعة وذكية! تستاهل جوهرة ذهبية!");
  }

  /* صوت نقر خفيف مولَّد لحظياً (Web Audio) لتفاعلية الأزرار — بلا ملفات */
  let audioCtx = null;
  function pop(freq) {
    if (muted) return false;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime, f0 = freq || 620;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.055, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.18);
      return true;
    } catch (e) { return false; }
  }

  /* إتاحة الأصوات غير المتزامنة (Chrome يحمّلها بعد لحظة) */
  if (synth) {
    synth.onvoiceschanged = () => { /* bestVoice() تُحسب عند كل نطق */ };
    if (!synth.getVoices().length && synth.getVoices) { try { synth.getVoices(); } catch (e) {} }
  }

  window.KVoice = { say, playClip, praise, pop, stopAll, isMuted, setMuted, hasVoice: () => Boolean(bestVoice()) };
})();
