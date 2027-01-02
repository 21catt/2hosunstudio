// 온라인 예약에서 미리 빼 두는 자리 — 드로잉·페인팅 수업은 정원 중 2자리를 온라인으로 받지 않는다(2027-01-02 사용자 결정).
//   실제로 막는 자리다: 정원 5 → 온라인 3명까지. 자리 표시는 「5자리 중 2자리 찬 것」으로 시작한다.
//   자리를 세거나 막는 화면은 전부 여기를 지난다(달력 · 3D 홈 · 예전 홈 셋). 관리자 화면은 실제 예약 수 그대로.
export const HELD_SEATS = 2
const HELD_CATEGORIES = new Set(['drawing', 'painting'])

export function heldSeats(course) {
  const max = course?.max_count || 0
  if (!HELD_CATEGORIES.has(course?.category) || !max) return 0
  return Math.min(HELD_SEATS, max - 1) // 정원이 아주 작아도 한 자리는 받는다
}
// 온라인으로 받을 수 있는 사람 수(정원 없는 수업 = 끝없음)
export const onlineMax = course => course?.max_count ? course.max_count - heldSeats(course) : Infinity
export const isSeatFull = (course, taken) => taken >= onlineMax(course)
