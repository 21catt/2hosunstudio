-- 비가입자가 지나간 길목 — 관리자 홈의 「비가입자 길목」 (2027-01-01)
--   · guest_steps        : 한 사람이 하루에 지난 길목 한 곳 = 한 줄(같은 길목을 여러 번 눌러도 한 줄).
--                          visitor_id 는 guest_visits 와 같은 브라우저 임의 번호 — IP·이름·기기 정보는 저장하지 않는다.
--                          step = 길목 이름(lib/guestSteps.js 의 목록만 받는다) · detail = 무엇을 골랐는지(수업 이름 등, 없으면 빈 글자).
--   · guest_step_stats() : 길목별 인원 · 고른 것별 인원 · 최근 방문자가 지나간 순서를 한 번에 센다.
-- 읽기·쓰기 모두 서버(서비스 키)만 — 브라우저용 정책은 일부러 만들지 않았다.
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.
-- (실행 전에도 앱은 그대로 동작합니다. 기록은 실행한 뒤부터 쌓입니다.)

create table if not exists public.guest_steps (
  day         date not null,
  visitor_id  uuid not null,
  step        text not null,
  detail      text not null default '',
  at          timestamptz not null default now(),
  primary key (day, visitor_id, step, detail)
);
create index if not exists guest_steps_visitor_at on public.guest_steps (visitor_id, at);

alter table public.guest_steps enable row level security;
revoke all on public.guest_steps from anon, authenticated;
grant select, insert, delete on public.guest_steps to service_role;

create or replace function public.guest_step_stats(p_from date, p_recent int default 12)
returns json
language sql
stable
set search_path = public
as $$
  select json_build_object(
    'visitors', (select count(distinct visitor_id) from guest_steps where day >= p_from),
    'since',    (select min(day) from guest_steps),
    'steps',    (select coalesce(json_agg(json_build_object('step', s.step, 'people', s.people)), '[]'::json)
                 from (select step, count(distinct visitor_id) as people from guest_steps
                       where day >= p_from group by step) s),
    'details',  (select coalesce(json_agg(json_build_object('step', d.step, 'detail', d.detail, 'people', d.people)), '[]'::json)
                 from (select step, detail, count(distinct visitor_id) as people from guest_steps
                       where day >= p_from and detail <> '' group by step, detail) d),
    'recent',   (select coalesce(json_agg(json_build_object('day', r.day, 'path', r.path) order by r.last_at desc), '[]'::json)
                 from (select g.day, max(g.at) as last_at,
                              json_agg(json_build_object('step', g.step, 'detail', g.detail) order by g.at) as path
                       from guest_steps g
                       where g.day >= p_from
                       group by g.day, g.visitor_id
                       order by max(g.at) desc
                       limit p_recent) r)
  )
$$;

revoke all on function public.guest_step_stats(date, int) from public, anon, authenticated;
grant execute on function public.guest_step_stats(date, int) to service_role;
