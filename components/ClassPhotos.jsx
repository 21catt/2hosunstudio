'use client'
// 수업 사진 — 메인의 「강사진 소개」 카드 바로 오른쪽 카드. 누르면 수업 사진을 옆으로 넘겨 본다.
//   · 자료 = lib/classPhotos(CLASS_PHOTOS) · 모양·넘기기 = 강사진 소개(teacherIntro.module.css)와 같은 것
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CLASS_PHOTOS } from '../lib/classPhotos'
import { EVENT_PHOTOS, EVENT_INFO } from '../lib/eventPhotos'
import s from './teacherIntro.module.css'

// 행사 사진이 있으면 넓은 화면의 카드 줄을 한 칸 올려 그 밑에 행사 사진 자리를 낸다(강사진 소개·수업 사진 카드에 같은 값을 준다)
export const HAS_EVENT_PHOTOS = EVENT_PHOTOS.length > 0

export default function ClassPhotos({ railCount = 0 }) {
  return <PhotoCard photos={CLASS_PHOTOS} label="수업 사진" place={`${s.cardNext} ${HAS_EVENT_PHOTOS ? s.lifted : ''}`} railCount={railCount} />
}
export function EventPhotos({ railCount = 0 }) {
  return <PhotoCard photos={EVENT_PHOTOS} label="행사 사진" place={s.cardBelow} railCount={railCount} info={EVENT_INFO} />
}

function PhotoCard({ photos, label, place, railCount, info }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!photos.length) return null
  return (<>
    <button type="button" className={`${s.card} ${place}`} style={{ '--rail-n': railCount }} aria-label={`${label} 보기`} onClick={() => setOpen(true)}>
      <img src={photos[0].src} alt="" draggable={false} style={{ objectPosition: '50% 40%' }} />
      <span className={s.label}>{label}</span>
    </button>
    {open && createPortal(<Sheet onClose={close} photos={photos} label={label} info={info} />, document.body)}
  </>)
}

function Sheet({ onClose, photos, label, info }) {
  const rail = useRef(null), closeRef = useRef(null)
  const [at, setAt] = useState(0)
  const total = photos.length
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
    <div className={s.back} role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className={s.stage} onClick={e => e.stopPropagation()}>
        {info && (
          <div className={s.caption}>
            <b>{info.title}</b><span>{info.when}</span>
            <p>{info.text}</p>
          </div>
        )}
        <div className={`${s.rail} ${info ? s.railInfo : ''}`} ref={rail} onScroll={onScroll}>
          {photos.map((p, i) => (
            <figure key={p.src} className={s.slide}>
              <div className={s.work} style={{ aspectRatio: `${p.w} / ${p.h}` }}><img src={p.src} alt={`${label} ${i + 1}`} loading={i < 2 ? undefined : 'lazy'} draggable={false} /></div>
            </figure>
          ))}
        </div>
        <div className={s.foot}>
          <button type="button" className={s.arrow} aria-label="이전" disabled={at === 0} onClick={() => go(-1)}>‹</button>
          <span className={s.count}>{label} {at + 1} / {total}</span>
          <button type="button" className={s.arrow} aria-label="다음" disabled={at >= total - 1} onClick={() => go(1)}>›</button>
          <button type="button" ref={closeRef} className={s.close} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
