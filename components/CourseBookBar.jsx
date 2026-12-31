'use client'
// 수업 내용을 읽는 동안 아래에 늘 떠 있는 신청 줄 — 시간을 누르면 그 요일·시간이 골라진 예약 달력으로, 「수업 신청」은 가장 가까운 날로.
// 카드의 맨 끝 요소라 다 읽으면 시간표 아래에 자연스럽게 자리 잡는다(예약 단추가 두 벌이 되지 않게).
// ⚠️ 부모 카드가 overflow: hidden 이면 떠 있지 못한다(clip 이어야 함 — CoreCourseCard 머리말).
const DOW_KO = ['일', '월', '화', '수', '목', '금', '토']

export function weeklySlots(schedules) {
  const seen = new Set()
  return (schedules || []).filter(s => {
    const k = `${s.day_of_week}|${s.start_time}`
    if (s.day_of_week == null || !s.start_time || seen.has(k)) return false
    seen.add(k); return true
  }).sort((a, b) => ((a.day_of_week + 6) % 7) - ((b.day_of_week + 6) % 7) || a.start_time.localeCompare(b.start_time))
}

export default function CourseBookBar({ schedules, onBook, ink = false }) {
  const slots = weeklySlots(schedules)
  const main = ink ? '#2b2433' : 'var(--ac)'
  return (
    <div style={{ position: 'sticky', bottom: 'calc(92px + env(safe-area-inset-bottom))', zIndex: 4, margin: '0 8px 10px', padding: 6, borderRadius: 18,
      display: 'flex', alignItems: 'center', gap: 8, background: ink ? 'rgba(255,255,255,0.96)' : 'var(--surf)',
      border: `1px solid ${ink ? 'rgba(43,36,51,0.12)' : 'var(--line)'}`, boxShadow: '0 10px 26px -10px rgba(43,36,51,0.45)' }}>
      {slots.length > 0 && (
        <div className="no-scrollbar" role="group" aria-label="신청 시간" style={{ flex: 1, minWidth: 0, display: 'flex', gap: 5, overflowX: 'auto' }}>
          {slots.map(s => (
            <button key={`${s.day_of_week}${s.start_time}`} type="button" onClick={() => onBook(s.day_of_week, s.start_time)}
              aria-label={`${DOW_KO[s.day_of_week]}요일 ${s.start_time.slice(0, 5)} 신청하기`}
              style={{ flexShrink: 0, minHeight: 42, padding: '0 11px', borderRadius: 12, border: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700,
                fontVariantNumeric: 'tabular-nums', background: ink ? 'rgba(43,36,51,0.07)' : 'var(--acBg)', color: ink ? '#2b2433' : 'var(--acTx)' }}>
              {DOW_KO[s.day_of_week]} {s.start_time.slice(0, 5)}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => onBook()}
        style={{ flex: slots.length ? '0 0 auto' : 1, minHeight: 42, padding: '0 16px', borderRadius: 12, border: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, background: main, color: '#fff' }}>
        수업 신청
      </button>
    </div>
  )
}
