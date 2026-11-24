// 2번 기능(설계 + 규칙 판정 + 배지)과 3번 기능의 닮은 화단 비교.
import { h, pageHeader, colorChip, lineageChip, countryLabel, gardenText, statusMark, swatch } from '../ui.js';
import { MAX_PICKS } from '../lib/constants.js';
import { judge, RULE_LABELS } from '../lib/rules.js';
import { rankGardens, toPercent } from '../lib/similarity.js';
import { getState, setState, togglePick, resetDesign } from '../state.js';

export const title = '13번째 화단 설계';
export const rerenderOnState = true;

export function pickedVarieties(data) {
  return getState().picks.map((id) => data.byId.get(id)).filter(Boolean);
}

/** 판정 결과를 아이에게 보여 줄 문장으로 */
export function ruleMessages(result) {
  const { color, lineage } = result;
  const msg = {};
  msg.color = {
    pass: '꽃색이 모두 달라요.',
    fail: `겹친 꽃색: ${color.duplicates.join(', ')}. 다른 색 장미로 바꿔 볼까요?`,
    incomplete: '3종을 모두 고르면 판정해요.',
  }[color.status];
  const ex = lineage.excluded.map((v) => v.nameKo).join(', ');
  msg.lineage = {
    pass: '계통이 모두 달라요.',
    fail: `겹친 계통: ${lineage.duplicates.join(', ')}. 다른 계통 장미로 바꿔 볼까요?`,
    check: `${ex}은(는) 계통 기록이 엇갈리거나 없어서 자동 판정에서 뺐어요. 나머지는 서로 달라요. 선생님과 함께 확인해 보세요.`,
    incomplete: ex ? `${ex}은(는) 계통 기록 확인이 필요해요.` : '3종을 모두 고르면 판정해요.',
  }[lineage.status];
  return msg;
}

export const OVERALL_TEXT = {
  success: '규칙을 모두 지킨 화단이에요!',
  check: '거의 다 됐어요. 계통 기록만 확인하면 돼요.',
  fail: '규칙에 맞지 않는 곳이 있어요.',
  incomplete: `장미를 ${MAX_PICKS}종 골라 주세요.`,
};

function slot(v, i) {
  if (!v) {
    return h('li', { class: 'slot slot-empty' },
      h('span', { class: 'slot-n' }, i + 1),
      h('a', { href: '#/finder' }, '품종 찾기에서 골라 주세요'));
  }
  return h('li', { class: 'slot' },
    h('span', { class: 'slot-n' }, i + 1),
    h('div', { class: 'slot-body' },
      h('b', {}, v.nameKo),
      h('div', { class: 'chips' }, colorChip(v.colorGroup), lineageChip(v), countryLabel(v.country)),
      h('p', { class: 'small muted' }, gardenText(v))),
    h('button', { class: 'btn btn-ghost', 'aria-label': `${v.nameKo} 빼기`, onclick: () => togglePick(v.id) }, '빼기'));
}

export function render(root, { data }) {
  const vs = pickedVarieties(data);
  const result = judge(vs);
  const msg = ruleMessages(result);
  const ranked = rankGardens(vs, data.gardens);
  const { reason, title: gardenTitle } = getState();

  const slots = Array.from({ length: MAX_PICKS }, (_, i) => slot(vs[i], i));

  const rules = h('section', { class: `panel judge judge-${result.overall}`, 'aria-live': 'polite' },
    h('h2', {}, '규칙 판정'),
    h('p', { class: 'overall' }, OVERALL_TEXT[result.overall]),
    h('ul', { class: 'rules' },
      ['color', 'lineage'].map((k) => h('li', {},
        statusMark(result[k].status),
        h('div', {}, h('b', {}, RULE_LABELS[k]), h('p', {}, msg[k]))))),
    h('h3', {}, '심화 배지'),
    h('ul', { class: 'badges' }, result.badges.map((b) => h('li', { class: b.earned ? 'badge earned' : 'badge' },
      h('b', {}, b.earned ? `🏅 ${b.label}` : b.label), h('small', {}, b.desc)))));

  let similar = null;
  if (ranked.length) {
    const best = ranked[0]; const worst = ranked[ranked.length - 1];
    similar = h('section', { class: 'panel' },
      h('h2', {}, '내 화단과 닮은 신의 화단'),
      h('p', { class: 'muted small' }, '꽃색·계통·육성국 구성을 비교했어요. 고른 장미가 적으면 숫자가 크게 흔들려요.'),
      h('div', { class: 'compare' },
        h('div', {}, h('small', {}, '가장 닮은 화단'), h('b', {}, `${best.garden.god} 화단`), h('span', {}, `${toPercent(best.score)}% 닮았어요`)),
        h('div', {}, h('small', {}, '가장 다른 화단'), h('b', {}, `${worst.garden.god} 화단`), h('span', {}, `${toPercent(worst.score)}%`))),
      h('details', {},
        h('summary', {}, '12개 화단 모두 보기'),
        h('ol', { class: 'rank' }, ranked.map((r) => h('li', {},
          h('span', {}, `${r.garden.god} 화단`),
          h('span', { class: 'rank-bar' }, h('span', { style: { width: `${toPercent(r.score)}%` } })),
          h('span', {}, `${toPercent(r.score)}%`))))));
  }

  const write = h('section', { class: 'panel' },
    h('h2', {}, '설계 이유 쓰기'),
    h('label', { class: 'field' }, h('span', {}, '내 화단 이름 (선택)'),
      h('input', {
        type: 'text', maxlength: '20', value: gardenTitle, placeholder: '예: 무지개 화단',
        oninput: (e) => setState({ title: e.target.value }, { silent: true }),
      })),
    h('label', { class: 'field' }, h('span', {}, '이 3종을 고른 이유'),
      h('textarea', {
        rows: '4', maxlength: '200', placeholder: '예: 흰색, 빨강, 보라가 함께 있으면 멀리서도 눈에 잘 띌 것 같아서',
        oninput: (e) => setState({ reason: e.target.value }, { silent: true }),
      }, reason)),
    h('p', { class: 'muted small' }, '이름이나 학교 같은 개인정보는 적지 않아요. 적은 내용은 이 기기에만 남아요.'));

  root.append(
    pageHeader(title, '꽃색과 계통이 서로 다른 장미 3종을 골라 13번째 화단을 완성해요.'),
    h('ol', { class: 'slots' }, slots),
    rules,
    similar,
    write,
    h('div', { class: 'actions' },
      h('a', {
        class: `btn btn-primary${result.complete ? '' : ' disabled'}`,
        href: result.complete ? '#/card' : null, 'aria-disabled': String(!result.complete),
      }, '설계 카드 만들기'),
      vs.length ? h('a', { class: 'btn', href: '#/visit' }, '내가 고른 장미 찾아가기') : null,
      h('a', { class: 'btn', href: '#/finder' }, '장미 더 찾기'),
      vs.length ? h('button', { class: 'btn btn-ghost', onclick: () => { if (confirm('고른 장미와 이유를 모두 지울까요?')) resetDesign(); } }, '처음부터') : null),
    h('p', { class: 'muted small legend-colors' }, '꽃색 묶음: ', ['분홍', '빨강', '노랑', '주황', '흰색', '보라', '복색'].map((c) => h('span', {}, swatch(c, 10), c))),
  );
}
