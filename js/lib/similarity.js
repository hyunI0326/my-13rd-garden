// 닮은 화단 비교. 꽃색·계통·육성국 세 가지 분포를 각각 코사인 유사도로 재고 평균낸다.
// 계통 기록이 없는 품종은 계통 분포에서만 빠진다. 순수 함수.

const BLOCKS = ['colors', 'lineages', 'countries'];

function count(values) {
  const out = {};
  values.filter(Boolean).forEach((x) => { out[x] = (out[x] || 0) + 1; });
  return out;
}

export function profileFromVarieties(vs) {
  return {
    colors: count(vs.map((v) => v.colorGroup)),
    lineages: count(vs.map((v) => (v.lineageStatus === 'ok' ? v.lineage : null))),
    countries: count(vs.map((v) => v.country)),
  };
}

export function profileFromGarden(g) {
  const { 미기재, ...lineages } = g.lineages; // eslint-disable-line no-unused-vars
  return { colors: g.colors, lineages, countries: g.countries };
}

export function cosine(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0; let na = 0; let nb = 0;
  keys.forEach((k) => {
    const x = a[k] || 0; const y = b[k] || 0;
    dot += x * y; na += x * x; nb += y * y;
  });
  if (!na || !nb) return null; // 비교할 값이 없으면 이 항목은 평균에서 뺀다
  return dot / Math.sqrt(na * nb);
}

export function similarity(p, q) {
  const parts = {};
  BLOCKS.forEach((b) => { parts[b] = cosine(p[b], q[b]); });
  const valid = Object.values(parts).filter((x) => x !== null);
  const score = valid.length ? valid.reduce((s, x) => s + x, 0) / valid.length : 0;
  return { score, parts };
}

/** 12개 화단을 닮은 순서로. [{ garden, score(0~1), parts }] */
export function rankGardens(vs, gardens) {
  if (!vs.length) return [];
  const mine = profileFromVarieties(vs);
  return gardens
    .map((g) => ({ garden: g, ...similarity(mine, profileFromGarden(g)) }))
    .sort((a, b) => b.score - a.score || a.garden.code.localeCompare(b.garden.code));
}

export const toPercent = (score) => Math.round(score * 100);
