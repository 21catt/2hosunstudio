'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { isOwner, isResident, homePathFor } from '../../../lib/roles'
import { ensureUserRow } from '../../../lib/ensureUserRow'
import { loadStudio, pushChanges, baselineOf, isMissingTable } from '../../../lib/artistStudio'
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
      if (!mine) { if (alive) setStatus('noseat'); return }
      const { mountStudio } = await import('../../../components/artistStudio/engine')
      if (!alive || !root.current) return
      eng = mountStudio(root.current, { seats: remote.seats, me: mine.seat, shared: remote.shared },
        { changed, exit: async () => {
          // 상주작가는 작업실이 곧 홈이라, 나가기는 로그아웃이다
          if (isResident(user)) { try { await supabase.auth.signOut() } catch {} router.push('/login') }
          else router.push(homePathFor(user))
        } })
      base = baselineOf(eng.snapshot())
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

  const box = { padding: '80px 24px', textAlign: 'center', lineHeight: 1.7, fontWeight: 700, color: 'var(--td)' }
  const link = { display: 'inline-block', marginTop: 16, padding: '10px 18px', borderRadius: 12, background: 'var(--ac)', color: '#fff', fontWeight: 800, textDecoration: 'none' }

  return (
    <>
      {status === 'loading' && <div style={box}>작업실 여는 중…</div>}
      {status === 'noseat' && (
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
