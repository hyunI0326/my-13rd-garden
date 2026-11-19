// 4번 기능: 설계 카드를 캔버스에 직접 그린다.
// 공사 사진은 다른 출처라 캔버스에 넣으면 PNG로 저장할 수 없다(보안 규칙) → 꽃색 원으로 대신한다.

const W = 1080; const H = 1350;
const FONT = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const INK = '#2b2320'; const MUTED = '#7a6d66'; const ROSE = '#b8325a'; const LEAF = '#2f6b4f'; const PAPER = '#fbf7f0';

const SOLID = { 분홍: '#f2a7c3', 빨강: '#d1293d', 노랑: '#f5d142', 주황: '#f08a3c', 흰색: '#ffffff', 보라: '#9a74cf' };

function font(size, weight = 400) { return `${weight} ${size}px ${FONT}`; }

/** 한글은 글자 단위로 줄바꿈 */
function wrap(ctx, text, maxWidth, maxLines) {
  const lines = []; let line = '';
  for (const ch of text.replace(/\s+/g, ' ')) {
    if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch.trimStart(); } else line += ch;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`; }
  return lines;
}

function flower(ctx, x, y, r, group) {
  ctx.save();
  if (group === '복색') {
    ['#f2a7c3', '#f5d142', '#d1293d'].forEach((c, i) => {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.arc(x, y, r, (i * 2 * Math.PI) / 3 - Math.PI / 2, ((i + 1) * 2 * Math.PI) / 3 - Math.PI / 2);
      ctx.fillStyle = c; ctx.fill();
    });
  } else {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = SOLID[group] || '#ccc'; ctx.fill();
  }
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ title, varieties, result, statusText, similar, reason, date }} d
 */
export function drawCard(canvas, d) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = ROSE; ctx.lineWidth = 6; ctx.strokeRect(30, 30, W - 60, H - 60);

  ctx.fillStyle = ROSE; ctx.font = font(30, 600); ctx.fillText('올팍의 13번째 화단 · 설계 카드', 80, 110);
  ctx.fillStyle = INK; ctx.font = font(64, 800);
  ctx.fillText(d.title || '나의 13번째 화단', 80, 190);

  // 3종
  let y = 260;
  d.varieties.forEach((v) => {
    flower(ctx, 130, y + 55, 46, v.colorGroup);
    ctx.fillStyle = INK; ctx.font = font(40, 700); ctx.fillText(v.nameKo, 200, y + 45);
    ctx.fillStyle = MUTED; ctx.font = font(27);
    const lin = v.lineageStatus === 'ok' ? v.lineage : '계통 기록 확인 필요';
    ctx.fillText(`${v.colorGroup} · ${lin} · ${v.country}`, 200, y + 88);
    const gardens = v.gardens.map((g) => `${g.god} 화단`).join(', ');
    const where = v.gardens.length === 1 ? `등록 화단: ${gardens} (공개 목록 기준 1곳)` : `등록 화단: ${gardens}`;
    ctx.fillText(wrap(ctx, where, W - 300, 1)[0], 200, y + 126);
    y += 170;
  });

  // 판정
  y += 10;
  ctx.fillStyle = LEAF; ctx.font = font(34, 700); ctx.fillText(d.statusText, 80, y);
  y += 50; ctx.font = font(28); ctx.fillStyle = INK;
  d.rules.forEach((r) => { ctx.fillText(`${r.mark}  ${r.label}`, 80, y); y += 42; });
  const earned = d.result.badges.filter((b) => b.earned).map((b) => `🏅 ${b.label}`);
  if (earned.length) { ctx.fillText(earned.join('   '), 80, y); y += 42; }
  if (d.similar) {
    ctx.fillStyle = MUTED; ctx.fillText(`가장 닮은 화단: ${d.similar.garden.god} 화단 (${Math.round(d.similar.score * 100)}%)`, 80, y); y += 42;
  }

  // 이유
  y += 20;
  ctx.fillStyle = ROSE; ctx.font = font(30, 700); ctx.fillText('이렇게 고른 이유', 80, y);
  y += 48; ctx.fillStyle = INK; ctx.font = font(32);
  const lines = wrap(ctx, d.reason || '(아직 쓰지 않았어요)', W - 160, Math.max(1, Math.floor((H - 130 - y) / 46)));
  lines.forEach((l) => { ctx.fillText(l, 80, y); y += 46; });

  ctx.fillStyle = MUTED; ctx.font = font(22);
  ctx.fillText(`${d.date} · 장미 데이터: 한국체육산업개발 올림픽공원 장미화단 안내`, 80, H - 70);
}

export function canvasToPng(canvas, filename) {
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}
