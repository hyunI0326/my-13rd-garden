// 해시 라우터 (#/finder?garden=C08). GitHub Pages 같은 정적 호스팅에서 새로고침해도 깨지지 않는다.
import { loadData } from './data.js';
import { getState, subscribe } from './state.js';
import { MAX_PICKS } from './lib/constants.js';
import { h } from './ui.js';

import * as home from './pages/home.js';
import * as gardens from './pages/gardens.js';
import * as finder from './pages/finder.js';
import * as design from './pages/design.js';
import * as card from './pages/card.js';
import * as visit from './pages/visit.js';
import * as report from './pages/report.js';
import * as teacher from './pages/teacher.js';

const ROUTES = { '': home, gardens, finder, design, card, visit, report, teacher };

const main = document.getElementById('main');
let current = { path: null, page: null, cleanup: null };

function parseHash() {
  const [path = '', qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { path, params: new URLSearchParams(qs) };
}

function updateNav(path) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const active = a.dataset.nav === path;
    a.toggleAttribute('aria-current', active);
    if (active && path !== current.path) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  const n = getState().picks.length;
  const tray = document.getElementById('tray-count');
  if (tray) tray.textContent = `${n}/${MAX_PICKS}`;
}

async function render({ keepScroll = false } = {}) {
  const { path, params } = parseHash();
  const page = ROUTES[path];
  let data;
  try {
    data = await loadData();
  } catch (e) {
    main.replaceChildren(h('p', { class: 'error' }, e.message));
    return;
  }
  const y = window.scrollY;
  current.cleanup?.();
  let cleanup = null;
  main.replaceChildren();
  if (!page) {
    main.append(h('h1', {}, '페이지를 찾을 수 없어요'), h('a', { href: '#/' }, '처음으로'));
  } else {
    cleanup = page.render(main, { data, params }) || null;
    const t = page.title ? `${page.title} · 올팍의 13번째 화단` : '올팍의 13번째 화단';
    document.title = t;
  }
  updateNav(path);
  if (keepScroll) window.scrollTo(0, y);
  else { window.scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); }
  current = { path, page, cleanup };
}

window.addEventListener('hashchange', () => render());

// 고른 품종이 바뀌면 지금 화면을 제자리에서 다시 그린다.
subscribe(() => {
  updateNav(current.path);
  if (current.page?.rerenderOnState) render({ keepScroll: true });
});

render();
