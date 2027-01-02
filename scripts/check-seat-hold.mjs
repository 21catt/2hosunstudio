// 미리 빼 둔 자리 규칙 검사 — node scripts/check-seat-hold.mjs
import { heldSeats, onlineMax, isSeatFull } from '../lib/seatHold.js'
import { slotStatus, daySeats } from '../lib/myClasses.js'
let ok = 0, bad = 0
const is = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log('✗', name, '받음', got, '기대', want) } }
const course = (category, max_count, id = category) => ({ id, category, max_count, is_unlimited: true, class_schedules: [{ id: 's-' + id, day_of_week: 0, start_time: '11:00', end_time: '13:00' }] })
is('드로잉 5 → 온라인 3', onlineMax(course('drawing', 5)), 3)
is('페인팅 5 → 온라인 3', onlineMax(course('painting', 5)), 3)
is('조소 4 그대로', onlineMax(course('sculpture', 4)), 4)
is('재봉틀 2 그대로', onlineMax(course('etc', 2)), 2)
is('원데이 5 그대로', onlineMax(course('oneday', 5)), 5)
is('정원 없는 드로잉', [heldSeats(course('drawing', null)), isSeatFull(course('drawing', null), 99)], [0, false])
is('정원 2 드로잉도 한 자리는 받는다', onlineMax(course('drawing', 2)), 1)
is('2명 = 아직 받음 · 3명 = 마감', [isSeatFull(course('drawing', 5), 2), isSeatFull(course('drawing', 5), 3)], [false, true])
const ds = '2027-01-03' // 일요일
const ctx = (classes, n, course_id) => ({ classes, mine: [], lockedDates: new Set(), isLocked: () => false, tooLate: () => false,
  seats: Array.from({ length: n }, () => ({ course_id, class_date: ds, class_time: '11:00~13:00' })) })
const d = course('drawing', 5), p = course('painting', 5)
const st = n => { const r = slotStatus(ctx([d, p], n, 'painting'), d, d.class_schedules[0], ds); return [r.kind, r.text] }
is('빈 수업 = 3자리 남음', st(0), ['open', '3자리 남음'])
is('같은 시간 페인팅 2명 = 드로잉 1자리', st(2), ['open', '마감 임박 · 1자리'])
is('3명 = 마감', st(3), ['full', '마감'])
is('이미 5명이어도 마감(음수 없음)', st(5), ['full', '마감'])
is('날짜 칸 남은 자리', daySeats(ctx([d, p], 1, 'drawing'), ds).left, 2)
console.log(`자리 규칙 ${ok}/${ok + bad}`)
process.exit(bad ? 1 : 0)
