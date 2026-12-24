// 온라인 인체 크로키 — 신청 페이지(public/croquis.html)·서버(/api/croquis)·관리자(/admin/croquis)가 같이 쓰는 값.
export const CROQUIS_TERM = '2027-01'
export const CROQUIS_PRICE = 35000
export const CROQUIS_CAPACITY = 20 // 두 반을 합친 정원
export const CROQUIS_SLOTS = {
  fri_day: '금요일 낮 2:00~3:30',
  mon_evening: '월요일 저녁 8:30~10:00',
}
export const CROQUIS_STATUS = {
  pending: { label: '입금 대기', color: '#8a5a00', bg: '#fff1d6' },
  confirmed: { label: '확정', color: '#1d6b3f', bg: '#dff5e6' },
  waiting: { label: '대기자', color: '#3b4a8a', bg: '#e6eaff' },
  cancelled: { label: '취소', color: '#666', bg: '#eee' },
}
export const fmtPhone = p => String(p || '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')

// ── 수업 진행 ──
export const CROQUIS_SESSIONS = ['무게중심과 콘트라포스토', '빈드로잉과 리듬', '토르소 앞면', '토르소 뒷면']
export const CROQUIS_STEPS = [
  { name: '첫 크로키', min: 10, desc: '설명 없이 먼저 그립니다' },
  { name: '조형감', min: 15, desc: '덩어리와 방향을 먼저 봅니다' },
  { name: '해부학', min: 15, desc: '오늘 그릴 부분만 배웁니다' },
  { name: '크로키', min: 35, desc: '같은 포즈부터 다시 그립니다' },
  { name: '과제 보기', min: 15, desc: '3~4점을 같이 봅니다' },
]
export function youtubeId(v) {
  const s = String(v || '').trim()
  if (/^[\w-]{11}$/.test(s)) return s
  const m = s.match(/^https?:\/\/(?:www\.|m\.|studio\.)?(?:youtube\.com|youtu\.be)\/(?:.*?[?&]v=|live\/|embed\/|shorts\/|video\/)?([\w-]{11})(?![\w-])/)
  return m ? m[1] : null
}
export const CROQUIS_PAIR_MAX = 12
export function mergeCroquisPage(c) {
  const url = v => (typeof v === 'string' && v.startsWith('https://') ? v : null)
  return {
    hero: url(c?.hero),
    pairs: (Array.isArray(c?.pairs) ? c.pairs : [])
      .map(p => ({ id: String(p?.id || ''), before: url(p?.before), after: url(p?.after), caption: String(p?.caption || '').slice(0, 60) })),
  }
}

// 체험 방송 — 수업 진행에서 시간을 이걸로 고르면 신청·입금 없이 이름만 넣고 누구나 볼 수 있다.
export const CROQUIS_TRIAL = 'trial'
export const CROQUIS_TRIAL_LABEL = '체험 방송 · 누구나 볼 수 있어요'
