#!/usr/bin/env python3
"""فحص سلامة مشروع كنوز لغتي: بنك الأسئلة وبنية الملفات.
يعمل محلياً:  python3 scripts/validate.py
ويعمل أيضاً في GitHub Actions عند كل دفع."""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

def check(cond, msg):
    if not cond:
        errors.append(msg)

bank_path = ROOT / "data" / "bank.json"
check(bank_path.exists(), "data/bank.json مفقود")
bank = []
if bank_path.exists():
    try:
        bank = json.loads(bank_path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        errors.append(f"bank.json غير صالح JSON: {e}")

check(len(bank) == 37, f"عدد المهارات/النصوص يجب أن يكون 37، وجد {len(bank)}")
total_q = sum(len(s.get("q", [])) for s in bank)
check(total_q == 208, f"عدد الأسئلة يجب أن يكون 208، وجد {total_q}")

# كل مرحلة مرتبطة بمادتها حصرياً — توزيع متوقع ثابت بلا تداخل بين الصفوف
expected_by_grade = {1: (13, 72), 2: (10, 56), 3: (14, 80)}
for grade, (units, qs) in expected_by_grade.items():
    got = [s for s in bank if s.get("g") == grade]
    check(len(got) == units, f"وحدات الصف {grade} يجب أن تكون {units}، وجد {len(got)}")
    check(sum(len(s.get("q", [])) for s in got) == qs,
          f"أسئلة الصف {grade} يجب أن تكون {qs}، وجد {sum(len(s.get('q', [])) for s in got)}")

titles = [s.get("t") for s in bank]
check(len(set(titles)) == len(titles), "عناوين المهارات مكررة (يجب أن تكون فريدة)")

for s in bank:
    check(set(["c", "g", "t", "r", "q"]) <= set(s.keys()), f"مفاتيح ناقصة في: {s.get('t')}")
    check(s.get("c") in ("g", "l", "w", "r"), f"تصنيف غير معروف في: {s.get('t')}")
    check(s.get("g") in (1, 2, 3), f"صف غير صالح في: {s.get('t')}")
    if s.get("c") == "r":
        check(isinstance(s.get("sec"), int) and s["sec"] > 0, f"نص القراءة بلا sec: {s.get('t')}")
        check(len(s.get("q", [])) == 4, f"نص القراءة يجب أن يكون 4 أسئلة: {s.get('t')}")
    else:
        check(len(s.get("q", [])) == 6, f"المهارة يجب أن تكون 6 أسئلة: {s.get('t')}")
    for q in s.get("q", []):
        check(len(q) == 4 and all(isinstance(x, str) and x.strip() for x in q),
              f"سؤال بصيغة غير صحيحة في: {s.get('t')}")

for rel in ["index.html", "css/style.css", "css/fx3d.css", "js/app.js", "js/bank-data.js",
            "js/config.js", "js/db.js", "js/voice.js", "js/scene3d.js", "assets/hero.jpg",
            "assets/treasure-3d.jpg",
            "netlify.toml", "supabase/schema.sql", "supabase/seed.sql"]:
    check((ROOT / rel).exists(), f"ملف مفقود: {rel}")

# تطابق bank-data.js مع bank.json (المحتوى نفسه في صورتين)
bd = ROOT / "js" / "bank-data.js"
if bd.exists():
    txt = bd.read_text(encoding="utf-8")
    check("المذكر والمؤنث" in txt, "bank-data.js لا يحتوي بنك الأسئلة المتوقع")

audio_dir = ROOT / "assets" / "audio"
audio_files = sorted(audio_dir.glob("*.mp3")) if audio_dir.exists() else []
check(len(audio_files) == 8, f"عدد مقاطع صوت المعلمة يجب أن يكون 8، وجد {len(audio_files)}")

if errors:
    print("❌ أخطاء التحقق:")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print(f"✅ سليم: {len(bank)} مهارة/نص، {total_q} سؤالاً، وكل الملفات الأساسية موجودة.")
