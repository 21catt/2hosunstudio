// 접속하면 뜨는 안내 팝업 — 기간이 지나면 저절로 사라진다.
//
// ⚠️ 여기 배열이 유일한 진실이다. 새 공지 = 항목 한 줄 추가.
//    id 는 "다시 보지 않기" 기억에 쓰이므로 한 번 정하면 바꾸지 않는다
//    (바꾸면 이미 닫은 사람에게 다시 뜬다).
// from·until 은 **표시 기간**(YYYY-MM-DD, until 당일까지 포함).
//   action = 확인 대신 보이는 단추({ label, labelNew }) — 화면이 할 일을 넘겨줄 때만 보인다(NoticePopup onAction).
//            labelNew 는 아직 수업 신청 전인 가입자에게 보이는 글.
//   model  = 그림 대신 나오는 3D 캐릭터('sheep') · palette = 이 공지만의 색({ card, border, ink, sub, button, buttonText, mute })
//   music  = 팝업이 떠 있는 동안 흐르는 곡({ src, title, by, license, licenseUrl }) — 배경음악은 그동안 쉰다. 출처는 팝업에 적힌다
//   once   = 한 번 보면 끝(어떻게 닫든 다시 안 뜬다). 휴무 안내처럼 여러 번 봐야 하는 것엔 쓰지 않는다.
export const POPUP_NOTICES = [
  {
    id: 'newyear-2027-greeting',
    emoji: '🌅',
    model: 'sheep',                  // 3D 양이 나와서 인사한다(components/NewYearSheep) — 못 그리는 기기는 아래 그림
    image: '/farm/cat-bucket.png',
    imageAlt: '농부 냥냥이',
    title: '2027년 새해 인사',
    // 양 그림의 색 — 크림빛 바탕 · 눈처럼 짙은 글씨와 단추
    palette: { card: '#fbf8f3', border: 'rgba(222,208,190,0.9)', ink: '#3b3632', sub: '#766c63', button: '#2f2b28', buttonText: '#fdf9f3', mute: '#a59a8e' },
    lines: [
      '새해 복 많이 받으세요.',
      '',
      '지난 한 해, 같은 자리에서',
      '함께 그려 주셔서 고맙습니다.',
      '',
      '2027년에도 천천히, 오래',
      '그려 나가면 좋겠습니다.',
      '',
      '올해 첫 그림, 화실에서 함께해요.',
    ],
    // 팝업이 떠 있는 동안 흐르는 곡(기타·하프·플루트) — CC BY 4.0 이라 출처를 팝업 아래에 적는다(원본 mp3 를 AAC 로 줄인 것)
    music: { src: '/newyear/morning.m4a', title: 'Morning', by: 'Kevin MacLeod (incompetech.com)', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
    action: { label: '1월 수업 보기', labelNew: '첫 수업 골라 보기' },
    once: true,
    from: '2026-12-30',   // 사용자 지시 — 새해 전부터 바로 보이게
    until: '2027-01-14',
  },
  {
    // ⚠️ id 를 바꾸면 이미 "다시 보지 않기"를 누른 사람에게도 다시 뜬다.
    //    이번엔 그게 의도다 — 휴무 안내가 아니라 인사를 새로 전하는 것이라 모두가 봐야 한다.
    id: 'chuseok-2026-greeting',
    emoji: '🌕',
    image: '/farm/cat-bucket.png',   // 농부 냥냥이가 나와서 인사한다
    imageAlt: '농부 냥냥이',
    title: '농부 냥냥이의 추석 인사',
    lines: [
      '올해도 여러분과 함께 그리고, 보고,',
      '이야기 나누며 지냈습니다.',
      '',
      '이렇게 같은 자리에서 무언가를',
      '계속 들여다볼 수 있다는 것이,',
      '당연히 주어지는 시간은 아니라는 걸',
      '요즘 자주 생각하게 됩니다.',
      '',
      '늘 감사합니다.',
      '',
      '풍성한 한가위 보내시고,',
      '다음 수업에서 뵙겠습니다.',
    ],
    closing: '9월 24일(목)~26일(토) 추석 연휴 휴무\n27일(일)부터 평소대로 진행합니다 🌾',
    from: '2026-09-10',
    until: '2026-09-26',
  },
]

// 오늘 띄울 공지 하나(여러 개면 먼저 끝나는 것부터). 없으면 null.
export function activePopupNotice(todayStr, list = POPUP_NOTICES) {
  const live = (list || []).filter(n => n.from <= todayStr && todayStr <= n.until)
  if (live.length === 0) return null
  return live.slice().sort((a, b) => a.until.localeCompare(b.until))[0]
}

// "다시 보지 않기" 기억 — 기기별(localStorage). 문서·계정과 무관.
export const noticeHideKey = id => `2hs_notice_hide_${id}`

export function noticeDismissed(id) {
  try { return localStorage.getItem(noticeHideKey(id)) === '1' } catch { return false }
}

export function dismissNotice(id) {
  try { localStorage.setItem(noticeHideKey(id), '1') } catch {}
}
