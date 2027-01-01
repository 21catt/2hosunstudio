import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../../lib/supabaseAdmin'
import { isBotUA, isVisitorId, kstDay } from '../../../../lib/visit'
import { STEP_KEYS, cleanDetail } from '../../../../lib/guestSteps'

export const dynamic = 'force-dynamic'

// 비가입자가 지난 길목 한 곳 기록 — lib/guestStepSend 가 부른다. { id: 브라우저 임의 번호, step, detail }
// 같은 날 같은 사람의 같은 길목은 기본키가 한 줄로 막는다. IP·기기 정보는 저장하지 않는다.
// 표가 없거나 저장이 안 돼도 200 { ok:false } — 방문자 화면과 콘솔을 어지럽히지 않는다.
export async function POST(req) {
  if (process.env.NODE_ENV !== 'production') return NextResponse.json({ ok: true, counted: false })
  if (isBotUA(req.headers.get('user-agent'))) return NextResponse.json({ ok: true, counted: false })
  if (req.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ ok: false }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!isVisitorId(body?.id) || !STEP_KEYS.has(body?.step)) return NextResponse.json({ ok: false }, { status: 400 })
  try {
    const { error } = await supabaseAdmin.from('guest_steps')
      .upsert({ day: kstDay(), visitor_id: body.id, step: body.step, detail: cleanDetail(body.detail) },
        { onConflict: 'day,visitor_id,step,detail', ignoreDuplicates: true })
    return NextResponse.json({ ok: !error, counted: !error })
  } catch {
    return NextResponse.json({ ok: false })
  }
}
