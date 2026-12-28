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
  return { t, p, v: t === 'poly' || t === 'rect' ? p.map(() => '') : SHAPES[t].dims.map(() => ''), d: [], area: '' };
}
// 넓이(㎡). 치수가 모자라거나 맞지 않으면 0
function shapeArea(s) {
  const v = s.v.map(num);
  if (s.t === 'poly' && num(s.area)) return r2(num(s.area)); // 직접 적은 면적이 먼저다
  if (s.t === 'rect' && plainRect(s)) { const [a, b] = rectV(s); return r2(a * b); }
  if (s.t === 'rect' || s.t === 'poly') { const q = solve(s); return q ? r2(Math.abs(cross2(q.p)) / 2) : 0; }
  if (s.t === 'tri') { const [a, b, c] = v, k = (a + b + c) / 2, q = k * (k - a) * (k - b) * (k - c); return a && b && c && q > 0 ? r2(Math.sqrt(q)) : 0; }
  return 0;
}
// 네모의 네 변(위·오른쪽·아래·왼쪽). 비운 변은 마주 보는 변과 같다고 본다
const rectV = s => { const v = [0, 1, 2, 3].map(i => num(s.v[i])); return [v[0] || v[2], v[1] || v[3], v[2] || v[0], v[3] || v[1]]; };
const diagV = s => (s.d || []).map(num);
const plainRect = s => { const v = rectV(s); return v[0] === v[2] && v[1] === v[3] && !diagV(s)[0]; };
const cross2 = p => p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a.x * b.y - b.x * a.y; }, 0);
// 적은 치수로 모양을 정한다 → { p: 꼭짓점(m), est: 어림인지, diag: 쓴 대각선 }. 치수만으로 정해지지 않으면 null (사진에서 길이를 짐작하지 않는다)
function solve(s) {
  const v = s.t === 'rect' ? rectV(s) : s.v.map(num), n = v.length, d = Array.from({ length: n - 3 }, (_, i) => diagV(s)[i] || 0);
  if (v.every(Boolean) && d.every(Boolean)) { const p = fan(s.p, v, d); return p && { p, est: false, diag: d }; }
  if (n === 4 && v.every(Boolean)) { // 대각선이 없으면 네 변으로 만들 수 있는 가장 넓은 모양으로 어림한다
    const [a, b, c, e] = v, same = a === c && b === e, p = turns(s.p).every((t, i, T) => t === T[0]) && fan(s.p, v, [Math.sqrt((a * c + b * e) * (a * e + b * c) / (a * b + c * e))]); return p ? { p, est: !same, diag: [] } : null;
  }
  const q = s.t === 'poly' && square(s.p, v, false); return q ? { p: q.p, est: q.gap > .05, diag: [] } : null;
}
const shapeEst = s => { if (s.t !== 'rect' && s.t !== 'poly' || s.t === 'poly' && num(s.area) || s.t === 'rect' && plainRect(s)) return false; const q = solve(s); return !!q && q.est; };
const turns = p => p.map((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0 ? -1 : 1; });
// 첫 점에서 나가는 대각선으로 세모를 이어 붙인다. 어느 쪽으로 꺾이는지만 사진에서 본다. 세모가 안 되는 치수면 null
function fan(p, v, d) {
  const n = p.length, r = [v[0], ...d, v[n - 1]], q = [{ x: 0, y: 0 }, { x: r[0], y: 0 }]; let th = 0;
  for (let k = 1; k < n - 1; k++) { const a = r[k - 1], b = r[k], c = v[k], cs = (a * a + b * b - c * c) / (2 * a * b); if (!(Math.abs(cs) <= 1 + 1e-3)) return null;
    const A = p[k], B = p[k + 1], O = p[0]; th += Math.acos(Math.max(-1, Math.min(1, cs))) * ((A.x - O.x) * (B.y - O.y) - (A.y - O.y) * (B.x - O.x) < 0 ? -1 : 1); q.push({ x: b * Math.cos(th), y: b * Math.sin(th) }); }
  const t = Math.round(Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) / (Math.PI / 2)) * Math.PI / 2, C = Math.cos(t), N = Math.sin(t); return q.map(o => ({ x: o.x * C - o.y * N, y: o.x * N + o.y * C }));
}
const needDiag = s => s.t === 'poly' && !num(s.area) && s.v.every(num) && !solve(s);
function shapeProblem(s) {
  if (s.t === 'tri' && s.v.every(num) && !shapeArea(s)) return '세 변의 길이로는 세모가 만들어지지 않습니다. 치수를 확인해 주세요';
  if (s.t === 'rect' && !plainRect(s) && rectV(s).every(Boolean) && !solve(s)) return `${diagV(s)[0] ? '네 변과 대각선' : '네 변'}의 길이로는 모양이 만들어지지 않습니다. 치수를 확인해 주세요`;
  if (needDiag(s) && Array.from({ length: s.v.length - 3 }, (_, i) => diagV(s)[i]).every(Boolean)) return '변과 대각선의 길이로는 모양이 만들어지지 않습니다. 치수를 확인해 주세요';
  if (s.v.concat(s.d || [], s.t === 'poly' ? [s.area] : []).some(x => String(x).trim() && !num(x))) return '치수는 숫자로 적어 주세요(예: 5.2)';
  return '';
}
const drawNo = i => NUM[i] || `(${i + 1})`;
// 위치도의 "위반면적" 칸에 들어갈 글
function areaLines(shapes) {
  const out = []; let sum = 0, n = 0;
  shapes.forEach((s, i) => { const a = shapeArea(s); if (!a) return; n++; sum = r2(sum + a); const v = s.v.map(x => fmt(num(x)));
    out.push(`${drawNo(i)} ${s.t === 'rect' ? (plainRect(s) ? rectV(s).slice(0, 2).map(x => fmt(x) + 'm').join(' × ') : `네 변 ${rectV(s).map(x => fmt(x) + 'm').join(', ')}${diagV(s)[0] ? `, 대각선 ${fmt(diagV(s)[0])}m` : ''}`) : s.t === 'tri' ? `세모(세 변 ${v.map(x => x + 'm').join(', ')})` : '여러 각'}${shapeEst(s) ? ' (어림)' : ''} = ${fmt(a)}㎡`); });
  if (n > 1) out.push(`합계 ${fmt(sum)}㎡`);
  return out.join('\n');
}
const centroid = p => ({ x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length });
// 변마다 적을 치수: [점 a, 점 b, 글]
function edges(s) {
  const p = s.p, L = x => num(x) ? fmt(num(x)) + 'm' : '';
  if (s.t === 'line') return [[p[0], p[1], L(s.v[0])]];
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
    if (s.t === 'rect' || s.t === 'poly') diagV(s).forEach((x, j) => { const a = s.p[0], b = s.p[j + 2]; if (!x || j + 2 > s.p.length - 2) return; g.lineWidth = 2.5 * u; g.setLineDash([12 * u, 9 * u]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); label(fmt(x) + 'm', a.x + (b.x - a.x) * .72, a.y + (b.y - a.y) * .72, 24 * u, C); });
    if (s.t !== 'line') { const a = shapeArea(s); label(drawNo(i) + (a ? ` ${fmt(a)}㎡` : ''), c.x, c.y, 28 * u, '#111'); }
  });
  g.restore();
}
// ── 위치도에 들어가는 그림 두 가지: 빨간 점선만 두른 사진, 치수(mm)를 적은 도면 ──
const mm = x => Math.round(num(x) * 1000).toLocaleString('en-US');
const areaShapes = shapes => shapes.map((s, i) => [s, i]).filter(([s]) => s.t !== 'line');
function paintOut(g, shapes, w, h) {
  const u = Math.max(w, h) / 1000, many = areaShapes(shapes).length > 1;
  g.save(); g.strokeStyle = '#f00'; g.fillStyle = '#f00'; g.lineWidth = 4 * u; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (t, x, y) => { g.font = `700 ${34 * u}px sans-serif`; const k = g.measureText(t).width / 2 + 6 * u; x = Math.min(w - k, Math.max(k, x)); y = Math.min(h - 24 * u, Math.max(24 * u, y)); g.lineWidth = 7 * u; g.strokeStyle = '#fff'; g.strokeText(t, x, y); g.fillText(t, x, y); g.strokeStyle = '#f00'; g.lineWidth = 4 * u; };
  shapes.forEach((s, i) => {
    if (s.t === 'line') { const [a, b] = s.p; arrowLine(g, a, b, 16 * u); if (num(s.v[0])) text(mm(s.v[0]), (a.x + b.x) / 2, (a.y + b.y) / 2 - 28 * u); return; }
    g.setLineDash([18 * u, 11 * u]); g.beginPath(); s.p.forEach((q, k) => k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.stroke(); g.setLineDash([]);
    if (many) { const c = centroid(s.p); text(drawNo(i), c.x, c.y); }
  });
  g.restore();
}
function arrowLine(g, a, b, r) { const an = Math.atan2(b.y - a.y, b.x - a.x); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); for (const [q, d] of [[a, 0], [b, Math.PI]]) { g.beginPath(); g.moveTo(q.x, q.y); for (const k of [-.3, .3]) g.lineTo(q.x + Math.cos(an + d + k) * r, q.y + Math.sin(an + d + k) * r); g.closePath(); g.fill(); } }
const LEN = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
// 도면의 꼭짓점(m). 사진은 비스듬하므로 사진의 모양이 아니라 적은 치수로 다시 그린다. 치수가 모자라 그릴 수 없으면 null
function planPts(s) {
  const v = s.v.map(num);
  if (s.t === 'rect' && !plainRect(s)) { const q = solve(s); return q && q.p; }
  if (s.t === 'rect') { const v = rectV(s); if (!v[0] && !v[1]) return null; const a = v[0] || v[1] * 1.5, b = v[1] || v[0] / 1.5; return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: b }, { x: 0, y: b }]; }
  if (s.t === 'tri') { if (!shapeArea(s)) return null; const [a, b, c] = v, x = (b * b + c * c - a * a) / (2 * b), y = Math.sqrt(Math.max(0, c * c - x * x)); return [{ x, y: 0 }, { x: b, y }, { x: 0, y }]; }
  if (s.t === 'poly') { const q = solve(s); return q ? q.p : v.some(Boolean) ? polyPts(s.p, v) : null; }
  return null;
}
// 모든 각이 직각인 모양으로 세운다. 빠진 치수는 나머지로 계산하고, guess 가 아니면 사진에서 짐작하지 않는다
function square(p, v, guess) {
  const n = p.length, E = p.map((a, i) => LEN(a, p[(i + 1) % n]) || 1), k = v.reduce((t, x) => t + x, 0) / v.reduce((t, x, i) => t + (x ? E[i] : 0), 0);
  let D = p.map((a, i) => { const b = p[(i + 1) % n], t = Math.atan2(b.y - a.y, b.x - a.x), q = Math.round(t / (Math.PI / 2)); return Math.abs(t - q * Math.PI / 2) < .6 ? ((q % 4) + 4) % 4 : -1; });
  // 비스듬한 사진이라 가로·세로가 뚜렷하지 않으면 꺾이는 방향만으로 정한다(한 바퀴 돌면 직각이 네 번 남는다)
  if (D.includes(-1) || !D.every((d, i) => (d + 2) % 4 !== D[(i + 1) % n])) { const T = turns(p); if (Math.abs(T.reduce((a, b) => a + b, 0)) !== 4) return null; let d = ((Math.round(Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) / (Math.PI / 2)) % 4) + 4) % 4; D = p.map((_, i) => { if (i) d = (d + T[i] + 4) % 4; return d; }); }
  const L = v.slice(), sg = d => d < 2 ? 1 : -1;
  for (const ax of [0, 1]) { const I = D.map((d, i) => i).filter(i => D[i] % 2 === ax), miss = I.filter(i => !L[i]); const sum = I.reduce((t, i) => t + sg(D[i]) * L[i], 0); if (miss.length === 1) L[miss[0]] = -sum * sg(D[miss[0]]); else if (miss.length && !guess) return null; else for (const i of miss) L[i] = E[i] * k; }
  if (L.every(x => x > 0)) { let x = 0, y = 0; const q = L.map((l, i) => { const o = { x, y }; if (D[i] % 2) y += sg(D[i]) * l; else x += sg(D[i]) * l; return o; }); if (Math.hypot(x, y) <= .02 * L.reduce((a, b) => a + b, 0)) return { p: q.map((o, i) => ({ x: o.x - x * i / n, y: o.y - y * i / n })), gap: Math.hypot(x, y) }; }
  return null;
}
function polyPts(p, v) {
  const n = p.length, E = p.map((a, i) => LEN(a, p[(i + 1) % n]) || 1), k = v.reduce((t, x) => t + x, 0) / v.reduce((t, x, i) => t + (x ? E[i] : 0), 0), r = square(p, v, true); if (r) return r.p;
  // 직각이 아니면 사진의 모양에서 시작해 변의 길이가 치수와 같아지게 조금씩 맞춘다
  const q = p.map(a => ({ x: a.x * k, y: a.y * k }));
  for (let t = 0; t < 600; t++) for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], w = v[i] ? .5 : .02, l = LEN(a, b) || 1e-6, d = (l - (v[i] || E[i] * k)) / l * w; const dx = (b.x - a.x) * d, dy = (b.y - a.y) * d; a.x += dx; a.y += dy; b.x -= dx; b.y -= dy; }
  return q;
}
function paintPlan(g, shapes, w, h) {
  const all = areaShapes(shapes).map(([s, i]) => ({ s, i, p: planPts(s) })).filter(x => x.p); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); if (!all.length) return false;
  const nc = Math.ceil(Math.sqrt(all.length)), nr = Math.ceil(all.length / nc), cw = w / nc, ch = h / nr, u = Math.min(cw, ch) / 1000 * (all.length > 1 ? 1.35 : 1.1);
  g.save(); g.lineJoin = 'miter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.strokeStyle = '#000';
  all.forEach(({ s, i, p }, n) => {
    const xs = p.map(q => q.x), ys = p.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0 || .1, bh = Math.max(...ys) - y0 || .1, m = 150 * u, k = Math.min((cw - 2 * m) / bw, (ch - 2 * m) / bh);
    const ox = cw * (n % nc) + (cw - bw * k) / 2, oy = ch * Math.floor(n / nc) + (ch - bh * k) / 2, P = p.map(q => ({ x: ox + (q.x - x0) * k, y: oy + (q.y - y0) * k }));
    g.lineWidth = 5 * u; g.beginPath(); P.forEach((q, j) => j ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.stroke();
    const turn = P.reduce((t, a, j) => { const b = P[(j + 1) % P.length]; return t + a.x * b.y - b.x * a.y; }, 0) > 0 ? 1 : -1, side = s.t === 'rect' ? (plainRect(s) ? [[2, rectV(s)[0]], [1, rectV(s)[1]]] : rectV(s).map((x, j) => [j, x])) : P.map((_, j) => [j, s.v[j]]);
    if (s.t === 'rect' || s.t === 'poly' && !num(s.area)) diagV(s).forEach((x, j) => { if (!x || j + 2 > P.length - 2) return; const a = P[0], b = P[j + 2]; g.lineWidth = 2 * u; g.setLineDash([12 * u, 9 * u]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); let t = Math.atan2(b.y - a.y, b.x - a.x); if (t > Math.PI / 2 + .01) t -= Math.PI; if (t <= -Math.PI / 2 + .01) t += Math.PI; g.save(); g.translate(a.x + (b.x - a.x) * .62, a.y + (b.y - a.y) * .62); g.rotate(t); g.font = `${40 * u}px sans-serif`; g.fillText(mm(x), 0, -26 * u); g.restore(); });
    for (const [j, val] of side) { if (!num(val)) continue; const a = P[j], b = P[(j + 1) % P.length], l = LEN(a, b) || 1, nx = (b.y - a.y) / l * turn, ny = -(b.x - a.x) / l * turn, off = 38 * u, A = { x: a.x + nx * off, y: a.y + ny * off }, B = { x: b.x + nx * off, y: b.y + ny * off };
      g.lineWidth = 2.5 * u; arrowLine(g, A, B, Math.min(20 * u, l * .3)); let t = Math.atan2(b.y - a.y, b.x - a.x); if (t > Math.PI / 2 + .01) t -= Math.PI; if (t <= -Math.PI / 2 + .01) t += Math.PI;
      g.save(); g.translate((A.x + B.x) / 2 + nx * 34 * u, (A.y + B.y) / 2 + ny * 34 * u); g.rotate(t); g.font = `${46 * u}px sans-serif`; g.fillText(mm(val), 0, 0); g.restore(); }
    if (all.length > 1) { const c = centroid(P); g.font = `${50 * u}px sans-serif`; g.fillText(drawNo(i), c.x, c.y); }
  });
  g.restore(); return true;
}
// 사진과 나란히 놓이므로 도면도 사진과 비슷한 비율로 만든다
async function planJpeg(shapes, w, h) { const cv = document.createElement('canvas'); cv.width = 1200; cv.height = Math.round(1200 * Math.min(1.33, Math.max(.5, h / w))); return paintPlan(cv.getContext('2d'), shapes, cv.width, cv.height) ? jpegOf(cv, .92) : new Uint8Array(); }
// 사진을 알맞은 크기로 줄여 JPEG 로. 촬영 위치(GPS) 같은 숨은 정보는 이 과정에서 모두 없어진다.
const jpegOf = (cv, q = .88) => new Promise((ok, no) => cv.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), no) : no(new Error('사진을 저장하지 못했습니다')), 'image/jpeg', q));
const loadImg = u8 => new Promise((ok, no) => { const url = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })), im = new Image(); im.onload = () => { URL.revokeObjectURL(url); ok(im); }; im.onerror = () => { URL.revokeObjectURL(url); no(new Error('사진을 열 수 없습니다')); }; im.src = url; });
async function shrink(src, sw, sh, max = 2560) { const k = Math.min(1, max / Math.max(sw, sh)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k)); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0, cv.width, cv.height); return jpegOf(cv); }
async function drawnPair(orig, shapes) { const im = await loadImg(orig), cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); paintOut(g, shapes, cv.width, cv.height); return { d: await jpegOf(cv), p: await planJpeg(shapes, cv.width, cv.height) }; }
