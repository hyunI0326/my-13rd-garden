// 아이가 고른 3종과 이유. 이 기기 브라우저에만 저장하고 어디로도 보내지 않는다.
import { MAX_PICKS } from './lib/constants.js';

const KEY = 'olpark13:v1';
const DEFAULTS = { picks: [], reason: '', title: '', mode: 'photo', observed: [], foundByPhoto: [] };
const listeners = new Set();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...saved };
  } catch { return { ...DEFAULTS }; }
}

let state = load();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 사생활 보호 모드 등 */ }
}

export const getState = () => state;

/** silent: 입력창처럼 화면을 다시 그리면 안 되는 변경 */
export function setState(patch, { silent = false } = {}) {
  state = { ...state, ...patch };
  save();
  if (!silent) listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const isPicked = (id) => state.picks.includes(id);

/** @returns {'added'|'removed'|'full'} */
export function togglePick(id) {
  if (isPicked(id)) { setState({ picks: state.picks.filter((p) => p !== id) }); return 'removed'; }
  if (state.picks.length >= MAX_PICKS) return 'full';
  setState({ picks: [...state.picks, id] });
  return 'added';
}

export function resetDesign() { setState({ picks: [], reason: '', title: '', observed: [], foundByPhoto: [] }); }
