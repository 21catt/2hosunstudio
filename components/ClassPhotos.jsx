'use client'
// 수업 사진 — 메인의 「강사진 소개」 카드 바로 오른쪽 카드. 누르면 수업 사진을 옆으로 넘겨 본다.
//   · 자료 = lib/classPhotos(CLASS_PHOTOS) · 모양·넘기기 = 강사진 소개(teacherIntro.module.css)와 같은 것
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CLASS_PHOTOS } from '../lib/classPhotos'
import { EVENTS, EVENT_COVER } from '../lib/eventPhotos'
import s from './teacherIntro.module.css'

// 행사 사진이 있으면 넓은 화면의 카드 줄을 한 칸 올려 그 밑에 행사 사진 자리를 낸다(강사진 소개·수업 사진 카드에 같은 값을 준다)
export const HAS_EVENT_PHOTOS = EVENTS.some(e => e.photos.length > 0)

// classes = 메인의 수업 아이콘 묶음([{ key, label, names }]) — 사진 창 끝 안내 장에서 그 수업의 예약 달력으로 보낸다
export default function ClassPhotos({ railCount = 0, classes = [] }) {
  return <PhotoCard photos={CLASS_PHOTOS} label="수업 사진" place={s.cardNext} railCount={railCount} book classes={classes} />
}
export function EventPhotos({ railCount = 0 }) {
  return <PhotoCard photos={EVENTS[0]?.photos || []} label="행사 사진" place={s.cardBelow} railCount={railCount} events={EVENTS} cover={EVENT_COVER} />
}

function PhotoCard({ photos, label, place, railCount, events, book, classes, cover }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!photos.length) return null
  return (<>
    <button type="button" className={`${s.card} ${place}`} style={{ '--rail-n': railCount }} aria-label={`${label} 보기`} onClick={() => setOpen(true)}>
      <img src={cover?.src || photos[0].src} alt="" draggable={false} style={{ objectPosition: cover?.at || '50% 40%' }} />
      <span className={s.label}>{label}</span>
    </button>
    {open && createPortal(<Sheet onClose={close} photos={photos} label={label} events={events} book={book} classes={classes} />, document.body)}
  </>)
}

const CALENDAR = '/student/calendar'
const bookHref = name => (name ? `${CALENDAR}?course=${encodeURIComponent(name)}` : CALENDAR) // 그 수업이 골라진 예약 달력

// events 가 있으면(행사 사진) 위에 행사 이름 칩 + 소개 글, 고른 행사의 사진만 넘겨 본다
// book 이면(수업 사진) 창 아래에 늘 「수업 신청하러 가기」 + 마지막 사진 뒤에 안내 한 장(수업 아이콘 → 그 수업의 예약 달력)
function Sheet({ onClose, photos: all, label, events, book, classes = [] }) {
  const rail = useRef(null), closeRef = useRef(null)
  const [at, setAt] = useState(0)
  const [ev, setEv] = useState(0)
  const info = events?.[ev]
  const photos = info ? info.photos : all
  const pick = i => { setEv(i); setAt(0); if (rail.current) rail.current.scrollLeft = 0 }
  const shots = photos.length
  const total = shots + (book ? 1 : 0) // 끝 안내 장까지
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
        {events?.length > 1 && (
          <div className={s.tabs}>
            {events.map((e, i) => <button key={e.key} type="button" aria-pressed={i === ev} onClick={() => pick(i)}>{e.tab || e.title}</button>)}
          </div>
        )}
        {info && (
          <div className={s.caption}>
            <b>{info.title}</b><span>{info.when}</span>
            {info.text && <p>{info.text}</p>}
          </div>
        )}
        <div className={`${s.rail} ${info ? s.railInfo : ''} ${book ? s.railBook : ''}`} ref={rail} onScroll={onScroll}>
          {photos.map((p, i) => (
            <figure key={p.src} className={s.slide}>
              <div className={s.work} style={{ aspectRatio: `${p.w} / ${p.h}` }}><img src={p.src} alt={`${label} ${i + 1}`} loading={i < 2 ? undefined : 'lazy'} draggable={false} /></div>
            </figure>
          ))}
          {book && (
            <div className={`${s.slide} ${s.endCard}`}>
              <b>이런 수업, 같이 해 볼까요?</b>
              <p>{classes.length > 0 ? '마음에 드는 수업을 누르면 날짜와 시간을 고를 수 있어요.' : '예약 달력에서 날짜와 시간을 고를 수 있어요.'}</p>
              {classes.length > 0 && (
                <div className={s.endIcons}>
                  {classes.map(c => (
                    <a key={c.key} href={bookHref(c.names?.[0])} data-guest-step="photo_book" data-guest-detail={`끝 안내 ${c.label}`}>
                      <img src={`/castle-icons/${c.key}.png`} alt="" draggable={false} /><span>{c.label}</span>
                    </a>
                  ))}
                </div>
              )}
              <a className={s.endGo} href={CALENDAR} data-guest-step="photo_book" data-guest-detail="끝 안내 달력">예약 달력 전체 보기</a>
            </div>
          )}
        </div>
        <div className={s.foot}>
          <button type="button" className={s.arrow} aria-label="이전" disabled={at === 0} onClick={() => go(-1)}>‹</button>
          <span className={s.count}>{at >= shots ? '수업 신청' : `${info ? (info.tab || info.title) : label} ${at + 1} / ${shots}`}</span>
          <button type="button" className={s.arrow} aria-label="다음" disabled={at >= total - 1} onClick={() => go(1)}>›</button>
          <button type="button" ref={closeRef} className={s.close} onClick={onClose}>닫기</button>
        </div>
        {book && <a className={s.bookGo} href={CALENDAR} data-guest-step="photo_book" data-guest-detail="아래 단추">수업 신청하러 가기</a>}
      </div>
    </div>
  )
}
