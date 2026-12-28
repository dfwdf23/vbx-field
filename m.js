'use strict';
const $ = s => document.querySelector(s);
function h(tag, at, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) { if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'onclick') e.addEventListener('click', ev => { if (e._busy) return; const r = v(ev); if (r && r.then) { e._busy = true; r.catch(fail).finally(() => { e._busy = false; }); } });
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (['value', 'checked', 'disabled', 'hidden'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const kor = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? `${m[1]}. ${+m[2]}. ${+m[3]}.` : ''; };
const when = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
let toastT; const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = bad ? 'bad' : ''; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, bad ? 5000 : 2800); };
const fail = e => { console.error(e); toast(e.message || String(e), true); };
// 물어보는 창. 단추: [글, 값, 모양]
const ask = (title, body, btns = [['확인', true, 'pri']]) => new Promise(ok => { const d = $('#dlg'), end = v => { d.hidden = true; d.replaceChildren(); A.dlg = null; ok(v); }; A.dlg = () => end(null);
  d.replaceChildren(h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true' }, h('h2', {}, title), h('div', { class: 'txt' }, body), h('div', { class: 'btns' }, btns.map(([t, v, c]) => h('button', { class: 'btn ' + (c || ''), onclick: () => end(v) }, t))))); d.hidden = false; });
const busy = async (t, f) => { const c = $('#cover'); c.className = 'busy'; c.replaceChildren(h('div', { class: 'spin' }), h('p', {}, t)); c.hidden = false; try { await new Promise(r => setTimeout(r, 30)); return await f(); } finally { if (c.className === 'busy') { c.hidden = true; c.replaceChildren(); } } };

const A = { link: null, led: null, items: [], tab: 'led', q: '', stage: '', back: null, dlg: null, incoming: null, urls: [] };
const KIND = { map: '위치도', fix: '시정완료' };
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => !!N || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isNew = it => !!it.info; // 대장에서 고르지 않고 새로 찍은 건
const nameOf = it => it.addr || '새로 찍은 건 (지번을 적어 주세요)';
const kindOf = it => isNew(it) ? '새로 찍은 건' : KIND[it.kind];
function page(back, ...kids) { A.urls.splice(0).forEach(u => URL.revokeObjectURL(u)); A.back = back; $('#app').replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); }
const bar = (title, back, right) => h('header', {}, back ? h('button', { class: 'back', 'aria-label': '뒤로', onclick: back }, '‹') : null, h('h1', {}, title), right || null);
const picURL = u8 => { const u = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })); A.urls.push(u); return u; };

// ───────── 비밀번호 ─────────
function pinPad(title, sub, done, extra) {
  let v = ''; const dots = h('div', { class: 'dots', 'aria-label': '비밀번호 6자리' }), msg = h('p', { class: 'msg', role: 'alert' }), draw = () => dots.replaceChildren(...[0, 1, 2, 3, 4, 5].map(i => h('i', { class: i < v.length ? 'on' : '' }))); draw();
  let on = false; const key = async k => { if (on) return; if (k === '<') v = v.slice(0, -1); else if (v.length < 6) v += k; msg.textContent = ''; draw();
    if (v.length === 6) { on = true; const p = v; dots.classList.add('wait'); await new Promise(r => setTimeout(r, 30)); try { await done(p); } catch (e) { msg.textContent = e.message; } finally { v = ''; on = false; dots.classList.remove('wait'); draw(); } } };
  return h('div', { class: 'pin' }, h('div', { class: 'logo' }), h('h1', {}, title), h('p', { class: 'sub' }, sub), dots, msg,
    h('div', { class: 'keys' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', extra ? '*' : '', '0', '<'].map(k => k === '' ? h('span') : k === '*' ? h('button', { class: 'ex', onclick: extra[1] }, extra[0]) : h('button', { 'data-k': k, 'aria-label': k === '<' ? '지우기' : k, onclick: () => { key(k); } }, k === '<' ? '⌫' : k))));
}
const weakPin = p => /^(\d)\1{5}$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
function newPin(title, save) {
  const first = m => page(null, pinPad(title, m || '앱을 열 때 쓸 숫자 6자리를 정해 주세요', async p => { if (weakPin(p)) throw new Error('같은 숫자나 이어지는 숫자는 쓸 수 없습니다');
    page(null, pinPad('한 번 더 눌러 주세요', '같은 숫자 6자리를 눌러 주세요', async q => { if (q !== p) return first('두 번호가 달랐습니다. 처음부터 다시 정해 주세요'); await save(p); })); }));
  first();
}
async function showLock() {
  const c = $('#cover'); if (!c.hidden && c.className === 'lock') return;
  const bio = await V.bioOn(), opened = async () => { c.hidden = true; c.className = ''; c.replaceChildren(); await afterUnlock(); };
  const byBio = async () => { if (await V.unlockBio()) await opened(); };
  c.className = 'lock'; c.replaceChildren(pinPad('위반건축물 현장', '비밀번호 6자리를 눌러 주세요', async p => { await V.unlock(p); await opened(); }, bio ? ['지문·얼굴', byBio] : null)); c.hidden = false;
  if (bio) byBio().catch(fail);
}
async function afterUnlock() {
  if (!A.link && !A.skip) { if (WEB) await BX.take(); A.link = await V.getJ('link'); A.led = await V.getJ('ledger'); await loadItems(); if (!A.link) return WEB ? begin() : welcome(); main(); if (A.led) autoSave().catch(fail); }
  if (A.incoming) { const u = A.incoming; A.incoming = null; await takeLedger(u); }
}
async function loadItems() { A.items = []; for (const k of await V.list('item:')) { const it = await V.getJ(k); if (it) A.items.push(it); } A.items.sort((a, b) => b.at - a.at); }

// ───────── 보관 파일(웹에서만): 닫으면 지워지므로 파일로 저장하고, 다시 켤 때 불러올지 고른다 ─────────
function begin(why) {
  const n = A.items.filter(i => i.state === 'new' && i.pics.length).length;
  page(null, h('div', { class: 'hello' }, h('div', { class: 'logo' }), h('h1', {}, '저장한 정보를 불러올까요?'), h('p', {}, why || '앱을 닫을 때 대장과 사진을 이 휴대폰에서 지웠습니다. 저장해 둔 파일을 고르면 그대로 이어서 쓸 수 있습니다.'),
    n ? h('p', {}, `아직 보내지 않은 사진 ${n}건은 잃지 않게 이 휴대폰에 암호화해 남겨 두었습니다.`) : null,
    h('button', { class: 'btn pri big', id: 'loadBox', onclick: pickBox }, '저장한 파일 불러오기'), h('button', { class: 'btn big', id: 'noLoad', onclick: () => { A.skip = true; main(n ? 'out' : 'led'); } }, '불러오지 않고 시작'),
    h('p', { class: 'asof' }, '파일 이름은 “위반현장보관.vbxs”이고 “파일” 앱에 있습니다. 여러 개면 가장 최근 것을 고르세요. 파일이 없으면 컴퓨터와 다시 연동하면 됩니다.'), h('button', { class: 'btn sm', id: 'relink', onclick: () => scanQR(true) }, '컴퓨터와 다시 연동하기')));
}
async function pickBox() { const f = (await pickFile(null))[0]; if (!f) return; const u = new Uint8Array(await f.arrayBuffer()); if (V.isBox(u)) return loadBox(u, f.name); if (!A.link) throw new Error('앱에서 저장한 보관 파일(.vbxs)을 골라 주세요'); await takeLedger(u); }
async function loadBox(u, name) {
  await busy('불러오는 중', () => V.unpack(u)); A.link = await V.getJ('link'); A.led = await V.getJ('ledger'); await loadItems(); A.skip = false; if (A.link && /\.vbxs$/i.test(name || '')) A.link.box = name.replace(/(?: ?\(\d+\))+(?=\.vbxs$)/i, ''); if (!A.link) return begin('이 파일에는 연동 정보가 없습니다. 더 나중에 저장한 파일을 골라 주세요.');
  main('led'); toast(`불러왔습니다 (대장 ${A.led ? A.led.cases.length.toLocaleString() : 0}건, 사진 ${A.items.length}건)`);
}
// 저장 파일이 쌓이지 않게 이름을 하나로 쓴다(불러온 파일이 있으면 그 이름). 다만 옛 파일을 불러오지 않고 다시 연동했으면, 옛 파일에만 있는 사진을 덮어쓰지 않게 날짜를 붙인다
const BOXNAME = '위반현장보관.vbxs', boxStamp = () => { const d = new Date(); return `위반현장보관_${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.vbxs`; };
async function saveBox() {
  const rev = BX.rev, name = A.link.box || BOXNAME, u = await busy('저장할 파일을 만드는 중', () => V.pack());
  // 아이폰은 웹이 혼자서 파일을 저장하지 못하게 막아 두어, 사용자가 한 번 눌러야 한다. 다른 휴대폰은 묻지 않고 저장한다
  if (isIOS && !(await ask('파일로 저장해 두세요', '앱을 닫으면 대장과 사진이 이 휴대폰에서 지워집니다. 아래 단추를 누르고 “파일에 저장”을 고르세요. 같은 이름의 파일이 있다고 나오면 “대치”를 누르세요. 파일이 하나로 유지됩니다.', [['나중에', false], ['파일로 저장', true, 'pri']]))) return false;
  const r = await handOver(name, u, !isIOS); if (!r) return false;
  if (BX.rev === rev) { BX.saved = rev; BX.need = false; await BX.clear(r === 'shared'); } return true;
}
const autoSave = async force => { if (!WEB || !A.link || !(force ? BX.dirty() : BX.need)) return; if (await saveBox()) { if (['led', 'out', 'set'].includes(A.tab) && $('#keep')) $('#keep').replaceWith(keepBar()); toast('파일로 저장했습니다'); } };
const keepBar = () => { if (!WEB) return null; const n = BX.dirty() ? A.items.filter(i => i.state === 'new' && i.pics.length).length : 0; return h('div', { id: 'keep', class: !A.link || BX.need ? 'no' : '' }, h('span', {}, !A.link ? '저장한 정보를 불러오지 않았습니다' : BX.need ? '대장을 아직 파일로 저장하지 않았습니다' : n ? `대장은 파일로 저장했습니다. 보내지 않은 사진 ${n}건은 암호화해 남겨 두고, 보내면 지웁니다` : '파일로 저장했습니다. 앱을 닫으면 이 휴대폰에서 지워집니다'),
  !A.link ? h('button', { class: 'btn sm', onclick: pickBox }, '불러오기') : BX.need || n ? h('button', { class: BX.need ? 'btn sm pri' : 'btn sm', id: 'saveBox', onclick: () => autoSave(true) }, '파일로 저장') : null); };

// ───────── 처음 한 번: 연동 ─────────
function welcome() {
  if (isIOS && !standalone()) return page(null, h('div', { class: 'hello' }, h('div', { class: 'logo' }), h('h1', {}, '홈 화면에 추가해 주세요'), h('p', {}, '아이폰은 홈 화면에 추가한 앱에서만 쓸 수 있습니다.'),
    h('ol', {}, h('li', {}, '사파리 아래쪽(또는 위쪽)의 ', h('b', {}, '공유'), ' 단추를 누릅니다'), h('li', {}, h('b', {}, '홈 화면에 추가'), '를 누릅니다'), h('li', {}, '홈 화면에 생긴 ', h('b', {}, '위반건축물'), ' 아이콘을 누릅니다'))));
  page(null, h('div', { class: 'hello' }, h('div', { class: 'logo' }), h('h1', {}, '컴퓨터와 연동하기'), h('p', {}, '처음 한 번만 하면 됩니다.'),
    h('ol', {}, h('li', {}, '컴퓨터의 위반건축물 통합관리에서 ', h('b', {}, '휴대폰'), ' 메뉴를 엽니다'), h('li', {}, h('b', {}, '새 휴대폰 연동'), '을 눌러 QR을 띄웁니다'), h('li', {}, '아래 단추를 눌러 그 QR을 찍습니다')),
    h('button', { class: 'btn pri big', id: 'scan', onclick: () => scanQR(false) }, 'QR 찍기')));
}
const parseQR = t => { const m = /^VBXP1\.([0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/.exec(String(t || '').trim()); return m && { dev: m[1], key: m[2] }; };
async function camera(video, big) {
  if (N && !(await new Promise(ok => { const id = 'c' + hex(rnd(6)); V.wait[id] = ok; N.camera(id); }))) throw new Error('카메라를 쓸 수 없습니다. 휴대폰 설정에서 이 앱의 카메라 사용을 허용해 주세요');
  if (!navigator.mediaDevices) throw new Error('이 화면에서는 카메라를 쓸 수 없습니다');
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: big ? 2560 : 1280 }, height: { ideal: big ? 1440 : 720 } } }); }
  catch (e) { throw new Error(e.name === 'NotAllowedError' ? '카메라 사용을 허용해 주세요' : '카메라를 열 수 없습니다. 다른 앱이 쓰고 있으면 닫아 주세요'); }
  video.srcObject = st; video.setAttribute('playsinline', ''); video.muted = true; await video.play(); return () => st.getTracks().forEach(t => t.stop());
}
async function scanQR(again) {
  const video = h('video', { playsinline: true, muted: true }); let stop = () => {}, run = true, seen = false; const quit = () => { run = false; stop(); again ? (A.link || A.skip ? settings() : begin()) : welcome(); }; A.stopCam = () => { run = false; stop(); };
  page(quit, h('div', { class: 'cam' }, video, h('div', { class: 'frame' }), h('p', { class: 'hint' }, '컴퓨터 화면의 QR을 네모 안에 맞춰 주세요'), h('button', { class: 'close', 'aria-label': '닫기', onclick: quit }, '×')));
  try { stop = await camera(video); } catch (e) { fail(e); return quit(); }
  if (!run) return stop();
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  while (run) { await new Promise(r => setTimeout(r, 120)); const w = video.videoWidth, hh = video.videoHeight; if (!w) continue; const k = Math.min(1, 800 / Math.max(w, hh)); cv.width = w * k; cv.height = hh * k; g.drawImage(video, 0, 0, cv.width, cv.height);
    const im = g.getImageData(0, 0, cv.width, cv.height), r = jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' }); if (!r || !r.data) continue;
    const L = parseQR(r.data); if (!L) { if (!seen) { seen = true; toast('연동 QR이 아닙니다. 컴퓨터의 휴대폰 메뉴에 뜬 QR을 찍어 주세요', true); setTimeout(() => { seen = false; }, 4000); } continue; }
    run = false; stop(); return linkWith(L, again); }
}
async function linkWith(L, again) {
  const link = { ...L, phone: hex(rnd(8)), at: Date.now(), ...(WEB ? { box: !again ? BOXNAME : A.link ? A.link.box || BOXNAME : boxStamp() } : {}) };
  if (again) { await V.putJ('link', link); await V.del('ledger'); A.link = link; A.led = null; toast('다시 연동했습니다. 대장을 새로 받아 주세요'); return main('led'); }
  newPin('비밀번호 정하기', async pin => { await V.create(pin); await V.putJ('link', link); A.link = link; A.led = null; A.items = []; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (V.bioReady() && await ask('지문·얼굴로 열기', '다음부터 비밀번호 대신 휴대폰의 지문·얼굴(또는 화면 잠금)로 열 수 있습니다.', [['나중에', false], ['켜기', true, 'pri']])) try { await V.enableBio(pin); } catch (e) { fail(e); }
    main('led'); await ask('연동했습니다', '이제 컴퓨터에서 [대장 보내기]로 만든 파일을 카톡이나 메일로 받아 이 앱에서 열어 주세요.'); });
}

// ───────── 큰 화면 셋: 대장 · 보낼 것 · 설정 ─────────
function main(tab) { if (tab) A.tab = tab; ({ led: ledger, out: outbox, set: settings })[A.tab](); }
const unsent = () => A.items.filter(i => i.state === 'new' && i.pics.length && i.addr);
const tabs = () => h('nav', {}, [['led', '대장'], ['out', '보낼 것'], ['set', '설정']].map(([k, t]) => h('button', { class: A.tab === k ? 'on' : '', 'data-tab': k, onclick: () => main(k) }, t, k === 'out' && unsent().length ? h('i', {}, unsent().length) : null)));
function pickFile(accept, multiple) { return new Promise(ok => { const i = h('input', { type: 'file', accept, multiple, hidden: true, onchange: () => { ok([...i.files]); i.remove(); } }); document.body.append(i); i.click(); }); }
async function pickLedger() { const f = (await pickFile(null))[0]; if (f) await takeLedger(new Uint8Array(await f.arrayBuffer()), f.name); }
async function takeLedger(u, name) {
  if (V.isBox(u)) { if (!WEB) return toast('이 앱에서 열 수 있는 파일이 아닙니다', true); return loadBox(u, name).catch(fail); } if (!A.link) return begin('대장 파일을 열려면 연동 정보가 있어야 합니다. 저장한 파일을 먼저 불러와 주세요.');
  try {
    const d = JSON.parse(td.decode(await VF.open(A.link, 'ledger', u))); if (d.v !== 1 || !Array.isArray(d.cases)) throw new Error('대장 파일의 내용이 올바르지 않습니다');
    if (A.led && A.led.at > d.at && !(await ask('더 오래된 대장입니다', `지금 대장은 ${when(A.led.at)}, 고른 파일은 ${when(d.at)}에 만든 것입니다. 바꿀까요?`, [['그대로 두기', false], ['바꾸기', true, 'pri']]))) return;
    await V.putJ('ledger', d); A.led = d; const got = new Set(d.got || []); for (const it of A.items) if (it.state !== 'got' && got.has(it.id)) { it.state = 'got'; await saveItem(it); }
    main('led'); toast(`대장을 받았습니다 (${d.cases.length.toLocaleString()}건)`); await autoSave();
  } catch (e) { fail(e); }
}
const nz = s => String(s || '').replace(/\s+/g, '').toLowerCase();
const newBtn = () => h('button', { class: 'btn pri big', id: 'fresh', onclick: startNew }, '사진 찍고 새로 등록');
function ledger() {
  A.tab = 'led'; const L = A.led, list = h('div', { class: 'list' }), more = h('button', { class: 'btn wide', hidden: true }, '더 보기'); let lim = 60;
  const stages = L ? [...new Set(L.cases.map(c => c.stage))] : [];
  const draw = () => { const q = nz(A.q), rows = L.cases.filter(c => (!A.stage || c.stage === A.stage) && (!q || nz(c.addr + c.dong + c.owner + c.no + c.type).includes(q)));
    list.replaceChildren(...(rows.length ? rows.slice(0, lim).map(c => h('button', { class: 'row', 'data-id': c.id, onclick: () => detail(c.id) }, h('b', {}, c.addr || '(주소 없음)'), h('span', {}, [c.owner, c.type, c.area ? `${c.area}㎡` : ''].filter(Boolean).join(' · ')), h('em', { class: 'st' }, c.stage))) : [h('p', { class: 'empty' }, '찾는 건이 없습니다')])); more.hidden = rows.length <= lim; cnt.textContent = `${rows.length.toLocaleString()}건`; };
  const cnt = h('span'); more.addEventListener('click', () => { lim += 100; draw(); });
  page(null, bar('위반 대장', null, h('button', { class: 'btn sm', id: 'newLed', onclick: pickLedger }, '대장 새로 받기')), keepBar(),
    h('div', { class: 'acts' }, newBtn()), L ? [h('p', { class: 'asof' }, `${when(L.at)} 기준 · `, cnt), h('input', { class: 'search', type: 'search', placeholder: '지번·건축주로 찾기', value: A.q, oninput: e => { A.q = e.target.value; lim = 60; draw(); } }),
      h('div', { class: 'chips' }, ['', ...stages].map(s => h('button', { class: A.stage === s ? 'on' : '', onclick: () => { A.stage = s; ledger(); } }, s || '전체'))), list, more]
      : h('div', { class: 'empty' }, h('h2', {}, '아직 받은 대장이 없습니다'), h('p', {}, '대장이 없어도 위의 단추로 사진을 찍고 도면을 그릴 수 있습니다.'), h('p', {}, '대장을 보려면 컴퓨터의 휴대폰 메뉴에서 [대장 보내기]를 눌러 파일을 만들고, 카톡이나 메일로 이 휴대폰에 보내 주세요.'), h('p', {}, N ? '받은 파일을 누르면 이 앱으로 열립니다. 안 열리면 아래 단추로 고르세요.' : '받은 파일을 “파일” 앱에 저장한 뒤 아래 단추로 고르세요.'), h('button', { class: 'btn big', onclick: pickLedger }, '대장 파일 고르기')), tabs());
  if (L) draw();
}
function detail(id) {
  const c = A.led.cases.find(x => x.id === id); if (!c) return ledger();
  const r = (k, v) => v ? [h('dt', {}, k), h('dd', {}, v)] : null, mine = A.items.filter(i => i.case === id);
  page(ledger, bar(c.addr || '(주소 없음)', ledger), h('div', { class: 'acts' }, h('button', { class: 'btn pri', id: 'goMap', onclick: () => startItem(c, 'map') }, '위반도면 그리기'), h('button', { class: 'btn ok', id: 'goFix', onclick: () => startItem(c, 'fix') }, '시정완료 사진')),
    h('section', {}, h('dl', {}, r('관리번호', c.no), r('건축주', c.owner), r('처리단계', c.stage), r('기한', kor(c.due)), r('위반유형', c.type), r('구조·용도', [c.str, c.use].filter(Boolean).join(' · ')), r('면적', c.area ? c.area + '㎡' : ''), r('접수일', kor(c.recv)), r('내용', c.desc))),
    (c.units || []).length ? h('section', {}, h('h2', {}, '동(층)별 개요'), c.units.map(u => h('p', {}, u))) : null,
    (c.hist || []).length ? h('section', {}, h('h2', {}, '처분 이력'), [...c.hist].sort((a, b) => String(b[0]).localeCompare(a[0])).map(x => h('p', {}, `${kor(x[0])} ${x[1]}${x[2] ? ` (기한 ${kor(x[2])})` : ''}`))) : null,
    mine.length ? h('section', {}, h('h2', {}, '이 휴대폰에서 찍은 것'), mine.map(itemRow)) : null);
}

// ───────── 찍기 ─────────
async function startItem(c, kind) {
  let it = A.items.find(i => i.case === c.id && i.kind === kind && i.state === 'new');
  if (!it) { it = { id: hex(rnd(8)), case: c.id, addr: c.addr, kind, date: ymd(new Date()), at: Date.now(), note: '', state: 'new', pics: [] }; if (kind === 'fix') { const g = fixGroups(c.tbl); it.fix = g.length === 1 ? g[0].map(i => ({ i, u: c.tbl[i].u })) : []; } } // 고를 것이 하나뿐이면 미리 체크
  it.pics.length ? itemPage(it) : shoot(it);
}
// 시정완료: 대장의 동(층)별 위반면적 표에서 시정한 줄을 고른다. 이미 시정한 줄과 적법한 기존 부분은 고르지 않는다. 면적 칸이 합쳐진 줄은 함께 고른다
const fixGroups = t => { const g = []; (t || []).forEach((r, i) => { if (r.g && g.length) g[g.length - 1].push(i); else g.push([i]); }); return g.map(x => x.filter(i => !t[i].x && t[i].u[0].trim() !== '기존')).filter(x => x.length); };
// 고른 줄 찾기(컴퓨터의 phMatch 와 같다): 자리와 글자가 모두 같은 줄을 먼저, 그다음 글자가 같은 다른 줄. 못 찾은 것은 lost
function fixMatch(rows, fix) {
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), on = new Set(), late = []; let lost = 0;
  for (const f of fix || []) if (rows[f.i] && !on.has(f.i) && same(rows[f.i], f.u)) on.add(f.i); else late.push(f);
  for (const f of late) { const i = rows.findIndex((r, n) => !on.has(n) && same(r, f.u)); if (i >= 0) on.add(i); else lost++; }
  return { on, lost };
}
const fixArea = (t, on) => fmt(r2([...on].reduce((s, i) => s + (t[i].g ? 0 : parseFloat(t[i].u[5].replace(/,/g, '')) || 0), 0)));
function fixTable(it, ro) {
  const c = A.led && A.led.cases.find(x => x.id === it.case); if (!c) return null; const t = c.tbl || [], gs = fixGroups(t);
  if (!t.length) return (c.units || []).length ? h('p', { class: 'asof', id: 'fixOld' }, '컴퓨터에서 대장을 새로 받으면 동별 위반면적 표에서 시정한 부분을 고를 수 있습니다.') : null;
  const { on } = fixMatch(t.map(r => r.u), it.fix), sum = h('p', { class: 'total', id: 'fixSum' }), bs = new Map();
  const all = gs.flat(), draw = () => { for (const [i, b] of bs) b.checked = on.has(i); sum.textContent = on.size ? `체크한 ${on.size}줄 · ${fixArea(t, on)}㎡` : '시정한 부분을 체크해 주세요'; };
  const put = () => { it.fix = [...on].sort((a, b) => a - b).map(i => ({ i, u: t[i].u })); draw(); saveItem(it).catch(fail); };
  const row = (r, i) => { const g = gs.find(x => x.includes(i)), u = r.u, b = h('input', { type: 'checkbox', 'data-fix': i, disabled: ro || !g, onchange: e => { for (const k of g) e.target.checked ? on.add(k) : on.delete(k); put(); } }); if (g) bs.set(i, b);
    return h('label', { class: g ? '' : 'off' }, b, h('span', {}, h('b', {}, [u[1] && (/동$/.test(u[1]) ? u[1] : u[1] + '동'), u[2] && (/층$/.test(u[2]) ? u[2] : u[2] + '층'), u[0]].filter(Boolean).join(' ') || `${i + 1}번째 줄`), h('small', {}, [u[3], u[4], u[6]].filter(Boolean).join(' · '), r.x ? ` · 이미 시정(${kor(r.x)})` : u[0].trim() === '기존' ? ' · 적법한 부분' : '')), h('em', {}, r.g ? '위와 합침' : u[5] ? u[5] + '㎡' : '')); };
  const el = h('section', { class: 'fix', id: 'fixTbl' }, h('div', { class: 'fh' }, h('b', {}, '시정한 부분 (동별 위반면적 표)'), !ro && gs.length > 1 ? h('button', { class: 'btn sm', id: 'fixAll', onclick: () => { const full = all.every(i => on.has(i)); on.clear(); if (!full) all.forEach(i => on.add(i)); put(); } }, '모두') : null), t.map(row), sum);
  draw(); return el;
}
const fixAsk = async it => { const c = A.led && A.led.cases.find(x => x.id === it.case); return it.kind !== 'fix' || !c || !fixGroups(c.tbl).length || fixMatch(c.tbl.map(r => r.u), it.fix).on.size > 0 || ask('시정한 부분을 고르지 않았습니다', '동별 위반면적 표에서 시정한 부분을 체크하면 공문의 표에 그대로 들어갑니다. 고르지 않으면 컴퓨터에서 골라야 합니다.', [['고르기', false], ['이대로 두기', true]]); };
// 대장에서 고르지 않고 바로 찍기: 사진 → 도면·치수 → 현장 정보
const startNew = () => shoot({ id: hex(rnd(8)), case: '', addr: '', kind: 'map', date: ymd(new Date()), at: Date.now(), note: '', state: 'new', pics: [], info: { articles: [], period: 30 } });
const saveItem = async it => { await V.putJ('item:' + it.id, it, it.state === 'new'); if (!A.items.includes(it)) A.items.unshift(it); };
async function addPhoto(it, src, w, hh) {
  if (it.pics.length >= 10) throw new Error('한 건에 사진은 10장까지 넣을 수 있습니다');
  const o = await shrink(src, w, hh), p = { id: hex(rnd(6)), shapes: [], note: '', o: o.length }; await V.put(`pic:${it.id}:${p.id}`, o); it.pics.push(p); await saveItem(it); return p;
}
async function shoot(it) {
  const back = () => { A.stopCam(); it.pics.length ? itemPage(it) : A.led && A.led.cases.some(c => c.id === it.case) ? detail(it.case) : main(isNew(it) ? 'led' : 'out'); };
  const video = h('video', { playsinline: true, muted: true }); let stop = () => {}, live = true; A.stopCam = () => { live = false; stop(); };
  const done = async p => { A.stopCam(); it.kind === 'map' ? editor(it, p) : itemPage(it); };
  const album = async () => { const f = (await pickFile('image/*'))[0]; if (!f) return; await busy('사진을 불러오는 중', async () => { const url = URL.createObjectURL(f), im = new Image(); try { await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('열 수 없는 사진입니다. jpg나 png 사진을 골라 주세요')); im.src = url; }); await done(await addPhoto(it, im, im.naturalWidth, im.naturalHeight)); } finally { URL.revokeObjectURL(url); } }); };
  page(back, h('div', { class: 'cam' }, video, h('p', { class: 'hint' }, isNew(it) ? '위반 부분이 잘 보이게 찍어 주세요' : `${KIND[it.kind]} · ${it.addr}`), h('button', { class: 'close', 'aria-label': '닫기', onclick: back }, '×'),
    h('div', { class: 'shot' }, h('button', { class: 'alb', id: 'album', onclick: album }, '사진첩'), h('button', { class: 'shutter', id: 'shutter', 'aria-label': '찍기', onclick: async () => { if (!video.videoWidth) return; const cv = document.createElement('canvas'); cv.width = video.videoWidth; cv.height = video.videoHeight; cv.getContext('2d').drawImage(video, 0, 0); await done(await addPhoto(it, cv, cv.width, cv.height)); } }), h('span', { class: 'alb' }))));
  try { stop = await camera(video, true); if (!live) stop(); } catch (e) { toast(e.message + ' (사진첩에서 고를 수 있습니다)', true); }
}
function itemPage(it) {
  const ro = it.state !== 'new', back = () => A.led && A.led.cases.some(c => c.id === it.case) && A.tab === 'led' ? detail(it.case) : main('out');
  const grid = h('div', { class: 'grid' }); page(back, bar(isNew(it) ? '새로 찍은 건' : `${KIND[it.kind]} 사진`, back), h('p', { class: 'asof' }, `${nameOf(it)} · ${kor(it.date)} 촬영`), grid,
    it.kind === 'fix' ? fixTable(it, ro) : null,
    it.kind === 'fix' ? h('label', { class: 'f' }, '시정 내용', h('textarea', { id: 'fixNote', rows: 3, disabled: ro, placeholder: '예) 무단 증축 부분 철거', onchange: e => { it.note = e.target.value.slice(0, 1000); saveItem(it).catch(fail); } }, it.note)) : null,
    ro ? h('p', { class: 'asof' }, '이미 보낸 것이라 고칠 수 없습니다. 고치려면 새로 찍어 주세요.') : h('div', { class: 'acts' }, h('button', { class: 'btn', id: 'addPic', onclick: () => shoot(it) }, '사진 더 찍기'), isNew(it) ? h('button', { class: 'btn pri', id: 'goInfo', onclick: () => infoPage(it) }, it.addr ? '현장 정보 고치기' : '다음: 현장 정보') : h('button', { class: 'btn pri', id: 'itemDone', onclick: async () => { document.activeElement && document.activeElement.blur(); if (!(await fixAsk(it))) return; main('out'); await autoSave(); } }, '다 했습니다')));
  it.pics.forEach(async (p, i) => { const im = h('img', { alt: `사진 ${i + 1}` }), a = areaLines(p.shapes);
    grid.append(h('figure', {}, im, h('figcaption', {}, [capOf(it, i), a].filter(Boolean).join('\n') || (it.kind === 'map' ? '도면 없음' : `사진 ${i + 1}`)), ro ? null : h('div', { class: 'btns' }, it.kind === 'map' ? h('button', { class: 'btn sm', onclick: () => editor(it, p) }, '도면 고치기') : null,
      h('button', { class: 'btn sm bad', onclick: async () => { if (!(await ask('사진을 지울까요?', '지운 사진은 되돌릴 수 없습니다.', [['취소', false], ['지우기', true, 'bad']]))) return; dropPic(it, p); await saveItem(it); await V.del(`pic:${it.id}:${p.id}`); it.pics.length ? itemPage(it) : (await dropItem(it), main('out')); } }, '지우기'))));
    try { const o = await V.get(`pic:${it.id}:${p.id}`); if (o) { const r = p.shapes.length ? await drawnPair(o, p.shapes) : null; im.src = picURL(r ? r.d : o); if (r && r.p.length) im.after(h('img', { class: 'plan', alt: '치수 도면', src: picURL(r.p) })); } } catch (e) { fail(e); } });
}
const dropItem = async it => { for (const p of it.pics) await V.del(`pic:${it.id}:${p.id}`); await V.del('item:' + it.id); A.items = A.items.filter(x => x !== it); };

// ───────── 현장 정보 (새로 찍은 건) ─────────
const VTYPES = ['무단증축', '무단신축', '무단용도변경', '무단대수선', '가설건축물', '조경·공지 훼손', '기타'], UKINDS = ['증축', '신축', '개축', '용도변경', '대수선', '가설건축물', '기존'];
const ARTICLES = ['제11조(건축허가)', '제14조(건축신고)', '제16조(허가·신고사항의 변경)', '제19조(용도변경)', '제20조(가설건축물)', '제22조(건축물의 사용승인)', '제42조(대지의 조경)', '제44조(대지와 도로의 관계)', '제46조(건축선의 지정)', '제47조(건축선에 따른 건축제한)', '제55조(건축물의 건폐율)', '제56조(건축물의 용적률)', '제58조(대지 안의 공지)', '제60조(건축물의 높이 제한)', '제61조(일조 등의 확보를 위한 높이 제한)', '제83조(옹벽 등의 공작물에의 준용)'];
// 사진마다 표의 한 줄. 면적은 도면에서 계산한 값이고, 직접 적으면 그 값을 쓴다
// "사진 ○의 정보와 동일"(p.same = 기준 사진 번호): 구분·용도·구조·동·층·행위년도만 같게 쓴다. 사진마다 다른 위반이므로 면적과 표의 줄은 따로다
const rootOf = (it, p) => { for (let n = 0; n < it.pics.length && p.same; n++) { const r = it.pics.find(x => x.id === p.same); if (!r) break; p = r; } return p; };
const areaOf = p => p.u && p.u.area != null ? p.u.area : (a => a ? fmt(a) : '')(p.shapes.reduce((n, s) => r2(n + shapeArea(s)), 0));
const unitOf = (it, p) => { const a = num(areaOf(p)), u = rootOf(it, p).u || {}; return a ? { kind: u.kind || '증축', dong: u.dong || '', floor: u.floor || '', use: u.use || '', structure: u.structure || '', area: fmt(a), year: u.year || '' } : null; };
const capOf = (it, i) => { const p = it.pics[i], u = rootOf(it, p).u; return isNew(it) && /^\d*$/.test(p.note || '') ? [i + 1, u && u.use, u && u.structure].filter(Boolean).join(' ') : p.note; };
// 사진을 뺀다. 기준 사진이면 그 정보를 쓰던 사진 가운데 맨 앞 것이 이어받는다(면적은 자기 것)
function dropPic(it, p) {
  const kids = it.pics.filter(x => x.same === p.id), to = p.same || (kids[0] && kids[0].id);
  if (kids.length && !p.same) { kids[0].u = { ...p.u, area: kids[0].u && kids[0].u.area }; delete kids[0].same; }
  for (const k of kids) if (k.id !== to) k.same = to;
  it.pics = it.pics.filter(x => x !== p);
}
function infoPage(it) {
  const f = it.info, t = v => v.replace(/\s+/g, ' ').trim(), keep = () => saveItem(it).catch(fail), back = () => itemPage(it);
  const txt = (label, id, val, set, ph, at) => h('label', { class: 'f' }, label, h('input', { type: 'text', id, autocomplete: 'off', maxlength: 40, value: val || '', placeholder: ph, onchange: e => { set(t(e.target.value)); keep(); }, ...at }));
  const pickOne = (label, id, val, opts, set) => { const s = h('select', { id, onchange: e => { set(e.target.value); keep(); } }, opts.map(([v, n]) => h('option', { value: v }, n))); s.value = String(val); return h('label', { class: 'f' }, label, s); };
  const same = h('p', { class: 'asof' }), chk = () => { const k = nz(it.addr); same.textContent = k && A.led && A.led.cases.some(c => { const a = nz(c.addr); return a === k || a.endsWith(k) || k.endsWith(a); }) ? '대장에 같은 지번이 있습니다. 컴퓨터에서 받을 때 그 건에 넣을지 새로 등록할지 물어봅니다.' : ''; };
  const units = h('div'), drawUnits = () => units.replaceChildren(...it.pics.map((p, i) => { const u = p.u = p.u || {}, set = k => v => { u[k] = v; }, r = rootOf(it, p), area = txt('면적 (㎡)', `inArea${i}`, areaOf(p), v => { u.area = v; }, '', { inputmode: 'decimal', maxlength: 10 });
    const pick = i ? pickOne('이 사진의 정보', `inSame${i}`, r === p ? '' : r.id, [['', '직접 적기'], ...it.pics.slice(0, i).flatMap((x, k) => rootOf(it, x) === x ? [[x.id, `사진 ${k + 1}의 정보와 동일`]] : [])], v => { if (v) p.same = v; else delete p.same; drawUnits(); }) : null;
    if (r !== p) return h('section', { class: 'unit' }, h('h2', {}, `사진 ${i + 1}의 건축물`), pick, area, h('p', { class: 'asof' }, `구분·용도·구조·동·층·행위년도는 사진 ${it.pics.indexOf(r) + 1}과 같게 씁니다. 면적은 이 사진 것이고, 위치도와 공문의 표에도 따로 들어갑니다.`));
    return h('section', { class: 'unit' }, h('h2', {}, `사진 ${i + 1}의 건축물`), pick, h('div', { class: 'dims' }, pickOne('구분', `inKind${i}`, u.kind || '증축', UKINDS.map(x => [x, x]), set('kind')),
      area, txt('용도', `inUse${i}`, u.use, set('use'), '예) 창고'), txt('구조', `inStr${i}`, u.structure, set('structure'), '예) 철골조'), txt('동', `inDong${i}`, u.dong, set('dong'), '예) 1'), txt('층', `inFloor${i}`, u.floor, set('floor'), '예) 1'), txt('행위년도', `inYear${i}`, u.year, set('year'), '예) 2024년')), h('p', { class: 'asof' }, '면적이 비어 있으면 공문의 표에 넣지 않습니다.')); }));
  drawUnits();
  page(back, bar('현장 정보', back),
    h('section', {}, h('h2', {}, '위치와 건축주'), txt('지번 (꼭 적어 주세요)', 'inAddr', it.addr, v => { it.addr = v; chk(); }, '예) ○○읍 ○○리 123-4', { maxlength: 200 }), same, txt('건축주', 'inOwner', f.owner, v => { f.owner = v; }, '모르면 비워 두세요', { maxlength: 60 }), txt('건축주 주소', 'inOwnerAddr', f.ownerAddr, v => { f.ownerAddr = v; }, '모르면 비워 두세요', { maxlength: 200 }), txt('지역지구', 'inZone', f.zone, v => { f.zone = v; }, '예) 계획관리지역', { maxlength: 100 })),
    units,
    h('section', {}, h('h2', {}, '위반 내용'), pickOne('위반유형', 'inType', f.vtype || '', [['', '고르지 않음'], ...VTYPES.map(x => [x, x])], v => { f.vtype = v; }), h('p', { class: 'f' }, '위반조항 (건축법)'),
      h('div', { class: 'arts' }, ARTICLES.map(a => h('label', {}, h('input', { type: 'checkbox', value: a, checked: f.articles.includes(a), onchange: e => { f.articles = ARTICLES.filter(x => x === a ? e.target.checked : f.articles.includes(x)); keep(); } }), a))),
      pickOne('시정기간 (의견제출 기한)', 'inPeriod', f.period, [10, 15, 20, 30, 60, 90].map(n => [n, `${n}일`]), v => { f.period = +v; }), h('label', { class: 'f' }, '메모', h('textarea', { id: 'inNote', rows: 2, maxlength: 1000, onchange: e => { it.note = e.target.value.slice(0, 1000); keep(); } }, it.note))),
    h('p', { class: 'asof' }, '컴퓨터에서 받으면 대장에 새 건으로 올리고 위치도, 사전통지 공문, 처분사전통지서를 만듭니다. 건축주와 위반조항이 비어 있으면 컴퓨터에서 물어본 뒤 만듭니다.'),
    h('div', { class: 'acts' }, h('button', { class: 'btn pri big', id: 'infoDone', onclick: async () => { const a = document.activeElement; if (a) a.blur(); if (!it.addr) { $('#inAddr').focus(); return toast('지번을 적어 주세요', true); } const bad = it.pics.findIndex(p => { const x = String(areaOf(p)).trim(); return x && !num(x); }); if (bad >= 0) { $(`#inArea${bad}`).focus(); return toast('면적은 숫자로 적어 주세요(예: 16.12)', true); } await saveItem(it); main('out'); await autoSave(); } }, '다 적었습니다')));
  chk();
}

// ───────── 도면 그리기 ─────────
async function editor(it, pic) {
  const shapes = structuredClone(pic.shapes); let sel = shapes.length - 1, dirty = false, hot = null;
  const im = await loadImg(await V.get(`pic:${it.id}:${pic.id}`)), W = im.naturalWidth, H = im.naturalHeight, cv = h('canvas', { id: 'board' }), g = cv.getContext('2d'), form = h('div', { class: 'form' }), wrap = h('div', { class: 'board' }, cv);
  let k = 1, drag = null; const dpr = Math.min(3, devicePixelRatio || 1);
  const fit = () => { const bw = wrap.clientWidth, bh = Math.max(220, innerHeight * .52); k = Math.min(bw / W, bh / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; cv.width = Math.round(W * k * dpr); cv.height = Math.round(H * k * dpr); draw(); };
  const draw = () => { g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); g.drawImage(im, 0, 0); paintShapes(g, shapes, W, H, sel);
    const s = shapes[sel]; if (s && hot && s.p[hot[0]] && s.p[hot[1]]) { g.beginPath(); g.moveTo(s.p[hot[0]].x, s.p[hot[0]].y); g.lineTo(s.p[hot[1]].x, s.p[hot[1]].y); g.lineWidth = 6 / k; g.strokeStyle = '#1f6feb'; g.stroke(); }
    if (s) s.p.forEach((q, i) => { g.beginPath(); g.arc(q.x, q.y, 9 / k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 / k; g.strokeStyle = '#1f6feb'; g.stroke(); if (s.t === 'poly') { g.fillStyle = '#1f6feb'; g.font = `700 ${11 / k}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, q.x, q.y); } });
    if (drag && drag.i >= 0) { const q = s.p[drag.i], R = 52 / k, z = 2.2, left = q.x * k > cv.clientWidth / 2, cx = left ? R + 8 / k : W - R - 8 / k, cy = R + 8 / k; g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.fillStyle = '#fff'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); g.translate(cx - q.x * z, cy - q.y * z); g.scale(z, z); g.drawImage(im, 0, 0); g.restore(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.lineWidth = 3 / k; g.strokeStyle = '#1f6feb'; g.stroke(); g.beginPath(); g.moveTo(cx - 9 / k, cy); g.lineTo(cx + 9 / k, cy); g.moveTo(cx, cy - 9 / k); g.lineTo(cx, cy + 9 / k); g.lineWidth = 2 / k; g.strokeStyle = '#e11d2e'; g.stroke(); } };
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; }, clampPt = q => ({ x: Math.min(W, Math.max(0, q.x)), y: Math.min(H, Math.max(0, q.y)) });
  const inside = (p, q) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > q.y) !== (p[j].y > q.y) && q.x < (p[j].x - p[i].x) * (q.y - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c; return c; };
  const segD = (a, b, q) => { const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, t = l ? Math.max(0, Math.min(1, ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / l)) : 0; return Math.hypot(a.x + t * (b.x - a.x) - q.x, a.y + t * (b.y - a.y) - q.y); };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); const q = at(e); let best = -1, bd = 30 / k; const s = shapes[sel]; if (s) s.p.forEach((p, i) => { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; best = i; } });
    if (best < 0) { let hit = -1; for (let i = shapes.length - 1; i >= 0 && hit < 0; i--) { const x = shapes[i]; if (x.t === 'line' ? segD(x.p[0], x.p[1], q) < 24 / k : inside(x.p, q)) hit = i; } if (hit < 0) return; if (hit !== sel) { sel = hit; panel(); } }
    drag = { i: best, q, p: structuredClone(shapes[sel].p) }; cv.setPointerCapture(e.pointerId); draw(); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const q = at(e), s = shapes[sel], dx = q.x - drag.q.x, dy = q.y - drag.q.y; dirty = true;
    if (drag.i >= 0) s.p[drag.i] = clampPt({ x: drag.p[drag.i].x + dx, y: drag.p[drag.i].y + dy });
    else { const xs = drag.p.map(p => p.x), ys = drag.p.map(p => p.y), mx = Math.max(-Math.min(...xs), Math.min(W - Math.max(...xs), dx)), my = Math.max(-Math.min(...ys), Math.min(H - Math.max(...ys), dy)); s.p = drag.p.map(p => ({ x: p.x + mx, y: p.y + my })); } draw(); });
  const up = () => { if (drag) { drag = null; draw(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  // e: 이 칸이 가리키는 변(점 두 개). 칸을 누르면 사진에서 그 변을 파랗게 보여 준다
  const inp = (label, val, set, e2) => h('label', { class: 'f' }, label, h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: 10, value: val || '', placeholder: 'm', onfocus: () => { hot = e2 || null; draw(); }, onblur: () => { hot = null; draw(); }, oninput: e => { set(e.target.value); dirty = true; draw(); sum(); } }));
  const diag = h('div', { id: 'diag' });
  const plan = h('canvas', { id: 'plan', class: 'plan', width: 800, height: 600 }), total = h('p', { class: 'total' }), sum = () => { paintPlan(plan.getContext('2d'), shapes, 800, 600); const s = shapes[sel], bad = s && shapeProblem(s); total.className = 'total' + (bad ? ' bad' : ''); diag.hidden = !(s && (s.t === 'rect' || s.t === 'poly' && (s.p.length === 4 || needDiag(s) || shapeEst(s) || s.d.some(num)))); total.textContent = bad || [areaLines(shapes), s && needDiag(s) ? '변만으로는 면적이 정해지지 않습니다. 대각선을 재서 적어 주세요. 모든 각이 직각이면 변의 치수를 다시 확인해 주세요' : s && shapeEst(s) ? (s.p.length === 4 ? '네 변만으로 어림한 면적이라 실제보다 조금 클 수 있습니다. 대각선을 재서 적으면 정확해집니다' : '변의 치수가 서로 조금 맞지 않아 어림한 면적입니다. 치수를 다시 확인해 주세요') : ''].filter(Boolean).join('\n') || (shapes.length ? '치수를 적으면 면적을 계산합니다' : '위의 단추로 도형을 넣고, 파란 점을 끌어 위반 부분에 맞춰 주세요'); };
  const panel = () => { const s = shapes[sel]; hot = null; form.replaceChildren(); diag.replaceChildren(); if (s) { const D = SHAPES[s.t].dims, n = s.p.length; if (s.t === 'rect') while (s.v.length < 4) s.v.push(''); s.d = Array.from({ length: s.t === 'rect' || s.t === 'poly' ? n - 3 : 0 }, (_, i) => (s.d && s.d[i]) || '');
      form.append(h('div', { class: 'fh' }, h('b', {}, `${drawNo(sel)} ${SHAPES[s.t].name}`), s.t === 'poly' ? [h('button', { class: 'btn sm', onclick: () => { if (s.p.length >= 12) return toast('점은 12개까지입니다', true); let m = 0, d = -1; s.p.forEach((a, i) => { const b = s.p[(i + 1) % s.p.length], l = Math.hypot(a.x - b.x, a.y - b.y); if (l > d) { d = l; m = i; } }); const a = s.p[m], b = s.p[(m + 1) % s.p.length]; s.p.splice(m + 1, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); s.v.splice(m, 1, '', ''); s.d = []; dirty = true; panel(); } }, '점 넣기'), h('button', { class: 'btn sm', onclick: () => { if (s.p.length <= 4) return toast('점은 4개 이상이어야 합니다', true); s.p.pop(); s.v.pop(); s.v[s.v.length - 1] = ''; s.d = []; dirty = true; panel(); } }, '점 빼기')] : null, h('button', { class: 'btn sm bad', id: 'delShape', onclick: () => { shapes.splice(sel, 1); sel = shapes.length - 1; dirty = true; panel(); } }, '도형 지우기')),
        h('div', { class: 'dims' }, (D || s.p.map((_, i) => `변 ${i + 1}–${(i + 1) % n + 1}`)).map((t, i) => inp(`${t} (m)`, s.v[i], v => { s.v[i] = v; }, [i, (i + 1) % n])), s.t === 'poly' ? inp('면적 직접 적기 (㎡)', s.area, v => { s.area = v; }) : null), diag);
      const dg = s.d.map((x, i) => inp(s.t === 'rect' ? '대각선 (m)' : `대각선 1–${i + 3} (m)`, x, v => { s.d[i] = v; }, [0, i + 2]));
      diag.append(...(s.t === 'rect' ? [h('p', { class: 'asof' }, '네 변의 길이가 서로 다르면 아래 칸도 적어 주세요. 비워 두면 마주 보는 변과 같다고 봅니다. 대각선은 왼쪽 위에서 오른쪽 아래까지입니다.'), h('div', { class: 'dims' }, inp('아래 가로 (m)', s.v[2], v => { s.v[2] = v; }, [2, 3]), inp('왼쪽 세로 (m)', s.v[3], v => { s.v[3] = v; }, [3, 0]), dg)] : dg.length ? [h('p', { class: 'asof' }, '대각선: 사진에 적힌 점 번호 사이의 길이입니다.'), h('div', { class: 'dims' }, dg)] : [])); }
    sum(); draw(); };
  const save = async () => { const bad = shapes.map(shapeProblem).find(Boolean); if (bad) return toast(bad, true); if (shapes.some(s => s.t !== 'line' && !shapeArea(s)) && !(await ask('치수가 빠진 도형이 있습니다', '치수가 없는 도형은 면적 계산에서 빠집니다. 이대로 저장할까요?', [['더 적기', false], ['저장', true, 'pri']]))) return;
    if (shapes.some(shapeEst) && !(await ask('어림한 면적이 있습니다', '치수만으로는 면적이 정확히 정해지지 않아 어림했습니다. 이 면적이 위치도와 공문에 그대로 들어갑니다. 이대로 저장할까요?', [['더 적기', false], ['저장', true, 'pri']]))) return;
    pic.shapes = shapes; { const v = note.value.trim().slice(0, 500); pic.note = isNew(it) && v === first ? '' : v; }  await saveItem(it); itemPage(it); };
  const back = async () => { if (dirty && !(await ask('저장하지 않고 나갈까요?', '그린 도형과 치수가 사라집니다. 사진은 남아 있습니다.', [['계속 그리기', false], ['나가기', true, 'bad']]))) return; itemPage(it); };
  const cs = A.led && A.led.cases.find(c => c.id === it.case), first = isNew(it) ? capOf(it, it.pics.indexOf(pic)) : [it.pics.indexOf(pic) + 1, cs && cs.use, cs && cs.str].filter(Boolean).join(' ');
  const note = h('input', { type: 'text', id: 'picCap', maxlength: 500, value: isNew(it) ? first : pic.note || first, placeholder: '예) 1-1 비가림시설 경량철골구조', oninput: () => { dirty = true; } });
  page(back, bar('위반도면 그리기', back, h('button', { class: 'btn sm pri', id: 'saveDraw', onclick: save }, '저장')), wrap,
    h('div', { class: 'tools' }, Object.entries(SHAPES).map(([t, s]) => h('button', { 'data-t': t, onclick: () => { if (shapes.length >= 20) return toast('도형은 20개까지 그릴 수 있습니다', true); shapes.push(newShape(t, W, H)); sel = shapes.length - 1; dirty = true; panel(); } }, '+ ' + s.name))), total, form, h('label', { class: 'f' }, '위치도의 사진 아래 글 (번호·용도·구조). 면적은 저절로 붙습니다', note), h('p', { class: 'asof' }, '치수 도면 미리보기'), plan);
  A.fit = fit; fit(); panel();
}
addEventListener('resize', () => { if (A.fit && $('#board')) A.fit(); });

// ───────── 보내기 ─────────
const STATE = { new: '보낼 것', sent: '보냄', got: '컴퓨터 도착' };
const itemRow = it => h('button', { class: 'row', 'data-item': it.id, onclick: () => it.pics.length || it.state !== 'new' ? itemPage(it) : shoot(it) }, h('b', {}, nameOf(it)), h('span', {}, `${kindOf(it)} · 사진 ${it.pics.length}장 · ${kor(it.date)}`), h('em', { class: 'st ' + it.state }, STATE[it.state]));
const FILE_MAX = 15 << 20; // 메일에 붙일 수 있게 파일 하나를 15MB 안쪽으로
async function pack(list) {
  const metas = [], blobs = [], used = []; let size = 0;
  for (const it of list) { const pics = [], bl = []; let n = 0; for (const [i, p] of it.pics.entries()) { const o = await V.get(`pic:${it.id}:${p.id}`); if (!o) throw new Error('저장된 사진을 찾을 수 없습니다: ' + it.addr); const { d, p: pl } = p.shapes.length ? await drawnPair(o, p.shapes) : { d: new Uint8Array(), p: new Uint8Array() }; pics.push({ o: o.length, d: d.length, p: pl.length, area: areaLines(p.shapes), note: capOf(it, i) || '' }); bl.push(o, d, pl); n += o.length + d.length + pl.length; }
    if (used.length && (size + n > FILE_MAX || used.length >= 60)) break; size += n; used.push(it); blobs.push(...bl); metas.push({ id: it.id, case: it.case, addr: it.addr, kind: it.kind, date: it.date, note: it.note || '', pics, ...(it.kind === 'fix' && (it.fix || []).length ? { fix: it.fix } : {}), ...(isNew(it) ? { info: { ...it.info, units: it.pics.map(p => unitOf(it, p)).filter(Boolean) } } : {}) }); }
  const meta = te.encode(JSON.stringify({ v: 2, phone: A.link.phone, items: metas })), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, meta.length);
  return { used, file: await VF.seal(A.link, 'photo', cat(len, meta, ...blobs)) };
}
async function send(list) {
  if (!list.length) return; if (!A.link) return begin('컴퓨터로 보내려면 연동 정보가 있어야 합니다. 저장한 파일을 먼저 불러와 주세요. 찍은 사진은 그대로 있습니다.');
  const { used, file } = await busy('보낼 파일을 만드는 중', () => pack(list)), d = new Date(), name = `위반현장_${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.vbxp`;
  const rest = list.length - used.length;
  if (!(await ask('보낼 파일이 준비됐습니다', [h('p', {}, `${used.length}건, ${(file.length / 1048576).toFixed(1)}MB. 카톡(나와의 채팅)이나 메일로 보내고, 컴퓨터에서 내려받아 주세요.`), h('p', {}, '연동한 컴퓨터만 열 수 있는 파일입니다.'), rest ? h('p', {}, `파일이 커서 ${rest}건은 다음에 이어서 보냅니다.`) : null], [['취소', false], ['보내기', true, 'pri']]))) return;
  if (!(await handOver(name, file))) return;
  for (const it of used) { it.state = 'sent'; it.sentAt = Date.now(); await saveItem(it); if (WEB) for (const p of it.pics) await DB.del(`b:pic:${it.id}:${p.id}`); }
  main('out'); toast(rest ? `보냈습니다. ${rest}건이 더 남았습니다` : '보냈습니다');
}
async function handOver(name, u, down) {
  if (N) { if (!N.share(name, b64(u))) throw new Error('보낼 파일을 만들지 못했습니다(남은 공간을 확인해 주세요)'); return true; }
  const f = new File([u], name, { type: 'application/octet-stream' });
  if (!down && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return false; } }
  const url = URL.createObjectURL(f), a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
}
function outbox() {
  A.tab = 'out'; const nw = unsent(), old = A.items.filter(i => i.state !== 'new'), empty = A.items.filter(i => i.state === 'new' && !(i.pics.length && i.addr));
  page(() => main('led'), bar('보낼 것'), keepBar(), nw.length ? [h('div', { class: 'list' }, nw.map(itemRow)), h('div', { class: 'acts' }, h('button', { class: 'btn pri big', id: 'send', onclick: () => send([...nw].reverse()) }, `컴퓨터로 보내기 (${nw.length}건)`))] : h('p', { class: 'empty' }, empty.length ? '아래 건의 빠진 것을 채우면 보낼 수 있습니다.' : '보낼 것이 없습니다. 바로 사진을 찍거나 대장에서 건을 골라 주세요.'), h('div', { class: 'acts' }, h('button', { class: 'btn', id: 'fresh', onclick: startNew }, '사진 찍고 새로 등록')),
    empty.length ? h('div', { class: 'list' }, empty.map(itemRow)) : null,
    old.length ? [h('h2', { class: 'sec' }, '보낸 것'), h('div', { class: 'list' }, old.map(it => h('div', { class: 'pair' }, itemRow(it), it.state === 'sent' ? h('button', { class: 'btn sm', onclick: () => send([it]) }, '다시') : null))),
      h('div', { class: 'acts' }, h('button', { class: 'btn', id: 'clean', onclick: async () => { const g = old.filter(i => i.state === 'got'), s = old.length - g.length; if (!g.length) return ask('지울 것이 없습니다', '컴퓨터에 도착한 것이 확인된 사진만 지울 수 있습니다. 컴퓨터에서 대장을 새로 받으면 도착 여부가 표시됩니다.'); if (!(await ask('도착한 사진 지우기', `컴퓨터에 도착한 ${g.length}건을 이 휴대폰에서 지웁니다.${s ? ` 아직 확인되지 않은 ${s}건은 남겨 둡니다.` : ''}`, [['취소', false], ['지우기', true, 'bad']]))) return; for (const it of g) await dropItem(it); outbox(); await autoSave(true); } }, '컴퓨터에 도착한 것 지우기'))] : null, tabs());
}

// ───────── 설정 ─────────
async function settings() {
  A.tab = 'set'; const bio = V.bioReady(), on = bio && await V.bioOn();
  const askPin = (t, f) => page(settings, bar(t, settings), pinPad(t, '지금 쓰는 비밀번호를 눌러 주세요', f));
  page(() => main('led'), bar('설정'), keepBar(), h('section', { class: 'menu' },
    h('button', { id: 'chPin', onclick: () => askPin('비밀번호 바꾸기', async old => { const raw = await V.raw(old); raw.fill(0); newPin('새 비밀번호', async p => { await V.changePin(old, p); settings(); toast('비밀번호를 바꿨습니다'); }); }) }, '비밀번호 바꾸기'),
    bio ? h('button', { onclick: async () => { if (on) { await DB.del('bio'); settings(); toast('껐습니다'); } else askPin('지문·얼굴로 열기', async p => { await V.enableBio(p); settings(); toast('켰습니다'); }); } }, '지문·얼굴로 열기', h('em', {}, on ? '켜짐' : '꺼짐')) : null,
    h('button', { onclick: async () => { if (await ask('다시 연동할까요?', '컴퓨터를 바꿨거나 연동이 끊겼을 때만 합니다. 찍어 둔 사진은 남고, 대장은 새로 받아야 합니다.', [['취소', false], ['QR 찍기', true, 'pri']])) scanQR(true); } }, '컴퓨터와 다시 연동하기'),
    h('button', { class: 'bad', id: 'wipe', onclick: async () => { const n = A.items.filter(i => i.state !== 'got' && i.pics.length).length; if (await ask('모두 지울까요?', `대장과 사진, 연동 정보를 이 휴대폰에서 모두 지웁니다.${n ? ` 컴퓨터 도착이 확인되지 않은 ${n}건도 사라집니다.` : ''}${WEB ? ' 저장해 둔 보관 파일도 다시는 열 수 없습니다.' : ''} 되돌릴 수 없습니다.`, [['취소', false], ['모두 지우기', true, 'bad']])) { await V.wipe(); A.link = A.led = null; A.items = []; A.tab = 'led'; A.skip = false; welcome(); } } }, '이 휴대폰의 자료 모두 지우기')),
    h('p', { class: 'asof' }, (WEB ? '대장과 사진은 앱을 닫으면 이 휴대폰에서 지워지고, 저장한 파일에만 암호화되어 남습니다. 보내지 않은 사진은 보낼 때까지 암호화해 남겨 둡니다. 날짜가 붙은 예전 보관 파일은 “파일” 앱에서 지우세요. ' : '자료는 암호화되어 이 휴대폰에만 있습니다. ') + '휴대폰을 잃어버리면 컴퓨터의 휴대폰 메뉴에서 연동을 끊어 주세요.'), tabs());
}

// ───────── 잠그기 · 시작 ─────────
let hidAt = 0; const LOCK_MS = 3 * 60e3;
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidAt = Date.now(); if (A.stopCam && $('.cam')) A.stopCam(); } else if (V.mk && hidAt && Date.now() - hidAt > LOCK_MS) { V.lock(); showLock().catch(fail); } else if ($('.cam') && A.back) A.back(); });
// 안드로이드 앱이 부르는 것: 뒤로 단추, 권한·잠금해제 결과, 카톡 등에서 이 앱으로 연 파일
window.VBX = { back() { if ($('#cover').className === 'lock' && !$('#cover').hidden) return false; if (A.dlg) { A.dlg(); return true; } if (A.back) { A.back(); return true; } return false; },
  done(id, ok) { const f = V.wait[id]; delete V.wait[id]; if (f) f(!!ok); },
  async incoming() { const s = N && N.takeIncoming(); if (!s) return; const u = unb64(s); if (V.mk && A.link) await takeLedger(u); else A.incoming = u; } };
(async () => {
  try {
    if (!N && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (await V.exists()) await showLock(); else { welcome(); if (N && N.takeIncoming()) toast('먼저 컴퓨터와 연동한 뒤 대장 파일을 열어 주세요', true); }
    if (N) await window.VBX.incoming();
  } catch (e) { page(null, h('div', { class: 'hello' }, h('h1', {}, '앱을 열 수 없습니다'), h('p', {}, e.message))); }
})();
