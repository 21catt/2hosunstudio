'use client'
import { getGuest, guestProfile, saveGuest } from '../../../lib/guest'
import { useState, useEffect, useRef, useId, Fragment } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { guestStep } from '../../../lib/guestStepSend'
import { useTodayWeather } from '../../../components/WeatherBar'
import StudentNav from '../../../components/StudentNav'
import { NavIcon } from '../../../components/NavIcons'
import { sortCoursesByCategory } from '../../../lib/courseSort'
import { catStyle } from '../../../lib/categoryStyle'
import { courseCards, cardOf, preferredMember, slotOwners } from '../../../lib/courseGroups'
import { heldSeats, isSeatFull } from '../../../lib/seatHold'
import bk from '../../../components/castle/booking.module.css'
import { useTapSound } from '../../../lib/useTapSound'
import { fetchLockedDates, fetchLockedSlots, slotLocked } from '../../../lib/lockedDates'
import { isTooLateToBook, bookingCutoffMessage } from '../../../lib/bookingWindow'
import { consumeClassTicket, restoreClassTicket, refundsClassTicket, ticketStarted } from '../../../lib/booking'
import { sendPushToAdmins, sendPushToStaff } from '../../../lib/pushNotify'
import { sendKakaoToAdmins } from '../../../lib/kakaoNotify'
import { notifyStaff } from '../../../lib/adminNotify'
import { sendStaffAlert } from '../../../lib/staffAlert'
import { applyTheme, isValidTheme, getSavedTheme, DEFAULT_THEME } from '../../../lib/theme'
import MoodIndicator from '../../../components/MoodIndicator'
import LoadingCat from '../../../components/LoadingCat'
import CastleHero from '../../../components/castle/CastleHero'
import GlassBg from '../../../components/GlassBg'
import SpaceBg from '../../../components/SpaceBg'
import { useFreshTheme, useSpaceTheme } from '../../../lib/useFreshTheme'

const CAT_ICON = { drawing:'pencil', painting:'palette', sculpture:'box', oneday:'calendar', etc:'palette', free:'photo', meeting:'users' }
const CAT_NAME = { drawing:'드로잉', painting:'페인팅', sculpture:'조소', oneday:'원데이', etc:'기타 수업', free:'자율창작', meeting:'모임' }
const CAT_COLOR = { drawing:'#e8f5e0', painting:'#EDE7F6', sculpture:'#FFF3E0', etc:'#FBE9E1', free:'#E3F2FD', meeting:'#FFF8E1' }
const CAT_TEXT = { drawing:'var(--g5)', painting:'#4A148C', sculpture:'#E65100', oneday:'#AD1457', etc:'#8D4A2B', free:'#0D47A1', meeting:'#F57F17' }

const DEPOSIT = { bank: '국민은행', account: '392801-04-209666', holder: '양승민 (2호선스튜디오)' }

const ACCENT = 'var(--ac)'
const ACCENT_BG = 'var(--acBg)'
const ACCENT_TEXT = 'var(--acTx)'
const CARD = 'var(--card)'
const BORDER = 'var(--line)'

const CAT_IMAGES = [
  '/cats/cat01.png',
  '/cats/cat02.png',
  '/cats/cat03.png',
  '/cats/cat04.png',
  '/cats/cat05.png',
]

function getCatImage(d) {
  return CAT_IMAGES[(d * 7 + 3) % CAT_IMAGES.length]
}

// 특정 수업이 다음으로 열리는 날짜 (커리큘럼 → 예약 딥링크용)
function findNextOpenDate(course, lockedDates, onlyDow = null, onlyStart = null) {
  const now = new Date()
  for (let i = 0; i < 70; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const dow = d.getDay()
    if (dow === 1) continue
    if (onlyDow != null && dow !== onlyDow) continue
    if (!course.class_schedules?.some(s => s.day_of_week === dow)) continue
    if (course.class_exceptions?.some(e => e.day_of_week === dow)) continue
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    if (lockedDates?.has(ds)) continue  // 잠긴 날짜는 건너뜀
    // 그날 고를 수 있는 시간이 남아 있어야 한다 — 오늘 이미 마감된 시간으로 데려가지 않게
    if (!course.class_schedules.some(s => s.day_of_week === dow && (!onlyStart || s.start_time === onlyStart) && !isTooLateToBook(ds, s.start_time))) continue
    if (!course.is_unlimited) {
      if (course.start_date && ds < course.start_date) continue
      if (course.end_date && ds > course.end_date) continue
    }
    return d
  }
  return null
}

// ── 주간 시간표 (캘린더 '주간' 보기) ─────────────────────────────
// class_schedules(요일·시작/종료시간)로 요일(월~일) × 시작시간 격자를 만든다. 칸 클릭 = 그 수업 예약으로 이동.
const TT_DAYS = ['월', '화', '수', '목', '금', '토', '일'] // 표시 순서(월=0 … 일=6)
const TT_PALETTE = [
  { bg: 'rgba(127,146,39,0.20)', bd: 'rgba(127,146,39,0.5)', tx: '#4a5a12' },
  { bg: 'rgba(111,159,201,0.22)', bd: 'rgba(111,159,201,0.55)', tx: '#2c5578' },
  { bg: 'rgba(150,165,46,0.20)', bd: 'rgba(150,165,46,0.5)', tx: '#566b1a' },
  { bg: 'rgba(110,130,170,0.22)', bd: 'rgba(110,130,170,0.55)', tx: '#3a4a7a' },
  { bg: 'rgba(120,90,160,0.18)', bd: 'rgba(120,90,160,0.45)', tx: '#5a3f7a' },
]
const TT_ONEDAY = { bg: 'rgba(173,20,87,0.13)', bd: 'rgba(173,20,87,0.32)', tx: '#AD1457' }
function ttColor(name, category) {
  if (category === 'oneday') return TT_ONEDAY
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return TT_PALETTE[h % TT_PALETTE.length]
}
function WeeklyTimetableView({ classes, onPick }) {
  const byCell = {}
  const times = new Set()
  const seen = new Set()
  for (const c of (classes || [])) {
    for (const s of (c.class_schedules || [])) {
      const idx = ((s.day_of_week ?? 0) + 6) % 7 // js dow(0=일) → 표시(월=0)
      const dedupe = `${c.id}|${idx}|${s.start_time}|${s.end_time}`
      if (seen.has(dedupe)) continue
      seen.add(dedupe)
      times.add(s.start_time)
      const ck = `${idx}|${s.start_time}`
      ;(byCell[ck] = byCell[ck] || []).push({ course: c, s })
    }
  }
  const timeRows = [...times].sort()
  if (timeRows.length === 0) {
    return <div style={{ textAlign: 'center', padding: '34px 0', color: 'var(--tmu)', fontSize: 12.5, border: '1.5px dashed var(--g2)', borderRadius: 16, marginBottom: 12 }}>등록된 수업 시간표가 없어요 🐾</div>
  }
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="no-scrollbar" style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: 520, display: 'grid', gridTemplateColumns: '38px repeat(7, 1fr)', gap: 4 }}>
          <span />
          {TT_DAYS.map((d, i) => (
            <span key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 800, color: i === 5 ? '#5070a0' : i === 6 ? '#b05050' : 'var(--tmu)', paddingBottom: 2 }}>{d}</span>
          ))}
          {timeRows.map(t => (
            <Fragment key={t}>
              <span style={{ fontSize: 9.5, color: 'var(--tmu)', alignSelf: 'center', textAlign: 'right', paddingRight: 3 }}>{(t || '').slice(0, 5)}</span>
              {TT_DAYS.map((d, i) => {
                const items = byCell[`${i}|${t}`] || []
                if (items.length === 0) return <span key={i} style={{ minHeight: 50 }} />
                return (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {items.map(({ course, s }) => {
                      const col = ttColor(course.name || '', course.category)
                      return (
                        <button key={course.id + s.start_time} onClick={() => onPick(course)}
                          style={{ textAlign: 'left', minHeight: 50, width: '100%', border: `1px solid ${col.bd}`, background: col.bg, borderRadius: 11, padding: '6px', cursor: 'pointer', fontFamily: 'Nunito,sans-serif', display: 'flex', flexDirection: 'column', justifyContent: 'center', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }}>
                          <span style={{ fontSize: 10.5, fontWeight: 800, color: col.tx, lineHeight: 1.2, wordBreak: 'keep-all' }}>{course.name}</span>
                          {course.teacher && <span style={{ fontSize: 8.5, color: col.tx, opacity: 0.75, marginTop: 1 }}>{course.teacher}</span>}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 10.5, color: 'var(--tmu)', fontWeight: 700, textAlign: 'center', marginTop: 8 }}>칸을 누르면 그 수업 예약으로 이동해요 🐾</div>
    </div>
  )
}

export default function CalendarPage() {
  const router = useRouter()
  const todayWeather = useTodayWeather()
  const [user, setUser] = useState(null)
  useTapSound() // 터치 소리 — 홈과 같은 청축 키보드 소리(홈에서 끄면 여기서도 꺼진다)
  const [ticket, setTicket] = useState(null)
  const [meetingTickets, setMeetingTickets] = useState([])
  const [bookings, setBookings] = useState([])
  const [allBookings, setAllBookings] = useState([])
  const [classes, setClasses] = useState([])
  const [lockedDates, setLockedDates] = useState(new Map())
  const [lockedSlots, setLockedSlots] = useState(new Map())   // 타임 단위 잠금
  const [curriculumNames, setCurriculumNames] = useState(new Set())
  const [pendingCourse, setPendingCourse] = useState(null)
  const [pendingSlot, setPendingSlot] = useState(null) // 핵심내용 시간 클릭 딥링크 { dow, start }
  const deepLinkApplied = useRef(false)
  const [selectedDay, setSelectedDay] = useState(new Date().getDate())
  const [viewMode, setViewMode] = useState('month') // 'month' 월 달력 | 'week' 주간 시간표
  const [animDay, setAnimDay] = useState(null)
  const [selCat, setSelCat] = useState(null)
  const [selCourse, setSelCourse] = useState(null)
  const [selSchedule, setSelSchedule] = useState(null)
  const [bookBusy, setBookBusy] = useState(false)   // 예약 처리 중(중복 실행 방지)
  const [onedayInfoOpen, setOnedayInfoOpen] = useState(true) // 원데이 신청 시 가격·입금 안내 토글(기본 펼침)
  const [paymentModal, setPaymentModal] = useState(null)
  // 미가입자 예약 요청 — {course, schedule, date}. 관리자 알림+가입 권유.
  const [guestReq, setGuestReq] = useState(null)
  const [gName, setGName] = useState('')
  const [gPhone, setGPhone] = useState('')
  const [gSending, setGSending] = useState(false)
  const [gSent, setGSent] = useState(false)
  const [selectedCount, setSelectedCount] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetSlot, setSheetSlot] = useState(null)
  const [profileName, setProfileName] = useState('')
  const [depositModal, setDepositModal] = useState(null)
  const [moodStyle, setMoodStyle] = useState('cup')
  const now = new Date()
  const todayY = now.getFullYear()
  const todayM = now.getMonth()
  const todayD = now.getDate()
  const todayStr = `${todayY}-${String(todayM+1).padStart(2,'0')}-${String(todayD).padStart(2,'0')}`
  const [year, setYear] = useState(todayY)
  const [month, setMonth] = useState(todayM)
  const today = (year === todayY && month === todayM) ? todayD : -1
  const [loading, setLoading] = useState(true)
  const cellRefs = useRef({})
  const bookPanelRef = useRef(null)   // 달력 아래 신청 칸

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      // 비회원도 캘린더 열람 허용 — 예약 시 회원가입으로 유도
      setUser(data.user || null)
      loadData(data.user?.id || null).catch(e => { console.error('load failed', e); setLoading(false) })
    })
  }, [])

  // 커리큘럼 딥링크: ?course=(수업), ?dow=&start=(핵심내용 시간 클릭 → 그 요일·시간)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const p = q.get('course')
    if (p) setPendingCourse(p)
    const dw = q.get('dow'), st = q.get('start')
    if (dw != null && st) setPendingSlot({ dow: parseInt(dw, 10), start: st })
    if (!p && q.get('cat')) setPendingCat(q.get('cat'))   // ?cat=oneday — 그 종류의 가장 가까운 수업부터(비회원 환영 화면 「원데이 신청」)
  }, [])

  const [pendingCat, setPendingCat] = useState(null)
  useEffect(() => {
    if (!pendingCat || deepLinkApplied.current || classes.length === 0) return
    deepLinkApplied.current = true
    let best = null
    for (const c of classes.filter(c => c.category === pendingCat)) {
      const d = findNextOpenDate(c, lockedDates, null)
      if (d && (!best || d < best.d)) best = { c, d }
    }
    if (!best) { setPendingCat(null); return }   // 그 종류 수업이 없으면 평소처럼
    setYear(best.d.getFullYear()); setMonth(best.d.getMonth()); setSelectedDay(best.d.getDate())
    setSelCat(best.c.category); setSelCourse(best.c); setSelSchedule(null)
  }, [pendingCat, classes])

  // 3D 홈 예약 창에서 고른 것 그대로 — ?date=&cid=(수업)&sid=(시간). 시간까지 골라 온 비가입자는 신청 창까지 바로 연다 (2027-01-02)
  const [pendingPick, setPendingPick] = useState(() => {
    if (typeof window === 'undefined') return null
    const q = new URLSearchParams(window.location.search)
    const ds = q.get('date'), cid = q.get('cid')
    return cid && /^\d{4}-\d{2}-\d{2}$/.test(ds || '') ? { ds, cid, sid: q.get('sid') } : null
  })
  useEffect(() => {
    if (!pendingPick || loading) return
    const { ds, cid, sid } = pendingPick
    setPendingPick(null)
    const course = classes.find(c => String(c.id) === cid)
    const d = new Date(ds + 'T00:00:00')
    if (!course || isNaN(d)) return   // 없어진 수업이면 평소처럼(아래 자동 펼침)
    const times = (course.class_schedules || []).filter(s => s.day_of_week === d.getDay())
    const sch = sid ? times.find(s => String(s.id) === sid) : times.length === 1 ? times[0] : null
    const closed = lockedDates.has(ds) || !sch || slotLocked(lockedDates, lockedSlots, ds, sch.id) || isTooLateToBook(ds, sch.start_time)
    setSelCat(course.category); setSelCourse(course); setSelSchedule(closed ? null : sch)
    if (!closed && sid && !user) {
      // 가입 화면에 갔다가 뒤로 왔을 때 신청 창이 또 열리지 않게 고른 것은 주소에서 뺀다
      window.history.replaceState(null, '', `/student/calendar?date=${ds}`)
      openGuestRequest(course, sch, ds)
    } else setTimeout(() => bookPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
  }, [pendingPick, loading])

  // 홈 날짜 스트립 딥링크 (?date=YYYY-MM-DD)
  useEffect(() => {
    const ds = new URLSearchParams(window.location.search).get('date')
    if (!ds) return
    const d = new Date(ds + 'T00:00:00')
    if (isNaN(d)) return
    setYear(d.getFullYear()); setMonth(d.getMonth()); setSelectedDay(d.getDate())
  }, [])

  useEffect(() => {
    if (!pendingCourse || deepLinkApplied.current || classes.length === 0) return
    deepLinkApplied.current = true
    const course = classes.find(c => c.name === pendingCourse)
    if (!course) return
    // 시간 딥링크면 그 요일의 가장 가까운 날짜로, 아니면 다음 열리는 날짜로
    const d = findNextOpenDate(course, lockedDates, pendingSlot ? pendingSlot.dow : null, pendingSlot ? pendingSlot.start : null)
    if (!d) return
    setYear(d.getFullYear()); setMonth(d.getMonth()); setSelectedDay(d.getDate())
    setSelCat(course.category); setSelCourse(course)
    // 시간 딥링크면 해당 시간대까지 선택
    const sch = pendingSlot ? (course.class_schedules || []).find(s => s.day_of_week === pendingSlot.dow && s.start_time === pendingSlot.start) : null
    setSelSchedule(sch || null)
    // 시간까지 골라 들어왔으면 달력 아래 신청 칸이 바로 보이게
    if (sch) setTimeout(() => bookPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350)
  }, [pendingCourse, classes])

  // 최초 로드: 딥링크가 없으면 오늘 날짜의 첫 수업 시간표까지 자동으로 펼침
  useEffect(() => {
    if (classes.length === 0 || pendingCourse || pendingPick || selCat || selCourse) return
    if (pendingCat && classes.some(c => c.category === pendingCat)) return
    autoSelectFirst(selectedDay)
  }, [classes, pendingCat, pendingPick])

  async function loadData(userId) {
    const today = new Date().toISOString().split('T')[0]
    // 초기 로딩 쿼리 전부 병렬 발사 — 서로 독립이라 순차 대기를 1회 왕복으로 단축
    const [t, b, ab, profile, pref, mt, c, locked, lockedSlotMap, cur] = await Promise.all([
      userId ? supabase.from('tickets').select('*').eq('user_id', userId).single() : Promise.resolve({ data: null }),
      userId ? supabase.from('bookings').select('*').eq('user_id', userId).neq('status', 'cancelled') : Promise.resolve({ data: [] }),
      userId ? supabase.from('bookings').select('course_id, schedule_id, class_date, class_time').eq('status', 'booked') : Promise.resolve({ data: [] }),
      userId ? supabase.from('users').select('name').eq('id', userId).single() : Promise.resolve({ data: null }),
      userId ? supabase.from('user_prefs').select('*').eq('user_id', userId).single() : Promise.resolve({ data: null }),
      userId ? supabase.from('meeting_tickets').select('*').eq('user_id', userId).eq('status', 'confirmed').gt('remain', 0).gte('expires_at', today) : Promise.resolve({ data: [] }),
      // 공개 데이터: 로그인 여부와 무관하게 수업/스케줄/예외 로드 (관리자 예외·운영기간 반영)
      supabase.from('class_courses').select('*, class_schedules(*), class_exceptions(*)').eq('is_active', true),
      fetchLockedDates(),
      fetchLockedSlots(),
      supabase.from('course_curriculum').select('course_name'),
    ])
    if (userId) {
      setTicket(t.data)
      setBookings(b.data || [])
      setAllBookings(ab.data || [])
      setProfileName(profile.data?.name || '')
      setMoodStyle(pref.data?.mood_style || 'cup')
      // 계정에 저장된 테마가 있으면 기기 저장값보다 우선 (기기 간 동기화)
      if (isValidTheme(pref.data?.theme) && getSavedTheme() === DEFAULT_THEME) applyTheme(pref.data.theme)
      setMeetingTickets(mt.data || [])
    }
    setClasses(c.data || [])
    setLockedDates(locked)
    setLockedSlots(lockedSlotMap)
    setCurriculumNames(new Set((cur.data || []).map(r => r.course_name).filter(Boolean)))
    setLoading(false)
  }



  function bookingsInView() {
    return bookings.filter(b => {
      const d = new Date(b.class_date)
      return d.getFullYear() === year && d.getMonth() === month
    })
  }

  function bookedDays() {
    return new Set(bookingsInView().map(b => new Date(b.class_date).getDate()))
  }
  // 날짜 → 예약한 수업의 분류 색(3D 홈 날짜 띠의 동그란 점과 같은 색) · 한 날에 여럿이면 앞에서 셋까지
  function bookedDots() {
    const m = {}
    for (const b of bookingsInView()) {
      const d = new Date(b.class_date).getDate()
      const c = classes.find(x => x.id === b.course_id) || classes.find(x => x.name === b.class_name)
      const col = catStyle(c?.category).orb
      ;(m[d] = m[d] || []); if (!m[d].includes(col) && m[d].length < 3) m[d].push(col)
    }
    return m
  }

  // 관리자 수업현황과 동일하게 예외 요일·운영 기간을 반영 (동기화)
  function courseOpenOnDay(c, day) {
    const dow = new Date(year, month, day).getDay()
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    if (lockedDates.has(dateStr)) return false  // 관리자 날짜 잠금 → 그날 예약 불가
    if (!c.class_schedules?.some(s => s.day_of_week === dow)) return false
    if (c.class_exceptions?.some(e => e.day_of_week === dow)) return false
    if (!c.is_unlimited) {
      if (c.start_date && dateStr < c.start_date) return false
      if (c.end_date && dateStr > c.end_date) return false
    }
    return true
  }

  function dayClasses(day) {
    // 카테고리 순(드로잉→페인팅→조소→자율창작→모임) 정렬
    return sortCoursesByCategory(classes.filter(c => courseOpenOnDay(c, day)))
  }

  function getSchedulesForDay(course, day) {
    const dow = new Date(year, month, day).getDay()
    const seen = new Set()
    return (course.class_schedules || []).filter(s => s.day_of_week === dow).filter(s => {
      const key = `${s.start_time}-${s.end_time}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).sort((a,b) => a.start_time.localeCompare(b.start_time))
  }

  function isBooked(courseId, scheduleId, day) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    return bookings.some(b => b.course_id === courseId && b.schedule_id === scheduleId && b.class_date === dateStr)
  }

  function getBookingCount(courseId, scheduleId, day) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    return allBookings.filter(b => b.course_id === courseId && b.schedule_id === scheduleId && b.class_date === dateStr).length
  }

  // 같은 날짜+시간대(start~end)의 모든 일반수업 예약을 합산 — 5개 수업이 물리 5자리를 공유하므로
  // 한 수업 예약이 같은 시간의 다른 수업 자리도 차감한다. (자율창작·모임은 별도라 제외)
  function sharedSlotCountByDate(dateStr, startTime, endTime) {
    const slot = `${startTime}~${endTime}`
    const excluded = new Set(classes.filter(c => c.category === 'free' || c.category === 'meeting' || c.category === 'oneday').map(c => c.id))
    return allBookings.filter(b => b.class_date === dateStr && b.class_time === slot && !excluded.has(b.course_id)).length
  }
  function sharedSlotCount(day, startTime, endTime) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    return sharedSlotCountByDate(dateStr, startTime, endTime)
  }

  // 달력 셀 예약 신호: 'open'(여유 슬롯 있음) | 'full'(다 참) | null(수업 없음)
  function dayAvailability(day) {
    const cls = dayClasses(day)
    if (!cls.length) return null
    for (const c of cls) {
      if (c.category === 'free' || c.category === 'meeting' || c.category === 'oneday') return 'open'
      for (const s of getSchedulesForDay(c, day)) {
        if (!isSeatFull(c, sharedSlotCount(day, s.start_time, s.end_time))) return 'open'
      }
    }
    return 'full'
  }

  function getBooking(courseId, scheduleId, day) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    return bookings.find(b => b.course_id === courseId && b.schedule_id === scheduleId && b.class_date === dateStr)
  }

  function canCancel(b) {
    if (b.attended === true) return false
    const startStr = (b.class_time || '00:00').split('~')[0]
    return new Date() < new Date(`${b.class_date}T${startStr}:00`)
  }

  function spawnParticles(el) {
    if (!el) return
    const colors = ['#c8e6c0','#6db870','#3d8b50','#a8d4a0','#fff']
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('div')
      const angle = (i/8)*360
      const dist = 20 + Math.random()*20
      s.style.cssText = `position:absolute;width:6px;height:6px;border-radius:50%;background:${colors[i%5]};left:50%;top:50%;margin:-3px;pointer-events:none;z-index:99;animation:spark 0.6s ease-out forwards;--tx:${Math.cos(angle*Math.PI/180)*dist}px;--ty:${Math.sin(angle*Math.PI/180)*dist}px;`
      el.appendChild(s)
      setTimeout(() => s.remove(), 700)
    }
  }

  function handleDayClick(d) {
    const dow = new Date(year, month, d).getDay()
    if (dow === 1) return
    setSelectedDay(d)
    autoSelectFirst(d)   // 첫 카테고리·첫 수업 자동 펼침(시간표까지)
    setAnimDay(d)
    spawnParticles(cellRefs.current[d])
    setTimeout(() => setAnimDay(null), 500)
  }

  // 그날 첫 카테고리(자율창작 제외)의 첫 수업을 자동 선택 → 시간표까지 바로 보이게
  function autoSelectFirst(d) {
    const first = dayClasses(d).find(c => c.category !== 'free') // dayClasses는 카테고리 순 정렬됨
    if (first) { setSelCat(first.category); setSelCourse(first); setSelSchedule(null) }
    else { setSelCat(null); setSelCourse(null); setSelSchedule(null) }
  }

  function monthDiff() {
    return (year - todayY) * 12 + (month - todayM)
  }

  function changeMonth(delta) {
    const newDate = new Date(year, month + delta, 1)
    const diff = (newDate.getFullYear() - todayY) * 12 + (newDate.getMonth() - todayM)
    if (diff < -3 || diff > 3) return
    setYear(newDate.getFullYear())
    setMonth(newDate.getMonth())
    setSelectedDay(1)
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
  }

  function isBookable(day) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    if (lockedDates.has(dateStr)) return false
    const todayStr = `${todayY}-${String(todayM+1).padStart(2,'0')}-${String(todayD).padStart(2,'0')}`
    if (dateStr < todayStr) return false
    const diff = monthDiff()
    if (diff > 1) return false
    return true
  }

  async function execBook(course, schedule, dateStr) {
    // 이 시간만 잠긴 경우 — 날짜 전체 잠금은 위 isBookable 이 이미 막는다
    if (slotLocked(lockedDates, lockedSlots, dateStr, schedule.id)) {
      alert('이 시간은 예약이 닫혀 있어요 🐾\n다른 시간을 골라 주세요.')
      return
    }
    // 예약 직전 같은 시간대 실시간 확인 — 다른 수업 포함 5자리가 이미 찼으면 막음
    const slot = `${schedule.start_time}~${schedule.end_time}`
    const excluded = new Set(classes.filter(c => c.category === 'free' || c.category === 'meeting' || c.category === 'oneday').map(c => c.id))
    const { data: live } = await supabase.from('bookings').select('course_id, class_time').eq('status', 'booked').eq('class_date', dateStr)
    const taken = (live || []).filter(b => b.class_time === slot && !excluded.has(b.course_id)).length
    if (isSeatFull(course, taken)) {
      alert('이 시간대 자리가 방금 마감됐어요. 다른 시간을 선택해 주세요 🐾')
      setSelSchedule(null); loadData(user.id); return
    }
    // 수강권 차감을 먼저(DB 원자 연산) — 화면 값으로 빼면 연달아 예약할 때 차감이 유실된다
    const consumed = await consumeClassTicket({ userId: user.id, fallbackTicket: ticket })
    if (!consumed) { alert('수강권 잔여가 없어요 🐾'); loadData(user.id); return }
    const { data: newBooking, error: bookErr } = await supabase.from('bookings').insert({
      user_id: user.id,
      course_id: course.id,
      schedule_id: schedule.id,
      class_name: course.name,
      class_date: dateStr,
      class_time: `${schedule.start_time}~${schedule.end_time}`,
      teacher: course.teacher,
      status: 'booked'
    }).select().single()
    if (bookErr) { // 예약 실패 → 차감 되돌리기
      await restoreClassTicket({ userId: user.id, fallbackTicket: consumed })
      alert('예약에 실패했어요. 다시 시도해 주세요 🐾'); loadData(user.id); return
    }
    const { data: profile } = await supabase.from('users').select('name').eq('id', user.id).single()
    const pushMsg = `${profile?.name || '학생'}님 ${course.name} ${dateStr} ${schedule.start_time} 예약`
    await notifyStaff({ courseId: course.id, scheduleId: schedule.id, type: 'booking_created', title: '새 예약', body: pushMsg, related_id: newBooking?.id })
    sendPushToStaff(course.id, '🐾 새 예약', pushMsg, schedule.id)
    // 카톡은 예약 행 INSERT 웹훅(/api/kakao/send)이 이미 보낸다 — 여기서 또 보내면 두 번 간다
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
    loadData(user.id)
  }

  // 유효한(기간 내·잔여 있는) 수강권 여부
  function hasValidTicket() {
    return !!(ticket && ticket.remain > 0 && ticket.expires_at >= todayStr && ticketStarted(ticket, todayStr))
  }

  // 수강권 없음/만료/소진 상태의 예약 → 예약은 만들지 않고 관리자에게 요청 알림(연락처 포함)
  async function sendBookingRequest(course, schedule, dateStr) {
    const { data: profile } = await supabase.from('users').select('name, phone').eq('id', user.id).single()
    const nm = profile?.name || profileName || '학생'
    const phone = profile?.phone || '미등록'
    const when = `${dateStr} ${schedule.start_time}~${schedule.end_time}`
    await notifyStaff({ courseId: course.id, type: 'booking_request', title: '📩 수업 예약 요청 (수강권 확인 필요)', body: `${nm}님이 ${course.name} 예약을 요청했어요.\n일시: ${when}\n연락처: ${phone}\n수강권이 없거나 소진된 상태예요. 확인 후 안내해 주세요.` })
    sendPushToStaff(course.id, '📩 예약 요청', `${nm}님 ${course.name} ${when} · 연락처 ${phone}`)
    sendKakaoToAdmins('📩 예약 요청', `${nm}님 ${course.name} ${when} / 연락처 ${phone}`)
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
    alert('예약 요청이 접수됐어요! 강사님이 확인 후 연락드릴게요 🐾')
  }

  // 원데이 신청 — 수강권 불필요, 계약금 입금 대기(confirmed:false)로 예약 생성 후 관리자 알림
  async function bookOneday(course, schedule, dateStr) {
    if (slotLocked(lockedDates, lockedSlots, dateStr, schedule.id)) {
      alert('이 시간은 예약이 닫혀 있어요 🐾\n다른 시간을 골라 주세요.')
      return
    }
    const slot = `${schedule.start_time}~${schedule.end_time}`
    const excluded = new Set(classes.filter(c => c.category === 'free' || c.category === 'meeting' || c.category === 'oneday').map(c => c.id))
    const { data: live } = await supabase.from('bookings').select('course_id, class_time').eq('status', 'booked').eq('class_date', dateStr)
    const taken = (live || []).filter(b => b.class_time === slot && b.course_id === course.id).length
    if (isSeatFull(course, taken)) { alert('자리가 방금 마감됐어요 🐾'); setSelSchedule(null); loadData(user.id); return }
    const { data: nb } = await supabase.from('bookings').insert({
      user_id: user.id, course_id: course.id, schedule_id: schedule.id,
      class_name: course.name, class_date: dateStr, class_time: slot,
      teacher: course.teacher, status: 'booked', confirmed: false, amount: course.price || 0,
    }).select().single()
    const { data: profile } = await supabase.from('users').select('name, phone').eq('id', user.id).single()
    const nm = profile?.name || profileName || '학생'
    const msg = `${nm}님이 원데이 "${course.name}" ${dateStr} ${schedule.start_time} 신청. 금액 ${(course.price || 0).toLocaleString()}원. 입금 확인 후 확정 필요. 연락처 ${profile?.phone || '미등록'}`
    await notifyStaff({ courseId: course.id, type: 'meeting_pending', title: '원데이 신청 (입금 대기)', body: msg, related_id: nb?.id })
    sendPushToStaff(course.id, '🎨 원데이 신청', msg)
    // 카톡은 예약 행 INSERT 웹훅(/api/kakao/send)이 이미 보낸다 — 여기서 또 보내면 두 번 간다
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
    // 신청하면 곧바로 계좌번호·입금액(2027-01-01 사용자 지시 — 예전엔 알림 한 줄뿐이라 어디로 얼마를 보낼지 다시 찾아야 했다)
    setDepositModal({ ...(nb || {}), class_name: course.name, class_date: dateStr, class_time: slot, amount: course.price || 0, oneday: true })
    loadData(user.id)
  }

  // ⚠️ 중복 실행 방지 — 버튼을 두 번 누르면 예약 2건이 생길 수 있다(관리자 대신 예약의 bookBusy 와 같은 역할)
  async function handleBook() {
    if (bookBusy) return
    setBookBusy(true)
    try { await handleBookInner() } finally { setBookBusy(false) }
  }

  // 미가입자 신청 창 열기
  function openGuestRequest(course, schedule, date) {
    const g = getGuest(); setGName(g?.name || ''); setGPhone(g?.phone || '') // 비회원으로 적어 둔 이름·연락처(lib/guest) — 다시 적지 않게
    setGSent(false)
    guestStep('guest_request', course?.name)
    setGuestReq({ course, schedule, date })
  }

  async function handleBookInner() {
    if (!user) {
      // 미가입자 = 예약 '요청'(관리자 알림+가입 권유). 선택한 수업·시간으로 폼 열기.
      if (!selCourse || !selSchedule) { router.push('/signup'); return }
      const d = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`
      if (lockedDates.has(d)) { alert('이 날은 예약이 닫혀 있어요 🐾'); return }
      if (isTooLateToBook(d, selSchedule.start_time)) { alert(bookingCutoffMessage(d, selSchedule.start_time)); return }
      openGuestRequest(selCourse, selSchedule, d)
      return
    }
    if (!selCourse || !selSchedule) return
    const lockStr = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`
    if (lockedDates.has(lockStr)) { alert('이 날은 예약이 닫혀 있어요 🐾'); return }
    // 수업 시작 4시간 전부터는 예약 불가 — 모든 예약 경로(일반·원데이·모임·요청) 공통 게이트
    if (isTooLateToBook(lockStr, selSchedule.start_time)) { alert(bookingCutoffMessage(lockStr, selSchedule.start_time)); return }

    if (selCourse.category === 'meeting') {
      const { data: mt } = await supabase.from('meeting_tickets').select('*').eq('user_id', user.id).eq('status', 'confirmed').gt('remain', 0).gte('expires_at', new Date().toISOString().split('T')[0]).limit(1)

      if (mt && mt.length > 0) {
        await handleMeetingBookWithTicket(mt[0])
        return
      }

      setPaymentModal({ course: selCourse, schedule: selSchedule })
      return
    }

    // 원데이: 수강권 없이 계약금 입금 신청 → confirmed:false 로 예약 생성(관리자 입금 페이지에서 확정)
    if (selCourse.category === 'oneday') {
      await bookOneday(selCourse, selSchedule, `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`)
      return
    }

    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`
    if (hasValidTicket()) {
      await execBook(selCourse, selSchedule, dateStr)
    } else {
      await sendBookingRequest(selCourse, selSchedule, dateStr)
    }
  }

  // 미가입자 예약 요청 전송 — 관리자 전원에게 인앱알림 + 푸시 + 카톡(수업 문의와 동일 채널)
  async function sendGuestRequest() {
    if (!guestReq) return
    const gp = guestProfile(gName, gPhone)
    if (!gp.ok) { alert(gp.error); return }
    const nm = gp.name, phone = gp.phone
    saveGuest(gp)   // 다음 신청 때 다시 적지 않게(lib/guest)
    setGSending(true)
    try {
      const { course, schedule, date } = guestReq
      const when = `${date} ${schedule.start_time}~${schedule.end_time}`
      const oneday = course.category === 'oneday'
      const body = oneday
        ? `[비회원 원데이 신청] ${nm}님\n수업: ${course.name}\n일시: ${when}\n금액: ${(course.price || 0).toLocaleString()}원\n연락처: ${phone}\n※ 비회원 신청 — 연락해 입금 안내·확정 필요`
        : `[비회원 수업 신청] ${nm}님\n수업: ${course.name}\n일시: ${when}\n연락처: ${phone}\n※ 비회원 신청 — 연락 후 확정·안내 필요`
      // ⚠️ 로그인 전 화면이라 브라우저는 운영진 목록을 못 읽는다(예전엔 받는 사람 0명 = 전달 0건).
      //    서버가 대상 찾기·알림·푸시·카톡을 한 번에 하고, 전달됐을 때만 「전달됐어요」.
      const r = await sendStaffAlert({ kind: 'guest_booking_request', body, courseId: course.id, scheduleId: schedule.id })
      if (!r.ok) { alert(`요청을 보내지 못했어요 — ${r.error}\n화실로 직접 연락해 주세요 🐾`); return }
      guestStep('guest_sent', course.name)
      setGSent(true)
    } catch {} finally { setGSending(false) }
  }

  async function handleMeetingBook() {
    if (!paymentModal) return
    const { course, schedule } = paymentModal
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`

    const expires = new Date()
    expires.setMonth(expires.getMonth() + 1)
    await supabase.from('meeting_tickets').insert({
      user_id: user.id,
      total: selectedCount,
      remain: selectedCount - 1,
      status: 'pending',
      expires_at: expires.toISOString().split('T')[0]
    })

    const { data: newBooking } = await supabase.from('bookings').insert({
      user_id: user.id,
      course_id: course.id,
      schedule_id: schedule.id,
      class_name: course.name,
      class_date: dateStr,
      class_time: `${schedule.start_time}~${schedule.end_time}`,
      teacher: course.teacher,
      status: 'pending'
    }).select().single()

    const { data: profile } = await supabase.from('users').select('name').eq('id', user.id).single()
    await notifyStaff({ courseId: course.id, type: 'meeting_pending', title: '모임 참여권 신청 (입금 대기)', body: `${profile?.name || '학생'}님이 ${course.name} ${selectedCount}회권 신청. 금액: ${((course.price || 0) * selectedCount).toLocaleString()}원. 입금 확인 후 확정 처리 필요.`, related_id: newBooking?.id })

    setPaymentModal(null)
    setSelectedCount(1)
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
    loadData(user.id)
    alert('신청 완료! 입금 확인 후 확정됩니다 🐾')
  }

  async function handleMeetingBookWithTicket(ticket) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`

    await supabase.from('bookings').insert({
      user_id: user.id,
      course_id: selCourse.id,
      schedule_id: selSchedule.id,
      class_name: selCourse.name,
      class_date: dateStr,
      class_time: `${selSchedule.start_time}~${selSchedule.end_time}`,
      teacher: selCourse.teacher,
      status: 'confirmed'
    })

    await supabase.from('meeting_tickets').update({ remain: ticket.remain - 1 }).eq('id', ticket.id)

    setSelCat(null); setSelCourse(null); setSelSchedule(null)
    loadData(user.id)
  }

  async function handleCancel(booking) {
    if (booking.attended === true) {
      alert('출석 완료된 수업은 취소할 수 없어요.')
      return
    }
    const _gs = (booking.class_time || '00:00').split('~')[0]
    if (new Date() >= new Date(`${booking.class_date}T${_gs}:00`)) {
      alert('지난 수업은 취소할 수 없어요.')
      return
    }
    // ── 자율창작: 입금 상태에 따른 취소·환불 분기 ──────────────────
    if (booking.class_name === '자율창작') {
      const startStr = (booking.class_time || '').split('~')[0] || '00:00'
      const classStart = new Date(`${booking.class_date}T${startStr}:00`)
      const hoursLeft = (classStart - new Date()) / (1000 * 60 * 60)

      if (booking.confirmed === false) {
        if (!confirm('예약이 취소됩니다.')) return
        await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', booking.id)
        alert('예약이 취소됐어요.')
      } else if (hoursLeft > 6) {
        if (!confirm('예약을 취소할까요?\n환불은 관리자 확인 후 처리돼요.')) return
        await supabase.from('bookings').update({ status: 'cancelled', refund_status: 'required' }).eq('id', booking.id)
        const { data: profile } = await supabase.from('users').select('name').eq('id', user.id).single()
        const name = profile?.name || profileName || '학생'
        sendPushToAdmins('💰 환불 필요', `${name}님 자율창작 ${booking.class_date} ${booking.class_time} ${(booking.amount || 0).toLocaleString()}원`)
      } else {
        if (!confirm('수업 6시간 전부터는 환불이 안 돼요.\n그래도 취소할까요?')) return
        await supabase.from('bookings').update({ status: 'cancelled', refund_status: 'not_required' }).eq('id', booking.id)
      }
      loadData(user.id)
      return
    }

    // ── 수업·모임 취소 (기존 로직) ─────────────────────────────────
    // 수업 시작 시각 기준 — 날짜만 보면 저녁 수업도 당일 오전부터 취소가 막힌다
    if (isTooLateToBook(booking.class_date, booking.class_time)) { alert('수업 4시간 전에는 취소할 수 없어요'); return }
    if (!confirm('예약을 취소할까요?')) return

    const { data: course } = await supabase.from('class_courses').select('teacher_id, category').eq('id', booking.course_id).single()

    const { error: cancelErr } = await supabase.from('bookings').delete().eq('id', booking.id)
    if (cancelErr) { alert('취소하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return }

    if (course?.category === 'meeting') {
      const { data: mt } = await supabase.from('meeting_tickets').select('*').eq('user_id', user.id).eq('status', 'confirmed').gte('expires_at', new Date().toISOString().split('T')[0]).order('expires_at', { ascending: true }).limit(1)
      if (mt && mt.length > 0) {
        await supabase.from('meeting_tickets').update({ remain: mt[0].remain + 1 }).eq('id', mt[0].id)
      }
    } else if (refundsClassTicket(course?.category)) {
      // ⚠️ oneday(원데이)는 예약 시 차감이 없으므로 복구 대상이 아니다 — 넣으면 없던 회차가 생긴다
      await restoreClassTicket({ userId: user.id, fallbackTicket: ticket })
    }

    const { data: profile } = await supabase.from('users').select('name').eq('id', user.id).single()
    await notifyStaff({ courseId: booking.course_id, scheduleId: booking.schedule_id, type: 'booking_cancelled', title: '예약 취소', body: `${profile?.name || '학생'}님이 ${booking.class_name} ${booking.class_date} ${booking.class_time} 취소` })

    loadData(user.id)
  }

  function navigateToDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00')
    setYear(d.getFullYear())
    setMonth(d.getMonth())
    setSelectedDay(d.getDate())
    setSelCat(null); setSelCourse(null); setSelSchedule(null)
  }

  function getHabitNextDate(course, schedule) {
    const nowHHMM = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
    const todayDow = new Date(todayY, todayM, todayD).getDay()
    const daysToTarget = (schedule.day_of_week - todayDow + 7) % 7
    for (let weeksOut = 0; weeksOut <= 8; weeksOut++) {
      const offset = daysToTarget + weeksOut * 7
      const target = new Date(todayY, todayM, todayD + offset)
      const y = target.getFullYear(), m = target.getMonth(), day = target.getDate()
      if ((y - todayY) * 12 + (m - todayM) > 1) return null
      const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
      if (dateStr === todayStr && schedule.start_time <= nowHHMM) continue
      const alreadyBooked = bookings.some(b => b.course_id === course.id && b.schedule_id === schedule.id && b.class_date === dateStr && b.status === 'booked')
      if (alreadyBooked) continue
      return { year: y, month: m, day, dateStr }
    }
    return null
  }

  function getSameWeekSlots(course, excludeScheduleId, targetDateStr) {
    const targetDate = new Date(targetDateStr + 'T00:00:00')
    const weekSunday = new Date(targetDate)
    weekSunday.setDate(targetDate.getDate() - targetDate.getDay())
    const seen = new Set()
    const chips = []
    ;(course.class_schedules || []).forEach(s => {
      if (s.id === excludeScheduleId || s.day_of_week === 1) return
      const slotDate = new Date(weekSunday)
      slotDate.setDate(weekSunday.getDate() + s.day_of_week)
      const y = slotDate.getFullYear(), m = slotDate.getMonth(), day = slotDate.getDate()
      const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
      if (dateStr < todayStr) return
      if ((y - todayY) * 12 + (m - todayM) > 1) return
      const chipKey = `${dateStr}-${s.start_time}`
      if (seen.has(chipKey)) return
      seen.add(chipKey)
      if (bookings.some(b => b.course_id === course.id && b.schedule_id === s.id && b.class_date === dateStr && b.status === 'booked')) return
      if (isSeatFull(course, sharedSlotCountByDate(dateStr, s.start_time, s.end_time))) return
      chips.push({ schedule: s, dateStr, day })
    })
    return chips.sort((a, b) => a.dateStr.localeCompare(b.dateStr) || a.schedule.start_time.localeCompare(b.schedule.start_time))
  }

  async function handleQuickBook(course, schedule, dateStr) {
    if (!user) { router.push('/signup'); return }
    if (bookBusy) return
    if (lockedDates.has(dateStr)) { alert('이 날은 예약이 닫혀 있어요 🐾'); return }
    if (isTooLateToBook(dateStr, schedule.start_time)) { alert(bookingCutoffMessage(dateStr, schedule.start_time)); return }
    setBookBusy(true)
    try {
      if (hasValidTicket()) await execBook(course, schedule, dateStr)
      else await sendBookingRequest(course, schedule, dateStr)
    } finally { setBookBusy(false) }
  }

  const daysInMonth = new Date(year, month+1, 0).getDate()
  const firstDow = new Date(year, month, 1).getDay()
  const bd = bookedDays()
  const bdots = bookedDots()
  const dc = dayClasses(selectedDay)
  const selDateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`
  const selLocked = lockedDates.has(selDateStr)

  const dayBookings = bookings.filter(b => {
    const d = new Date(b.class_date)
    return d.getFullYear() === year && d.getMonth() === month && d.getDate() === selectedDay
  })

  const catGroups = dc.reduce((acc, c) => {
    if (!acc[c.category]) acc[c.category] = []
    acc[c.category].push(c)
    return acc
  }, {})
  const cats = Object.keys(catGroups)
  const catCourses = selCat ? catGroups[selCat] || [] : []

  const upcomingBookings = bookings
    .filter(b => b.status === 'booked' && b.class_date >= todayStr)
    .sort((a, b) => a.class_date !== b.class_date
      ? a.class_date.localeCompare(b.class_date)
      : (a.class_time || '').localeCompare(b.class_time || ''))
    .slice(0, 2)

  const habitSlots = (() => {
    if (bookings.length === 0) return []
    const freq = {}
    bookings.filter(b => b.status === 'booked').forEach(b => {
      if (!b.class_name || !b.class_time || !b.class_date) return
      const dow = new Date(b.class_date + 'T00:00:00').getDay()
      const k = `${b.class_name}||${dow}||${b.class_time}`
      if (!freq[k]) freq[k] = { count: 0, last: '', class_name: b.class_name, class_time: b.class_time, dow }
      freq[k].count++
      if (b.class_date > freq[k].last) freq[k].last = b.class_date
    })
    const entries = Object.values(freq)
    if (entries.length === 0) return []
    return entries
      .sort((a, b) => b.count !== a.count ? b.count - a.count : b.last.localeCompare(a.last))
      .slice(0, 2)
      .map(entry => {
        const course = classes.find(c => c.name === entry.class_name && c.category !== 'meeting') || null
        if (!course) return null
        const startTime = (entry.class_time || '').split('~')[0]
        const schedule = course.class_schedules?.find(s => s.start_time === startTime && s.day_of_week === entry.dow) || null
        if (!schedule) return null
        const next = getHabitNextDate(course, schedule)
        if (!next) return null
        const isFull = isSeatFull(course, sharedSlotCountByDate(next.dateStr, schedule.start_time, schedule.end_time))
        const chips = getSameWeekSlots(course, schedule.id, next.dateStr)
        return { course, schedule, next, isFull, chips }
      })
      .filter(Boolean)
  })()
  const showQuickBook = habitSlots.length > 0

  // 주간 시간표에서 수업 칸 클릭 → 그 수업 다음 열리는 날짜로 이동 + 선택 후 월 보기로 전환(예약 흐름)
  function openCourseFromTimetable(course) {
    const d = findNextOpenDate(course, lockedDates)
    if (d) { setYear(d.getFullYear()); setMonth(d.getMonth()); setSelectedDay(d.getDate()) }
    setSelCat(course.category); setSelCourse(course); setSelSchedule(null)
    setViewMode('month')
  }

  const fresh = useFreshTheme()
  const space = useSpaceTheme()

  if (loading) return <LoadingCat />

  return (
    <>
      {fresh && <GlassBg />}
      {space && <SpaceBg />}
      <style>{`
        @keyframes spark { 0% { transform: translate(0,0) scale(1.2); opacity:1; } 100% { transform: translate(var(--tx),var(--ty)) scale(0); opacity:0; } }
        @keyframes catPop { 0% { transform: scale(0) rotate(-15deg); opacity:0; } 55% { transform: scale(1.28) rotate(6deg); opacity:1; } 100% { transform: scale(1) rotate(0deg); opacity:1; } }
        .cat-anim { animation: catPop 0.45s cubic-bezier(0.34,1.56,0.64,1) forwards; }
        @keyframes slideUp { from { transform: translateY(10px); opacity:0; } to { transform: translateY(0); opacity:1; } }
        .slide-up { animation: slideUp 0.25s ease forwards; }
        @keyframes moodBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
        @keyframes moodWave{to{transform:translateX(-30px)}}
        @keyframes moodSway{0%,100%{transform:rotate(-2.2deg)}50%{transform:rotate(2.2deg)}}
        @keyframes moodSteam{0%{opacity:0;transform:translateY(3px)}35%{opacity:.5}100%{opacity:0;transform:translateY(-7px)}}
        .mood-bob{animation:moodBob 3s ease-in-out infinite}
        .mood-wave{animation:moodWave 2.4s linear infinite}
        .mood-sway{animation:moodSway 3.6s ease-in-out infinite}
        .mood-st1{animation:moodSteam 2.6s ease-in-out infinite; transform-box:fill-box; transform-origin:center}
        .mood-st2{animation:moodSteam 2.6s ease-in-out .9s infinite; transform-box:fill-box; transform-origin:center}
      `}</style>

      {depositModal && (
        <div onClick={() => setDepositModal(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:1100, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div onClick={e => e.stopPropagation()} style={{ background:'var(--surf)', borderRadius:20, padding:'22px 20px', maxWidth:340, width:'100%' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <div style={{ fontSize:16, fontWeight:800, color:'var(--td)' }}>{depositModal.oneday ? '원데이 신청 · 입금 안내' : '입금 안내'}</div>
              <span style={{ fontSize:10, fontWeight:700, background:'#FFF3CD', color:'#856404', padding:'3px 8px', borderRadius:20, border:'1px solid #FFD700' }}>입금 대기</span>
            </div>
            <div style={{ background:'var(--surf)', borderRadius:12, padding:'12px 14px', marginBottom:12 }}>
              {depositModal.oneday && <div style={{ fontSize:13, fontWeight:800, color:'var(--td)', marginBottom:2 }}>{depositModal.class_name}</div>}
              <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:4 }}>
                {depositModal.class_date?.slice(5).replace('-','/')} {depositModal.class_time}
                {depositModal.seat ? ` · ${depositModal.seat}자리` : ''}
              </div>
              <div style={{ fontSize:20, fontWeight:800, color:'var(--td)' }}>{(depositModal.amount || 0).toLocaleString()}원</div>
            </div>
            <div style={{ background:'var(--bg)', borderRadius:12, padding:'12px 14px', marginBottom:10 }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:6 }}>입금 계좌</div>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--td)', lineHeight:1.8 }}>
                {DEPOSIT.bank}<br/>{DEPOSIT.account}<br/>예금주: {DEPOSIT.holder}
              </div>
            </div>
            <div style={{ fontSize:11, color:'var(--tmu)', lineHeight:1.7, marginBottom:14 }}>
              {depositModal.oneday && <>· <strong>입금해 주시면 신청이 완료돼요.</strong><br/></>}
              · 수업을 신청하신 분 성함(<strong>{profileName}</strong>)과 같은 이름으로 입금해 주세요.<br/>
              {depositModal.oneday && <>· 입금이 완료되면 관리자가 확인 메시지를 보내드릴게요.<br/></>}
              · 24시간 내 입금하지 않으면 자동으로 취소됩니다.
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <button
                onClick={() => { navigator.clipboard?.writeText(DEPOSIT.account).catch(() => {}); alert(`계좌번호가 복사됐어요!\n${DEPOSIT.account}`) }}
                style={{ flex:1, padding:'11px', background:'var(--acBg)', color:'var(--acTx)', border:'1px solid rgb(var(--ac-rgb) / 0.2)', borderRadius:12, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                계좌 복사
              </button>
              <button
                onClick={() => setDepositModal(null)}
                style={{ flex:1, padding:'11px', background:'var(--g4)', color:'#fff', border:'none', borderRadius:12, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {paymentModal && (
        <div onClick={()=>{setPaymentModal(null); setSelectedCount(1)}} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--surf)', borderRadius:20, padding:'20px 18px', maxWidth:340, width:'100%' }}>
            <div style={{ fontSize:16, fontWeight:800, color:'var(--td)', marginBottom:6 }}>모임 참여 안내</div>
            <div style={{ fontSize:12, color:'var(--tm)', lineHeight:1.6, marginBottom:14 }}>{paymentModal.course.name}</div>
            <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:6 }}>참여 횟수 선택</div>
            <div style={{ display:'flex', gap:6, marginBottom:14 }}>
              {[1,2,3,4].map(n => (
                <div key={n} data-tap="key" onClick={()=>setSelectedCount(n)} style={{ flex:1, padding:'8px', borderRadius:10, textAlign:'center', cursor:'pointer', background:selectedCount===n?'var(--g4)':'var(--bg)', color:selectedCount===n?'#fff':'var(--td)', border:`1.5px solid ${selectedCount===n?'var(--g4)':'var(--g1)'}`, fontSize:12, fontWeight:700 }}>
                  {n}회
                </div>
              ))}
            </div>
            <div style={{ background:'var(--bg)', borderRadius:12, padding:'12px 14px', marginBottom:14 }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:6 }}>참여비 ({paymentModal.course.price?.toLocaleString() || 0}원 × {selectedCount}회)</div>
              <div style={{ fontSize:20, fontWeight:800, color:'var(--g5)', marginBottom:10 }}>{((paymentModal.course.price || 0) * selectedCount).toLocaleString()}원</div>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:4 }}>입금 계좌</div>
              <div style={{ fontSize:12, fontWeight:700, color:'var(--td)', lineHeight:1.6 }}>
                국민은행<br/>392801-04-209666<br/>예금주: 양승민 (2호선스튜디오)
              </div>
            </div>
            <div style={{ fontSize:11, color:'var(--tmu)', lineHeight:1.6, marginBottom:14 }}>
              • 신청 후 위 계좌로 입금해 주세요.<br/>
              • 입금 확인 후 모임 참여권이 확정됩니다.<br/>
              • 모임권은 발급일로부터 1개월 내 사용해야 하며 이월되지 않습니다.<br/>
              • 모임권은 모든 모임에서 사용 가능합니다.
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <button onClick={()=>{setPaymentModal(null); setSelectedCount(1)}} style={{ flex:1, padding:'11px', background:'var(--g1)', color:'var(--g5)', border:'none', borderRadius:12, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>취소</button>
              <button onClick={handleMeetingBook} style={{ flex:1, padding:'11px', background:'var(--g4)', color:'#fff', border:'none', borderRadius:12, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>신청하기</button>
            </div>
          </div>
        </div>
      )}

      {sheetOpen && sheetSlot && (
        <div onClick={() => setSheetOpen(false)}
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', zIndex:1000, display:'flex', alignItems:'flex-end' }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background:'var(--surf)', borderRadius:'20px 20px 0 0', padding:'20px 18px 32px', width:'100%', maxHeight:'60vh', overflowY:'auto' }}>
            <div style={{ fontSize:13, fontWeight:800, color:'var(--td)', marginBottom:4 }}>{sheetSlot.course.name} 예약</div>
            <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:14 }}>이번 주 다른 시간대</div>
            {(!ticket || ticket.remain <= 0) ? (
              <div style={{ textAlign:'center', padding:'12px', background:'var(--g1)', borderRadius:12, fontSize:12, color:'var(--tmu)', marginBottom:12 }}>수강권 충전 필요</div>
            ) : sheetSlot.chips.length === 0 ? (
              <div style={{ textAlign:'center', padding:'12px', background:'var(--g1)', borderRadius:12, fontSize:12, color:'var(--tmu)', marginBottom:12 }}>이번 주 다른 시간대 없음</div>
            ) : (
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:14 }}>
                {sheetSlot.chips.map(chip => {
                  const cd = new Date(chip.dateStr + 'T00:00:00')
                  const cdow = ['일','월','화','수','목','금','토'][cd.getDay()]
                  const cmmdd = `${String(cd.getMonth()+1).padStart(2,'0')}/${String(cd.getDate()).padStart(2,'0')}`
                  return (
                    <button key={`${chip.schedule.id}-${chip.dateStr}`}
                      onClick={() => { handleQuickBook(sheetSlot.course, chip.schedule, chip.dateStr); setSheetOpen(false) }}
                      style={{ padding:'8px 14px', borderRadius:20, background:ACCENT_BG, color:ACCENT_TEXT, border:`1.5px solid rgb(var(--ac-rgb) / 0.33)`, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                      {cdow} {chip.schedule.start_time} · {cmmdd}
                    </button>
                  )
                })}
              </div>
            )}
            <div style={{ textAlign:'center' }}>
              <span data-tap="key" onClick={() => { navigateToDate(sheetSlot.next.dateStr); setSheetOpen(false) }}
                style={{ fontSize:12, color:'var(--tmu)', cursor:'pointer', textDecoration:'underline', textUnderlineOffset:2 }}>
                전체 일정에서 고르기 →
              </span>
            </div>
          </div>
        </div>
      )}


      <CastleHero title="Calendar" />
      <div className="p-header">
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <NavIcon name="calendar" color="var(--ac)" size={20} />
          <span className="p-title">캘린더</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          {!user && (
            <button onClick={()=>router.push('/login')} className="p-chip p-chip--sm">로그인 / 가입</button>
          )}
        </div>
      </div>

      <div className="castle-sheet" style={{ background: (fresh || space) ? 'transparent' : '#fff', padding:'8px 14px 0' }}>

        {user && (() => {
          if (upcomingBookings.length > 0) {
            const b = upcomingBookings[0]
            const d = new Date(b.class_date + 'T00:00:00')
            const dow = ['일','월','화','수','목','금','토'][d.getDay()]
            const mmdd = `${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`
            const isPending = b.confirmed === false
            return (
              <div style={{ marginBottom:16, background:isPending?'#FFF8E1':ACCENT_BG, borderRadius:14, padding:'10px 14px', border:`1.5px solid ${isPending?'#E6510055':'rgb(var(--ac-rgb) / 0.33)'}`, display:'flex', alignItems:'center', gap:8 }}>
                <div data-tap="key" onClick={() => isPending ? setDepositModal(b) : navigateToDate(b.class_date)} style={{ flex:1, minWidth:0, cursor:'pointer' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:1 }}>
                    <span style={{ fontSize:10, fontWeight:700, color:'var(--tmu)' }}>다음 수업</span>
                    {b.attended === true
                      ? <span style={{ fontSize:9, fontWeight:700, background:'#C8E6C9', color:'#1B5E20', padding:'1px 6px', borderRadius:10, border:'1px solid #A5D6A7' }}>✓ 출석</span>
                      : isPending
                        ? <span style={{ fontSize:9, fontWeight:700, background:'#FFF3CD', color:'#856404', padding:'1px 6px', borderRadius:10, border:'1px solid #FFD700' }}>입금 대기</span>
                        : <span style={{ fontSize:9, fontWeight:700, background:'var(--acBg)', color:'var(--acTx)', padding:'1px 6px', borderRadius:10, border:'1px solid rgb(var(--ac-rgb) / 0.2)' }}>예약 확정</span>
                    }
                  </div>
                  <div style={{ fontSize:13, fontWeight:600, color:isPending?'#E65100':ACCENT_TEXT, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {b.class_name} · {mmdd}({dow}) {b.class_time?.split('~')[0]}
                  </div>
                </div>
                {!isPending && (
                  <button
                    onClick={() => { if (habitSlots.length > 0) { setSheetSlot(habitSlots[0]); setSheetOpen(true) } else { navigateToDate(b.class_date) } }}
                    style={{ flexShrink:0, padding:'5px 12px', borderRadius:20, background:ACCENT, color:'#fff', border:'none', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                    또 예약
                  </button>
                )}
              </div>
            )
          }
          return null
        })()}

        {/* 월 / 주간 보기 토글 */}
        <div style={{ display:'flex', justifyContent:'center', marginBottom:12 }}>
          <div className="cal-seg" style={{ display:'inline-flex', background:'var(--g1)', borderRadius:20, padding:3, gap:2 }}>
            {['month','week'].map(m => (
              <button key={m} className={viewMode===m ? 'cal-seg-on' : ''} onClick={() => setViewMode(m)}
                style={{ border:'none', cursor:'pointer', borderRadius:16, padding:'6px 18px', fontSize:12, fontWeight:800, fontFamily:'Nunito,sans-serif',
                  background: viewMode===m ? 'var(--ac)' : 'transparent', color: viewMode===m ? '#fff' : 'var(--tmu)' }}>
                {m==='month' ? '월' : '주간'}
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'week' ? (
          <WeeklyTimetableView classes={classes} onPick={openCourseFromTimetable} />
        ) : (
        <>
        <div className="cal-month" style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <button onClick={() => changeMonth(-1)} disabled={monthDiff() <= -3} style={{ background:'transparent', border:'none', cursor:'pointer', fontSize:20, color:'var(--g4)', padding:'4px 10px', opacity: monthDiff() <= -3 ? 0.3 : 1 }}>‹</button>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18, fontWeight:800, color:'var(--td)' }}>{year}.{String(month+1).padStart(2,'0')}</span>
            {(year !== todayY || month !== todayM) && (
              <button onClick={() => { setYear(todayY); setMonth(todayM); setSelectedDay(todayD) }} style={{ background:'var(--g1)', color:'var(--g5)', border:'none', borderRadius:12, padding:'3px 10px', fontSize:10, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>오늘</button>
            )}
          </div>
          <button onClick={() => changeMonth(1)} disabled={monthDiff() >= 3} style={{ background:'transparent', border:'none', cursor:'pointer', fontSize:20, color:'var(--g4)', padding:'4px 10px', opacity: monthDiff() >= 3 ? 0.3 : 1 }}>›</button>
        </div>

        <div className="cal-board">
        <div className="cal-dows" style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', textAlign:'center', marginBottom:4 }}>
          {['일','월','화','수','목','금','토'].map((d,i)=>(
            <div key={d} style={{ fontSize:10, fontWeight:700, padding:'3px 0', color:i===0?'#b05050':i===6?'#5070a0':'var(--tmu)' }}>{d}</div>
          ))}
        </div>

        <div className="cal-grid" style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2, marginBottom:6 }}>
          {Array(firstDow).fill(null).map((_,i)=><div key={`e${i}`} style={{ height:52 }}/>)}
          {Array(daysInMonth).fill(null).map((_,i)=>{
            const d = i+1
            const dow = new Date(year,month,d).getDay()
            const isMon = dow===1
            const isB = bd.has(d)
            const isSel = d===selectedDay
            const isT = d===today
            const isAnim = animDay===d
            const hasCls = dayClasses(d).length > 0
            const dLockStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
            const isLocked = lockedDates.has(dLockStr)

            return (
              <div key={d} data-tap={isMon ? undefined : 'key'} ref={el => cellRefs.current[d] = el} onClick={()=>handleDayClick(d)} className={`cal-day${isSel ? ' cal-day-sel' : ''}${isT ? ' cal-day-today' : ''}${isMon ? ' cal-day-off' : ''}${isB ? ' cal-day-booked' : ''}`} style={{ height:52, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', cursor:isMon?'default':'pointer', borderRadius:12, opacity:isMon?0.3:(isLocked?0.6:1), position:'relative', background:isSel?'var(--ac2)':'transparent', border:isSel?'2px solid var(--ac)':'2px solid transparent' }}>
                {isT && todayWeather && (
                  <div className="cal-weather" style={{ position:'absolute', top:-2, left:'50%', transform:'translateX(-50%)', fontSize:13, zIndex:1 }}>{todayWeather.icon}</div>
                )}
                {isLocked && <span style={{ position:'absolute', bottom:1, right:4, fontSize:10, zIndex:1 }} title="예약 잠금">🔒</span>}
                {(() => {
                  if (isMon || isLocked || dLockStr < todayStr) return null
                  const av = dayAvailability(d)
                  if (!av) return null
                  return <span className="cal-av-dot" style={{ position:'absolute', bottom:4, left:'50%', transform:'translateX(-50%)', width:5, height:5, borderRadius:'50%', zIndex:1,
                    background: av === 'open' ? '#3b6d11' : 'transparent', border: av === 'open' ? 'none' : '1.5px solid #c9b9a0', boxSizing:'border-box' }} title={av === 'open' ? '예약 가능' : '마감'} />
                })()}
                {isB || isSel ? (
                  <div className={isAnim?'cat-anim':''} style={{ display:'flex', flexDirection:'column', alignItems:'center', lineHeight:1 }}>
                    <img src={getCatImage(d)} alt="" style={{ width:34, height:34, objectFit:'contain' }}/>
                    <span className="cal-num cal-num--small" style={{ fontSize:9, fontWeight:800, color:'var(--td)', marginTop:-1 }}>{d}</span>
                  </div>
                ) : isT ? (
                  <div className="cal-today-num" style={{ width:28, height:28, borderRadius:'50%', background:'var(--g4)', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800 }}>{d}</div>
                ) : (
                  <div className="cal-num" style={{ fontSize:12, fontWeight:700, color:dow===0?'#b05050':dow===6?'#5070a0':'var(--td)' }}>{d}</div>
                )}
                {isT && <span className="cal-today-label" aria-hidden="true">오늘</span>}
                {bdots[d] && <span className="cal-cat-dots" aria-hidden="true">{bdots[d].map(c => <i key={c} style={{ background: c }} />)}</span>}
              </div>
            )
          })}
        </div>
        </div>
        </>
        )}


        {meetingTickets.length > 0 && (
          <div style={{ background:'#FFF8E1', borderRadius:14, padding:'10px 14px', marginBottom:12, display:'flex', alignItems:'center', justifyContent:'space-between', border:'1.5px solid #FFE082' }}>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:10, color:'#F57F17', fontWeight:700, marginBottom:2 }}>👥 모임 참여권</div>
              {meetingTickets.map(mt => (
                <div key={mt.id} style={{ fontSize:13, fontWeight:800, color:'var(--td)' }}>
                  잔여 {mt.remain}/{mt.total}회 · 만료 {mt.expires_at}
                </div>
              ))}
            </div>
          </div>
        )}

        {!selLocked && (
        <div className="g-glass" data-tap="key" onClick={()=>router.push(`/student/free?date=${year}-${String(month+1).padStart(2,'0')}-${String(selectedDay).padStart(2,'0')}`)} style={{ background:'var(--surf)', borderRadius:14, padding:'14px 16px', marginBottom:12, display:'flex', alignItems:'center', justifyContent:'space-between', border:'1.5px solid var(--g2)', cursor:'pointer' }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:10, color:'var(--tm)', fontWeight:700, marginBottom:2 }}>🎨 자율창작</div>
            <div style={{ fontSize:13, fontWeight:800, color:'var(--td)', marginBottom:2 }}>1시간만, 자유롭게</div>
            <div style={{ fontSize:10, color:'#A89880' }}>평일 낮 6,000원부터</div>
          </div>
          <div style={{ fontSize:18, color:'var(--tm)' }}>›</div>
        </div>
        )}

        {/* 예약 — 3D 홈 예약 창(components/castle/BookingPanel)과 같은 디자인(2026-10-22). 예약 규칙·원데이·모임·미가입 요청은 이 화면 것 그대로 */}
        {(() => {
          const selD = new Date(selDateStr + 'T00:00:00')
          const dateTitle = `${month + 1}월 ${selectedDay}일 ${['일','월','화','수','목','금','토'][selD.getDay()]}요일`
          const st = catStyle(selCat)
          const step = selSchedule ? 3 : selCourse ? 2 : selCat ? 1 : 0
          const freeHref = `/student/free?date=${selDateStr}`
          // 「유화」·「드로잉」처럼 묶인 카드는 구성원 수업의 시간을 합쳐 보여 준다 — 고른 시간의 주인 수업으로 예약
          const cards = courseCards(catCourses)
          const selCard = cardOf(cards, selCourse)
          const daySlots = selCard ? slotOwners(selCard, {
            schedulesOf: m => getSchedulesForDay(m, selectedDay),
            bookedFn: (m, s) => isBooked(m.id, s.id, selectedDay),
            currentId: selCourse?.id,
            preferredId: preferredMember(selCard, bookings)?.id,
          }) : []
          const daySchedules = daySlots.map(x => x.s)
          const showCta = selSchedule && !isBooked(selCourse?.id, selSchedule?.id, selectedDay)
          return (
            <section ref={bookPanelRef} className={`${bk.panel} ${bk.inline}`} aria-label="예약하기">
              <div className={bk.head}>
                <div>
                  <div className={bk.eyebrow}>예약하기</div>
                  <div className={bk.title}>{dateTitle}</div>
                </div>
              </div>

              {!selLocked && dc.length > 0 && (
                <div className={bk.steps} aria-hidden="true">
                  {['종류', '수업', '시간'].map((t, i) => (
                    <span key={t} className={bk.step} style={{ color: step > i ? '#2b2433' : undefined }}>
                      <span className={bk.stepDot} style={step > i ? { background: '#2b2433', borderColor: '#2b2433' } : null} />{t}
                      {i < 2 && <span className={bk.stepLine} />}
                    </span>
                  ))}
                </div>
              )}

              <div className={bk.body}>
                {selLocked ? (
                  <div className={bk.empty}>
                    🔒 이 날은 예약이 닫혀 있어요
                    {lockedDates.get(selDateStr) && <div className={bk.info} style={{ marginTop: 10, textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{lockedDates.get(selDateStr)}</div>}
                  </div>
                ) : dc.length === 0 ? (
                  <div className={bk.empty}>이날은 수업이 없어요 🐾</div>
                ) : (<>
                  {cats.length === 1 && cats[0] !== 'free' && selCat !== cats[0] && (() => { setTimeout(() => setSelCat(cats[0]), 0); return null })()}
                  {/* 종류를 고르면 그 종류의 첫 수업이 골라진 채로(홈 예약 창과 같다) */}
                  {selCat && selCat !== 'free' && catCourses.length > 0 && !catCourses.some(c => c.id === selCourse?.id) && (() => { setTimeout(() => setSelCourse(preferredMember(cards[0], bookings)), 0); return null })()}

                  <div className={bk.label}>수업 종류</div>
                  <div className={bk.chips}>
                    {cats.map(c => {
                      const cs = catStyle(c), on = c === selCat
                      return (
                        <button key={c} className={bk.chip} aria-pressed={on}
                          style={{ background: `linear-gradient(160deg, #fff, ${cs.tint} 75%)`, outline: on ? `2px solid ${cs.ink}` : 'none' }}
                          onClick={() => {
                            if (c === 'free') { router.push(freeHref); return }
                            setSelCat(c); setSelCourse(null); setSelSchedule(null)
                          }}>
                          <span className={bk.orb} style={{ background: cs.orb }} />{cs.name}
                        </button>
                      )
                    })}
                  </div>

                  {selCat && selCat !== 'free' && catCourses.length > 0 && (<>
                    <div className={bk.labelRow}>
                      <span className={bk.label}>수업 선택</span>
                      {selCourse && curriculumNames.has(selCourse.name) && (
                        <a className={bk.link} href={`/student/curriculum?course=${encodeURIComponent(selCourse.name)}`}
                          onClick={e => { e.preventDefault(); router.push(`/student/curriculum?course=${encodeURIComponent(selCourse.name)}`) }}>이 수업 커리큘럼 보기</a>
                      )}
                    </div>
                    <div className={bk.courses}>
                      {cards.map(card => {
                        const on = selCard?.key === card.key
                        const c = card.members[0]
                        return (
                          <button key={card.key} className={bk.course} aria-pressed={on}
                            onClick={() => { if (!on) { const c = preferredMember(card, bookings); guestStep('cal_course', c?.name); setSelCourse(c) } setSelSchedule(null) }}
                            style={on ? { background: `linear-gradient(160deg, #fff, ${st.soft})`, outline: `2px solid ${st.ink}` } : null}>
                            <span className={bk.place} style={{ color: st.ink }}>{st.name}</span>
                            <span className={bk.courseName}>{card.name}</span>
                            {card.single && c.teacher && <span className={bk.muted}>강사 {c.teacher}</span>}
                          </button>
                        )
                      })}
                    </div>

                    {selCourse && (<>
                      <div className={bk.label}>시간</div>
                      {daySchedules.length === 0 ? <div className={bk.muted}>이 날 수업 시간이 없어요</div> : (
                        <div className={bk.slots}>
                          {daySlots.map(({ course: sc, s }) => {
                            const booked = isBooked(sc.id, s.id, selectedDay)
                            const booking = getBooking(sc.id, s.id, selectedDay)
                            // 원데이는 독립 좌석(수업별), 정규 수업은 같은 시간대 자리 공유
                            const cnt = sc.category === 'oneday'
                              ? allBookings.filter(x => x.course_id === sc.id && x.class_date === selDateStr && x.class_time === `${s.start_time}~${s.end_time}`).length
                              : sharedSlotCount(selectedDay, s.start_time, s.end_time)
                            const max = sc.max_count || null
                            const remain = max ? Math.max(0, max - heldSeats(sc) - cnt) : null
                            const slotLock = slotLocked(lockedDates, lockedSlots, selDateStr, s.id)
                            const full = ((max && remain <= 0) || slotLock) && !booked
                            const on = selSchedule?.id === s.id
                            const pick = () => { if (on) { setSelSchedule(null); return } if (sc.id !== selCourse.id) setSelCourse(sc); guestStep('cal_time', sc?.name); setSelSchedule(s) }
                            const hh = parseInt(s.start_time.slice(0, 2), 10)
                            const tod = hh < 12 ? '오전' : hh < 18 ? '오후' : '저녁'
                            const text = booked ? (booking?.attended === true ? '출석' : '예약됨')
                              : slotLock ? '🔒 예약 마감' : full ? '마감' : !max ? '예약 가능' : remain === 1 ? '마감 임박 · 1자리' : `${remain}자리 남음`
                            return (
                              <div key={s.id} role="button" tabIndex={full || booked ? -1 : 0} aria-pressed={on}
                                className={`${bk.slot} ${full ? bk.slotOff : ''}`}
                                style={on ? { outline: '2px solid #2b2433', background: 'rgba(255,255,255,0.85)' } : booked ? { background: 'rgba(232,245,224,0.85)' } : null}
                                onClick={() => { if (!full && !booked) pick() }}
                                onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !full && !booked) { e.preventDefault(); pick() } }}>
                                <span className={bk.part} style={{ background: full ? 'rgba(43,36,51,0.08)' : st.tint, color: full ? undefined : st.ink }}>{tod}</span>
                                <span className={bk.time}>{s.start_time} ~ {s.end_time}</span>
                                <span className={bk.state} style={{ color: booked ? st.ink : full ? undefined : remain === 1 ? '#a2531c' : '#2f7a52' }}>
                                  {!booked && !full && max && max <= 8 && (
                                    <span className={bk.seats} aria-hidden="true">
                                      {Array.from({ length: max }, (_, i) => <span key={i} style={{ background: i < remain ? '#4aa877' : 'rgba(43,36,51,0.18)' }} />)}
                                    </span>
                                  )}
                                  {text}
                                  {booked && canCancel(booking) && (
                                    <button className={bk.cancel} onClick={e => { e.stopPropagation(); handleCancel(booking) }}>취소</button>
                                  )}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>)}
                  </>)}

                  {selCourse?.category === 'oneday' && selSchedule && (
                    <div className={bk.info}>
                      <div role="button" tabIndex={0} onClick={() => setOnedayInfoOpen(o => !o)} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, cursor: 'pointer' }}>
                        <span>가격 · 입금 안내</span>
                        <span>{(selCourse.price || 0).toLocaleString()}원 {onedayInfoOpen ? '▴' : '▾'}</span>
                      </div>
                      {onedayInfoOpen && (
                        <div style={{ marginTop: 6 }}>
                          <b>원데이 수업은 신청 후 입금해 주시면 신청이 완료돼요.</b><br />
                          신청하면 계좌번호와 입금액을 바로 보여 드려요.<br />
                          <b>수업을 신청하신 분 성함과 같은 이름으로 입금해 주세요.</b><br />
                          <b>{DEPOSIT.bank} {DEPOSIT.account}</b> · 예금주 {DEPOSIT.holder}<br />
                          입금이 완료되면 관리자가 확인 메시지를 보내드릴게요.<br />
                          <span className={bk.muted}>24시간 안에 입금이 없으면 신청이 자동으로 취소되니 잊지 말아 주세요.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {showCta && !isBookable(selectedDay) && (
                    <div className={bk.note}>{monthDiff() < 0 ? '지난 날짜는 예약할 수 없어요' : '예약은 다음 달까지만 가능해요'}</div>
                  )}
                </>)}
              </div>

              <div className={bk.foot}>
                <div className={bk.ticket} style={{ alignItems: 'center' }}>
                  <span className={bk.muted}>내 수강권</span>
                  <b>{ticket ? `${ticket.total}회권 · 잔여 ${ticket.remain}회` : user ? '수강권 없음' : '로그인하면 보여요'}</b>
                  {ticket?.expires_at && <span className={bk.muted}>{!ticketStarted(ticket, todayStr) && ticket.start_date ? `${ticket.start_date.slice(5).replace('-', '월 ')}일부터 사용` : `만료 ${ticket.expires_at}`}</span>}
                  {user && (
                    <span role="button" tabIndex={0} onClick={() => router.push('/student/settings')} title="개인 설정" style={{ marginLeft: 'auto', cursor: 'pointer' }}>
                      <MoodIndicator ratio={ticket ? (ticket.remain / ticket.total) : 0} style={moodStyle} size={36} />
                    </span>
                  )}
                </div>
                {!selLocked && selCourse && selCat !== 'free' && !(showCta && isBookable(selectedDay)) && (
                  <button className={bk.cta} disabled>시간을 골라 주세요</button>
                )}
              </div>

              {showCta && isBookable(selectedDay) && (<>
                <div style={{ height: 70 }} />
                <div className={bk.ctaBar}>
                  <button className={bk.cta} onClick={handleBook} disabled={bookBusy}>
                    {bookBusy ? '예약 처리 중…' : !user
                      ? (selCourse?.category === 'oneday'
                          ? `원데이 신청 · ${(selCourse?.price || 0).toLocaleString()}원`
                          : `${selCourse?.name} ${selSchedule?.start_time}~${selSchedule?.end_time} 신청하기`)
                      : selCourse?.category === 'oneday'
                        ? `원데이 신청 · ${(selCourse?.price || 0).toLocaleString()}원 (계약금 입금)`
                        : (selCourse?.category === 'meeting' || hasValidTicket())
                          ? `${selCourse?.name} ${selSchedule?.start_time}~${selSchedule?.end_time} 예약하기`
                          : '예약 요청하기 (수강권 확인 필요)'}
                  </button>
                </div>
              </>)}
            </section>
          )
        })()}

        {dayBookings.length > 0 && (
          <div style={{ marginTop:14 }}>
            <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:8 }}>내 예약</div>
            {dayBookings.map(b => {
              const isAttended = b.attended === true
              const isDepositPending = b.confirmed === false
              const isMeetingPending = b.status === 'pending'
              const startStr = (b.class_time || '00:00').split('~')[0]
              const isPast = new Date() >= new Date(`${b.class_date}T${startStr}:00`)
              const cancellable = canCancel(b)
              let bg, borderColor
              if (isAttended) { bg = '#E8F5E0'; borderColor = '#a8d9a0' }
              else if (isDepositPending || isMeetingPending) { bg = '#FFF8E1'; borderColor = '#E65100' }
              else if (isPast) { bg = 'var(--g1)'; borderColor = 'var(--g2)' }
              else { bg = '#e8f5e0'; borderColor = 'var(--g3)' }
              return (
                <div key={b.id}
                  onClick={() => isDepositPending ? setDepositModal(b) : undefined}
                  style={{ background:bg, borderRadius:12, padding:'10px 14px', marginBottom:6, display:'flex', alignItems:'center', justifyContent:'space-between', border:`1.5px solid ${borderColor}`, cursor:isDepositPending?'pointer':'default' }}>
                  <div>
                    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                      <span style={{ fontSize:12, fontWeight:800, color:'var(--td)' }}>{b.class_name}{b.seat?` · ${b.seat}자리`:''}</span>
                      {isAttended
                        ? <span style={{ fontSize:9, fontWeight:700, background:'#C8E6C9', color:'#1B5E20', padding:'1px 6px', borderRadius:10, border:'1px solid #A5D6A7' }}>✓ 출석</span>
                        : (isDepositPending || isMeetingPending)
                          ? <span style={{ fontSize:9, fontWeight:700, background:'#FFF3CD', color:'#856404', padding:'1px 6px', borderRadius:10, border:'1px solid #FFD700' }}>입금 대기</span>
                          : isPast
                            ? <span style={{ fontSize:9, fontWeight:700, background:'var(--g1)', color:'var(--tmu)', padding:'1px 6px', borderRadius:10, border:'1px solid var(--g2)' }}>지난 수업</span>
                            : <span style={{ fontSize:9, fontWeight:700, background:'var(--acBg)', color:'var(--acTx)', padding:'1px 6px', borderRadius:10, border:'1px solid rgb(var(--ac-rgb) / 0.2)' }}>예약 확정</span>
                      }
                    </div>
                    <div style={{ fontSize:10, color:'var(--tm)' }}>{b.class_time}</div>
                    {isMeetingPending && <div style={{ fontSize:9, color:'#E65100', fontWeight:700, marginTop:2 }}>모임 확정 대기중</div>}
                    {isDepositPending && <div style={{ fontSize:9, color:'#856404', fontWeight:700, marginTop:2 }}>탭하여 입금 안내 보기</div>}
                  </div>
                  {cancellable && (
                    <button onClick={e => { e.stopPropagation(); handleCancel(b) }} style={{ fontSize:10, padding:'3px 10px', borderRadius:20, background:'var(--g1)', color:'var(--tm)', border:'none', cursor:'pointer', fontFamily:'Nunito,sans-serif', fontWeight:700 }}>취소</button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div style={{ height:80 }}/>
      </div>

      {/* 미가입자 예약 요청 모달 */}
      {guestReq && (
        <div onClick={() => setGuestReq(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:'var(--surf)', borderRadius:20, padding:'22px 20px 18px', width:'100%', maxWidth:340, boxShadow:'0 12px 40px rgba(0,0,0,0.35)' }}>
            {!gSent ? (
              <>
                <div style={{ fontSize:15.5, fontWeight:900, color:'var(--td)', marginBottom:4 }}>{guestReq.course.category === 'oneday' ? '원데이 신청' : '수업 신청'}</div>
                <div style={{ fontSize:11.5, color:'var(--tm)', fontWeight:600, marginBottom:14 }}>가입 없이 이름과 연락처로 신청돼요. 운영진이 확인하고 이 번호로 연락드려요.{guestReq.course.category === 'oneday' ? ' 원데이 수업은 신청 후 입금해 주시면 신청이 완료돼요.' : ''}</div>
                <div style={{ background:'var(--acBg)', borderRadius:12, padding:'10px 12px', marginBottom:14 }}>
                  <div style={{ fontSize:13, fontWeight:800, color:'var(--acTx)' }}>{guestReq.course.name}</div>
                  <div style={{ fontSize:11.5, color:'var(--tm)', fontWeight:600, marginTop:2 }}>{guestReq.date} · {guestReq.schedule.start_time}~{guestReq.schedule.end_time}</div>
                </div>
                <input value={gName} onChange={e=>setGName(e.target.value)} placeholder="이름"
                  style={{ width:'100%', height:44, background:'var(--bg)', border:'1.5px solid var(--g2)', borderRadius:12, padding:'0 14px', fontSize:13, color:'var(--td)', fontFamily:'Nunito,sans-serif', outline:'none', boxSizing:'border-box', marginBottom:8 }}/>
                <input value={gPhone} onChange={e=>setGPhone(e.target.value)} placeholder="연락처 (예: 010-1234-5678)" inputMode="tel"
                  style={{ width:'100%', height:44, background:'var(--bg)', border:'1.5px solid var(--g2)', borderRadius:12, padding:'0 14px', fontSize:13, color:'var(--td)', fontFamily:'Nunito,sans-serif', outline:'none', boxSizing:'border-box', marginBottom:14 }}/>
                <button onClick={sendGuestRequest} disabled={gSending}
                  style={{ width:'100%', padding:'13px', background:'var(--ac)', color:'#fff', border:'none', borderRadius:12, fontSize:13.5, fontWeight:800, cursor:'pointer', fontFamily:'Nunito,sans-serif', opacity:gSending?0.6:1 }}>
                  {gSending ? '보내는 중…' : '신청 보내기'}
                </button>
                <button onClick={()=>router.push('/signup')} style={{ width:'100%', marginTop:8, padding:'11px', background:'none', color:'var(--ac)', border:'1.5px solid var(--g2)', borderRadius:12, fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                  가입하면 바로 예약돼요 → 가입하기
                </button>
              </>
            ) : (
              <div style={{ textAlign:'center' }}>
                <div style={{ fontSize:34, marginBottom:6 }}>🎉</div>
                <div style={{ fontSize:15.5, fontWeight:900, color:'var(--td)', marginBottom:6 }}>신청이 접수됐어요</div>
                {guestReq.course.category === 'oneday' ? (<>
                  <div style={{ background:'var(--bg)', borderRadius:12, padding:'12px 14px', marginBottom:10, textAlign:'left' }}>
                    <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:4 }}>입금액</div>
                    <div style={{ fontSize:19, fontWeight:800, color:'var(--td)', marginBottom:8 }}>{(guestReq.course.price || 0).toLocaleString()}원</div>
                    <div style={{ fontSize:10, fontWeight:700, color:'var(--tmu)', marginBottom:4 }}>입금 계좌</div>
                    <div style={{ fontSize:13, fontWeight:700, color:'var(--td)', lineHeight:1.7 }}>{DEPOSIT.bank} {DEPOSIT.account}<br/>예금주: {DEPOSIT.holder}</div>
                  </div>
                  <div style={{ fontSize:12, color:'var(--tm)', fontWeight:600, lineHeight:1.6, marginBottom:12, textAlign:'left' }}>
                    · <b>입금해 주시면 신청이 완료돼요.</b><br/>· 수업을 신청하신 분 성함(<b>{gName.trim()}</b>)과 같은 이름으로 입금해 주세요.<br/>· 입금이 완료되면 관리자가 확인 메시지를 보내드릴게요.
                  </div>
                  <button onClick={() => { navigator.clipboard?.writeText(DEPOSIT.account).catch(() => {}); alert(`계좌번호가 복사됐어요!\n${DEPOSIT.account}`) }}
                    style={{ width:'100%', marginBottom:8, padding:'12px', background:'var(--acBg)', color:'var(--acTx)', border:'1px solid rgb(var(--ac-rgb) / 0.2)', borderRadius:12, fontSize:13, fontWeight:800, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                    계좌 복사
                  </button>
                </>) : (
                <div style={{ fontSize:12, color:'var(--tm)', fontWeight:600, lineHeight:1.6, marginBottom:16 }}>
                  운영진이 확인하고 연락드릴게요.<br/>가입하면 다음부턴 <b style={{ color:'var(--ac)' }}>바로 예약</b>할 수 있어요 🐾
                </div>
                )}
                <button onClick={()=>router.push('/signup')} style={{ width:'100%', padding:'13px', background:'var(--ac)', color:'#fff', border:'none', borderRadius:12, fontSize:13.5, fontWeight:800, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                  회원가입하고 바로 예약하기
                </button>
                <button onClick={()=>{ setGuestReq(null); setSelSchedule(null) }} style={{ width:'100%', marginTop:8, padding:'11px', background:'none', color:'var(--tm)', border:'none', fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:'Nunito,sans-serif' }}>
                  닫기
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <StudentNav active="calendar" />
    </>
  )
}
