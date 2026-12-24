// 서버 전용 — Cloudflare Realtime(영상 중계) 호출. 앱 비밀키는 여기서만 쓰고 브라우저로 보내지 않는다.
// Vercel 환경변수: CF_REALTIME_APP_ID, CF_REALTIME_APP_SECRET
export const SFU_TRACKS = ['screen', 'voice']
export const SFU_TALK = 'talk' // 발언을 허락받은 수강생의 목소리
const BASE = process.env.CF_REALTIME_BASE || 'https://rtc.live.cloudflare.com/v1'
export const sfuReady = () => !!(process.env.CF_REALTIME_APP_ID && process.env.CF_REALTIME_APP_SECRET)

export async function sfu(method, path, body) {
  if (!sfuReady()) throw new Error('CF_REALTIME_APP_ID / CF_REALTIME_APP_SECRET 이 없습니다')
  // 붙여 넣다 딸려 온 빈칸·줄바꿈은 떼고 쓴다
  const res = await fetch(`${BASE}/apps/${process.env.CF_REALTIME_APP_ID.trim()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.CF_REALTIME_APP_SECRET.trim()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok || d.errorCode) {
    const e = new Error(`sfu ${res.status} ${d.errorCode || ''} ${d.errorDescription || ''}`)
    e.status = res.status
    e.detail = String(d.errorCode || d.errorDescription || '').slice(0, 80)
    throw e
  }
  return d
}
