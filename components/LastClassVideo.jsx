'use client'
// 「2026년 마지막 수업」 영상 — 새해 인사 팝업을 닫은 사람의 메인에 작은 영상 카드로 떠 있고, 누르면 크게 재생된다(2026-12-31 사용자 요청).
//   · 영상엔 소리가 없다 — 지금 나오는 배경음악(lib/sharedMusic)이 끊기지 않고 이어진다.
//   · 새해 인사와 같은 기간에만 보인다(lib/notices 의 until). ✕ 로 닫으면 이 기기에서는 다시 안 뜬다.
//   · 영상 파일은 누를 때 내려받는다(카드는 표지 그림만).
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { noticeDismissed, dismissNotice, NOTICE_CLOSED, POPUP_NOTICES } from '../lib/notices'
import s from './lastClassVideo.module.css'

const GREETING = 'newyear-2027-greeting'
const ID = 'lastclass-2026-video'   // 닫음 기억 — 공지와 같은 방식

const inPeriod = () => {
  const n = POPUP_NOTICES.find(x => x.id === GREETING), d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return !!n && n.from <= today && today <= n.until
}

// place = 'castle'(3D 홈) | 'classic'(예전 홈) — 3D 홈은 장면 위에 뜬 카드, 예전 홈은 목록 안의 가로 줄(떠 있으면 신청 단추를 가린다)
export default function LastClassVideo({ place = 'castle' }) {
  const [show, setShow] = useState(false)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useEffect(() => {
    const check = () => setShow(inPeriod() && noticeDismissed(GREETING) && !noticeDismissed(ID))
    check()
    window.addEventListener(NOTICE_CLOSED, check)   // 인사를 닫는 그 순간 카드가 나타난다
    return () => window.removeEventListener(NOTICE_CLOSED, check)
  }, [])

  if (!show) return null
  return (<>
    <div className={`${s.card} ${place === 'classic' ? s.classic : s.castle}`}>
      <button type="button" className={s.thumb} aria-label="2026년 마지막 수업 영상 보기" onClick={() => setOpen(true)}>
        <img src="/lastclass/2026.jpg" alt="" draggable={false} />
        <span className={s.play} aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 1.4v9.2L10.6 6z" fill="currentColor" /></svg></span>
        <span className={s.label}>2026년{place === 'classic' ? ' ' : <br />}마지막 수업{place === 'classic' && <small>올해 마지막 날의 화실 · 28초</small>}</span>
      </button>
      <button type="button" className={s.hide} aria-label="영상 카드 닫기" onClick={() => { dismissNotice(ID); setShow(false) }}><span aria-hidden="true">×</span></button>
    </div>
    {/* 3D 홈은 자기만의 층을 만들므로 body 로 꺼내 그린다 — 팔레트 단추가 영상 위에 뜨지 않게 */}
    {open && createPortal(<Player onClose={close} />, document.body)}
  </>)
}

function Player({ onClose }) {
  const ref = useRef(null), closeRef = useRef(null)
  const [ended, setEnded] = useState(false)
  useEffect(() => {
    const back = document.activeElement
    closeRef.current?.focus()
    const key = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
  }, [onClose])
  return (
    <div className={s.back} role="dialog" aria-modal="true" aria-label="2026년 마지막 수업 영상" onClick={onClose}>
      <div className={s.stage} onClick={e => e.stopPropagation()}>
        <video ref={ref} className={s.video} src="/lastclass/2026.mp4" poster="/lastclass/2026.jpg" autoPlay muted playsInline
          onEnded={() => setEnded(true)} onPlay={() => setEnded(false)}
          onClick={() => { const v = ref.current; if (v.paused) v.play().catch(() => {}); else v.pause() }} />
        <div className={s.row}>
          {ended && <button type="button" className={s.quiet} onClick={() => ref.current?.play().catch(() => {})}>다시 보기</button>}
          <button type="button" ref={closeRef} className={s.close} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
