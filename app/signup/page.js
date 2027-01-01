'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import { guestStep } from '../../lib/guestStepSend'
import { notifyAllAdmins } from '../../lib/adminNotify'
import { sendStaffAlert } from '../../lib/staffAlert'
import ResidentSignup from '../../components/artistStudio/ResidentSignup'
import JoinStart, { ICONS } from './JoinStart'
import s from './join.module.css'

const CATS = [
  { id:'drawing', icon:'pencil', name:'드로잉', desc:'선과 형태 관찰' },
  { id:'painting', icon:'student', name:'페인팅', desc:'색채와 표현' },
  { id:'sculpture', icon:'cube', name:'조소', desc:'입체와 재료' },
  { id:'free', icon:'photo', name:'자율창작', desc:'자유로운 작업' },
]

function SignupInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  // /signup?role=teacher — 로그인 화면의 "강사로 가입하기"가 역할 고르는 단계를 건너뛴다
  const qr = searchParams.get('role')
  const qRole = (qr === 'teacher' || qr === 'admin' || qr === 'resident') ? qr : ''
  const [step, setStep] = useState(qRole ? 1 : 0)
  const [role, setRole] = useState(qRole)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [cats, setCats] = useState(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // 승인이 필요한 역할 — 가입만으로 권한이 열리면 안 되는 쪽
  const isStaffRole = r => r === 'teacher' || r === 'admin'

  // 가입 실패 사유는 영어 원문으로 온다 — 가장 흔한 것만 한국어로 바꾼다.
  // 모르는 사유는 원문 그대로 둔다(감추면 무슨 일인지 알 수 없다).
  function signupError(msg) {
    const m = String(msg || '')
    if (/already registered|already exists/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요.'
    if (/Password should be at least/i.test(m)) return '비밀번호는 8자 이상으로 해주세요.'
    if (/invalid format|Unable to validate email/i.test(m)) return '이메일 형식을 확인해 주세요.'
    if (/only request this after|rate limit/i.test(m)) return '잠시 후 다시 시도해 주세요.'
    return m
  }

  function toggleCat(id) {
    setCats(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  // o: 상주작가 가입 화면(ResidentSignup)이 넘기는 값 { name, phone, email, pw, look }. 다른 가입은 이 화면의 칸을 쓴다.
  async function handleSignup(o) {
    const v = o && o.email ? o : { name, phone, email, pw }
    return doSignup(v)
  }
  async function doSignup({ name, phone, email, pw, look }) {
    setLoading(true)
    setError('')
    // 상주작가는 따로 된 역할이 아니다 — 작가(artist) 계정에 표시만 붙인다.
    // 작업실에 들어갈 수 있는지는 대표가 하는 자리 배정(artist_seat)이 정한다.
    const resident = role === 'resident'
    const dbRole = resident ? 'artist' : role
    const catList = resident ? ['resident'] : [...cats]
    const { data, error } = await supabase.auth.signUp({
      email,
      password: pw,
      options: {
        // 강사·관리자는 오너 승인 전까지 approved:false — 로그인·관리자 홈에서 막힌다
        data: { name, phone, role: dbRole, categories: catList, approved: !isStaffRole(role), ...(resident && look ? { look } : {}) }
      }
    })
    if (error) { setError(signupError(error.message)); setLoading(false); return }
    // approved 컬럼이 없는 환경(마이그레이션 전)에서도 가입은 되게 폴백
    const base = { id: data.user.id, name, phone, role: dbRole, categories: catList }
    const { error: insErr } = await supabase.from('users').insert({ ...base, approved: !isStaffRole(role) })
    if (insErr) await supabase.from('users').insert(base)
    // 새 회원 가입을 운영진에게 알린다 — 예전엔 수강생·작가 가입은 아무에게도 알려지지 않았다.
    // 알림이 실패해도 가입은 끝난 것이라 기다리지 않는다(회원 관리에는 그대로 보인다).
    if (resident) {
      sendStaffAlert({
        kind: 'new_member',
        body: `${name}님이 상주작가로 가입했어요.\n연락처: ${phone || '미기재'}\n자리는 본인이 고릅니다. 모르는 계정이면 작업실 → 자리 배정에서 비울 수 있어요.`,
      })
      router.push('/artist/studio')
      return
    }
    if (role === 'student' || role === 'artist') {
      const catNames = [...cats].map(id => CATS.find(c => c.id === id)?.name || id).join(', ')
      sendStaffAlert({
        kind: 'new_member',
        body: `${name}님이 ${role === 'artist' ? '전시 참여 작가' : '수강생'}로 가입했어요.\n연락처: ${phone || '미기재'}${catNames ? `\n관심 수업: ${catNames}` : ''}`,
      })
    }
    if (role === 'student') guestStep('signup_done', '수강생', { force: true }) // 비가입자로 둘러보다 가입을 끝냈다
    if (role==='student') router.push('/student')
    else if (role==='artist') router.push('/artist')
    else {
      // 승인해야 로그인이 열리므로 오너가 모르면 계정이 잠긴 채로 남는다.
      // 알림이 실패해도 가입은 끝난 것이라 막지 않는다(회원 관리에 승인 대기로 남아 있다).
      const admin = role === 'admin'
      try {
        await notifyAllAdmins({
          // 종류는 하나로 둔다 — 알림 화면의 "회원 관리에서 승인하기" 버튼을 그대로 쓴다
          type: 'teacher_signup',
          title: admin ? '🔑 관리자 가입 신청' : '🧑‍🏫 강사 가입 신청',
          body: `${name}님이 ${admin ? '관리자' : '강사'}로 가입 신청했어요. 회원 관리에서 승인해야 로그인할 수 있어요.`,
        })
      } catch {}
      // ⚠️ signUp 은 세션을 만든다. 승인 대기인데 로그인된 채로 두면 그 세션으로 화면이 열리고
      //    다음 방문도 "로그인됨"으로 시작한다. 승인 전에는 로그인 상태가 아니어야 맞다.
      //    (알림을 보낸 뒤에 끊는다 — 알림 대상 조회에 로그인이 필요하다)
      try { await supabase.auth.signOut() } catch {}
      alert(`${admin ? '관리자' : '강사'} 가입이 접수됐어요 🐾\n오너 승인 후 로그인할 수 있어요.`)
      router.push('/login')
    }
  }

  // step 1에서 다음 누르면 — 작가·관리자는 바로 가입(담당 수업 범위가 없다), 학생·강사는 step 2
  function handleStep1Next() {
    if (role === 'artist' || role === 'resident' || role === 'admin') handleSignup()
    else setStep(2)
  }

  // 상주작가는 캐릭터 만들기부터 — 픽셀 건물 앞에서 가입한다
  if (role === 'resident' && step >= 1) return (
    <ResidentSignup onSubmit={handleSignup} loading={loading} error={error}
      onBack={() => { if (qRole) router.push('/login'); else { setError(''); setStep(0) } }} />
  )

  // 첫 화면 — 가볍게 둘러보기(비회원: 이름·연락처만) + 역할별 가입. 카드를 누르면 바로 다음으로
  if (step===0) return (
    <JoinStart go={href => router.push(href)} onRole={r => { setRole(r); setError(''); setStep(1) }} />
  )

  // ── 기본 정보(이름·연락처·이메일·비밀번호) — 첫 화면과 같은 무드(join.module.css) ──
  const twoSteps = role === 'student' || role === 'teacher'   // 이 둘만 수업 고르기가 이어진다
  const roleTitle = role==='teacher' ? '강사 가입' : role==='admin' ? '관리자 가입' : role==='artist' ? '전시 참여 작가 가입' : '수강생 가입'
  // 다음으로 못 넘어갈 때 무엇을 채우면 되는지 한 줄로(단추만 흐려 두지 않는다)
  const step1Hint = !name.trim() ? '이름을 적어 주세요.'
    : isStaffRole(role) && !phone.trim() ? '승인 연락을 받을 휴대폰 번호를 적어 주세요.'
    : !email.trim() ? '로그인에 쓸 이메일을 적어 주세요.'
    : pw.length < 8 ? '비밀번호는 8자 이상으로 해 주세요.'
    : pw !== pw2 ? '비밀번호를 한 번 더 똑같이 적어 주세요.' : ''

  if (step===1) return (
    <main className={s.page}>
      <button className={s.back} onClick={()=>{ if (qRole) router.push('/login'); else { setError(''); setStep(0) } }} aria-label="뒤로">‹</button>
      <form className={s.card} noValidate onSubmit={e=>{ e.preventDefault(); if (!step1Hint && !loading) handleStep1Next() }}>
        <div className={`${s.bubble} ${s.big} ${role==='artist' ? s.mint : role==='student' ? s.pink : ''}`}>{ICONS[role==='artist' ? 'artist' : role==='student' ? 'student' : 'guest']}</div>
        <h1 className={s.h1}>{roleTitle}</h1>
        <p className={s.sub}>{twoSteps ? '두 걸음이면 끝나요 · 1 / 2' : '이것만 적으면 끝나요.'}</p>
        <label className={s.field}><span>이름</span>
          <input placeholder="실명을 적어 주세요" value={name} onChange={e=>setName(e.target.value)} autoComplete="name" /></label>
        <label className={s.field}><span>휴대폰 번호{isStaffRole(role) ? ' · 승인 연락용(꼭 적어 주세요)' : ''}</span>
          <input placeholder="010-0000-0000" value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" autoComplete="tel" /></label>
        <label className={s.field}><span>이메일 · 로그인할 때 써요</span>
          <input type="email" placeholder="example@email.com" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" /></label>
        <div className={s.two}>
          <label className={s.field}><span>비밀번호</span>
            <input type="password" placeholder="8자 이상" value={pw} onChange={e=>setPw(e.target.value)} autoComplete="new-password" /></label>
          <label className={s.field}><span>한 번 더</span>
            <input type="password" placeholder="똑같이" value={pw2} onChange={e=>setPw2(e.target.value)} autoComplete="new-password" /></label>
        </div>
        {role==='admin' && (
          <p className={s.info}>관리자는 <b>수강권 부여 · 회원 삭제 · 전체 기록 열람</b>까지 되는 계정이에요. 신청하면 오너에게 알림이 가고, <b>승인된 뒤부터</b> 로그인할 수 있어요.</p>
        )}
        <p className={s.err} role="alert">{error || ((name || email || pw) ? step1Hint : '')}</p>
        <button className={s.primary} type="submit" disabled={loading || !!step1Hint}>
          {loading?'가입하는 중…':role==='artist'?'가입 마치기':role==='admin'?'관리자 가입 신청':'다음'}
        </button>
        <p className={s.note}>가입하면 <a href="/policy">개인정보 처리방침</a>에 따라 정보를 다뤄요.</p>
      </form>
    </main>
  )

  // ── 수업 고르기(수강생 = 관심 수업 · 강사 = 담당 수업) ──
  return (
    <main className={s.page}>
      <button className={s.back} onClick={()=>{ setError(''); setStep(1) }} aria-label="뒤로">‹</button>
      <div className={s.card}>
        <h1 className={s.h1}>{role==='student' ? '어떤 수업이 궁금하세요?' : '담당하는 수업을 골라 주세요'}</h1>
        <p className={s.sub}>{role==='student' ? '여러 개 골라도 돼요 · 2 / 2' : '고른 수업의 예약·학생 현황만 보여요 · 2 / 2'}</p>
        {CATS.map((c, i) => {
          const on = cats.has(c.id)
          return (
            <button key={c.id} type="button" className={`${s.row} ${on ? s.pick : ''}`} onClick={()=>toggleCat(c.id)} aria-pressed={on}>
              <span className={`${s.bubble} ${[s.pink, '', s.mint, s.warm][i]}`}>{ICONS[c.icon]}</span>
              <span className={s.txt}><b>{c.name}</b><i>{c.desc}</i></span>
              <span className={`${s.check} ${on ? s.on : ''}`} aria-hidden="true">{on ? '✓' : ''}</span>
            </button>
          )
        })}
        <p className={s.err} role="alert">{error || (role==='teacher' && cats.size===0 ? '담당 수업을 하나 이상 골라 주세요.' : '')}</p>
        <button className={s.primary} disabled={loading||(role==='teacher'&&cats.size===0)} onClick={handleSignup}>
          {loading?'가입하는 중…':role==='teacher'?'강사 가입 신청':'가입 마치기'}
        </button>
        {role==='teacher' && <p className={s.note}>신청하면 관리자에게 알림이 가요. 승인된 뒤부터 로그인할 수 있어요.</p>}
      </div>
    </main>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupInner />
    </Suspense>
  )
}
