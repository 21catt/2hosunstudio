'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// 관리자 홈 「비가입 방문자」 — 오늘·누적, 누르면 최근 7일. 두 스킨(기본·fresh)이 함께 쓴다.
// style = 카드 겉모양(fresh 전용), 없으면 공용 p-card. 글자색은 colors 로 받는다.
const DOW = ['일', '월', '화', '수', '목', '금', '토']
const BASE = { text: 'var(--td)', sub: 'var(--tm)', faint: 'var(--tmu)', accent: 'var(--acTx)' }

const label = day => {
  const d = new Date(day + 'T00:00:00Z')
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} (${DOW[d.getUTCDay()]})`
}

export default function VisitorStats({ colors = BASE, style }) {
  const [stats, setStats] = useState(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/admin/visitors', { headers: { Authorization: `Bearer ${session?.access_token || ''}` } })
        const json = await res.json()
        if (!alive) return
        if (res.ok && json.ok) setStats(json)
        else setFailed(true)
      } catch { if (alive) setFailed(true) }
    })()
    return () => { alive = false }
  }, [])

  const ready = !!stats?.ready
  const num = (title, n) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: colors.sub }}>{title}</span>
      <span style={{ fontSize: 16, fontWeight: 800, color: colors.accent, fontVariantNumeric: 'tabular-nums' }}>
        {ready ? n.toLocaleString('ko-KR') : '–'}
      </span>
      <span style={{ fontSize: 11, fontWeight: 600, color: colors.sub }}>명</span>
    </div>
  )

  return (
    <div className={style ? undefined : 'p-card'} style={{ padding: '11px 14px', marginBottom: 14, color: colors.text, ...style }}>
      <button type="button" disabled={!ready} aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', padding: 0, border: 'none', background: 'none', color: 'inherit', fontFamily: 'inherit', textAlign: 'left', cursor: ready ? 'pointer' : 'default' }}>
        {num('오늘 방문자', stats?.today)}
        {num('누적 방문자', stats?.total)}
        {ready && <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 700, color: colors.faint }}>최근 7일 {open ? '▴' : '▾'}</span>}
      </button>
      <div style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>
        {failed ? '숫자를 불러오지 못했어요. 새로고침하면 다시 불러와요.'
          : stats && !ready ? 'Supabase에서 migration-guest-visits.sql 을 실행하면 집계가 시작돼요.'
          : `가입하지 않고 둘러본 사람${stats?.since ? ` · ${label(stats.since)}부터 집계` : ''}`}
      </div>
      {open && ready && (
        <div style={{ marginTop: 8 }}>
          {stats.days.map((d, i) => (
            <div key={d.day} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ color: colors.sub }}>{label(d.day)}{i === 0 ? ' 오늘' : ''}</span>
              <span style={{ fontWeight: 800 }}>{d.count.toLocaleString('ko-KR')}명</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
