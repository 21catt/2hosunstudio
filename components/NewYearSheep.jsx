'use client'
// 새해 인사 팝업의 3D 양(2026-12-30) — public/newyear/sheep.glb(사용자가 준 113MB 모델을 격자 묶기로 1.6MB 로 줄인 것).
// 모델엔 색·뼈대·움직임이 없다 → 색은 참고 그림(크림빛 털 · 흰 얼굴 · 까만 눈 · 분홍 볼)대로 여기서 입히고,
// 움직임은 코드로 만든다(아래에서 폴짝 올라와 고개 숙여 인사 → 숨쉬듯 흔들 · 가끔 폴짝).
//   COLOR_0.r = 그 자리 겉면이 얼마나 매끈한가(1 = 얼굴·귀·발, 낮을수록 털) — 줄일 때 적어 둔 값
// three 는 여기서만 불러온다(팝업이 뜰 때만 내려받게). 3D 를 못 그리면 onFail → 팝업이 그림으로 대신한다.
import { useEffect, useRef } from 'react'

// 얼굴 자리(모델 좌표 — 키 1, 앞 = +z). 모델을 바꾸면 이 값만 다시 잰다
const FACE = { cx: -0.024, cy: 0.69, rx: 0.2, ry: 0.125, eyeDx: 0.138, eyeY: 0.745, eyeR: 0.026,
  mouthY: 0.695, mouthW: 0.034, mouthDip: 0.016, mouthT: 0.0046, blushDx: 0.165, blushY: 0.685, blushR: 0.038 }
function blushTexture(THREE) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64
  const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(246,176,184,0.75)'); gr.addColorStop(0.6, 'rgba(246,176,184,0.35)'); gr.addColorStop(1, 'rgba(246,176,184,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t
}

export default function NewYearSheep({ size = 150, onFail }) {
  const ref = useRef(null)
  useEffect(() => {
    let alive = true, raf = 0, renderer = null
    // 개발 서버 전용 — ?sheep=still 이면 움직임 없이 크게(얼굴 자리 맞출 때)
    const dbg = process.env.NODE_ENV === 'development' && new URLSearchParams(window.location.search).get('sheep') === 'still'
    const still = dbg || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ;(async () => {
      try {
        const THREE = await import('three')
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        if (!alive) return
        renderer = new THREE.WebGLRenderer({ canvas: ref.current, alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
        renderer.setSize(size, size, false)
        renderer.outputColorSpace = THREE.SRGBColorSpace
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
        camera.position.set(0, 0.6, 2.85); camera.lookAt(0, 0.5, 0)
        if (dbg) { renderer.setSize(600, 600, false); ref.current.style.cssText = 'position:absolute;left:0;top:0;width:300px;height:300px;z-index:99999;background:#9a9a9a'
          camera.fov = 14; camera.position.set(0, 0.68, 3.25); camera.lookAt(0, 0.68, 0); camera.updateProjectionMatrix() }
        scene.add(new THREE.HemisphereLight(0xfffaf2, 0xeadfce, 1.3))
        const key = new THREE.DirectionalLight(0xfff4e6, 1.5); key.position.set(1.4, 2.2, 2.4); scene.add(key)
        const fill = new THREE.DirectionalLight(0xf3e9ff, 0.35); fill.position.set(-2, 0.8, 1); scene.add(fill)

        const gltf = await new GLTFLoader().loadAsync('/newyear/sheep.glb')
        if (!alive) return
        const mesh = gltf.scene.getObjectByProperty('isMesh', true)
        const g = mesh.geometry
        // 색 입히기 — 털(거친 곳) = 따뜻한 크림, 매끈한 곳 = 흰 크림
        g.computeVertexNormals()
        const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), n = pos.count
        const out = new Float32Array(n * 3)
        const wool = new THREE.Color('#f6eee1'), skin = new THREE.Color('#fffcf7'), c = new THREE.Color()
        const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
        for (let i = 0; i < n; i++) {
          // 얼굴 = 앞쪽 타원 안의 매끈한 둥근 면(법선이 얼굴 중심에서 바깥을 향한다) · 그 밖은 털
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
          const e = Math.hypot((x - FACE.cx) / FACE.rx, (y - FACE.cy) / FACE.ry)
          const dx = x - FACE.cx, dy = y - FACE.cy, dz = z - 0.02, dl = Math.hypot(dx, dy, dz) || 1
          const dome = (nor.getX(i) * dx + nor.getY(i) * dy + nor.getZ(i) * dz) / dl
          const t = z > 0.12 ? (1 - sm(0.86, 1.04, e)) * sm(0.78, 0.93, dome) : 0
          c.copy(wool).lerp(skin, t)
          out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b
        }
        g.setAttribute('color', new THREE.BufferAttribute(out, 3))
        mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })
        const body = new THREE.Group(); body.add(gltf.scene); scene.add(body)

        // 눈·입·볼 — 모델엔 모양만 있고 색이 없어 그 자리에 얹는다(참고 그림: 까만 눈과 입, 분홍 볼)
        const rc = new THREE.Raycaster(), from = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, -1), zAxis = new THREE.Vector3(0, 0, 1)
        const dome = new THREE.Vector3(FACE.cx, FACE.cy, 0.05)   // 얼굴 둥근 면의 중심쯤 — 법선은 여기서 바깥으로(맞은 삼각형의 법선은 눈 돌기·입 홈 때문에 들쭉날쭉하다)
        const surf = (x, y) => { from.set(x, y, 2); rc.set(from, fwd); const h = rc.intersectObject(mesh, false)[0]; return h ? { p: h.point.clone(), n: h.point.clone().sub(dome).normalize() } : null }
        const ink = new THREE.MeshStandardMaterial({ color: 0x1d1a19, roughness: 0.28 })
        for (const s of [-1, 1]) {
          const h = surf(FACE.cx + s * FACE.eyeDx, FACE.eyeY); if (!h) continue
          const eye = new THREE.Mesh(new THREE.SphereGeometry(FACE.eyeR, 24, 16), ink)
          eye.position.copy(h.p).addScaledVector(h.n, FACE.eyeR * 0.1)
          eye.quaternion.setFromUnitVectors(zAxis, h.n); eye.scale.set(1, 1.08, 0.5)
          const glint = new THREE.Mesh(new THREE.SphereGeometry(FACE.eyeR * 0.26, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))
          glint.position.set(-FACE.eyeR * 0.32, FACE.eyeR * 0.4, FACE.eyeR * 0.86); eye.add(glint)
          gltf.scene.add(eye)
          const b = surf(FACE.cx + s * FACE.blushDx, FACE.blushY)
          if (b) {
            const blush = new THREE.Mesh(new THREE.CircleGeometry(FACE.blushR, 24), new THREE.MeshBasicMaterial({ map: blushTexture(THREE), transparent: true, depthWrite: false }))
            blush.position.copy(b.p).addScaledVector(b.n, 0.006); blush.quaternion.setFromUnitVectors(zAxis, b.n); blush.scale.set(1.25, 0.9, 1)
            gltf.scene.add(blush)
          }
        }
        // 입 — 웃는 곡선. 깊이는 양 끝과 가운데 세 점으로만 잡는다(입 홈을 따라가면 선이 꺾인다)
        const pts = []
        const mA = surf(FACE.cx - FACE.mouthW * 1.5, FACE.mouthY), mB = surf(FACE.cx + FACE.mouthW * 1.5, FACE.mouthY), mC = surf(FACE.cx, FACE.mouthY - FACE.mouthDip * 2.4)
        if (mA && mB && mC) {
          const zEdge = (mA.p.z + mB.p.z) / 2, zMid = Math.max(mC.p.z, zEdge)
          for (let k = -8; k <= 8; k++) {
            const t = k / 8
            pts.push(new THREE.Vector3(FACE.cx + t * FACE.mouthW, FACE.mouthY + (t * t - 1) * FACE.mouthDip, zMid + (zEdge - zMid) * (t * t) / 2.25 + 0.007))
          }
        }
        if (pts.length > 3) {
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, FACE.mouthT, 8), ink)
          gltf.scene.add(tube)
          for (const p of [pts[0], pts[pts.length - 1]]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(FACE.mouthT, 10, 8), ink); cap.position.copy(p); gltf.scene.add(cap) }
        }

        // 바닥 그림자(부드러운 타원)
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: 0x8a7a66, transparent: true, opacity: 0.16 }))
        shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1, 0.8, 1); shadow.position.y = 0.002; scene.add(shadow)

        const t0 = performance.now()
        const ease = x => 1 - Math.pow(1 - x, 3)
        const frame = now => {
          if (!alive) return
          const t = (now - t0) / 1000
          let y = 0, sy = 1, rx = 0, ry = 0, rz = 0
          if (!still) {
            // 등장(0~0.9초) — 아래에서 폴짝 올라와 살짝 눌렸다 편다
            const a = Math.min(1, t / 0.9)
            y = (1 - ease(a)) * -1.1 + Math.sin(a * Math.PI) * 0.18
            // 인사(1.0~2.4초) — 고개 숙여 한 번
            const b = Math.min(1, Math.max(0, (t - 1.0) / 1.4))
            rx = Math.sin(b * Math.PI) * 0.32
            // 평소 — 숨쉬기 · 좌우 흔들 · 3.6초마다 폴짝
            const idle = Math.max(0, Math.min(1, (t - 2.4) / 0.6))
            sy = 1 + Math.sin(t * 2.1) * 0.014
            ry = Math.sin(t * 0.9) * 0.22 * idle
            rz = Math.sin(t * 1.3) * 0.035 * idle
            const h = ((t - 2.6) % 3.6) / 0.62
            if (t > 2.6 && h < 1) { const j = Math.sin(h * Math.PI); y += j * 0.13; sy *= 1 + j * 0.05 - (h < 0.12 || h > 0.9 ? 0.05 : 0) }
          }
          body.position.y = y
          body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy))
          body.rotation.set(rx, ry, rz)
          const lift = Math.max(0, y)
          shadow.scale.set(1 - lift * 1.2, (1 - lift * 1.2) * 0.8, 1); shadow.material.opacity = 0.16 * (1 - lift * 2) * (y < -0.2 ? 0 : 1)
          renderer.render(scene, camera)
          if (!still) raf = requestAnimationFrame(frame)
        }
        raf = requestAnimationFrame(frame)
      } catch { if (alive) onFail?.() }
    })()
    return () => { alive = false; cancelAnimationFrame(raf); try { renderer?.dispose() } catch {} }
  }, [size, onFail])
  return <canvas ref={ref} width={size} height={size} aria-hidden="true" style={{ width: size, height: size, display: 'block', margin: '0 auto' }} />
}
