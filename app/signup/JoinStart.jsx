'use client'
// 가입 첫 화면 + 비회원(이름·연락처만) 길 — 2026-12-31 사용자 요청.
//   「작업실 픽셀 화면 느낌 말고 예약 앱 무드로, 귀엽고 친절하게」 → 테마 색(var(--ac)…)·둥근 카드·선 아이콘.
//   비회원 = 계정 없음(lib/guest): 이 기기에 기억 + 운영진에게 한 번 알림. 그 뒤는 기존 「미가입」 흐름 그대로.
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { guestProfile, typePhone, getGuest, saveGuest } from '../../lib/guest'
import { sendStaffAlert } from '../../lib/staffAlert'
import s from './join.module.css'

const Icon = ({ d, children }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d ? <path d={d} /> : children}
  </svg>
)
export const ICONS = {
  pencil: <Icon><path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" /><path d="M14.5 6.5l3 3" /></Icon>,
  cube: <Icon><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></Icon>,
  guest: <Icon><circle cx="7" cy="9" r="1.6" /><circle cx="12" cy="6.5" r="1.6" /><circle cx="17" cy="9" r="1.6" /><path d="M12 11.5c-3 0-5 2.3-5 4.6 0 1.6 1.3 2.4 2.6 2.4 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.3 0 2.6-.8 2.6-2.4 0-2.3-2-4.6-5-4.600z" /></Icon>,
  student: <Icon><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.5 1-2 2.5-2H18a3 3 0 0 0 3-3c0-5-4-9-9-9z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></Icon>,
  artist: <Icon><path d="M4 20c2.5 0 4-1.5 4-3.500a2.5 2.5 0 0 0-5 0c0 1.5-.5 2.5-1 3 .5.3 1.2.5 2 .500z" /><path d="M9.5 14.5 19 5a1.8 1.8 0 0 1 2.5 2.500L12 17" /></Icon>,
  resident: <Icon><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10.500V19h12v-8.5" /><path d="M10 19v-5h4v5" /></Icon>,
  calendar: <Icon><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></Icon>,
  spark: <Icon d="M12 3l1.8 5.200L19 10l-5.2 1.800L12 17l-1.8-5.200L5 10l5.2-1.800z" />,
  photo: <Icon><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l4.5-4 3.5 3 3-2.5 5 4" /></Icon>,
  pin: <Icon><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></Icon>,
}

const ROLES = [
  { id: 'student', icon: 'student', name: '수강생으로 가입', desc: '수업 예약 · 냥밭 · 출석 현황' },
  { id: 'artist', icon: 'artist', name: '전시 참여 작가로 가입', desc: '회의 일정 · 냥밭 당근 포인트' },
  { id: 'resident', icon: 'resident', name: '상주작가로 가입', desc: '작업실에 자리가 있는 작가' },
]

// 수업 모습 보기 — 라운지에 올라온 사진을 **가장 처음 것부터** 한 장씩 넘겨 본다(사용자 지시 2026-12-31).
//   글 하나에 여러 장이면 올린 순서대로 펼친다. 넘기기 = 양옆 단추 · 좌우로 밀기 · 화살표 키.
function ClassPhotos({ onBack }) {
  const [shots, setShots] = useState(null) // null = 불러오는 중
  const [i, setI] = useState(0)
  const touchX = useRef(null)
  useEffect(() => {
    let off = false
    supabase.from('posts').select('id, images, image_url, author_name, created_at').order('created_at', { ascending: true })
      .then(({ data }) => {
        if (off) return
        setShots((data || []).flatMap(p => {
          const imgs = Array.isArray(p.images) && p.images.length ? p.images : (p.image_url ? [p.image_url] : [])
          return imgs.map(url => ({ url, who: p.author_name || '', day: String(p.created_at || '').slice(0, 10) }))
        }))
      }, () => { if (!off) setShots([]) })
    return () => { off = true }
  }, [])
  const n = shots?.length || 0
  const move = d => setI(v => Math.max(0, Math.min(n - 1, v + d)))
  useEffect(() => {
    const onKey = e => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1) }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line
  const cur = n ? shots[i] : null
  return (
    <main className={s.page}>
      <button className={s.back} onClick={onBack} aria-label="뒤로">‹</button>
      <div className={s.card}>
        <h1 className={s.h1}>수업 모습</h1>
        <p className={s.sub}>라운지에 올라온 사진을 처음 것부터 한 장씩 넘겨 봐요.</p>
        <div className={s.photo}
          onTouchStart={e => { touchX.current = e.touches[0].clientX }}
          onTouchEnd={e => { const d = e.changedTouches[0].clientX - (touchX.current ?? 0); touchX.current = null; if (Math.abs(d) > 40) move(d < 0 ? 1 : -1) }}>
          {shots === null ? <p className={s.note}>사진을 불러오는 중이에요…</p>
            : !cur ? <p className={s.note}>아직 올라온 사진이 없어요.</p>
            : <img key={cur.url} src={cur.url} alt={`수업 모습 ${i + 1}번째 사진`} />}
          {n > 1 && <button className={`${s.nav} ${s.prev}`} onClick={() => move(-1)} disabled={i === 0} aria-label="이전 사진">‹</button>}
          {n > 1 && <button className={`${s.nav} ${s.next}`} onClick={() => move(1)} disabled={i === n - 1} aria-label="다음 사진">›</button>}
        </div>
        {cur && <p className={s.count} aria-live="polite"><b>{i + 1}</b> / {n}{cur.who ? ` · ${cur.who}` : ''}{cur.day ? ` · ${cur.day.replace(/-/g, '.')}` : ''}</p>}
        {/* 다음 장을 미리 받아 둔다(넘길 때 기다리지 않게) */}
        {n > i + 1 && <img src={shots[i + 1].url} alt="" style={{ display: 'none' }} />}
      </div>
    </main>
  )
}

// view: 'start' | 'guest' | 'welcome' | 'photos'
export default function JoinStart({ onRole, go }) {
  const [view, setView] = useState('start')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [guest, setGuest] = useState(null)
  // 이 기기에서 이미 비회원으로 들어온 적이 있으면 두 칸을 채워 둔다
  useEffect(() => { const g = getGuest(); if (g) { setGuest(g); setName(g.name); setPhone(g.phone) } }, [])
  // 로그인 첫 화면의 「가볍게 둘러보기」(/signup?guest=1)로 오면 두 칸 화면부터 — 뒤로 = 로그인으로
  const [fromLogin, setFromLogin] = useState(false)
  useEffect(() => { if (new URLSearchParams(window.location.search).get('guest') === '1') { setFromLogin(true); setView('guest') } }, [])

  async function submitGuest(e) {
    e?.preventDefault()
    const r = guestProfile(name, phone)
    if (!r.ok) { setError(r.error); return }
    setBusy(true)
    const same = guest && guest.name === r.name && guest.phone === r.phone
    saveGuest(r); setGuest({ name: r.name, phone: r.phone })
    // 알림이 안 가도 둘러보기는 된다(예약 요청 때 다시 전달된다). 같은 정보로 다시 들어온 것은 알리지 않는다.
    if (!same) { try { await sendStaffAlert({ kind: 'guest_join', body: `${r.name}님이 비회원으로 둘러보기를 시작했어요.\n연락처: ${r.phone}` }) } catch {} }
    setBusy(false); setView('welcome')
  }

  if (view === 'guest') return (
    <main className={s.page}>
      <button className={s.back} onClick={() => { if (fromLogin) return go('/login'); setError(''); setView('start') }} aria-label="뒤로">‹</button>
      <form className={s.card} onSubmit={submitGuest} noValidate>
        <div className={`${s.bubble} ${s.big}`}>{ICONS.guest}</div>
        <h1 className={s.h1}>뭐라고 불러 드릴까요?</h1>
        <p className={s.sub}>이름과 연락처, 두 칸이면 돼요.</p>
        <label className={s.field}>
          <span>이름</span>
          <input value={name} onChange={e => { setName(e.target.value); setError('') }} placeholder="김하늘" autoComplete="name" maxLength={20} />
        </label>
        <label className={s.field}>
          <span>연락처</span>
          <input value={phone} onChange={e => { setPhone(typePhone(e.target.value)); setError('') }} placeholder="010-1234-5678" inputMode="tel" autoComplete="tel" />
        </label>
        <p className={s.err} role="alert">{error}</p>
        <button className={s.primary} type="submit" disabled={busy}>{busy ? '잠시만요…' : '시작하기'}</button>
        <p className={s.note}>예약 요청을 확인할 때 이 번호로 연락드려요. 이메일·비밀번호는 없어도 되고, 나중에 정식 가입으로 바꿀 수 있어요. <a href="/policy">개인정보 처리방침</a></p>
      </form>
    </main>
  )

  if (view === 'photos') return <ClassPhotos onBack={() => setView('welcome')} />

  if (view === 'welcome') return (
    <main className={s.page}>
      <div className={s.card}>
        <div className={`${s.bubble} ${s.big} ${s.warm}`}>{ICONS.spark}</div>
        <h1 className={s.h1}>{guest?.name}님, 어서 오세요</h1>
        <p className={s.sub}>지금 바로 할 수 있는 것</p>
        <button className={s.row} onClick={() => go('/student/calendar')}>
          <span className={s.bubble}>{ICONS.calendar}</span>
          <span className={s.txt}><b>수업 달력 보기</b><i>날짜와 시간을 고르면 바로 신청돼요</i></span><em>›</em>
        </button>
        <button className={s.row} onClick={() => go('/student/calendar?cat=oneday')}>
          <span className={`${s.bubble} ${s.pink}`}>{ICONS.spark}</span>
          <span className={s.txt}><b>원데이 신청</b><i>가까운 원데이 수업부터 보여 드려요</i></span><em>›</em>
        </button>
        <button className={s.row} onClick={() => go('/intro')}>
          <span className={`${s.bubble} ${s.mint}`}>{ICONS.pin}</span>
          <span className={s.txt}><b>오시는 길</b><i>화실 소개와 찾아오는 길</i></span><em>›</em>
        </button>
        <button className={s.row} onClick={() => setView('photos')}>
          <span className={`${s.bubble} ${s.warm}`}>{ICONS.photo}</span>
          <span className={s.txt}><b>수업 모습 보기</b><i>라운지 사진을 한 장씩 넘겨 봐요</i></span><em>›</em>
        </button>
        <button className={s.ghost} onClick={() => go('/student')}>둘러보러 가기</button>
        <p className={s.note}>바로 예약하고 냥밭을 가꾸려면 <button className={s.link} onClick={() => setView('start')}>정식 가입</button>을 해 주세요.</p>
      </div>
    </main>
  )

  return (
    <main className={s.page}>
      <div className={s.card}>
        <p className={s.logo}>2HOSUN<br />STUDIO</p>
        <h1 className={s.h1}>반가워요</h1>
        <p className={s.sub}>편한 쪽으로 시작해요.</p>
        <button className={`${s.row} ${s.pick}`} onClick={() => setView('guest')}>
          <span className={s.bubble}>{ICONS.guest}</span>
          <span className={s.txt}><b>가볍게 둘러보기</b><i>{guest ? `${guest.name}님으로 이어서` : '이름과 연락처만 · 가입 없이'}</i></span><em>›</em>
        </button>
        {ROLES.map((r, i) => (
          <button key={r.id} className={s.row} onClick={() => onRole(r.id)}>
            <span className={`${s.bubble} ${[s.pink, s.mint, s.warm][i]}`}>{ICONS[r.icon]}</span>
            <span className={s.txt}><b>{r.name}</b><i>{r.desc}</i></span><em>›</em>
          </button>
        ))}
        <button className={s.ghost} onClick={() => go('/login')}>이미 계정이 있어요 · 로그인</button>
        <p className={s.note}><button className={s.link} onClick={() => onRole('teacher')}>강사로 가입하기</button> · 관리자 승인 후 이용할 수 있어요</p>
      </div>
    </main>
  )
}
