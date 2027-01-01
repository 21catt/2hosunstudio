'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { stepFromClick, stepFromPath } from '../lib/guestSteps'
import { guestStep } from '../lib/guestStepSend'

// 비가입자가 지나간 길목 읽기 — 화면에는 아무것도 그리지 않는다(layout.js 에 한 번).
// 들어선 화면(주소)과 누른 단추·링크를 lib/guestSteps 의 규칙으로 길목 이름으로 바꿔 보낸다.
// 예약 달력 안의 고르기·가입 완료는 그 화면이 직접 guestStep 을 부른다.
export default function GuestSteps() {
  const pathname = usePathname()
  useEffect(() => { const s = stepFromPath(pathname); if (s) guestStep(s) }, [pathname])
  useEffect(() => {
    const onClick = e => {
      const el = e.target?.closest?.('a, button')
      const hit = stepFromClick(el)
      if (hit) guestStep(hit.step, hit.detail)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
