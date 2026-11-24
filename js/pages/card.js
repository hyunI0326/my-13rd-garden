import { h, pageHeader } from '../ui.js';
import { MAX_PICKS } from '../lib/constants.js';
import { judge, RULE_LABELS } from '../lib/rules.js';
import { rankGardens } from '../lib/similarity.js';
import { drawCard, canvasToPng } from '../lib/card.js';
import { getState } from '../state.js';
import { pickedVarieties, OVERALL_TEXT } from './design.js';

export const title = '설계 카드';

const MARK = { pass: '✓', fail: '✗', check: '?', incomplete: '…' };

export function render(root, { data }) {
  const vs = pickedVarieties(data);
  root.append(pageHeader(title, '발표할 때 쓸 수 있도록 이미지로 저장해요.'));

  if (vs.length < MAX_PICKS) {
    root.append(h('p', {}, `장미를 ${MAX_PICKS}종 고르면 카드를 만들 수 있어요. `, h('a', { href: '#/design' }, '설계 화면으로')));
    return;
  }

  const { reason, title: gardenTitle } = getState();
  const result = judge(vs);
  const today = new Date();
  const date = `${today.getFullYear()}. ${today.getMonth() + 1}. ${today.getDate()}.`;

  const canvas = h('canvas', { class: 'card-canvas', role: 'img', 'aria-label': '설계 카드 미리보기' });
  drawCard(canvas, {
    title: gardenTitle.trim(),
    varieties: vs,
    result,
    statusText: OVERALL_TEXT[result.overall],
    rules: ['color', 'lineage'].map((k) => ({ mark: MARK[result[k].status], label: RULE_LABELS[k] })),
    similar: rankGardens(vs, data.gardens)[0],
    reason: reason.trim(),
    date,
  });

  root.append(
    canvas,
    h('div', { class: 'actions' },
      h('button', { class: 'btn btn-primary', onclick: () => canvasToPng(canvas, `13번째화단_${today.toISOString().slice(0, 10)}.png`) }, 'PNG로 저장'),
      h('a', { class: 'btn', href: '#/visit' }, '내가 고른 장미 찾아가기'),
      h('a', { class: 'btn btn-ghost', href: '#/design' }, '다시 고치기')),
  );
}
