import { cosine } from './similarity.js';

/** 고른 장미를 모두 볼 수 있는 최소 등록 화단 조합. 같은 수면 화단 코드순. */
export function planVisit(varieties) {
  const unlisted = varieties.filter((v) => !v.gardens.length);
  let plans = [[]];
  const gardens = new Map();
  for (const variety of varieties) {
    if (!variety.gardens.length) continue;
    for (const garden of variety.gardens) gardens.set(garden.code, garden);
    plans = plans.flatMap((plan) => variety.gardens.map(({ code }) => [...new Set([...plan, code])].sort()));
  }
  const [codes] = plans.sort((a, b) => a.length - b.length || a.join().localeCompare(b.join()));
  const stops = codes.map((code) => ({
    code,
    god: gardens.get(code).god,
    varieties: varieties.filter((v) => v.gardens.some((g) => g.code === code)),
  }));
  return { stops, unlisted };
}

// 선택 품종이 충분히 가깝고 두 번째 후보와 구분될 때 일치로 판정한다.
export function photoResult(targetId, features, references) {
  if (!references.some(({ id }) => id === targetId)) return 'unavailable';
  const ranked = references.map(({ id, samples }) => ({
    id,
    score: Math.max(...samples.filter(({ embedding }) => embedding.length === features.length)
      .map(({ embedding }) => cosine(features, embedding) ?? -Infinity)),
  })).filter(({ score }) => Number.isFinite(score)).sort((a, b) => b.score - a.score);

  const [first, second] = ranked;
  if (!second || first.score < .72 || first.score - second.score < .06) return 'mismatch';
  return first.id === targetId ? 'match' : 'mismatch';
}
