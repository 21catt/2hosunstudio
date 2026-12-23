'use client'
// 페이지 그림 — 대표 그림을 바꾸고, 수강생 비포·애프터를 올린다. 올리면 신청 페이지에 바로 보인다.
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { compressImage } from '../../lib/imageCompress'
import { storagePathOf } from '../../lib/studioProfile'
import { mergeCroquisPage, CROQUIS_PAIR_MAX } from '../../lib/croquis'
import { btn, field, h2, hint } from './ui'

const BUCKET = 'seat-photos'

async function uploadImage(orig) {
  // 배경이 투명한 그림은 JPG 로 바꾸면 검게 변해서 원본을 올린다
  const file = orig.type === 'image/png' && orig.size < 6e6 ? orig : await compressImage(orig, { maxDim: 1800 })
  const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase()
  const path = `croquis/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file)
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export default function PagePanel() {
  const [page, setPage] = useState(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({ before: null, after: null, caption: '', agreed: false })

  useEffect(() => {
    supabase.from('croquis_page').select('config').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) setMissing(true)
      setPage(mergeCroquisPage(data?.config))
    })
  }, [])

  async function save(next) {
    const { error } = await supabase.from('croquis_page').upsert({ id: 1, config: next, updated_at: new Date().toISOString() })
    if (error) throw error
    setPage(next)
  }
  async function run(fn) {
    setBusy(true)
    try { await fn() } catch (e) { alert('저장하지 못했어요: ' + (e?.message || e)) }
    setBusy(false)
  }
  const drop = async urls => {
    const paths = urls.map(storagePathOf).filter(Boolean)
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
  }
  const changeHero = file => run(async () => {
    const old = page.hero
    const url = file ? await uploadImage(file) : null
    await save({ ...page, hero: url })
    if (old) await drop([old])
  })
  const addPair = () => run(async () => {
    const before = await uploadImage(draft.before)
    const after = await uploadImage(draft.after)
    await save({ ...page, pairs: [{ id: `p${Date.now()}`, before, after, caption: draft.caption.trim() }, ...page.pairs] })
    setDraft({ before: null, after: null, caption: '', agreed: false })
  })
  const removePair = p => {
    if (!confirm('이 비포 애프터를 지울까요? 그림 파일도 지워져요.')) return
    run(async () => {
      await save({ ...page, pairs: page.pairs.filter(x => x.id !== p.id) })
      await drop([p.before, p.after])
    })
  }

  if (missing) return <div className="p-card" style={{ padding: 14, fontSize: 13, lineHeight: 1.6 }}>아직 저장 공간이 없어요. Supabase SQL Editor 에서 <b>migration-croquis-live.sql</b> 을 한 번 실행해 주세요.</div>
  if (!page) return null
  const ready = draft.before && draft.after && draft.agreed && page.pairs.length < CROQUIS_PAIR_MAX

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="p-card" style={{ padding: 16 }}>
        <h2 style={h2}>대표 그림</h2>
        <p style={hint}>첫 화면 오른쪽에 크게 보입니다. 흰 종이에 그린 세로 그림이 잘 맞고, 흰 바탕은 배경에 자연스럽게 묻힙니다.</p>
        {page.hero && <img src={page.hero} alt="지금 대표 그림" style={{ display: 'block', width: '100%', maxHeight: 300, objectFit: 'contain', background: '#fff', borderRadius: 10, marginBottom: 10 }} />}
        <div style={{ display: 'flex', gap: 8 }}>
          <Pick label={page.hero ? '그림 바꾸기' : '그림 올리기'} disabled={busy} onFile={changeHero} />
          {page.hero && <button disabled={busy} onClick={() => { if (confirm('기본 그림으로 되돌릴까요?')) changeHero(null) }} style={btn}>기본 그림으로</button>}
        </div>
      </div>

      <div className="p-card" style={{ padding: 16, display: 'grid', gap: 10 }}>
        <h2 style={{ ...h2, margin: 0 }}>비포 애프터 올리기</h2>
        <p style={{ ...hint, margin: 0 }}>같은 포즈를 같은 방향으로 찍은 두 장이 비교하기 좋습니다.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[['before', '첫 크로키'], ['after', '배운 뒤']].map(([k, t]) => (
            <div key={k}><Pick label={draft[k] ? '다시 고르기' : t} disabled={busy} onFile={f => setDraft(d => ({ ...d, [k]: f }))} />
              <div style={{ fontSize: 12, color: 'var(--tm)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{draft[k] ? `${t}: ${draft[k].name}` : '아직 안 골랐어요'}</div></div>
          ))}
        </div>
        <label style={{ fontSize: 13, fontWeight: 800 }}>한 줄 설명 (비워도 됩니다)
          <input value={draft.caption} maxLength={60} onChange={e => setDraft(d => ({ ...d, caption: e.target.value }))} placeholder="예: 2회 빈드로잉" style={{ ...field, marginTop: 4 }} />
        </label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, fontSize: 13.5 }}>
          <input type="checkbox" checked={draft.agreed} onChange={e => setDraft(d => ({ ...d, agreed: e.target.checked }))} style={{ width: 20, height: 20, flex: 'none' }} />
          그린 수강생에게 공개해도 된다는 동의를 받았습니다
        </label>
        <button disabled={!ready || busy} onClick={addPair} style={{ ...btn, padding: 14, fontSize: 15, background: ready ? 'var(--ac)' : 'var(--g1)', color: ready ? '#fff' : 'var(--tmu)', border: 'none' }}>{busy ? '올리는 중' : '페이지에 올리기'}</button>
      </div>

      {page.pairs.map(p => (
        <div key={p.id} className="p-card" style={{ padding: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[p.before, p.after].map((u, i) => <img key={i} src={u} alt={i ? '배운 뒤' : '첫 크로키'} style={{ width: '100%', aspectRatio: '3/4', objectFit: 'contain', background: '#fff', borderRadius: 8 }} />)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 13 }}>
            <span>{p.caption || '설명 없음'}</span>
            <button disabled={busy} onClick={() => removePair(p)} style={{ ...btn, color: '#c0392b' }}>지우기</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Pick({ label, onFile, disabled }) {
  return (
    <label style={{ ...btn, display: 'inline-block', textAlign: 'center', opacity: disabled ? 0.6 : 1 }}>{label}
      <input type="file" accept="image/*" disabled={disabled} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
    </label>
  )
}
