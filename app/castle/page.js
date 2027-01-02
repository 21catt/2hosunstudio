'use client'
// /castle — 3D 메인(Castle Jelly) 1단계, **숨긴 미리보기** (2026-10-19)
//
// 사용자 지시: "바로 바꾸지 말고 숨겨서 진행하다가 완벽히 교체되면 그때 웹에서 보이게".
//   · 관리자(오너)와 관리자가 「미리 열어 준」 학생(user_metadata.castle_beta — /admin/castle-beta)만 열린다.
//     그 밖은 원래 홈으로 돌려보낸다. 학생 홈에는 미리보기 대상에게만 입구가 보인다.
//   · 언제든 「예전 홈으로」(오른쪽 위) · 느린 기기 = 가벼운 모드 / 3D 를 못 그리면 대체 화면.
//   · 기존 학생 홈(/student)은 무변경.
// 구성: 가운데 3D 디오라마 · 왼쪽 수업 · 위 이번 주 일정 · 아래 기타 기능 · 오른쪽 유리 패널(오늘 + 장면 조절).
// 모바일: 위 일정 줄 · 「장면」 동그란 버튼(누르면 조절 패널) · 아래 시트(수업) + 기능 막대.

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { supabase } from '../../lib/supabase'
import { sortCoursesByCategory } from '../../lib/courseSort'
import { FARM_CATS, getSavedFarmCat } from '../../lib/farmCats'
import { getSavedTheme } from '../../lib/theme'
import LoadingCat from '../../components/LoadingCat'
import BookingPanel from '../../components/castle/BookingPanel'
import { guestStep } from '../../lib/guestStepSend'
import StudioWallPanel from '../../components/castle/StudioWallPanel'
import { useTodayWeather } from '../../components/WeatherBar'
import NyangPill from '../../components/castle/NyangPill'
import WaxScenePanel from '../../components/wax/WaxScenePanel'
import CatTalk from '../../components/CatTalk'
import { CATEGORY_STYLE } from '../../lib/categoryStyle'
import MyNextClass from '../../components/castle/MyNextClass'
import FirstClassBand, { isNewcomer } from '../../components/castle/FirstClassBand'
import NoticePopup from '../../components/NoticePopup'
import LastClassVideo from '../../components/LastClassVideo'
import TeacherIntro from '../../components/TeacherIntro'
import ClassPhotos, { EventPhotos } from '../../components/ClassPhotos'
import { daySeatLabel, daySeats, firstOpening } from '../../lib/myClasses'
import { devFirst, devLongTerm, useBookingData } from '../../lib/useBookingData'
import { CASTLE_SCENES, DEFAULT_SCENE, getSavedScene, saveSceneLocal, sceneOf, sceneUnlocked, sceneSelectable, longTermStudent } from '../../lib/castleScenes'
import s from './castle.module.css'
import { setMusicMode, setMusicBase, musicWanted, toggleMusic as flipMusic } from '../../lib/sharedMusic'
import LocationCard, { useStudioLocation } from '../../components/castle/LocationCard'
import { useTapSound } from '../../lib/useTapSound'

// 장면 = 원본 프롬프트 그대로 만든 시연판(CastleStudyScene, WebGPU). 옛 장면(CastleJellyScene)은 되돌릴 때를 위해 남겨 둔다.
const CastleJellyScene = dynamic(() => import('../../components/castle/CastleStudyScene'), { ssr: false })

// 카테고리 색 = 성의 색(lib/categoryStyle — 예약 패널과 한 표)
const CAT = Object.fromEntries(Object.entries(CATEGORY_STYLE).map(([k, v]) => [k, { name: v.name, dot: v.orb, tint: v.tint, ink: v.ink }]))
// 왼쪽 수업 아이콘 — 분류마다 3D 아이콘(public/castle-icons, 3D 홈과 같은 파스텔로 구워 둔 그림)
// 누르면 옆에 그 분류의 수업 목록이 펼쳐진다(하나뿐이어도). 작가 모임·자율창작은 메뉴에 두지 않는다.
const CLASS_MENU = [
  { key: 'drawing', label: '드로잉', title: '드로잉 수업', tint: '#fbd3e2', ring: '#f39fbe', match: c => c.category === 'drawing' && !/재봉/.test(c.name),
    order: ['기초 드로잉', '인체 드로잉'], sub: { '기초 드로잉': '선과 형태부터', '인체 드로잉': '뼈와 근육으로 보는 몸' } },
  { key: 'painting', label: '페인팅', title: '페인팅 수업', tint: '#e2d8fc', ring: '#b7a0ef', match: c => c.category === 'painting',
    order: ['명암의 이해', '색채 기초', '인물화', '임정아'], sub: { '명암의 이해': '빛과 그림자', '색채 기초': '색 섞기와 배색', '인물화': '얼굴을 그리기' } },
  { key: 'sculpture', label: '조소', title: '조소 수업', tint: '#d6e5fc', ring: '#93b8f2', match: c => c.category === 'sculpture', sub: { '조소 기초 두상': '흙으로 머리 빚기' } },
  { key: 'sewing', label: '재봉틀', title: '재봉틀 수업', tint: '#f5e1d4', ring: '#d9a98a', match: c => c.category === 'etc' || /재봉/.test(c.name), sub: { '재봉틀': '박음질부터 소품까지' } },
  { key: 'oneday', label: '원데이', title: '원데이 수업', tint: '#fdecc4', ring: '#f2c55c', match: c => c.category === 'oneday', sub: { '원데이': '하루에 한 작품' } },
]
const CUE_KEY = '2hs_castle_cue_done' // 누를 곳 화살표를 치운 기기
// 왼쪽을 가리키는 둥근 젤리 화살표(붉은색 + 흰 띠 + 윤기) — 위를 가리키는 쪽은 CSS 로 돌린다
const CUE_PATH = 'M21 12 L9 24 L21 36 M10 24 H38'
const CUE_ARROW = (
  <svg viewBox="0 0 48 48" width="44" height="44" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={CUE_PATH} stroke="#fff" strokeWidth="18" />
    <path d={CUE_PATH} stroke="#e8453c" strokeWidth="11" />
    <path d="M20 11.5 L9.5 22" stroke="#fff" strokeOpacity="0.6" strokeWidth="2.6" />
    <path d="M23 21.6 H36" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.4" />
  </svg>
)
const COURSES_KEY = '2hs_castle_courses' // 지난번 수업 목록(이 기기) — 아이콘 줄을 바로 띄우는 데만 쓴다
const rankIn = (order, name) => { const i = (order || []).findIndex(o => name.startsWith(o)); return i < 0 ? 99 : i }
const subOf = (m, name) => { const k = Object.keys(m.sub || {}).find(o => name.startsWith(o)); return k ? m.sub[k] : '' }
const courseHref = name => `/student/curriculum?tab=core&course=${encodeURIComponent(name)}` // 그 수업의 「수업 내용」으로
const bookHref = name => `/student/calendar?course=${encodeURIComponent(name)}`               // 예약 달력 — 그 수업의 가장 가까운 날이 골라진 채로
const OCTO_LIST = [['raspberry', '라즈베리', '#d81e4f'], ['blueberry', '블루베리', '#2f56e8'], ['tangerine', '귤', '#ff7a12']]
// 젤리 문어 먹이 — 던지면 몸속에서 3시간 동안 녹는다(최대 4마리 · 배가 비고 1시간이면 꼬르륵)
const fmtFoodLeft = ms => { const m = Math.max(1, Math.ceil(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분` }
const OCTO_FOODS = [['crab', '꽃게', '🦀'], ['shrimp', '새우', '🦐'], ['sardine', '정어리', '🐟']]
const OCTO_ACTS = [['stroll', '산책'], ['curl', '돌돌 말기'], ['wave', '손 흔들기'], ['ink', '먹물'], ['blush', '발그레']]
const CITRUS_LIST = [['orange', '오렌지', '#f58a1f'], ['blood', '블러드 오렌지', '#b8202e'], ['lemon', '레몬', '#f2d53c']]
const FLAVOUR_LIST = [['glacier', '빙하', '#8fd3ea'], ['rose', '로즈', '#f4b6cb'], ['lilac', '라일락', '#cdbcf3']]
const PICK_LINK = {
  tower:   { label: '탑 · 수업 소개 →',  href: '/student/curriculum' },
  gate:    { label: '성문 · 예약하기 →', href: '/student/calendar', booking: true },
  ship:    { label: '배 · 라운지 →',     href: '/lounge' },
  brazier: { label: '화로 · 냥밭 →',     href: '/student/farm' },
  cat:     { label: '냥이 · 3D 냥밭 →',  href: '/castle/farm' },
}
// 내 테마 → 장면 첫 모습(저장된 장면 설정이 없을 때만). 스페이스 = 밤, 노을빛 테마 = 노을.
const THEME_LOOK = {
  lilac: { flavour: 'lilac' }, liquid: { flavour: 'lilac' }, burgundy: { flavour: 'rose' },
  palu: { flavour: 'rose', timeOfDay: 0.5 }, ink: { timeOfDay: 0.45 },
  space: { flavour: 'lilac', timeOfDay: 0.92 }, glass: { flavour: 'glacier' },
}
const LOOK_KEY = '2hs_castle_look'
const DEFAULT_LOOK = { timeOfDay: 0.15, flow: 0.6, firmness: 0.45, damping: 0.5, flavour: 'glacier' }
function initialLook() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null')
    if (saved && typeof saved === 'object') return { ...DEFAULT_LOOK, ...saved }
  } catch {}
  let theme = 'ultra'
  try { theme = getSavedTheme() } catch {}
  return { ...DEFAULT_LOOK, ...(THEME_LOOK[theme] || {}) }
}
const DOW = ['일', '월', '화', '수', '목', '금', '토']
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// 해변 시범판 물빛(?beach=1) — 장면 FLAVOURS 의 해변 항목과 같은 이름
const BEACH_WATER_LIST = [['lagoon', '아쿠아', '#3fd9d0'], ['emerald', '에메랄드', '#22c495'], ['cobalt', '코발트', '#2f7fe0'], ['pinkLagoon', '핑크 라군', '#f28cb6']]

function Icon({ d }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
}
const DOCK = [
  { href: '/castle', label: '홈', icon: <path d="M4 11l8-7 8 7v9H4z" /> },
  { href: '/student/calendar', label: '캘린더', icon: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></> },
  { href: '/student/records', label: '기록', icon: <><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M9 9h6M9 13h6" /></> },
  { href: '/castle/farm', label: '냥밭', icon: <path d="M12 20V10M12 10c0-4 3-6 6-6 0 4-3 6-6 6zM12 13c0-3-2-5-5-5 0 3 2 5 5 5z" /> },
  { href: '/lounge', label: '라운지', icon: <path d="M5 6h14v9H9l-4 3z" /> },
  { href: '/student/notification', label: '알림', icon: <path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4" /> },
]

// 수업 아이콘 소리 음 — 위에서부터 도·레·미·파·솔·라·시·도
const SCALE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2]

export default function CastlePage() {
  const [allowed, setAllowed] = useState(false)
  const [courses, setCourses] = useState([])
  const [bookings, setBookings] = useState([])
  const [ticket, setTicket] = useState(null)
  // 처음 화면은 권한 확인 전 빈 판이라(서버·클라이언트 같은 마크업) 여기서 바로 저장값을 읽어도 된다
  const [look, setLook] = useState(() => (typeof window === 'undefined' ? DEFAULT_LOOK : initialLook()))
  const [catImg, setCatImg] = useState(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [ready, setReady] = useState(false)
  const [unread, setUnread] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)
  // 3D 배경 — 설정과 같은 값(lib/castleScenes). 출석 4·8·12·16회마다 하나씩 열린다
  const [bgScene, setBgScene] = useState('jelly')
  const [attended, setAttended] = useState(0)
  const [longTerm, setLongTerm] = useState(false) // 첫 출석이 3개월 넘게 전 = 3D 배경 모두 열림
  // 시트러스 젤리 세부 설정(품종·흐물거림·내부 감쇠) — 이 기기에 기억, 젤리가 뜨면 그대로 보낸다
  const [citrus, setCitrus] = useState(() => {
    const d = { variety: 'orange', firm: 0.5, damp: 0.35 }
    try { return { ...d, ...(JSON.parse(localStorage.getItem('2hs_citrus') || 'null') || {}) } } catch { return d }
  })
  const citrusVariety = citrus.variety
  // 젤리 문어(출석 8회) 세부 설정 — 맛·단단함·출렁임·조명 각도
  const [octo, setOcto] = useState(() => {
    const d = { flavour: 'raspberry', firm: 0.45, damp: 0.3, light: 0.5 }
    try { return { ...d, ...(JSON.parse(localStorage.getItem('2hs_octopus') || 'null') || {}) } } catch { return d }
  })
  // 젤리 문어 배 속(장면이 알려 준다) — { hungry, full, items: [{ name, left(ms) }] }
  const [octoBelly, setOctoBelly] = useState(null)
  // 설산 기차(출석 12회) 세부 설정 — 눈 양·기차 빠르기
  const [peak, setPeak] = useState(() => {
    const d = { snow: 0.6, speed: 0.45, time: 'auto' }
    try { return { ...d, ...(JSON.parse(localStorage.getItem('2hs_peak') || 'null') || {}) } } catch { return d }
  })
  function setPeakOpt(patch) {
    setPeak(c => { const n = { ...c, ...patch }; try { localStorage.setItem('2hs_peak', JSON.stringify(n)) } catch {}; return n })
    toFrame(patch)
  }
  function setOctoOpt(patch) {
    setOcto(c => { const n = { ...c, ...patch }; try { localStorage.setItem('2hs_octopus', JSON.stringify(n)) } catch {}; return n })
    toFrame(patch)
  }
  function setCitrusOpt(patch) {
    setCitrus(c => { const n = { ...c, ...patch }; try { localStorage.setItem('2hs_citrus', JSON.stringify(n)) } catch {}; return n })
    toFrame(patch)
  }
  const frameRef = useRef(null)
  const [frameTick, setFrameTick] = useState(0) // 장면 iframe 이 뜰 때마다 +1 — 벽 그림을 다시 보낸다
  const [isDevPreview, setIsDevPreview] = useState(false)
  const todayWeather = useTodayWeather() // 우리 스튜디오 장면 = 실제 날씨를 섬 바깥에만(방 안은 그대로)
  useEffect(() => {
    if (!frameTick || bgScene !== 'studio') return
    const dev = process.env.NODE_ENV === 'development' ? new URLSearchParams(window.location.search).get('wx') : null
    const code = dev !== null ? +dev : todayWeather?.code
    if (code !== undefined) frameRef.current?.contentWindow?.postMessage({ cmd: 'weather', code }, window.location.origin)
  }, [frameTick, todayWeather?.code, bgScene])
  useEffect(() => { setIsDevPreview(process.env.NODE_ENV === 'development' && new URLSearchParams(window.location.search).get('dev') === '1') }, [])
  useEffect(() => { setBgScene(getSavedScene()) }, [])
  const scene = sceneOf(bgScene)
  function chooseScene(key) {
    if (!sceneSelectable(key, { attended, unlockAll: isAdmin || longTerm })) return
    if (key === bgScene) return
    setBgScene(key); saveSceneLocal(key); setReady(false); setFallback(null); setPick(null)
    if (user?.id) supabase.from('user_prefs').upsert({ user_id: user.id, castle_scene: key }).then(() => {}, () => {})
  }
  // 젤리(iframe) 안을 누르면 이 화면엔 누른 소식이 안 온다 — 젤리가 알려 주면 장면 패널을 닫는다
  useEffect(() => {
    const onMsg = e => {
      if (e.origin !== window.location.origin) return
      if (e.data?.scene === 'belly') { setOctoBelly(e.data); return }
      if (e.data?.citrus === 'touch' || e.data?.scene === 'touch') { guestStep('scene'); setSceneOpen(false); setPick(null); setClassPick(null) }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])
  const toFrame = msg => { try { frameRef.current?.contentWindow?.postMessage(msg, window.location.origin) } catch {} }
  const [fallback, setFallback] = useState(null) // 'nowebgl' | 'lost' | 'slow'
  // 반응 소리 — 만지고 움직일 때만 나는 짧은 소리(public/jelly-sfx.js, 성·시트러스·문어 공용). 기본 켬, 끈 사람은 끈 채로 기억(2hs_castle_sfx)
  const [sfxOn, setSfxOn] = useState(() => { try { return typeof window === 'undefined' || localStorage.getItem('2hs_castle_sfx') !== '0' } catch { return true } })
  // 버튼 누름 소리 = lib/useTapSound(캘린더와 공용) — 스크립트 적재도 거기서
  useTapSound()
  function toggleSfx() {
    const v = !sfxOn
    try { localStorage.setItem('2hs_castle_sfx', v ? '1' : '0') } catch {}
    if (window.JellySfx) { window.JellySfx.enabled = v; if (v) window.JellySfx.play('pop') }
    setSfxOn(v)
  }
  // 배경음악 — 시간대마다 바뀌는 잔잔한 곡(lib/cozyMusic). 화면을 처음 누르는 순간부터 작게 흐르고(브라우저 규칙),
  // 「♪ 음악」으로 끈 사람은 끈 채로 기억한다(2hs_castle_music = '0'). 반응 소리와는 따로.
  const musicMode = bgScene === 'peak' ? 'christmas' : 'cozy'
  useEffect(() => { setMusicMode(musicMode); setMusicBase(bgScene === 'studio' ? 'studioJazz' : null) }, [musicMode, bgScene])
  const [musicOn, setMusicOn] = useState(() => typeof window === 'undefined' || musicWanted())
  const loc = useStudioLocation()   // 오시는 길 — 제목 아래 칩(넓은 화면)·위쪽 단추(휴대폰)
  async function toggleMusic() { setMusicOn(await flipMusic(musicOn)) }
  // 배터리 보호(2026-10-22) — 켜면 1초에 30번까지만 그린다(기본 꺼짐 = 화면 속도대로). 손을 뗀 4초 뒤 20번으로 줄이는 건 늘 켜져 있다
  const [battery, setBattery] = useState(() => { try { return typeof window !== 'undefined' && localStorage.getItem('2hs_castle_battery') === '1' } catch { return false } })
  function switchBattery(on) { try { localStorage.setItem('2hs_castle_battery', on ? '1' : '0') } catch {} setBattery(on) }
  const [lite, setLite] = useState(() => { try { return typeof window !== 'undefined' && localStorage.getItem('2hs_castle_lite') === '1' } catch { return false } })
  const [sceneKey, setSceneKey] = useState(0) // 가벼운 모드로 다시 그릴 때 장면을 새로 만든다
  const settingsRef = useRef(look)
  // 해변 = 기본 배경(2026-10-22 사용자 지시 「젤리성 대신 해변이 처음에 보이게」, components/castle/beach.js). 옛 젤리성 = 주소 ?beach=0
  const [beachPreview, setBeachPreview] = useState(true)
  useEffect(() => { try { if (new URLSearchParams(window.location.search).get('beach') === '0') setBeachPreview(false) } catch {} }, [])
  settingsRef.current = { ...look, catImg, reducedMotion, beach: beachPreview, fpsCap: battery ? 30 : 0 }
  // 처음 = 저장된 장면 설정(없으면 내 테마), 내 농부냥, 동작 줄이기
  useEffect(() => {
    const fc = FARM_CATS.find(c => c.key === getSavedFarmCat())
    setCatImg(fc?.img || null)
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    setReducedMotion(!!mq?.matches)
  }, [])
  // 장면 설정 기억 — 다음에 열어도 같은 모습
  useEffect(() => { try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)) } catch {} }, [look])
  const commandRef = useRef(null)
  const [pick, setPick] = useState(null)
  const [sceneOpen, setSceneOpen] = useState(false)
  const [bridgeUp, setBridgeUp] = useState(false)
  const [user, setUser] = useState(null)
  const [booking, setBooking] = useState(null) // null | { date, mine } — 예약 패널. mine = 「내 수업」 먼저
  const longTermOn = longTerm || devLongTerm()
  // 홈이 읽는 예약 자료(수업·자리·내 예약) — 주간 줄의 남은 자리와 「첫 수업」 띠가 쓴다. 규칙은 예약 패널과 같다(lib/myClasses)
  const { ctx: seatCtx, reload: reloadSeats } = useBookingData(user, allowed)
  const newcomer = devFirst() || isNewcomer(user, seatCtx)   // 가입은 했지만 아직 신청한 적 없는 사람
  // 수업 패널 — 장면을 가리지 않게 기본은 접힘, 펼친 상태는 기억한다
  const [classPick, setClassPick] = useState(null) // 펼친 수업 분류(아이콘)
  // 처음 온 사람에게 누를 곳을 알려 주는 붉은 화살표(휴대폰) — 수업 아이콘이나 날짜를 한 번 누르면 이 기기에서는 사라진다
  const [cue, setCue] = useState(false)
  useEffect(() => { try { if (!localStorage.getItem(CUE_KEY)) setCue(true) } catch {} }, [])
  const cueDone = () => { if (!cue) return; setCue(false); try { localStorage.setItem(CUE_KEY, '1') } catch {} }
  const [coursePick, setCoursePick] = useState(null) // 그 안에서 누른 수업 — 신청·내용·둘러보기를 펼친다
  useEffect(() => {
    if (!classPick) return
    const off = e => { if (!e.target.closest?.('[data-class-rail]')) setClassPick(null) }
    const esc = e => { if (e.key === 'Escape') setClassPick(null) }
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc) }
  }, [classPick])
  function openBooking(date) {
    // 비가입자도 같은 예약 패널(수업·자리 보기) — 예약 단추를 누를 때만 캘린더(가입 안내)로 간다(BookingPanel)
    setBooking({ date: date || ymd(new Date()), mine: !date && longTermOn }); setPick(null); setSceneOpen(false); setClassPick(null) }

  // 관리자만 — 숨긴 미리보기
  useEffect(() => {
    // 로컬 개발에서만: ?dev=1 이면 로그인 없이 장면을 본다(배포 빌드에선 이 분기가 없다)
    if (process.env.NODE_ENV === 'development' && new URLSearchParams(window.location.search).get('dev') === '1') { setAllowed(true); return }
    // 수업 아이콘 줄은 기다리지 않는다 — 지난번 목록을 바로 쓰고, 로그인 확인과 나란히 새로 받아 온다
    try { const saved = JSON.parse(localStorage.getItem(COURSES_KEY) || 'null'); if (Array.isArray(saved) && saved.length) setCourses(saved) } catch {}
    loadPublic()
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data?.user
      // 비가입자도 3D 홈을 본다(2026-10-20) — 수업 목록만 불러오고, 예약·기록은 가입 안내로
      // 비가입자의 배경 = 늘 「우리 스튜디오」(2026-12-30 사용자 지시 — 이 기기에 다른 배경이 남아 있어도). 둘러보는 동안 바꿔 보는 것은 된다
      if (!u) { setBgScene(DEFAULT_SCENE); setAllowed(true); return }
      const admin = u.user_metadata?.role === 'admin'
      try { if (localStorage.getItem('2hs_home_mode') !== 'castle') localStorage.setItem('2hs_home_mode', 'castle') } catch {} // 3D 홈에 들어오면 3D 모드
      setIsAdmin(admin)
      setUser(u)
      setAllowed(true)
      supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', u.id).eq('is_read', false)
        .then(({ count }) => setUnread(count || 0))
      loadMine(u)
    })
  }, [])
  async function loadPublic() {
    const { data: cs } = await supabase.from('class_courses').select('id, name, category').eq('is_active', true)
    if (cs) keepCourses(cs) // 받아 오지 못했으면 지난번 목록을 그대로 둔다
  }
  function keepCourses(cs) {
    const list = sortCoursesByCategory(cs)
    setCourses(list)
    try { localStorage.setItem(COURSES_KEY, JSON.stringify(list)) } catch {}
  }
  async function loadMine(u) {
      const today = ymd(new Date())
      supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('user_id', u.id).eq('attended', true)
        .then(({ count }) => setAttended(count || 0), () => {})
      supabase.from('bookings').select('class_date').eq('user_id', u.id).eq('attended', true).order('class_date', { ascending: true }).limit(1)
        .then(({ data }) => setLongTerm(longTermStudent(data?.[0]?.class_date)), () => {})
      const [{ data: cs }, { data: bs }, { data: tk }] = await Promise.all([
        supabase.from('class_courses').select('id, name, category').eq('is_active', true),
        supabase.from('bookings').select('class_name, class_date, class_time, course_id, status').eq('user_id', u.id).neq('status', 'cancelled').gte('class_date', today).order('class_date'),
        supabase.from('tickets').select('remain, total, expires_at').eq('user_id', u.id).maybeSingle(),
      ])
      if (cs) keepCourses(cs)
      setBookings(bs || [])
      setTicket(tk || null)
  }

  // 이번 주(오늘부터 7일)
  const week = useMemo(() => {
    const out = []
    const base = new Date()
    for (let i = 0; i < 7; i++) {
      const d = new Date(base); d.setDate(base.getDate() + i)
      const key = ymd(d)
      const b = bookings.find(x => x.class_date === key)
      const cat = b ? courses.find(c => c.id === b.course_id)?.category : null
      // 내 예약이 있는 날 = 점(예전 그대로) · 없는 날 = 남은 자리(「3자리」·「마감」)
      const seats = !b && seatCtx ? daySeats(seatCtx, key) : null
      out.push({ key, dow: DOW[d.getDay()], num: d.getDate(), today: i === 0, dot: b ? (CAT[cat]?.dot || '#f4a9c0') : 'transparent',
        seatText: daySeatLabel(seats), tight: seats?.kind === 'open' && seats.left != null && seats.left <= 2, full: seats?.kind === 'full' })
    }
    return out
  }, [bookings, courses, seatCtx])

  // 수업 — 아이콘 분류별 묶음(이름이 같은 수업은 하나로). 열린 수업이 없는 분류는 아이콘을 숨긴다
  const classMenu = useMemo(() => CLASS_MENU.map(m => {
    const names = []
    for (const c of courses) if (m.match(c) && !names.includes(c.name)) names.push(c.name)
    names.sort((a, b) => rankIn(m.order, a) - rankIn(m.order, b))
    return { ...m, names }
  }).filter(m => m.names.length), [courses])

  const next = bookings[0]
  // 말풍선의 냥이 = 내가 고른 농부냥(장면 마당의 그 냥이)
  const catAnchorRef = useRef(null), talkRef = useRef(null) // 장면 속 냥이 머리 위 자리 · 냥이를 눌렀을 때 다음 말
  const catInfo = useMemo(() => { const c = FARM_CATS.find(f => f.img === catImg); return c ? { name: c.name, img: c.img } : null }, [catImg])
  const night = !scene.embed && look.timeOfDay > 0.7
  const setL = patch => setLook(prev => ({ ...prev, ...patch }))
  function switchLite(on) {
    setLite(on)
    try { localStorage.setItem('2hs_castle_lite', on ? '1' : '0') } catch {}
    setFallback(null); setReady(false); setSceneKey(k => k + 1)
  }

  if (!allowed) return <div className={s.root} />

  return (
    <div className={`${s.root} ${night ? s.night : ''}`}>
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap" />
      {!ready && !fallback && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <LoadingCat label={<span style={{ display: 'block', textAlign: 'center', lineHeight: 1.6 }}>잠시만 기다려주세요<br />{beachPreview ? '해변을' : '젤리성을'} 불러오는 중입니다.</span>} />
        </div>
      )}
      {scene.embed ? (
        // 한 파일로 만든 장면(시트러스 젤리 등) — 자기 화면 글자는 숨기고(?embed=1) 장면만 뒤에 깐다. 잡아 늘리기는 그 안에서 그대로
        <iframe ref={frameRef} key={scene.key} src={scene.embed} title={`3D 배경 · ${scene.name}`} className={s.sceneFrame}
          onLoad={() => { setReady(true); setFrameTick(n => n + 1); toFrame(scene.key === 'octopus' ? octo : scene.key === 'peak' ? peak : citrus) }} />
      ) : (
        <div style={{ position: 'absolute', inset: 0 }} onPointerDownCapture={() => setSceneOpen(false)}>
          <CastleJellyScene key={`${sceneKey}${beachPreview ? '-beach' : ''}`} lite={lite} settingsRef={settingsRef} commandRef={commandRef} onReady={() => setReady(true)}
            catAnchorRef={catAnchorRef} onFallback={reason => { setReady(true); setFallback(reason) }}
            onPick={(kind, x, y) => {
              // 냥이를 누르면 말풍선이 다음 말을 한다(냥밭 가는 길은 말풍선 안 「3D 냥밭 →」)
              if (kind === 'cat' && talkRef.current) { talkRef.current.next(); setPick(null); return }
              setPick(PICK_LINK[kind] ? { ...PICK_LINK[kind], x, y } : null)
            }} />
        </div>
      )}

      <div className={s.badge}>{'새 3D 홈 · 오른쪽 위 「3D 모드」로 언제든 예전 화면 · 의견을 들려주세요'}</div>

      {/* 언제든 예전 홈으로 · 가벼운 모드 */}
      <div className={s.topActions}>
        {allowed && !user && <a href="/login" className={`${s.topBtn} ${s.glass}`}>로그인 / 가입</a>}
        <button data-loc-btn className={`${s.topBtn} ${s.glass} ${s.locTop}`} aria-expanded={loc.open} onClick={() => loc.setOpen(v => !v)}>📍 오시는 길</button>
        <button data-music-btn className={`${s.topBtn} ${s.glass}`} aria-pressed={musicOn} onClick={toggleMusic} aria-label={musicOn ? '배경음악 끄기' : '배경음악 켜기'}>{musicOn ? '♪ 음악' : '♪ 음악 끔'}</button>
        <button className={`${s.topBtn} ${s.glass}`} aria-pressed={sfxOn} onClick={toggleSfx} aria-label={sfxOn ? '반응 소리 끄기' : '반응 소리 켜기'}>{sfxOn ? '🔊 소리' : '🔇 소리 끔'}</button>
        {!scene.embed && <button className={`${s.topBtn} ${s.glass}`} aria-pressed={lite} onClick={() => switchLite(!lite)}>{lite ? '가벼운 모드 켜짐' : '가벼운 모드'}</button>}
        {isAdmin && <a className={`${s.topBtn} ${s.glass}`} href="/admin/castle-beta">미리보기 학생</a>}
        {user && <a className={`${s.topBtn} ${s.glass}`} href="/student" aria-label="3D 모드 끄기" onClick={() => { try { localStorage.setItem('2hs_home_mode', 'classic') } catch {} }}>
          3D 모드 <span aria-hidden="true" style={{ display: 'inline-block', width: 26, height: 15, borderRadius: 999, background: '#7f6bd6', verticalAlign: '-3px', marginLeft: 5, position: 'relative' }}>
            <span style={{ position: 'absolute', top: 2, right: 2, width: 11, height: 11, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
          </span>
        </a>}
      </div>

      {fallback && (
        <div className={s.fallback} role="dialog" aria-label="3D 화면 안내">
          <div className={`${s.fallbackCard} ${s.glass}`}>
            <div className={s.todayTitle}>
              {fallback === 'nowebgl' ? '이 기기에서는 3D 화면을 그릴 수 없어요' : fallback === 'lost' ? '3D 화면이 잠시 멈췄어요' : '이 기기에서는 3D 화면이 조금 느려요'}
            </div>
            <div className={s.muted}>예전 홈은 그대로 있어요. 메뉴는 아래에서 그대로 쓸 수 있어요.</div>
            <div className={s.row}>
              {fallback !== 'nowebgl' && <button className={`${s.chip} ${s.glass}`} onClick={() => switchLite(true)}>가벼운 모드로 다시</button>}
              <a className={s.primary} style={{ flex: 1 }} href="/student">예전 홈으로</a>
            </div>
            {fallback === 'slow' && <button className={s.linkBtn} onClick={() => setFallback(null)}>그냥 이대로 볼게요</button>}
          </div>
        </div>
      )}

      <div className={s.mast}>
        <div className={s.mastTitle}>2HOSUN<br />STUDIO</div>
        <div className={s.mastSub}>Castle Jelly · 2호선 스튜디오 화실</div>
        {/* 수업 장소 — 주소가 늘 보이고, 누르면 지도·길 안내 카드 */}
        <button data-loc-btn className={`${s.locChip} ${s.glass}`} aria-expanded={loc.open} onClick={() => loc.setOpen(v => !v)}>
          <span aria-hidden="true">📍</span> {loc.studio.address} <span className={s.locChipGo}>오시는 길</span>
        </button>
      </div>
      {loc.open && <LocationCard studio={loc.studio} onClose={() => loc.setOpen(false)} />}

      {/* 위 — 이번 주 일정 */}
      <section className={`${s.week} ${s.glass}`} aria-label="이번 주 일정">
        {cue && <span className={`${s.cueArrow} ${s.cueUp}`} aria-hidden="true">{CUE_ARROW}</span>}
        <div className={s.weekHead}><span>이번 주 일정</span><a href="/student/calendar">달력 전체 보기 →</a></div>
        <div className={s.days}>
          {week.map(d => (
            <button key={d.key} data-tap="key" onClick={() => { cueDone(); openBooking(d.key) }} aria-label={`${d.num}일 예약하기${d.seatText ? ` · ${d.full ? '마감' : `${d.seatText} 남음`}` : ''}`} className={`${s.day} ${d.today ? s.today : ''}`}>
              <span className={s.dayDow}>{d.today ? '오늘' : d.dow}</span>
              <span className={s.dayNum}>{d.num}</span>
              <span className={s.daySeat}>
                {d.seatText ? <span className={d.full ? s.daySeatOff : d.tight ? s.daySeatTight : undefined}>{d.seatText}</span>
                  : <span className={s.dot} style={{ background: d.dot }} />}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 왼쪽 — 수업 아이콘(분류) · 누르면 옆에 그 분류의 수업 목록 */}
      {!booking && classMenu.length > 0 && (
        <nav className={s.classRail} aria-label="수업" data-class-rail>
          {cue && <span className={`${s.cueArrow} ${s.cueSide}`} aria-hidden="true">{CUE_ARROW}</span>}
          {classMenu.map((m, i) => {
            const open = classPick === m.key
            const tile = (<>
              <span className={s.classTile} style={{ '--tint': m.tint, '--ring': m.ring }}><img src={`/castle-icons/${m.key}.png`} alt="" draggable={false} /></span>
              <span className={s.classLabel}>{m.label}</span>
            </>)
            return (
              <div key={m.key} className={s.classItem}>
                <button className={s.classIco} aria-expanded={open} aria-label={m.title} data-tap-pitch={SCALE[i % SCALE.length]} data-tap-close={open ? '1' : undefined}
                  onClick={() => { cueDone(); setClassPick(open ? null : m.key); setCoursePick(null) }}>{tile}</button>
                {open && (
                  <div className={`${s.classPop} ${s.glass}`} role="group" aria-label={m.title}>
                    <div className={s.classPopHead}><span className={s.catDot} style={{ background: m.ring }} />{m.title}<small>{m.names.length}개</small></div>
                    {m.names.map(n => {
                      const on = coursePick === n || m.names.length === 1 // 수업이 하나뿐인 분류 = 누르자마자 신청 단추(한 번 덜 누른다)
                      return (
                        <div key={n} className={`${s.classPopCard} ${on ? s.classPopCardOn : ''}`} style={{ '--ring': m.ring }}>
                          <button type="button" className={s.classPopItem} aria-expanded={on} onClick={() => setCoursePick(on ? null : n)}>
                            <span><b>{n}</b>{subOf(m, n) && <small>{subOf(m, n)}</small>}</span><span aria-hidden="true" className={s.classPopChev}>›</span>
                          </button>
                          {on && (
                            <div className={s.classPopActs}>
                              <a className={s.classPopGo} href={bookHref(n)}>수업 신청</a>
                              <a href={courseHref(n)}>수업 내용</a>
                              <a href="/student/curriculum?tab=core">다른 수업 둘러보기</a>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      )}

      {/* 오른쪽 — 오늘 + 장면 (모바일: 「장면」 버튼으로 펼침) */}
      <button className={`${s.sceneBtn} ${s.glass}`} aria-label={sceneOpen ? '장면 조절 닫기' : '장면 조절 열기'} aria-expanded={sceneOpen} onClick={() => setSceneOpen(v => !v)}>
        <Icon d={<><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>} />
      </button>
      <aside className={`${s.right} ${s.glass} ${sceneOpen ? s.rightOpen : ''}`} style={booking ? { visibility: 'hidden' } : undefined} aria-label="오늘과 장면 조절">
        <div className={s.todayBlock}>
          <div className={s.sectionLabel} style={{ padding: 0 }}>다음 수업</div>
          {next ? (<>
            <div className={s.todayTitle}>{next.class_name}</div>
            <div className={s.muted}>{next.class_date} · {next.class_time}</div>
          </>) : <div className={s.muted}>{user ? '예약한 수업이 없어요' : '가입하고 수업을 신청하면 여기에 보여요'}</div>}
          {ticket && <div className={s.muted}>수강권 {ticket.remain}/{ticket.total}회 남음</div>}
          <button className={s.primary} onClick={() => openBooking()}>수업 예약하기</button>
          <div className={s.hr} style={{ marginTop: 6 }} />
        </div>
        <div className={s.sectionLabel} style={{ padding: 0 }}>3D 배경</div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {CASTLE_SCENES.filter(sc => sc.ready).map(sc => {
            const open = sceneUnlocked(sc.key, { attended, unlockAll: isAdmin || longTerm })
            return (
              <button key={sc.key} className={`${s.chip} ${s.glass} ${bgScene === sc.key ? s.chipOn : ''}`} aria-pressed={bgScene === sc.key}
                disabled={!open} onClick={() => chooseScene(sc.key)} style={open ? undefined : { opacity: 0.55 }}
                aria-label={open ? `${sc.name} 배경` : `${sc.name} · 출석 ${sc.unlock}회에 열려요`}>
                {open ? sc.name : `🔒 출석 ${sc.unlock}회`}
              </button>
            )
          })}
        </div>
        {!isAdmin && <div className={s.muted}>{longTerm ? '3개월 넘게 함께해 주셔서 모든 배경이 열렸어요' : `수업에 출석할 때마다 새 배경이 열려요 · 지금 출석 ${attended}회 · 다닌 지 3개월이 넘으면 모두 열려요`}</div>}
        <div className={s.hr} style={{ marginTop: 2 }} />
        {scene.key === 'peak' ? (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>{scene.name}</div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {[['auto', '시계 따라'], ['day', '☀️ 낮'], ['night', '🌙 밤']].map(([id, label]) => (
            <button key={id} className={`${s.chip} ${s.glass} ${peak.time === id ? s.chipOn : ''}`} aria-pressed={peak.time === id} onClick={() => setPeakOpt({ time: id })}>{label}</button>
          ))}
        </div>
        <label className={s.slider}>눈 양
          <input type="range" min="0" max="1" step="0.01" value={peak.snow} onChange={e => setPeakOpt({ snow: +e.target.value })} style={{ accentColor: '#9fb8d6' }} />
        </label>
        <label className={s.slider}>기차 빠르기
          <input type="range" min="0" max="1" step="0.01" value={peak.speed} onChange={e => setPeakOpt({ speed: +e.target.value })} style={{ accentColor: '#c8323a' }} />
        </label>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'gift' })}>🎁 선물 내리기</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'whistle' })}>기적 울리기</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'pause' })}>기차 멈춤·출발</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'reset' })}>제자리로</button>
        </div>
        </>) : scene.key === 'octopus' ? (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>{scene.name}</div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {OCTO_FOODS.map(([id, label, icon]) => (
            <button key={id} className={`${s.chip} ${s.glass}`} disabled={!!octoBelly?.full} onClick={() => toFrame({ feed: id })}>{icon} {label} 주기</button>
          ))}
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.5, opacity: 0.8 }}>
          {!octoBelly ? '먹이를 던져 주면 몸속에서 3시간 동안 녹아요'
            : octoBelly.hungry ? '꼬르륵… 배고파요. 먹이를 던져 주세요'
            : octoBelly.items?.length ? `배 속 ${octoBelly.items.length}/${octoBelly.max || 4} · ` + octoBelly.items.map(f => `${f.name} ${fmtFoodLeft(f.left)}`).join(' · ')
            : '배가 비었어요 · 1시간 지나면 배고파져요'}
        </div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {OCTO_LIST.map(([id, label, c]) => (
            <button key={id} className={`${s.chip} ${s.glass} ${octo.flavour === id ? s.chipOn : ''}`} aria-pressed={octo.flavour === id}
              onClick={() => setOctoOpt({ flavour: id })}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: c, marginRight: 5 }} />{label}
            </button>
          ))}
        </div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {OCTO_ACTS.map(([cmd, label]) => (
            <button key={cmd} className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd })}>{label}</button>
          ))}
        </div>
        <label className={s.slider}>말랑 ↔ 단단
          <input type="range" min="0" max="1" step="0.01" value={octo.firm} onChange={e => setOctoOpt({ firm: +e.target.value })} style={{ accentColor: '#d81e4f' }} />
        </label>
        <label className={s.slider}>출렁임 잦아듦
          <input type="range" min="0" max="1" step="0.01" value={octo.damp} onChange={e => setOctoOpt({ damp: +e.target.value })} style={{ accentColor: '#9be3c4' }} />
        </label>
        <label className={s.slider}>조명 각도
          <input type="range" min="0" max="1" step="0.01" value={octo.light} onChange={e => setOctoOpt({ light: +e.target.value })} style={{ accentColor: '#f5c04a' }} />
        </label>
        <div className={s.row}>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'reset' })}>제자리로</button>
        </div>
        </>) : scene.key === 'wax' ? (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>{scene.name}</div>
        <WaxScenePanel s={s} send={toFrame} />
        </>) : scene.key === 'studio' ? (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>{scene.name}</div>
        <NyangPill send={toFrame} onPlay={() => setSceneOpen(false)} />
        <StudioWallPanel user={user} send={toFrame} frameTick={frameTick} dev={isDevPreview} />
        </>) : scene.embed ? (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>{scene.name}</div>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {CITRUS_LIST.map(([id, label, c]) => (
            <button key={id} className={`${s.chip} ${s.glass} ${citrusVariety === id ? s.chipOn : ''}`} aria-pressed={citrusVariety === id}
              onClick={() => setCitrusOpt({ variety: id })}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: c, marginRight: 5 }} />{label}
            </button>
          ))}
        </div>
        <label className={s.slider}>흐물거림 ↔ 단단함
          <input type="range" min="0" max="1" step="0.01" value={citrus.firm} onChange={e => setCitrusOpt({ firm: +e.target.value })} style={{ accentColor: '#f5a04a' }} />
        </label>
        <label className={s.slider}>출렁임 잦아듦(내부 감쇠)
          <input type="range" min="0" max="1" step="0.01" value={citrus.damp} onChange={e => setCitrusOpt({ damp: +e.target.value })} style={{ accentColor: '#9be3c4' }} />
        </label>
        <div className={s.row}>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'nudge' })}>살짝 튕기기</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => toFrame({ cmd: 'reset' })}>제자리로</button>
        </div>
        </>) : (<>
        <div className={s.sectionLabel} style={{ padding: 0 }}>장면</div>
        <label className={s.slider}>낮 · 노을 · 밤
          <input type="range" min="0" max="1" step="0.01" value={look.timeOfDay} onChange={e => setL({ timeOfDay: +e.target.value })} style={{ accentColor: '#b49ae8' }} />
        </label>
        {!beachPreview && <label className={s.slider}>폭포 세기
          <input type="range" min="0" max="1" step="0.01" value={look.flow} onChange={e => setL({ flow: +e.target.value })} style={{ accentColor: '#8fb8f0' }} />
        </label>}
        <label className={s.slider}>젤리 단단함
          <input type="range" min="0" max="1" step="0.01" value={look.firmness} onChange={e => setL({ firmness: +e.target.value })} style={{ accentColor: '#f08fb3' }} />
        </label>
        <label className={s.slider}>물결 잦아듦
          <input type="range" min="0" max="1" step="0.01" value={look.damping} onChange={e => setL({ damping: +e.target.value })} style={{ accentColor: '#9be3c4' }} />
        </label>
        <div className={s.row}>
          {(beachPreview ? BEACH_WATER_LIST : FLAVOUR_LIST).map(([id, label, c]) => (
            <button key={id} className={`${s.chip} ${s.glass} ${look.flavour === id ? s.chipOn : ''}`} aria-pressed={look.flavour === id}
              onClick={() => setL({ flavour: id })}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: c, marginRight: 5 }} />{label}
            </button>
          ))}
        </div>
        {beachPreview ? (<>
          <div className={s.row}>
            <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.bigWave()}>큰 파도</button>
            <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.dolphins()}>돌고래</button>
            <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.surf()}>서핑</button>
          </div>
          <div className={s.row}>
            <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.fireworks()}>불꽃놀이</button>
          </div>
          <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>사람을 누르면 폴짝 · 모래를 누르면 모래성 · 꽃게·문어·조개도 눌러 보세요</p>
        </>) : (<>
        <div className={s.row}>
          <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.fireworks()}>불꽃놀이</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => setBridgeUp(commandRef.current?.toggleBridge() ?? false)}>{bridgeUp ? '다리 내리기' : '다리 올리기'}</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.tip()}>흔들기</button>
        </div>
        <div className={s.row}>
          <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.salute()}>왕실 예포</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.coin()}>소원 동전</button>
          <button className={`${s.chip} ${s.glass}`} onClick={() => commandRef.current?.ball()}>공 던지기</button>
        </div>
        </>)}
        </>)}
        {!scene.embed && (<>
          <div className={s.sectionLabel} style={{ padding: 0 }}>배터리 보호</div>
          <div className={s.row}>
            <button className={`${s.chip} ${s.glass} ${!battery ? s.chipOn : ''}`} aria-pressed={!battery} onClick={() => switchBattery(false)}>끔 · 부드럽게</button>
            <button className={`${s.chip} ${s.glass} ${battery ? s.chipOn : ''}`} aria-pressed={battery} onClick={() => switchBattery(true)}>켬 · 1초 30번</button>
          </div>
          <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>켜면 움직임이 아주 조금 덜 매끄럽지만 배터리를 덜 써요. 손을 뗀 4초 뒤에는 어느 쪽이든 천천히 그려요</p>
        </>)}
        {/* 하단 메뉴에서 설정을 뺐다(캘린더 자리) — 설정은 이 패널 맨 아래에서 */}
        <a href="/student/settings" className={`${s.chip} ${s.glass}`} style={{ textAlign: 'center', textDecoration: 'none', color: 'inherit' }}>설정 열기</a>
      </aside>

      {/* 누른 곳 → 들어가기 */}
      {pick && (
        <a className={s.pick} href={pick.href} style={{ left: pick.x, top: pick.y }}
          onClick={e => { if (pick.booking) { e.preventDefault(); openBooking() } else setPick(null) }}>{pick.label}</a>
      )}

      {/* 냥이 말풍선 — 인사·수업 이야기·하루 한 번 질문(답은 선생님 화면에서 보인다). 예약 창이 열리면 비켜 준다 */}
      {!booking && catInfo && !scene.embed && !fallback && ready &&
        <CatTalk place="castle" user={user} cat={catInfo} nextBooking={next || null} anchorRef={catAnchorRef} controlRef={talkRef} />}

      {booking && (
        <BookingPanel key={booking.date} user={user} initialDate={booking.date} startMine={booking.mine} onClose={() => { setBooking(null); reloadSeats() }}
          onBooked={() => { if (user) loadMine(user) }} />
      )}

      {/* 장기 수강생 — 늘 가던 수업 바로 예약 */}
      {!booking && !sceneOpen && longTermOn && <MyNextClass user={user} onMore={() => openBooking()} onBooked={() => { if (user) loadMine(user) }} />}

      {/* 아직 수업을 신청한 적 없는 가입자 — 가까운 빈자리 하나(닫으면 그날은 안 뜬다) */}
      {!booking && !sceneOpen && !longTermOn && newcomer && <FirstClassBand ctx={seatCtx} onOpen={ds => openBooking(ds)} />}

      {/* 접속 안내 팝업(새해 인사 등 — lib/notices). 단추를 누르면 예약 패널로.
          오늘 수업이 이미 마감이면 빈 화면이 열리므로 가장 가까운 빈자리 날짜로 연다(장기 수강생은 「내 수업」 먼저) */}
      <NoticePopup onAction={() => openBooking(longTermOn || !seatCtx ? undefined : firstOpening(seatCtx, ymd(new Date()))?.ds)} newcomer={newcomer} />

      {/* 2026년 마지막 수업 영상 — 새해 인사를 닫은 뒤에(1월 14일까지) */}
      {!booking && !sceneOpen && <LastClassVideo />}
      {!booking && !sceneOpen && <TeacherIntro onBook={() => openBooking()} railCount={classMenu.length} />}
      {!booking && !sceneOpen && <ClassPhotos railCount={classMenu.length} classes={classMenu} />}
      {!booking && !sceneOpen && <EventPhotos railCount={classMenu.length} />}

      {/* 아래 — 기타 기능 */}
      <nav className={`${s.dock} ${s.glass}`} aria-label="기타 기능">
        {DOCK.map(d => (
          <a key={d.href} href={d.href} className={`${s.dockItem} ${s.glass}`} aria-label={d.label === '알림' && unread ? `알림 ${unread}개` : d.label}>
            <span style={{ position: 'relative', display: 'flex' }}>
              <Icon d={d.icon} />
              {d.label === '알림' && unread > 0 && <span className={s.badgeDot}>{unread > 99 ? '99+' : unread}</span>}
            </span>
            {d.label}
          </a>
        ))}
      </nav>

      <div className={s.howto}><b>How to play</b> — {scene.key === 'studio'
        ? '고양이를 누르면 쓰다듬기·야옹 · 두 손가락으로 확대 · 장난감을 고르면 끌어서 감자랑 놀기 · 화면을 끌어 스튜디오 돌려 보기 · 장면 패널에서 냥냥이 약 먹이기, 내 그림 벽 꾸미기'
        : scene.key === 'wax'
        ? '왁뿌를 잡고 비틀어 부숴 보세요 — 가장자리를 잡고 위아래 = 비틀기 · 좌우로 끌기 = 구부리기 · 두 손가락 꾹 · 톡 = 금 → 한 번 더 = 파삭 · 빈 곳을 끌어 돌려 보기 · 장면 패널에서 얼굴·그리기·왁스 색'
        : scene.key === 'peak'
        ? '저녁 6시가 되면 밤 — 집과 기차 창에 불이 켜지고 루돌프 코가 빛나요 · 산타 썰매를 끌어 하늘을 날기 · 썰매를 누르면 선물이 내려요 · 기차를 누르면 뿌뿌! · 집을 누르면 불 켜고 끄기 · 소나무를 누르면 눈이 털려요 · 빈 곳을 끌어 섬 돌리기'
        : scene.key === 'octopus'
        ? '장면 패널에서 꽃게·새우·정어리를 던져 주면 몸속에서 3시간 동안 녹아요 · 배가 비면 꼬르륵 · 문어를 톡 치면 움찔 · 머리를 꾹 누르면 납작 · 머리를 끌어 들어 올리기 · 다리를 끌어 늘리기 · 접시를 꾹 누르고 있으면 다리가 손가락을 감아요'
        : scene.embed
        ? '젤리를 잡아 늘렸다가 놓아 보기 · 오른쪽 장면 패널에서 오렌지 · 블러드 오렌지 · 레몬'
        : '탑·성문·배·화로·냥이를 눌러 들어가기 · 물을 끌어 물결 · 블록 옆면을 끌어 기울이기 · 소나무를 끌어 휘기 · 빈 곳을 끌어 돌려 보기'}</div>
    </div>
  )
}
