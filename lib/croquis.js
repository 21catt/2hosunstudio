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
