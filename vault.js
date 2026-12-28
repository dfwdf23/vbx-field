'use strict';
// ───────── 휴대폰 안의 자료 보관 ─────────
// 자료(연동 열쇠·대장·사진)는 모두 무작위 주열쇠(MK)로 암호화해 저장한다. 주열쇠는 비밀번호로 만든 열쇠와 "이 휴대폰에서 꺼낼 수 없는 열쇠" 두 겹으로 싼다.
//   안드로이드: 두 번째 열쇠는 휴대폰의 안전 저장소(Android Keystore)에 있다. 아이폰: 브라우저가 밖으로 내주지 않는 열쇠(non-extractable)로 둔다.
const N = window.VBXN || null; // 안드로이드 앱의 기능(phoneapp/src/…/Bridge.java)
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const unb64u = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

const DB = { db: null,
  open() { return DB.db ? Promise.resolve(DB.db) : new Promise((ok, no) => { const r = indexedDB.open('vbx', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(DB.db = r.result); r.onerror = () => no(new Error('휴대폰의 저장 공간을 열 수 없습니다')); }); },
  async run(mode, f) { const db = await DB.open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(new Error(t.error && t.error.name === 'QuotaExceededError' ? '휴대폰에 남은 공간이 없습니다' : '휴대폰에 저장하지 못했습니다')); }); },
  get: k => DB.run('readonly', s => s.get(k)), set: (k, v) => DB.run('readwrite', s => { s.put(v, k); }), del: k => DB.run('readwrite', s => { s.delete(k); }),
  keys: () => DB.run('readonly', s => s.getAllKeys()), wipe: () => DB.run('readwrite', s => { s.clear(); }) };

// 웹(아이폰 홈 화면 앱·브라우저)에서는 자료를 화면이 떠 있는 동안만 기억(MEM)에 둔다. 앱을 닫으면 저절로 사라지고, 남겨 둘 것은 암호 파일(.vbxs)로 저장해 다음에 불러온다.
// 휴대폰에는 정보가 들어 있지 않은 열쇠(dk·vault)만 남는다. 아직 파일로 저장하거나 보내지 않은 사진과 연동 정보만은 잃지 않게 암호화한 채로 남겨 두고, 저장하면 지운다. 대장은 남겨 두지 않는다.
// 안드로이드 설치 앱(N)은 예전 그대로 앱 안의 저장 공간을 쓴다.
const WEB = !N, MEM = new Map();
// need: 대장이나 연동 정보가 바뀌어 파일로 저장해야 한다. 사진만 바뀐 것은 저장을 재촉하지 않는다(보내기 전까지 암호화해 남겨 두고, 보내면 지운다)
const BX = { rev: 0, saved: 0, need: false,
  get: k => WEB ? Promise.resolve(MEM.get(k)) : DB.get(k),
  async set(k, v, keep) { if (!WEB) return DB.set(k, v); MEM.set(k, v); BX.rev++; if (/^b:l/.test(k)) BX.need = true; if (keep && k !== 'b:ledger') await DB.set(k, v); else await DB.del(k); },
  async del(k) { if (WEB) { MEM.delete(k); BX.rev++; } await DB.del(k); },
  keys: async () => WEB ? [...MEM.keys()] : DB.keys(),
  dirty: () => WEB && BX.rev !== BX.saved,
  // 지난번에 저장하지 못한 것을 기억으로 옮긴다. 예전 판이 남긴 대장도 여기서 거두고 지운다
  async take() { for (const k of (await DB.keys()).filter(k => String(k).startsWith('b:'))) { if (!MEM.has(k)) { MEM.set(k, await DB.get(k)); BX.rev++; if (/^b:l/.test(k)) BX.need = true; } if (k === 'b:ledger') await DB.del(k); } },
  // 파일로 저장한 뒤 지운다. 저장이 끝났는지 확인할 수 없는 내려받기(sure=false)였으면 보내지 않은 사진만은 남겨 둔다(보내면 지워진다)
  async clear(sure) { for (const k of (await DB.keys()).filter(k => String(k).startsWith('b:'))) if (sure || !/^b:(item|pic):/.test(k)) await DB.del(k); } };

const gcm = async (key, data, aad) => { const iv = rnd(12); return cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad || new Uint8Array() }, key, data))); };
const ungcm = async (key, box, aad) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12), additionalData: aad || new Uint8Array() }, key, box.slice(12)));
const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

const V = { mk: null, // 잠기면 null
  PIN_ITER: 600000,
  async devWrap(u) { if (N) { const r = N.wrap(b64(u)); if (!r) throw new Error('휴대폰의 안전 저장소를 쓸 수 없습니다'); return unb64(r); }
    let k = await DB.get('dk'); if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await DB.set('dk', k); } return gcm(k, u); },
  async devUnwrap(u) { if (N) { const r = N.unwrap(b64(u)); if (!r) throw new Error('휴대폰의 안전 저장소를 쓸 수 없습니다'); return unb64(r); }
    const k = await DB.get('dk'); if (!k) throw new Error('휴대폰의 저장 자료가 지워졌습니다. 다시 연동해 주세요'); return ungcm(k, u); },
  async pinKey(pin, salt, iter) { const k = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  exists: async () => !!(await DB.get('vault')),
  async setPin(pin, raw) { const salt = rnd(16); await DB.set('vault', { salt, iter: V.PIN_ITER, w: await V.devWrap(await gcm(await V.pinKey(pin, salt, V.PIN_ITER), raw)), fails: 0, until: 0 }); },
  async create(pin) { const raw = rnd(32); await V.setPin(pin, raw); V.mk = await aesKey(raw); raw.fill(0); },
  // 비밀번호 확인. 5번 틀리면 1분, 그 뒤로는 틀릴 때마다 두 배씩(최대 1시간) 기다려야 한다. 자료는 지우지 않는다(보내지 않은 사진을 잃지 않게).
  async raw(pin) {
    const v = await DB.get('vault'); if (!v) throw new Error('연동되지 않았습니다');
    const left = v.until - Date.now(); if (left > 0 && left <= 3600e3) throw new Error(`잠시 뒤 다시 해 주세요 (${left > 60000 ? Math.ceil(left / 60000) + '분' : Math.ceil(left / 1000) + '초'} 남음)`);
    const box = await V.devUnwrap(v.w), k = await V.pinKey(pin, v.salt, v.iter);
    // 틀린 횟수는 확인하기 전에 먼저 올려 적는다(확인하는 도중에 앱을 꺼서 횟수를 피하지 못하게)
    const n = v.fails + 1; await DB.set('vault', { ...v, fails: n, until: n >= 5 ? Date.now() + Math.min(3600e3, 60e3 * 2 ** (n - 5)) : 0 });
    let raw; try { raw = await ungcm(k, box); } catch { throw new Error(n >= 5 ? '비밀번호가 다릅니다. 잠시 뒤 다시 해 주세요' : `비밀번호가 다릅니다 (${n}번 틀림)`); }
    await DB.set('vault', { ...v, fails: 0, until: 0 }); return raw; },
  async unlock(pin) { const raw = await V.raw(pin); V.mk = await aesKey(raw); raw.fill(0); },
  async changePin(old, pin) { const raw = await V.raw(old); await V.setPin(pin, raw); raw.fill(0); },
  // 지문·얼굴(안드로이드): 휴대폰 잠금해제를 통과한 직후에만 쓸 수 있는 열쇠로 주열쇠를 한 벌 더 싸 둔다
  bioReady: () => !!N && N.canAuth(),
  bioOn: async () => !!(await DB.get('bio')),
  auth: () => new Promise(ok => { const id = 'a' + hex(rnd(6)); V.wait[id] = ok; N.auth(id); }), wait: {},
  async enableBio(pin) { const raw = await V.raw(pin); if (!(await V.auth())) throw new Error('휴대폰 잠금해제를 확인하지 못했습니다'); const w = N.bioWrap(b64(raw)); raw.fill(0); if (!w) throw new Error('이 휴대폰에서는 지문·얼굴로 열기를 쓸 수 없습니다'); await DB.set('bio', w); },
  async unlockBio() { const w = await DB.get('bio'); if (!w || !(await V.auth())) return false; const r = N.bioUnwrap(w); if (r === '-') throw new Error('이 휴대폰의 얼굴 인식으로는 열 수 없습니다. 지문이나 비밀번호로 열어 주세요'); if (!r) { await DB.del('bio'); throw new Error('휴대폰의 지문·잠금 설정이 바뀌었습니다. 비밀번호로 열고 다시 켜 주세요'); } const raw = unb64(r); V.mk = await aesKey(raw); raw.fill(0); return true; },
  lock() { V.mk = null; },
  async put(name, data, keep = true) { if (!V.mk) throw new Error('잠겨 있습니다'); await BX.set('b:' + name, await gcm(V.mk, data, te.encode(name)), keep); },
  async get(name) { if (!V.mk) throw new Error('잠겨 있습니다'); const b = await BX.get('b:' + name); if (!b) return null; try { return await ungcm(V.mk, b, te.encode(name)); } catch { throw new Error('저장된 자료가 손상되었습니다'); } },
  putJ: (n, o, keep) => V.put(n, te.encode(JSON.stringify(o)), keep), getJ: async n => { const b = await V.get(n); return b ? JSON.parse(td.decode(b)) : null; },
  del: n => BX.del('b:' + n), list: async pre => (await BX.keys()).filter(k => String(k).startsWith('b:' + pre)).map(k => k.slice(2)),
  // 보관 파일: 지금 기억하고 있는 것을 모두 주열쇠로 다시 싼다. 주열쇠는 이 휴대폰의 열쇠와 비밀번호가 둘 다 있어야 나오므로, 파일만 새어 나가면 아무도 열 수 없다
  BOX: 'VBXS1\n', isBox: u => td.decode(u.subarray(0, 6)) === V.BOX,
  async pack() { const e = [...MEM], head = te.encode(JSON.stringify(e.map(([k, v]) => [k, v.length]))), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length); return cat(te.encode(V.BOX), await gcm(V.mk, cat(len, head, ...e.map(x => x[1])), te.encode(V.BOX))); },
  async unpack(u) {
    let p; try { p = await ungcm(V.mk, u.slice(6), te.encode(V.BOX)); } catch { throw new Error('이 파일을 열 수 없습니다. 이 휴대폰의 이 앱에서 저장한 파일인지 확인해 주세요(앱을 지우고 다시 설치했거나 파일이 끝까지 받아지지 않았으면 열리지 않습니다)'); }
    const n = new DataView(p.buffer, p.byteOffset).getUint32(0), head = JSON.parse(td.decode(p.subarray(4, 4 + n))); let i = 4 + n; const had = MEM.size;
    for (const [k, l] of head) { const v = p.slice(i, i += l); if (!/^b:(link|ledger|item:|pic:)/.test(k)) continue; if (!MEM.has(k)) MEM.set(k, v); }
    if (had) BX.rev++; else BX.saved = BX.rev; }, // 파일에 있는 것 그대로이므로 다시 저장할 것이 없다
  async wipe() { V.mk = null; MEM.clear(); BX.saved = BX.rev; BX.need = false; await DB.wipe(); if (N) N.wipe(); } };

// ───────── 컴퓨터와 주고받는 암호 파일(.vbxp) — phone.go 와 같은 규칙 ─────────
const VF = { MAGIC: 'VBXP1\n',
  async key(secret, h) { const k = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode(h.d), info: te.encode('vbxp1 ' + h.k) }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  async seal(link, kind, plain) { const h = { d: link.dev, k: kind, n: hex(rnd(16)) }, head = te.encode(VF.MAGIC + JSON.stringify(h) + '\n'); return cat(head, await gcm(await VF.key(unb64u(link.key), h), plain, head)); },
  async open(link, kind, u) {
    const no = () => new Error('이 앱에서 열 수 있는 파일이 아닙니다. 컴퓨터 프로그램에서 만든 대장 파일(.vbxp)을 골라 주세요');
    if (td.decode(u.subarray(0, 6)) !== VF.MAGIC) throw no(); const e = u.subarray(0, 306).indexOf(10, 6); if (e < 0) throw no();
    let h; try { h = JSON.parse(td.decode(u.subarray(6, e))); } catch { throw no(); } if (!h || h.k !== kind) throw no();
    if (h.d !== link.dev) throw new Error('다른 휴대폰에 보낸 대장 파일입니다. 컴퓨터에서 이 휴대폰을 골라 다시 만들어 주세요');
    try { return await ungcm(await VF.key(unb64u(link.key), h), u.slice(e + 1), u.slice(0, e + 1)); } catch { throw new Error('파일이 손상되었거나 끝까지 받아지지 않았습니다'); } } };
