'use client'
import { useEffect, useRef, useState } from 'react'
import Facade from './Facade'

// 상주작가 가입 — 캐릭터를 먼저 만들고 계정을 만든다.
// 고를 수 있는 것은 출석 없이 쓰는 것뿐이다(출석 아이템은 작업실 꾸미기에서 열린다).
// 만든 캐릭터는 계정 메타(look)에 넣어 두었다가, 자리를 받고 처음 작업실에 들어올 때 내 방에 옮긴다.
const START = { h: '#2f2836', st: 'short', t: '#2b2fd4', sk: '#f8cda8', ap: '', gl: '', hat: '', o: 'tee', pt: 'long', pc: '#454a72', sh: 'snk', sc: '#2b2fd4', sf: '' }
const TABS = [['st', '머리'], ['fc', '얼굴'], ['o', '옷'], ['hat', '모자']]
const DOOR = [12, 70]

export default function ResidentSignup({ onSubmit, onBack, loading, error }) {
  const [eng, setEng] = useState(null)
  const [fail, setFail] = useState(false)
  const [sub, setSub] = useState('look')   // look | acct
  const [look, setLook] = useState(START)
  const [tab, setTab] = useState('st')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState('')
  const prev = useRef(null)

  useEffect(() => {
    if (!eng || !prev.current) return
    const x = prev.current.getContext('2d')
    x.imageSmoothingEnabled = false
    x.drawImage(eng.low, 22, 376, 90, 48, 0, 0, 180, 96)
    x.drawImage(eng.look(look), 0, 0, 96, 96, 62 - eng.OX * 2, 92 - eng.OY * 2, 192, 192)
  }, [eng, look, sub])

  const O = eng?.opts
  const free = k => (O ? O.CH[k].filter(o => !o[2]) : [])
  const set = (k, v) => setLook(l => ({ ...l, [k]: v }))
  const chips = (k, list) => (
    <div>{list.map(([id, n]) => <button type="button" key={id} aria-pressed={look[k] === id} onClick={() => set(k, id)}>{n}</button>)}</div>
  )
  const swatches = (k, list, label) => (
    <div role="group" aria-label={label}>
      {list.map(c => <button type="button" key={c} className="sw" aria-pressed={look[k] === c} aria-label={`${label} ${c}`} style={{ background: c }} onClick={() => set(k, c)} />)}
    </div>
  )
  function random() {
    if (!O) return
    const r = L => L[Math.floor(Math.random() * L.length)]
    setLook(l => ({ ...l, st: r(O.CH.st)[0], h: r(O.HC), gl: r(O.CH.gl)[0], sk: r(O.SK), o: r(O.CH.o)[0], t: r(O.TC), pt: r(O.CH.pt)[0], hat: r(free('hat'))[0] }))
  }
  function next() {
    if (!name.trim()) { setMsg('이름을 적어 주세요.'); return }
    setMsg(''); setSub('acct')
  }
  function submit(e) {
    e.preventDefault()
    if (!email.trim()) { setMsg('이메일을 적어 주세요.'); return }
    if (pw.length < 8) { setMsg('비밀번호는 8자 이상으로 해 주세요.'); return }
    if (pw !== pw2) { setMsg('비밀번호가 서로 달라요.'); return }
    setMsg('')
    onSubmit({ name: name.trim(), phone: phone.trim(), email: email.trim(), pw, look: fail ? null : look })
  }

  return (
    <div className="pxl" data-s="in">
      <div className="pxl-top"><h1>2호선 스튜디오</h1><p>상주작가 가입</p></div>
      {!fail && <Facade zoom={DOOR} onReady={setEng} onFail={() => setFail(true)} />}

      {sub === 'look' && (
        <div className="pxl-sheet">
          <h2><span>캐릭터 만들기</span><button type="button" className="x" onClick={onBack}>‹ 밖으로</button></h2>
          {!fail && <canvas ref={prev} className="pxl-prev" width={180} height={96} role="img" aria-label="내 캐릭터 미리보기" />}
          <label>이름<input value={name} maxLength={12} placeholder="작업실에서 부를 이름" onChange={e => setName(e.target.value)} /></label>
          {O && <>
            <div className="pxl-tabs" role="group" aria-label="고를 것">
              {TABS.map(([k, n]) => <button type="button" key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}
            </div>
            <div className="pxl-opts">
              {tab === 'st' && <>{chips('st', O.CH.st)}{swatches('h', O.HC, '머리 색')}</>}
              {tab === 'fc' && <>{chips('gl', O.CH.gl)}{swatches('sk', O.SK, '피부')}</>}
              {tab === 'o' && <>{chips('o', O.CH.o)}{swatches('t', O.TC, '옷 색')}{chips('pt', O.CH.pt)}</>}
              {tab === 'hat' && chips('hat', free('hat'))}
            </div>
          </>}
          {msg && <p className="err" role="alert">{msg}</p>}
          <div className="pxl-row">
            <button type="button" className="pxl-btn q" onClick={random} disabled={!O}>아무렇게나</button>
            <button type="button" className="pxl-btn" onClick={next}>다음</button>
          </div>
          <p className="mut">이름과 캐릭터는 작업실에 들어가서 다시 바꿀 수 있어요.</p>
        </div>
      )}

      {sub === 'acct' && (
        <form className="pxl-sheet" onSubmit={submit}>
          <h2><span>계정 만들기</span><button type="button" className="x" onClick={() => { setMsg(''); setSub('look') }}>‹ 캐릭터로</button></h2>
          <label>휴대폰 번호<input value={phone} inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" onChange={e => setPhone(e.target.value)} /></label>
          <label>이메일<input type="email" value={email} autoComplete="email" placeholder="example@email.com" onChange={e => setEmail(e.target.value)} /></label>
          <div className="pxl-row">
            <label>비밀번호<input type="password" value={pw} autoComplete="new-password" placeholder="8자 이상" onChange={e => setPw(e.target.value)} /></label>
            <label>한 번 더<input type="password" value={pw2} autoComplete="new-password" placeholder="다시 입력" onChange={e => setPw2(e.target.value)} /></label>
          </div>
          {(msg || error) && <p className="err" role="alert">{msg || error}</p>}
          <button className="pxl-btn" disabled={loading}>{loading ? '가입 중…' : '상주작가로 가입하기'}</button>
          <p className="mut">가입하면 바로 내 자리를 고르고 작업실로 들어가요.</p>
        </form>
      )}
    </div>
  )
}
