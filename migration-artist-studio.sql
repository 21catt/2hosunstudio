-- 상주작가 작업실(/artist/studio) — 픽셀 작업실 · 출석 · 하루 기록 · 좋아요 · 커피타임 · 프로필 질문.
-- 누가 어느 자리인지는 관리자가 정하고(artist_seat), 자리가 있는 계정만 서로의 내용을 본다.
-- 비회원이 보는 오픈 스튜디오(/open-studio)는 함수 artist_open_studio() 하나로만 읽는다
--   — 표를 anon 에게 열지 않는다(나오는 날·출석 시각·비공개 기록이 새지 않게).
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.

-- ── 자리 ─────────────────────────────────────────────
-- seat: sm·da·mo(3층) / yd·id·eg·mi(2층) / ha·su·bo(1층). 한 사람은 한 자리만.
create table if not exists public.artist_seat (
  seat        text primary key check (seat in ('sm','da','mo','yd','id','eg','mi','ha','su','bo')),
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  updated_at  timestamptz default now()
);

-- 자리가 있는 계정인가. SECURITY DEFINER = 정책 안에서 artist_seat 를 다시 읽어도 재귀가 없다.
create or replace function public.is_studio_artist()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.artist_seat s where s.user_id = auth.uid())
$$;
grant execute on function public.is_studio_artist() to authenticated;

-- ── 내 방(이름·한마디·출석·캐릭터·꾸미기·프로필·나오는 날) — 한 사람 한 줄, 본인만 쓴다 ──
create table if not exists public.artist_room (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz default now()
);

-- ── 기록: 하루 기록(work) · 전시(show) · 자리 메모(memo) ──
-- body: work { t, pub, cats } / show { t, w, a, b } / memo { t }
create table if not exists public.artist_post (
  id          uuid primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('work','show','memo')),
  body        jsonb not null default '{}'::jsonb,
  photo_url   text,
  created_at  timestamptz not null default now()
);
create index if not exists artist_post_user_idx on public.artist_post (user_id, created_at desc);

create table if not exists public.artist_like (
  post_id     uuid not null references public.artist_post(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz default now(),
  primary key (post_id, user_id)
);

-- ── 커피타임 ──
create table if not exists public.artist_coffee (
  id          uuid primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  at          timestamptz not null,
  text        text,
  created_at  timestamptz default now()
);
create table if not exists public.artist_coffee_join (
  coffee_id   uuid not null references public.artist_coffee(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  primary key (coffee_id, user_id)
);

-- ── 작가끼리 남기는 질문 ──
create table if not exists public.artist_ask (
  id          uuid primary key,
  to_user     uuid not null references auth.users(id) on delete cascade,
  from_user   uuid not null references auth.users(id) on delete cascade,
  q           text not null,
  a           text,
  created_at  timestamptz default now()
);

-- ── RLS ──────────────────────────────────────────────
alter table public.artist_seat        enable row level security;
alter table public.artist_room        enable row level security;
alter table public.artist_post        enable row level security;
alter table public.artist_like        enable row level security;
alter table public.artist_coffee      enable row level security;
alter table public.artist_coffee_join enable row level security;
alter table public.artist_ask         enable row level security;

-- 자리: 로그인한 사람은 읽고(내 자리가 있는지 알아야 한다), 관리자만 정한다
drop policy if exists "artist_seat read" on public.artist_seat;
create policy "artist_seat read" on public.artist_seat for select to authenticated using (true);
drop policy if exists "artist_seat admin write" on public.artist_seat;
create policy "artist_seat admin write" on public.artist_seat for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 나머지: 자리가 있는 계정끼리만 읽고, 자기 것만 쓴다
drop policy if exists "artist_room read" on public.artist_room;
create policy "artist_room read" on public.artist_room for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_room self write" on public.artist_room;
create policy "artist_room self write" on public.artist_room for all to authenticated
  using (user_id = auth.uid() and public.is_studio_artist())
  with check (user_id = auth.uid() and public.is_studio_artist());

drop policy if exists "artist_post read" on public.artist_post;
create policy "artist_post read" on public.artist_post for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_post self write" on public.artist_post;
create policy "artist_post self write" on public.artist_post for all to authenticated
  using (user_id = auth.uid() and public.is_studio_artist())
  with check (user_id = auth.uid() and public.is_studio_artist());

drop policy if exists "artist_like read" on public.artist_like;
create policy "artist_like read" on public.artist_like for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_like self write" on public.artist_like;
create policy "artist_like self write" on public.artist_like for all to authenticated
  using (user_id = auth.uid() and public.is_studio_artist())
  with check (user_id = auth.uid() and public.is_studio_artist());

drop policy if exists "artist_coffee read" on public.artist_coffee;
create policy "artist_coffee read" on public.artist_coffee for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_coffee self write" on public.artist_coffee;
create policy "artist_coffee self write" on public.artist_coffee for all to authenticated
  using (user_id = auth.uid() and public.is_studio_artist())
  with check (user_id = auth.uid() and public.is_studio_artist());

drop policy if exists "artist_coffee_join read" on public.artist_coffee_join;
create policy "artist_coffee_join read" on public.artist_coffee_join for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_coffee_join self write" on public.artist_coffee_join;
create policy "artist_coffee_join self write" on public.artist_coffee_join for all to authenticated
  using (user_id = auth.uid() and public.is_studio_artist())
  with check (user_id = auth.uid() and public.is_studio_artist());

-- 질문: 묻는 사람이 넣고, 받은 사람만 답(a)을 단다. 지우는 건 둘 다 가능.
drop policy if exists "artist_ask read" on public.artist_ask;
create policy "artist_ask read" on public.artist_ask for select to authenticated
  using (public.is_studio_artist() or public.is_admin());
drop policy if exists "artist_ask insert" on public.artist_ask;
create policy "artist_ask insert" on public.artist_ask for insert to authenticated
  with check (from_user = auth.uid() and public.is_studio_artist());
drop policy if exists "artist_ask answer" on public.artist_ask;
create policy "artist_ask answer" on public.artist_ask for update to authenticated
  using (to_user = auth.uid()) with check (to_user = auth.uid());
drop policy if exists "artist_ask delete" on public.artist_ask;
create policy "artist_ask delete" on public.artist_ask for delete to authenticated
  using (to_user = auth.uid() or from_user = auth.uid());

-- ── 사진 저장소 ──────────────────────────────────────
-- 공개 버킷 artist-studio. 파일은 <내 계정 id>/<무작위>.jpg — 자기 폴더에만 올리고 지운다.
-- ⚠️ 공개 버킷이라 주소를 아는 사람은 사진을 볼 수 있다(주소는 무작위라 짐작할 수 없다).
insert into storage.buckets (id, name, public) values ('artist-studio', 'artist-studio', true)
  on conflict (id) do update set public = true;

drop policy if exists "artist-studio read" on storage.objects;
create policy "artist-studio read" on storage.objects for select using (bucket_id = 'artist-studio');
drop policy if exists "artist-studio upload own" on storage.objects;
create policy "artist-studio upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'artist-studio' and (storage.foldername(name))[1] = auth.uid()::text and public.is_studio_artist());
drop policy if exists "artist-studio delete own" on storage.objects;
create policy "artist-studio delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'artist-studio' and (storage.foldername(name))[1] = auth.uid()::text);

-- ── 오픈 스튜디오(비회원) ─────────────────────────────
-- 내보내는 것: 이름·재료·캐릭터·꾸미기·주제, 지금 작업 중인지(시각 없이), 공개로 고른 하루 기록, 전시 일정.
-- 내보내지 않는 것: 한마디·출석 시각·나오는 날·프로필 답·비공개 기록·메모·좋아요·질문.
create or replace function public.artist_open_studio()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'seats', coalesce((
      select jsonb_agg(jsonb_build_object(
        'seat', s.seat,
        'name', coalesce(nullif(r.data->>'n', ''), u.name, ''),
        'data', jsonb_build_object(
          'med',  coalesce(r.data->>'med', ''),
          'lk',   coalesce(r.data->'lk', '{}'::jsonb),
          'deco', coalesce(r.data->'deco', '{}'::jsonb),
          'pf',   jsonb_build_object('top', coalesce(r.data#>'{pf,top}', '[]'::jsonb)),
          'in',   (coalesce(r.data->>'in', '') = 'true'
                   and to_char(to_timestamp(coalesce((r.data->>'sinceTs')::numeric, 0) / 1000) at time zone 'Asia/Seoul', 'YYYY-MM-DD')
                     = to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD'))
        )))
      from public.artist_seat s
      left join public.artist_room r on r.user_id = s.user_id
      left join public.users u on u.id = s.user_id
    ), '[]'::jsonb),
    'posts', coalesce((
      select jsonb_agg(x) from (
        select jsonb_build_object(
          'id', p.id, 'seat', s.seat, 'kind', p.kind, 'photo_url', p.photo_url,
          -- 시각은 빼고 날짜만(정오로 맞춘다)
          'created_at', to_char(p.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') || 'T12:00:00+09:00',
          'body', case when p.kind = 'work' then jsonb_build_object('t', p.body->>'t', 'pub', true)
                       else jsonb_build_object('t', p.body->>'t', 'w', p.body->>'w', 'a', p.body->>'a', 'b', p.body->>'b') end
        ) as x
        from public.artist_post p join public.artist_seat s on s.user_id = p.user_id
        where (p.kind = 'work' and p.body->>'pub' = 'true') or p.kind = 'show'
        order by p.created_at desc limit 60
      ) q
    ), '[]'::jsonb)
  )
$$;
grant execute on function public.artist_open_studio() to anon, authenticated;

notify pgrst, 'reload schema';

select '상주작가 작업실 표 준비 완료' as 결과, (select count(*) from public.artist_seat) as 배정된_자리;
