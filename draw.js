'use strict';
// ───────── 사진 위에 위반도면(도형·치수) 그리기 ─────────
// 도형의 점은 사진의 화소 좌표로 적는다. v 는 사람이 적은 치수(m). 사진에서 길이를 재지 않는다(비스듬한 사진에서는 틀리기 때문).
const SHAPES = { rect: { name: '네모', dims: ['가로', '세로'] }, tri: { name: '세모', dims: ['변 1', '변 2', '변 3'] }, poly: { name: '여러 각', dims: null }, line: { name: '길이', dims: ['길이'] } };
const NUM = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const r2 = x => Math.round((x + 1e-9) * 100) / 100;
const num = s => { const t = String(s == null ? '' : s).trim().replace(/,/g, '.'); return /^\d{1,6}(\.\d{0,3})?$/.test(t) || /^\.\d{1,3}$/.test(t) ? +t : 0; };
const fmt = x => String(r2(x));

function newShape(t, w, h) {
  const s = Math.min(w, h) * .22, x = w / 2, y = h / 2, P = (a, b) => ({ x: x + a * s, y: y + b * s });
  const p = { rect: [P(-1.2, -.8), P(1.2, -.8), P(1.2, .8), P(-1.2, .8)], tri: [P(0, -1), P(1.1, .8), P(-1.1, .8)], poly: [P(-1.2, -1), P(0, -1), P(0, 0), P(1.2, 0), P(1.2, 1), P(-1.2, 1)], line: [P(-1.2, 0), P(1.2, 0)] }[t];
  return { t, p, v: t === 'poly' ? p.map(() => '') : SHAPES[t].dims.map(() => ''), area: '' };
}
// 넓이(㎡). 치수가 모자라거나 맞지 않으면 0
function shapeArea(s) {
  const v = s.v.map(num);
  if (s.t === 'rect') return r2(v[0] * v[1]);
  if (s.t === 'poly') return r2(num(s.area));
  if (s.t === 'tri') { const [a, b, c] = v, k = (a + b + c) / 2, q = k * (k - a) * (k - b) * (k - c); return a && b && c && q > 0 ? r2(Math.sqrt(q)) : 0; }
  return 0;
}
function shapeProblem(s) {
  if (s.t === 'tri' && s.v.every(num) && !shapeArea(s)) return '세 변의 길이로는 세모가 만들어지지 않습니다. 치수를 확인해 주세요';
  if (s.v.concat(s.t === 'poly' ? [s.area] : []).some(x => String(x).trim() && !num(x))) return '치수는 숫자로 적어 주세요(예: 5.2)';
  return '';
}
const drawNo = i => NUM[i] || `(${i + 1})`;
// 위치도의 "위반면적" 칸에 들어갈 글
function areaLines(shapes) {
  const out = []; let sum = 0, n = 0;
  shapes.forEach((s, i) => { const a = shapeArea(s); if (!a) return; n++; sum = r2(sum + a); const v = s.v.map(x => fmt(num(x)));
    out.push(`${drawNo(i)} ${s.t === 'rect' ? `${v[0]}m × ${v[1]}m` : s.t === 'tri' ? `세모(세 변 ${v.map(x => x + 'm').join(', ')})` : '여러 각'} = ${fmt(a)}㎡`); });
  if (n > 1) out.push(`합계 ${fmt(sum)}㎡`);
  return out.join('\n');
}
const centroid = p => ({ x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length });
// 변마다 적을 치수: [점 a, 점 b, 글]
function edges(s) {
  const p = s.p, L = x => num(x) ? fmt(num(x)) + 'm' : '';
  if (s.t === 'line') return [[p[0], p[1], L(s.v[0])]];
  if (s.t === 'rect') return [[p[0], p[1], L(s.v[0])], [p[1], p[2], L(s.v[1])]];
  return p.map((q, i) => [q, p[(i + 1) % p.length], L(s.v[i])]);
}
function paintShapes(g, shapes, w, h, sel) {
  const u = Math.max(w, h) / 1000, C = '#e11d2e';
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const label = (t, x, y, sz, col) => { g.font = `700 ${sz}px sans-serif`; const hw = g.measureText(t).width / 2 + sz * .3; x = Math.min(w - hw, Math.max(hw, x)); y = Math.min(h - sz * .7, Math.max(sz * .7, y)); g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(x - hw, y - sz * .68, hw * 2, sz * 1.36); g.fillStyle = col; g.fillText(t, x, y); };
  shapes.forEach((s, i) => {
    g.beginPath(); s.p.forEach((q, k) => k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); if (s.t !== 'line') { g.closePath(); g.fillStyle = 'rgba(225,29,46,.18)'; g.fill(); }
    g.strokeStyle = C; g.lineWidth = (i === sel ? 5 : 4) * u; g.stroke();
    if (s.t === 'line') { const [a, b] = s.p, an = Math.atan2(b.y - a.y, b.x - a.x); for (const [q, d] of [[a, 0], [b, Math.PI]]) for (const k of [-.5, .5]) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + Math.cos(an + d + k) * 16 * u, q.y + Math.sin(an + d + k) * 16 * u); g.stroke(); } }
    const c = centroid(s.p);
    for (const [a, b, t] of edges(s)) if (t) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(mx - c.x, my - c.y) || 1, o = s.t === 'line' ? 0 : 20 * u; label(t, mx + (mx - c.x) / d * o, my + (my - c.y) / d * o - (s.t === 'line' ? 24 * u : 0), 26 * u, C); }
    if (s.t !== 'line') { const a = shapeArea(s); label(drawNo(i) + (a ? ` ${fmt(a)}㎡` : ''), c.x, c.y, 28 * u, '#111'); }
  });
  g.restore();
}
// 사진을 알맞은 크기로 줄여 JPEG 로. 촬영 위치(GPS) 같은 숨은 정보는 이 과정에서 모두 없어진다.
const jpegOf = (cv, q = .88) => new Promise((ok, no) => cv.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), no) : no(new Error('사진을 저장하지 못했습니다')), 'image/jpeg', q));
const loadImg = u8 => new Promise((ok, no) => { const url = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })), im = new Image(); im.onload = () => { URL.revokeObjectURL(url); ok(im); }; im.onerror = () => { URL.revokeObjectURL(url); no(new Error('사진을 열 수 없습니다')); }; im.src = url; });
async function shrink(src, sw, sh, max = 2560) { const k = Math.min(1, max / Math.max(sw, sh)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k)); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0, cv.width, cv.height); return jpegOf(cv); }
async function drawnJpeg(orig, shapes) { const im = await loadImg(orig), cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); paintShapes(g, shapes, cv.width, cv.height, -1); return jpegOf(cv); }
