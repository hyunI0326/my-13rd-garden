// 판정·유사도 로직 테스트. 픽스처는 data/varieties.json의 실제 품종 값을 옮겨 적었다.
import { test, eq, ok } from './harness.js';
import { judge } from '../js/lib/rules.js';
import { cultivarVerdict } from '../js/lib/photo-classifier.js';
import { planVisit, photoResult } from '../js/lib/visit.js';
import { gardenCover } from '../js/pages/gardens.js';
import { rankGardens, cosine, profileFromVarieties } from '../js/lib/similarity.js';

const V = (nameKo, lineage, lineageStatus, colorGroup, country) => ({ nameKo, lineage, lineageStatus, colorGroup, country });
const 아이스버그 = V('아이스버그', 'FL', 'ok', '흰색', '독일');
const 그라프레너트 = V('그라프 레너트', 'HT', 'ok', '빨강', '프랑스');
const 라벤더드림 = V('라벤더 드림', 'CL', 'ok', '보라', '네덜란드');
const 블루라이트 = V('블루 라이트', 'HT', 'ok', '보라', '일본');
const 스노우콘 = V('스노우 콘', 'LA', 'ok', '흰색', '미국');
const 진선미 = V('진선미', 'HT', 'ok', '노랑', '한국');
const 열정 = V('열정', null, 'missing', '빨강', '한국');
const 찰스톤 = V('찰스톤', null, 'conflict', '복색', '프랑스');
const 녹아웃 = V('녹아웃', 'FL', 'ok', '분홍', '프랑스');

test('기본 규칙 둘 다 통과 + 세계 여행 배지', () => {
  const r = judge([아이스버그, 그라프레너트, 라벤더드림]);
  eq(r.overall, 'success');
  eq(r.badges.find((b) => b.id === 'world').earned, true);
  eq(r.badges.find((b) => b.id === 'korea').earned, false);
});

test('꽃색이 겹치면 실패하고 겹친 묶음을 알려 준다', () => {
  const r = judge([아이스버그, 스노우콘, 그라프레너트]);
  eq(r.color.status, 'fail');
  eq(r.color.duplicates, ['흰색']);
  eq(r.overall, 'fail');
});

test('계통이 겹치면 실패', () => {
  const r = judge([그라프레너트, 블루라이트, 아이스버그]);
  eq(r.lineage.status, 'fail');
  eq(r.lineage.duplicates, ['HT']);
});

test('2종만 골라도 겹침은 바로 알려 준다', () => {
  eq(judge([아이스버그, 스노우콘]).color.status, 'fail');
  eq(judge([아이스버그, 그라프레너트]).overall, 'incomplete');
});

test('계통 미기재·불일치 품종은 계통 판정에서 빠지고 check', () => {
  const r = judge([열정, 아이스버그, 찰스톤]);
  eq(r.lineage.status, 'check');
  eq(r.lineage.excluded.map((v) => v.nameKo), ['열정', '찰스톤']);
  eq(r.overall, 'check');
});

test('빠진 품종이 있어도 나머지끼리 겹치면 fail', () => {
  const r = judge([열정, 아이스버그, 녹아웃]);
  eq(r.lineage.status, 'fail');
  eq(r.lineage.duplicates, ['FL']);
});

test('국산장미 지킴이는 1종만 골라도 받는다', () => {
  eq(judge([진선미]).badges.find((b) => b.id === 'korea').earned, true);
});

test('세계 여행: 같은 나라가 둘이면 못 받는다', () => {
  const r = judge([그라프레너트, 찰스톤, 아이스버그]);
  eq(r.badges.find((b) => b.id === 'world').earned, false);
});

test('코사인: 같은 분포 1, 겹침 없으면 0, 빈 값은 null', () => {
  eq(cosine({ a: 2, b: 1 }, { a: 4, b: 2 }).toFixed(6), '1.000000');
  eq(cosine({ a: 1 }, { b: 1 }), 0);
  eq(cosine({}, { a: 1 }), null);
});

test('계통 기록이 없는 품종은 계통 분포에서만 빠진다', () => {
  const p = profileFromVarieties([열정, 아이스버그]);
  eq(p.lineages, { FL: 1 });
  eq(p.colors, { 빨강: 1, 흰색: 1 });
});

test('LA 덤불형만 고르면 LA만 있는 제우스 화단이 위쪽', () => {
  const gardens = [
    { code: 'C01', god: '제우스', colors: { 흰색: 3, 빨강: 3 }, lineages: { LA: 6 }, countries: { 미국: 3, 프랑스: 3 } },
    { code: 'C12', god: '아프로디테', colors: { 분홍: 5 }, lineages: { CL: 4, 미기재: 1 }, countries: { 한국: 5 } },
  ];
  const ranked = rankGardens([스노우콘, V('레드 메이딜란드', 'LA', 'ok', '빨강', '프랑스')], gardens);
  eq(ranked[0].garden.code, 'C01');
  ok(ranked[0].score > ranked[1].score);
});

test('팀원 검토 조합: 칵테일 + 골드리프 + 조지베스트는 통과', () => {
  const r = judge([
    V('칵테일', 'CL', 'ok', '복색', '프랑스'),
    V('골드리프', 'FL', 'ok', '노랑', '독일'),
    V('조지베스트', 'LA', 'ok', '빨강', '영국'),
  ]);
  eq(r.overall, 'success');
  eq(r.badges.find((b) => b.id === 'world').earned, true);
});

test('여러 품종의 등록 화단이 겹치면 가장 적게 방문하는 조합을 고른다', () => {
  const pick = (id, ...codes) => ({ id, gardens: codes.map((code) => ({ code, god: code })) });
  const a = pick('a', 'C01', 'C04');
  const b = pick('b', 'C02', 'C04');
  const c = pick('c', 'C02', 'C05');
  const plan = planVisit([a, b, c, pick('missing')]);
  eq(plan.stops.map(({ code, varieties }) => [code, varieties.map((v) => v.id)]), [
    ['C01', ['a']], ['C02', ['b', 'c']],
  ]);
  eq(plan.unlisted.map((v) => v.id), ['missing']);
  eq(planVisit([]), { stops: [], unlisted: [] });
  eq(planVisit([a, b]).stops.map((g) => g.code), ['C04']);
});

test('사진을 선택한 품종과 비교해 일치 여부만 반환한다', () => {
  const references = [
    { id: 'a', samples: [{ embedding: [1, 0, 0] }] },
    { id: 'b', samples: [{ embedding: [0, 1, 0] }, { embedding: [0, .9, .1] }] },
  ];
  eq(photoResult('a', [1, 0, 0], references), 'match');
  eq(photoResult('b', [0, 1, 0], references), 'match');
  eq(photoResult('a', [0, .9, .1], references), 'mismatch');
  eq(photoResult('a', [1, 1, 0], references), 'mismatch');
  eq(photoResult('a', [0, 0, 1], references), 'mismatch');
  eq(photoResult('a', [1], references), 'mismatch');
  eq(photoResult('c', [1, 0, 0], references), 'unavailable');
});

test('실험 분류기는 선택 품종이 1위이고 기준을 통과할 때만 일치로 판정한다', () => {
  const classifier = {
    labels: ['a', 'b'], dimension: 2, weights: [[1, 0], [0, 1]], bias: [0, 0],
    minScore: .8, minMargin: .15,
  };
  eq(cultivarVerdict('a', new Float32Array([2, 0]), classifier), 'match');
  eq(cultivarVerdict('b', [2, 0], classifier), 'mismatch');
  eq(cultivarVerdict('a', [1, 1], classifier), 'mismatch');
  eq(cultivarVerdict('c', [2, 0], classifier), 'unavailable');
});

test('화단 사진은 등록된 품종 중 사진이 있는 대표 꽃색 품종을 고른다', () => {
  const g = { colors: { 분홍: 4, 빨강: 2 }, varietyIds: ['old', 'noPhoto', 'shared', 'red', 'pink'] };
  const byId = new Map([
    ['noPhoto', { colorGroup: '분홍', gardens: [{}] }],
    ['shared', { id: 'shared', photo: 'shared.jpg', colorGroup: '분홍', gardens: [{}, {}] }],
    ['red', { id: 'red', photo: 'red.jpg', colorGroup: '빨강', gardens: [{}] }],
    ['pink', { id: 'pink', photo: 'pink.jpg', colorGroup: '분홍', gardens: [{}] }],
  ]);
  eq(gardenCover(g, byId).id, 'pink');
  eq(gardenCover({ ...g, varietyIds: ['old', 'noPhoto', 'shared'] }, byId).id, 'shared');
  eq(gardenCover({ ...g, varietyIds: ['old', 'noPhoto'] }, byId), undefined);
});
