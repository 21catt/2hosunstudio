'use client'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { activePopupNotice, noticeDismissed, dismissNotice } from '../lib/notices'
import { holdMusic, musicWanted } from '../lib/sharedMusic'

// 3D 캐릭터(공지의 model) — 팝업이 뜰 때만 내려받는다
const NewYearSheep = dynamic(() => import('./NewYearSheep'), { ssr: false })

// 접속하면 한 번 뜨는 안내 팝업(휴무·행사). 로그인 여부와 무관하게 보인다 —
// 처음 온 사람도 "오늘 문 여나"를 알아야 한다.
// ⚠️ 문서·계정을 건드리지 않는다(닫음 기억 = 그 기기 localStorage).
// onAction = 공지에 단추(action)가 있을 때 누르면 할 일(예: 예약 패널 열기) · newcomer = 아직 수업 신청 전인 가입자(단추 글이 달라진다)
export default function NoticePopup({ onAction, newcomer = false }) {
  const [notice, setNotice] = useState(null)
  const [modelFail, setModelFail] = useState(false)   // 3D 를 못 그리면 그림으로 대신
  // 팝업 음악(공지의 music) — 떠 있는 동안만 작게 되풀이. 브라우저 규칙상 화면을 처음 누르는 순간부터 들린다.
  // 「♪ 음악」을 꺼 둔 사람(2hs_castle_music = '0')에겐 처음부터 꺼져 있다. 그동안 홈 배경음악은 쉰다(lib/sharedMusic holdMusic).
  const audioRef = useRef(null)
  const [soundOn, setSoundOn] = useState(true)
  const music = notice?.music || null
  useEffect(() => {
    if (!music) return
    const a = new Audio(music.src); a.loop = true; a.volume = 0.45; a.preload = 'auto'
    audioRef.current = a
    const want = musicWanted(); setSoundOn(want)
    holdMusic(true)
    const play = () => { if (audioRef.current === a && a.dataset.on !== '0') a.play().catch(() => {}) }
    a.dataset.on = want ? '1' : '0'
    play()
    const EV = ['pointerdown', 'keydown']
    EV.forEach(n => window.addEventListener(n, play, true))
    const vis = () => { if (document.hidden) a.pause(); else play() }
    document.addEventListener('visibilitychange', vis)
    return () => {
      EV.forEach(n => window.removeEventListener(n, play, true)); document.removeEventListener('visibilitychange', vis)
      audioRef.current = null
      // 닫을 때 뚝 끊기지 않게 0.4초에 걸쳐 줄인다
      let v = a.volume; const t = setInterval(() => { v -= 0.06; if (v <= 0) { clearInterval(t); a.pause(); a.src = '' } else a.volume = v }, 50)
      holdMusic(false)
    }
  }, [music])
  const toggleSound = () => {
    const a = audioRef.current; if (!a) return
    const on = !soundOn; setSoundOn(on); a.dataset.on = on ? '1' : '0'
    if (on) a.play().catch(() => {}); else a.pause()
  }

  useEffect(() => {
    const d = new Date()
    let today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    // 개발 서버 전용 — ?today=2027-01-02 로 그날의 공지를 미리 본다(배포 빌드에선 이 분기가 없다)
    if (process.env.NODE_ENV === 'development') today = new URLSearchParams(window.location.search).get('today') || today
    const n = activePopupNotice(today)
    if (n && !noticeDismissed(n.id)) setNotice(n)
  }, [])

  if (!notice) return null

  const closeForever = () => { dismissNotice(notice.id); setNotice(null) }
  // once = 한 번 보면 끝나는 인사 — 어떻게 닫든 다시 뜨지 않는다
  const close = notice.once ? closeForever : () => setNotice(null)
  const action = notice.action && onAction ? notice.action : null
  const act = () => { closeForever(); onAction() }
  // 공지마다 제 색(palette)을 가질 수 있다 — 없으면 지금 테마 색
  const pal = notice.palette || {}

  return (
    <div onClick={close}
      style={{ position:'fixed', inset:0, zIndex:1300, background:'rgba(18,22,28,0.55)',
        backdropFilter:'blur(6px)', WebkitBackdropFilter:'blur(6px)',
        display:'flex', alignItems:'center', justifyContent:'center', padding:'6vh 22px',
        animation:'noticeIn 0.2s ease-out' }}>
      <style>{`@keyframes noticeIn{from{opacity:0}to{opacity:1}}
        @keyframes noticeUp{from{transform:translateY(10px) scale(0.97);opacity:0}to{transform:none;opacity:1}}
        @keyframes noticeBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @media (prefers-reduced-motion: reduce){[data-notice]{animation:none!important}
          [data-notice] img{animation:none!important}}`}</style>

      <div data-notice onClick={e => e.stopPropagation()}
        style={{ width:'100%', maxWidth:340, background: pal.card || 'var(--surf)', borderRadius:24,
          backdropFilter:'blur(18px)', WebkitBackdropFilter:'blur(18px)',   // 3D 홈은 --surf 가 반투명이라 뒤가 비친다
          border: pal.border ? `2px solid ${pal.border}` : '2px solid rgb(var(--ac-rgb) / 0.25)', boxShadow:'0 26px 60px -20px rgba(20,30,40,0.5)',
          padding:'26px 22px 18px', textAlign:'center', fontFamily:'Nunito,sans-serif',
          animation:'noticeUp 0.24s cubic-bezier(0.2,0.9,0.3,1)' }}>

        {notice.model === 'sheep' && !modelFail ? (
          <div style={{ height:150, marginTop:-6 }}><NewYearSheep size={150} onFail={() => setModelFail(true)} /></div>
        ) : notice.image ? (
          // 캐릭터가 나와서 인사한다 — 이모지는 작은 배지로 옆에 둔다
          <div style={{ position:'relative', width:80, height:80, margin:'0 auto' }}>
            <img src={notice.image} alt={notice.imageAlt || ''} width={80} height={80}
              style={{ width:80, height:80, objectFit:'contain', imageRendering:'pixelated',
                animation:'noticeBob 2.4s ease-in-out infinite' }}/>
            {notice.emoji && (
              <div style={{ position:'absolute', top:-2, right:-2, fontSize:20, lineHeight:1 }}>{notice.emoji}</div>
            )}
          </div>
        ) : (
          <div style={{ fontSize:40, lineHeight:1 }}>{notice.emoji}</div>
        )}

        <div style={{ fontSize:16.5, fontWeight:800, color: pal.ink || 'var(--td)', margin:'12px 0 10px' }}>
          {notice.title}
        </div>

        <div style={{ fontSize:13, fontWeight:600, color: pal.sub || 'var(--tm)', lineHeight:1.75,
          maxHeight:'44vh', overflowY:'auto' }}>
          {notice.lines.map((l, i) => (
            <div key={i} style={{ minHeight: l ? undefined : 8 }}>{l}</div>
          ))}
        </div>

        {notice.closing && (
          <div style={{ marginTop:14, padding:'11px 12px', borderRadius:14,
            background:'var(--acBg)', border:'1.5px solid rgb(var(--ac-rgb) / 0.25)',
            fontSize:12.5, fontWeight:800, color:'var(--acTx)', lineHeight:1.6,
            whiteSpace:'pre-line' }}>
            {notice.closing}
          </div>
        )}

        <button onClick={action ? act : close}
          style={{ width:'100%', marginTop:18, padding:'12px 0', borderRadius:16, border:'none',
            background: pal.button || 'var(--ac)', color: pal.buttonText || '#fff', fontSize:14, fontWeight:800, cursor:'pointer',
            fontFamily:'Nunito,sans-serif' }}>
          {action ? ((newcomer && action.labelNew) || action.label) : '확인'}
        </button>

        <button onClick={action ? close : closeForever}
          style={{ marginTop:9, background:'none', border:'none', color: pal.mute || 'var(--tmu)',
            fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
          {action ? '닫기' : '다시 보지 않기'}
        </button>

        {music && (
          <div style={{ marginTop:10, display:'flex', alignItems:'center', justifyContent:'center', gap:8, flexWrap:'wrap',
            fontSize:10, fontWeight:600, color: pal.mute || 'var(--tmu)', lineHeight:1.5, fontFamily:'Nunito,sans-serif' }}>
            <button onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? '팝업 음악 끄기' : '팝업 음악 켜기'}
              style={{ border:`1px solid ${pal.border || 'rgb(var(--ac-rgb) / 0.25)'}`, background:'none', borderRadius:999, padding:'3px 9px',
                fontSize:10.5, fontWeight:800, color: pal.sub || 'var(--tm)', cursor:'pointer', fontFamily:'inherit' }}>
              {soundOn ? '♪ 음악' : '♪ 음악 끔'}
            </button>
            {/* 출처 표기(CC BY) — 곡 이름 · 만든 사람 · 사용 조건 */}
            <span>“{music.title}” {music.by} · <a href={music.licenseUrl} target="_blank" rel="noreferrer" style={{ color:'inherit' }}>{music.license}</a></span>
          </div>
        )}
      </div>
    </div>
  )
}
