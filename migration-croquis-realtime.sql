-- 온라인 크로키 — 수업 중 들어온 말을 선생님 화면에 바로 알리기(Realtime).
-- croquis_messages 를 실시간 알림 대상에 넣는다. 읽기 권한은 그대로 관리자만(RLS).
-- Supabase 대시보드 → SQL Editor에서 1회 실행하세요. 여러 번 실행해도 안전합니다.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'croquis_messages') then
    alter publication supabase_realtime add table public.croquis_messages;
  end if;
end $$;
