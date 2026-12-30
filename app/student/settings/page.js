'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import StudentNav from '../../../components/StudentNav'
import TeacherNav from '../../../components/TeacherNav'
import { NavIcon } from '../../../components/NavIcons'
import MoodIndicator from '../../../components/MoodIndicator'
import { THEMES, applyTheme, getSavedTheme, isValidTheme, themeUnlocked, themeUnlockLabel, themeSeasonLabel, themeSeasonEmoji, DEFAULT_THEME } from '../../../lib/theme'
import { FARM_CATS, getSavedFarmCat, saveFarmCatLocal, isValidFarmCat, getSavedHarvest, saveHarvestLocal, farmCatUnlocked, farmCatUnlockLabel, farmCatSeasonLabel } from '../../../lib/farmCats'
import { PIXEL_CATS_BY_UNLOCK, pixelCatImg, catUnlocked, catUnlockLabel, catSeasonLabel, getSavedProfileCat, saveProfileCatLocal, isValidPixelCat } from '../../../lib/pixelCats'
import { registerPush } from '../../../lib/pushNotify'
import LoadingCat from '../../../components/LoadingCat'
import GlassBg from '../../../components/GlassBg'
import SpaceBg from '../../../components/SpaceBg'
import { useFreshTheme, useSpaceTheme } from '../../../lib/useFreshTheme'
import CastleHero from '../../../components/castle/CastleHero'
import HomeModePicker from '../../../components/wax/HomeModePicker'
import { useCastleSkin } from '../../../lib/useCastleSkin'
import { CASTLE_SCENES, getSavedScene, saveSceneLocal, sceneUnlocked, sceneSelectable, longTermStudent } from '../../../lib/castleScenes'
import { MUSIC_CREDIT } from '../../../lib/sharedMusic'

export default function SettingsPage() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [name, setName] = useState('')
  const [themeKey, setThemeKey] = useState('ultra')
  const [moodStyle, setMoodStyle] = useState('cup')
  const [farmCat, setFarmCat] = useState('watering')
  const [profileCat, setProfileCat] = useState('09-cat')
  const [harvest, setHarvest] = useState(0)
  const [unlockAll, setUnlockAll] = useState(false) // 관리자가 해금해준 회원은 수확 조건 무시
  const [role, setRole] = useState('')
  const [attendCount, setAttendCount] = useState(0) // 작가: 회의 참석 수(해금 진행도) · 3D 배경: 출석한 수업 수
  const [longTerm, setLongTerm] = useState(false) // 첫 출석이 3개월 넘게 전 = 3D 배경 모두 열림
  const [sceneKey, setSceneKey] = useState('jelly')  // 3D 홈 배경(미리보기 대상만 — 테마 대신)
  const [pushOn, setPushOn] = useState(false)       // 이 기기 푸시 알림 허용 여부
  const [pushBusy, setPushBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  // 해금 진행도: 작가는 회의 참석 수, 수강생은 작물 수확 수를 쓴다.
  const isArtist = role === 'artist'
  const progress = isArtist ? attendCount : harvest
  const unit = isArtist ? '회의' : '수확'

  useEffect(() => {
    if ('Notification' in window) setPushOn(Notification.permission === 'granted')
    setThemeKey(getSavedTheme())
    setFarmCat(getSavedFarmCat())
    setProfileCat(getSavedProfileCat())
    setHarvest(getSavedHarvest())
    setSceneKey(getSavedScene())
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user || null
      setUser(u)
      if (u) {
        const r = u.user_metadata?.role || 'student'
        setRole(r)
        // 출석한 수 — 작가 = 참석한 회의(해금 진행도), 모두 = 3D 배경이 열리는 기준(4·8·12·16회)
        {
          const { data: bk } = await supabase.from('bookings').select('attended, status, class_date').eq('user_id', u.id)
          const att = (bk || []).filter(b => b.attended === true || b.status === 'attended')
          setAttendCount(att.length)
          setLongTerm(longTermStudent(att.map(b => b.class_date).filter(Boolean).sort()[0]))
        }
        const { data: profile } = await supabase.from('users').select('name').eq('id', u.id).single()
        setName(profile?.name || '')
        const { data: pref } = await supabase.from('user_prefs').select('*').eq('user_id', u.id).single()
        setMoodStyle(pref?.mood_style || 'cup')
        // 기기가 아직 테마 미선택(기본)일 때만 계정 테마 채택 — 기기 선택 우선(홈 하얘짐 방지와 동일 원칙)
        if (isValidTheme(pref?.theme) && getSavedTheme() === DEFAULT_THEME) { setThemeKey(pref.theme); applyTheme(pref.theme) }
        if (isValidFarmCat(pref?.farm_cat)) { setFarmCat(pref.farm_cat); saveFarmCatLocal(pref.farm_cat) }
        if (isValidPixelCat(pref?.profile_cat)) { setProfileCat(pref.profile_cat); saveProfileCatLocal(pref.profile_cat) }
        if (Number.isFinite(pref?.harvest_count) && pref.harvest_count >= 0) { setHarvest(pref.harvest_count); saveHarvestLocal(pref.harvest_count) }
        // 운영진(강사·관리자)은 해금 조건을 묻지 않는다 — 수확은 수강생의 진행도라
        // 강사에게 "당근 8개 모으면 테마가 열려요"는 말이 안 된다.
        setUnlockAll(pref?.unlock_all === true || r === 'teacher' || r === 'admin')
      }
      setLoading(false)
    })
  }, [])

  async function changeTheme(key) {
    if (!themeUnlocked(key, { harvest: progress, unlockAll })) return // 아직 해금 전
    setThemeKey(key)
    applyTheme(key)
    // user_prefs.theme 컬럼이 없으면 upsert만 실패하고 기기(localStorage) 저장은 유지됨
    if (user?.id) await supabase.from('user_prefs').upsert({ user_id: user.id, theme: key })
  }

  // 3D 홈 배경 — 출석 수로 열린 장면만, 만들어진 것만 고른다(user_prefs.castle_scene 컬럼이 없으면 기기 저장만)
  async function changeScene(key) {
    if (!sceneSelectable(key, { attended: attendCount, unlockAll: unlockAll || longTerm })) return
    setSceneKey(key)
    saveSceneLocal(key)
    if (user?.id) supabase.from('user_prefs').upsert({ user_id: user.id, castle_scene: key }).then(() => {}, () => {})
  }

  async function changeMood(style) {
    setMoodStyle(style)
    if (user?.id) await supabase.from('user_prefs').upsert({ user_id: user.id, mood_style: style })
  }

  async function changeFarmCat(key) {
    if (!farmCatUnlocked(key, { harvest: progress, unlockAll })) return // 아직 해금 전
    setFarmCat(key)
    saveFarmCatLocal(key)
    // user_prefs.farm_cat 컬럼이 없으면 upsert만 실패하고 기기(localStorage) 저장은 유지됨
    if (user?.id) await supabase.from('user_prefs').upsert({ user_id: user.id, farm_cat: key })
  }

  // 출석·예약 소식 휴대폰 푸시 켜기 — 이 기기의 구독을 서버에 등록
  async function enablePush() {
    if (!user?.id || pushBusy) return
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      alert('이 브라우저는 알림을 지원하지 않아요.\n아이폰은 사파리 공유 → "홈 화면에 추가"한 앱에서 켤 수 있어요.')
      return
    }
    setPushBusy(true)
    try {
      const ok = await registerPush(user.id)
      if (ok) { setPushOn(true); alert('알림이 켜졌어요! 출석·예약 소식을 보내드릴게요 🐾') }
      else alert('알림 허용을 눌러주세요.')
    } catch {
      alert('알림 설정에 실패했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setPushBusy(false)
    }
  }

  async function changeProfileCat(key) {
    if (!catUnlocked(key, { harvest: progress, unlockAll })) return // 아직 해금 전
    setProfileCat(key)
    saveProfileCatLocal(key)
    if (user?.id) await supabase.from('user_prefs').upsert({ user_id: user.id, profile_cat: key })
  }

  const fresh = useFreshTheme()
  const space = useSpaceTheme()
  const castle = useCastleSkin()

  if (loading) return <LoadingCat />

  return (
    <>
      {fresh && <GlassBg />}
      {space && <SpaceBg />}
      <CastleHero title="Settings" />
      <div className="p-header">
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <NavIcon name="user" color="var(--ac)" size={20} />
          <span className="p-title">개인 설정</span>
        </div>
      </div>

      <div className="castle-sheet" style={{ background: (fresh || space) ? 'transparent' : '#fff', padding:'8px 16px 90px' }}>

        {user ? (
          <div className="p-card" style={{ padding:'14px 16px', display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
            <div style={{ width:44, height:44, borderRadius:'50%', background:'var(--acBg)', border:'1.5px solid var(--ac)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, overflow:'hidden' }}>
              <img src={pixelCatImg(profileCat)} alt="프로필" width={34} height={34} style={{ imageRendering:'pixelated', display:'block' }} />
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:14, fontWeight:800, color:'var(--td)' }}>{name || (isArtist ? '작가' : '수강생')}</div>
              <div style={{ fontSize:11, color:'var(--tmu)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user.email}</div>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--acTx)', marginTop:3 }}>
                {isArtist
                  ? `🖼️ 회의 참석 ${attendCount}회 · ${(FARM_CATS.find(c => c.key === farmCat) || FARM_CATS[0]).cropName} 재배 중`
                  : `🌾 수확한 작물 ${harvest}개 · ${(FARM_CATS.find(c => c.key === farmCat) || FARM_CATS[0]).cropName} 재배 중`}
              </div>
            </div>
            <button onClick={()=>supabase.auth.signOut().then(()=>router.push('/login'))} className="p-chip p-chip--sm" style={{ borderColor:'var(--g2)', color:'var(--tm)', fontWeight:700, flexShrink:0 }}>로그아웃</button>
          </div>
        ) : (
          <div className="p-card" style={{ padding:'14px 16px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, marginBottom:16 }}>
            <div style={{ fontSize:13, fontWeight:700, color:'var(--td)' }}>로그인하면 설정이 계정에 저장돼요</div>
            <button onClick={()=>router.push('/login')} className="p-chip p-chip--sm" style={{ flexShrink:0 }}>로그인 / 가입</button>
          </div>
        )}

        {user && (
          <>
            <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>메인 화면</div>
            <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>홈 단추를 누르면 나오는 화면을 골라요 · 3D 배경(왁뿌·해변·우리 스튜디오…)은 3D 홈의 「장면」에서</div>
            <div style={{ marginBottom:20 }}><HomeModePicker /></div>
          </>
        )}

        {user && (
          <>
            <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>알림</div>
            <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>출석 확인·예약 소식을 휴대폰 알림으로 받아요 🔔</div>
            <div className="p-card" style={{ padding:'12px 14px', display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
              <NavIcon name="bell" color="var(--ac)" size={20} />
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:12.5, fontWeight:800, color:'var(--td)' }}>{pushOn ? '푸시 알림 켜짐' : '푸시 알림 꺼짐'}</div>
                <div style={{ fontSize:10, color:'var(--tmu)', marginTop:1 }}>
                  {pushOn ? '이 기기로 알림을 보내드려요' : '켜면 출석 확인 알림이 바로 와요'}
                </div>
              </div>
              <button onClick={enablePush} disabled={pushOn || pushBusy} className="p-chip p-chip--sm"
                style={pushOn ? { borderColor:'var(--g2)', color:'var(--tmu)', flexShrink:0 } : { flexShrink:0 }}>
                {pushOn ? '✓ 설정됨' : pushBusy ? '설정 중…' : '알림 켜기'}
              </button>
            </div>
          </>
        )}

        <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>프로필 사진</div>
        <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>
          {unlockAll ? '🎁 모든 냥이가 열려 있어요! 마음껏 골라보세요'
            : isArtist ? `회의에 참석할 때마다 새 얼굴이 열려요 🖼️ (지금 ${attendCount}회)`
            : `냥밭에서 작물을 수확하면 새 얼굴이 열려요 🥕 (지금 ${harvest}개)`}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:8, marginBottom:20 }}>
          {PIXEL_CATS_BY_UNLOCK.map(k => {
            const on = profileCat === k
            const locked = !catUnlocked(k, { harvest: progress, unlockAll })
            return (
              <div key={k} onClick={() => changeProfileCat(k)}
                style={{ cursor: locked ? 'default' : 'pointer', aspectRatio:'1', borderRadius:12, position:'relative', overflow:'hidden', background: on ? 'var(--acBg)' : 'var(--surf)', border: on ? '2px solid var(--ac)' : '1.5px solid var(--g2)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <img src={pixelCatImg(k)} alt={k} width={40} height={40}
                  style={{ imageRendering:'pixelated', display:'block', opacity: locked ? 0.25 : 1, filter: locked ? 'grayscale(1)' : 'none' }} />
                {locked && (
                  <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:1 }}>
                    <span style={{ fontSize:13 }}>🔒</span>
                    <span style={{ fontSize:8, fontWeight:800, color:'var(--tm)' }}>{catUnlockLabel(k, unit)}</span>
                  </div>
                )}
                {!locked && catSeasonLabel(k) && (
                  <span style={{ position:'absolute', top:2, right:2, fontSize:7.5, fontWeight:800, color:'#fff', background:'linear-gradient(135deg,#e35ba6,#b83a7c)', borderRadius:5, padding:'1px 4px', lineHeight:1.25 }}>무료</span>
                )}
              </div>
            )
          })}
        </div>

        {castle ? (<>
        {/* 3D 홈 배경 — 미리보기 대상은 테마 대신 이걸 고른다. 출석한 수업 4·8·12·16회마다 하나씩 열린다 */}
        <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>3D 배경</div>
        <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>
          {unlockAll ? '모든 배경이 열려 있어요' : longTerm ? '3개월 넘게 함께해 주셔서 모든 배경이 열렸어요' : `수업에 출석할 때마다 새 배경이 열려요 (지금 출석 ${attendCount}회 · 다닌 지 3개월이 넘으면 모두 열려요)`}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:20 }}>
          {CASTLE_SCENES.map(sc => {
            const on = sceneKey === sc.key
            const open = sceneUnlocked(sc.key, { attended: attendCount, unlockAll: unlockAll || longTerm })
            const can = open && sc.ready
            const left = Math.max(0, sc.unlock - attendCount)
            return (
              <button key={sc.key} type="button" onClick={() => changeScene(sc.key)} disabled={!can} aria-pressed={on}
                aria-label={can ? `${sc.name} 배경` : open ? `${sc.unlock}회 배경 · 준비 중` : `${sc.unlock}회 배경 · 출석 ${left}회 더`}
                style={{ textAlign:'left', padding:0, cursor: can ? 'pointer' : 'default', borderRadius:18, overflow:'hidden', fontFamily:'inherit',
                  background:'rgba(255,255,255,0.88)', border: on ? '2px solid #2b2433' : '1px solid #fff', boxShadow: on ? '0 8px 20px rgba(43,36,51,0.22)' : '0 6px 16px rgba(60,45,80,0.08)' }}>
                <div style={{ height:92, position:'relative', background: sc.thumb ? `#ece4d6 url(${sc.thumb}) ${sc.thumbPos || 'center / cover'} no-repeat` : 'linear-gradient(135deg, #eee8fd, #fde3ec 55%, #e6effd)' }}>
                  {!sc.thumb && (
                    <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#574d63" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        {open ? <><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" /></>
                              : <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>}
                      </svg>
                    </div>
                  )}
                  {on && <span style={{ position:'absolute', top:7, right:7, fontSize:10, fontWeight:700, color:'#fff', background:'#2b2433', borderRadius:999, padding:'3px 8px' }}>사용 중</span>}
                  {!sc.unlock ? null : <span style={{ position:'absolute', top:7, left:7, fontSize:10, fontWeight:700, color:'#2b2433', background:'rgba(255,255,255,0.9)', borderRadius:999, padding:'3px 8px' }}>출석 {sc.unlock}회</span>}
                </div>
                <div style={{ padding:'9px 11px 10px', display:'flex', flexDirection:'column', gap:4 }}>
                  <span style={{ fontSize:12.5, fontWeight:700, color:'#2b2433' }}>{can ? sc.name : open ? '준비 중인 배경' : '잠긴 배경'}</span>
                  {can ? <span style={{ fontSize:10.5, color:'#6e6378' }}>{sc.desc}</span>
                    : open ? <span style={{ fontSize:10.5, color:'#6e6378' }}>열렸어요 · 곧 고를 수 있어요</span>
                    : (<>
                      <span style={{ fontSize:10.5, color:'#6e6378' }}>출석 {left}회 더 하면 열려요</span>
                      <span aria-hidden="true" style={{ height:4, borderRadius:999, background:'#ece8f1', overflow:'hidden' }}>
                        <span style={{ display:'block', height:'100%', width:`${Math.min(100, attendCount / sc.unlock * 100)}%`, background:'linear-gradient(90deg, #b7a0ef, #f39fbe)' }} />
                      </span>
                    </>)}
                </div>
              </button>
            )
          })}
        </div>
        </>) : (<>
        <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>테마 컬러</div>
        <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>
          {unlockAll ? '🎁 모든 테마가 열려 있어요!' : isArtist ? '회의에 참석할 때마다 새 테마가 열려요 🖼️' : '작물을 수확할 때마다 새 테마가 열려요 🥕'}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:20 }}>
          {THEMES.map(t => {
            const on = themeKey === t.key
            const locked = !themeUnlocked(t.key, { harvest: progress, unlockAll })
            return (
              <div key={t.key} onClick={() => changeTheme(t.key)}
                style={{ cursor: locked ? 'default' : 'pointer', display:'flex', alignItems:'center', gap:8, padding:'11px 12px', borderRadius:14, background: on ? 'var(--acBg)' : 'var(--surf)', border: on ? `2px solid ${t.a1}` : '1.5px solid var(--g2)' }}>
                <span style={{ width:16, height:16, borderRadius:'50%', background:t.a1, flexShrink:0, opacity: locked ? 0.3 : 1 }} />
                <span style={{ width:16, height:16, borderRadius:'50%', background:t.a2, marginLeft:-14, flexShrink:0, border:'2px solid #fff', opacity: locked ? 0.3 : 1 }} />
                {t.a3 && <span style={{ width:16, height:16, borderRadius:'50%', background:t.a3, marginLeft:-14, flexShrink:0, border:'2px solid #fff', opacity: locked ? 0.3 : 1 }} />}
                <span style={{ flex:1, minWidth:0, fontSize:12, fontWeight: on?800:600, color: on?'var(--acTx)':'var(--td)', opacity: locked ? 0.4 : 1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t.name}</span>
                {!locked && themeSeasonLabel(t.key) && (
                  <span style={{ marginLeft:'auto', fontSize:9, fontWeight:800, color:'var(--acTx)', background:'var(--acBg)', border:'1px solid rgb(var(--ac-rgb) / 0.35)', borderRadius:8, padding:'2px 7px', flexShrink:0, whiteSpace:'nowrap' }}>{themeSeasonEmoji(t.key)} {themeSeasonLabel(t.key)}</span>
                )}
                {locked && (
                  <span style={{ marginLeft:'auto', fontSize:9, fontWeight:800, color:'var(--tm)', flexShrink:0 }}>
                    🔒 {themeUnlockLabel(t.key, unit)}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        </>)}

        <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>수강권 무드</div>
        <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>잔여가 줄면 표정이 바뀌어요 🐾</div>
        <div style={{ display:'flex', gap:8, marginBottom:20 }}>
          {[['rocket','우주 로켓'],['orb','리퀴드 오브'],['cup','커피 유리컵'],['plant','식물']].map(([k, label]) => {
            const on = moodStyle === k
            return (
              <div key={k} onClick={() => changeMood(k)}
                style={{ flex:1, cursor:'pointer', background: on ? 'var(--acBg)' : 'var(--surf)', border: on ? '2px solid var(--ac)' : '1.5px solid var(--g2)', borderRadius:14, padding:'12px 4px 9px', display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
                <MoodIndicator ratio={0.7} style={k} size={48} />
                <span style={{ fontSize:10, fontWeight: on?800:700, color: on?'var(--acTx)':'var(--tmu)' }}>{label}</span>
              </div>
            )
          })}
        </div>

        <div style={{ fontSize:11, fontWeight:700, color:'var(--tmu)', marginBottom:2 }}>농부냥</div>
        <div style={{ fontSize:11, color:'var(--tmu)', marginBottom:10 }}>
          {unlockAll ? '냥밭을 돌봐줄 고양이 한 마리를 골라요 🎁 (모든 농부냥이 열려 있어요!)'
            : isArtist ? '냥밭을 돌봐줄 고양이 한 마리를 골라요 🖼️ (회의 12회 참석하면 농부 냥냥이가 열려요)'
            : '냥밭을 돌봐줄 고양이 한 마리를 골라요 🥕 (작물 12개 수확하면 농부 냥냥이가 열려요)'}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8, marginBottom:20 }}>
          {FARM_CATS.map(c => {
            const on = farmCat === c.key
            const locked = !farmCatUnlocked(c.key, { harvest: progress, unlockAll })
            return (
              <div key={c.key} onClick={() => changeFarmCat(c.key)}
                style={{ cursor: locked ? 'default' : 'pointer', position:'relative', overflow:'hidden', background: on ? 'var(--acBg)' : 'var(--surf)', border: on ? '2px solid var(--ac)' : '1.5px solid var(--g2)', borderRadius:14, padding:'12px 4px 9px', display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
                <img src={c.img} alt={c.name} width={44} style={{ imageRendering:'pixelated', display:'block', opacity: locked ? 0.25 : 1, filter: locked ? 'grayscale(1)' : 'none' }} />
                <span style={{ fontSize:10, fontWeight: on?800:700, color: on?'var(--acTx)':'var(--td)', opacity: locked ? 0.4 : 1 }}>{c.name}</span>
                <span style={{ fontSize:9, color:'var(--tmu)', opacity: locked ? 0.4 : 1 }}>{c.desc}</span>
                {locked && (
                  <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:2, background:'rgba(255,255,255,0.35)' }}>
                    <span style={{ fontSize:15 }}>🔒</span>
                    <span style={{ fontSize:9, fontWeight:800, color:'var(--tm)' }}>{farmCatUnlockLabel(c.key, unit)}</span>
                  </div>
                )}
                {!locked && farmCatSeasonLabel(c.key) && (
                  <span style={{ position:'absolute', top:2, right:2, fontSize:7.5, fontWeight:800, color:'#fff', background:'linear-gradient(135deg,#e35ba6,#b83a7c)', borderRadius:5, padding:'1px 4px', lineHeight:1.25 }}>무료</span>
                )}
              </div>
            )
          })}
        </div>
        {/* 배경음악 출처(CC BY 4.0) — 늘 볼 수 있는 자리 */}
        <p style={{ margin:'18px 0 0', textAlign:'center', fontSize:10, color:'var(--tmu)', lineHeight:1.6 }}>
          배경음악 “{MUSIC_CREDIT.title}” {MUSIC_CREDIT.by} · <a href={MUSIC_CREDIT.licenseUrl} target="_blank" rel="noreferrer" style={{ color:'inherit' }}>{MUSIC_CREDIT.license}</a>
        </p>
      </div>

      {(role) === 'teacher'
        ? <TeacherNav active="settings" />
        : <StudentNav active="settings" role={role || undefined} />}
    </>
  )
}
