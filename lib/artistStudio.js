// 상주작가 작업실 — 서버(Supabase)와 주고받는 곳. 화면은 components/artistStudio/engine.js.
//
// 저장 방식: 화면은 손대지 않고, 「지금 내 상태」와 「마지막으로 저장한 상태」를 견줘서 달라진 것만 보낸다.
//   · 내 방(artist_room.data 한 줄) — 이름·한마디·출석·캐릭터·꾸미기·프로필·나오는 날
//   · 기록(artist_post) · 좋아요(artist_like) · 커피타임(artist_coffee·_join) · 질문(artist_ask)
// ⚠️ 남의 줄은 쓰지 않는다(RLS 도 막는다). 남이 바꾸는 것(좋아요·질문·커피 참여)은 loadStudio 로 다시 읽어 온다.
import { supabase } from './supabase'

export const BUCKET = 'artist-studio'
export const SEATS = [
  ['sm', '3층 1번'], ['da', '3층 2번'], ['mo', '3층 3번'],
  ['yd', '2층 1번'], ['id', '2층 2번'], ['eg', '2층 3번'], ['mi', '2층 4번'],
  ['ha', '1층 1번'], ['su', '1층 2번'], ['bo', '1층 3번'],
]

function must(res) {
  if (res.error) throw res.error
  return res.data
}

// 표가 아직 없으면(마이그레이션 전) 알아볼 수 있게
export const isMissingTable = e => /artist_(seat|room|post)|schema cache|does not exist/i.test(e?.message || '') || e?.code === '42P01' || e?.code === 'PGRST205'

export async function loadSeats() {
  return must(await supabase.from('artist_seat').select('seat, user_id'))
}

// 작업실 전체 — 자리·방·기록·좋아요·커피·질문을 한 번에
export async function loadStudio() {
  const [seats, rooms, posts, likes, coffee, joins, asks] = await Promise.all([
    supabase.from('artist_seat').select('seat, user_id'),
    supabase.from('artist_room').select('user_id, data'),
    supabase.from('artist_post').select('id, user_id, kind, body, photo_url, created_at').order('created_at', { ascending: false }).limit(600),
    supabase.from('artist_like').select('post_id, user_id'),
    supabase.from('artist_coffee').select('id, user_id, at, text').gte('at', new Date(Date.now() - 3600e3).toISOString()),
    supabase.from('artist_coffee_join').select('coffee_id, user_id'),
    supabase.from('artist_ask').select('id, to_user, from_user, q, a, created_at').order('created_at'),
  ].map(q => q.then(must)))
  const ids = seats.map(s => s.user_id)
  const users = ids.length ? must(await supabase.from('users').select('id, name').in('id', ids)) : []
  const nameOf = Object.fromEntries(users.map(u => [u.id, u.name]))
  const roomOf = Object.fromEntries(rooms.map(r => [r.user_id, r.data]))
  return {
    seats: seats.map(s => ({ seat: s.seat, uid: s.user_id, name: nameOf[s.user_id] || '', data: roomOf[s.user_id] || {} })),
    shared: { posts, likes, coffee, joins, asks },
  }
}

// 오픈 스튜디오(비회원) — 함수 하나로만 읽는다. 자리 id 를 계정 id 자리에 넣어 같은 화면 코드를 쓴다.
export async function loadOpenStudio() {
  const d = must(await supabase.rpc('artist_open_studio')) || {}
  const now = Date.now()
  return {
    seats: (d.seats || []).map(s => ({ seat: s.seat, uid: s.seat, name: s.name, data: { ...s.data, sinceTs: s.data?.in ? now : 0 } })),
    shared: { posts: (d.posts || []).map(p => ({ ...p, user_id: p.seat })), likes: [], coffee: [], joins: [], asks: [] },
  }
}

async function uploadDataUrl(uid, dataUrl) {
  const blob = await (await fetch(dataUrl)).blob()
  const path = `${uid}/${crypto.randomUUID()}.jpg`
  must(await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000' }))
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

const pathOf = url => (url || '').split(`/${BUCKET}/`)[1] || null
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// 저장 기준점 — 화면 상태를 그대로 떠 둔다(방은 글자로, 견주기 쉽게)
export const baselineOf = snap => ({ ...snap, room: JSON.stringify(snap.room) })

// 달라진 것만 보낸다. 돌려주는 값이 다음 기준점.
// ⚠️ 순서: 사진 올리기 → 방 → 기록 → 좋아요·커피·질문. 중간에 실패하면 던지고, 기준점은 그대로라 다음에 다시 보낸다.
export async function pushChanges(engine, prev, uid) {
  let s = engine.snapshot()

  // 1) 방금 고른 사진(data: 주소)을 저장소에 올리고 진짜 주소로 바꿔 끼운다
  const fresh = [...s.posts.map(p => p.src), s.room.pf.ph, ...s.room.pf.port.map(w => w.src)].filter(u => u && u.startsWith('data:'))
  if (fresh.length) {
    const map = {}
    for (const u of [...new Set(fresh)]) map[u] = await uploadDataUrl(uid, u)
    engine.replaceSrc(map)
    s = engine.snapshot()
  }

  // 2) 내 방
  const room = JSON.stringify(s.room)
  if (room !== prev.room) must(await supabase.from('artist_room').upsert({ user_id: uid, data: s.room, updated_at: new Date().toISOString() }))

  // 3) 기록 — 새로 생긴 것은 넣고, 내용이 바뀐 것(공개 여부 등)은 고치고, 사라진 것은 지운다
  const was = new Map(prev.posts.map(p => [p.id, p])), now = new Map(s.posts.map(p => [p.id, p]))
  for (const p of s.posts) {
    const o = was.get(p.id)
    if (!o) must(await supabase.from('artist_post').insert({ id: p.id, user_id: uid, kind: p.kind, body: p.body, photo_url: p.src, created_at: new Date(p.at).toISOString() }))
    else if (!same(o.body, p.body)) must(await supabase.from('artist_post').update({ body: p.body }).eq('id', p.id))
  }
  const gone = prev.posts.filter(o => !now.has(o.id))
  if (gone.length) {
    must(await supabase.from('artist_post').delete().in('id', gone.map(o => o.id)))
    const files = gone.map(o => pathOf(o.src)).filter(Boolean)
    if (files.length) await supabase.storage.from(BUCKET).remove(files)   // 사진 지우기는 실패해도 넘어간다
  }

  // 4) 좋아요
  for (const id of s.likes) if (!prev.likes.includes(id)) must(await supabase.from('artist_like').upsert({ post_id: id, user_id: uid }))
  for (const id of prev.likes) if (!s.likes.includes(id)) must(await supabase.from('artist_like').delete().eq('post_id', id).eq('user_id', uid))

  // 5) 커피타임 — 내가 연 것, 내가 참여한 것
  const cWas = new Set(prev.coffee.map(c => c.id)), cNow = new Set(s.coffee.map(c => c.id))
  for (const c of s.coffee) if (!cWas.has(c.id)) must(await supabase.from('artist_coffee').insert({ id: c.id, user_id: uid, at: new Date(c.at).toISOString(), text: c.text }))
  for (const id of cWas) if (!cNow.has(id)) must(await supabase.from('artist_coffee').delete().eq('id', id))
  for (const id of s.joins) if (!prev.joins.includes(id)) must(await supabase.from('artist_coffee_join').upsert({ coffee_id: id, user_id: uid }))
  for (const id of prev.joins) if (!s.joins.includes(id)) must(await supabase.from('artist_coffee_join').delete().eq('coffee_id', id).eq('user_id', uid))

  // 6) 질문 — 내가 남긴 질문, 내가 단 답
  const aWas = new Set(prev.asked.map(q => q.id))
  for (const q of s.asked) if (!aWas.has(q.id)) must(await supabase.from('artist_ask').insert({ id: q.id, to_user: q.to, from_user: uid, q: q.q }))
  const ansWas = Object.fromEntries(prev.answers.map(q => [q.id, q.a]))
  for (const q of s.answers) if (ansWas[q.id] !== q.a) must(await supabase.from('artist_ask').update({ a: q.a }).eq('id', q.id))

  return baselineOf(s)
}

// ── 자리 고르기(상주작가 본인) ──
// 빈 자리를 스스로 잡는다(migration-artist-seat-claim.sql 의 artist_claim_seat). 돌려주는 값: { ok, why }
//   why: 'taken' 누가 먼저 잡음 · 'nofn' 함수가 아직 없음(SQL 실행 전) · 'denied' 상주작가 계정이 아님 · 'error'
export async function claimSeat(seat) {
  const { error } = await supabase.rpc('artist_claim_seat', { p_seat: seat })
  if (!error) return { ok: true }
  const m = `${error.code || ''} ${error.message || ''}`
  if (/seat_taken/.test(m)) return { ok: false, why: 'taken' }
  if (/not_resident/.test(m)) return { ok: false, why: 'denied' }
  if (/PGRST202|42883|Could not find the function/i.test(m)) return { ok: false, why: 'nofn' }
  console.error('자리 고르기 실패', error)
  return { ok: false, why: 'error' }
}

// ── 자리 배정(관리자) ──
export async function loadUsersForSeats() {
  // 자리는 작가만 받는다(대표 본인 포함). 상주작가로 가입한 계정을 위로 올린다.
  const rows = must(await supabase.from('users').select('id, name, role, categories').in('role', ['artist', 'admin']).order('name'))
  const res = u => u.role === 'artist' && (u.categories || []).includes('resident')
  return rows.map(u => ({ ...u, resident: res(u) })).sort((a, b) => b.resident - a.resident)
}

// next = { 자리 id: 계정 id | '' }. 한 사람은 한 자리라, 바뀌는 자리를 먼저 비우고 다시 넣는다.
export async function saveSeats(prevRows, next) {
  const was = Object.fromEntries(prevRows.map(r => [r.seat, r.user_id]))
  const changed = SEATS.map(([seat]) => seat).filter(seat => (was[seat] || '') !== (next[seat] || ''))
  if (!changed.length) return
  const clear = changed.filter(seat => was[seat])
  if (clear.length) must(await supabase.from('artist_seat').delete().in('seat', clear))
  const rows = changed.filter(seat => next[seat]).map(seat => ({ seat, user_id: next[seat], updated_at: new Date().toISOString() }))
  if (rows.length) must(await supabase.from('artist_seat').insert(rows))
}
