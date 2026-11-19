// 화면 전체에서 쓰는 고정값. 데이터(JSON)에 없는 표시용 정보만 둔다.

export const COLOR_GROUPS = [
  { id: '분홍', hex: '#f2a7c3' },
  { id: '빨강', hex: '#d1293d' },
  { id: '노랑', hex: '#f5d142' },
  { id: '주황', hex: '#f08a3c' },
  { id: '흰색', hex: '#fbf7ec' },
  { id: '보라', hex: '#9a74cf' },
  { id: '복색', hex: 'linear-gradient(135deg,#f2a7c3 0 33%,#f5d142 33% 66%,#d1293d 66%)' },
];
export const COLOR_HEX = Object.fromEntries(COLOR_GROUPS.map((c) => [c.id, c.hex]));

// 계통 설명은 올림픽공원 장미광장소개 원문 인용 (ksponco.or.kr/olympicpark/menu.es?mid=a20403010000)
export const LINEAGES = [
  { id: 'HT', name: '하이브리드 티', desc: '사철 피는 큰송이 장미군' },
  { id: 'AT', name: '앤티크', desc: '사철 피는 큰 송이 고전형, 향기가 좋고 겹이 많음' },
  { id: 'FL', name: '플로리분다', desc: '사철 피는 중간송이, 다화성' },
  { id: 'LA', name: '조경용', desc: '조경용, 사철 피는 덤불형, 내병·내한성' },
  { id: 'CL', name: '덩굴장미', desc: '2~3m 자라는 덩굴성' },
];
export const LINEAGE_BY_ID = Object.fromEntries(LINEAGES.map((l) => [l.id, l]));

export const COUNTRY_FLAG = {
  프랑스: '🇫🇷', 독일: '🇩🇪', 미국: '🇺🇸', 일본: '🇯🇵', 한국: '🇰🇷', 네덜란드: '🇳🇱', 영국: '🇬🇧',
};

export const MAX_PICKS = 3;

export const MODES = {
  photo: {
    label: '사진 모드',
    when: '8~9월 · 11~4월 · 교실',
    guide: '공원에서 제공하는 품종 사진을 보며 장미를 고릅니다.',
  },
  field: {
    label: '현장 모드',
    when: '5월 말~7월 · 10월',
    guide: '장미광장 길을 걸으며 직접 보고 고릅니다. 화단 안에 들어가거나 장미를 만지지 않아요.',
  },
};
