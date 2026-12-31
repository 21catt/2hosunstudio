'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { isTeacher, isPendingStaff, isResident } from '../../lib/roles'
import { staffBlocked } from '../../lib/approval'
import Facade from '../../components/artistStudio/Facade'
import { primeMusic } from '../../lib/sharedMusic'
import { ICONS } from '../signup/JoinStart'
import s from '../signup/join.module.css'

// 픽셀 건물에서 고르는 문 — at: 그 문으로 당겨 볼 지점(건물 그림의 %)
const PX = {
  resident: { title: '상주작가 로그인', hint: '작업실 불이 켜져 있어요.', join: '처음이에요 → 캐릭터 만들기', to: '/signup?role=resident', at: [28, 22] },
  student:  { title: '수강생 로그인', hint: '현관으로 들어가요.', join: '처음이에요 → 가입하기', to: '/signup', at: [12, 70] },
  artist:   { title: '전시 참여작가 로그인', hint: '게시판 앞이에요. 회의 일정이 붙어 있어요.', join: '처음이에요 → 가입하기', to: '/signup', at: [30, 66] },
  teacher:  { title: '강사 로그인', hint: '담당 수업 · 출석 · 기록 피드백', join: '강사 계정이 없어요 → 강사로 가입하기', to: '/signup?role=teacher', at: [90, 70], note: '강사 가입은 관리자 승인 후 로그인할 수 있어요.' },
  admin:    { title: '관리자 로그인', hint: '전체 운영 · 수강권 · 정산', join: '관리자 계정이 없어요 → 관리자로 가입하기', to: '/signup?role=admin', at: [90, 70], note: '관리자 가입은 오너 승인 후 로그인할 수 있어요.' },
}

export default function LoginPage() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [selectedRole, setSelectedRole] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [sceneFail, setSceneFail] = useState(false)   // 픽셀 건물을 못 띄우면 카드 화면으로
  // 기본 = 예약 앱 무드의 카드 화면(2026-12-31 사용자: 「메인에서 로그인·가입에 들어가면 아직 픽셀 스타일」).
  // 픽셀 건물 입구는 지우지 않고 /login?door=1 로만 연다.
  const [scene, setScene] = useState(false)
  useEffect(() => { setScene(new URLSearchParams(window.location.search).get('door') === '1') }, [])

  // 역할 선택 시 그 역할의 마지막 로그인 이메일 자동 채우기
  useEffect(() => {
    if (selectedRole && typeof window !== 'undefined') {
      const saved = localStorage.getItem(`lastEmail_${selectedRole}`)
      if (saved) setEmail(saved)
    }
  }, [selectedRole])

  async function handleLogin() {
    primeMusic()   // 로그인이 끝나 홈에 닿자마자 배경음악이 나오게 — 누른 이 순간에 준비해 둔다(lib/sharedMusic)
    setLoading(true)
    setError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pw })
    if (error) {
      setError('이메일 또는 비밀번호를 확인해 주세요.')
      setLoading(false)
      return
    }
    const role = data.user.user_metadata?.role

    // 역할 체크
    // '강사 로그인'은 강사(teacher) + 오너(admin) 모두 허용 — 오너 겸 강사가 강사 화면으로 바로 들어갈 수 있게
    if (selectedRole === 'teacher' && !isTeacher(role)) {
      setError('강사 계정이 아니에요.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }
    // '관리자 로그인'은 오너만
    if (selectedRole === 'admin' && role !== 'admin') {
      setError('관리자 계정이 아니에요.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }
    // 승인 전 직원(강사·관리자)은 차단 — 가입만으로 권한이 생기면 안 된다.
    // 판정은 users 표까지 확인한다(auth 메타만 믿으면 어긋난 메타가 오너를 잠근다).
    if (await staffBlocked(data.user)) {
      setError('아직 오너 승인 전이에요. 승인 후 로그인할 수 있어요 🐾')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }
    if (selectedRole === 'student' && role !== 'student' && role !== 'admin') {
      setError('수강생 계정이 아니에요.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }
    // 전시 참여작가와 상주작가는 다른 개념 — 상주작가 계정은 상주작가 입구로만 들어온다
    if (selectedRole === 'artist' && isResident(data.user)) {
      setError('상주작가 계정이에요. 상주작가 로그인으로 들어와 주세요.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }
    if (selectedRole === 'artist' && role !== 'artist' && role !== 'admin') {
      setError('작가 계정이 아니에요.')
      await supabase.auth.signOut()
      setLoading(false)
      return
    }

    // '상주작가 로그인'은 상주작가로 가입한 계정만. 그렇게 가입하지 않았어도
    // 대표가 자리를 넣어 준 계정은 들어올 수 있다.
    if (selectedRole === 'resident' && role !== 'admin' && !isResident(data.user)) {
      const { data: seat } = await supabase.from('artist_seat').select('seat').eq('user_id', data.user.id).maybeSingle()
      if (!seat) {
        setError('상주작가 계정이 아니에요.')
        await supabase.auth.signOut()
        setLoading(false)
        return
      }
    }

    // 마지막 로그인 이메일 저장 (역할별)
    localStorage.setItem(`lastEmail_${selectedRole}`, email)

    // 고른 입구대로 이동 — 오너가 '강사 로그인'을 골랐으면 강사 화면으로 보낸다
    if (selectedRole === 'teacher') router.push('/teacher')
    else if (selectedRole === 'admin') router.push('/admin')
    else if (selectedRole === 'artist') router.push('/artist')
    else if (selectedRole === 'resident') router.push('/artist/studio')
    else router.push('/student')
  }

  async function handleReset() {
    if (!resetEmail) return
    // 비밀번호 재설정 메일의 돌아올 주소.
    // ⚠️ 여기서 보낸 주소가 Supabase 「Redirect URLs」 허용 목록에 없으면
    //    Supabase 가 조용히 「Site URL」(기본값 localhost)로 바꿔 보낸다 —
    //    메일 링크가 localhost 로 열리면 코드가 아니라 그 설정을 먼저 볼 것.
    const base = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${base}/reset-password`
    })
    if (error) { setError('이메일을 확인해 주세요.'); return }
    setResetSent(true)
  }

  // 픽셀 건물 화면 — 문을 고르면 그 자리로 당겨지고 아래에서 로그인 창이 올라온다.
  // 로그인 판정(handleLogin)과 비밀번호 찾기(handleReset)는 카드 화면과 같은 것을 쓴다.
  if (scene && !sceneFail) {
    const px = PX[selectedRole] || PX.student
    const pick = id => { setSelectedRole(id); setError(''); setStep(1) }
    const out = () => { setStep(0); setError(''); setResetSent(false) }
    return (
      <div className="pxl" data-s={step === 0 ? 'out' : 'in'}>
        <div className="pxl-top"><h1>2호선 스튜디오</h1><p>어느 문으로 들어갈까요?</p></div>
        <Facade zoom={step === 0 ? null : px.at} onFail={() => setSceneFail(true)}>
          <button type="button" className="pxl-spot" onClick={() => pick('resident')} tabIndex={step === 0 ? 0 : -1}
            style={{ left: '5.5%', top: '10.2%', width: '89%', height: '50%', '--ty': '22%' }}><i className="dn">상주작가 · 작업실</i></button>
          <button type="button" className="pxl-spot" onClick={() => pick('student')} tabIndex={step === 0 ? 0 : -1}
            style={{ left: '5.5%', top: '61.5%', width: '13.5%', height: '14%', '--ty': '-22%' }}><i className="dn">수강생</i></button>
          <button type="button" className="pxl-spot" onClick={() => pick('artist')} tabIndex={step === 0 ? 0 : -1}
            style={{ left: '20%', top: '60.5%', width: '21%', height: '10%', '--ty': '104%' }}><i className="up">전시 참여작가</i></button>
        </Facade>
        <div className="pxl-b">
          <button type="button" onClick={() => pick('teacher')} tabIndex={step === 0 ? 0 : -1}>강사 뒷문</button>
          <button type="button" onClick={() => pick('admin')} tabIndex={step === 0 ? 0 : -1}>관리자 뒷문</button>
          <button type="button" onClick={() => router.push('/signup')} tabIndex={step === 0 ? 0 : -1}>가입하기</button>
          <button type="button" onClick={() => router.push('/open-studio')} tabIndex={step === 0 ? 0 : -1}>오픈 스튜디오 구경</button>
        </div>

        {step === 1 && (
          <form className="pxl-sheet" onSubmit={e => { e.preventDefault(); if (!loading && email && pw) handleLogin() }}>
            <h2><span>{px.title}</span><button type="button" className="x" onClick={out}>‹ 밖으로</button></h2>
            <p className="mut">{px.hint}</p>
            <label>이메일<input type="email" placeholder="example@email.com" autoComplete="username"
              value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>비밀번호<input type="password" placeholder="비밀번호" autoComplete="current-password"
              value={pw} onChange={e => setPw(e.target.value)} /></label>
            {error && <p className="err" role="alert">{error}</p>}
            <button className="pxl-btn" disabled={loading || !email || !pw}>{loading ? '들어가는 중…' : '들어가기'}</button>
            <button type="button" className="pxl-lnk" onClick={() => router.push(px.to)}>{px.join}</button>
            <button type="button" className="pxl-lnk" onClick={() => { setStep(2); setError('') }}>비밀번호를 잊으셨나요?</button>
            {px.note && <p className="mut">{px.note}</p>}
          </form>
        )}

        {step === 2 && (
          <div className="pxl-sheet">
            <h2><span>비밀번호 찾기</span><button type="button" className="x" onClick={() => { setStep(1); setError(''); setResetSent(false) }}>‹ 로그인으로</button></h2>
            {resetSent ? (
              <>
                <p className="mut">{resetEmail} 으로 비밀번호 재설정 링크를 보냈어요. 메일을 확인해 주세요.</p>
                <button type="button" className="pxl-btn" onClick={() => { setStep(1); setResetSent(false) }}>로그인으로 돌아가기</button>
              </>
            ) : (
              <>
                <p className="mut">가입한 이메일을 적으면 재설정 링크를 보내 드려요.</p>
                <label>이메일<input type="email" placeholder="가입한 이메일" value={resetEmail} onChange={e => setResetEmail(e.target.value)} /></label>
                {error && <p className="err" role="alert">{error}</p>}
                <button type="button" className="pxl-btn" onClick={handleReset} disabled={!resetEmail}>재설정 링크 보내기</button>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  // ── 카드 화면(기본) — 가입 화면과 같은 무드(app/signup/join.module.css) ──
  const pickRole = id => { setSelectedRole(id); setError(''); setStep(1) }
  if (step === 0) return (
    <main className={s.page}>
      <div className={s.card}>
        <p className={s.logo}>2HOSUN<br />STUDIO</p>
        <h1 className={s.h1}>다시 만나서 반가워요</h1>
        <p className={s.sub}>어떤 계정으로 들어갈까요?</p>
        <button type="button" className={`${s.row} ${s.pick}`} onClick={() => router.push('/signup?guest=1')}>
          <span className={s.bubble}>{ICONS.guest}</span>
          <span className={s.txt}><b>가볍게 둘러보기</b><i>이름과 연락처만 · 가입 없이</i></span><em>›</em>
        </button>
        {[
          { id:'student', icon:'student', tone:s.pink, name:'수강생', desc:'수업 예약 · 출석 · 냥밭' },
          { id:'artist', icon:'artist', tone:s.mint, name:'전시 참여 작가', desc:'회의 일정 · 냥밭 활동' },
          { id:'resident', icon:'resident', tone:s.warm, name:'상주작가', desc:'작업실 출석 · 하루 기록 · 커피타임' },
        ].map(r => (
          <button key={r.id} type="button" className={s.row} onClick={() => pickRole(r.id)}>
            <span className={`${s.bubble} ${r.tone}`}>{ICONS[r.icon]}</span>
            <span className={s.txt}><b>{r.name}</b><i>{r.desc}</i></span><em>›</em>
          </button>
        ))}
        <button type="button" className={s.ghost} onClick={() => router.push('/signup')}>처음이에요 · 가입하기</button>
        <p className={s.note}>
          <button type="button" className={s.link} onClick={() => pickRole('teacher')}>강사 로그인</button> ·{' '}
          <button type="button" className={s.link} onClick={() => pickRole('admin')}>관리자 로그인</button> ·{' '}
          <button type="button" className={s.link} onClick={() => router.push('/open-studio')}>오픈 스튜디오 구경</button>
        </p>
      </div>
    </main>
  )

  // 비밀번호 찾기
  if (step === 2) return (
    <main className={s.page}>
      <button className={s.back} onClick={() => { setStep(1); setError(''); setResetSent(false) }} aria-label="로그인으로">‹</button>
      <div className={s.card}>
        <div className={`${s.bubble} ${s.big} ${s.warm}`}>{ICONS.spark}</div>
        {resetSent ? (
          <>
            <h1 className={s.h1}>메일을 확인해 주세요</h1>
            <p className={s.sub}>{resetEmail} 으로 비밀번호 재설정 링크를 보냈어요.</p>
            <button type="button" className={s.primary} onClick={() => { setStep(1); setResetSent(false) }}>로그인으로 돌아가기</button>
          </>
        ) : (
          <>
            <h1 className={s.h1}>비밀번호를 잊으셨나요?</h1>
            <p className={s.sub}>가입한 이메일을 적으면 재설정 링크를 보내 드려요.</p>
            <label className={s.field}><span>이메일</span>
              <input type="email" placeholder="가입한 이메일" value={resetEmail} onChange={e => setResetEmail(e.target.value)} autoComplete="email" /></label>
            <p className={s.err} role="alert">{error}</p>
            <button type="button" className={s.primary} onClick={handleReset} disabled={!resetEmail}>재설정 링크 보내기</button>
          </>
        )}
      </div>
    </main>
  )

  // 로그인
  const ROLE_UI = {
    teacher: { icon:'pencil', tone:'', title:'강사 로그인', hint:'담당 수업 · 출석 · 기록 피드백', join:'강사 계정이 없어요 · 강사로 가입하기', to:'/signup?role=teacher', note:'강사 가입은 관리자 승인 후 로그인할 수 있어요.' },
    admin:   { icon:'guest', tone:'', title:'관리자 로그인', hint:'전체 운영 · 수강권 · 정산', join:'관리자 계정이 없어요 · 관리자로 가입하기', to:'/signup?role=admin', note:'관리자 가입은 오너 승인 후 로그인할 수 있어요. 운영 전권이 열리는 계정이에요.' },
    artist:  { icon:'artist', tone:s.mint, title:'전시 참여 작가 로그인', hint:'회의 일정이 기다리고 있어요.', join:'처음이에요 · 가입하기', to:'/signup' },
    resident:{ icon:'resident', tone:s.warm, title:'상주작가 로그인', hint:'작업실 불이 켜져 있어요.', join:'처음이에요 · 상주작가로 가입하기', to:'/signup?role=resident', note:'가입하면 바로 내 자리를 고르고 작업실로 들어가요.' },
    student: { icon:'student', tone:s.pink, title:'수강생 로그인', hint:'오늘도 그리러 오셨네요.', join:'처음이에요 · 가입하기', to:'/signup' },
  }
  const ui = ROLE_UI[selectedRole] || ROLE_UI.student

  return (
    <main className={s.page}>
      <button className={s.back} onClick={() => { setStep(0); setError('') }} aria-label="뒤로">‹</button>
      <form className={s.card} noValidate onSubmit={e => { e.preventDefault(); if (!loading && email && pw) handleLogin() }}>
        <div className={`${s.bubble} ${s.big} ${ui.tone}`}>{ICONS[ui.icon]}</div>
        <h1 className={s.h1}>{ui.title}</h1>
        <p className={s.sub}>{ui.hint}</p>
        <label className={s.field}><span>이메일</span>
          <input type="email" placeholder="example@email.com" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className={s.field}><span>비밀번호</span>
          <input type="password" placeholder="비밀번호" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
        <p className={s.err} role="alert">{error}</p>
        <button className={s.primary} type="submit" disabled={loading || !email || !pw}>{loading ? '들어가는 중…' : '로그인'}</button>
        <button type="button" className={s.ghost} onClick={() => router.push(ui.to)}>{ui.join}</button>
        <p className={s.note}><button type="button" className={s.link} onClick={() => { setStep(2); setError('') }}>비밀번호를 잊으셨나요?</button></p>
        {ui.note && <p className={s.note}>{ui.note}</p>}
      </form>
    </main>
  )
}
