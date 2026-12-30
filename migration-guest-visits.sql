-- 비가입 방문자 수 — 관리자 홈의 「오늘 방문자 · 누적 방문자」 (2026-12-30)
--   · guest_visits    : 하루 한 사람 한 줄(day + visitor_id 가 기본키라 새로고침해도 늘지 않는다).
--                       visitor_id 는 브라우저가 만든 임의 번호 — IP·이름·기기 정보·본 페이지는 저장하지 않는다.
--   · visitor_stats() : 오늘·누적(중복 뺀 인원)·최근 며칠을 한 번에 센다.
-- 날짜(한국 시간)는 서버가 정해서 넣는다(lib/visit.js 의 kstDay).
-- 읽기·쓰기 모두 서버(서비스 키)만 — 브라우저용 정책은 일부러 만들지 않았다.
-- 숫자는 /api/admin/visitors 가 관리자인지 확인한 뒤 돌려준다.
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.
-- (실행 전에도 앱은 그대로 동작합니다. 집계는 실행한 뒤부터 시작됩니다.)

create table if not exists public.guest_visits (
  day         date not null,
  visitor_id  uuid not null,
  primary key (day, visitor_id)
);

alter table public.guest_visits enable row level security;
revoke all on public.guest_visits from anon, authenticated;
grant select, insert on public.guest_visits to service_role;

create or replace function public.visitor_stats(p_today date, p_days int default 7)
returns json
language sql
stable
set search_path = public
as $$
  select json_build_object(
    'today', (select count(*) from guest_visits where day = p_today),
    'total', (select count(distinct visitor_id) from guest_visits),
    'since', (select min(day) from guest_visits),
    'days',  (select coalesce(json_agg(json_build_object('day', d.day, 'count', d.cnt) order by d.day desc), '[]'::json)
              from (select day, count(*) as cnt from guest_visits
                    where day > p_today - p_days and day <= p_today
                    group by day) d)
  )
$$;

revoke all on function public.visitor_stats(date, int) from public, anon, authenticated;
grant execute on function public.visitor_stats(date, int) to service_role;

notify pgrst, 'reload schema';

-- 확인 — 처음 실행이면 {"today":0,"total":0,"since":null,"days":[]} 가 나오면 됩니다.
select public.visitor_stats((now() at time zone 'Asia/Seoul')::date) as 방문자;
