// 비가입자가 지나간 길목 — 이름·순서·읽는 규칙 (2027-01-01)
// 표·함수 = migration-guest-steps.sql · 기록 = /api/visit/step · 숫자 = /api/admin/guest-steps
// 보내기 = lib/guestStepSend.js(guestStep) · 화면 곳곳의 누름을 읽는 곳 = components/GuestSteps.jsx
// ⚠️ 길목을 더하면 여기 STEPS 에만 넣으면 서버가 받는다(목록에 없는 이름은 버린다).

// funnel = 신청으로 가는 큰 길(관리자 홈 맨 위 줄기) · 나머지는 곁가지(둘러본 것)
export const STEPS = [
  { key: 'home',          label: '첫 화면 도착',            funnel: true },
  { key: 'class_icon',    label: '수업 아이콘 누름',         funnel: true },
  { key: 'course_name',   label: '수업 이름 누름' },
  { key: 'course_info',   label: '「수업 내용」으로' },
  { key: 'course_book',   label: '「수업 신청」으로' },
  { key: 'week_day',      label: '주간 날짜 누름' },
  { key: 'home_time',     label: '첫 화면 예약 창에서 시간 고름' },
  { key: 'book_btn',      label: '「수업 예약하기」 누름' },
  { key: 'curriculum',    label: '수업 내용 화면 도착' },
  { key: 'calendar',      label: '예약 달력 도착',           funnel: true },
  { key: 'cal_course',    label: '달력에서 수업 고름',        funnel: true },
  { key: 'cal_time',      label: '달력에서 시간 고름',        funnel: true },
  { key: 'guest_request', label: '비회원 신청 창 열림' },
  { key: 'guest_sent',    label: '비회원 신청 보냄' },
  { key: 'signup',        label: '가입 화면 도착',           funnel: true },
  { key: 'login',         label: '로그인 화면 도착' },
  { key: 'signup_done',   label: '가입 완료',               funnel: true },
  { key: 'notice_go',     label: '새해 인사 창에서 수업 보기' },
  { key: 'scene',         label: '3D 장면 만져 봄' },
  { key: 'teachers',      label: '강사진 소개 열어 봄' },
  { key: 'class_photos',  label: '수업 사진 열어 봄' },
  { key: 'photo_book',    label: '수업 사진에서 신청으로' },
  { key: 'event_photos',  label: '행사 사진 열어 봄' },
  { key: 'video',         label: '영상 카드 열어 봄' },
  { key: 'location',      label: '오시는 길 열어 봄' },
]
export const STEP_KEYS = new Set(STEPS.map(s => s.key))
export const stepLabel = key => STEPS.find(s => s.key === key)?.label || key
export const STEP_DAYS = 30 // 관리자 화면이 보는 최근 며칠

// 고른 것(수업 이름 등) — 짧게, 글자·숫자·빈칸만
export const cleanDetail = v => (typeof v === 'string' ? v : '').replace(/[^\p{L}\p{N} ·()&+-]/gu, '').trim().slice(0, 30)

// 화면에 들어선 것 → 길목
export function stepFromPath(p) {
  if (p === '/castle' || p === '/student' || p === '/') return 'home'
  if (p === '/student/calendar') return 'calendar'
  if (p === '/student/curriculum') return 'curriculum'
  if (p === '/signup') return 'signup'
  if (p === '/login') return 'login'
  return null
}

// 누른 것 → 길목. el = 눌린 곳에서 가장 가까운 단추·링크. 모르면 null
const course = href => { try { return new URL(href, 'http://x').searchParams.get('course') || '' } catch { return '' } }
export function stepFromClick(el) {
  if (!el) return null
  // 길목을 직접 적어 둔 단추·링크(data-guest-step · data-guest-detail)
  if (el.dataset?.guestStep) return { step: el.dataset.guestStep, detail: el.dataset.guestDetail || '' }
  const label = el.getAttribute('aria-label') || ''
  const href = el.tagName === 'A' ? (el.getAttribute('href') || '') : ''
  if (el.closest('[data-class-rail]')) {
    if (href.startsWith('/student/calendar')) return { step: 'course_book', detail: course(href) }
    if (href.startsWith('/student/curriculum')) return course(href) ? { step: 'course_info', detail: course(href) } : null
    if (el.tagName !== 'BUTTON') return null
    if (/ 수업$/.test(label)) return { step: 'class_icon', detail: label.replace(/ 수업$/, '') }
    return { step: 'course_name', detail: el.querySelector('b')?.textContent || '' }
  }
  if (el.hasAttribute('data-loc-btn')) return { step: 'location' }
  if (label === '강사진 소개 보기') return { step: 'teachers' }
  if (label === '수업 사진 보기') return { step: 'class_photos' }
  if (label === '행사 사진 보기') return { step: 'event_photos' }
  if (/영상 보기$/.test(label)) return { step: 'video' }
  if (/일 예약하기/.test(label)) return { step: 'week_day' }
  if (el.tagName === 'BUTTON' && el.textContent.trim() === '수업 예약하기') return { step: 'book_btn' }
  return null
}
