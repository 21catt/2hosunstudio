'use client'
// 수업 사진 — 메인의 「강사진 소개」 카드 바로 오른쪽 카드. 누르면 수업 사진을 옆으로 넘겨 본다.
//   · 자료 = lib/classPhotos(CLASS_PHOTOS) · 모양·넘기기 = 강사진 소개(teacherIntro.module.css)와 같은 것
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CLASS_PHOTOS } from '../lib/classPhotos'
import s from './teacherIntro.module.css'

export default function ClassPhotos({ railCount = 0 }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!CLASS_PHOTOS.length) return null
  return (<>
    <button type="button" className={`${s.card} ${s.cardNext}`} style={{ '--rail-n': railCount }} aria-label="수업 사진 보기" onClick={() => setOpen(true)}>
      <img src={CLASS_PHOTOS[0].src} alt="" draggable={false} style={{ objectPosition: '50% 40%' }} />
      <span className={s.label}>수업 사진</span>
    </button>
    {open && createPortal(<Sheet onClose={close} />, document.body)}
  </>)
}

function Sheet({ onClose }) {
  const rail = useRef(null), closeRef = useRef(null)
  const [at, setAt] = useState(0)
  const total = CLASS_PHOTOS.length
  const go = useCallback(d => { const r = rail.current; if (!r) return; const w = r.firstElementChild?.offsetWidth || 1; r.scrollBy({ left: d * (w + 14), behavior: 'smooth' }) }, [])
  useEffect(() => {
    const back = document.activeElement
    closeRef.current?.focus()
    const key = e => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
  }, [onClose, go])
  const onScroll = () => { const r = rail.current; if (!r) return; const w = r.firstElementChild?.offsetWidth || 1; setAt(Math.min(total - 1, Math.round(r.scrollLeft / (w + 14)))) }
  return (
    <div className={s.back} role="dialog" aria-modal="true" aria-label="수업 사진" onClick={onClose}>
      <div className={s.stage} onClick={e => e.stopPropagation()}>
        <div className={s.rail} ref={rail} onScroll={onScroll}>
          {CLASS_PHOTOS.map((p, i) => (
            <figure key={p.src} className={s.slide}>
              <div className={s.work} style={{ aspectRatio: `${p.w} / ${p.h}` }}><img src={p.src} alt={`수업 사진 ${i + 1}`} loading={i < 2 ? undefined : 'lazy'} draggable={false} /></div>
            </figure>
          ))}
        </div>
        <div className={s.foot}>
          <button type="button" className={s.arrow} aria-label="이전" disabled={at === 0} onClick={() => go(-1)}>‹</button>
          <span className={s.count}>수업 사진 {at + 1} / {total}</span>
          <button type="button" className={s.arrow} aria-label="다음" disabled={at >= total - 1} onClick={() => go(1)}>›</button>
          <button type="button" ref={closeRef} className={s.close} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
