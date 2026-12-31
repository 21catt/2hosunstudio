// 냥밭 목재·집 규칙 경계값 검사 — node scripts/check-farm-wood.mjs
import { readFileSync } from 'node:fs'
const load = async f => import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL(f, import.meta.url), 'utf8')).toString('base64'))
const { WOOD, woodStatus, catchMole, buildHouse } = await load('../lib/farmWood.js')
const { normWeedState } = await load('../lib/weeds.js')

let fail = 0, n = 0
const eq = (name, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` — got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`) }
const st = (removed, moles = 0, stage = 0) => woodStatus({ removed, moles, house: { stage } }, true) // 집 짓기가 열렸을 때의 규칙
const build = s => buildHouse(s, true)

eq('1 잡초 499 = 안 열림', [st(499, 999).unlocked, st(499, 999).earned], [false, 0])
eq('2 잡초 500 = 열림 · 목재 0 · 몫 0/0', [st(500).unlocked, st(500).earned, st(500).weedIn, st(500).moleIn], [true, 0, 0, 0])
eq('3 잡초 699 + 두더지 20 = 0개(잡초 199/200)', [st(699, 20).earned, st(699, 20).weedIn, st(699, 20).moleIn], [0, 199, 20])
eq('4 잡초 700 + 두더지 19 = 0개(두더지 19/20)', [st(700, 19).earned, st(700, 19).weedIn, st(700, 19).moleIn], [0, 200, 19])
eq('5 잡초 700 + 두더지 20 = 1개 · 몫은 0부터', [st(700, 20).earned, st(700, 20).weedIn, st(700, 20).moleIn], [1, 0, 0])
eq('6 한쪽만 많아도 적은 쪽을 따른다(잡초 1300·두더지 25 → 1개, 남는 몫 넘어감)', [st(1300, 25).earned, st(1300, 25).weedIn, st(1300, 25).moleIn], [1, 200, 5])
eq('7 잡초 900 + 두더지 40 = 2개', st(900, 40).earned, 2)
eq('8 목재는 끝없이 모인다', [st(5500, 500).earned, st(5500, 500).weedIn, st(5500, 500).moleIn], [25, 0, 0])
eq('9 지은 단계만큼 목재가 줄어든다', [st(900, 40, 1).have, st(900, 40, 2).have, st(900, 40, 2).canBuild], [1, 0, false])
eq('10 목재 없으면 못 짓는다', build({ removed: 699, moles: 20 }), null)
const b1 = build({ removed: 700, moles: 20, weeds: [] })
eq('11 한 단계 짓기 = stage 1 · 목재 0', [b1.house.stage, woodStatus(b1, true).have, build(b1)], [1, 0, null])
let s = { removed: 1300, moles: 80 }; for (let i = 0; i < 6; i++) s = build(s) || s
eq('12 네 단계에서 끝 · 남은 목재는 그대로', [s.house.stage, woodStatus(s, true).done, woodStatus(s, true).canBuild, woodStatus(s, true).have], [4, true, false, 0])
const before = { removed: 499 }
eq('13 열리기 전 두더지는 세지 않는다(같은 객체)', catchMole(before) === before, true)
eq('14 열린 뒤 두더지 +1', catchMole({ removed: 500 }).moles, 1)
eq('15 집 짓기가 닫혀 있는 동안(지금) = 목재는 모이고 짓기는 없다', [WOOD.HOUSE_OPEN, woodStatus({ removed: 900, moles: 40 }).have, woodStatus({ removed: 900, moles: 40 }).canBuild, buildHouse({ removed: 900, moles: 40 })], [false, 2, false, null])
eq('16 이상한 값에도 죽지 않는다', [woodStatus(null).unlocked, woodStatus({ removed: 'x', moles: -3, house: { stage: 99 } }).stage, woodStatus({ removed: 800, house: 3 }).stage], [false, 4, 0])
const kept = normWeedState({ removed: 700, moles: 21, house: { stage: 1 }, flowers: { growth: 1 } })
eq('17 저장 정리(normWeedState)가 두더지·집을 지우지 않는다', [kept.moles, kept.house, kept.flowers], [21, { stage: 1 }, { growth: 1 }])
eq('18 새 사람 기록에는 키가 생기지 않는다', ['moles' in normWeedState({ removed: 3 }), 'house' in normWeedState({ removed: 3 })], [false, false])
console.log(`\n${n - fail}/${n} 통과`)
process.exit(fail ? 1 : 0)
