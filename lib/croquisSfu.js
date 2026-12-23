// 서버 전용 — Cloudflare Realtime(영상 중계) 호출. 앱 비밀키는 여기서만 쓰고 브라우저로 보내지 않는다.
// Vercel 환경변수: CF_REALTIME_APP_ID, CF_REALTIME_APP_SECRET
export const SFU_TRACKS = ['screen', 'voice']
const BASE = process.env.CF_REALTIME_BASE || 'https://rtc.live.cloudflare.com/v1'
export const sfuReady = () => !!(process.env.CF_REALTIME_APP_ID && process.env.CF_REALTIME_APP_SECRET)

export async function sfu(method, path, body) {
  if (!sfuReady()) throw new Error('CF_REALTIME_APP_ID / CF_REALTIME_APP_SECRET 이 없습니다')
  const res = await fetch(`${BASE}/apps/${process.env.CF_REALTIME_APP_ID}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.CF_REALTIME_APP_SECRET}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok || d.errorCode) throw new Error(`sfu ${res.status} ${d.errorCode || ''} ${d.errorDescription || ''}`)
  return d
}
