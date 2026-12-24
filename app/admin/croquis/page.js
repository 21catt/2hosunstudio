'use client'
// 관리자 — 온라인 인체 크로키. 신청(입금 확인·반 변경·취소) / 수업 진행 / 페이지 그림.
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { HEADER_BG } from '../../../lib/adminTheme'
import LivePanel from '../../../components/croquis/LivePanel'
import PagePanel from '../../../components/croquis/PagePanel'
import { CROQUIS_TERM, CROQUIS_SLOTS, CROQUIS_STATUS, CROQUIS_CAPACITY, fmtPhone } from '../../../lib/croquis'

export default function AdminCroquisPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [reqs, setReqs] = useState([])
  const [filter, setFilter] = useState('open')
  const [tab, setTab] = useState('requests')
  const [liveSeen, setLiveSeen] = useState(false) // 한 번 열면 계속 둔다 — 탭을 옮겨도 방송이 끊기지 않게

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user?.user_metadata?.role !== 'admin') { router.push('/login'); return }
      const { data: rows, error } = await supabase.from('croquis_requests').select('*')
        .eq('term', CROQUIS_TERM).order('created_at', { ascending: true })
      if (error) setMissing(true)
      setReqs(rows || [])
      setLoading(false)
    })
  }, [router])

  // 컴퓨터에서는 휴대폰 너비 틀을 넓힌다(이 화면에서만)
  useEffect(() => {
    const shell = document.querySelector('.app-shell')
    shell?.classList.add('cq-wide')
    return () => shell?.classList.remove('cq-wide')
  }, [])

  async function update(r, patch) {
    if (patch.status === 'cancelled' && !confirm(`${r.name}님 신청을 취소할까요?`)) return
    const { error } = await supabase.from('croquis_requests').update(patch).eq('id', r.id)
    if (error) { alert('바꾸지 못했어요: ' + error.message); return }
    setReqs(prev => prev.map(x => x.id === r.id ? { ...x, ...patch } : x))
  }

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: 32 }}>🐱</div>

  const active = reqs.filter(r => r.status === 'pending' || r.status === 'confirmed')
  const shown = reqs.filter(r => filter === 'all' ? true : filter === 'pending' ? r.status === 'pending' : r.status !== 'cancelled')

  return (
    <>
      <div className="header" style={{ background: HEADER_BG }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={() => router.push('/admin')} aria-label="관리자 홈으로" style={{ border: 'none', background: 'none', padding: '4px 8px', fontSize: 20, fontWeight: 900, color: '#fff', cursor: 'pointer', lineHeight: 1 }}>‹</button>
          <span className="header-title">온라인 크로키</span>
        </div>
      </div>
      <div style={{ background: 'var(--page)', borderRadius: '24px 24px 0 0', marginTop: -8, padding: '16px 16px 60px', minHeight: '80vh' }}>
        <div className="cq-narrow" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', background: 'var(--g1)', borderRadius: 12, padding: 4, marginBottom: 16 }}>
          {[['requests', '신청'], ['live', '수업 진행'], ['page', '페이지 그림']].map(([k, t]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); if (k === 'live') setLiveSeen(true) }} style={{ padding: '11px 0', borderRadius: 9, border: 'none', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', background: tab === k ? 'var(--surf)' : 'transparent', color: tab === k ? 'var(--td)' : 'var(--tm)' }}>{t}</button>
          ))}
        </div>
        {liveSeen && <div style={{ display: tab === 'live' ? 'block' : 'none' }}><LivePanel /></div>}
        {tab === 'page' && <div className="cq-narrow"><PagePanel /></div>}
        {tab === 'requests' && <div className="cq-narrow">
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button onClick={() => window.open('/croquis', '_blank')} style={btn}>신청 페이지 열기</button>
          <button onClick={() => navigator.clipboard?.writeText('https://2hosunstudio.vercel.app/croquis').then(() => alert('링크를 복사했어요'))} style={btn}>링크 복사</button>
        </div>
        {missing && (
          <div className="p-card" style={{ padding: 14, marginBottom: 14, border: '1.5px solid #D98A2B', fontSize: 13, lineHeight: 1.6 }}>
            아직 저장 공간이 없어요. Supabase SQL Editor 에서 <b>migration-croquis.sql</b> 을 한 번 실행해 주세요.
          </div>
        )}
        <div className="p-card" style={{ padding: 14, marginBottom: 14, fontSize: 13.5, lineHeight: 1.8, color: 'var(--td)' }}>
          <b>{active.length} / {CROQUIS_CAPACITY}명</b> · 입금 확인 {active.filter(r => r.status === 'confirmed').length}명
          {Object.entries(CROQUIS_SLOTS).map(([k, t]) => <div key={k}>{t} · {active.filter(r => r.slot === k).length}명</div>)}
        </div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          {[['open', '신청'], ['pending', '입금 대기'], ['all', '전체']].map(([k, t]) => (
            <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)} style={{ ...btn, background: filter === k ? 'var(--ac)' : 'var(--surf)', color: filter === k ? '#fff' : 'var(--td)' }}>{t}</button>
          ))}
        </div>
        {shown.length === 0 && <div style={{ textAlign: 'center', color: 'var(--tmu)', fontSize: 13, padding: '40px 0' }}>신청이 없어요.</div>}
        <div style={{ display: 'grid', gap: 10 }}>
          {shown.map(r => {
            const st = CROQUIS_STATUS[r.status] || CROQUIS_STATUS.pending
            return (
              <div key={r.id} className="p-card" style={{ padding: 14, opacity: r.status === 'cancelled' ? 0.6 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 900, color: 'var(--td)' }}>{r.name}</div>
                  <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 10, color: st.color, background: st.bg }}>{st.label}</span>
                </div>
                <a href={`sms:${r.phone}`} style={{ fontSize: 13, color: 'var(--ac)', fontWeight: 700, textDecoration: 'none' }}>{fmtPhone(r.phone)} 문자 보내기</a>
                <select aria-label={`${r.name} 시간`} value={r.slot} onChange={e => update(r, { slot: e.target.value })}
                  style={{ display: 'block', width: '100%', marginTop: 8, padding: 9, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surf)', color: 'var(--td)', fontFamily: 'inherit', fontSize: 13 }}>
                  {Object.entries(CROQUIS_SLOTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                </select>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {r.status === 'pending' && <button onClick={() => update(r, { status: 'confirmed' })} style={{ ...btn, background: 'var(--ac)', color: '#fff', border: 'none' }}>입금 확인</button>}
                  {r.status !== 'pending' && <button onClick={() => update(r, { status: 'pending' })} style={btn}>{r.status === 'cancelled' ? '되살리기' : r.status === 'waiting' ? '자리 주기' : '입금 대기로'}</button>}
                  {r.status !== 'cancelled' && <button onClick={() => update(r, { status: 'cancelled' })} style={{ ...btn, color: '#c0392b', marginLeft: 'auto' }}>취소</button>}
                </div>
              </div>
            )
          })}
        </div>
        </div>}
      </div>
    </>
  )
}
const btn = { padding: '9px 13px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surf)', fontSize: 12.5, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer', color: 'var(--td)' }
