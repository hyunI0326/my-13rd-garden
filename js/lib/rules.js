// 미션 규칙 판정. 순수 함수만 둔다 (DOM·fetch 없음) → tests/에서 그대로 테스트.
// 입력 v는 data/varieties.json의 품종 객체:
//   { colorGroup, lineage, lineageStatus: 'ok'|'conflict'|'missing', country, ... }
//
// 상태값: 'pass' 통과 · 'fail' 실패 · 'check' 계통 기록 확인 필요 · 'incomplete' 아직 3종 전

import { MAX_PICKS } from './constants.js';

export const RULE_LABELS = {
  color: '꽃색 묶음이 서로 다른 3종',
  lineage: '계통이 서로 다른 3종',
};

export const BADGES = [
  {
    id: 'korea',
    label: '국산장미 지킴이',
    desc: '한국에서 육성한 장미를 1종 이상 골랐어요',
    test: (vs) => vs.some((v) => v.country === '한국'),
    needsFull: false,
  },
  {
    id: 'world',
    label: '세계 여행 화단',
    desc: '육성국이 서로 다른 3개국이에요',
    test: (vs) => vs.length === MAX_PICKS && new Set(vs.map((v) => v.country)).size === MAX_PICKS,
    needsFull: true,
  },
];

/** 같은 값이 2번 이상 나온 값 목록 */
function duplicates(values) {
  const seen = new Map();
  values.forEach((x) => seen.set(x, (seen.get(x) || 0) + 1));
  return [...seen].filter(([, n]) => n > 1).map(([x]) => x);
}

export function judgeColor(vs) {
  const dup = duplicates(vs.map((v) => v.colorGroup));
  if (dup.length) return { status: 'fail', duplicates: dup };
  if (vs.length < MAX_PICKS) return { status: 'incomplete', duplicates: [] };
  return { status: 'pass', duplicates: [] };
}

/**
 * 계통 기록이 엇갈리거나(conflict) 없는(missing) 품종은 자동 판정에서 뺀다.
 * - 나머지끼리 계통이 겹치면 fail
 * - 겹치지 않지만 빠진 품종이 있으면 check (사람이 확인)
 * - 모두 기록이 있고 서로 다르면 pass
 * ※ 'check'를 통과로 볼지는 11/21 팀 회의에서 정한다 → CHECK_COUNTS_AS_PASS
 */
export const CHECK_COUNTS_AS_PASS = false;

export function judgeLineage(vs) {
  const judgeable = vs.filter((v) => v.lineageStatus === 'ok');
  const excluded = vs.filter((v) => v.lineageStatus !== 'ok');
  const dup = duplicates(judgeable.map((v) => v.lineage));
  if (dup.length) return { status: 'fail', duplicates: dup, excluded };
  if (vs.length < MAX_PICKS) return { status: 'incomplete', duplicates: [], excluded };
  if (excluded.length) return { status: 'check', duplicates: [], excluded };
  return { status: 'pass', duplicates: [], excluded };
}

/**
 * @returns {{
 *   complete: boolean,
 *   overall: 'success'|'check'|'fail'|'incomplete',
 *   color: object, lineage: object,
 *   badges: {id,label,desc,earned}[]
 * }}
 */
export function judge(vs) {
  const color = judgeColor(vs);
  const lineage = judgeLineage(vs);
  const complete = vs.length === MAX_PICKS;

  let overall;
  if (color.status === 'fail' || lineage.status === 'fail') overall = 'fail';
  else if (!complete) overall = 'incomplete';
  else if (lineage.status === 'check') overall = CHECK_COUNTS_AS_PASS ? 'success' : 'check';
  else overall = 'success';

  const badges = BADGES.map(({ id, label, desc, test }) => ({ id, label, desc, earned: test(vs) }));
  return { complete, overall, color, lineage, badges };
}
