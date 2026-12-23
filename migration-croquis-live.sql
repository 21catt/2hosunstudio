-- 온라인 크로키 — 페이지 그림(대표 그림·비포 애프터)과 수업 진행.
--   · croquis_page     : 신청 페이지에 보이는 그림(한 줄, id = 1). 누구나 읽고 관리자만 쓴다.
--   · croquis_live     : 수업 방송 상태. 영상 주소가 있어 관리자만 읽는다(수강생은 서버를 거쳐 받는다).
--   · croquis_messages : 수업 중 수강생이 보낸 말. 관리자만 읽고, 서버가 넣는다.
-- 그림 파일은 기존 공개 버킷 seat-photos 의 croquis/ 폴더에 올린다.
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.

create table if not exists public.croquis_page (
  id int primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,     -- { hero: url, pairs: [{ id, before, after, caption }] }
  updated_at timestamptz default now()
);
insert into public.croquis_page (id) values (1) on conflict (id) do nothing;
alter table public.croquis_page enable row level security;
drop policy if exists "croquis_page read" on public.croquis_page;
create policy "croquis_page read" on public.croquis_page for select using (true);
drop policy if exists "croquis_page admin write" on public.croquis_page;
create policy "croquis_page admin write" on public.croquis_page
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.croquis_live (
  id int primary key default 1 check (id = 1),
  is_open boolean not null default false,
  session int not null default 1,
  slot text not null default 'fri_day',
  source text not null default 'screen' check (source in ('screen', 'youtube')),
  video_id text,                 -- 유튜브로 할 때
  pub_session text,              -- 우리 화면으로 방송할 때(Cloudflare Realtime 세션)
  step int not null default 0,
  step_at timestamptz not null default now(),
  opened_at timestamptz
);
insert into public.croquis_live (id) values (1) on conflict (id) do nothing;
alter table public.croquis_live enable row level security;
drop policy if exists "croquis_live admin all" on public.croquis_live;
create policy "croquis_live admin all" on public.croquis_live
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.croquis_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  body text not null,
  done boolean not null default false
);
create index if not exists croquis_messages_time_idx on public.croquis_messages (created_at desc);
alter table public.croquis_messages enable row level security;
drop policy if exists "croquis_messages admin all" on public.croquis_messages;
create policy "croquis_messages admin all" on public.croquis_messages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';
