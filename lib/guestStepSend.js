'use client'
import { supabase } from './supabase'
import { isVisitorId } from './visit'
import { STEP_KEYS, cleanDetail } from './guestSteps'

// 비가입자가 지난 길목 한 곳을 보낸다 — 화면에는 아무 영향이 없다(실패해도 조용히).
// 방문자 세기(components/VisitPing)와 같은 임의 번호·같은 제외 규칙: 로그인 중이거나 로그인한 적 있는 브라우저는 보내지 않는다.
// force = 가입을 막 끝낸 순간(이미 로그인된 상태)에 「가입 완료」 한 번을 남길 때만.
const ID = '2hs_visitor', MEMBER = '2hs_member', SEEN = '2hs_steps_seen'

export async function guestStep(step, detail = '', { force = false } = {}) {
  try {
    if (!STEP_KEYS.has(step) || navigator.webdriver) return
    const d = cleanDetail(detail)
    const id = localStorage.getItem(ID)
    if (!force) {
      if (localStorage.getItem(MEMBER)) return
      const { data: { session } } = await supabase.auth.getSession()
      if (session) return
    }
    // 번호는 방문자 세기가 만든다 — 아직 없으면(첫 화면이 막 뜬 순간) 같은 자리에 만들어 둔다
    let vid = id
    if (!isVisitorId(vid)) { if (force) return; vid = crypto.randomUUID(); localStorage.setItem(ID, vid) }
    // 이 창에서 이미 보낸 길목은 다시 보내지 않는다
    const key = `${step}|${d}`
    const seen = (sessionStorage.getItem(SEEN) || '').split('\n')
    if (seen.includes(key)) return
    sessionStorage.setItem(SEEN, [...seen, key].join('\n'))
    fetch('/api/visit/step', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: vid, step, detail: d }), keepalive: true,
    }).catch(() => {})
  } catch {
    // 길목 기록은 덤이다 — 실패해도 화면은 그대로
  }
}
