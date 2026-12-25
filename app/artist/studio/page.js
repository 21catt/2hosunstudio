'use client'
import { useEffect, useRef, useState } from 'react'
import '../../../components/artistStudio/facade.css'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { isOwner, isResident, homePathFor } from '../../../lib/roles'
import { ensureUserRow } from '../../../lib/ensureUserRow'
import { loadStudio, pushChanges, baselineOf, isMissingTable, SEATS, claimSeat, loadSeats } from '../../../lib/artistStudio'
import '../../../components/artistStudio/studio.css'

// 상주작가 작업실 — 자리가 배정된 계정만 들어온다(자리는 관리자가 /artist/studio/seats 에서 정한다).
// 화면은 engine 이 그리고, 여기서는 로그인 확인 · 불러오기 · 저장 · 20초마다 다시 읽기만 한다.
//
// 저장 규칙
//   · 화면에서 뭔가 누를 때마다 0.7초 뒤에 「달라진 것만」 보낸다(pushChanges).
//   · 보내는 중이거나 아직 안 보낸 게 있으면 다시 읽지 않는다 — 읽어 온 값이 방금 한 일을 덮지 않게.
//   · 저장이 실패하면 안 보낸 상태로 남겨 두고 조금 뒤에 다시 보낸다.
export default function ArtistStudioPage() {
  const router = useRouter()
  const root = useRef(null)
  const [status, setStatus] = useState('loading')   // loading | ready | noseat | nodb | error
  const [owner, setOwner] = useState(false)
  const [saveErr, setSaveErr] = useState(false)
  const [pick, setPick] = useState(null)        // 자리 고르기: { taken:[자리 id] } — 상주작가·대표만
  const [pickMsg, setPickMsg] = useState('')
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    let alive = true, eng = null, base = null, uid = null
    let timer = null, poll = null, busy = false, dirty = false, wait = 700

    async function flush() {
      if (!eng || !alive) return
      if (busy) { dirty = true; return }
      busy = true; dirty = false
      try {
        base = await pushChanges(eng, base, uid)
        wait = 700
        setSaveErr(false)
      } catch (e) {
        console.error('작업실 저장 실패', e)
        dirty = true                         // 못 보낸 채로 둔다 — 다시 읽기가 덮지 않게
        wait = Math.min(wait * 2, 30000)
        setSaveErr(true)
      }
      busy = false
      if (dirty && alive) { clearTimeout(timer); timer = setTimeout(flush, wait) }
    }
    const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(flush, wait) }

    async function pull() {
      if (!eng || busy || dirty || document.hidden) return
      try {
        const r = await loadStudio()
        if (!alive || busy || dirty) return
        eng.sync(r)
        base = baselineOf(eng.snapshot())
      } catch (e) { console.error('작업실 다시 읽기 실패', e) }
    }
    const onVisible = () => { if (!document.hidden) pull() }

    ;(async () => {
      const { data } = await supabase.auth.getUser()
      const user = data.user
      if (!user) { router.push('/login'); return }
      uid = user.id
      setOwner(isOwner(user))
      await ensureUserRow(user)
      let remote
      try { remote = await loadStudio() }
      catch (e) { console.error('작업실 불러오기 실패', e); if (alive) setStatus(isMissingTable(e) ? 'nodb' : 'error'); return }
      const mine = remote.seats.find(s => s.uid === uid)
      if (!mine) {
        // 상주작가는 승인 없이 빈 자리를 스스로 고른다
        if (alive && (isResident(user) || isOwner(user))) setPick({ taken: remote.seats.map(s => s.seat) })
        if (alive) setStatus('noseat')
        return
      }
      // 가입 때 만든 캐릭터(계정 메타 look)를 처음 들어올 때 한 번 내 방에 옮긴다.
      // 자리를 받기 전에는 내 방에 쓸 수 없어서 가입 때 바로 넣지 못한다.
      const firstLook = !mine.data?.lk && user.user_metadata?.look
      if (firstLook) mine.data = { ...mine.data, lk: firstLook, n: mine.data?.n || user.user_metadata?.name || mine.name }
      const { mountStudio } = await import('../../../components/artistStudio/engine')
      if (!alive || !root.current) return
      eng = mountStudio(root.current, { seats: remote.seats, me: mine.seat, shared: remote.shared },
        { changed, exit: async () => {
          // 상주작가는 작업실이 곧 홈이라, 나가기는 로그아웃이다
          if (isResident(user)) { try { await supabase.auth.signOut() } catch {} router.push('/login') }
          else router.push(homePathFor(user))
        } })
      base = baselineOf(eng.snapshot())
      if (firstLook) { base = { ...base, room: '' }; changed() }   // 옮긴 캐릭터를 바로 저장
      setStatus('ready')
      poll = setInterval(pull, 20000)
      document.addEventListener('visibilitychange', onVisible)
    })()

    return () => {
      alive = false
      clearTimeout(timer); clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      if (eng) eng.destroy()
    }
  }, [router])

  async function choose(seat) {
    setPicking(true); setPickMsg('')
    const r = await claimSeat(seat)
    if (r.ok) { window.location.reload(); return }
    setPicking(false)
    if (r.why === 'taken') {
      setPickMsg('방금 다른 작가가 고른 자리예요. 다른 자리를 골라 주세요.')
      try { const rows = await loadSeats(); setPick({ taken: rows.map(x => x.seat) }) } catch {}
    } else if (r.why === 'nofn') setPickMsg('자리 고르기가 아직 켜지지 않았어요. 대표가 자리를 배정하면 들어올 수 있어요.')
    else if (r.why === 'denied') setPickMsg('상주작가 계정만 자리를 고를 수 있어요.')
    else setPickMsg('자리를 잡지 못했어요. 잠시 뒤 다시 눌러 주세요.')
  }

  const box = { padding: '80px 24px', textAlign: 'center', lineHeight: 1.7, fontWeight: 700, color: 'var(--td)' }
  const link = { display: 'inline-block', marginTop: 16, padding: '10px 18px', borderRadius: 12, background: 'var(--ac)', color: '#fff', fontWeight: 800, textDecoration: 'none' }

  return (
    <>
      {status === 'loading' && <div style={box}>작업실 여는 중…</div>}
      {status === 'noseat' && pick && (
        <div className="pxl" data-s="out" style={{ padding: '0 16px 32px' }}>
          <div className="pxl-top" style={{ padding: '28px 0 14px' }}><h1>2호선 작업실</h1><p>어느 자리인가요?</p></div>
          <div style={{ background: '#fff', color: '#15162e', border: '3px solid #15162e', boxShadow: '0 4px 0 #7ce8a4', padding: 16, display: 'grid', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: '#575b78' }}>내 자리를 누르면 바로 들어가요. 번호는 각 층 왼쪽부터예요.</p>
            {[3, 2, 1].map(f => (
              <div key={f} style={{ display: 'grid', gap: 6 }}>
                <b style={{ font: '700 14px Galmuri11,sans-serif' }}>{f}층</b>
                <div className="pxl-row" style={{ gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
                  {SEATS.filter(([, label]) => label.startsWith(`${f}층`)).map(([seat, label]) => {
                    const used = pick.taken.includes(seat)
                    return (
                      <button key={seat} type="button" className={`pxl-btn${used ? ' q' : ''}`} disabled={used || picking}
                        aria-label={`${label}${used ? ' 사용 중' : ''}`} onClick={() => choose(seat)}
                        style={{ fontSize: 14, padding: 0 }}>{used ? '사용 중' : label.split(' ')[1]}</button>
                    )
                  })}
                </div>
              </div>
            ))}
            {pickMsg && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#b3261e' }}>{pickMsg}</p>}
            {owner && <a href="/artist/studio/seats" style={{ fontSize: 14, color: '#1e2296', fontWeight: 700 }}>다른 작가 자리 배정하기</a>}
          </div>
        </div>
      )}
      {status === 'noseat' && !pick && (
        <div style={box}>
          아직 작업실 자리가 배정되지 않았어요.
          <div style={{ fontSize: 13, color: 'var(--tm)', fontWeight: 600, marginTop: 6 }}>
            {owner ? '자리 배정에서 작가 계정을 자리에 넣어 주세요.' : '가입은 끝났어요. 대표가 자리를 배정하면 작업실이 열려요.'}
          </div>
          <a style={link} href={owner ? '/artist/studio/seats' : '/login'}>{owner ? '자리 배정하기' : '처음으로'}</a>
        </div>
      )}
      {status === 'nodb' && (
        <div style={box}>
          작업실 표가 아직 없어요.
          <div style={{ fontSize: 13, color: 'var(--tm)', fontWeight: 600, marginTop: 6 }}>
            Supabase SQL Editor에서 migration-artist-studio.sql 을 한 번 실행해 주세요.
          </div>
        </div>
      )}
      {status === 'error' && <div style={box}>작업실을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>}
      {status === 'ready' && saveErr && (
        <div role="status" style={{ position: 'sticky', top: 0, zIndex: 5, padding: '8px 12px', background: '#a01c3a', color: '#fff', fontSize: 13, fontWeight: 700, textAlign: 'center' }}>
          저장하지 못했어요. 연결되면 다시 보낼게요.
        </div>
      )}
      {status === 'ready' && owner && (
        <a href="/artist/studio/seats" style={{ display: 'block', padding: '6px 12px', background: '#15162e', color: '#c5caff', fontSize: 12, fontWeight: 700, textAlign: 'right', textDecoration: 'none' }}>
          자리 배정 →
        </a>
      )}
      <div ref={root} className="asr" style={status === 'ready' ? undefined : { display: 'none' }} />
    </>
  )
}
