'use client'
// 강사 소개 — 메인에 영상 카드와 같은 모양의 작은 카드로 떠 있고, 누르면 소개 카드 → 포트폴리오를 옆으로 넘겨 본다.
//   · 자료 = lib/teachers(TEACHERS). 강사가 둘 이상이면 위에 이름 칩이 생긴다.
//   · 작품 그림은 화면을 열 때 내려받는다(메인에는 작은 사진 한 장만).
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TEACHERS } from '../lib/teachers'
import { HAS_EVENT_PHOTOS } from './ClassPhotos'
import s from './teacherIntro.module.css'

export default function TeacherIntro({ onBook, railCount = 0 }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!TEACHERS.length) return null
  return (<>
    <button type="button" className={`${s.card} ${HAS_EVENT_PHOTOS ? s.lifted : ''}`} style={{ '--rail-n': railCount }} aria-label="강사진 소개 보기" onClick={() => setOpen(true)}>
      <img src={TEACHERS[0].photo} alt="" draggable={false} />
      <span className={s.label}>강사진<span className={s.more}> 소개</span></span>
    </button>
    {open && createPortal(<Sheet onClose={close} onBook={onBook} />, document.body)}
  </>)
}

function Sheet({ onClose, onBook }) {
  const rail = useRef(null), closeRef = useRef(null)
  const [who, setWho] = useState(0)
  const [at, setAt] = useState(0)
  const t = TEACHERS[who], total = 1 + t.works.length
  const go = useCallback(d => { const r = rail.current; if (!r) return; const w = r.firstElementChild?.offsetWidth || 1; r.scrollBy({ left: d * (w + 14), behavior: 'smooth' }) }, [])
  useEffect(() => {
    const back = document.activeElement
    closeRef.current?.focus()
    const key = e => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
  }, [onClose, go])
  useEffect(() => { rail.current?.scrollTo({ left: 0 }); setAt(0) }, [who])
  const onScroll = () => { const r = rail.current; if (!r) return; const w = r.firstElementChild?.offsetWidth || 1; setAt(Math.min(total - 1, Math.round(r.scrollLeft / (w + 14)))) }
  return (
    <div className={s.back} role="dialog" aria-modal="true" aria-label="강사진 소개" onClick={onClose}>
      <div className={s.stage} onClick={e => e.stopPropagation()}>
        {TEACHERS.length > 1 && (
          <div className={s.tabs}>{TEACHERS.map((x, i) => <button key={x.key} type="button" aria-pressed={i === who} onClick={() => setWho(i)}>{x.name}</button>)}</div>
        )}
        <div className={s.rail} ref={rail} onScroll={onScroll}>
          <article className={s.slide}>
            <div className={s.body}>
              <div className={s.head}>
                <img className={s.photo} src={t.photo} alt="" draggable={false} />
                <div>
                  <div className={s.role}>{t.role}</div>
                  <h3>{t.name}</h3>
                </div>
              </div>
              <ul className={s.career}>{t.career.map(c => <li key={c}>{c}</li>)}</ul>
              {t.classes.length > 0 && <>
                <div className={s.sub}>담당 수업</div>
                <ul className={s.classes}>{t.classes.map(c => <li key={c.name}><b>{c.name}</b><span>{c.line}</span></li>)}</ul>
              </>}
              {t.note && <div className={s.note}>{t.note}</div>}
              <div className={s.acts}>
                <button type="button" className={s.ghost} onClick={() => go(1)}>포트폴리오 보기 →</button>
                {onBook && <button type="button" className={s.book} onClick={() => { onClose(); onBook(t) }}>수업 보기</button>}
              </div>
            </div>
          </article>
          {t.works.map((w, i) => (
            <figure key={w.src} className={s.slide}>
              <div className={s.work} style={{ aspectRatio: `${w.w} / ${w.h}` }}><img src={w.src} alt={w.title || `${t.name} 작품 ${i + 1}`} loading="lazy" draggable={false} /></div>
              <figcaption>{w.title && <b>{w.title}</b>}<span>{t.role} {t.name} · {i + 1} / {t.works.length}</span></figcaption>
            </figure>
          ))}
        </div>
        <div className={s.foot}>
          <button type="button" className={s.arrow} aria-label="이전" disabled={at === 0} onClick={() => go(-1)}>‹</button>
          <span className={s.count}>{at === 0 ? '소개' : `포트폴리오 ${at} / ${t.works.length}`}</span>
          <button type="button" className={s.arrow} aria-label="다음" disabled={at >= total - 1} onClick={() => go(1)}>›</button>
          <button type="button" ref={closeRef} className={s.close} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
