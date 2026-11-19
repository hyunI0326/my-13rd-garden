// 1번 기능: 품종 찾기 도우미. 필터 값은 주소(#/finder?garden=C08&color=흰색)에 남겨 공유·새로고침에 견디게 한다.
import { h, pageHeader, colorChip, lineageChip, countryLabel, gardenText, photo, toast, swatch } from '../ui.js';
import { COLOR_GROUPS, LINEAGES, MAX_PICKS, MODES } from '../lib/constants.js';
import { getState, isPicked, togglePick, subscribe } from '../state.js';

export const title = '품종 찾기';

const FILTER_KEYS = ['garden', 'color', 'lineage', 'country', 'q'];

export function matches(v, f) {
  if (f.garden && !v.gardens.some((g) => g.code === f.garden)) return false;
  if (f.color && v.colorGroup !== f.color) return false;
  if (f.lineage === 'check' && v.lineageStatus === 'ok') return false;
  if (f.lineage && f.lineage !== 'check' && !v.lineages.includes(f.lineage)) return false;
  if (f.country && v.country !== f.country) return false;
  if (f.q) {
    const q = f.q.replace(/\s/g, '').toLowerCase();
    if (!`${v.nameKo}${v.nameEn}`.replace(/\s/g, '').toLowerCase().includes(q)) return false;
  }
  return true;
}

export function render(root, { data, params }) {
  const f = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
  const buttons = new Map(); // id -> 담기 버튼

  const syncUrl = () => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    history.replaceState(null, '', `#/finder${qs ? `?${qs}` : ''}`);
  };

  const chipGroup = (label, key, options) => h('div', { class: 'filter-row' },
    h('span', { class: 'filter-label' }, label),
    h('div', { class: 'chips', role: 'group', 'aria-label': label },
      options.map(([value, text, icon]) => {
        const b = h('button', {
          class: 'chip chip-btn', 'aria-pressed': String(f[key] === value),
          onclick: () => {
            f[key] = f[key] === value ? '' : value;
            chipsEl(key).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.value === f[key])));
            update();
          },
        }, icon || null, text);
        b.dataset.key = key; b.dataset.value = value;
        return b;
      })));
  const chipsEl = (key) => root.querySelectorAll(`.chip-btn[data-key="${key}"]`);

  const select = (label, key, options) => h('label', { class: 'select' },
    h('span', { class: 'filter-label' }, label),
    h('select', { onchange: (e) => { f[key] = e.target.value; update(); } },
      h('option', { value: '' }, '전체'),
      options.map(([value, text]) => h('option', { value, selected: f[key] === value }, text))));

  const count = h('p', { class: 'result-count', 'aria-live': 'polite' });
  const list = h('div', { class: 'grid varieties' });

  function card(v) {
    const btn = h('button', { class: 'btn btn-pick', onclick: () => onPick(v) });
    buttons.set(v.id, btn);
    paintButton(v.id);
    return h('article', { class: 'variety-card' },
      photo(v),
      h('div', { class: 'variety-body' },
        h('h3', {}, v.nameKo, v.nameEn ? h('small', {}, v.nameEn) : null),
        h('div', { class: 'chips' }, colorChip(v.colorGroup), lineageChip(v)),
        h('p', { class: 'muted small' }, `원래 표기: ${v.colorRaw}`),
        h('p', { class: 'small' }, countryLabel(v.country)),
        h('p', { class: 'small' }, gardenText(v)),
        h('div', { class: 'card-actions' },
          btn,
          h('a', { class: 'small', href: v.detailUrl, target: '_blank', rel: 'noopener' }, '공원 안내 보기'))));
  }

  function paintButton(id) {
    const b = buttons.get(id); if (!b) return;
    const picked = isPicked(id);
    const full = !picked && getState().picks.length >= MAX_PICKS;
    b.textContent = picked ? '✓ 담았어요' : full ? '3종을 모두 골랐어요' : '내 화단에 담기';
    b.setAttribute('aria-pressed', String(picked));
    b.classList.toggle('is-picked', picked);
  }

  function onPick(v) {
    const r = togglePick(v.id);
    if (r === 'full') toast('3종을 모두 골랐어요. 바꾸려면 하나를 빼 주세요.');
    else if (r === 'added' && getState().picks.length === MAX_PICKS) toast('3종 완성! 설계 화면에서 판정을 확인해요.');
  }

  function update() {
    syncUrl();
    const found = data.varieties.filter((v) => matches(v, f));
    buttons.clear();
    list.replaceChildren(...found.map(card));
    count.textContent = `${found.length}품종`;
    if (!found.length) list.append(h('p', { class: 'muted' }, '조건에 맞는 장미가 없어요. 필터를 하나 풀어 볼까요?'));
  }

  const { mode } = getState();
  root.append(
    pageHeader(title, mode === 'field'
      ? '길에서 본 장미의 색과 계통으로 찾아보세요. 화단 안에 들어가거나 장미를 만지지 않아요.'
      : '색과 계통으로 후보를 좁혀 보세요. 사진은 올림픽공원 누리집에서 불러와요.'),
    h('p', { class: 'mode-note' }, `${MODES[mode].label} · `, h('a', { href: '#/' }, '모드 바꾸기')),
    h('section', { class: 'filters panel' },
      select('화단', 'garden', data.gardens.map((g) => [g.code, `${g.god} 화단 (${g.count})`])),
      chipGroup('꽃색', 'color', COLOR_GROUPS.map((c) => [c.id, c.id, swatch(c.id)])),
      chipGroup('계통', 'lineage', [...LINEAGES.map((l) => [l.id, `${l.id} ${l.name}`]), ['check', '기록 확인 필요']]),
      select('육성국', 'country', data.countries.map((c) => [c, c])),
      h('label', { class: 'select' }, h('span', { class: 'filter-label' }, '이름'),
        h('input', { type: 'search', value: f.q, placeholder: '예: 아이스버그', oninput: (e) => { f.q = e.target.value.trim(); update(); } }))),
    count,
    list,
    h('a', { class: 'btn btn-primary floating', href: '#/design' }, '내 화단 보러 가기'),
  );
  update();

  // 다른 곳에서 고른 품종이 바뀌면 버튼만 다시 칠한다 (사진을 다시 불러오지 않도록).
  return subscribe(() => buttons.forEach((_, id) => paintButton(id)));
}
