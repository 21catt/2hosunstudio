'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { STEPS, stepLabel } from '../lib/guestSteps'

// 관리자 홈 「비가입자 길목」 — 신청으로 가는 큰 길의 길목별 인원 · 어디서 가장 많이 빠지는지 · 많이 고른 것 · 최근 방문자가 지나간 순서.
// VisitorStats 와 같은 겉모양 규칙(style = fresh 전용 카드, 없으면 공용 p-card · 글자색은 colors).
const BASE = { text: 'var(--td)', sub: 'var(--tm)', faint: 'var(--tmu)', accent: 'var(--acTx)' }
const FUNNEL = STEPS.filter(s => s.funnel)
const SIDE = STEPS.filter(s => !s.funnel)
const MIN_PEOPLE = 10 // 이보다 적으면 「어디서 빠지나」를 말하지 않는다(우연일 수 있다)

// 가장 많이 빠지는 구간 → 손볼 곳 한 줄. 숫자가 말하는 것만 — 이유는 짐작이라 「~일 수 있어요」로 쓴다
const ADVICE = {
  class_icon: '첫 화면에서 수업 아이콘까지 가는 사람이 적어요. 아이콘이 눈에 덜 띄는 것일 수 있어요 — 첫 화면에 「수업 보기」 안내를 더 크게 두는 것을 생각해 볼 만해요.',
  calendar: '수업을 눌러 보고도 예약 달력까지는 덜 가요. 수업 이름을 누른 자리에서 「수업 신청」이 바로 보이는지, 가격·시간이 먼저 보이는지 살펴볼 만해요.',
  cal_course: '달력까지 와서 수업을 고르지 않고 나가는 사람이 많아요. 달력 첫 화면이 복잡해 보이는 것일 수 있어요.',
  cal_time: '수업은 골랐는데 시간을 고르지 않아요. 원하는 날·시간이 없거나 마감이 많은 것일 수 있어요.',
  signup: '시간까지 골랐는데 가입 화면으로 덜 넘어가요. 가입해야 한다는 안내가 갑작스러운 것일 수 있어요.',
  signup_done: '가입 화면까지 와서 끝내지 않는 사람이 많아요. 적을 것이 많게 느껴지는 것일 수 있어요.',
}

export default function GuestStepStats({ colors = BASE, style }) {
  const [stats, setStats] = useState(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/admin/guest-steps', { headers: { Authorization: `Bearer ${session?.access_token || ''}` } })
        const json = await res.json()
        if (!alive) return
        if (res.ok && json.ok) setStats(json)
        else setFailed(true)
      } catch { if (alive) setFailed(true) }
    })()
    return () => { alive = false }
  }, [])

  const ready = !!stats?.ready
  const people = new Map((stats?.steps || []).map(r => [r.step, r.people]))
  const top = people.get('home') || stats?.visitors || 0
  // 큰 길에서 앞 길목 대비 가장 많이 줄어든 곳
  let worst = null
  for (let i = 1; i < FUNNEL.length; i++) {
    const before = people.get(FUNNEL[i - 1].key) || 0, now = people.get(FUNNEL[i].key) || 0
    if (before < MIN_PEOPLE) continue
    const lost = 1 - now / before
    if (!worst || lost > worst.lost) worst = { key: FUNNEL[i].key, from: FUNNEL[i - 1].label, to: FUNNEL[i].label, before, now, lost }
  }
  const details = key => (stats?.details || []).filter(d => d.step === key).sort((a, b) => b.people - a.people).slice(0, 5)
  const row = { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '4px 0', fontSize: 12, fontVariantNumeric: 'tabular-nums' }
  const head = { fontSize: 11, fontWeight: 800, color: colors.sub, margin: '12px 0 2px' }

  return (
    <div className={style ? undefined : 'p-card'} style={{ padding: '11px 14px', marginBottom: 14, color: colors.text, ...style }}>
      <button type="button" disabled={!ready} aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 14px', padding: 0, border: 'none', background: 'none', color: 'inherit', fontFamily: 'inherit', textAlign: 'left', cursor: ready ? 'pointer' : 'default' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: colors.sub }}>비가입자 길목</span>
        <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {ready ? `첫 화면 ${top}명 → 예약 달력 ${people.get('calendar') || 0}명 → 가입 완료 ${people.get('signup_done') || 0}명` : '–'}
        </span>
        {ready && <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 700, color: colors.faint }}>자세히 {open ? '▴' : '▾'}</span>}
      </button>
      <div style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>
        {failed ? '숫자를 불러오지 못했어요. 새로고침하면 다시 불러와요.'
          : stats && !ready ? 'Supabase에서 migration-guest-steps.sql 을 실행하면 기록이 시작돼요.'
          : `가입하지 않은 사람이 지나간 곳 · 최근 ${stats?.days || 30}일 · 사람 수(같은 사람은 한 번)`}
      </div>
      {open && ready && (
        <div>
          <div style={head}>신청으로 가는 길</div>
          {FUNNEL.map(s => {
            const n = people.get(s.key) || 0
            return (
              <div key={s.key} style={row}>
                <span style={{ color: colors.sub }}>{s.label}</span>
                <span><b>{n.toLocaleString('ko-KR')}명</b>{top > 0 && s.key !== 'home' && <span style={{ color: colors.faint }}> · {Math.round(n / top * 100)}%</span>}</span>
              </div>
            )
          })}
          <div style={{ fontSize: 11.5, lineHeight: 1.55, marginTop: 6, padding: '8px 10px', borderRadius: 10, background: 'rgba(127,127,127,0.1)' }}>
            {worst
              ? <><b>가장 많이 빠지는 곳</b> — 「{worst.from}」 {worst.before}명 중 「{worst.to}」까지 {worst.now}명({Math.round(worst.lost * 100)}%가 여기서 멈춤). {ADVICE[worst.key] || ''}</>
              : `아직 사람이 적어 어디서 빠지는지 말하기 이릅니다. 한 길목에 ${MIN_PEOPLE}명이 넘으면 여기에 알려 드려요.`}
          </div>

          <div style={head}>둘러본 것</div>
          {SIDE.map(s => (
            <div key={s.key} style={row}>
              <span style={{ color: colors.sub }}>{s.label}</span><b>{(people.get(s.key) || 0).toLocaleString('ko-KR')}명</b>
            </div>
          ))}

          {[['class_icon', '많이 누른 수업 아이콘'], ['course_name', '많이 누른 수업'], ['cal_course', '달력에서 많이 고른 수업']].map(([key, title]) => details(key).length > 0 && (
            <div key={key}>
              <div style={head}>{title}</div>
              {details(key).map(d => (
                <div key={d.detail} style={row}><span style={{ color: colors.sub }}>{d.detail}</span><b>{d.people}명</b></div>
              ))}
            </div>
          ))}

          <div style={head}>최근 방문자가 지나간 순서</div>
          {(stats.recent || []).length === 0 && <div style={{ fontSize: 12, color: colors.faint, padding: '4px 0' }}>아직 기록이 없어요.</div>}
          {(stats.recent || []).map((r, i) => (
            <div key={i} style={{ fontSize: 11.5, lineHeight: 1.6, padding: '5px 0', borderTop: i ? '1px solid rgba(127,127,127,0.18)' : 'none' }}>
              <span style={{ color: colors.faint, fontVariantNumeric: 'tabular-nums' }}>{r.day.slice(5).replace('-', '/')} </span>
              {r.path.map((p, j) => (
                <span key={j}>{j > 0 && <span style={{ color: colors.faint }}> → </span>}{stepLabel(p.step)}{p.detail ? `(${p.detail})` : ''}</span>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
