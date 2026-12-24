'use client'
// 화면 공유 + 마이크를 중계 서버로 보낸다. 상태: idle → connecting → on → (끊기면) lost
import { useRef, useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'

const ice = [{ urls: 'stun:stun.cloudflare.com:3478' }]
export const gathered = pc => new Promise(res => {
  if (pc.iceGatheringState === 'complete') { res(); return }
  const t = setTimeout(res, 2500)
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res() } })
})

// 내보내는 화질 — 그리는 프로그램이 느려지면 '가볍게'로. 방송 중에 바로 바뀐다.
export const QUALITY = {
  light: { label: '가볍게', height: 720, fps: 15, bitrate: 1200000 },
  normal: { label: '보통', height: 1080, fps: 24, bitrate: 2500000 },
  sharp: { label: '또렷하게', height: 1440, fps: 30, bitrate: 4000000 },
}
const savedQuality = () => { try { const q = localStorage.getItem('croquis-quality'); return QUALITY[q] ? q : 'normal' } catch { return 'normal' } }
async function applyQuality(sender, track, key) {
  if (!sender || !track) return
  const q = QUALITY[key] || QUALITY.normal
  const h = track.getSettings?.().height || q.height
  const p = sender.getParameters()
  if (!p.encodings?.length) p.encodings = [{}]
  Object.assign(p.encodings[0], { maxBitrate: q.bitrate, maxFramerate: q.fps, scaleResolutionDownBy: Math.max(1, h / q.height) })
  // 회선이 빠듯할 때 장수만 떨어뜨리지 않고 해상도와 나눠서 줄인다 — 붓질이 뚝뚝 끊겨 보이지 않게
  p.degradationPreference = 'balanced'
  await sender.setParameters(p).catch(() => {})
}

export function useBroadcast(onPublished, onStopped) {
  const [quality, setQualityState] = useState(savedQuality)
  const qRef = useRef(quality)
  const ref = useRef({ pc: null, screen: null, mic: null, ac: null, meter: null, wake: null })
  const [level, setLevel] = useState(0) // 마이크에 들어오는 소리 크기(0~1)
  const [state, setState] = useState('idle')
  const [micOn, setMicOn] = useState(true)
  const [preview, setPreview] = useState(null)

  const stop = useCallback(() => {
    const r = ref.current
    const had = !!r.pc
    r.pc?.close()
    r.screen?.getTracks().forEach(t => t.stop())
    r.mic?.getTracks().forEach(t => t.stop())
    clearInterval(r.meter)
    r.wake?.release?.().catch(() => {})
    r.ac?.close().catch(() => {})
    ref.current = { pc: null, screen: null, mic: null, ac: null, meter: null }
    setPreview(null)
    setLevel(0)
    setState('idle')
    if (had) onStopped?.() // 수강생 화면이 멈춘 그림에 붙어 있지 않게 알린다
  }, [onStopped])
  useEffect(() => stop, [stop])
  useEffect(() => {
    if (state === 'idle') return
    const warn = e => e.preventDefault() // 방송 중에 창을 닫으면 한 번 더 묻는다
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state])

  const publish = useCallback(async () => {
    const r = ref.current
    r.pc?.close()
    const pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' })
    r.pc = pc
    const vt = r.screen.getVideoTracks()[0]
    vt.contentHint = 'detail' // 움직임보다 선이 또렷한 쪽
    const q = QUALITY[qRef.current] || QUALITY.normal
    const v = pc.addTransceiver(vt, { direction: 'sendonly', sendEncodings: [{ maxBitrate: q.bitrate, maxFramerate: q.fps }] })
    // H.264를 먼저 고른다 — 맥은 이 방식을 그래픽 칩으로 압축해서 그리는 프로그램에 부담이 덜 간다. 안 되면 다른 방식으로 넘어간다.
    try {
      const codecs = RTCRtpSender.getCapabilities?.('video')?.codecs
      if (codecs && v.setCodecPreferences) v.setCodecPreferences([...codecs.filter(c => /h264/i.test(c.mimeType)), ...codecs.filter(c => !/h264/i.test(c.mimeType))])
    } catch { /* 고르지 못하면 브라우저 기본값 */ }
    r.sender = v.sender
    const a = pc.addTransceiver(r.mic.getAudioTracks()[0], { direction: 'sendonly' })
    pc.addEventListener('connectionstatechange', () => {
      if (ref.current.pc !== pc) return
      if (pc.connectionState === 'connected') setState('on')
      if (pc.connectionState === 'failed') setState('lost')
    })
    await pc.setLocalDescription(await pc.createOffer())
    await gathered(pc)
    const { data } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/croquis-live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ sdp: pc.localDescription.sdp, tracks: [{ mid: v.mid, trackName: 'screen' }, { mid: a.mid, trackName: 'voice' }] }),
    })
    const d = await res.json().catch(() => ({}))
    if (!d.ok) throw new Error(d.error || '방송에 연결하지 못했어요')
    await pc.setRemoteDescription(d.answer)
    await applyQuality(v.sender, vt, qRef.current)
    // 실제로 이어진 뒤에 알린다 — 먼저 알리면 수강생이 빈 화면에 붙는다
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('방송 연결이 늦어지고 있어요. 다시 눌러 주세요')), 15000)
      const chk = () => {
        if (pc.connectionState === 'connected') { clearTimeout(t); ok() }
        else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { clearTimeout(t); no(new Error('방송 연결이 끊겼어요. 다시 눌러 주세요')) }
      }
      pc.addEventListener('connectionstatechange', chk)
      chk()
    })
    await onPublished(d.sessionId)
  }, [onPublished])

  // kind: 'screen' = 컴퓨터 화면, 'camera' = 휴대폰·태블릿 뒤쪽 카메라(종이 위 손을 비출 때)
  async function start(kind = 'screen') {
    setState('connecting')
    try {
      const r = ref.current
      if (!r.mic) r.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      r.mic.getAudioTracks()[0].enabled = micOn
      if (!r.ac) {
        const AC = window.AudioContext || window.webkitAudioContext
        r.ac = new AC()
        const an = r.ac.createAnalyser()
        an.fftSize = 512
        r.ac.createMediaStreamSource(r.mic).connect(an)
        const buf = new Uint8Array(an.fftSize)
        r.meter = setInterval(() => {
          an.getByteTimeDomainData(buf)
          let peak = 0
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
          setLevel(Math.min(1, peak / 50))
        }, 120)
      }
      if (!r.screen) {
        r.screen = kind === 'camera'
          ? await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } }, audio: false })
          : await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 24, max: 30 }, width: { max: 1920 }, height: { max: 1200 } }, audio: false })
        // 카메라로 방송하는 동안 휴대폰 화면이 꺼지지 않게
        if (kind === 'camera') navigator.wakeLock?.request('screen').then(w => { ref.current.wake = w }).catch(() => {})
        r.screen.getVideoTracks()[0].addEventListener('ended', stop) // 브라우저의 「공유 중지」
        setPreview(r.screen)
      }
      await publish()
    } catch (e) {
      stop()
      if (e?.name === 'NotAllowedError') alert('화면(또는 카메라)과 마이크를 허용해야 방송할 수 있어요.')
      else if (e?.name === 'NotFoundError') alert('마이크를 찾지 못했어요. 연결을 확인해 주세요.')
      else alert(e?.message || '방송을 시작하지 못했어요')
    }
  }
  async function retry() {
    setState('connecting')
    try { await publish() } catch (e) { setState('lost'); alert(e?.message || '다시 연결하지 못했어요') }
  }
  function setQuality(key) {
    if (!QUALITY[key]) return
    qRef.current = key
    setQualityState(key)
    try { localStorage.setItem('croquis-quality', key) } catch {}
    const r = ref.current
    applyQuality(r.sender, r.screen?.getVideoTracks()[0], key)
  }
  function toggleMic() {
    const t = ref.current.mic?.getAudioTracks()[0]
    if (t) t.enabled = !micOn
    setMicOn(!micOn)
  }
  return { state, start, stop, retry, micOn, toggleMic, preview, level, quality, setQuality }
}
