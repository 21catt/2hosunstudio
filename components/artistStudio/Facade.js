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
// 엔진이 뜨기 전에 보여 줄 건물 그림 — 지금 시각에 맞는 것을 고른다(엔진의 해 뜨고 지는 표와 같은 값).
const SUN = [[465,1055],[440,1090],[400,1120],[355,1145],[320,1175],[310,1195],[320,1190],[345,1165],[370,1120],[395,1075],[430,1040],[455,1035]]
// 그림과 바탕색은 facade.css 가 html[data-sky] 로 고른다. 아래 한 줄짜리 스크립트가 화면이 그려지기 전에 값을 넣는다
// (리액트가 붙을 때까지 기다리면 그동안 빈 화면이다).
function posterNow() {
  const d = new Date(), [r, s] = SUN[d.getMonth()], m = d.getHours() * 60 + d.getMinutes()
  return m < r - 30 || m > s + 40 ? 'night' : m < r + 40 || m > s - 50 ? 'dusk' : 'day'
}
const SKY_SCRIPT = `try{var S=${JSON.stringify(SUN)},d=new Date(),r=S[d.getMonth()][0],s=S[d.getMonth()][1],m=d.getHours()*60+d.getMinutes();document.documentElement.setAttribute('data-sky',m<r-30||m>s+40?'night':m<r+40||m>s-50?'dusk':'day')}catch(e){}`

export default function Facade({ zoom, onReady, onFail, children }) {
  const cv = useRef(null), host = useRef(null), stage = useRef(null)
  const cb = useRef({})
  useEffect(() => { document.documentElement.setAttribute('data-sky', posterNow()) }, [])   // 앱 안에서 넘어온 경우(스크립트가 안 돈다)
  useEffect(() => { cb.current = { onReady, onFail } })

  useEffect(() => {
    let alive = true, eng = null, raf = 0, last = -1e9
    ;(async () => {
      // 그림 엔진과 공개 정보를 함께 받는다(차례로 기다리면 그만큼 늦게 뜬다).
      // 그동안은 미리 그려 둔 건물 그림(POSTER)이 캔버스 바탕에 보이고, 문은 바로 누를 수 있다.
      const empty = { seats: [], shared: { posts: [], likes: [], coffee: [], joins: [], asks: [] } }
      try {
        const [{ mountStudio }, remote] = await Promise.all([
          import('./engine'),
          loadOpenStudio().catch(() => empty),   // 표가 없거나 막혀 있어도 건물은 보여 준다
        ])
        if (!alive || !host.current) return
        eng = mountStudio(host.current, { seats: remote.seats, me: remote.seats[0]?.seat || 'sm', shared: remote.shared, visitor: true }, {})
        const x = cv.current.getContext('2d')
        const tick = t => {
          if (!alive) return
          x.drawImage(eng.low, 0, 0)
          if (t - last > 3000) {   // 하늘 색을 화면 바탕에 맞춘다(낮·노을·밤)
            last = t
            try {
              const p = x.getImageData(3, 3, 1, 1).data
              if (p[3]) stage.current.parentElement.style.background = `rgb(${p[0]},${p[1]},${p[2]})`
              else last = -1e9   // 아직 첫 그림 전 — 검은 바탕을 입히지 않고 다음 프레임에 다시 본다
            } catch {}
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
      <script dangerouslySetInnerHTML={{ __html: SKY_SCRIPT }} />
      <div ref={stage} className="pxl-stage"
        style={zoom ? { transformOrigin: `${zoom[0]}% ${zoom[1]}%`, '--dy': `${24 - zoom[1]}%` } : undefined}>
        <canvas ref={cv} width={360} height={566} role="img" aria-label="3층 작업실 건물" />
        {children}
      </div>
      <div ref={host} className="asr" style={{ display: 'none' }} aria-hidden="true" />
    </>
  )
}
