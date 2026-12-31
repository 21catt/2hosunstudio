// 비회원 이름·연락처 규칙 검사 — node scripts/check-guest.mjs
import { readFileSync } from 'node:fs'
const src = readFileSync(new URL('../lib/guest.js', import.meta.url), 'utf8')
const { normName, normPhone, typePhone, guestProfile, parseGuest } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
let fail = 0, n = 0
const eq = (name, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` — got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`) }
eq('1 휴대폰 여러 꼴 → 한 꼴', ['01012345678', '010-1234-5678', '010 1234 5678', '+82 10-1234-5678'].map(normPhone), Array(4).fill('010-1234-5678'))
eq('2 옛 번호 10자리', normPhone('0111234567'), '011-123-4567')
eq('3 서울 지역번호', [normPhone('0212345678'), normPhone('02-123-4567')], ['02-1234-5678', '02-123-4567'])
eq('4 맞지 않는 번호 = 빈 값', ['', '1234', '010-1234', '1012345678', '010123456789', 'abc'].map(normPhone), Array(6).fill(''))
eq('5 이름 정리', [normName('  김  하늘 '), normName('가'.repeat(30)).length, normName(null)], ['김 하늘', 20, ''])
eq('6 이름 빈 칸 안내', guestProfile(' ', '01012345678'), { ok: false, error: '불러 드릴 이름을 적어 주세요.' })
eq('7 연락처 안내', guestProfile('김하늘', '010-12').error, '연락처는 010-1234-5678 처럼 적어 주세요.')
eq('8 둘 다 맞으면 정리된 값', guestProfile(' 김하늘 ', '01012345678'), { ok: true, name: '김하늘', phone: '010-1234-5678' })
eq('9 적는 동안 줄표', ['010', '0101', '0101234', '01012345', '01012345678', '010123456789'].map(typePhone), ['010', '010-1', '010-1234', '010-1234-5', '010-1234-5678', '010-1234-5678'])
eq('10 저장 값 읽기 — 깨진 값·모자란 값은 없음으로', [parseGuest('{"name":"김하늘","phone":"01012345678"}'), parseGuest('{oops'), parseGuest('{"name":"김하늘"}'), parseGuest(null)], [{ name: '김하늘', phone: '010-1234-5678' }, null, null, null])
console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0)
