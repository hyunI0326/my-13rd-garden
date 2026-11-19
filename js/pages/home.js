import { h } from '../ui.js';
import { MODES } from '../lib/constants.js';
import { getState, setState } from '../state.js';

export const title = '';
export const rerenderOnState = true; // 모드 전환 반영

const STEPS = [
  { n: 1, href: '#/gardens', title: '12개 화단 둘러보기', text: '화단마다 어떤 색·계통·나라의 장미가 있는지 살펴봐요.' },
  { n: 2, href: '#/finder', title: '품종 관찰하기', text: '색과 계통으로 후보를 좁혀 마음에 드는 장미를 찾아요.' },
  { n: 3, href: '#/design', title: '13번째 화단 설계', text: '꽃색과 계통이 서로 다른 3종을 골라 화단을 완성해요.' },
  { n: 4, href: '#/card', title: '이유 쓰고 공유하기', text: '고른 이유를 적은 설계 카드를 이미지로 저장해 발표해요.' },
];

export function render(root, { data }) {
  const { mode } = getState();
  const q = data.quality.totals;

  root.append(
    h('section', { class: 'hero' },
      h('p', { class: 'eyebrow' }, '올림픽공원 장미광장 현장학습 키트'),
      h('h1', { tabindex: '-1' }, '올팍의 13번째 화단'),
      h('p', { class: 'lead' },
        '장미광장에는 올림푸스 12신의 이름을 딴 화단 12개가 있어요. ',
        '이제 여러분이 13번째 화단을 맡을 차례예요. 공원에 실제로 심긴 장미 중에서 ',
        h('b', {}, '꽃색과 계통이 서로 다른 3종'), '을 골라 나만의 화단을 설계해 보세요.'),
      h('a', { class: 'btn btn-primary', href: '#/finder' }, '장미 고르러 가기')),

    h('section', { class: 'panel' },
      h('h2', {}, '오늘은 어떻게 하나요?'),
      h('div', { class: 'mode-switch', role: 'radiogroup', 'aria-label': '모드 선택' },
        Object.entries(MODES).map(([id, m]) => h('button', {
          class: 'mode-btn', role: 'radio', 'aria-checked': String(mode === id),
          onclick: () => setState({ mode: id }),
        }, h('b', {}, m.label), h('small', {}, m.when)))),
      h('p', { class: 'muted' }, MODES[mode].guide)),

    h('ol', { class: 'steps' },
      STEPS.map((s) => h('li', {},
        h('a', { href: s.href },
          h('span', { class: 'step-n' }, `STEP ${s.n}`),
          h('b', {}, s.title),
          h('span', {}, s.text))))),

    h('section', { class: 'panel muted-panel' },
      h('h2', {}, '이 서비스의 데이터'),
      h('p', {},
        `한국체육산업개발이 공개한 올림픽공원 장미화단 안내에서 ${q.gardens}개 화단, ${q.rows}행, ${q.varieties}품종을 정리해 썼어요 `,
        `(공원 전체 ${q.parkTotalVarieties}종 중 공개 목록에 있는 품종). `,
        `기준일 ${data.quality.collectedAt}. `,
        h('a', { href: '#/report' }, '데이터를 어떻게 정리했는지 보기')),
      h('p', {}, '선생님이신가요? ', h('a', { href: '#/teacher' }, '40분 수업 진행안'))),
  );
}
