// 배경음악 한 대 — 앱 전체에서 하나만 돈다(겹치지 않는다). 화면이 바뀌어도 끊기지 않게 페이지가 아니라 여기서 쥔다.
//   · 곡 = 「Morning」 하나(기타·하프·플루트) — 2026-12-30 사용자 지시 「기존 배경음악과 교체」.
//     예전의 시간대 곡·캐럴·냥밭 곡(lib/cozyMusic)은 쓰지 않는다(파일은 남겨 둠 — 되돌리려면 player 를 createCozyMusic 으로).
//   · 켜고 끔 기억 = 2hs_castle_music(기존 값 그대로)
//   · 출처(CC BY 4.0) = MUSIC_CREDIT — 설정 화면과 새해 팝업에 적는다. 원본 mp3 를 AAC 로 줄인 파일.
export const MUSIC_CREDIT = { src: '/newyear/morning.m4a', title: 'Morning', by: 'Kevin MacLeod (incompetech.com)', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' }

const KEY = '2hs_castle_music'

// 음원 파일 하나를 되풀이하는 재생기 — 예전 재생기(createCozyMusic)와 같은 모양이라 부르는 쪽은 그대로다
function createFileMusic({ src, volume = 0.4 }) {
  let a = null, want = false, on = false
  const el = () => { if (!a) { a = new Audio(src); a.loop = true; a.preload = 'auto'; a.volume = volume } return a }
  return {
    get playing() { return on },
    get track() { return 'morning' },
    setFixed() {}, clearFixed() {}, setMode() {},   // 곡이 하나라 고를 것이 없다
    // 누른 순간에 소리 없이 한 번 틀어 둔다 — 아이폰은 누른 손길 안에서 튼 적이 있어야 나중에(로그인이 끝난 뒤) 틀 수 있다
    prime() {
      const x = el(); if (want) return
      x.muted = true
      x.play().then(() => { if (!want) { x.pause(); x.currentTime = 0 } x.muted = false }, () => { x.muted = false })
    },
    async start() {
      const x = el(); want = true; x.muted = false
      try { await x.play() } catch { want = on; return on }
      if (!want) { x.pause(); return false }   // 트는 사이에 꺼졌다
      on = true; return true
    },
    stop() { want = false; if (!a || !on) return; on = false; a.pause() },
    suspend() { if (on) a.pause() },
    resume() { if (on) a.play().catch(() => {}) },
  }
}

let m = null
const player = () => (m ??= createFileMusic({ src: MUSIC_CREDIT.src }))

export function musicWanted() { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export const musicPlaying = () => !!m?.playing
export async function startMusic() { return musicWanted() && !m?.playing ? player().start() : !!m?.playing }
export function stopMusic() { m?.stop() }
// 로그인 단추를 누른 순간에 부른다 — 로그인이 끝나 홈에 닿자마자 곡이 나오게(끈 사람은 건너뛴다)
export function primeMusic() { if (musicWanted()) { try { player().prime() } catch {} } }
// 아래 넷은 곡이 여럿이던 때의 자리 — 부르는 화면(3D 홈·냥밭)을 고치지 않으려고 남긴다
export function setMusicMode() {}
export function setMusicBase() {}
export function holdMusicTrack() {}
export function releaseMusicTrack() {}
export function suspendMusic(hidden) { if (hidden) m?.suspend(); else m?.resume() }
export async function toggleMusic(on) {
  try { localStorage.setItem(KEY, on ? '0' : '1') } catch {}
  if (on) { m?.stop(); return false }
  await player().start(); return true
}

if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') { window.__music = () => ({ on: !!m?.playing, track: m?.track, wanted: musicWanted() }); window.__musicStart = () => startMusic() }
