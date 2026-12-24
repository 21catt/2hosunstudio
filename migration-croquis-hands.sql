-- 온라인 크로키 — 손들기와 발언.
--   · croquis_hands : 수업 중 손을 든 사람. 선생님이 허락하면 state 가 speaking 이 되고, 그 한 사람만 마이크로 말한다.
--     관리자만 읽고 쓴다(RLS). 수강생은 서버를 거쳐서만 손을 들고 내린다.
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.

create table if not exists public.croquis_hands (
  id text primary key,                       -- 신청 id, 체험 방송 손님은 t-로 시작
  name text not null,
  state text not null default 'raised' check (state in ('raised', 'speaking')),
  pub_session text,                          -- 말하는 사람의 음성 세션(Cloudflare Realtime)
  created_at timestamptz not null default now()
);
alter table public.croquis_hands enable row level security;
drop policy if exists "croquis_hands admin all" on public.croquis_hands;
create policy "croquis_hands admin all" on public.croquis_hands
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'croquis_hands') then
    alter publication supabase_realtime add table public.croquis_hands;
  end if;
end $$;

notify pgrst, 'reload schema';
