// 냥밭 목재 → 집 짓기 규칙 (2026-12-31 사용자 결정) — 화면과 분리된 순수 함수. 검사 = scripts/check-farm-wood.mjs
//   · 열림 = 뽑은 잡초 500개(기존 드로잉노트 보상과 같은 기준). 그 전에는 목재·집터가 보이지 않는다.
//   · 목재 1개 = 500개 뒤로 잡초 200개 **그리고** 두더지 20마리를 둘 다 채울 때마다. 남는 몫은 다음 목재로 넘어간다.
//   · 목재는 끝없이 모인다(집 모양에 따라 드는 개수가 다를 수 있다 — 사용자: 「목재를 많이 넣으면 다양하게」).
//   · 집 모양·고르기는 **아직 정하지 않았다**(디자인은 사용자가 나중에 공유) → HOUSE_OPEN = false 인 동안은 목재 모으기와 빈 집터까지만.
//     아래 네 단계(바닥 → 기둥 → 벽 → 지붕, 단계마다 목재 1개)는 시안으로 만들어 둔 것 — 모양이 정해지면 이 값을 고쳐 연다.
//   · 기록 = user_prefs.weed_state 안: removed(뽑은 잡초, 기존) · moles(열린 뒤 잡은 두더지) · house.stage(지은 단계).
//     목재 수는 저장하지 않는다 — removed·moles·house.stage 에서 늘 다시 센다(두 화면이 따로 저장해도 어긋나지 않게).
export const WOOD = {
  START_WEEDS: 500,   // 이만큼 뽑은 뒤부터
  WEEDS_PER: 200,     // 목재 1개에 잡초
  MOLES_PER: 20,      // 목재 1개에 두더지
  HOUSE_STAGES: 4,    // 집 단계 수
  WOOD_PER_STAGE: 1,  // 한 단계에 드는 목재
  HOUSE_OPEN: false,  // 집 짓기 열림 — 모양이 정해질 때까지 닫아 둔다
}
export const HOUSE_STAGE_NAMES = ['빈 집터', '바닥', '기둥', '벽', '지붕']

const int = n => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0)
export function houseStage(s) { return Math.min(WOOD.HOUSE_STAGES, int(s?.house?.stage)) }

// 지금 목재·집 형편. s = weed_state(또는 { removed, moles, house })
export function woodStatus(s, open = WOOD.HOUSE_OPEN) {
  const removed = int(s?.removed), moles = int(s?.moles), stage = houseStage(s)
  const unlocked = removed >= WOOD.START_WEEDS
  const after = Math.max(0, removed - WOOD.START_WEEDS)
  const earned = unlocked ? Math.min(Math.floor(after / WOOD.WEEDS_PER), Math.floor(moles / WOOD.MOLES_PER)) : 0
  const spent = stage * WOOD.WOOD_PER_STAGE
  const have = Math.max(0, earned - spent)
  return {
    unlocked, earned, have, stage, open,
    done: stage >= WOOD.HOUSE_STAGES,
    canBuild: open && unlocked && stage < WOOD.HOUSE_STAGES && have >= WOOD.WOOD_PER_STAGE,
    // 다음 목재까지 모은 몫(0..WEEDS_PER · 0..MOLES_PER)
    weedIn: !unlocked ? 0 : Math.min(WOOD.WEEDS_PER, after - earned * WOOD.WEEDS_PER),
    moleIn: !unlocked ? 0 : Math.min(WOOD.MOLES_PER, moles - earned * WOOD.MOLES_PER),
  }
}

// 두더지 한 마리 — 열린 뒤에만 센다(그 전에는 같은 객체를 그대로 돌려준다 = 저장할 것 없음)
export function catchMole(s) {
  if (!woodStatus(s).unlocked) return s
  return { ...s, moles: int(s.moles) + 1 }
}

// 집 한 단계 짓기 — 닫혀 있거나 목재가 모자라거나 다 지었으면 null
export function buildHouse(s, open = WOOD.HOUSE_OPEN) {
  const st = woodStatus(s, open)
  if (!st.canBuild) return null
  return { ...s, house: { ...(s.house || {}), stage: st.stage + 1 } }
}
