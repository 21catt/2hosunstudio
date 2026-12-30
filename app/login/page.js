'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { isTeacher, isPendingStaff, isResident } from '../../lib/roles'
import { staffBlocked } from '../../lib/approval'
import { NavIcon } from '../../components/NavIcons'
import { LogoMark } from '../../components/Deco'
import Facade from '../../components/artistStudio/Facade'
import { primeMusic } from '../../lib/sharedMusic'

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
  const [sceneFail, setSceneFail] = useState(false)   // 픽셀 건물을 못 띄우면 예전 카드 화면으로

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
  if (!sceneFail) {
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

  // 역할 선택 화면(픽셀 건물을 못 띄웠을 때)
  if (step === 0) return (
    <>
      <div className="p-header">
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <LogoMark />
          <span className="p-title">2호선 스튜디오</span>
        </div>
      </div>
      <div className="page-body" style={{ paddingTop:36 }}>
        <div style={{ textAlign:'center', marginBottom:26 }}>
          <div style={{ fontSize:44, marginBottom:10 }}>🐱</div>
          <div style={{ fontSize:18, fontWeight:800, color:'var(--td)', marginBottom:6 }}>어떤 계정으로 로그인할까요?</div>
          <div style={{ fontSize:12, color:'var(--tmu)' }}>역할을 선택하면 로그인 화면으로 이동해요</div>
        </div>

        {[
          { id:'student', icon:'users', name:'수강생', desc:'수업 예약 · 출석 · 냥밭' },
          { id:'artist', icon:'palette', name:'전시 참여작가', desc:'회의 일정 참여 · 냥밭 활동' },
          { id:'resident', icon:'home', name:'상주작가', desc:'작업실 출석 · 하루 기록 · 커피타임' },
        ].map(r => (
          <div key={r.id} onClick={() => { setSelectedRole(r.id); setStep(1) }}
            style={{ border:'1.5px solid var(--g2)', background:'#fff', borderRadius:16, padding:'16px 16px', marginBottom:10,
              display:'flex', alignItems:'center', gap:14, cursor:'pointer' }}>
            <div style={{ width:48, height:48, borderRadius:14, background:'var(--acBg)', border:'1.5px solid var(--ac)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <NavIcon name={r.icon} color="var(--ac)" size={24} />
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:15, fontWeight:800, color:'var(--td)', marginBottom:3 }}>{r.name}</div>
              <div style={{ fontSize:11, color:'var(--tmu)' }}>{r.desc}</div>
            </div>
            <span style={{ fontSize:18, color:'var(--tmu)' }}>›</span>
          </div>
        ))}

        <button className="btn-secondary" style={{ marginTop:6 }} onClick={() => router.push('/signup')}>
          계정이 없어요 → 가입하기
        </button>

        {/* 강사와 관리자는 권한이 달라 입구를 분리한다(강사는 오너 승인 후 이용) */}
        <div style={{ display:'flex', gap:8, marginTop:22 }}>
          {[
            { id:'teacher', label:'강사 로그인', icon:'clipboard' },
            { id:'admin', label:'관리자 로그인', icon:'card' },
          ].map(r => (
            <div key={r.id} onClick={() => { setSelectedRole(r.id); setStep(1) }}
              style={{ flex:1, border:'1.5px solid var(--g2)', background:'var(--g1)', borderRadius:14, padding:'12px 10px',
                display:'flex', flexDirection:'column', alignItems:'center', gap:6, cursor:'pointer' }}>
              <NavIcon name={r.icon} color="var(--tm)" size={20} />
              <span style={{ fontSize:11.5, fontWeight:800, color:'var(--tm)' }}>{r.label}</span>
            </div>
          ))}
        </div>

      </div>
    </>
  )

  // 비밀번호 찾기
  if (step === 2) return (
    <>
      <div className="p-header">
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <button onClick={() => { setStep(1); setError(''); setResetSent(false) }}
            style={{ background:'var(--surf)', border:'1.5px solid var(--g2)', borderRadius:'50%', width:32, height:32, cursor:'pointer', color:'var(--td)', fontSize:18 }}>‹</button>
          <span className="p-title">비밀번호 찾기</span>
        </div>
      </div>
      <div className="page-body" style={{ paddingTop:40 }}>
        {resetSent ? (
          <div style={{ textAlign:'center' }}>
            <div style={{ fontSize:48, marginBottom:16 }}>📧</div>
            <div style={{ fontSize:16, fontWeight:800, color:'var(--td)', marginBottom:8 }}>이메일을 확인해 주세요</div>
            <div style={{ fontSize:12, color:'var(--tmu)', lineHeight:1.7, marginBottom:24 }}>
              {resetEmail} 으로<br/>비밀번호 재설정 링크를 보냈어요
            </div>
            <button className="btn-primary" onClick={() => { setStep(1); setResetSent(false) }}>
              로그인으로 돌아가기
            </button>
          </div>
        ) : (
          <>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ fontSize:48, marginBottom:10 }}>🔑</div>
              <div style={{ fontSize:16, fontWeight:800, color:'var(--td)', marginBottom:6 }}>비밀번호 재설정</div>
              <div style={{ fontSize:12, color:'var(--tmu)', lineHeight:1.6 }}>
                가입한 이메일을 입력하면<br/>재설정 링크를 보내드려요
              </div>
            </div>
            <div className="field">
              <label>이메일</label>
              <input type="email" placeholder="가입한 이메일 입력"
                value={resetEmail} onChange={e => setResetEmail(e.target.value)}/>
            </div>
            {error && <div style={{ color:'#c0392b', fontSize:12, marginBottom:12, fontWeight:600 }}>{error}</div>}
            <button className="btn-primary" onClick={handleReset} disabled={!resetEmail}>
              재설정 링크 보내기
            </button>
          </>
        )}
      </div>
    </>
  )

  // 로그인 화면
  const ROLE_UI = {
    teacher: { emoji:'✏️', title:'강사 로그인', hint:'담당 수업·출석·기록 피드백' },
    admin:   { emoji:'🔑', title:'관리자 로그인', hint:'전체 운영·수강권·정산' },
    artist:  { emoji:'🖼️', title:'작가 로그인', hint:'' },
    resident:{ emoji:'🏠', title:'상주작가 로그인', hint:'2호선 작업실에 자리가 있는 작가' },
    student: { emoji:'🐱', title:'수강생 로그인', hint:'' },
  }
  const roleUI = ROLE_UI[selectedRole] || ROLE_UI.student
  const roleEmoji = roleUI.emoji
  const roleTitle = roleUI.title

  return (
    <>
      <div className="p-header">
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <button onClick={() => { setStep(0); setError('') }}
            style={{ background:'var(--surf)', border:'1.5px solid var(--g2)', borderRadius:'50%', width:32, height:32, cursor:'pointer', color:'var(--td)', fontSize:18 }}>‹</button>
          <span className="p-title">{roleTitle}</span>
        </div>
      </div>
      <div className="page-body" style={{ paddingTop:40 }}>
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{ fontSize:48, marginBottom:10 }}>{roleEmoji}</div>
          <div style={{ fontSize:18, fontWeight:800, color:'var(--td)', marginBottom:6 }}>{roleTitle}</div>
          <div style={{ fontSize:12, color:'var(--tmu)' }}>{roleUI.hint || '2호선 스튜디오에 오신 걸 환영해요'}</div>
        </div>

        <div className="field">
          <label>이메일</label>
          <input type="email" placeholder="example@email.com"
  autoComplete="username"
  value={email} onChange={e => setEmail(e.target.value)}/>
        </div>
        <div className="field">
          <label>비밀번호</label>
          <input type="password" placeholder="비밀번호 입력"
  autoComplete="current-password"
  value={pw} onChange={e => setPw(e.target.value)}
  onKeyDown={e => e.key==='Enter' && handleLogin()}/>
        </div>

        {error && <div style={{ color:'#c0392b', fontSize:12, marginBottom:12, fontWeight:600 }}>{error}</div>}

        <div style={{ textAlign:'right', marginBottom:16 }}>
          <span onClick={() => { setStep(2); setError('') }}
            style={{ fontSize:11, color:'var(--g4)', fontWeight:700, cursor:'pointer' }}>
            비밀번호를 잊으셨나요?
          </span>
        </div>

        <button className="btn-primary" onClick={handleLogin} disabled={loading||!email||!pw}>
          {loading ? '로그인 중...' : '로그인'}
        </button>
        <button className="btn-secondary"
          onClick={() => router.push(
            selectedRole === 'teacher' ? '/signup?role=teacher'
            : selectedRole === 'admin' ? '/signup?role=admin'
            : selectedRole === 'resident' ? '/signup?role=resident'
            : '/signup')}>
          {selectedRole === 'teacher' ? '강사 계정이 없어요 → 강사로 가입하기'
           : selectedRole === 'admin' ? '관리자 계정이 없어요 → 관리자로 가입하기'
           : selectedRole === 'resident' ? '계정이 없어요 → 상주작가로 가입하기'
           : '계정이 없어요 → 가입하기'}
        </button>
        {selectedRole === 'resident' && (
          <div style={{ fontSize:11, color:'var(--tmu)', textAlign:'center', marginTop:10, lineHeight:1.6 }}>
            가입하면 바로 내 자리를 고르고 작업실로 들어가요.
          </div>
        )}
        {(selectedRole === 'teacher' || selectedRole === 'admin') && (
          <div style={{ fontSize:11, color:'var(--tmu)', textAlign:'center', marginTop:10, lineHeight:1.6 }}>
            {selectedRole === 'admin'
              ? '관리자 가입은 오너 승인 후 로그인할 수 있어요. 운영 전권이 열리는 계정이에요.'
              : '강사 가입은 관리자 승인 후 로그인할 수 있어요.'}
          </div>
        )}
      </div>
    </>
  )
}