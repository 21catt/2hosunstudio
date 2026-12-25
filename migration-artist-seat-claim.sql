-- 상주작가 자리 고르기 — 승인 없이 바로 쓰기 (2026-12-25)
-- 상주작가로 가입한 계정이 빈 자리를 스스로 고른다. 대표의 자리 배정을 기다리지 않는다.
-- artist_seat 에 쓰는 권한은 그대로 관리자뿐이고, 본인 자리 하나를 잡는 길만 이 함수로 연다:
--   · 상주작가로 가입한 계정(users.role='artist' + categories 에 'resident')과 관리자만
--   · 빈 자리만, 한 사람 한 자리만 (이미 자리가 있으면 그 자리를 돌려준다)
-- 자리를 빼거나 옮기는 것은 지금처럼 대표가 「자리 배정」 화면에서 한다.
-- ⚠️ 상주작가 가입은 누구나 할 수 있다. 이 함수를 열면 가입한 사람이 빈 자리를 잡고 작업실 안을 본다.
--    모르는 계정이 들어오면 「자리 배정」에서 그 자리를 비우면 된다(가입 알림이 대표에게 간다).
-- migration-artist-studio.sql 을 먼저 실행한 뒤, Supabase SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.

create or replace function public.artist_claim_seat(p_seat text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_have text;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if not exists (
    select 1 from public.users u
    where u.id = v_uid
      and (u.role = 'admin' or (u.role = 'artist' and to_jsonb(u.categories) ? 'resident'))
  ) then raise exception 'not_resident'; end if;

  select seat into v_have from public.artist_seat where user_id = v_uid;
  if v_have is not null then return v_have; end if;

  begin
    insert into public.artist_seat (seat, user_id) values (p_seat, v_uid);
  exception
    when unique_violation then raise exception 'seat_taken';
    when check_violation then raise exception 'bad_seat';
  end;
  return p_seat;
end $$;

revoke all on function public.artist_claim_seat(text) from public, anon;
grant execute on function public.artist_claim_seat(text) to authenticated;
