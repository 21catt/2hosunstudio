// 3D 냥밭 — 집터와 집(목재로 짓는다, 2026-12-31). 규칙은 lib/farmWood — 여기는 그리기만 한다.
//   set(v) — v = null(안 열림 = 아무것도 없다) | { stage 0..4, wood 가진 목재, canBuild, style }
//   지금 실제로 쓰이는 것 = 단계 0(빈 집터 — 말뚝·줄)과 집터 옆 통나무 더미(가진 목재)뿐이다.
//   단계 1~4(바닥 → 기둥 → 벽 → 지붕)와 모양 셋(log·jelly·cat)은 **시안** — 사용자가 집 디자인을 공유하면 바꾼다(lib/farmWood HOUSE_OPEN).
//   좌표 = 섬(island) 로컬. 집터 = 넓어진 섬의 오른쪽(헛간 쪽) 가운데.
export const HOUSE_SITE = { x: 4.75, z: -0.15 }
export const HOUSE_STYLES = ['log', 'jelly', 'cat']

const LOOK = {
  // 통나무집 — 통나무 벽 · 맞배지붕 · 굴뚝
  log:   { base: 0xd9c7ad, post: 0x9c6b45, wall: 0xc79262, trim: 0x8a5b3e, roof: 0xe08a6a, door: 0x7a5038 },
  // 젤리 오두막 — 헛간과 같은 결(크림 벽 · 분홍 뾰족지붕)
  jelly: { base: 0xe9dcf8, post: 0xb9a3ec, wall: 0xfff3e4, trim: 0xb9a3ec, roof: 0xf4a6c4, door: 0x8e6fd8 },
  // 냥이 집 — 둥근 지붕에 귀 둘
  cat:   { base: 0xf3e3c4, post: 0xd99a5b, wall: 0xffe2b8, trim: 0xd99a5b, roof: 0xf2a65a, door: 0x7a5a48 },
}

export function makeHouse({ THREE, RoundedBoxGeometry, island, mat, pickable, unpick, reduce }) {
  const g = new THREE.Group(); g.position.set(HOUSE_SITE.x, 0, HOUSE_SITE.z); g.rotation.y = 0.5; g.visible = false; island.add(g)
  const W = 1.7, D = 1.4, H = 0.85, F = 0.2 // 벽 너비·깊이·높이 · 바닥 윗면 높이
  let shown = '', lastStage = -1, pop = 0, ring = null
  const glowMats = []

  function clear() {
    g.traverse(o => { if (o.isMesh) { unpick(o); o.geometry.dispose(); o.material.dispose() } })
    g.clear(); glowMats.length = 0; ring = null
  }
  const put = (geo, m, x, y, z, rot) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rot) o.rotation.set(...rot)
    o.castShadow = true; o.receiveShadow = true; g.add(o); pickable(o, 'house'); return o
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
  const glow = () => { const m = mat(0xfff1c9, { emissive: 0xffc979, emissiveIntensity: 0 }); glowMats.push(m); return m }

  function build(v) {
    const L = LOOK[v.style] || LOOK.log, st = v.stage
    // 집터 — 다진 흙
    put(box(W + 0.7, 0.06, D + 0.7), mat(0xe6d6b4, { roughness: 0.95 }), 0, 0.03, 0).castShadow = false
    // 가진 목재 = 집터 옆 통나무 더미
    const logGeo = () => new THREE.CylinderGeometry(0.09, 0.09, 0.62, 10)
    // 4·3·2·1 로 쌓는다(열 개까지 그린다 — 그보다 많아도 더미는 그대로)
    for (let i = 0, row = 0, col = 0; i < Math.min(10, v.wood); i++) {
      put(logGeo(), mat(i % 2 ? 0xc79262 : 0xb98558), -W / 2 - 0.75, 0.13 + row * 0.16, D / 2 - 0.5 + row * 0.1 + col * 0.2, [0, 0, Math.PI / 2])
      if (++col >= 4 - row) { col = 0; row++ }
    }
    if (st === 0) { // 빈 집터 — 네 귀퉁이 말뚝과 줄
      const pm = () => mat(0xb98558)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.07, 0.34, 0.07), pm(), sx * W / 2, 0.2, sz * D / 2)
      for (const sz of [-1, 1]) put(box(W, 0.02, 0.02), mat(0xf5ead6), 0, 0.3, sz * D / 2)
      for (const sx of [-1, 1]) put(box(0.02, 0.02, D), mat(0xf5ead6), sx * W / 2, 0.3, 0)
    }
    if (st >= 1) { // 바닥
      put(new RoundedBoxGeometry(W + 0.24, 0.14, D + 0.24, 2, 0.04), mat(L.base), 0, F - 0.07 + 0.04, 0)
      put(box(0.5, 0.08, 0.2), mat(L.base), 0.1, 0.08, D / 2 + 0.2)
    }
    if (st === 2) { // 기둥 — 뼈대만
      for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) put(box(0.09, H, 0.09), mat(L.post), sx * (W / 2 - 0.05), F + H / 2, sz * (D / 2 - 0.05))
      for (const sz of [-1, 1]) put(box(W, 0.09, 0.09), mat(L.post), 0, F + H, sz * (D / 2 - 0.05))
      for (const sx of [-1, 1]) put(box(0.09, 0.09, D), mat(L.post), sx * (W / 2 - 0.05), F + H, 0)
    }
    if (st >= 3) { // 벽 · 문 · 창
      put(new RoundedBoxGeometry(W, H, D, 3, 0.05), mat(L.wall), 0, F + H / 2, 0)
      if (v.style === 'log') for (let i = 0; i < 4; i++) put(box(W + 0.05, 0.035, D + 0.05), mat(L.trim), 0, F + 0.17 + i * 0.19, 0)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.1, H, 0.1), mat(L.post), sx * W / 2, F + H / 2, sz * D / 2)
      const fz = D / 2 + 0.012
      if (v.style === 'cat') { const d = put(new THREE.CircleGeometry(0.27, 24), mat(L.door), 0.1, F + 0.27, fz); d.castShadow = false }
      else put(box(0.36, 0.56, 0.04), mat(L.door), 0.1, F + 0.28, fz)
      const win = v.style === 'log' ? () => box(0.3, 0.3, 0.04) : () => new THREE.CircleGeometry(0.16, 22)
      put(win(), glow(), -0.5, F + 0.5, v.style === 'log' ? fz : fz + 0.004)
      const side = put(win(), glow(), W / 2 + 0.014, F + 0.5, 0.05, [0, Math.PI / 2, 0]); side.castShadow = false
    }
    if (st >= 4) { // 지붕
      const y0 = F + H
      if (v.style === 'log') {
        const sh = new THREE.Shape(); sh.moveTo(-W / 2 - 0.2, 0); sh.lineTo(W / 2 + 0.2, 0); sh.lineTo(0, 0.72); sh.closePath()
        const geo = new THREE.ExtrudeGeometry(sh, { depth: D + 0.36, bevelEnabled: false }); geo.translate(0, 0, -(D + 0.36) / 2)
        put(geo, mat(L.roof), 0, y0, 0)
        put(box(0.2, 0.5, 0.2), mat(L.base), 0.45, y0 + 0.5, -0.25)
      } else if (v.style === 'jelly') {
        const r = put(new THREE.ConeGeometry(1.0, 0.8, 4), mat(L.roof), 0, y0 + 0.4, 0, [0, Math.PI / 4, 0])
        r.scale.set((W + 0.4) / 1.414, 1, (D + 0.4) / 1.414)
        put(new THREE.SphereGeometry(0.09, 14, 10), mat(0xffd27a), 0, y0 + 0.84, 0)
      } else {
        const r = put(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(L.roof), 0, y0, 0)
        r.scale.set(W / 2 + 0.16, 0.62, D / 2 + 0.16)
        for (const sx of [-1, 1]) {
          put(new THREE.ConeGeometry(0.24, 0.42, 4), mat(L.roof), sx * 0.5, y0 + 0.6, 0, [0, Math.PI / 4, -sx * 0.25])
          const e = put(new THREE.ConeGeometry(0.13, 0.26, 4), mat(0xf7b6c2), sx * 0.5, y0 + 0.58, 0.09, [0, Math.PI / 4, -sx * 0.25]); e.castShadow = false
        }
      }
    }
    // 지을 수 있을 때만 — 집터 둘레에 숨 쉬는 고리(수확 고리와 같은 말)
    if (v.canBuild) {
      ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.02, 6, 56), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }))
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; g.add(ring)
    }
  }

  function set(v) {
    g.visible = !!v
    if (!v) { lastStage = -1; return }
    const key = `${v.stage}:${v.wood}:${v.canBuild ? 1 : 0}:${v.style}`
    if (key === shown) return
    shown = key
    clear(); build(v)
    if (lastStage >= 0 && v.stage > lastStage) pop = 1 // 방금 한 단계 지었다
    lastStage = v.stage
  }

  function update(dt, t, nightMix) {
    if (!g.visible) return
    for (const m of glowMats) m.emissiveIntensity = nightMix * 1.4
    if (ring) { ring.material.opacity = 0.45 + Math.sin(t * 3) * 0.35; ring.scale.setScalar(1 + Math.sin(t * 3) * 0.03) }
    if (pop > 0) { pop = Math.max(0, pop - dt * 1.8); const k = reduce ? 0 : Math.sin(pop * Math.PI) * 0.09; g.scale.set(1 + k, 1 + k * 1.6, 1 + k) }
  }

  // 냥이가 설 자리(집 앞)
  const front = () => new THREE.Vector3(HOUSE_SITE.x - 0.2, 0.11, HOUSE_SITE.z + 1.35)
  return { set, update, front }
}
