'use client'
// 수업 진행 — 방송 주소를 넣고 열면 수강생 화면이 열린다. 순서를 누르면 바늘과 남은 시간이 함께 바뀐다.
import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'
import { CROQUIS_SESSIONS, CROQUIS_SLOTS, CROQUIS_STEPS, CROQUIS_TRIAL, CROQUIS_TRIAL_LABEL, youtubeId } from '../../lib/croquis'
import { btn, field, h2, hint } from './ui'
import { useBroadcast, QUALITY } from './useBroadcast'
import { useHands } from './useHands'

export default function LivePanel() {
  const [live, setLive] = useState(null)
  const [missing, setMissing] = useState(false)
  const [link, setLink] = useState('')
  const [msgs, setMsgs] = useState([])
  const [now, setNow] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('croquis_live').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error || !data) { setMissing(true); return }
      setLive(data)
      if (data.video_id) setLink(`https://youtu.be/${data.video_id}`)
    })
    const iv = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [])

  const onPublished = useCallback(async id => {
    const { data, error } = await supabase.from('croquis_live').update({ pub_session: id }).eq('id', 1).select().single()
    if (error) throw new Error('방송 상태를 저장하지 못했어요: ' + error.message)
    setLive(data)
  }, [])
  const onStopped = useCallback(() => {
    supabase.from('croquis_live').update({ pub_session: null }).eq('id', 1).then(() => {})
    setLive(l => l && { ...l, pub_session: null })
  }, [])
  const cast = useBroadcast(onPublished, onStopped)
  // 휴대폰 브라우저는 화면 공유가 없다(이 패널은 로그인 뒤 브라우저에서만 그려진다)
  const [canPip] = useState(() => typeof window !== 'undefined' && 'documentPictureInPicture' in window)
  const [pip, setPip] = useState(null)
  const [pipKind, setPipKind] = useState('mini')
  const [endAsk, setEndAsk] = useState(false)
  useEffect(() => () => pip?.close(), [pip])
  const [canScreen] = useState(() => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia)

  const since = live?.is_open ? live.opened_at : null
  const hand = useHands(!!live?.is_open)
  const loadMsgs = useCallback(async () => {
    if (!since) return
    const { data } = await supabase.from('croquis_messages').select('*').gte('created_at', since)
      .order('created_at', { ascending: false }).limit(50)
    if (data) setMsgs(data)
  }, [since])
  // 새 말이 들어오면 Supabase가 바로 알려 준다 — 진행 화면이 다른 프로그램 뒤에 가려져 있어도 늦지 않게.
  // (아래 1.5초 확인은 알림이 끊겼을 때를 위한 예비)
  useEffect(() => {
    if (!since) return
    const ch = supabase.channel('croquis-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'croquis_messages' }, () => loadMsgs())
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [since, loadMsgs])
  useEffect(() => {
    if (!since) return
    const t = setTimeout(loadMsgs, 0)
    const iv = setInterval(loadMsgs, 1500) // 들어온 말은 바로 보이게 자주 확인한다
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [since, loadMsgs])

  async function save(patch) {
    setBusy(true)
    const { data, error } = await supabase.from('croquis_live').update(patch).eq('id', 1).select().single()
    setBusy(false)
    if (error) { alert('바꾸지 못했어요: ' + error.message); return false }
    setLive(data)
    return true
  }
  async function open() {
    const yt = live.source === 'youtube'
    const id = yt ? youtubeId(link) : null
    if (yt && !id) { alert('유튜브 라이브 주소를 확인해 주세요.'); return }
    const at = new Date().toISOString()
    setMsgs([])
    await hand.clear()
    await save({ is_open: true, source: live.source, video_id: id, pub_session: null, step: 0, step_at: at, opened_at: at, session: live.session, slot: live.slot })
  }
  async function done(m) {
    const { error } = await supabase.from('croquis_messages').update({ done: !m.done }).eq('id', m.id)
    if (!error) setMsgs(prev => prev.map(x => x.id === m.id ? { ...x, done: !x.done } : x))
  }

  if (missing) return <div className="p-card" style={{ padding: 14, fontSize: 13, lineHeight: 1.6 }}>아직 저장 공간이 없어요. Supabase SQL Editor 에서 <b>migration-croquis-live.sql</b> 을 한 번 실행해 주세요.</div>
  if (!live) return null

  const cur = CROQUIS_STEPS[live.step] || CROQUIS_STEPS[0]
  const left = Math.max(0, cur.min * 60 - Math.floor((Math.max(now, Date.parse(live.step_at)) - Date.parse(live.step_at)) / 1000))
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`

  // 작은 창 — 다른 프로그램에서 그리는 동안에도 들어온 말이 보이게, 항상 위에 뜨는 창에 띄운다(크롬·엣지)
  // kind: 'mini' = 들어온 말만 보는 작은 창, 'panel' = 대화·손든 사람·화면 끄기까지 있는 세로 진행 창. 한 번에 하나만 뜬다.
  async function openPip(kind = 'mini') {
    try {
      const w = await window.documentPictureInPicture.requestWindow(kind === 'panel' ? { width: 300, height: 680 } : { width: 340, height: 440 })
      w.document.title = kind === 'panel' ? '수업 진행' : '들어온 말'
      w.document.documentElement.lang = 'ko'
      w.document.body.style.cssText = 'margin:0;background:#141210;color:#F7F7F5;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif'
      w.addEventListener('pagehide', () => { setPip(null); setEndAsk(false) })
      setPipKind(kind)
      setPip(w)
    } catch { alert('작은 창을 열지 못했어요. 크롬에서 다시 눌러 주세요.') }
  }

  if (!live.is_open) return (
    <div className="p-card cq-narrow" style={{ padding: 16, display: 'grid', gap: 12 }}>
      <h2 style={h2}>수업 열기</h2>
      <label style={{ fontSize: 13, fontWeight: 800 }}>회차
        <select value={live.session} onChange={e => setLive({ ...live, session: Number(e.target.value) })} style={{ ...field, marginTop: 4 }}>
          {CROQUIS_SESSIONS.map((t, i) => <option key={t} value={i + 1}>{i + 1}회 {t}</option>)}
        </select>
      </label>
      <label style={{ fontSize: 13, fontWeight: 800 }}>시간
        <select value={live.slot} onChange={e => setLive({ ...live, slot: e.target.value })} style={{ ...field, marginTop: 4 }}>
          {Object.entries(CROQUIS_SLOTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          <option value={CROQUIS_TRIAL}>{CROQUIS_TRIAL_LABEL}</option>
        </select>
      </label>
      {live.slot === CROQUIS_TRIAL && <p style={{ ...hint, margin: 0, color: '#c0392b', fontWeight: 800 }}>체험 방송은 신청·입금 없이 이름만 넣으면 누구나 봅니다. 신청 페이지에 「체험 방송 보기」 버튼이 나타납니다.</p>}
      <label style={{ fontSize: 13, fontWeight: 800 }}>방송 방법
        <select value={live.source} onChange={e => setLive({ ...live, source: e.target.value })} style={{ ...field, marginTop: 4 }}>
          <option value="screen">이 컴퓨터 화면을 바로 보여주기</option>
          <option value="youtube">유튜브 라이브 붙이기</option>
        </select>
      </label>
      {live.source === 'youtube' && <label style={{ fontSize: 13, fontWeight: 800 }}>유튜브 라이브 주소
        <input value={link} onChange={e => setLink(e.target.value)} placeholder="https://youtube.com/live/..." style={{ ...field, marginTop: 4 }} />
      </label>}
      <p style={{ ...hint, margin: 0 }}>{live.source === 'youtube' ? '유튜브에서 「일부 공개」로 방송을 먼저 시작해 주세요.' : '수업을 시작한 뒤 맥에서는 「화면 보여주기」, 휴대폰에서는 「카메라로 보여주기」를 누르면 됩니다.'} 입금이 확인된 수강생만 들어옵니다.</p>
      <button onClick={open} disabled={busy} style={{ ...btn, padding: 16, fontSize: 16, background: 'var(--ac)', color: '#fff', border: 'none' }}>수업 시작</button>
      <button onClick={() => navigator.clipboard?.writeText('https://2hosunstudio.vercel.app/croquis/live').then(() => alert('링크를 복사했어요'))} style={btn}>수강생 입장 링크 복사</button>
    </div>
  )

  return (
    <div className={live.source === 'screen' ? 'cq-live' : 'cq-live cq-two'}>
      {live.source === 'screen' && (
        <div className="p-card" style={{ padding: 16, display: 'grid', gap: 10 }}>
          <div role="status" style={{ fontSize: 14, fontWeight: 900, color: cast.state === 'on' ? '#1d6b3f' : cast.state === 'lost' ? '#c0392b' : 'var(--td)' }}>
            {{ idle: '화면이 꺼져 있어요', connecting: '연결하는 중', on: '방송 중이에요', lost: '연결이 끊겼어요' }[cast.state]}
          </div>
          {cast.preview && <video ref={el => { if (el && el.srcObject !== cast.preview) el.srcObject = cast.preview }} autoPlay muted playsInline className="cq-prev" />}
          {cast.state === 'idle' && canScreen && <button onClick={() => cast.start('screen')} style={{ ...btn, padding: 16, fontSize: 16, background: '#FF4B1F', color: '#141210', border: 'none' }}>화면 보여주기</button>}
          {cast.state === 'idle' && <button onClick={() => cast.start('camera')} style={{ ...btn, padding: 16, fontSize: 16, ...(canScreen ? {} : { background: '#FF4B1F', color: '#141210', border: 'none' }) }}>카메라로 보여주기</button>}
          {cast.state === 'lost' && <button onClick={cast.retry} style={{ ...btn, padding: 16, fontSize: 16, background: '#FF4B1F', color: '#141210', border: 'none' }}>다시 연결</button>}
          {cast.state !== 'idle' && <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, fontWeight: 800 }}>
            <span>내 목소리</span>
            <div aria-hidden="true" style={{ flex: 1, height: 12, background: 'var(--g1)', borderRadius: 6, overflow: 'hidden' }}>
              <div style={{ width: `${Math.round((cast.micOn ? cast.level : 0) * 100)}%`, height: '100%', background: cast.level > 0.9 ? '#c0392b' : '#1d6b3f', transition: 'width .1s' }} />
            </div>
          </div>}
          <div role="group" aria-label="내보내는 화질" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr 1fr', gap: 6, alignItems: 'center', fontSize: 12.5, fontWeight: 800 }}>
            <span>화질</span>
            {Object.entries(QUALITY).map(([k, q]) => (
              <button key={k} aria-pressed={cast.quality === k} onClick={() => cast.setQuality(k)} style={{ ...btn, padding: '8px 4px', fontSize: 12.5, background: cast.quality === k ? 'var(--td)' : 'var(--surf)', color: cast.quality === k ? 'var(--surf)' : 'var(--td)' }}>{q.label}</button>
            ))}
          </div>
          <p style={{ ...hint, margin: 0 }}>그리는 프로그램이 느려지면 「가볍게」로 바꿔 주세요. 방송 중에도 바로 바뀝니다.</p>
          {cast.state !== 'idle' && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button aria-pressed={cast.micOn} onClick={cast.toggleMic} style={{ ...btn, background: cast.micOn ? 'var(--surf)' : '#FFC42E', color: cast.micOn ? 'var(--td)' : '#141210' }}>{cast.micOn ? '마이크 켜짐' : '마이크 꺼짐'}</button>
            <button onClick={cast.stop} style={btn}>화면 끄기</button>
          </div>}
        </div>
      )}
      <div className="p-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <h2 style={h2}>{live.session}회 {CROQUIS_SESSIONS[live.session - 1]}</h2>
          <b style={{ fontSize: 30, fontVariantNumeric: 'tabular-nums', color: left === 0 ? '#c0392b' : 'var(--td)' }}>{mmss}</b>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {CROQUIS_STEPS.map((s, i) => (
            <button key={s.name} disabled={busy} aria-pressed={i === live.step} onClick={() => save({ step: i, step_at: new Date().toISOString() })}
              style={{ ...btn, minHeight: 62, fontSize: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: i === live.step ? '#FF4B1F' : 'var(--surf)', color: i === live.step ? '#141210' : 'var(--td)' }}>
              <span>{s.name}</span><span style={{ fontSize: 14 }}>{s.min}분</span>
            </button>
          ))}
        </div>
      </div>
      <div className="p-card" style={{ padding: 16 }}>
        {!hand.missing && hand.hands.length > 0 && (
          <div style={{ display: 'grid', gap: 6, marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid var(--g1)' }}>
            <h2 style={h2}>손든 사람</h2>
            {hand.hands.map(h => (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                <b style={{ flex: 1, overflowWrap: 'anywhere' }}>{h.name}{h.state === 'speaking' && <span style={{ fontWeight: 600 }}> · {h.pub_session ? '말하는 중' : '마이크 켜는 중'}</span>}</b>
                {h.state === 'speaking'
                  ? <button onClick={() => hand.end(h)} style={{ ...btn, padding: '8px 12px', fontSize: 12.5 }}>발언 끝내기</button>
                  : <><button onClick={() => hand.grant(h)} style={{ ...btn, padding: '8px 12px', fontSize: 12.5, background: '#FF4B1F', color: '#141210', border: 'none' }}>말하게 하기</button><button onClick={() => hand.end(h)} aria-label={`${h.name} 손 내리기`} style={{ ...btn, padding: '8px 12px', fontSize: 12.5 }}>내리기</button></>}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 style={h2}>들어온 말</h2>
          {canPip && <button onClick={() => pip ? pip.close() : openPip('mini')} aria-pressed={!!pip} style={{ ...btn, padding: '8px 12px', fontSize: 12.5 }}>{pip ? '창 닫기' : '작은 창으로 띄우기'}</button>}
        </div>
        {canPip && !pip && <button onClick={() => openPip('panel')} style={{ ...btn, width: '100%', padding: '10px 12px', fontSize: 13, margin: '8px 0', background: 'var(--td)', color: 'var(--surf)' }}>진행 창 띄우기 (대화 · 손든 사람 · 화면 끄기)</button>}
        {canPip && !pip && <p style={{ ...hint, margin: '0 0 8px' }}>그리는 프로그램 위에 항상 떠 있는 창입니다.</p>}
        {msgs.length === 0 && <p style={{ ...hint, margin: 0 }}>아직 없어요.</p>}
        <div style={{ display: 'grid', gap: 6 }}>
          {msgs.map(m => (
            <button key={m.id} aria-pressed={m.done} onClick={() => done(m)} style={{ ...btn, textAlign: 'left', fontWeight: 500, fontSize: 15, lineHeight: 1.5, opacity: m.done ? 0.45 : 1 }}><b>{m.name}</b> {m.body}</button>
          ))}
        </div>
        {msgs.length > 0 && <p style={{ ...hint, margin: '10px 0 0' }}>답한 말은 누르면 흐려집니다.</p>}
      </div>
      {pip && pipKind === 'mini' && createPortal(
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, padding: '10px 12px', background: '#FF4B1F', color: '#141210' }}>
            <b style={{ fontSize: 16 }}>{CROQUIS_STEPS[live.step]?.name}</b>
            <b role="timer" style={{ fontSize: 26, fontVariantNumeric: 'tabular-nums' }}>{mmss}</b>
          </div>
          {!hand.missing && hand.hands.length > 0 && (
          <div style={{ display: 'grid', gap: 6, padding: 10, background: '#FFC42E', color: '#141210' }}>
            <h2 style={{ margin: 0, fontSize: 14 }}>손든 사람</h2>
            {hand.hands.map(h => (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
                <b style={{ flex: 1, overflowWrap: 'anywhere' }}>{h.name}{h.state === 'speaking' && <span style={{ fontWeight: 600 }}> · {h.pub_session ? '말하는 중' : '마이크 켜는 중'}</span>}</b>
                {h.state === 'speaking'
                  ? <button onClick={() => hand.end(h)} style={{ font: 'inherit', fontSize: 14, fontWeight: 800, padding: '8px 10px', border: 0, borderRadius: 6, cursor: 'pointer', background: '#F7F7F5', color: '#141210' }}>발언 끝내기</button>
                  : <><button onClick={() => hand.grant(h)} style={{ font: 'inherit', fontSize: 14, fontWeight: 800, padding: '8px 10px', border: 0, borderRadius: 6, cursor: 'pointer', background: '#141210', color: '#F7F7F5' }}>말하게 하기</button><button onClick={() => hand.end(h)} aria-label={`${h.name} 손 내리기`} style={{ font: 'inherit', fontSize: 14, fontWeight: 800, padding: '8px 10px', border: 0, borderRadius: 6, cursor: 'pointer', background: '#F7F7F5', color: '#141210' }}>내리기</button></>}
              </div>
            ))}
          </div>
        )}
          <div aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'grid', gap: 6, alignContent: 'start' }}>
            {msgs.length === 0 && <p style={{ margin: 0, fontSize: 14, opacity: 0.7 }}>아직 들어온 말이 없어요.</p>}
            {msgs.map(m => (
              <button key={m.id} aria-pressed={m.done} onClick={() => done(m)} style={{ textAlign: 'left', font: 'inherit', fontSize: 16, lineHeight: 1.45, padding: '8px 10px', border: 0, borderRadius: 6, background: '#2a2724', color: '#F7F7F5', cursor: 'pointer', opacity: m.done ? 0.4 : 1, overflowWrap: 'anywhere' }}>
                <b style={{ color: '#FFC42E' }}>{m.name}</b> {m.body}
              </button>
            ))}
          </div>
          {live.step < CROQUIS_STEPS.length - 1 && <button disabled={busy} onClick={() => save({ step: live.step + 1, step_at: new Date().toISOString() })} style={{ font: 'inherit', fontSize: 15, fontWeight: 800, padding: 12, border: 0, background: '#F7F7F5', color: '#141210', cursor: 'pointer' }}>다음: {CROQUIS_STEPS[live.step + 1].name}</button>}
        </div>, pip.document.body)}
      {pip && pipKind === 'panel' && createPortal(
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', boxSizing: 'border-box', fontSize: 15 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, padding: '10px 12px', background: '#FF4B1F', color: '#141210' }}>
            <b style={{ fontSize: 16 }}>{CROQUIS_STEPS[live.step]?.name}</b>
            <b role="timer" style={{ fontSize: 26, fontVariantNumeric: 'tabular-nums' }}>{mmss}</b>
          </div>
          <div role="status" style={{ padding: '6px 12px', fontSize: 13, fontWeight: 700, background: '#2a2724' }}>
            {live.source !== 'screen' ? '유튜브로 방송 중' : cast.state === 'on' ? `방송 중 · 마이크 ${cast.micOn ? '켜짐' : '꺼짐'}` : cast.state === 'idle' ? '화면이 꺼져 있어요' : cast.state === 'lost' ? '연결이 끊겼어요' : '연결하는 중'}
          </div>
          <div style={{ padding: 10, display: 'grid', gap: 6, borderBottom: '1px solid #3a3531' }}>
            <b style={{ fontSize: 13, color: '#FFC42E' }}>손든 사람{hand.hands.length > 0 && ` ${hand.hands.length}`}</b>
            {hand.hands.length === 0 && <span style={{ fontSize: 13, opacity: 0.6 }}>없어요</span>}
            {hand.hands.map(h => (
              <div key={h.id} style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 6, background: h.state === 'speaking' ? '#FFC42E' : '#2a2724', color: h.state === 'speaking' ? '#141210' : '#F7F7F5' }}>
                <b style={{ overflowWrap: 'anywhere' }}>{h.name}{h.state === 'speaking' && <span style={{ fontWeight: 600 }}> · {h.pub_session ? '말하는 중' : '마이크 켜는 중'}</span>}</b>
                {h.state === 'speaking'
                  ? <button onClick={() => hand.end(h)} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: '9px 8px', background: '#141210', color: '#F7F7F5' }}>발언 끄기</button>
                  : <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 6 }}>
                      <button onClick={() => hand.grant(h)} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: '9px 8px', background: '#FF4B1F', color: '#141210' }}>발언권 주기</button>
                      <button onClick={() => hand.end(h)} aria-label={`${h.name} 손 내리기`} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: '9px 12px', background: '#F7F7F5', color: '#141210' }}>내리기</button>
                    </div>}
              </div>
            ))}
          </div>
          <b style={{ padding: '10px 12px 0', fontSize: 13, color: '#46C8D2' }}>대화</b>
          <div aria-live="polite" style={{ flex: 1, minHeight: 80, overflowY: 'auto', padding: 10, display: 'grid', gap: 6, alignContent: 'start' }}>
            {msgs.length === 0 && <span style={{ fontSize: 13, opacity: 0.6 }}>아직 들어온 말이 없어요</span>}
            {msgs.map(m => (
              <button key={m.id} aria-pressed={m.done} onClick={() => done(m)} style={{ textAlign: 'left', font: 'inherit', fontSize: 15, lineHeight: 1.45, padding: '8px 10px', border: 0, borderRadius: 6, background: '#2a2724', color: '#F7F7F5', cursor: 'pointer', opacity: m.done ? 0.4 : 1, overflowWrap: 'anywhere' }}>
                <b style={{ color: '#FFC42E' }}>{m.name}</b> {m.body}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 6, padding: 10, borderTop: '1px solid #3a3531' }}>
            {live.step < CROQUIS_STEPS.length - 1 && <button disabled={busy} onClick={() => save({ step: live.step + 1, step_at: new Date().toISOString() })} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: '#F7F7F5', color: '#141210' }}>다음: {CROQUIS_STEPS[live.step + 1].name}</button>}
            {live.source === 'screen' && cast.state !== 'idle' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button aria-pressed={cast.micOn} onClick={cast.toggleMic} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: cast.micOn ? '#2a2724' : '#FFC42E', color: cast.micOn ? '#F7F7F5' : '#141210' }}>{cast.micOn ? '마이크 끄기' : '마이크 켜기'}</button>
                <button onClick={cast.stop} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: '#2a2724', color: '#F7F7F5' }}>화면 끄기</button>
              </div>
            )}
            {live.source === 'screen' && cast.state === 'idle' && <span style={{ fontSize: 12.5, opacity: 0.7 }}>화면은 진행 화면에서 다시 켤 수 있어요.</span>}
            {!endAsk
              ? <button onClick={() => setEndAsk(true)} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: 'transparent', color: '#ff8a73', border: '1px solid #ff8a73' }}>수업 끝내기</button>
              : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button disabled={busy} onClick={() => { setEndAsk(false); pip?.close(); cast.stop(); hand.clear(); save({ is_open: false, pub_session: null }) }} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: '#c0392b', color: '#fff' }}>정말 끝내기</button>
                  <button onClick={() => setEndAsk(false)} style={{ font: 'inherit', fontWeight: 800, border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 14, padding: 10, background: '#2a2724', color: '#F7F7F5' }}>취소</button>
                </div>}
          </div>
        </div>, pip.document.body)}
      <button disabled={busy} onClick={() => { if (confirm('수업을 끝낼까요? 수강생 화면이 닫혀요.')) { pip?.close(); cast.stop(); hand.clear(); save({ is_open: false, pub_session: null }) } }} className="cq-end" style={{ ...btn, padding: 15, color: '#c0392b' }}>수업 끝내기</button>
    </div>
  )
}
