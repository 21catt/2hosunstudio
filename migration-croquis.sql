-- 온라인 인체 크로키(/croquis) — 비회원도 신청한다.
--   · croquis_requests : 들어온 신청. 이름·연락처가 있어 관리자만 읽고 고친다.
--                        신청은 서버(/api/croquis, 서비스 키)가 넣는다 — 브라우저에서 직접 쓰는 정책은 없다.
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.

create table if not exists public.croquis_requests (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  term        text not null default '2027-01',   -- 기수(시작 달)
  name        text not null,
  phone       text not null,                     -- 숫자만
  slot        text not null check (slot in ('fri_day', 'mon_evening')),
  amount      int  not null default 35000,
  status      text not null default 'pending' check (status in ('pending', 'confirmed', 'waiting', 'cancelled'))
);
-- 같은 기수에 같은 번호로 두 번 신청하지 못한다(취소한 신청은 빼고)
create unique index if not exists croquis_requests_phone_uq
  on public.croquis_requests (term, phone) where status <> 'cancelled';

alter table public.croquis_requests enable row level security;

drop policy if exists "croquis_requests admin all" on public.croquis_requests;
create policy "croquis_requests admin all" on public.croquis_requests
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';

select count(*) as 신청 from public.croquis_requests;
