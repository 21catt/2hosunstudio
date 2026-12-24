'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../../lib/supabase'

// 손들기 — 손든 사람 목록, 발언 허락·끝내기, 허락한 사람의 목소리 듣기(선생님 쪽).
const ice = [{ urls: 'stun:stun.cloudflare.com:3478' }]
async function api(body) {
  const { data } = await supabase.auth.getSession()
  const res = await fetch('/api/admin/croquis-live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify(body),
  })
  return res.json().catch(() => ({}))
}

export function useHands(active) {
  const [hands, setHands] = useState([])
  const [missing, setMissing] = useState(false) // 표가 아직 없으면 손들기를 숨긴다
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('croquis_hands').select('*').order('created_at', { ascending: true })
    if (error) { setMissing(true); return }
    setMissing(false)
    setHands(data || [])
  }, [])

  useEffect(() => {
    if (!active) return
    const t = setTimeout(load, 0)
    const iv = setInterval(load, 1500)
    const ch = supabase.channel('croquis-hands')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'croquis_hands' }, () => load())
      .subscribe()
    return () => { clearTimeout(t); clearInterval(iv); supabase.removeChannel(ch) }
  }, [active, load])

  // 한 번에 한 사람만 말한다 — 새로 허락하면 앞사람은 끝난다
  const grant = useCallback(async h => {
    await supabase.from('croquis_hands').delete().eq('state', 'speaking').neq('id', h.id)
    await supabase.from('croquis_hands').update({ state: 'speaking', pub_session: null }).eq('id', h.id)
    load()
  }, [load])
  const end = useCallback(async h => { await supabase.from('croquis_hands').delete().eq('id', h.id); load() }, [load])
  const clear = useCallback(async () => { await supabase.from('croquis_hands').delete().neq('id', ''); setHands([]) }, [])

  // 말하는 사람의 마이크가 켜지면(pub_session) 그 소리를 받아서 튼다
  const session = active ? hands.find(h => h.state === 'speaking' && h.pub_session)?.pub_session || null : null
  const audio = useRef(null)
  useEffect(() => {
    if (!session) return
    let dead = false
    const pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' })
    const el = new Audio()
    el.autoplay = true
    audio.current = el
    pc.addEventListener('track', e => { el.srcObject = new MediaStream([e.track]); el.play().catch(() => {}) })
    ;(async () => {
      // 마이크가 막 켜진 직후에는 아직 못 받을 수 있어 몇 번 다시 해 본다
      for (let i = 0; i < 5 && !dead; i++) {
        const d = await api({ action: 'listen' }).catch(() => ({}))
        if (d.ok && !dead) {
          await pc.setRemoteDescription(d.offer)
          await pc.setLocalDescription(await pc.createAnswer())
          await new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok() } }) })
          if (!dead) await api({ action: 'answer', sessionId: d.sessionId, sdp: pc.localDescription.sdp })
          return
        }
        await new Promise(ok => setTimeout(ok, 1200))
      }
    })().catch(() => {})
    return () => { dead = true; pc.close(); el.srcObject = null; audio.current = null }
  }, [session])

  return { hands, missing, grant, end, clear, load }
}
