// 비가입 방문자 세기 — 앱 틀(layout.js) 밖의 독립 HTML(croquis.html · croquis-live.html)용.
// 규칙·저장 이름은 components/VisitPing.jsx 와 같아야 한다(같은 사람을 두 번 세지 않게).
(async () => {
  try {
    const L = localStorage
    if (L.getItem('2hoson-studio-auth')) { L.setItem('2hs_member', '1'); return }
    const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10) // 한국 시간
    if (L.getItem('2hs_member') || L.getItem('2hs_visit_day') === day || navigator.webdriver) return
    let id = L.getItem('2hs_visitor')
    if (!id) { id = crypto.randomUUID(); L.setItem('2hs_visitor', id) }
    const res = await fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true })
    if (res.ok && (await res.json()).ok) L.setItem('2hs_visit_day', day)
  } catch { /* 방문 기록은 덤이다 — 실패해도 화면은 그대로 */ }
})()
