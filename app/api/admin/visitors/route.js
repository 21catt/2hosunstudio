import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../../lib/supabaseAdmin'
import { kstDay, recentDays, VISIT_DAYS } from '../../../../lib/visit'

export const dynamic = 'force-dynamic'

// 비가입 방문자 수 — 오너(승인된 관리자)만. 오늘·누적·최근 며칠 (2026-12-30)
async function requireOwner(req) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  const { data: { user } } = await supabaseAdmin.auth.getUser(token)
  if (!user) return null
  const { data: me } = await supabaseAdmin.from('users').select('role, approved').eq('id', user.id).maybeSingle()
  return me?.role === 'admin' && me?.approved !== false ? user : null
}

export async function GET(req) {
  if (!(await requireOwner(req))) return NextResponse.json({ error: '관리자만 볼 수 있어요' }, { status: 403 })
  const today = kstDay()
  const { data, error } = await supabaseAdmin.rpc('visitor_stats', { p_today: today, p_days: VISIT_DAYS })
  if (error) {
    // 함수·표가 아직 없음 = migration-guest-visits.sql 실행 전
    if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code)) return NextResponse.json({ ok: true, ready: false })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({
    ok: true, ready: true,
    today: data?.today || 0, total: data?.total || 0, since: data?.since || null,
    days: recentDays(data?.days, today, data?.since),
  })
}
