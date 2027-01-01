// 행사 사진 — 메인의 「행사 사진」 카드(components/ClassPhotos 의 EventPhotos)가 읽는다. 강사진 소개 카드 바로 밑.
// 사진을 더할 때: public/event-photos/ 에 넣고 이 배열에 한 줄(w·h = 그림 픽셀 크기). 비어 있으면 카드가 나오지 않는다.
// 소개 글(EVENT_INFO) = 사진 위에 보이는 행사 이름과 한 줄 설명(2027-01-01 사용자 제공 문구).
export const EVENT_INFO = {
  title: '사적인 여름',
  when: '2025 · 단체 전시',
  text: '김애란 작가님의 소설 『바깥은 여름』을 스튜디오 작가진과 수강생분들이 함께 읽고 작품으로 풀어낸 단체 전시입니다.',
}
export const EVENT_PHOTOS = [
  { src: '/event-photos/01.jpg', w: 1200, h: 900 },
  { src: '/event-photos/02.jpg', w: 900, h: 1200 },
  { src: '/event-photos/03.jpg', w: 1200, h: 900 },
  { src: '/event-photos/04.jpg', w: 900, h: 1200 },
  { src: '/event-photos/05.jpg', w: 900, h: 1200 },
  { src: '/event-photos/06.jpg', w: 1200, h: 900 },
  { src: '/event-photos/07.jpg', w: 900, h: 1200 },
  { src: '/event-photos/08.jpg', w: 675, h: 1200 },
  { src: '/event-photos/09.jpg', w: 900, h: 1200 },
  { src: '/event-photos/10.jpg', w: 900, h: 1200 },
  { src: '/event-photos/11.jpg', w: 900, h: 1200 },
  { src: '/event-photos/12.jpg', w: 900, h: 1200 },
  { src: '/event-photos/13.jpg', w: 900, h: 1200 },
  { src: '/event-photos/14.jpg', w: 675, h: 1200 },
  { src: '/event-photos/15.jpg', w: 900, h: 1200 },
  { src: '/event-photos/16.jpg', w: 802, h: 1200 },
  { src: '/event-photos/17.jpg', w: 1200, h: 802 },
  { src: '/event-photos/18.jpg', w: 1200, h: 802 },
  { src: '/event-photos/19.jpg', w: 900, h: 1200 },
  { src: '/event-photos/20.jpg', w: 900, h: 1200 },
]
