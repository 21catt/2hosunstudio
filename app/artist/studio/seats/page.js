'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../../lib/supabase'
import { isOwner } from '../../../../lib/roles'
import { SEATS, loadSeats, loadUsersForSeats, saveSeats, isMissingTable } from '../../../../lib/artistStudio'

// 작업실 자리 배정 — 관리자만. 가입한 계정을 열 자리에 넣는다. 한 사람은 한 자리.
// 자리를 비우면 그 계정은 작업실에 못 들어오지만, 올려 둔 기록은 지워지지 않는다.
const ROLE_KO = { admin: '관리자', teacher: '강사', artist: '작가', student: '수강생' }

export default function StudioSeatsPage() {
  const router = useRouter()
  const [rows, setRows] = useState(null)       // 저장돼 있는 배정
  const [users, setUsers] = useState([])
  const [pick, setPick] = useState({})         // { 자리: 계정 id }
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const [all, setAll] = useState(false)        // 전시 참여작가 계정도 목록에 넣기

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) { router.push('/login'); return }
      if (!isOwner(data.user)) { router.push('/artist/studio'); return }
      try {
        const [r, u] = await Promise.all([loadSeats(), loadUsersForSeats()])
        setRows(r); setUsers(u)
        setPick(Object.fromEntries(r.map(x => [x.seat, x.user_id])))
      } catch (e) {
        console.error(e)
        setMsg(isMissingTable(e) ? 'Supabase SQL Editor에서 migration-artist-studio.sql 을 먼저 실행해 주세요.' : '불러오지 못했어요.')
        setRows([])
      }
    })
  }, [router])

  const taken = Object.values(pick).filter(Boolean)
  // 기본은 상주작가와 대표만. 이미 자리에 있는 계정은 늘 보여 준다(안 보이면 빈 자리처럼 보인다).
  const shown = users.filter(u => all || u.resident || u.role === 'admin' || taken.includes(u.id))
  const dup = taken.length !== new Set(taken).size

  async function save() {
    if (dup) { setMsg('한 사람이 두 자리에 들어가 있어요.'); return }
    setSaving(true); setMsg('')
    try {
      await saveSeats(rows, pick)
      setRows(await loadSeats())
      setMsg('저장했어요.')
    } catch (e) { console.error(e); setMsg('저장하지 못했어요.') }
    setSaving(false)
  }

  return (
    <>
      <div className="p-header">
        <span className="p-title">작업실 자리 배정</span>
        <button className="p-chip" onClick={() => router.push('/artist/studio')}>작업실로</button>
      </div>
      <div style={{ padding: '8px 16px 60px' }}>
        <p style={{ fontSize: 13, color: 'var(--tm)', fontWeight: 600, lineHeight: 1.6, margin: '4px 2px 14px' }}>
          상주작가로 가입한 계정만 목록에 나와요. 자리에 넣으면 그 작가가 작업실에 들어올 수 있어요. 번호는 작업실 그림에서 왼쪽부터예요.
        </p>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--tm)', margin: '0 2px 14px' }}>
          <input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} style={{ width: 18, height: 18 }} />
          전시 참여작가 계정도 목록에 넣기
        </label>
        {rows === null ? <div style={{ padding: 40, textAlign: 'center' }}>불러오는 중…</div> : SEATS.map(([seat, label]) => (
          <label key={seat} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 14, fontWeight: 800, color: 'var(--td)' }}>
            <span style={{ width: 72, flexShrink: 0 }}>{label}</span>
            <select value={pick[seat] || ''} onChange={e => setPick({ ...pick, [seat]: e.target.value })}
              style={{ flex: 1, minWidth: 0, height: 44, padding: '0 10px', borderRadius: 12, border: '1.5px solid var(--line)', background: '#fff', fontSize: 15, fontWeight: 700, color: 'var(--td)' }}>
              <option value="">비워 두기</option>
              {shown.map(u => <option key={u.id} value={u.id}>{u.name || '(이름 없음)'} · {u.resident ? '상주작가' : u.role === 'artist' ? '전시 참여작가' : ROLE_KO[u.role] || u.role}</option>)}
            </select>
          </label>
        ))}
        {msg && <p role="status" style={{ fontSize: 13, fontWeight: 700, color: 'var(--acTx)', margin: '12px 2px' }}>{msg}</p>}
        <button className="p-chip p-chip--fill" disabled={saving || rows === null} onClick={save}
          style={{ width: '100%', height: 48, marginTop: 8, fontSize: 15 }}>{saving ? '저장 중…' : '저장'}</button>
      </div>
    </>
  )
}
