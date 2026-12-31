// 비회원(이름·연락처만) — 2026-12-31 사용자 결정 「제안대로」.
//   · 계정을 만들지 않는다: 이 기기에만 이름·연락처를 기억하고(localStorage), 운영진에게 한 번 알린다.
//     → 로그인한 사람이 아니므로 기존 「미가입」 규칙이 그대로 적용된다(달력 열람 · 예약은 「요청」 · 정규 예약·냥밭·출석은 정식 가입 뒤).
//   · 다른 기기에서는 이름·연락처를 다시 적으면 된다(같은 일) — 비밀번호가 없으니 비회원에게는 민감한 정보를 두지 않는다.
//   · 검사 = scripts/check-guest.mjs
export const GUEST_KEY = '2hs_guest'

// 이름 — 앞뒤·겹친 공백 정리, 20자까지
export function normName(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 20)
}

// 연락처 — 숫자만 모아 010-1234-5678 꼴로. 휴대폰(01x)·지역번호(02·0xx) 모두 받는다. 맞지 않으면 ''
export function normPhone(v) {
  let d = String(v ?? '').replace(/\D/g, '')
  if (d.startsWith('82')) d = '0' + d.slice(2)      // +82 10-…
  if (!/^0\d{8,10}$/.test(d)) return ''
  if (d.startsWith('02')) return d.length < 9 || d.length > 10 ? '' : `02-${d.slice(2, d.length - 4)}-${d.slice(-4)}`
  if (d.length < 10) return ''
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`
}

// 적는 동안 보기 좋게(휴대폰 기준) — 값은 normPhone 이 최종 판정
export function typePhone(v) {
  const d = String(v ?? '').replace(/\D/g, '').slice(0, 11)
  if (d.length < 4) return d
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`
}

// 두 칸 확인 → { ok, name, phone, error } — error 는 「이렇게 하면 됩니다」 말투
export function guestProfile(name, phone) {
  const n = normName(name), p = normPhone(phone)
  if (!n) return { ok: false, error: '불러 드릴 이름을 적어 주세요.' }
  if (!p) return { ok: false, error: '연락처는 010-1234-5678 처럼 적어 주세요.' }
  return { ok: true, name: n, phone: p }
}

export function parseGuest(raw) {
  try {
    const g = typeof raw === 'string' ? JSON.parse(raw) : raw
    const r = guestProfile(g?.name, g?.phone)
    return r.ok ? { name: r.name, phone: r.phone } : null
  } catch { return null }
}
export function getGuest() {
  try { return parseGuest(localStorage.getItem(GUEST_KEY)) } catch { return null }
}
export function saveGuest(g) {
  try { localStorage.setItem(GUEST_KEY, JSON.stringify({ name: g.name, phone: g.phone })) } catch {}
}
export function clearGuest() {
  try { localStorage.removeItem(GUEST_KEY) } catch {}
}
