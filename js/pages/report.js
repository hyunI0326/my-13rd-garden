// 5번 기능: 데이터 품질 리포트 + 정제 데이터 내려받기. 모든 숫자는 data/quality.json에서 온다.
import { h, pageHeader, swatch } from '../ui.js';
import { COLOR_GROUPS } from '../lib/constants.js';
import { dataHref } from '../data.js';

export const title = '데이터 품질 리포트';

const DOWNLOADS = [
  ['roses_clean.csv', '정제 데이터 (행 단위, CSV · 엑셀용)'],
  ['roses.json', '정제 데이터 (행 단위, JSON)'],
  ['varieties.json', '품종 단위 (등록 화단 목록 포함)'],
  ['gardens.json', '화단별 집계'],
  ['quality.json', '이 리포트의 원자료'],
];

const METHOD_TEXT = { rule: '규칙', manual: '손으로 지정' };

const METHOD_LABEL = { auto: '수집 스크립트로 공개 목록 수집', team: '팀이 직접 수집' };

function sourcesSection(q) {
  const link = (url, text) => h('a', { href: url, target: '_blank', rel: 'noopener' }, text);
  return h('section', { class: 'panel' }, h('h2', {}, '데이터 출처와 갱신'),
    h('p', {}, h('b', {}, `기준 시각 ${q.collectedAtFull.replace('T', ' ').replace('+09:00', '')}`),
      ` · ${METHOD_LABEL[q.collectMethod] || q.collectMethod}. 다시 수집할 때 받은 내용이 비었거나 크게 줄면 저장하지 않고 직전 데이터를 그대로 씁니다.`),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['출처', '제공', '이 서비스에서 쓰는 방법'].map((t) => h('th', {}, t)))),
      h('tbody', {}, q.sources.map((s) => h('tr', {}, h('td', {}, link(s.url, s.name)), h('td', {}, s.org), h('td', {}, s.how)))))),
    h('h3', {}, '공공데이터포털 데이터셋'),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['번호', '데이터셋', '역할', '상태'].map((t) => h('th', {}, t)))),
      h('tbody', {}, q.datasets.map((d) => h('tr', {},
        h('td', { class: 'num' }, d.id), h('td', {}, link(d.url, d.name)), h('td', {}, d.role), h('td', {}, d.status)))))));
}

function stat(n, label) { return h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, label)); }

function colorTable(q) {
  let filter = 'all'; let query = '';
  const tbody = h('tbody');
  const count = h('span', { class: 'muted small' });
  const paint = () => {
    const rows = q.colorMap.filter((c) => (filter === 'all' || (filter === 'review' ? c.review : c.method === 'manual'))
      && (!query || c.raw.replace(/\s/g, '').includes(query)));
    count.textContent = `${rows.length} / ${q.colorMap.length}가지`;
    tbody.replaceChildren(...rows.map((c) => h('tr', { class: c.review ? 'row-review' : '' },
      h('td', {}, c.raw), h('td', { class: 'num' }, c.count),
      h('td', {}, swatch(c.group, 12), ' ', c.group),
      h('td', {}, METHOD_TEXT[c.method], c.keyword ? ` ('${c.keyword}')` : ''),
      h('td', { class: 'small' }, c.review ? `검토 필요: ${c.alsoHits.join(', ')}에도 해당` : c.note))));
  };
  const tabs = [['all', '전체'], ['review', '검토 필요'], ['manual', '손으로 지정']].map(([id, label]) => h('button', {
    class: 'chip chip-btn', 'aria-pressed': String(id === filter),
    onclick: (e) => { filter = id; e.target.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.target))); paint(); },
  }, label));
  paint();
  return h('div', {},
    h('div', { class: 'table-tools' }, h('div', { class: 'chips' }, tabs),
      h('input', { type: 'search', placeholder: '원문 검색', oninput: (e) => { query = e.target.value.replace(/\s/g, ''); paint(); } }), count),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['원문 표기', '행', '묶음', '방식', '메모'].map((t) => h('th', {}, t)))), tbody)));
}

export function render(root, { data }) {
  const q = data.quality; const t = q.totals;
  const one = q.gardenCountDist['1'] || 0;
  const reviewCount = q.colorMap.filter((c) => c.review).length;

  root.append(
    pageHeader(title, '이 서비스가 원본 데이터를 어떻게 정리했는지, 무엇이 부족한지 그대로 공개합니다.'),
    h('div', { class: 'stats' },
      stat(t.gardens, '화단'), stat(t.rows, '행 (화단×품종)'), stat(t.varieties, '품종'),
      stat(t.colorRawDistinct, '꽃색 원문 표기'), stat(`${t.varieties}/${t.parkTotalVarieties}`, '공원 전체 중 공개 목록')),
    sourcesSection(q),

    h('section', { class: 'panel' }, h('h2', {}, '원본 데이터의 한계'),
      h('ul', {},
        q.emptyColumns.map((c) => h('li', {}, `${c.field}: ${c.note}. 그래서 향기·꽃 크기·개화 시기는 규칙에 쓰지 않았어요.`)),
        h('li', {}, `꽃색이 자유롭게 적혀 있어 ${t.colorRawDistinct}가지 표기가 있어요 → 7개 묶음으로 정리했어요.`),
        h('li', {}, `계통 기록이 화단마다 다른 품종 ${q.lineageConflicts.length}개, 계통이 비어 있는 행 ${q.lineageMissing.length}건이 있어요.`),
        q.countryFixes.length ? h('li', {}, '육성국 띄어쓰기·오타 정리: ',
          q.countryFixes.map((c) => `'${c.raw}' → '${c.clean}' ${c.count}건`).join(', ')) : null,
        h('li', {}, `${t.varieties}품종 중 ${one}종(${Math.round((one / t.varieties) * 100)}%)이 공개 목록에서 등록 화단 1곳이에요. `,
          `공원 전체 ${t.parkTotalVarieties}종 중 ${t.varieties}종만 목록에 있어 "이 화단에서만 볼 수 있다"고 쓰지 않고 "공개 목록 기준 등록 화단 1곳"으로 표시해요.`))),

    h('section', { class: 'panel' }, h('h2', {}, '꽃색 7묶음 정리 기준'),
      h('p', {}, '먼저 꾸미는 말을 빼요. "황색 빛을 띤 백색"처럼 "~을 띤" 앞부분과, "크림 레드"처럼 다른 색 앞의 "크림"이에요. ',
        '그다음 띄어쓰기를 지우고 위에서부터 차례로 보고, 처음 걸리는 묶음으로 정해요. ',
        '"적색으로 중심이 황색"처럼 두 색이 함께 적힌 표기는 복색이에요. 규칙에 걸리지 않는 표기는 손으로 지정했어요.'),
      h('ol', { class: 'rule-list' }, q.colorRules.map((r) => h('li', {}, swatch(r.group, 12), ' ', h('b', {}, r.group), ` ← ${r.keywords.map((k) => `'${k}'`).join(' ')}`))),
      h('div', { class: 'bar big', role: 'img', 'aria-label': COLOR_GROUPS.map((c) => `${c.id} ${q.colorGroups[c.id]}`).join(', ') },
        COLOR_GROUPS.map((c) => h('span', { class: 'bar-seg', style: { flexGrow: q.colorGroups[c.id] || 0, background: c.hex } }))),
      h('ul', { class: 'legend' }, COLOR_GROUPS.map((c) => h('li', {}, swatch(c.id, 10), `${c.id} ${q.colorGroups[c.id] || 0}`))),
      h('p', { class: 'muted small' }, `규칙 ${q.colorMethods.rule || 0}행 · 손으로 지정 ${q.colorMethods.manual || 0}행 · 두 묶음 이상에 걸리는 검토 필요 표기 ${reviewCount}가지`),
      h('h3', {}, `원문 ${t.colorRawDistinct}가지 ↔ 7묶음 대조표`),
      colorTable(q)),

    h('section', { class: 'panel' }, h('h2', {}, '계통 판정 제외 기준'),
      h('p', {}, '아래 품종도 고를 수는 있지만 "계통이 서로 다른 3종" 자동 판정에서는 빼고, 카드에 "계통 기록 확인 필요"로 표시해요.'),
      h('h3', {}, '화단마다 계통이 다르게 적힌 품종'),
      h('ul', {}, q.lineageConflicts.map((c) => h('li', {}, `${c.name}: ${c.gardens.join(' / ')}`))),
      h('h3', {}, '계통이 비어 있는 행'),
      h('ul', {}, q.lineageMissing.map((c) => h('li', {}, `${c.name} (${c.garden}, 원문 '${c.raw}')`)))),

    h('section', { class: 'panel' }, h('h2', {}, '추가 개방 요청'),
      h('ul', {}, q.openRequests.map((r) => h('li', {}, h('b', {}, r.title), ` — ${r.detail}`)))),

    h('section', { class: 'panel' }, h('h2', {}, '정제 데이터 내려받기'),
      h('ul', { class: 'downloads' }, DOWNLOADS.map(([f, label]) => h('li', {}, h('a', { href: dataHref(f), download: f }, f), ` — ${label}`))),
      h('p', { class: 'muted small' }, '품종 사진은 다시 배포하지 않고 올림픽공원 누리집 주소로만 연결해요. 데이터를 쓸 때는 출처(한국체육산업개발)를 함께 적어 주세요.')),
  );
}
