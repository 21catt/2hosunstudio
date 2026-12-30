// 비가입 방문자 세기 — 날짜·제외 규칙 (2026-12-30)
// 표·함수 = migration-guest-visits.sql · 기록 = /api/visit · 숫자 = /api/admin/visitors

export const VISIT_DAYS = 7 // 관리자 화면에 보여 주는 최근 며칠

const DAY_MS = 86400000

// 한국 시간 날짜 'YYYY-MM-DD' — 기기·서버 시간대와 무관(한국은 서머타임이 없어 늘 +9시간)
export const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10)

// 최근 n일(오늘부터 거꾸로) — 기록이 없는 날은 0. 집계를 시작하기 전 날은 넣지 않는다.
export function recentDays(rows, today, since, n = VISIT_DAYS) {
  const cnt = new Map((rows || []).map(r => [r.day, r.count]))
  const base = Date.parse(today + 'T00:00:00Z')
  const out = []
  for (let i = 0; i < n; i++) {
    const day = new Date(base - i * DAY_MS).toISOString().slice(0, 10)
    if (i > 0 && (!since || day < since)) break
    out.push({ day, count: cnt.get(day) || 0 })
  }
  return out
}

export const isVisitorId = v =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)

// 검색 로봇·링크 미리보기. ⚠️ 카카오톡 안 브라우저(UA 에 KAKAOTALK)는 사람이다 — 미리보기 수집기(kakaotalk-scrap)만 거른다.
const BOT = /(?<!cu)bot|crawl|spider|slurp|yeti|daum(?:oa)?\/|kakaotalk-scrap|facebookexternalhit|facebookcatalog|whatsapp\/|bingpreview|headless|lighthouse|pagespeed|google-inspectiontool|mediapartners|^curl|^wget|python-|node-fetch|^node$|axios|go-http-client/i
export const isBotUA = ua => !ua || BOT.test(ua)

// 로그인·직원 화면으로 바로 온 사람은 이미 회원이다 — 세지 않는다
export const isMemberPath = p => /^\/(admin|teacher|artist|login|reset-password)(\/|$)/.test(p || '')
