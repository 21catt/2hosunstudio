import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../lib/supabaseAdmin'
import { deliverToStaff } from '../../../lib/staffDeliver'
import { CROQUIS_TERM, CROQUIS_PRICE, CROQUIS_CAPACITY, CROQUIS_SLOTS, fmtPhone, mergeCroquisPage, CROQUIS_TRIAL } from '../../../lib/croquis'

export const dynamic = 'force-dynamic'

// 온라인 인체 크로키 신청 — 비회원 화면(/croquis)이 쓰는 서버 통로. 저장 + 운영진 알림.
const recent = new Map() // 연달아 보내는 것만 막는 얕은 제한(서버 인스턴스 메모리)
function tooFast(key) {
  const now = Date.now()
  const last = recent.get(key) || 0
  if (recent.size > 2000) recent.clear()
  recent.set(key, now)
  return now - last < 3000
}
const bad = (error, status = 400) => NextResponse.json({ ok: false, error }, { status })

// 신청 페이지 그림 — 표가 없거나 비어 있으면 기본 그림이 보인다. 비포·애프터는 두 장이 다 있는 것만.
export async function GET() {
  const { data } = await supabaseAdmin.from('croquis_page').select('config').eq('id', 1).maybeSingle()
  const page = mergeCroquisPage(data?.config)
  const { data: live } = await supabaseAdmin.from('croquis_live').select('is_open, slot').eq('id', 1).maybeSingle()
  return NextResponse.json({ ...page, pairs: page.pairs.filter(p => p.before && p.after), trial: !!live?.is_open && live.slot === CROQUIS_TRIAL })
}

export async function POST(req) {
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return bad('다시 보내 주세요.')
  if (b.web) return NextResponse.json({ ok: true, status: 'pending' }) // 자동 등록 프로그램
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (tooFast(ip)) return bad('잠시 뒤 다시 눌러 주세요.', 429)

  const name = String(b.name ?? '').trim().slice(0, 30)
  const phone = String(b.phone ?? '').replace(/\D/g, '')
  if (!name) return bad('이름을 적어 주세요.')
  if (!/^01\d{8,9}$/.test(phone)) return bad('휴대폰 번호를 다시 확인해 주세요.')
  if (!Object.hasOwn(CROQUIS_SLOTS, b.slot)) return bad('시간을 골라 주세요.')
  if (b.age !== true) return bad('만 14세 미만은 보호자가 따로 문의해 주세요.')
  if (b.agree !== true) return bad('개인정보 수집에 동의해야 신청할 수 있습니다.')

  const { count, error: countErr } = await supabaseAdmin.from('croquis_requests')
    .select('id', { count: 'exact', head: true }).eq('term', CROQUIS_TERM).in('status', ['pending', 'confirmed'])
  if (countErr) {
    console.error('croquis count', countErr)
    return bad('신청을 저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.', 500)
  }
  const status = (count || 0) >= CROQUIS_CAPACITY ? 'waiting' : 'pending'

  const { error } = await supabaseAdmin.from('croquis_requests')
    .insert({ term: CROQUIS_TERM, name, phone, slot: b.slot, amount: CROQUIS_PRICE, status })
  if (error?.code === '23505') return NextResponse.json({ ok: true, status: 'duplicate' })
  if (error) {
    console.error('croquis insert', error)
    return bad('신청을 저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.', 500)
  }

  // 알림이 실패해도 신청은 이미 저장돼 관리자 화면에 보인다
  try {
    await deliverToStaff({
      type: 'croquis_request',
      title: status === 'waiting' ? '✏️ 온라인 크로키 대기 신청' : '✏️ 온라인 크로키 신청',
      text: `${name} · ${fmtPhone(phone)}\n${CROQUIS_SLOTS[b.slot]}`,
      link: 'https://2hosunstudio.vercel.app/admin/croquis',
    })
  } catch (e) { console.error('croquis notify', e) }

  return NextResponse.json({ ok: true, status })
}
