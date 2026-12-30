'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { isMemberPath, isVisitorId, kstDay } from '../lib/visit'

// 비가입 방문자 세기 — 화면에는 아무것도 그리지 않는다(layout.js 에 한 번).
// 앱 틀 밖의 독립 HTML 은 public/visit-ping.js 가 같은 규칙으로 센다 — 규칙을 바꾸면 둘 다.
// 로그인 중이거나, 이 브라우저에서 로그인한 적이 있으면(로그아웃한 회원) 보내지 않는다.
// 회원이 로그인 전에 둘러봐 이미 세어졌으면, 로그인한 것을 처음 본 때 그 기록을 지운다(forget).
const ID = '2hs_visitor'         // 임의 번호
const SENT = '2hs_visit_day'     // 마지막으로 센 날(한국 시간)
const MEMBER = '2hs_member'      // 로그인한 적 있음

let busy = false
let failedDay = ''               // 실패한 날은 페이지를 새로 열 때까지 다시 보내지 않는다

async function forget(session) {
  const id = localStorage.getItem(ID)
  if (!isVisitorId(id)) return
  const res = await fetch('/api/visit', {
    method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ id }), keepalive: true,
  })
  // 지워졌을 때만 번호를 버린다 — 실패하면 다음 화면에서 다시 지운다
  if (res.ok && (await res.json()).ok) { localStorage.removeItem(ID); localStorage.removeItem(SENT) }
}

async function ping() {
  if (busy) return
  busy = true
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) { localStorage.setItem(MEMBER, '1'); await forget(session); return }
    const day = kstDay()
    if (localStorage.getItem(MEMBER) || localStorage.getItem(SENT) === day || failedDay === day) return
    if (navigator.webdriver || isMemberPath(location.pathname)) return
    let id = localStorage.getItem(ID)
    if (!isVisitorId(id)) {
      id = crypto.randomUUID()
      localStorage.setItem(ID, id) // 저장이 막힌 브라우저면 여기서 멈춘다 — 열 때마다 새 사람으로 세지 않게
    }
    failedDay = day
    const res = await fetch('/api/visit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true,
    })
    if (res.ok && (await res.json()).ok) { localStorage.setItem(SENT, day); failedDay = '' }
  } catch {
    // 방문 기록은 덤이다 — 실패해도 화면은 그대로
  } finally {
    busy = false
  }
}

export default function VisitPing() {
  const pathname = usePathname()
  useEffect(() => { ping() }, [pathname])
  // 켜 둔 채 자정을 넘기고 돌아온 경우
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') ping() }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  return null
}
