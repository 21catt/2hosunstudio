'use client'
// 3D 홈 — 「오시는 길」. 제목 아래 칩(넓은 화면)·위쪽 단추(휴대폰)를 누르면 주소·길 안내·지도가 든 유리 카드가 뜬다.
//   · 자료 = 관리자 「화실소개」(lib/studioProfile) — 소개 페이지(/intro)와 같은 값. 불러오기 전·실패 = 기본 위치.
//   · 화면을 막지 않는다(딤 없음) — ×·Esc·카드 밖을 누르면 닫힌다. 지도는 카드를 열 때만 불러온다.
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_STUDIO, loadStudioProfile, mapLinks } from '../../lib/studioProfile'
import s from '../../app/castle/castle.module.css'

export function useStudioLocation() {
  const [open, setOpen] = useState(false)
  const [studio, setStudio] = useState(DEFAULT_STUDIO)
  useEffect(() => { let live = true; loadStudioProfile().then(({ profile }) => { if (live && profile?.address) setStudio(profile) }, () => {}); return () => { live = false } }, [])
  return { open, setOpen, studio }
}

export default function LocationCard({ studio, onClose }) {
  const ref = useRef(null)
  const [copied, setCopied] = useState(false)
  const links = mapLinks(studio)
  const full = [studio.address, studio.address_detail].filter(Boolean).join(' ')
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') onClose() }
    const out = e => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('[data-loc-btn]')) onClose() }
    window.addEventListener('keydown', key); window.addEventListener('pointerdown', out, true)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', out, true) }
  }, [onClose])
  async function copy() {
    try { await navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch {}
  }
  return (
    <div ref={ref} className={`${s.locCard} ${s.glass}`} role="dialog" aria-label="오시는 길">
      <div className={s.locHead}>
        <b>오시는 길</b>
        <button className={s.locClose} onClick={onClose} aria-label="닫기">×</button>
      </div>
      <iframe title="스튜디오 위치 지도" src={links.embed} loading="lazy" className={s.locMap} />
      <div className={s.locAddr}>{studio.address}</div>
      {studio.address_detail && <div className={s.locDetail}>{studio.address_detail}</div>}
      {studio.directions && <div className={s.locDir}>{studio.directions}</div>}
      <div className={s.locBtns}>
        <a href={links.naver} target="_blank" rel="noreferrer" className={s.locBtn}>네이버 지도</a>
        <a href={links.kakao} target="_blank" rel="noreferrer" className={s.locBtn}>카카오맵</a>
        <button onClick={copy} className={s.locBtn}>{copied ? '복사됨' : '주소 복사'}</button>
      </div>
    </div>
  )
}
