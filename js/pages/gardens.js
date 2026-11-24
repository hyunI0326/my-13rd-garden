// 화단에 등록된 장미 사진과 꽃색·계통·육성국 구성을 카드에 담는다.
import { h, pageHeader, photo, swatch } from '../ui.js';
import { COLOR_GROUPS, LINEAGES } from '../lib/constants.js';

export const title = '12개 화단 둘러보기';

// 막대 안 숫자 색: 밝은 색 위에는 진한 글자
const DARK_TEXT = new Set(['분홍', '노랑', '주황', '흰색', '복색']);
// 막대 칸이 이 비율보다 좁으면 숫자를 빼고 툴팁으로만 보여 준다
const MIN_LABEL_SHARE = 0.06;

const sorted = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);

/** 가장 많은 항목들 (같은 수면 모두) */
export function leaders(obj, skip = []) {
  const entries = sorted(obj).filter(([k]) => !skip.includes(k));
  if (!entries.length) return [];
  return entries.filter(([, n]) => n === entries[0][1]).map(([k]) => k);
}

/** 화단 성격을 짧은 태그로: ['분홍·복색 최다', 'LA만', '네덜란드'] */
export function traits(g) {
  const colors = leaders(g.colors);
  const lineages = Object.keys(g.lineages).filter((k) => k !== '미기재');
  const topLineages = leaders(g.lineages, ['미기재']);
  const countries = leaders(g.countries);
  return [
    `${colors.join('·')} 최다`,
    lineages.length === 1 ? `${lineages[0]}만` : `${topLineages.join('·')} 중심`,
    countries.length > 2 ? `${countries.length}개국 고르게` : `${countries.join('·')} 장미`,
  ];
}

export function gardenCover(g, byId) {
  const varieties = g.varietyIds.map((id) => byId.get(id)).filter((v) => v?.photo);
  const dominantColors = leaders(g.colors);
  const typical = varieties.filter((v) => dominantColors.includes(v.colorGroup));
  const listedHereOnly = (v) => v.gardens.length === 1;

  return typical.find(listedHereOnly) ?? varieties.find(listedHereOnly) ?? typical[0] ?? varieties[0];
}

function colorBar(g, maxCount) {
  const colors = COLOR_GROUPS.filter((c) => g.colors[c.id]);
  const label = colors.map((c) => `${c.id} ${g.colors[c.id]}`).join(', ');
  return h('div', { class: 'gbar-track' },
    h('div', {
      class: 'gbar', role: 'img', 'aria-label': `꽃색 ${label}`,
      style: { width: `${(g.count / maxCount) * 100}%` },
    },
    colors.map((c) => {
      const n = g.colors[c.id];
      const showNum = n / maxCount >= MIN_LABEL_SHARE;
      return h('span', {
        class: `gbar-seg${DARK_TEXT.has(c.id) ? ' on-light' : ''}`,
        title: `${c.id} ${n}종`,
        style: { flexGrow: n, background: c.hex },
      }, showNum ? n : '');
    })));
}

const items = (pairs, more = null) => h('ul', { class: 'inline-list' },
  pairs.map(([k, n]) => h('li', {}, h('b', {}, k), ` ${n}`)),
  more ? h('li', { class: 'muted' }, more) : null);

function card(g, maxCount, cover) {
  const lineageOrder = [...LINEAGES.map((l) => l.id), '미기재'];
  const lineagePairs = lineageOrder.filter((k) => g.lineages[k]).map((k) => [k, g.lineages[k]]);
  const countryPairs = sorted(g.countries);
  const shown = countryPairs.slice(0, 3);
  const rest = countryPairs.length - shown.length;
  const photoPanel = cover
    ? h('figure', { class: 'garden-cover' },
        photo(cover), h('figcaption', { class: 'small muted' }, `등록 품종 사진 · ${cover.nameKo}`))
    : h('div', { class: 'garden-cover' },
        h('div', { class: 'photo photo-fallback' }, h('span', {}, '등록 품종 사진이 없어요.')));

  return h('li', { class: 'garden-card' },
    photoPanel,
    h('div', { class: 'garden-card-body' },
      h('div', { class: 'garden-card-title' },
        h('h2', {}, `${g.god} 화단`),
        h('span', { class: 'small muted' }, `${g.code} · ${g.count}종`)),
      h('ul', { class: 'tags' }, traits(g).map((t) => h('li', {}, t))),
      h('dl', { class: 'facts garden-facts' },
        h('dt', {}, '꽃색'), h('dd', {}, colorBar(g, maxCount)),
        h('dt', {}, '계통'), h('dd', {}, items(lineagePairs)),
        h('dt', {}, '육성국'), h('dd', {}, items(shown, rest > 0 ? `외 ${rest}개국` : null))),
      h('a', { class: 'btn garden-link', href: `#/finder?garden=${g.code}`, 'aria-label': `${g.god} 화단 장미 보기` }, '장미 보기')));
}

export function render(root, { data }) {
  const maxCount = Math.max(1, ...data.gardens.map((g) => g.count));

  root.append(
    pageHeader(title, '화단별 장미 사진과 구성을 살펴보세요. 막대 길이는 품종 수, 색 칸은 꽃색별 품종 수예요.'),
    h('ul', { class: 'legend legend-top', 'aria-label': '꽃색 범례' },
      COLOR_GROUPS.map((c) => h('li', {}, swatch(c.id, 12), c.id))),
    h('ul', { class: 'grid garden-grid' },
      data.gardens.map((g) => card(g, maxCount, gardenCover(g, data.byId)))),
  );
}
