import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../lib/supabaseAdmin'
import { isBotUA, isVisitorId, kstDay } from '../../../lib/visit'

export const dynamic = 'force-dynamic'

// 비가입 방문 기록 — components/VisitPing 이 하루 한 번 부른다. { id: 브라우저 임의 번호 }
// 같은 날 같은 번호는 기본키가 한 줄로 막는다. IP·기기 정보는 저장하지 않는다.
// 표가 없거나 저장이 안 돼도 200 { ok:false } — 방문자 화면과 콘솔을 어지럽히지 않는다.
export async function POST(req) {
  // 개발 서버에서 연 화면이 실제 숫자에 섞이지 않게
  if (process.env.NODE_ENV !== 'production') return NextResponse.json({ ok: true, counted: false })
  if (isBotUA(req.headers.get('user-agent'))) return NextResponse.json({ ok: true, counted: false })
  if (req.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ ok: false }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!isVisitorId(body?.id)) return NextResponse.json({ ok: false }, { status: 400 })
  try {
    const { error } = await supabaseAdmin.from('guest_visits')
      .upsert({ day: kstDay(), visitor_id: body.id }, { onConflict: 'day,visitor_id', ignoreDuplicates: true })
    return NextResponse.json({ ok: !error, counted: !error })
  } catch {
    return NextResponse.json({ ok: false })
  }
}

// 관리자·수강생이 로그인 전에 둘러본 기록 지우기 — VisitPing 이 로그인한 것을 처음 본 때 부른다. { id } + 로그인 토큰
// 가입한 날까지의 기록은 남긴다: 그때는 정말 비가입 방문자였다. 기존 회원은 가입일이 오래전이라 전부 지워진다.
export async function DELETE(req) {
  if (process.env.NODE_ENV !== 'production') return NextResponse.json({ ok: true })
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const body = await req.json().catch(() => null)
  if (!token || !isVisitorId(body?.id)) return NextResponse.json({ ok: false }, { status: 400 })
  try {
    const { data: { user } } = await supabaseAdmin.auth.getUser(token)
    if (!user) return NextResponse.json({ ok: false }, { status: 401 })
    const { error } = await supabaseAdmin.from('guest_visits').delete()
      .eq('visitor_id', body.id).gt('day', kstDay(Date.parse(user.created_at)))
    // 지나간 길목(guest_steps)도 같은 규칙으로 — 표가 아직 없어도 방문 기록 지우기는 그대로 끝난다
    await supabaseAdmin.from('guest_steps').delete()
      .eq('visitor_id', body.id).gt('day', kstDay(Date.parse(user.created_at))).then(() => {}, () => {})
    return NextResponse.json({ ok: !error })
  } catch {
    return NextResponse.json({ ok: false })
  }
}
