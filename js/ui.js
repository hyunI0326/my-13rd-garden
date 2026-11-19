// DOM을 만드는 작은 도우미와 여러 화면에서 같이 쓰는 조각들.
import { COLOR_HEX, LINEAGE_BY_ID, COUNTRY_FLAG } from './lib/constants.js';

/** h('div', { class: 'x', onclick }, '글자', 자식요소, [배열도 가능]) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v; // 우리가 쓴 고정 문구에만 사용
    else el.setAttribute(k, v === true ? '' : v);
  }
  children.flat(Infinity).forEach((c) => {
    if (c == null || c === false) return;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  });
  return el;
}

export function swatch(group, size = 14) {
  const bg = COLOR_HEX[group] || '#ccc';
  return h('span', {
    class: 'swatch',
    style: { width: `${size}px`, height: `${size}px`, background: bg },
    'aria-hidden': 'true',
  });
}

export const colorChip = (group) => h('span', { class: 'chip chip-color' }, swatch(group), group);

export function lineageChip(v) {
  if (v.lineageStatus !== 'ok') {
    const title = v.lineageStatus === 'conflict'
      ? `화단마다 계통이 다르게 적혀 있어요 (${v.lineages.join(' / ')})`
      : '계통 기록이 없어요';
    return h('span', { class: 'chip chip-warn', title }, '계통 기록 확인 필요');
  }
  const l = LINEAGE_BY_ID[v.lineage];
  return h('span', { class: 'chip', title: l ? l.desc : '' }, v.lineage, l ? ` ${l.name}` : '');
}

export const countryLabel = (c) => h('span', { class: 'country' }, COUNTRY_FLAG[c] ? `${COUNTRY_FLAG[c]} ` : '', c);

/** 등록 화단: 1곳이면 '공개 목록 기준 등록 화단 1곳' (이 화단에서만 볼 수 있다고 쓰지 않는다) */
export function gardenText(v) {
  const names = v.gardens.map((g) => `${g.god} 화단`).join(' · ');
  return v.gardens.length === 1 ? `${names} (공개 목록 기준 등록 화단 1곳)` : `${names} (등록 화단 ${v.gardens.length}곳)`;
}

/** 공사 사진을 링크로만 쓴다. 못 불러오면 꽃색 칸으로 대신한다. */
export function photo(v, alt = `${v.nameKo} 사진`) {
  const fallback = () => h('div', { class: 'photo photo-fallback', style: { background: COLOR_HEX[v.colorGroup] } },
    h('span', {}, '사진을 불러오지 못했어요'));
  const img = h('img', {
    class: 'photo', src: v.photo, alt, loading: 'lazy', referrerpolicy: 'no-referrer', decoding: 'async',
  });
  img.addEventListener('error', () => img.replaceWith(fallback()), { once: true });
  return img;
}

export function statusMark(status) {
  const map = { pass: ['✓', '통과'], fail: ['✗', '다시'], check: ['?', '확인 필요'], incomplete: ['…', '고르는 중'] };
  const [icon, label] = map[status] || map.incomplete;
  return h('span', { class: `status status-${status}`, 'aria-label': label }, icon);
}

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

export function pageHeader(title, lead) {
  return h('header', { class: 'page-head' }, h('h1', { tabindex: '-1' }, title), lead ? h('p', { class: 'lead' }, lead) : null);
}
