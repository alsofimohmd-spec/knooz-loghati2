/* db.js — طبقة البيانات: محلية أولاً (Local-First) + مزامنة Supabase اختيارية
   ---------------------------------------------------------------------
   * التخزين المحلي يبقى هو الأساس بالضبط كما في النسخة الأصلية:
   * المفتاح "konooz-lughati-v2" وبنية {players:{ "grade|name": {...} }}.
     لذلك بيانات الطلاب الحاليين على نفس المتصفح لا تُفقد عند الترقية.
   * إذا تم ضبط Supabase في config.js تُزامَن النتائج سحابياً عبر REST
     (PostgREST) دون أي مكتبة خارجية، وأي فشل في الشبكة لا يعطّل اللعب أبداً.
===================================================================== */
(function () {
  "use strict";
  const cfg = window.KONOOZ_CONFIG || {};
  const url = String(cfg.supabaseUrl || "").trim().replace(/\/+$/, "");
  const key = String(cfg.supabaseAnonKey || "").trim();
  const configured = () => Boolean(url && key);

  async function request(path, options) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(url + "/rest/v1/" + path, {
        ...options,
        signal: ctrl.signal,
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          ...((options && options.headers) || {})
        }
      });
      if (!res.ok) throw new Error("Supabase HTTP " + res.status);
      const txt = await res.text();
      return txt ? JSON.parse(txt) : [];
    } finally {
      clearTimeout(t);
    }
  }

  /* إنشاء/تحديث اللاعب سحابياً وإرجاع معرّفه (uuid). يُحفظ المعرف
     داخل سجل اللاعب المحلي نفسه (cloud_id) دون كسر أي بنية قائمة. */
  async function syncPlayer(player, onSaved) {
    if (!configured() || !player) return null;
    try {
      const rows = await request("players?on_conflict=grade,name", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify({ name: player.name, grade: player.grade, sex: player.sex || "m" })
      });
      if (rows && rows[0] && rows[0].id) {
        player.cloud_id = rows[0].id;
        if (onSaved) onSaved();
        return rows[0].id;
      }
    } catch (e) {
      console.warn("[KonoozDB] تعذّرت المزامنة السحابية، نكمل محلياً:", e.message);
    }
    return null;
  }

  /* حفظ نتيجة محاولة: تحديث أفضل نتيجة (لا تنخفض أبداً) + سجل محاولة.
     كل الأخطاء تُبتلع عمداً — السحابة إضافة، وليست شرطاً للعب. */
  async function saveResult(player, title, points, correct, total, category, isMixed, onSaved) {
    if (!configured() || !player) return false;
    try {
      if (!player.cloud_id) await syncPlayer(player, onSaved);
      if (!player.cloud_id) return false;

      const existing = await request(
        "player_best?select=best_points&player_id=eq." + encodeURIComponent(player.cloud_id) +
        "&skill_title=eq." + encodeURIComponent(title)
      );
      const prev = existing && existing[0] ? Number(existing[0].best_points) || 0 : 0;
      const best = Math.max(prev, points);

      await request("player_best?on_conflict=player_id,skill_title", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ player_id: player.cloud_id, skill_title: title, best_points: best })
      });
      await request("attempts", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          player_id: player.cloud_id,
          skill_title: title,
          category: category || null,
          correct_count: correct,
          total_count: total,
          points: points,
          is_mixed: Boolean(isMixed)
        })
      });
      return true;
    } catch (e) {
      console.warn("[KonoozDB] تعذّر حفظ النتيجة سحابياً:", e.message);
      return false;
    }
  }

  /* لوحة الشرف من السحابة (عرض leaderboard الجاهز في schema.sql) */
  async function fetchBoard(grade) {
    if (!configured()) return null;
    try {
      const rows = await request(
        "leaderboard?select=name,total_points&grade=eq." + encodeURIComponent(grade) +
        "&order=total_points.desc&limit=10"
      );
      return (rows || []).filter(r => Number(r.total_points) > 0)
        .map(r => ({ name: r.name, total: Number(r.total_points) || 0 }));
    } catch (e) {
      console.warn("[KonoozDB] تعذّر جلب لوحة الشرف السحابية:", e.message);
      return null;
    }
  }

  window.KDB = { configured, syncPlayer, saveResult, fetchBoard };
})();
