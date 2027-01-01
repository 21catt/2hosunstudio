import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../../lib/supabaseAdmin'
import { kstDay } from '../../../../lib/visit'
import { STEP_DAYS } from '../../../../lib/guestSteps'

export const dynamic = 'force-dynamic'

// 비가입자가 지나간 길목 — 오너(승인된 관리자)만. 최근 STEP_DAYS 일의 길목별 인원·고른 것·지나간 순서 (2027-01-01)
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
  const from = kstDay(Date.now() - (STEP_DAYS - 1) * 86400000)
  const { data, error } = await supabaseAdmin.rpc('guest_step_stats', { p_from: from, p_recent: 12 })
  if (error) {
    // 함수·표가 아직 없음 = migration-guest-steps.sql 실행 전
    if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code)) return NextResponse.json({ ok: true, ready: false })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({
    ok: true, ready: true, days: STEP_DAYS,
    visitors: data?.visitors || 0, since: data?.since || null,
    steps: data?.steps || [], details: data?.details || [], recent: data?.recent || [],
  })
}
