import { NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { supabaseAdmin } from '../../../../lib/supabaseAdmin'
import { sfu, sfuReady, SFU_TRACKS, SFU_TALK } from '../../../../lib/croquisSfu'
import { CROQUIS_TERM, CROQUIS_SLOTS, CROQUIS_SESSIONS, CROQUIS_STEPS, CROQUIS_TRIAL, CROQUIS_TRIAL_LABEL } from '../../../../lib/croquis'

export const dynamic = 'force-dynamic'

// 수업 듣기(/croquis/live) — 입금이 확인된 수강생만. 이름 + 전화번호로 들어오고 표(토큰)를 받는다.
// 열린 수업은 한 번에 하나라 보충하는 수강생도 같은 방법으로 들어온다.
const secret = () => `croquis-live:${process.env.SUPABASE_SERVICE_ROLE_KEY}`
const sign = v => createHmac('sha256', secret()).update(v).digest('base64url')
function makeToken(id) {
  const v = `${id}.${Date.now() + 12 * 3600000}`
  return `${v}.${sign(v)}`
}
function readToken(t) {
  const [id, exp, mac] = String(t || '').split('.')
  if (!id || !exp || !mac || Number(exp) < Date.now()) return null
  const a = Buffer.from(mac), b = Buffer.from(sign(`${id}.${exp}`))
  return a.length === b.length && timingSafeEqual(a, b) ? id : null
}
const bad = (error, status = 400) => NextResponse.json({ ok: false, error }, { status })

const hits = new Map()
function over(key, max, ms) {
  const now = Date.now()
  const list = (hits.get(key) || []).filter(t => now - t < ms)
  list.push(now)
  if (hits.size > 2000) hits.clear()
  hits.set(key, list)
  return list.length > max
}
const squash = s => String(s || '').replace(/\s/g, '')
// 체험 방송 손님 — 신청 기록이 없어 이름을 표 안에 담는다. 체험 방송이 열려 있는 동안만 통한다.
const GUEST = 't-'
const guestId = name => GUEST + Buffer.from(name).toString('base64url')
const guestName = id => Buffer.from(id.slice(GUEST.length), 'base64url').toString()
const trialOn = live => !!live?.is_open && live.slot === CROQUIS_TRIAL
const getLive = async () => (await supabaseAdmin.from('croquis_live').select('*').eq('id', 1).maybeSingle()).data

export async function POST(req) {
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return bad('다시 시도해 주세요.')
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'

  // 들어가기 전 화면이 묻는다 — 지금 체험 방송 중인지(그러면 이름만 받는다)
  if (b.action === 'peek') {
    if (over(`peek:${ip}`, 30, 60000)) return bad('잠시 뒤 다시 눌러 주세요.', 429)
    return NextResponse.json({ ok: true, trial: trialOn(await getLive()) })
  }

  if (b.action === 'join') {
    if (over(`join:${ip}`, 8, 60000)) return bad('잠시 뒤 다시 눌러 주세요.', 429)
    if (b.trial) {
      const name = String(b.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 20)
      if (!name) return bad('이름을 적어 주세요.')
      if (!trialOn(await getLive())) return bad('지금은 체험 방송을 하고 있지 않습니다.', 403)
      return NextResponse.json({ ok: true, token: makeToken(guestId(name)), trial: true })
    }
    const phone = String(b.phone ?? '').replace(/\D/g, '')
    if (!squash(b.name) || !/^01\d{8,9}$/.test(phone)) return bad('이름과 휴대폰 번호를 확인해 주세요.')
    const { data, error } = await supabaseAdmin.from('croquis_requests').select('id, name, status')
      .eq('term', CROQUIS_TERM).eq('phone', phone).eq('status', 'confirmed').limit(1)
    if (error) { console.error('croquis join', error); return bad('잠시 뒤 다시 눌러 주세요.', 500) }
    const me = data?.[0]
    if (!me || squash(me.name) !== squash(b.name)) return bad('입금이 확인된 신청을 찾지 못했습니다. 신청할 때 적은 이름과 번호를 넣어 주세요.', 403)
    return NextResponse.json({ ok: true, token: makeToken(me.id) })
  }

  const id = readToken(b.token)
  if (!id) return bad('다시 들어와 주세요.', 401)
  const live = await getLive()
  let me
  if (id.startsWith(GUEST)) {
    // 손님 표는 체험 방송에서만 쓴다 — 유료 수업으로 바뀌면 바로 끊긴다
    if (!trialOn(live)) return bad('체험 방송이 끝났습니다.', 401)
    me = { name: guestName(id) }
  } else {
    const { data } = await supabaseAdmin.from('croquis_requests').select('name, status').eq('id', id).maybeSingle()
    if (data?.status !== 'confirmed') return bad('다시 들어와 주세요.', 401)
    me = data
  }

  if (b.action === 'say') {
    const body = String(b.text ?? '').trim().slice(0, 200)
    if (!body) return bad('보낼 말을 적어 주세요.')
    if (!live?.is_open) return bad('수업 중에만 보낼 수 있습니다.')
    if (over(`say:${id}`, 6, 30000)) return bad('조금 뒤에 다시 보내 주세요.', 429)
    const { error } = await supabaseAdmin.from('croquis_messages').insert({ name: me.name, body })
    if (error) { console.error('croquis say', error); return bad('보내지 못했습니다. 다시 눌러 주세요.', 500) }
    return NextResponse.json({ ok: true })
  }

  // 방송 보기 — 1) watch: 연결 제안을 받는다  2) answer: 수강생 브라우저의 답을 돌려준다
  // 손들기 — 손을 들고 내리는 것은 누구나, 말하는 것은 선생님이 허락한 한 사람만
  const getHands = async () => (await supabaseAdmin.from('croquis_hands').select('*')).data || []
  if (b.action === 'hand') {
    if (!live?.is_open) return bad('수업이 열려 있지 않습니다.', 409)
    if (over(`hand:${id}`, 12, 60000)) return bad('잠시 뒤 다시 눌러 주세요.', 429)
    if (b.on) {
      if (!(await getHands()).some(h => h.id === id)) {
        const { error } = await supabaseAdmin.from('croquis_hands').insert({ id, name: me.name })
        if (error) { console.error('croquis hand', error); return bad('지금은 손을 들 수 없습니다.', 500) }
      }
    } else await supabaseAdmin.from('croquis_hands').delete().eq('id', id)
    return NextResponse.json({ ok: true })
  }
  if (b.action === 'speak') {
    if (!sfuReady()) return bad('지금은 말할 수 없습니다.', 503)
    if (!live?.is_open || (await getHands()).find(h => h.id === id)?.state !== 'speaking') return bad('아직 발언이 허락되지 않았습니다.', 403)
    if (typeof b.sdp !== 'string' || b.mid == null) return bad('다시 눌러 주세요.')
    if (over(`speak:${id}`, 6, 60000)) return bad('잠시 뒤 다시 눌러 주세요.', 429)
    try {
      const { sessionId } = await sfu('POST', '/sessions/new')
      const d = await sfu('POST', `/sessions/${sessionId}/tracks/new`, {
        sessionDescription: { type: 'offer', sdp: b.sdp },
        tracks: [{ location: 'local', mid: String(b.mid), trackName: SFU_TALK }],
      })
      await supabaseAdmin.from('croquis_hands').update({ pub_session: sessionId }).eq('id', id).eq('state', 'speaking')
      return NextResponse.json({ ok: true, answer: d.sessionDescription })
    } catch (e) { console.error('croquis speak', e); return bad('마이크를 연결하지 못했습니다.', 502) }
  }
  if (b.action === 'listen') {
    const sp = live?.is_open ? (await getHands()).find(h => h.state === 'speaking' && h.pub_session && h.id !== id) : null
    if (!sp) return bad('지금 말하는 사람이 없습니다.', 409)
    if (over(`listen:${id}`, 12, 60000)) return bad('잠시 뒤 다시 연결합니다.', 429)
    try {
      const { sessionId } = await sfu('POST', '/sessions/new')
      const d = await sfu('POST', `/sessions/${sessionId}/tracks/new`, { tracks: [{ location: 'remote', sessionId: sp.pub_session, trackName: SFU_TALK }] })
      if (!d.sessionDescription || (d.tracks || []).some(t => t.errorCode)) return bad('지금 말하는 사람이 없습니다.', 409)
      return NextResponse.json({ ok: true, offer: d.sessionDescription, handle: `${sessionId}.${sign(`${id}:${sessionId}`)}` })
    } catch (e) { console.error('croquis listen', e); return bad('소리에 연결하지 못했습니다.', 502) }
  }

  if (b.action === 'watch') {
    if (!live?.is_open || live.source !== 'screen' || !live.pub_session) return bad('아직 화면이 켜지지 않았습니다.', 409)
    if (over(`watch:${id}`, 12, 60000)) return bad('잠시 뒤 다시 연결합니다.', 429)
    try {
      const { sessionId } = await sfu('POST', '/sessions/new')
      const d = await sfu('POST', `/sessions/${sessionId}/tracks/new`, {
        tracks: SFU_TRACKS.map(trackName => ({ location: 'remote', sessionId: live.pub_session, trackName })),
      })
      const tracks = d.tracks || []
      if (!d.sessionDescription || !tracks.some(t => t.trackName === 'screen' && !t.errorCode)) return bad('아직 화면이 켜지지 않았습니다.', 409)
      return NextResponse.json({ ok: true, offer: d.sessionDescription, handle: `${sessionId}.${sign(`${id}:${sessionId}`)}` })
    } catch (e) { console.error('croquis watch', e); return bad('화면에 연결하지 못했습니다.', 502) }
  }
  if (b.action === 'answer') {
    const [sessionId, mac] = String(b.handle || '').split('.')
    if (!sessionId || mac !== sign(`${id}:${sessionId}`) || typeof b.sdp !== 'string') return bad('다시 연결합니다.')
    try {
      await sfu('PUT', `/sessions/${sessionId}/renegotiate`, { sessionDescription: { type: 'answer', sdp: b.sdp } })
      return NextResponse.json({ ok: true })
    } catch (e) { console.error('croquis answer', e); return bad('화면에 연결하지 못했습니다.', 502) }
  }

  if (!live?.is_open) return NextResponse.json({ ok: true, open: false, name: me.name })
  const hands = await getHands()
  const talker = hands.find(h => h.state === 'speaking' && h.pub_session && h.id !== id)
  const { data: msgs } = await supabaseAdmin.from('croquis_messages').select('id, name, body')
    .gte('created_at', live.opened_at || live.step_at).order('created_at', { ascending: false }).limit(20)
  return NextResponse.json({
    ok: true, open: true, name: me.name, now: Date.now(),
    session: live.session, title: CROQUIS_SESSIONS[live.session - 1] || '', slot: live.slot === CROQUIS_TRIAL ? CROQUIS_TRIAL_LABEL : CROQUIS_SLOTS[live.slot] || '', trial: live.slot === CROQUIS_TRIAL,
    source: live.source, videoId: live.source === 'youtube' ? live.video_id : null,
    pub: live.source === 'screen' && live.pub_session && sfuReady() ? sign(live.pub_session).slice(0, 12) : null,
    steps: CROQUIS_STEPS, step: live.step, stepAt: Date.parse(live.step_at),
    msgs: (msgs || []).reverse(),
    // 손들기: 내 상태(raised·speaking)와, 지금 말하고 있는 다른 사람
    canTalk: sfuReady(), hand: hands.find(h => h.id === id)?.state || null,
    talk: talker ? { name: talker.name, key: sign(talker.pub_session).slice(0, 12) } : null,
  })
}
