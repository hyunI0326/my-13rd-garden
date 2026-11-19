// 3번 기능: 화단 성격 비교표. 화단 하나가 한 줄이라 위아래로 훑으며 비교한다.
// 닮은 화단 비교는 설계 화면(design.js)에서 보여 준다.
import { h, pageHeader, swatch } from '../ui.js';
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

function colorBar(g, maxCount) {
  const label = COLOR_GROUPS.filter((c) => g.colors[c.id]).map((c) => `${c.id} ${g.colors[c.id]}`).join(', ');
  return h('div', { class: 'gbar-track' },
    h('div', {
      class: 'gbar', role: 'img', 'aria-label': `꽃색 ${label}`,
      style: { width: `${(g.count / maxCount) * 100}%` },
    },
    COLOR_GROUPS.filter((c) => g.colors[c.id]).map((c) => {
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

function row(g, maxCount) {
  const lineageOrder = [...LINEAGES.map((l) => l.id), '미기재'];
  const lineagePairs = lineageOrder.filter((k) => g.lineages[k]).map((k) => [k, g.lineages[k]]);
  const countryPairs = sorted(g.countries);
  const shown = countryPairs.slice(0, 3);
  const rest = countryPairs.length - shown.length;

  return h('li', { class: 'grow' },
    h('div', { class: 'gcell gname' },
      h('h2', {}, `${g.god} 화단`),
      h('span', { class: 'muted small' }, `${g.code} · ${g.count}종`),
      h('ul', { class: 'tags' }, traits(g).map((t) => h('li', {}, t)))),
    h('div', { class: 'gcell gcolors' }, h('span', { class: 'cell-label' }, '꽃색'), colorBar(g, maxCount)),
    h('div', { class: 'gcell' }, h('span', { class: 'cell-label' }, '계통'), items(lineagePairs)),
    h('div', { class: 'gcell' }, h('span', { class: 'cell-label' }, '육성국'),
      items(shown, rest > 0 ? `외 ${rest}개국` : null)),
    h('div', { class: 'gcell gaction' },
      h('a', { class: 'btn btn-small', href: `#/finder?garden=${g.code}`, 'aria-label': `${g.god} 화단 장미 보기` }, '장미 보기')));
}

export function render(root, { data }) {
  const maxCount = Math.max(...data.gardens.map((g) => g.count));

  root.append(
    pageHeader(title, '화단마다 장미 구성이 달라요. 막대 길이는 품종 수, 색 칸은 꽃색별 품종 수예요.'),
    h('ul', { class: 'legend legend-top', 'aria-label': '꽃색 범례' },
      COLOR_GROUPS.map((c) => h('li', {}, swatch(c.id, 12), c.id))),
    h('div', { class: 'gtable' },
      h('div', { class: 'ghead', 'aria-hidden': 'true' },
        ['화단', '꽃색 구성', '계통', '육성국', ''].map((t) => h('span', {}, t))),
      h('ol', { class: 'grows' }, data.gardens.map((g) => row(g, maxCount)))),
  );
}
