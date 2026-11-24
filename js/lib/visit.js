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

// 사진 점수는 확률이 아니다. 기준에 못 미치거나 두 품종이 비슷하면 표찰로 확인한다.
export function photoResult(targetId, features, references) {
  if (!references.some((reference) => reference.id === targetId)) return { status: 'unavailable' };
  const ranked = references.flatMap(({ id, samples }) => {
    const scores = samples.filter((sample) => sample.embedding.length === features.length)
      .map((sample) => ({ sample, score: cosine(features, sample.embedding) }))
      .filter(({ score }) => Number.isFinite(score))
      .sort((a, b) => b.score - a.score);
    return scores.length ? [{ id, ...scores[0] }] : [];
  }).sort((a, b) => b.score - a.score);

  const [first, second] = ranked;
  if (!second || first.score < .72 || first.score - second.score < .06) return { status: 'uncertain' };
  return { status: first.id === targetId ? 'similar' : 'other', match: first };
}
