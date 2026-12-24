import { NextResponse } from 'next/server'
import { supabaseAdmin } from '../../../../lib/supabaseAdmin'
import { sfu, sfuReady, SFU_TRACKS, SFU_TALK } from '../../../../lib/croquisSfu'

export const dynamic = 'force-dynamic'

// 선생님 화면·목소리 내보내기 — 승인된 관리자만. 연결이 되면 수강생이 받을 세션을 적어 둔다.
async function requireOwner(req) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  const { data: { user } } = await supabaseAdmin.auth.getUser(token)
  if (!user) return null
  const { data: me } = await supabaseAdmin.from('users').select('role, approved').eq('id', user.id).maybeSingle()
  return me?.role === 'admin' && me?.approved !== false ? user : null
}
const bad = (error, status = 400) => NextResponse.json({ ok: false, error }, { status })

export async function GET(req) {
  if (!(await requireOwner(req))) return bad('관리자만 볼 수 있어요', 403)
  return NextResponse.json({ ok: true, ready: sfuReady() })
}

export async function POST(req) {
  if (!(await requireOwner(req))) return bad('관리자만 방송할 수 있어요', 403)
  if (!sfuReady()) return bad('방송 연결 키가 아직 없어요', 503)
  const b = await req.json().catch(() => null)
  // 발언을 허락한 수강생의 목소리를 선생님이 듣는다
  if (b?.action === 'listen') {
    const { data: hands } = await supabaseAdmin.from('croquis_hands').select('*')
    const sp = (hands || []).find(h => h.state === 'speaking' && h.pub_session)
    if (!sp) return bad('지금 말하는 사람이 없어요', 409)
    try {
      const { sessionId } = await sfu('POST', '/sessions/new')
      const d = await sfu('POST', `/sessions/${sessionId}/tracks/new`, { tracks: [{ location: 'remote', sessionId: sp.pub_session, trackName: SFU_TALK }] })
      if (!d.sessionDescription || (d.tracks || []).some(t => t.errorCode)) return bad('아직 마이크가 켜지지 않았어요', 409)
      return NextResponse.json({ ok: true, offer: d.sessionDescription, sessionId })
    } catch (e) { console.error('croquis teacher listen', e); return bad('수강생 소리에 연결하지 못했어요', 502) }
  }
  if (b?.action === 'answer') {
    if (typeof b.sessionId !== 'string' || !/^[\w-]+$/.test(b.sessionId) || typeof b.sdp !== 'string') return bad('다시 연결해 주세요')
    try {
      await sfu('PUT', `/sessions/${b.sessionId}/renegotiate`, { sessionDescription: { type: 'answer', sdp: b.sdp } })
      return NextResponse.json({ ok: true })
    } catch (e) { console.error('croquis teacher answer', e); return bad('수강생 소리에 연결하지 못했어요', 502) }
  }
  const tracks = Array.isArray(b?.tracks) ? b.tracks.filter(t => SFU_TRACKS.includes(t?.trackName) && t?.mid != null) : []
  if (typeof b?.sdp !== 'string' || !tracks.length) return bad('방송 정보를 읽지 못했어요')
  try {
    const { sessionId } = await sfu('POST', '/sessions/new')
    const d = await sfu('POST', `/sessions/${sessionId}/tracks/new`, {
      sessionDescription: { type: 'offer', sdp: b.sdp },
      tracks: tracks.map(t => ({ location: 'local', mid: String(t.mid), trackName: t.trackName })),
    })
    return NextResponse.json({ ok: true, sessionId, answer: d.sessionDescription })
  } catch (e) {
    console.error('croquis publish', e)
    // 관리자에게만 보이는 화면이라 원인을 그대로 알려 준다(키 값은 담지 않는다)
    const id = (process.env.CF_REALTIME_APP_ID || '').trim().length
    const sec = (process.env.CF_REALTIME_APP_SECRET || '').trim().length
    if (e?.status === 401 || e?.status === 403) return bad(`Cloudflare가 키를 거절했어요. CF_REALTIME_APP_SECRET에 SFU 앱의 토큰이 들어갔는지 확인해 주세요. (지금 들어 있는 길이: 아이디 ${id}자, 시크릿 ${sec}자 · 정상은 32자, 64자)`, 502)
    if (e?.status === 404) return bad(`Cloudflare에서 앱을 찾지 못했어요. CF_REALTIME_APP_ID를 확인해 주세요. (지금 들어 있는 길이: 아이디 ${id}자, 시크릿 ${sec}자 · 정상은 32자, 64자)`, 502)
    if (e?.name === 'TimeoutError') return bad('Cloudflare 응답이 늦어요. 잠시 뒤 다시 눌러 주세요', 502)
    return bad(`방송에 연결하지 못했어요. (원인: ${e?.status || ''} ${e?.detail || e?.message || ''})`.slice(0, 200), 502)
  }
}
