// 브라우저(tests/index.html)와 Node(tests/run.mjs) 양쪽에서 도는 아주 작은 테스트 도구.
export const results = [];

export function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, error: e.message }); }
}

export function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual); const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg} 기대 ${b}, 실제 ${a}`);
}

export function ok(cond, msg = '조건 실패') { if (!cond) throw new Error(msg); }
