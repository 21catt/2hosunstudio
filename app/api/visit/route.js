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
