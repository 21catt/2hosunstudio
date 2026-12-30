'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loadOpenStudio } from '../../lib/artistStudio'
import '../../components/artistStudio/studio.css'

// 오픈 스튜디오 — 로그인 없이 보는 작업실. 작가가 공개로 고른 기록만 나온다.
// 읽는 길은 DB 함수 artist_open_studio() 하나(lib/artistStudio.js loadOpenStudio). 이름표·시각은 내보내지 않는다.
export default function OpenStudioPage() {
  const router = useRouter()
  const root = useRef(null)
  const [status, setStatus] = useState('loading')   // loading | ready | empty | error

  useEffect(() => {
    let alive = true, eng = null, poll = null
    ;(async () => {
      let remote
      try { remote = await loadOpenStudio() }
      catch (e) { console.error('오픈 스튜디오 불러오기 실패', e); if (alive) setStatus('error'); return }
      if (!remote.seats.length) { if (alive) setStatus('empty'); return }
      const { mountStudio } = await import('../../components/artistStudio/engine')
      if (!alive || !root.current) return
      eng = mountStudio(root.current, { seats: remote.seats, me: remote.seats[0].seat, shared: remote.shared, visitor: true },
        { exit: () => router.push('/') })   // 나가기 = 예약 앱 첫 화면(2026-12-30 — 예전엔 소개 페이지)
      setStatus('ready')
      poll = setInterval(async () => {
        if (document.hidden) return
        try { const r = await loadOpenStudio(); if (alive) eng.sync(r) } catch (e) { console.error(e) }
      }, 60000)
    })()
    return () => { alive = false; clearInterval(poll); if (eng) eng.destroy() }
  }, [router])

  const box = { padding: '80px 24px', textAlign: 'center', lineHeight: 1.7, fontWeight: 700, color: 'var(--td)' }
  return (
    <>
      {status === 'loading' && <div style={box}>작업실 여는 중…</div>}
      {status === 'empty' && <div style={box}>아직 준비 중이에요.</div>}
      {status === 'error' && <div style={box}>불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>}
      <div ref={root} className="asr" style={status === 'ready' ? undefined : { display: 'none' }} />
    </>
  )
}
