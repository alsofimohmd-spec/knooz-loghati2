-- =====================================================================
-- كنوز لغتي — مخطط قاعدة بيانات Supabase (الخطة المجانية كافية تماماً)
-- التشغيل: Supabase Dashboard ← SQL Editor ← الصق هذا الملف ← Run
-- يعكس بنية النسخة الأصلية حرفياً:
--   players:     grade|name (مفتاح اللاعب الأصلي) ← unique(grade, name)
--   best:        { [عنوان التحدي]: نقاط }         ← جدول player_best
--   BANK:        c/g/t/r/sec + q[][4]               ← skills + questions
-- أي حذف/إعادة تشغيل آمن: كل شيء CREATE ... IF NOT EXISTS.
-- =====================================================================

create extension if not exists pgcrypto;

-- اللاعبون (الأسماء مستعارة فقط — الاسم الأول أو المستعار كما في الأصل)
create table if not exists public.players (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  grade      int  not null check (grade between 1 and 3),
  sex        text not null default 'm' check (sex in ('m','f')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (grade, name)                     -- ← نفس مفتاح "grade|name" الأصلي
);

-- مهارات ونصوص بنك الأسئلة (30 مهارة + 7 نصوص قراءة)
create table if not exists public.skills (
  id              uuid primary key default gen_random_uuid(),
  category        text not null check (category in ('g','l','w','r')),
  assigned_grade  int  not null check (assigned_grade between 1 and 3), -- الصف المخصص حصرياً لهذه المادة (لا تداخل بين المراحل)
  title           text not null unique,   -- ← t في الأصل، وهو مفتاح best
  rule_text       text not null,          -- ← r (الشرح أو نص القراءة)
  reading_seconds int,                    -- ← sec (نصوص القراءة فقط)
  created_at      timestamptz not null default now()
);

-- أسئلة كل مهارة: [السؤال، الصحيحة، خطأ1، خطأ2] ← q[0..3] في الأصل
create table if not exists public.questions (
  id             uuid primary key default gen_random_uuid(),
  skill_id       uuid not null references public.skills(id) on delete cascade,
  position       int  not null,
  question_text  text not null,
  correct_answer text not null,
  wrong_answer_1 text not null,
  wrong_answer_2 text not null,
  unique (skill_id, position)
);

-- أفضل نتيجة لكل لاعب في كل تحدٍّ (تعادل best[title] الأصلية)
create table if not exists public.player_best (
  player_id   uuid not null references public.players(id) on delete cascade,
  skill_title text not null,
  best_points int  not null default 0 check (best_points >= 0),
  updated_at  timestamptz not null default now(),
  primary key (player_id, skill_title)
);

-- سجل كل محاولة (جديد اختيارياً: يسمح بتقارير المعلمة مستقبلاً)
create table if not exists public.attempts (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players(id) on delete cascade,
  skill_title   text not null,
  category      text,
  correct_count int  not null check (correct_count >= 0),
  total_count   int  not null check (total_count > 0),
  points        int  not null check (points >= 0),
  is_mixed      boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists idx_questions_skill   on public.questions(skill_id);
create index if not exists idx_attempts_player   on public.attempts(player_id, created_at desc);
create index if not exists idx_skills_category   on public.skills(category, assigned_grade);

-- لوحة الشرف: مجموع أفضل النقاط لكل لاعب حسب الصف (تستخدمها الواجهة)
create or replace view public.leaderboard as
select p.grade, p.name, coalesce(sum(pb.best_points), 0)::int as total_points
from public.players p
left join public.player_best pb on pb.player_id = p.id
group by p.grade, p.name;

-- ---------------------------------------------------------------------
-- الأمان: RLS مفعّل دائماً. السياسات الحالية «خفيفة» تناسب نموذجاً
-- مدرسياً بلا حسابات (بيانات مستعارة منخفضة الحساسية)، ويُفضّل لاحقاً
-- تشديدها بحسابات Supabase Auth للمعلمة. لا تنشر مفتاح service_role أبداً.
-- ---------------------------------------------------------------------
alter table public.players     enable row level security;
alter table public.skills      enable row level security;
alter table public.questions   enable row level security;
alter table public.player_best enable row level security;
alter table public.attempts    enable row level security;

drop policy if exists "anon read players"   on public.players;
drop policy if exists "anon write players"  on public.players;
drop policy if exists "anon read skills"    on public.skills;
drop policy if exists "anon read questions" on public.questions;
drop policy if exists "anon read best"      on public.player_best;
drop policy if exists "anon write best"     on public.player_best;
drop policy if exists "anon read attempts"  on public.attempts;
drop policy if exists "anon write attempts" on public.attempts;

create policy "anon read players"   on public.players     for select to anon using (true);
create policy "anon write players"  on public.players     for insert to anon with check (true);
create policy "anon write players"  on public.players     for update to anon using (true) with check (true);
create policy "anon read skills"    on public.skills      for select to anon using (true);
create policy "anon read questions" on public.questions   for select to anon using (true);
create policy "anon read best"      on public.player_best for select to anon using (true);
create policy "anon write best"     on public.player_best for insert to anon with check (true);
create policy "anon write best"     on public.player_best for update to anon using (true) with check (true);
create policy "anon read attempts"  on public.attempts    for select to anon using (true);
create policy "anon write attempts" on public.attempts    for insert to anon with check (true);

grant select, insert, update on public.players, public.player_best to anon;
grant select on public.skills, public.questions, public.leaderboard to anon;
grant select, insert on public.attempts to anon;
