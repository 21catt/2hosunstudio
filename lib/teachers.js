// 강사진 소개 — 메인의 「강사 소개」 카드(components/TeacherIntro)가 읽는다.
// 강사를 더할 때: 이 배열에 한 사람을 더하고 사진·작품을 public/teachers/<key>/ 에 넣는다(작품 w·h = 그림 픽셀 크기).
export const TEACHERS = [
  {
    key: 'yang', name: '양승민', role: '대표강사', photo: '/teachers/yang/yang.jpg',
    career: ['청강문화산업대학교 웹툰스쿨 출강', '상업 일러스트레이터 및 강사 경력 13년', '기초 드로잉 · 인체 드로잉 · 유화 · 인물화'],
    classes: [
      { name: '기초 드로잉', line: '형태를 면과 덩어리로 읽는 관찰 훈련' },
      { name: '명암의 이해', line: '빛과 그림자, 명도의 순서를 세우기' },
      { name: '기초 색채', line: '명도를 기준으로 채도와 색상을 설계' },
      { name: '인체 드로잉', line: '구조와 리듬, 무게의 흐름으로 보는 몸' },
      { name: '인물화', line: '골격에서 인상까지, 한 사람을 관찰하기' },
    ],
    note: '모든 수업은 소수 정원, 최대 5인',
    works: [
      { src: '/teachers/yang/gray.jpg', title: '그레이 — 하기나해 앨범 커버', w: 1039, h: 1158 },
      { src: '/teachers/yang/redvelvet.jpg', title: '레드벨벳 5번째 공연 포스터 아트웍', w: 1039, h: 1158 },
      { src: '/teachers/yang/jonghyun.jpg', title: '샤이니 종현 소품집 2P 표지 · 속지', w: 1039, h: 1158 },
      { src: '/teachers/yang/loco.jpg', title: '로꼬 — 남아있어 앨범 커버', w: 1039, h: 1156 },
      { src: '/teachers/yang/ssg.jpg', title: 'SSG — 옥외 광고', w: 1039, h: 866 },
      { src: '/teachers/yang/portrait.jpg', title: '개인 작품', w: 1039, h: 1159 },
      { src: '/teachers/yang/camera.jpg', title: '개인 작품', w: 1039, h: 1158 },
      { src: '/teachers/yang/ink.jpg', title: '개인 작품', w: 1037, h: 1156 },
    ],
  },
  {
    key: 'park', name: '박채연', role: '조소강사', photo: '/teachers/park/park.jpg',
    career: ['국민대학교 미술학부 입체미술전공 학사', '국민대학교 미술학과 입체미술전공 석사수료', '단체전 — 2025 사적인 여름, 공간썬더, 서울', '아트페어 — 2024 국제조각페스타 청년작가특별전, 서울'],
    classes: [
      { name: '두상 조형', line: '흙으로 얼굴의 덩어리를 세우고 면과 부피, 무게를 손으로 익혀 가는 수업. 앞과 옆이 하나의 형태로 이어지는 감각을 배웁니다.' },
    ],
    note: '4주 · 4회 · 회당 3시간 · 260,000원 · 소수 정원 최대 5인',
    works: [
      { src: '/teachers/park/person.jpg', title: '평범한 사람, 2026', w: 1035, h: 1156 },
      { src: '/teachers/park/turtle1.jpg', title: '거북이, 2026', w: 1035, h: 1156 },
      { src: '/teachers/park/turtle2.jpg', title: '거북이', w: 1035, h: 1156 },
      { src: '/teachers/park/mother.jpg', title: '아기를 안고 있는 엄마 돌, 2026', w: 1035, h: 1156 },
      { src: '/teachers/park/grass.jpg', title: '돌풀, 2026', w: 1035, h: 1156 },
    ],
  },
  {
    key: 'lim', name: '임정아', role: '페인팅강사', photo: '/teachers/lim/lim.jpg',
    career: ['유화 · 페인팅', 'JW 메리어트 동대문 스퀘어 서울 아트 협업 작가', '아모레퍼시픽 NEW BEAUTY 캠페인 초상화', '버드와이저 x 태양 한정판 캔 아트워크', 'KBS 〈노머니 노아트〉 출연'],
    classes: [],
    works: [
      { src: '/teachers/lim/w1.jpg', title: '', w: 1041, h: 1091 },
      { src: '/teachers/lim/w2.jpg', title: '', w: 1041, h: 1158 },
      { src: '/teachers/lim/w3.jpg', title: '', w: 871, h: 1171 },
      { src: '/teachers/lim/w4.jpg', title: '', w: 929, h: 1147 },
      { src: '/teachers/lim/w5.jpg', title: '', w: 877, h: 1171 },
      { src: '/teachers/lim/w6.jpg', title: '', w: 911, h: 1159 },
    ],
  },
]
