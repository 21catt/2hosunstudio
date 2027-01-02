'use client'
// 3D 홈 「첫 수업」 띠 — 가입은 했지만 아직 수업을 신청한 적 없는 사람에게만 보인다(2026-12-30).
// 가장 가까운 빈자리 하나와 남은 자리를 사실 그대로 적고, 누르면 그 날짜의 예약 패널이 열린다.
// 판정·자리 계산은 예약 패널과 같은 규칙(lib/myClasses). 재촉하지 않는다 — 닫으면 그날은 다시 안 뜬다(이 기기).
import { useEffect, useMemo, useState } from 'react'
import { firstOpening, shortDay, ymd } from '../../lib/myClasses'
import { isTeacher } from '../../lib/roles'
import b from './booking.module.css'

const HIDE_KEY = '2hs_first_band_hide'   // 값 = 닫은 날짜(YYYY-MM-DD)

// 아직 수업을 신청한 적 없는 가입자인가 — 취소한 것만 있는 사람도 포함(ctx.mine 은 취소 제외). 강사·오너·작가 계정은 대상이 아니다
export const isNewcomer = (user, ctx) => !!user && !!ctx && ctx.mine.length === 0 && !isTeacher(user) && user.user_metadata?.role !== 'artist'

export default function FirstClassBand({ ctx, onOpen }) {
  const today = ymd(new Date())
  const [hidden, setHidden] = useState(true)   // 저장값을 읽기 전엔 그리지 않는다(깜빡임 방지)
  useEffect(() => { try { setHidden(localStorage.getItem(HIDE_KEY) === today) } catch { setHidden(false) } }, [today])
  const pick = useMemo(() => ctx ? firstOpening(ctx, today) : null, [ctx, today])
  if (hidden || !ctx) return null

  const close = () => { try { localStorage.setItem(HIDE_KEY, today) } catch {} setHidden(true) }
  const seat = pick?.status.left ? ` · ${pick.status.left}자리 남음` : ''
  return (
    <section data-home-band className={`${b.nextCard} ${b.firstCard}`} aria-label="첫 수업 안내">
      <div className={b.firstHead}>
        <span className={b.nextLabel}>아직 첫 수업 전이에요</span>
        <button className={b.firstClose} aria-label="오늘은 닫기" onClick={close}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className={b.nextRow} style={{ paddingBottom: 8 }}>
        {pick ? (
          <div className={b.nextText}><b>{pick.course.name}</b><span>가까운 수업 · {shortDay(pick.ds)} {pick.schedule.start_time}{seat}</span></div>
        ) : (
          <div className={b.nextText}><b>수업 둘러보기</b><span>2주 안에 열린 자리가 없어요 · 달력에서 다음 날짜를 볼 수 있어요</span></div>
        )}
        <button className={b.nextBook} onClick={() => onOpen(pick?.ds)}>수업 보기</button>
      </div>
    </section>
  )
}
