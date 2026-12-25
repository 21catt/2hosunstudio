'use client'
import { useEffect, useRef } from 'react'
import { loadOpenStudio } from '../../lib/artistStudio'
import './studio.css'
import './facade.css'

// 로그인·가입 화면 뒤에 서는 픽셀 건물.
// 작업실 엔진을 보이지 않는 곳에 「구경 모드」로 띄워 두고, 엔진이 그리는 그림(eng.low)만 이 캔버스로 옮긴다.
// 읽는 것은 오픈 스튜디오와 같은 공개 정보뿐이다(artist_open_studio). 못 읽어도 빈 건물은 그린다.
//   zoom    : null(건물 전체) | [x%, y%] — 그 지점으로 당겨 본다
//   onReady : 엔진이 준비되면 한 번(캐릭터 그리기에 쓴다)   onFail : 그림을 못 띄웠을 때
export default function Facade({ zoom, onReady, onFail, children }) {
  const cv = useRef(null), host = useRef(null), stage = useRef(null)
  const cb = useRef({})
  useEffect(() => { cb.current = { onReady, onFail } })

  useEffect(() => {
    let alive = true, eng = null, raf = 0, last = -1e9
    ;(async () => {
      let remote = { seats: [], shared: { posts: [], likes: [], coffee: [], joins: [], asks: [] } }
      try { remote = await loadOpenStudio() } catch { /* 표가 없거나 막혀 있어도 건물은 보여 준다 */ }
      try {
        const { mountStudio } = await import('./engine')
        if (!alive || !host.current) return
        eng = mountStudio(host.current, { seats: remote.seats, me: remote.seats[0]?.seat || 'sm', shared: remote.shared, visitor: true }, {})
        const x = cv.current.getContext('2d')
        const tick = t => {
          if (!alive) return
          x.drawImage(eng.low, 0, 0)
          if (t - last > 3000) {   // 하늘 색을 화면 바탕에 맞춘다(낮·노을·밤)
            last = t
            try { const p = x.getImageData(3, 3, 1, 1).data; stage.current.parentElement.style.background = `rgb(${p[0]},${p[1]},${p[2]})` } catch {}
          }
          raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        cb.current.onReady?.(eng)
      } catch (e) { console.error('픽셀 건물을 띄우지 못했어요', e); cb.current.onFail?.() }
    })()
    return () => { alive = false; cancelAnimationFrame(raf); if (eng) eng.destroy() }
  }, [])

  return (
    <>
      <div ref={stage} className="pxl-stage"
        style={zoom ? { transformOrigin: `${zoom[0]}% ${zoom[1]}%`, '--dy': `${24 - zoom[1]}%` } : undefined}>
        <canvas ref={cv} width={360} height={566} role="img" aria-label="3층 작업실 건물" />
        {children}
      </div>
      <div ref={host} className="asr" style={{ display: 'none' }} aria-hidden="true" />
    </>
  )
}
