/* SAKUKU v2.1.0 — frontend SPA (GitHub Pages). Backend: Google Apps Script REST API. */
'use strict';
/* ==========================================================================
 * SAKUKU v2 — Frontend SPA statis (GitHub Pages / PWA) untuk backend REST Apps Script.
 * Prinsip turbo2: render sekali, navigasi 0 ms dari data di memori, 1 perjalanan jaringan per klik,
 * optimistic UI + sinkronisasi delta di latar, cache sesi (F5 tanpa menunggu).
 * ========================================================================== */

/* ---------- Utilitas DOM & format ---------- */
/* Konstanta URL disusun saat runtime (warisan v1, tetap aman). */
const SL = String.fromCharCode(47);
const CDN = ['https:', '', 'cdn.jsdelivr.net', 'npm', ''].join(SL);
const SVG_NS = ['http:', '', 'www.w3.org', '2000', 'svg'].join(SL);
const ACCEPT_FILE = ['image', '*'].join(SL) + ',application/pdf';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const N = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const n = Number(String(v === null || v === undefined ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
const pad = n => String(n).padStart(2, '0');
const fmtN = new Intl.NumberFormat('id-ID');
const fmtD = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const rp = (n, sign) => { n = Math.round(N(n)); const s = 'Rp ' + fmtN.format(Math.abs(n)); if (sign) return (n > 0 ? '+ ' : n < 0 ? '− ' : '') + s; return n < 0 ? '− ' + s : s; };
const short1 = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
/* Nominal ringkas presisi 2 desimal untuk angka utama (mis. Rp 1,27 M) */
const rpBig = n => { const v = N(n), a = Math.abs(v), f = (x, d) => (v < 0 ? '−' : '') + 'Rp ' + x.toLocaleString('id-ID', { maximumFractionDigits: d }); return a >= 1e12 ? f(a / 1e12, 2) + ' T' : a >= 1e9 ? f(a / 1e9, 2) + ' M' : a >= 1e6 ? f(a / 1e6, 1) + ' jt' : rp(v); };
const rpk = (n, noRp) => {
  n = N(n); const a = Math.abs(n), s = n < 0 ? '−' : '', p = noRp ? '' : 'Rp ';
  if (a >= 1e12) return s + p + short1(a / 1e12) + ' T';
  if (a >= 1e9) return s + p + short1(a / 1e9) + ' M';
  if (a >= 1e6) return s + p + short1(a / 1e6) + ' jt';
  if (a >= 1e3) return s + p + short1(a / 1e3) + ' rb';
  return s + p + fmtN.format(Math.round(a));
};
const pct = (a, b) => b ? Math.round(N(a) / N(b) * 100) : 0;
const tgl = s => { if (!s) return '—'; const p = String(s).slice(0, 10).split('-'); return p.length < 3 ? esc(s) : `${p[2]} ${BLS[+p[1] - 1]} ${p[0]}`; };
const tglJam = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : `${pad(d.getDate())} ${BLS[d.getMonth()]} ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const bulan = v => v ? `${BLN[+String(v).slice(5, 7) - 1]} ${String(v).slice(0, 4)}` : '';
const bulanS = v => `${BLS[+String(v).slice(5, 7) - 1]}`;
const ymOf = s => String(s || '').slice(0, 7);
const localISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addM = (v, k) => { const d = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1 + k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const lastMonths = (end, n) => Array.from({ length: n }, (_, i) => addM(end, i - n + 1));
const dayDiff = (a, b) => Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 864e5);
const addDays = (iso, k) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + k); return localISO(d); };
const today = () => S.today || localISO(new Date());
const clone = o => JSON.parse(JSON.stringify(o));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const sumBy = (rows, f) => rows.reduce((s, r) => s + N(typeof f === 'function' ? f(r) : r[f]), 0);
const uniq = a => Array.from(new Set(a));
const tint = (hex, p) => `color-mix(in srgb, ${hex} ${p}%, transparent)`;
const deep = hex => `color-mix(in srgb, ${hex} 62%, var(--text))`;
const attrP = p => esc(JSON.stringify(p || {}));

/* ---------- State aplikasi (di memori) ---------- */
const S = {
  token: null, user: null, users: [], settings: {}, data: {}, versions: {}, agregat: null, selisih: {}, today: '', periode: '',
  page: 'dashboard', params: {}, hist: [], ui: { t: {}, tab: {}, open: {} }, pending: 0, lhkpnOk: false, lhkpn: null,
  booted: false, deviceId: '', chat: []
};
const D = n => S.data[n] || (S.data[n] = []);
const role = () => (S.user ? S.user.Peran : '');
const isS = () => role() === 'Suami', isI = () => role() === 'Istri', isA = () => role() === 'Anak';
const setg = k => S.settings[k];

try {
  S.deviceId = localStorage.getItem('sakuku_device') || '';
  if (!S.deviceId) { S.deviceId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('sakuku_device', S.deviceId); }
} catch (e) { S.deviceId = 'nodevice'; }

/* ---------- Komunikasi server: REST API Apps Script (gas-pro-api + gas-scale-turbo2) ----------
 * POST text/plain {action, token, payload} → JSON. text/plain = simple request: TANPA preflight CORS.
 * Baca pada tik yang sama digabung jadi satu 'batch'; baca & SERVER_BUSY diulang otomatis; tulis tidak
 * pernah diulang saat jaringan putus. Token hanya di sessionStorage (bukan URL, bukan localStorage). */
const CFG = window.SAKUKU_CONFIG || {};
const GAS_RE = /^https:\/\/script\.google\.com\/(a\/[\w.-]+\/)?macros\/s\/[\w-]+\/exec$/;
function gasUrl() {
  let u = String(CFG.GAS_URL || '').trim();
  if (!GAS_RE.test(u)) { try { u = localStorage.getItem('sakuku_gas_url') || ''; } catch (e) { u = ''; } }
  return GAS_RE.test(u) ? u : '';
}
const isDemo = () => typeof window.__DEMO_POST__ === 'function';
const BACA = { bootstrap: 1, sync: 1, fileGet: 1, auditLog: 1, backupList: 1, lhkpnData: 1, lokasiData: 1, 'notif.antrean': 1, 'crm.interaksi': 1, 'de.pratinjau': 1, 'migrasi.pindai': 1, 'app.info': 1 };
const LAMA = /^(de\.(terbit|setujui|terbitUlang|pratinjau|pindai|contoh)|migrasi\.|ai|crm\.cekWa|backup)/;
const API = {
  ms: 0, v: '', putus: false,
  async kirim(body, coba) {
    coba = coba || 0;
    const baca = BACA[body.action] || body.action === 'batch', batas = LAMA.test(body.action) ? 300000 : 60000;
    let teks;
    try {
      if (isDemo()) teks = await window.__DEMO_POST__(JSON.stringify(body));
      else {
        const url = gasUrl();
        if (!url) throw Object.assign(new Error('Alamat server belum diatur.'), { code: 'CONFIG' });
        const ctl = window.AbortController ? new AbortController() : null, t = setTimeout(() => ctl && ctl.abort(), batas);
        try {
          const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', signal: ctl ? ctl.signal : undefined });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          teks = await r.text();
        } finally { clearTimeout(t); }
      }
    } catch (e) {
      if (e.code === 'CONFIG') throw e;
      if (baca && coba < 2) { await new Promise(r => setTimeout(r, 600 * (coba + 1))); return API.kirim(body, coba + 1); }
      API.putus = true;
      throw { code: 'NET', message: e && e.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.' };
    }
    let res;
    try { res = JSON.parse(teks); }
    catch (e) { throw { code: 'NET', message: 'Respons server tidak valid. Pastikan URL /exec benar dan akses deployment "Siapa saja".' }; }
    API.putus = false;
    if (res.ms !== undefined) API.ms = res.ms;
    if (res.v) API.v = res.v;
    if (res.code === 'BUSY' && coba < 3) { await new Promise(r => setTimeout(r, 700 * (coba + 1))); return API.kirim(body, coba + 1); }
    if (res.nq > 0) kurasNotif();
    return res;
  },
  hangatkan(lingkup) {
    if (isDemo() || !gasUrl()) return;
    try { const k = 'sakuku_warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); } catch (e) { }
    fetch(gasUrl() + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(() => { });
  }
};
const kurasNotif = debounce(() => { if (S.token) API.kirim({ action: 'notif.kuras', token: S.token, payload: {} }).catch(() => { }); }, 600);
/** Kompatibel dengan pemanggil lama: rpc('login'…), rpc('api', token, aksi, payload) → amplop {success, data, message, code}. */
function rpc(fn, ...a) {
  const map = {
    getAppInfo: () => ({ action: 'app.info' }),
    login: () => ({ action: 'auth.login', payload: { username: a[0], pin: a[1], deviceId: a[2], boot: true } }),
    loginOtp: () => ({ action: 'auth.otp', payload: { otpId: a[0], code: a[1], boot: true } }),
    logout: () => ({ action: 'logout', token: a[0] }),
    api: () => ({ action: a[1], token: a[0], payload: a[2] || {} })
  };
  if (!map[fn]) return Promise.reject({ code: 'ERROR', message: 'Fungsi tidak dikenal: ' + fn });
  const b = map[fn]();
  return API.kirim({ action: b.action, token: b.token || '', payload: b.payload || {} });
}
function syncbar() { $('#syncbar').classList.toggle('on', S.pending > 0); }
/* Penggabung baca per tik → 1 permintaan 'batch' (maks. 10) */
let antreBaca = null;
function bacaGabung(action, payload) {
  return new Promise((ok, gagal) => {
    if (!antreBaca) { antreBaca = []; setTimeout(kirimBaca, 0); }
    antreBaca.push({ action, payload, ok, gagal });
  });
}
function kirimBaca() {
  const q = antreBaca || []; antreBaca = null;
  while (q.length) {
    const p = q.splice(0, 10);
    if (p.length === 1) { const j = p[0]; API.kirim({ action: j.action, token: S.token, payload: j.payload }).then(j.ok, j.gagal); continue; }
    API.kirim({ action: 'batch', token: S.token, payload: { calls: p.map(j => ({ action: j.action, payload: j.payload })) } })
      .then(r => { if (!r.success) return p.forEach(j => j.ok(r)); p.forEach((j, i) => j.ok(r.data[i] || { success: false, message: 'Respons batch kosong.' })); }, e => p.forEach(j => j.gagal(e)));
  }
}
function server(action, payload, o = {}) {
  if (!o.diam) { S.pending++; syncbar(); }
  const pr = BACA[action] && !o.solo ? bacaGabung(action, payload || {}) : API.kirim({ action, token: S.token, payload: payload || {} });
  return pr.then(r => {
    if (!o.diam) { S.pending--; syncbar(); }
    if (!r || !r.success) {
      const err = r || { message: 'Respons server kosong.' };
      if (err.code === 'AUTH') sessionExpired(err.message);
      throw err;
    }
    return r.data;
  }, e => { if (!o.diam) { S.pending--; syncbar(); } throw e; });
}

/* ---------- Sinkronisasi delta + cache sesi (sessionStorage: hilang saat tab ditutup) ---------- */
let syncT = null, lastSync = 0, lastAct = Date.now();
function scheduleSync(ms) { clearTimeout(syncT); syncT = setTimeout(sync, ms === undefined ? 500 : ms); }
async function sync() {
  if (!S.token) return;
  if (S.pending > 0) { scheduleSync(900); return; }
  lastSync = Date.now();
  try {
    const r = await server('sync', { versions: S.versions }, { diam: true });
    if (S.pending > 0) { scheduleSync(900); return; }
    const berubah = Object.keys(r.data || {}).length > 0 || JSON.stringify(r.users) !== JSON.stringify(S.users);
    applyBoot(r);
    if (berubah) rerender(); else chrome();
  } catch (e) { if (e && e.code !== 'AUTH') console.warn('sync', e); }
}
function applyBoot(r) {
  Object.keys(r.data || {}).forEach(k => { S.data[k] = r.data[k]; });
  S.versions = r.versions; S.users = r.users; S.user = Object.assign({}, S.user || {}, r.user);
  S.settings = r.settings; S.today = r.today; S.agregat = r.agregat || null; S.selisih = hitungSelisih(r.saldo);
  if (r.lhkpnOk) S.lhkpnOk = true;
  if (r.version) S.version = r.version;
  if (!S.periode) S.periode = S.today.slice(0, 7);
  saveCacheSoon();
  try { locAfterBoot(r); } catch (e) { console.warn('lokasi', e); }
}
const cacheKey = uid => 'sakuku_data_' + uid;
const saveCacheSoon = debounce(() => {
  if (!S.user || !S.token) return;
  try {
    sessionStorage.setItem(cacheKey(S.user.ID), JSON.stringify({ at: Date.now(), data: S.data, versions: S.versions, users: S.users, settings: S.settings, agregat: S.agregat, selisih: S.selisih, today: S.today, user: S.user, page: S.page, params: S.params, periode: S.periode }));
    sessionStorage.setItem('sakuku_sesi', JSON.stringify({ token: S.token, uid: S.user.ID }));
  } catch (e) { /* kuota sessionStorage penuh: cache dilewati */ }
}, 1200);
function loadCache(uid) {
  try { const c = JSON.parse(sessionStorage.getItem(cacheKey(uid)) || 'null'); if (c && Date.now() - c.at < 12 * 3600e3) return c; } catch (e) { }
  return null;
}
function clearCache(uid) { try { sessionStorage.removeItem(cacheKey(uid)); sessionStorage.removeItem('sakuku_sesi'); } catch (e) { } }
/* Data keuangan tidak lagi disimpan di localStorage (v1.x) — bersihkan sisa lama. */
try { Object.keys(localStorage).filter(k => /^sakuku_cache_/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { }
/* Polling adaptif: 60 dtk saat aktif, 180 dtk saat diam > 2 menit, hanya bila tab terlihat. */
['click', 'keydown', 'touchstart', 'scroll'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
setInterval(() => {
  if (!S.token || document.visibilityState !== 'visible' || $('#overlay-root').children.length) return;
  const jeda = Date.now() - lastAct > 120000 ? 180000 : 60000;
  if (Date.now() - lastSync >= jeda) sync();
}, 15000);
document.addEventListener('visibilitychange', () => { if (S.token && document.visibilityState === 'visible' && Date.now() - lastSync > 20000) scheduleSync(300); });

/* ---------- Optimistic UI: simpan, hapus, aksi komposit ---------- */
const snap = () => JSON.stringify(S.data);
const restore = s => { S.data = JSON.parse(s); };
function upsertLocal(sheet, rec) { const a = D(sheet), i = a.findIndex(r => r.ID === rec.ID); if (i >= 0) a[i] = Object.assign({}, a[i], rec); else a.push(rec); }
function removeLocal(sheet, id) { S.data[sheet] = D(sheet).filter(r => r.ID !== id); }
const tmpId = () => 'TMP-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function saveRec(sheet, rec, o = {}) {
  const s0 = snap(), isNew = !rec.ID, id = isNew ? tmpId() : rec.ID;
  const base = isNew ? { Dibuat_Oleh: S.user.ID, Dibuat_Pada: new Date().toISOString() } : (D(sheet).find(r => r.ID === rec.ID) || {});
  const local = Object.assign({}, base, rec, { ID: id, __p: 1 });
  if (o.local) o.local(local);
  upsertLocal(sheet, local);
  rerender();
  if (o.msg !== false) toast(o.msg || (isNew ? 'Data tersimpan' : 'Perubahan tersimpan'), 'ok');
  try {
    const r = await server('save', { sheet: sheet, record: rec, file: o.file || null, alasan: o.alasan || '' });
    if (r.pending) { restore(s0); rerender(); toast(r.message, 'info'); scheduleSync(200); return r; }
    removeLocal(sheet, id); upsertLocal(sheet, r.record);
    rerender(); scheduleSync(r.extra || r.persetujuan || o.file ? 150 : 1500);
    if (o.done) o.done(r.record);
    return r;
  } catch (e) {
    restore(s0); rerender();
    if (e.code === 'CLOSED') {
      const alasan = await askText({ title: 'Periode sudah tutup buku', text: e.message, label: 'Alasan perubahan', required: true });
      if (alasan) return saveRec(sheet, rec, Object.assign({}, o, { alasan: alasan, msg: 'Perubahan tersimpan dengan alasan' }));
      return null;
    }
    toast(e.message || 'Gagal menyimpan data.', 'err');
    return null;
  }
}
/** Pengeluaran cicilan dihapus: sisa utang kembali (sama dengan batalCicilan_ di server). */
function batalCicilan(pglId) {
  const b = D('Pembayaran_Utang').find(r => r.Pengeluaran_ID === pglId); if (!b) return;
  removeLocal('Pembayaran_Utang', b.ID);
  const u = D('Utang').find(r => r.ID === b.Referensi_ID);
  if (u) upsertLocal('Utang', { ID: u.ID, Sisa: N(u.Sisa) + N(b.Nominal), Status: 'Aktif' });
}
async function removeRec(sheet, id, o = {}) {
  const ok = o.skipConfirm || await confirmBox({ title: o.title || 'Hapus data ini?', text: o.text || 'Data yang dihapus tercatat di riwayat perubahan dan tidak dapat dikembalikan dari aplikasi.', ok: 'Hapus', danger: true });
  if (!ok) return null;
  const s0 = snap();
  removeLocal(sheet, id); if (sheet === 'Pengeluaran') batalCicilan(id); rerender();
  toast('Data dihapus', 'ok');
  try { const r = await server('remove', { sheet: sheet, id: id, alasan: o.alasan || '' }); scheduleSync(800); if (o.done) o.done(); return r; }
  catch (e) {
    restore(s0); rerender();
    if (e.code === 'CLOSED') {
      const alasan = await askText({ title: 'Periode sudah tutup buku', text: e.message, label: 'Alasan penghapusan', required: true });
      if (alasan) return removeRec(sheet, id, Object.assign({}, o, { alasan: alasan, skipConfirm: true }));
      return null;
    }
    toast(e.message || 'Gagal menghapus.', 'err'); return null;
  }
}
async function act(action, payload, o = {}) {
  const s0 = snap();
  if (o.apply) { try { o.apply(); } catch (e) { console.warn(e); } rerender(); }
  if (o.msg) toast(o.msg, 'ok');
  try {
    const r = await server(action, payload);
    if (o.done) o.done(r);
    scheduleSync(150);
    return r;
  } catch (e) {
    restore(s0); rerender();
    if (e.code === 'CLOSED' && !payload.alasan) {
      const alasan = await askText({ title: 'Periode sudah tutup buku', text: e.message, label: 'Alasan perubahan', required: true });
      if (alasan) return act(action, Object.assign({}, payload, { alasan: alasan }), Object.assign({}, o, { msg: null }));
      return null;
    }
    toast(e.message || 'Terjadi kesalahan.', 'err');
    if (o.fail) o.fail(e);
    return null;
  }
}
/** Tombol dengan indikator loading saat menunggu server. */
async function busy(btn, promise) {
  if (!btn) return promise;
  const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + (btn.textContent.trim() ? ' Memproses…' : '');
  try { return await promise; } finally { btn.disabled = false; btn.innerHTML = html; }
}

/* ---------- Overlay: modal, drawer, konfirmasi, toast ---------- */
function modal(o) {
  const ov = document.createElement('div');
  ov.className = 'ov' + (o.drawer ? ' drawer' : '');
  ov.innerHTML = `<div class="modal ${o.size || ''}" role="dialog" aria-modal="true" aria-label="${esc(o.title)}">
    <div class="m-head"><div class="grow"><h2>${esc(o.title)}</h2>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}</div>
    <button type="button" class="btn-icon" data-close aria-label="Tutup">${ic('x')}</button></div>
    <div class="m-body">${o.body || ''}</div>${o.foot ? `<div class="m-foot">${o.foot}</div>` : ''}</div>`;
  $('#overlay-root').appendChild(ov);
  const prev = document.activeElement;
  const onKey = e => { if (e.key === 'Escape' && $('#overlay-root').lastElementChild === ov) close(); };
  function close() { if (!ov.isConnected) return; ov.remove(); document.removeEventListener('keydown', onKey); if (o.onClose) o.onClose(); if (prev && prev.focus) try { prev.focus({ preventScroll: true }); } catch (e) { } }
  ov.addEventListener('mousedown', e => { if (e.target === ov) ov.__down = true; });
  ov.addEventListener('mouseup', e => { if (e.target === ov && ov.__down) close(); ov.__down = false; });
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  ov.close = close;
  if (o.mount) o.mount(ov);
  fitCharts(ov);
  setTimeout(() => { const f = ov.querySelector('[autofocus]') || ov.querySelector('.m-body input:not([type=hidden]):not([readonly]):not([type=checkbox]), .m-body select, .m-body textarea'); if (f && window.innerWidth > 767) f.focus(); }, 40);
  return ov;
}
function closeAllOverlays() { $$('#overlay-root > .ov').forEach(o => o.close ? o.close() : o.remove()); }
function confirmBox(o) {
  return new Promise(res => {
    let done = false;
    const ov = modal({ title: o.title, size: 'sm', body: `<p class="muted">${o.html || esc(o.text || '')}</p>`,
      foot: `<button class="btn btn-secondary" data-close>Batal</button><button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(o.ok || 'Ya, lanjutkan')}</button>`,
      onClose: () => { if (!done) res(false); } });
    ov.querySelector('[data-ok]').onclick = () => { done = true; res(true); ov.close(); };
  });
}
function askText(o) {
  return new Promise(res => {
    let done = false;
    const ov = modal({ title: o.title, size: 'sm', body: `${o.text ? `<p class="muted mb-16">${esc(o.text)}</p>` : ''}<div class="fld"><label for="askIn">${esc(o.label || 'Isian')}${o.required ? '<span class="req">*</span>' : ''}</label>
      ${o.multi ? `<textarea id="askIn" class="inp" rows="3">${esc(o.value || '')}</textarea>` : `<input id="askIn" class="inp" value="${esc(o.value || '')}" ${o.type ? `type="${o.type}"` : ''} ${o.inputmode ? `inputmode="${o.inputmode}"` : ''}>`}
      <div class="err">${ic('circle-alert', 'sm')}<span>Wajib diisi.</span></div></div>`,
      foot: `<button class="btn btn-secondary" data-close>Batal</button><button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(o.ok || 'Simpan')}</button>`,
      onClose: () => { if (!done) res(null); } });
    const inp = ov.querySelector('#askIn');
    setTimeout(() => inp.focus(), 50);
    const ok = () => { const v = inp.value.trim(); if (o.required && !v) { inp.closest('.fld').classList.add('invalid'); return; } done = true; res(v); ov.close(); };
    ov.querySelector('[data-ok]').onclick = ok;
    if (!o.multi) inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  });
}
function toast(msg, type = 'ok', o = {}) {
  const box = $('#toasts'), el = document.createElement('div');
  const icn = { ok: 'check', err: 'circle-alert', info: 'info', warn: 'triangle-alert' }[type] || 'info';
  el.className = 'toast ' + type;
  el.setAttribute('role', type === 'err' ? 'alert' : 'status');
  el.innerHTML = `<span class="ic-wrap">${ic(icn, 'sm')}</span><span class="msg">${esc(msg)}</span>${o.action ? `<button type="button">${esc(o.action)}</button>` : ''}<button type="button" aria-label="Tutup">${ic('x', 'sm')}</button>`;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  const kill = () => el.remove();
  const btns = el.querySelectorAll('button');
  if (o.action) btns[0].onclick = () => { kill(); o.onAction && o.onAction(); };
  btns[btns.length - 1].onclick = kill;
  setTimeout(kill, o.ms || (type === 'err' ? 6000 : 3200));
}
/* Tooltip grafik & elemen [data-tip] */
(function () {
  const tip = () => $('#tip');
  const place = e => { const t = tip(); const x = Math.min(window.innerWidth - t.offsetWidth - 8, e.clientX + 14), y = Math.max(8, e.clientY - t.offsetHeight - 12); t.style.left = x + 'px'; t.style.top = y + 'px'; };
  document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (!el) return; const t = tip(); t.textContent = el.getAttribute('data-tip'); t.classList.add('on'); place(e); });
  document.addEventListener('mousemove', e => { if (tip().classList.contains('on')) place(e); });
  document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && !el.contains(e.relatedTarget)) tip().classList.remove('on'); });
  document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('[data-tip]'); const t = tip(); if (!el) { t.classList.remove('on'); return; } t.textContent = el.getAttribute('data-tip'); t.classList.add('on'); place(e.touches[0]); clearTimeout(t.__t); t.__t = setTimeout(() => t.classList.remove('on'), 2500); }, { passive: true });
})();

/* ---------- Router SPA (0 ms, tanpa ubah URL — aman di iframe) ---------- */
const VIEWS = {}, ACT = {}, INP = {}, CHG = {};
function view(id, def) { VIEWS[id] = def; }
function canSee(id) { const v = VIEWS[id]; return !!v && (!v.roles || v.roles.indexOf(role()) >= 0); }
function go(id, params, o = {}) {
  if (!canSee(id)) id = 'dashboard';
  if (!o.noHist && S.page && (S.page !== id || JSON.stringify(S.params) !== JSON.stringify(params || {}))) { S.hist.push([S.page, S.params]); if (S.hist.length > 30) S.hist.shift(); }
  S.page = id; S.params = params || {};
  document.body.classList.remove('nav-open');
  $('#gsRes').hidden = true;
  $$('.pop.transient').forEach(p => p.remove());
  render(true);
}
function back() { const h = S.hist.pop(); if (h) go(h[0], h[1], { noHist: true }); else go('dashboard', {}, { noHist: true }); }
function render(top) {
  const v = VIEWS[S.page], root = $('#app-container');
  if (!v) return;
  const ae = document.activeElement;
  const keep = ae && ae.id && root.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
  const y = window.scrollY;
  let html; CHREG = {};
  try { html = v.render(S.params || {}); }
  catch (e) { console.error(e); html = `<div class="card">${emptyState({ icon: 'triangle-alert', title: 'Halaman gagal dimuat', text: esc(e.message) })}</div>`; }
  root.className = 'content' + (v.rail ? ' with-rail' : '') + (v.kid ? ' kid' : '');
  root.innerHTML = html;
  if (v.mount) { try { v.mount(root, S.params || {}); } catch (e) { console.error(e); } }
  chrome(); fitCharts(root);
  $$('.side-layout .vtabs', root).forEach(v => { const on = $('.on', v); if (on && v.scrollWidth > v.clientWidth) v.scrollLeft = on.offsetLeft - v.clientWidth / 2 + on.offsetWidth / 2; });
  if (top) { window.scrollTo(0, 0); try { root.focus({ preventScroll: true }); } catch (e) { } }
  else window.scrollTo(0, y);
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch (e) { } } }
}
let rrq = 0;
function rerender() { if (!S.booted) return; cancelAnimationFrame(rrq); rrq = requestAnimationFrame(() => render(false)); }

/* Delegasi event global: [data-go] navigasi, [data-act] aksi, [data-input]/[data-change] */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); let p = {}; try { p = g.dataset.p ? JSON.parse(g.dataset.p) : {}; } catch (x) { } go(g.dataset.go, p); return; }
  const a = e.target.closest('[data-act]');
  if (a && !a.disabled) { const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); fn(a, e); } }
});
document.addEventListener('input', e => { const a = e.target.closest && e.target.closest('[data-input]'); if (a && INP[a.dataset.input]) INP[a.dataset.input](a, e); });
document.addEventListener('change', e => { const a = e.target.closest && e.target.closest('[data-change]'); if (a && CHG[a.dataset.change]) CHG[a.dataset.change](a, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { const el = e.target; if (el && el.matches && el.matches('[data-act][role=button], [data-go][role=button], tr[data-act]')) { e.preventDefault(); el.click(); } }
});

/* ---------- Pemuat skrip CDN sesuai kebutuhan (lazy) ---------- */
const LOADED = {};
function loadScript(src) {
  if (LOADED[src]) return LOADED[src];
  LOADED[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete LOADED[src]; rej(new Error('Gagal memuat pustaka ' + src.split('/').slice(-1)[0] + '. Periksa koneksi internet.')); }; document.head.appendChild(s); });
  return LOADED[src];
}

/* ==========================================================================
 * KOMPONEN UI
 * ========================================================================== */
function pageHead(title, sub, acts, o = {}) {
  return `<div class="page-head"><div>${o.back ? `<a class="back-link" data-act="back" role="button" tabindex="0">${ic('chevron-left', 'sm')}${esc(o.back)}</a>` : ''}
    <div class="row wrap" style="gap:10px"><h1>${esc(title)}</h1>${o.badge || ''}</div>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
    ${acts ? `<div class="acts">${acts}</div>` : ''}</div>${PH_END}`;
}
/** Penanda akhir judul halaman (tempat menyisipkan kartu, mis. Penjelasan AI). */
const PH_END = '<span class="ph-end" hidden></span>';
function card(title, body, o = {}) {
  return `<section class="card ${o.cls || ''}" ${o.id ? `id="${o.id}"` : ''}>${title ? `<div class="card-h"><div class="grow"><h2>${title}</h2>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}</div>${o.extra || ''}</div>` : ''}${body}</section>`;
}
const TONES = { ok: 't-ok', warn: 't-warn', bad: 't-bad', draft: 't-draft', info: 't-info', lav: 't-lav' };
const pill = (txt, tone = 'ok', icn) => `<span class="pill ${TONES[tone] || tone}">${icn ? ic(icn) : ''}${esc(txt)}</span>`;
const STATUS_TONE = { Aktif: 'ok', Lunas: 'ok', Disetujui: 'ok', Aman: 'ok', Lengkap: 'ok', Diterima: 'info', Ditransfer: 'info', Selesai: 'ok', Menunggu: 'warn', Sebagian: 'warn', 'Mendekati Batas': 'warn', Ditetapkan: 'draft', Ditolak: 'bad', Terlampaui: 'bad', Terkunci: 'bad', Dilepas: 'draft', Nonaktif: 'draft', Dihapus: 'bad', Ditutup: 'draft', Otomatis: 'info', Manual: 'draft', 'Belum Lengkap': 'warn' };
const statusPill = s => pill(s || '—', STATUS_TONE[s] || 'draft');
function delta(cur, prev, invert) {
  if (!prev) return '';
  const d = (N(cur) - N(prev)) / Math.abs(N(prev)) * 100;
  if (!isFinite(d)) return '';
  const up = d >= 0, good = invert ? !up : up;
  return `<span class="delta ${good ? 't-ok' : 't-bad'}">${ic(up ? 'arrow-up-right' : 'arrow-down-right', 'sm')}${fmtD.format(Math.abs(Math.round(d * 10) / 10))}%</span>`;
}
function statCard(o) {
  return `<div class="card stat-card ${o.cls || ''}" ${o.go ? `data-go="${o.go}" role="button" tabindex="0" style="cursor:pointer"` : ''}>
    <div class="row between"><span class="lbl muted small semi">${esc(o.label)}</span>${o.icon ? `<span class="icon-tile" style="${o.color ? `background:${tint(o.color, 18)};color:${deep(o.color)}` : ''}">${ic(o.icon)}</span>` : ''}</div>
    <div class="stat"><span class="val ${o.big ? 'lg' : ''}">${o.value}</span>${o.foot ? `<span class="small muted">${o.foot}</span>` : ''}</div></div>`;
}
function emptyState(o = {}) {
  return `<div class="empty"><div class="art">${ic(o.icon || 'sparkles')}</div><h3>${esc(o.title || 'Belum ada data')}</h3>${o.text ? `<p class="small">${o.text}</p>` : ''}${o.cta ? `<div class="mt-8">${o.cta}</div>` : ''}</div>`;
}
function skeletonPage() {
  const b = (h, w) => `<div class="sk" style="height:${h}px;${w ? `width:${w}` : ''}"></div>`;
  return `<div class="stack"><div class="stack sm">${b(30, '260px')}${b(16, '420px')}</div>
    <div class="kpi-row">${Array(4).fill(`<div class="card">${b(14, '60%')}<div class="mt-12">${b(26, '80%')}</div></div>`).join('')}</div>
    <div class="grid"><div class="c-8 card">${b(220)}</div><div class="c-4 card">${b(220)}</div></div>
    <div class="card">${Array(5).fill(b(18)).join('<div style="height:14px"></div>')}</div></div>`;
}
function progress(p, o = {}) {
  const v = Math.max(0, Math.min(100, N(p)));
  const col = o.color || (o.status ? ({ ok: 'var(--brand)', warn: 'var(--honey)', bad: 'var(--coral)' }[o.status]) : 'var(--brand)');
  return `<div class="prog ${o.thick ? 'thick' : ''}" role="progressbar" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%;background:${col}"></i>${o.mark ? `<span class="mark" style="left:${o.mark}%"></span>` : ''}</div>`;
}
function ring(p, o = {}) {
  const size = o.size || 84, sw = o.stroke || 9, r = (size - sw) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, N(p)));
  return `<div class="ring-wrap" style="width:${size}px;height:${size}px;position:relative;flex:none"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--tint-2)" stroke-width="${sw}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${o.color || 'var(--primary)'}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c * v / 100} ${c}"/></svg><div class="ring-txt" style="font-size:${o.fs || Math.max(12, size / 5.5)}px">${o.label !== undefined ? o.label : Math.round(v) + '%'}</div></div>`;
}
/** Foto profil (thumbnail data URL dari tabel Foto_Profil) atau inisial berwarna. */
const fotoOf = uid => { const f = uid && (S.data.Foto_Profil || []).find(x => x.Pengguna === uid); return f && /^data:image\/(jpeg|png|webp);base64,/.test(f.Foto) ? f.Foto : ''; };
function avatar(u, cls = '') {
  const nm = u ? u.Nama : '?', col = (u && u.Warna) || '#5BB98B', foto = fotoOf(u && u.ID);
  const ini = String(nm).split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
  if (foto) return `<span class="avatar has-foto ${cls}" style="background:${col}" title="${esc(nm)}"><img src="${foto}" alt="" loading="lazy" decoding="async"></span>`;
  return `<span class="avatar ${cls}" style="background:${col}" title="${esc(nm)}">${esc(ini)}</span>`;
}
function tabs(key, items, def) {
  const cur = S.ui.tab[key] || def || items[0][0];
  return `<div class="seg" role="tablist">${items.map(([k, l, icn]) => `<button type="button" role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}" data-act="tab" data-key="${key}" data-v="${esc(k)}">${icn ? ic(icn, 'sm') : ''}${esc(l)}</button>`).join('')}</div>`;
}
const tabOf = (key, def) => S.ui.tab[key] || def;
ACT.tab = el => { S.ui.tab[el.dataset.key] = el.dataset.v; rerender(); };
ACT.back = () => back();

/* ---------- Kategori, pengguna, rekening ---------- */
function katOf(nama, jenis) { return D('Kategori').find(k => k.Nama === nama && (!jenis || k.Jenis === jenis)) || { Nama: nama, Ikon: 'tag', Warna: '#8FA79B' }; }
function catPill(nama, jenis) { const k = katOf(nama, jenis); return `<span class="cat-pill" style="background:${tint(k.Warna, 16)};color:${deep(k.Warna)}">${ic(k.Ikon || 'tag')}${esc(nama)}</span>`; }
function catTile(nama, jenis, cls = '') { const k = katOf(nama, jenis); return `<span class="icon-tile ${cls}" style="background:${tint(k.Warna, 18)};color:${deep(k.Warna)}">${ic(k.Ikon || 'tag')}</span>`; }
const userOf = id => S.users.find(u => u.ID === id);
const uName = id => { if (id === 'KELUARGA') return 'Keluarga'; const u = userOf(id); return u ? u.Nama + (u.Status === 'Dihapus' ? ' (dihapus)' : '') : (id ? 'Anggota lain' : '—'); };
const rekOf = id => D('Rekening').find(r => r.ID === id);
const rekName = id => { const r = rekOf(id); return r ? `${r.Nama}${r.Digit_Akhir ? ' •••• ' + r.Digit_Akhir : ''}` : (id ? 'Rekening lain' : '—'); };
const kategoriList = (jenis, opt = {}) => D('Kategori').filter(k => k.Jenis === jenis && k.Aktif !== 'Tidak' && (opt.adj || k.Nama !== 'Penyesuaian Saldo') && (opt.anak ? k.Induk === 'Uang Jajan' : (opt.all || k.Induk !== 'Uang Jajan'))).sort((a, b) => N(a.Urutan) - N(b.Urutan)).map(k => k.Nama);
const rekOptions = (filter) => D('Rekening').filter(r => r.Aktif !== 'Tidak' && (!filter || filter(r))).map(r => [r.ID, rekName(r.ID)]);
const memberOptions = (withFamily = true) => (withFamily ? [['KELUARGA', 'Keluarga']] : []).concat(S.users.filter(u => u.Status === 'Aktif').map(u => [u.ID, `${u.Nama} (${u.Peran})`]));

/* ==========================================================================
 * TABEL DATA: cari (debounce), filter, urut, paginasi, ekspor Excel/PDF
 * ========================================================================== */
const TBL = {};
function table(id, cfg) {
  TBL[id] = cfg;
  const st = S.ui.t[id] || (S.ui.t[id] = { q: '', f: {}, page: 1, sort: cfg.sort || null });
  if (cfg.initQ !== undefined && st.__iq !== cfg.initQ) { st.q = cfg.initQ; st.__iq = cfg.initQ; }
  const tools = cfg.tools === false ? '' : `<div class="tbl-tools">
    ${cfg.search !== false ? `<div class="search-in">${ic('search', 'sm')}<input id="ts-${id}" class="inp" type="search" placeholder="${esc(cfg.ph || 'Cari…')}" value="${esc(st.q)}" data-input="tblSearch" data-t="${id}" aria-label="Cari di tabel"></div>` : ''}
    ${(cfg.filters || []).map(f => `<select class="inp" data-change="tblFilter" data-t="${id}" data-k="${f.k}" aria-label="${esc(f.l)}"><option value="">${esc(f.l)}: Semua</option>${f.opts.map(o => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return `<option value="${esc(v)}" ${st.f[f.k] === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`).join('')}
    ${cfg.toolsExtra || ''}<div class="grow"></div>
    ${cfg.export !== false ? `<button type="button" class="btn btn-secondary btn-sm" data-act="exportTbl" data-t="${id}" data-fmt="xlsx">${ic('file-spreadsheet', 'sm')}<span class="hide-sm">Unduh</span> Excel</button><button type="button" class="btn btn-secondary btn-sm" data-act="exportTbl" data-t="${id}" data-fmt="pdf">${ic('printer', 'sm')}<span class="hide-sm">Unduh</span> PDF</button>` : ''}
  </div>`;
  return `<div class="tbl-box">${tools}<div id="tb-${id}">${tableBody(id)}</div></div>`;
}
function tableRows(id) {
  const cfg = TBL[id], st = S.ui.t[id];
  let rows = cfg.rows.slice();
  if (st.q) { const q = st.q.toLowerCase(); rows = rows.filter(r => (cfg.text ? cfg.text(r) : Object.values(r).join(' ')).toLowerCase().indexOf(q) >= 0); }
  Object.keys(st.f).forEach(k => { const v = st.f[k]; if (!v) return; const f = (cfg.filters || []).find(x => x.k === k); if (f) rows = rows.filter(r => f.fn ? f.fn(r, v) : String(r[k]) === v); });
  if (st.sort) {
    const c = cfg.cols.find(x => x.k === st.sort.k), g = c && (c.s || (r => r[c.k]));
    if (g) rows.sort((a, b) => { const x = g(a), y = g(b); return (x > y ? 1 : x < y ? -1 : 0) * (st.sort.d || 1); });
  }
  return rows;
}
function tableBody(id) {
  const cfg = TBL[id], st = S.ui.t[id], rows = tableRows(id);
  const ps = cfg.pageSize || 25, pages = Math.max(1, Math.ceil(rows.length / ps));
  if (st.page > pages) st.page = pages;
  if (!rows.length) return emptyState(st.q || Object.values(st.f).some(Boolean) ? { icon: 'search', title: 'Tidak ada hasil', text: 'Ubah kata kunci atau filter pencarian.' } : (cfg.empty || {}));
  const view = rows.slice((st.page - 1) * ps, st.page * ps);
  const head = cfg.cols.map(c => {
    const sortable = c.s !== false, on = st.sort && st.sort.k === c.k;
    return `<th class="${c.num ? 'num' : ''} ${sortable ? 'sortable' : ''} ${c.hideSm ? 'hide-sm' : ''}" ${sortable ? `data-act="tblSort" data-t="${id}" data-k="${c.k}" role="button" tabindex="0" aria-sort="${on ? (st.sort.d > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${esc(c.l)}${on ? ic(st.sort.d > 0 ? 'chevron-up' : 'chevron-down') : ''}</th>`;
  }).join('') + (cfg.act ? '<th class="act"><span class="sr-only">Aksi</span></th>' : '');
  const body = view.map(r => `<tr class="${r.__p ? 'pending' : ''} ${cfg.click ? 'clickable' : ''}" ${cfg.click ? `data-act="tblClick" data-t="${id}" data-id="${esc(r.ID)}" tabindex="0"` : ''}>${cfg.cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.cls || ''} ${c.hideSm ? 'hide-sm' : ''}">${c.f ? c.f(r) : esc(r[c.k])}</td>`).join('')}${cfg.act ? `<td class="act">${cfg.act(r)}</td>` : ''}</tr>`).join('');
  const foot = cfg.foot ? `<tfoot><tr>${cfg.foot(rows)}</tr></tfoot>` : '';
  let pg = '';
  if (pages > 1) {
    const btn = (p, l, dis) => `<button type="button" ${dis ? 'disabled' : ''} class="${p === st.page ? 'on' : ''}" data-act="tblPage" data-t="${id}" data-pg="${p}" aria-label="Halaman ${p}">${l}</button>`;
    const from = Math.max(1, Math.min(st.page - 2, pages - 4)), to = Math.min(pages, from + 4);
    pg = btn(st.page - 1, ic('chevron-left', 'sm'), st.page === 1);
    for (let p = from; p <= to; p++) pg += btn(p, p);
    pg += btn(st.page + 1, ic('chevron-right', 'sm'), st.page === pages);
  }
  return `<div class="tbl-wrap"><table class="tbl ${cfg.compact ? 'compact' : ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>
    <div class="pager"><span>${rows.length > ps ? `${(st.page - 1) * ps + 1}–${Math.min(st.page * ps, rows.length)} dari ` : ''}${fmtN.format(rows.length)} data</span><div class="pg">${pg}</div></div>`;
}
const refreshTable = id => { const el = $('#tb-' + id); if (el && TBL[id]) el.innerHTML = tableBody(id); };
INP.tblSearch = debounce(el => { const id = el.dataset.t; S.ui.t[id].q = el.value; S.ui.t[id].page = 1; refreshTable(id); }, 250);
CHG.tblFilter = el => { const id = el.dataset.t; S.ui.t[id].f[el.dataset.k] = el.value; S.ui.t[id].page = 1; refreshTable(id); };
ACT.tblSort = el => { const st = S.ui.t[el.dataset.t], k = el.dataset.k; st.sort = st.sort && st.sort.k === k ? { k: k, d: -st.sort.d } : { k: k, d: -1 }; refreshTable(el.dataset.t); };
ACT.tblPage = el => { S.ui.t[el.dataset.t].page = N(el.dataset.pg); refreshTable(el.dataset.t); };
ACT.tblClick = el => { const cfg = TBL[el.dataset.t]; const r = cfg.rows.find(x => x.ID === el.dataset.id); if (r && cfg.click) cfg.click(r); };
ACT.exportTbl = (el) => {
  const id = el.dataset.t, cfg = TBL[id], rows = tableRows(id);
  if (!rows.length) { toast('Tidak ada data untuk diekspor.', 'warn'); return; }
  const cols = cfg.cols.filter(c => c.x !== false);
  const header = cols.map(c => c.l);
  const strip = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.trim(); };
  const data = rows.map(r => cols.map(c => c.x ? c.x(r) : (c.f ? strip(c.f(r)) : r[c.k])));
  const title = cfg.title || 'Data SAKUKU';
  const chartEl = el.closest('.card, section') && el.closest('.card, section').parentElement.querySelector('[data-export-chart]');
  if (el.dataset.fmt === 'xlsx') exportXlsx(title, header, data);
  else exportPdf(title, cfg.subtitle || '', header, data, chartEl);
};

/* ---------- Ekspor Excel (SheetJS) & PDF (jsPDF + AutoTable), dimuat saat dibutuhkan ---------- */
async function exportXlsx(title, header, rows) {
  try {
    toast('Menyiapkan file Excel…', 'info', { ms: 1500 });
    await loadScript(CDN + 'xlsx@0.18.5/dist/xlsx.full.min.js');
    const ws = XLSX.utils.aoa_to_sheet([[title], ['Dicetak: ' + tgl(today())], [], header].concat(rows));
    ws['!cols'] = header.map((h, i) => ({ wch: Math.min(40, Math.max(String(h).length, ...rows.slice(0, 200).map(r => String(r[i] === undefined ? '' : r[i]).length)) + 2) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName(title) + '.xlsx');
  } catch (e) { toast(e.message, 'err'); }
}
async function exportPdf(title, subtitle, header, rows, chartEl) {
  try {
    toast('Menyiapkan file PDF…', 'info', { ms: 1500 });
    await loadScript(CDN + 'jspdf@2.5.1/dist/jspdf.umd.min.js');
    await loadScript(CDN + 'jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js');
    const doc = new window.jspdf.jsPDF({ orientation: header.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(31, 45, 39); doc.text(title, 40, 48);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(95, 114, 104);
    doc.text((subtitle ? subtitle + '  ·  ' : '') + 'Dicetak ' + tgl(today()) + ' · SAKUKU', 40, 66);
    let y = 84;
    if (chartEl) {
      const png = await svgToPng(chartEl.querySelector('svg'));
      if (png) { const h = Math.min(220, (W - 80) * png.h / png.w); doc.addImage(png.url, 'PNG', 40, y, (W - 80), h); y += h + 14; }
    }
    doc.autoTable({ head: [header], body: rows.map(r => r.map(v => typeof v === 'number' ? fmtN.format(v) : String(v === undefined ? '' : v))), startY: y, styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: [31, 45, 39] }, headStyles: { fillColor: [46, 125, 87], textColor: 255 }, alternateRowStyles: { fillColor: [244, 250, 246] }, margin: { left: 40, right: 40 } });
    downloadBlob(doc.output('blob'), fileName(title) + '.pdf');
  } catch (e) { toast(e.message, 'err'); }
}
function svgToPng(svg) {
  if (!svg) return Promise.resolve(null);
  return new Promise(res => {
    const clone = svg.cloneNode(true), vb = svg.viewBox.baseVal, w = vb && vb.width || svg.clientWidth, h = vb && vb.height || svg.clientHeight;
    const src = svg.querySelectorAll('*'), dst = clone.querySelectorAll('*');
    src.forEach((el, i) => { const cs = getComputedStyle(el); ['fill', 'stroke', 'font-size', 'font-family', 'font-weight', 'stroke-dasharray', 'opacity'].forEach(p => { const v = cs.getPropertyValue(p); if (v) dst[i].style.setProperty(p, v); }); });
    clone.setAttribute('xmlns', SVG_NS); clone.setAttribute('width', w); clone.setAttribute('height', h);
    const img = new Image(), scale = 2;
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); res({ url: c.toDataURL('image/png'), w: w, h: h }); };
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  });
}
const fileName = t => String(t).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '_' + today();
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Berkas diunduh: ' + name, 'ok');
}

/* ==========================================================================
 * FORM DINAMIS (drawer): validasi inline, field kondisional, unggah berkas
 * ========================================================================== */
function optList(f, vals) { const o = typeof f.opts === 'function' ? f.opts(vals) : (f.opts || []); return o.map(x => Array.isArray(x) ? x : [x, x]); }
function fieldHtml(f, v, vals) {
  const id = 'f_' + f.k, req = f.req ? '<span class="req">*</span>' : '';
  const val = v === undefined || v === null ? '' : v;
  let ctl = '';
  switch (f.t) {
    case 'money': ctl = `<div class="inp-group"><span class="pre">Rp</span><input id="${id}" class="inp num" name="${f.k}" inputmode="numeric" autocomplete="off" data-money value="${val !== '' ? fmtN.format(N(val)) : ''}" placeholder="0"></div>`; break;
    case 'number': ctl = `<div class="inp-group"><input id="${id}" class="inp num" name="${f.k}" type="number" step="${f.step || 'any'}" min="${f.min !== undefined ? f.min : ''}" max="${f.max !== undefined ? f.max : ''}" value="${esc(val)}" placeholder="${esc(f.ph || '0')}">${f.suf ? `<span class="suf">${esc(f.suf)}</span>` : ''}</div>`; break;
    case 'date': case 'month': case 'email': case 'tel': case 'time': ctl = `<input id="${id}" class="inp" name="${f.k}" type="${f.t}" value="${esc(val)}" ${f.t === 'tel' ? 'inputmode="tel"' : ''} ${f.t === 'time' ? `step="${f.step || 300}"${f.max ? ` max="${f.max}"` : ''}` : ''}>`; break;
    case 'select': ctl = `<select id="${id}" class="inp" name="${f.k}">${f.noEmpty ? '' : `<option value="">${esc(f.ph || 'Pilih…')}</option>`}${optList(f, vals).map(([a, b]) => `<option value="${esc(a)}" ${String(val) === String(a) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`; break;
    case 'textarea': ctl = `<textarea id="${id}" class="inp" name="${f.k}" rows="${f.rows || 3}" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>`; break;
    case 'toggle': ctl = `<label class="switch"><input id="${id}" type="checkbox" name="${f.k}" ${val === 'Ya' || val === true || (val === '' && f.def === 'Ya') ? 'checked' : ''}><span class="tr"></span><span class="small muted">${esc(f.on || 'Aktif')}</span></label>`; break;
    case 'seg': ctl = `<div class="radio-cards" role="radiogroup">${optList(f, vals).map(([a, b], i) => `<label class="radio-card"><input type="radio" name="${f.k}" value="${esc(a)}" ${String(val || (i === 0 && f.req ? a : '')) === String(a) ? 'checked' : ''}><span class="semi">${esc(b)}</span></label>`).join('')}</div>`; break;
    case 'file': ctl = `<div class="drop" data-drop>${ic('cloud-upload', 'lg')}<div class="semi" style="color:var(--text)">Seret berkas atau klik untuk memilih</div><div class="small">${esc(f.ph || 'JPG, PNG, atau PDF · maks. 5 MB')}</div><input id="${id}" type="file" name="${f.k}" accept="${f.accept || ACCEPT_FILE}" ${f.capture ? 'capture="environment"' : ''} aria-label="${esc(f.l)}"></div><div data-filechip>${f.existing ? `<div class="file-chip">${ic('paperclip')}<span class="small grow">Berkas tersimpan</span></div>` : ''}</div>`; break;
    case 'readonly': ctl = `<div class="inp" style="display:flex;align-items:center" id="${id}">${f.f ? f.f(vals) : esc(val)}</div>`; break;
    case 'html': ctl = f.html(vals); break;
    default: ctl = `<input id="${id}" class="inp" name="${f.k}" type="text" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.max ? `maxlength="${f.max}"` : ''} autocomplete="off">`;
  }
  const hidden = f.show && !f.show(vals);
  return `<div class="fld ${f.col ? 'c' + f.col : ''}" data-k="${f.k}" ${hidden ? 'hidden' : ''}>${f.t === 'html' && !f.l ? '' : `<label for="${id}">${esc(f.l)}${req}</label>`}${ctl}${f.help ? `<div class="help">${f.help}</div>` : ''}<div class="err">${ic('circle-alert', 'sm')}<span></span></div></div>`;
}
function readForm(root, fields) {
  const vals = {};
  fields.forEach(f => {
    if (['readonly', 'html', 'file'].indexOf(f.t) >= 0) return;
    const wrap = root.querySelector(`.fld[data-k="${f.k}"]`);
    if (f.t === 'seg') { const c = root.querySelector(`input[name="${f.k}"]:checked`); vals[f.k] = c ? c.value : ''; return; }
    const el = root.querySelector('#f_' + f.k);
    if (!el) return;
    if (f.t === 'toggle') vals[f.k] = el.checked ? 'Ya' : 'Tidak';
    else if (f.t === 'money') vals[f.k] = el.value === '' ? '' : N(el.value.replace(/\./g, ''));
    else if (f.t === 'number') vals[f.k] = el.value === '' ? '' : Number(el.value);
    else vals[f.k] = el.value.trim();
    if (wrap && wrap.hidden) vals[f.k] = vals[f.k];
  });
  return vals;
}
function openForm(o) {
  const vals0 = Object.assign({}, o.rec || {});
  (o.fields || []).forEach(f => { if ((vals0[f.k] === undefined || vals0[f.k] === '') && f.def !== undefined) vals0[f.k] = typeof f.def === 'function' ? f.def() : f.def; });
  let file = null;
  const body = `${o.intro || ''}<form class="form-grid" novalidate>${o.fields.map(f => fieldHtml(f, vals0[f.k], vals0)).join('')}</form>${o.after || ''}`;
  const ov = modal({ title: o.title, sub: o.sub, drawer: o.drawer !== false, size: o.size || '', body: body,
    foot: `${o.del ? `<button type="button" class="btn btn-soft-danger" data-del style="margin-right:auto">${ic('trash2', 'sm')}Hapus</button>` : ''}<button type="button" class="btn btn-secondary" data-close>Batal</button><button type="button" class="btn btn-primary" data-submit>${ic('check', 'sm')}${esc(o.submit || 'Simpan')}</button>` });
  const form = ov.querySelector('form');
  const refreshShow = () => {
    const v = Object.assign({}, vals0, readForm(form, o.fields));
    o.fields.forEach(f => {
      const w = form.querySelector(`.fld[data-k="${f.k}"]`);
      if (f.show && w) w.hidden = !f.show(v);
      if (f.t === 'readonly' && f.f && w) { const r = w.querySelector('#f_' + f.k); if (r) r.innerHTML = f.f(v); }
    });
    if (o.onChange) o.onChange(v, form);
  };
  form.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-money]')) { const d = t.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); t.value = d ? fmtN.format(Number(d)) : ''; }
    const w = t.closest('.fld'); if (w) w.classList.remove('invalid');
    refreshShow();
  });
  form.addEventListener('change', refreshShow);
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') { e.preventDefault(); submit(); } });
  form.querySelectorAll('input[type=file]').forEach(inp => {
    const drop = inp.closest('[data-drop]');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, () => drop.classList.add('over')));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove('over')));
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      const chip = inp.closest('.fld').querySelector('[data-filechip]');
      chip.innerHTML = `<div class="file-chip"><span class="spin"></span><span class="small">Memproses berkas…</span></div>`;
      try {
        file = await readFile(f);
        chip.innerHTML = `<div class="file-chip">${/^image/.test(file.mime) ? `<img src="${file.data}" alt="">` : `<span class="icon-tile sm">${ic('file-text')}</span>`}<div class="grow col"><span class="small semi trunc">${esc(file.name)}</span><span class="xs muted">${(file.size / 1024).toFixed(0)} KB${file.compressed ? ' · dikompres' : ''}</span></div><button type="button" class="btn-icon" data-rmfile aria-label="Hapus berkas">${ic('x', 'sm')}</button></div>`;
        chip.querySelector('[data-rmfile]').onclick = () => { file = null; inp.value = ''; chip.innerHTML = ''; };
      } catch (err) { file = null; inp.value = ''; chip.innerHTML = ''; toast(err.message, 'err'); }
    });
  });
  function submit() {
    const v = readForm(form, o.fields);
    const all = Object.assign({}, vals0, v);
    let bad = null;
    o.fields.forEach(f => {
      const w = form.querySelector(`.fld[data-k="${f.k}"]`);
      if (!w || w.hidden || ['readonly', 'html'].indexOf(f.t) >= 0) return;
      let msg = '';
      const x = f.t === 'file' ? (file || f.existing) : v[f.k];
      if (f.req && (x === '' || x === undefined || x === null)) msg = f.t === 'file' ? 'Unggah berkas.' : 'Wajib diisi.';
      else if (f.t === 'money' && f.req && N(x) <= 0 && !f.allowZero) msg = 'Harus lebih dari 0.';
      else if (f.valid) msg = f.valid(x, all) || '';
      w.classList.toggle('invalid', !!msg);
      if (msg) { w.querySelector('.err span').textContent = msg; if (!bad) bad = w; }
    });
    if (bad) { const i = bad.querySelector('input,select,textarea'); if (i) i.focus(); bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const out = {};
    o.fields.forEach(f => { const w = form.querySelector(`.fld[data-k="${f.k}"]`); if (v[f.k] !== undefined && !(w && w.hidden && f.clearHidden !== false && f.show)) out[f.k] = v[f.k]; });
    if (o.rec && o.rec.ID) out.ID = o.rec.ID;
    const res = o.onSubmit(out, file, ov);
    if (res !== false) ov.close();
  }
  ov.querySelector('[data-submit]').onclick = submit;
  if (o.del) ov.querySelector('[data-del]').onclick = () => { ov.close(); o.del(); };
  setTimeout(refreshShow, 0);
  return ov;
}
/** Baca berkas → base64; gambar dikompres (maks. 1600 px, kualitas 0,7). */
function readFile(f) {
  return new Promise((res, rej) => {
    if (!/^(image\/(jpeg|png|webp|gif)|application\/pdf)$/.test(f.type)) return rej(new Error('Format harus JPG, PNG, WEBP, atau PDF.'));
    if (f.size > 12 * 1024 * 1024) return rej(new Error('Ukuran berkas maksimal 5 MB.'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Berkas tidak dapat dibaca.'));
    fr.onload = () => {
      const data = fr.result;
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { if (f.size > 5 * 1024 * 1024) return rej(new Error('Ukuran berkas maksimal 5 MB.')); return res({ name: f.name, mime: f.type, data: data, size: f.size }); }
      const img = new Image();
      img.onload = () => {
        const max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', 0.7), size = Math.round(out.length * 0.75);
        if (size > 5 * 1024 * 1024) return rej(new Error('Gambar terlalu besar setelah dikompres.'));
        res({ name: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: out, size: size, compressed: true });
      };
      img.onerror = () => rej(new Error('Gambar tidak valid.'));
      img.src = data;
    };
    fr.readAsDataURL(f);
  });
}
/** Pratinjau berkas Drive di modal (tanpa tab baru) + tombol unduh. */
async function previewFile(fileId, title, loader) {
  if (!fileId && !loader) return;
  const ov = modal({ title: title || 'Pratinjau dokumen', size: 'lg', body: `<div class="center" style="padding:40px"><span class="spin"></span><p class="muted mt-12">Memuat berkas…</p></div>`, foot: `<button class="btn btn-secondary" data-close>Tutup</button><button class="btn btn-primary" data-dl disabled>${ic('download', 'sm')}Unduh</button>` });
  try {
    const f = await (loader ? loader() : server('fileGet', { fileId: fileId }));
    if (!ov.isConnected) return;
    const bin = atob(f.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: f.mime }));
    ov.querySelector('.m-body').innerHTML = /^image/.test(f.mime) ? `<img src="${url}" alt="${esc(f.name)}" style="max-width:100%;max-height:70vh;display:block;margin:0 auto;border-radius:12px">` : `<iframe src="${url}" title="${esc(f.name)}" style="width:100%;height:70vh;border:0;border-radius:12px;background:#fff"></iframe>`;
    const dl = ov.querySelector('[data-dl]'); dl.disabled = false;
    dl.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); };
  } catch (e) { if (ov.isConnected) ov.querySelector('.m-body').innerHTML = emptyState({ icon: 'circle-alert', title: 'Berkas tidak dapat dibuka', text: esc(e.message) }); }
}

/* ==========================================================================
 * GRAFIK SVG RINGAN (tanpa pustaka, tema-aware, tooltip)
 * ========================================================================== */
const PAL = ['#5BB98B', '#9ED3E3', '#F3C26B', '#E5806A', '#B8A9E8', '#7FCFB0', '#4F9AB0', '#E06C8B', '#C98A5A', '#8FA79B'];
function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
let CHID = 0;
function monoPath(pts) {
  const n = pts.length; if (n < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const dx = [], dy = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; } const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; } }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) d += ` C${(pts[i][0] + dx[i] / 3).toFixed(1)},${(pts[i][1] + t[i] * dx[i] / 3).toFixed(1)} ${(pts[i + 1][0] - dx[i] / 3).toFixed(1)},${(pts[i + 1][1] - t[i + 1] * dx[i] / 3).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
  return d;
}
/* Grafik dirender ulang sesuai lebar kontainer sebenarnya → teks sumbu tetap 11px tajam di HP & desktop */
let CHREG = {};
function chReg(fn, o) { const k = 'c' + (++CHID); CHREG[k] = [fn, o]; return k; }
function fitCharts(root) {
  $$('svg.chart[data-ch]', root || document).forEach(svg => {
    const r = CHREG[svg.dataset.ch], box = svg.parentElement; if (!r || !box) return;
    const cs = getComputedStyle(box), w = Math.floor(box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    if (w < 120 || Math.abs(w - svg.viewBox.baseVal.width) < 6) return;
    const tmp = document.createElement('div'); tmp.innerHTML = r[0](Object.assign({}, r[1], { w, _fit: 1 }));
    const nw = tmp.firstElementChild; if (nw) svg.replaceWith(nw);
  });
}
window.addEventListener('resize', debounce(() => fitCharts(), 180));
function chArea(o) {
  const W = o.w || 640, H = o.h || 240, pl = 54, pr = 14, pt = 14, pb = 30, id = 'g' + (++CHID);
  const all = o.series.flatMap(s => s.values.map(N));
  const hi = Math.max(0, ...all), lo = Math.min(0, ...all);
  const max = o.max || niceMax(hi * 1.05 || 1), min = lo < 0 ? -niceMax(-lo * 1.05) : (o.zero === false ? Math.max(0, Math.floor(Math.min(...all) * 0.9 / niceMax(hi / 10)) * niceMax(hi / 10)) : 0);
  const n = o.labels.length, X = i => pl + (n <= 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)), Y = v => pt + (max - v) / ((max - min) || 1) * (H - pt - pb);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = min + (max - min) * k / 4, y = Y(v); g += `<line class="grid-l" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text class="ax" x="${pl - 8}" y="${y + 4}" text-anchor="end">${rpk(v, true)}</text>`; }
  const step = Math.ceil(n / Math.max(2, Math.min(o.maxLabels || 8, Math.floor((W - pl) / 58))));
  o.labels.forEach((l, i) => { if (i % step === 0 || (i === n - 1 && (n - 1) % step >= step / 2)) g += `<text class="ax" x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`; });
  let defs = '', paths = '';
  o.series.forEach((s, si) => {
    const col = s.color || PAL[si], pts = s.values.map((v, i) => [X(i), Y(N(v))]), d = monoPath(pts);
    if (o.fill !== false && s.fill !== false) {
      defs += `<linearGradient id="${id}${si}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".32"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`;
      paths += `<path d="${d} L${pts[pts.length - 1][0]},${Y(Math.max(min, 0))} L${pts[0][0]},${Y(Math.max(min, 0))} Z" fill="url(#${id}${si})"/>`;
    }
    paths += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${s.width || 2.5}" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="6 5"' : ''}/>`;
    if (o.dots !== false && pts.length) { const p = pts[pts.length - 1]; paths += `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${col}" stroke="var(--surface-solid)" stroke-width="2"/>`; }
  });
  let hits = '';
  const bw = n > 1 ? (W - pl - pr) / (n - 1) : W - pl - pr;
  o.labels.forEach((l, i) => { const tipTxt = (o.tipLabels ? o.tipLabels[i] : l) + '\n' + o.series.map(s => `${s.name}: ${o.fmt ? o.fmt(s.values[i]) : rp(s.values[i])}`).join('\n'); hits += `<rect class="hit" x="${X(i) - bw / 2}" y="${pt}" width="${bw}" height="${H - pt - pb}" data-tip="${esc(tipTxt)}"/>`; });
  return `<svg class="chart" data-ch="${chReg(chArea, o)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Grafik')}"><defs>${defs}</defs>${g}${paths}${hits}</svg>`;
}
function chBars(o) {
  const W = o.w || 640, H = o.h || 240, pl = 54, pr = 10, pt = 14, pb = 30;
  const all = o.series.flatMap(s => s.values.map(N)), max = niceMax(Math.max(1, ...all) * 1.05);
  const n = o.labels.length, gw = (W - pl - pr) / n, ns = o.series.length, bw = Math.min(28, (gw * 0.72) / ns);
  const Y = v => pt + (max - v) / max * (H - pt - pb);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max * k / 4, y = Y(v); g += `<line class="grid-l" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text class="ax" x="${pl - 8}" y="${y + 4}" text-anchor="end">${rpk(v, true)}</text>`; }
  const step = Math.ceil(n / Math.max(2, Math.min(o.maxLabels || 12, Math.floor((W - pl) / 62))));
  const lblMax = Math.max(6, Math.floor(gw * step / 6.4));
  let bars = '';
  o.labels.forEach((l, i) => {
    const x0 = pl + i * gw + (gw - bw * ns - (ns - 1) * 3) / 2;
    o.series.forEach((s, si) => {
      const v = N(s.values[i]), y = Y(v), h = Math.max(0, Y(0) - y), col = (s.colors && s.colors[i]) || s.color || PAL[si];
      bars += `<rect class="bar" x="${x0 + si * (bw + 3)}" y="${y}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="${col}" data-tip="${esc(l + '\n' + s.name + ': ' + (o.fmt ? o.fmt(v) : rp(v)))}"/>`;
    });
    if (i % step === 0) g += `<text class="ax" x="${pl + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle">${esc(String(l).length > lblMax ? String(l).slice(0, lblMax - 1) + '…' : l)}</text>`;
  });
  return `<svg class="chart" data-ch="${chReg(chBars, o)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Grafik batang')}">${g}${bars}</svg>`;
}
function chDonut(o) {
  const size = o.size || 200, sw = o.stroke || 26, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const total = o.items.reduce((s, x) => s + Math.max(0, N(x.value)), 0);
  let acc = 0, segs = '';
  if (total > 0) o.items.forEach((x, i) => {
    const v = Math.max(0, N(x.value)); if (!v) return;
    const len = c * v / total, gap = o.items.length > 1 ? Math.min(3, len * 0.3) : 0;
    segs += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${x.color || PAL[i % PAL.length]}" stroke-width="${sw}" stroke-dasharray="${Math.max(0, len - gap)} ${c}" stroke-dashoffset="${-acc}" data-tip="${esc(x.label + ': ' + rp(v) + ' (' + Math.round(v / total * 100) + '%)')}" style="cursor:pointer"/>`;
    acc += len;
  });
  else segs = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--tint-2)" stroke-width="${sw}"/>`;
  return `<div style="position:relative;width:${size}px;height:${size}px;margin:0 auto"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)" role="img" aria-label="${esc(o.title || 'Diagram donat')}">${segs}</svg>
    <div class="ring-txt" style="flex-direction:column;display:flex;align-items:center;justify-content:center"><span class="small muted" style="font-weight:500">${esc(o.centerLabel || 'Total')}</span><span style="font-size:${size > 170 ? 19 : 16}px;font-weight:700">${o.centerValue !== undefined ? o.centerValue : rpk(total)}</span></div></div>`;
}
function legend(items, total) {
  const t = total !== undefined ? total : items.reduce((s, x) => s + N(x.value), 0);
  return `<div class="legend mt-16">${items.map((x, i) => `<div class="li"><span class="catdot" style="background:${x.color || PAL[i % PAL.length]}"></span><span class="trunc">${esc(x.label)}</span><span class="v">${t ? Math.round(N(x.value) / t * 100) : 0}%</span></div>`).join('')}</div>`;
}
function chGauge(v, o = {}) {
  const W = o.w || 260, H = W * 0.62, cx = W / 2, cy = H - 14, r = W / 2 - 22, sw = 18;
  const pt = a => [cx + r * Math.cos(Math.PI * (1 - a)), cy - r * Math.sin(Math.PI * (1 - a))];
  const arc = (a0, a1, col) => { const p0 = pt(a0), p1 = pt(a1); return `<path d="M${p0[0]},${p0[1]} A${r},${r} 0 0 1 ${p1[0]},${p1[1]}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`; };
  const a = Math.max(0, Math.min(1, N(v) / 100)), p = pt(a), n = [cx + (r - 30) * Math.cos(Math.PI * (1 - a)), cy - (r - 30) * Math.sin(Math.PI * (1 - a))];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" style="max-width:${W}px;margin:0 auto" role="img" aria-label="Skor ${Math.round(v)} dari 100">${arc(0.01, 0.39, '#E5806A')}${arc(0.41, 0.69, '#F3C26B')}${arc(0.71, 0.99, '#5BB98B')}
    <line x1="${cx}" y1="${cy}" x2="${n[0]}" y2="${n[1]}" stroke="var(--text)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="9" fill="var(--text)"/><circle cx="${p[0]}" cy="${p[1]}" r="7" fill="#fff" stroke="var(--text)" stroke-width="3"/></svg>`;
}
function spark(values, o = {}) {
  const W = o.w || 160, H = o.h || 40, vs = values.map(N), max = Math.max(...vs), min = Math.min(...vs), rg = (max - min) || 1;
  const pts = vs.map((v, i) => [4 + i * (W - 8) / Math.max(1, vs.length - 1), 4 + (max - v) / rg * (H - 8)]);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${monoPath(pts)}" fill="none" stroke="${o.color || '#fff'}" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}

/* ==========================================================================
 * LOGIKA DOMAIN KEUANGAN (dihitung di klien → instan, tanpa round-trip)
 * ========================================================================== */
const isAdj = r => r.Kategori === 'Penyesuaian Saldo';
const pemasukanOf = per => D('Pemasukan').filter(r => !isAdj(r) && ymOf(r.Tanggal) === per);
const pengeluaranOf = per => D('Pengeluaran').filter(r => !isAdj(r) && ymOf(r.Tanggal) === per);
const inOf = per => sumBy(pemasukanOf(per), 'Nominal');
const outOf = per => sumBy(pengeluaranOf(per), 'Nominal');

/** Saldo per rekening. Untuk Istri/Anak ditambah S.selisih: bagian saldo dari transaksi yang tidak boleh mereka lihat. */
function saldoMap() {
  const m = saldoLokal();
  Object.keys(S.selisih || {}).forEach(id => { if (m[id] !== undefined) m[id] += S.selisih[id]; });
  return m;
}
/** Selisih saldo server dengan hitungan data lokal; dipanggil setelah data server diterapkan. */
function hitungSelisih(saldo) {
  const m = saldoLokal(), o = {};
  Object.keys(saldo || {}).forEach(id => { if (m[id] !== undefined && N(saldo[id]) !== m[id]) o[id] = N(saldo[id]) - m[id]; });
  return o;
}
function saldoLokal() {
  const m = {};
  D('Rekening').forEach(r => { m[r.ID] = N(r.Saldo_Awal); });
  const add = (id, v) => { if (m[id] !== undefined) m[id] += v; };
  D('Pemasukan').forEach(r => add(r.Rekening, N(r.Nominal)));
  D('Pengeluaran').forEach(r => add(r.Rekening, -N(r.Nominal)));
  D('Transfer_Rekening').forEach(r => { add(r.Dari_Rekening, -N(r.Nominal) - N(r.Biaya)); add(r.Ke_Rekening, N(r.Nominal)); });
  D('Piutang').forEach(r => add(r.Rekening, -N(r.Nominal)));
  D('Pembayaran_Utang').forEach(r => { if (r.Tipe === 'Piutang') add(r.Rekening, N(r.Nominal)); });
  D('Investasi_Transaksi').forEach(r => { if (r.Jenis === 'Beli') add(r.Rekening, -N(r.Nominal)); else if (r.Jenis === 'Jual') add(r.Rekening, N(r.Nominal)); });
  D('Aset_Riwayat').forEach(r => { if (r.Jenis === 'Pelepasan') add(r.Rekening, N(r.Nilai_Baru)); });
  return m;
}
function networth() {
  const sm = saldoMap();
  const kas = D('Rekening').filter(r => r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0);
  const investasi = sumBy(D('Investasi').filter(r => r.Status !== 'Ditutup'), 'Nilai_Terkini');
  const aset = sumBy(D('Aset').filter(r => r.Status === 'Aktif'), 'Nilai_Estimasi');
  const utang = sumBy(D('Utang').filter(r => r.Status !== 'Lunas'), 'Sisa');
  const piutang = sumBy(D('Piutang').filter(r => r.Status !== 'Lunas'), 'Sisa');
  const tujuan = new Set(D('Tujuan_Keuangan').map(t => t.ID)), tabungan = sumBy(D('Setoran_Tujuan').filter(s => tujuan.has(s.Tujuan_ID)), 'Nominal');
  return { kas, investasi, aset, utang, piutang, tabungan, harta: kas + investasi + aset + piutang, net: kas + investasi + aset + piutang - utang };
}
function anggaranRows(per) {
  const k = N(setg('AMBANG_KUNING')) || 80, m = N(setg('AMBANG_MERAH')) || 100;
  const out = pengeluaranOf(per);
  return D('Anggaran').filter(a => a.Periode === per).map(a => {
    const real = a.Kategori === 'Nafkah' ? sumBy(D('Transfer_Rekening').filter(t => t.Nafkah_ID && ymOf(t.Tanggal) === per), 'Nominal') : sumBy(out.filter(r => r.Kategori === a.Kategori), 'Nominal');
    const p = N(a.Pagu) ? real / N(a.Pagu) * 100 : 0;
    const st = p >= m ? 'Terlampaui' : p >= k ? 'Mendekati Batas' : 'Aman';
    return Object.assign({}, a, { real, sisa: N(a.Pagu) - real, pct: p, status: st, tone: st === 'Aman' ? 'ok' : st === 'Terlampaui' ? 'bad' : 'warn' });
  }).sort((a, b) => b.pct - a.pct);
}
function agregat(per) {
  if (!isS()) return S.agregat || { avgPemasukan: 0, avgPengeluaran: 0, kasLancar: 0, cicilanBulanan: 0, anggaranAman: 0, anggaranTotal: 0 };
  const months = lastMonths(addM(per, -1), 3);
  const avg = a => { const f = a.filter(x => x > 0); return f.length ? f.reduce((s, x) => s + x, 0) / f.length : 0; };
  const sm = saldoMap();
  const ang = anggaranRows(per).filter(a => a.Kategori !== 'Nafkah');
  return {
    periode: per, avgPemasukan: avg(months.map(inOf)), avgPengeluaran: avg(months.map(outOf)),
    kasLancar: D('Rekening').filter(r => ['Bank', 'Tunai', 'E-wallet'].indexOf(r.Jenis) >= 0 && r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0),
    cicilanBulanan: sumBy(D('Utang').filter(r => r.Status !== 'Lunas'), 'Cicilan'),
    anggaranAman: ang.filter(a => a.real <= N(a.Pagu)).length, anggaranTotal: ang.length,
    pemasukanBulanIni: inOf(per), pengeluaranBulanIni: outOf(per)
  };
}
function skor(agg) {
  const w = String(setg('BOBOT_SKOR') || '25,25,25,25').split(',').map(N);
  const tDD = N(setg('TARGET_DANA_DARURAT')) || 6, tTab = N(setg('TARGET_TABUNGAN')) || 20, bCic = N(setg('BATAS_CICILAN')) || 30;
  const dd = agg.avgPengeluaran ? agg.kasLancar / agg.avgPengeluaran : 0;
  const tab = agg.avgPemasukan ? (agg.avgPemasukan - agg.avgPengeluaran) / agg.avgPemasukan * 100 : 0;
  const cic = agg.avgPemasukan ? agg.cicilanBulanan / agg.avgPemasukan * 100 : 0;
  const pat = agg.anggaranTotal ? agg.anggaranAman / agg.anggaranTotal : 1;
  const s = [Math.min(1, dd / tDD), Math.max(0, Math.min(1, tab / tTab)), cic <= bCic ? 1 : Math.max(0, 1 - (cic - bCic) / bCic), pat];
  const items = [
    { k: 'dd', l: 'Dana Darurat', icon: 'umbrella', val: fmtD.format(Math.round(dd * 10) / 10) + '× pengeluaran', target: 'Target ' + tDD + '×', s: s[0], w: w[0], tip: dd < tDD ? `Tambah kas lancar ${rp((tDD - dd) * agg.avgPengeluaran)} agar dana darurat mencapai ${tDD}× pengeluaran bulanan.` : 'Dana darurat sudah memenuhi target.' },
    { k: 'tab', l: 'Rasio Tabungan', icon: 'piggy-bank', val: Math.round(tab) + '% pendapatan', target: 'Target ≥ ' + tTab + '%', s: s[1], w: w[1], tip: tab < tTab ? `Sisihkan ${rp((tTab - tab) / 100 * agg.avgPemasukan)} lagi per bulan untuk mencapai ${tTab}%.` : 'Rasio tabungan sehat.' },
    { k: 'cic', l: 'Rasio Cicilan Utang', icon: 'credit-card', val: Math.round(cic) + '% pendapatan', target: 'Batas ≤ ' + bCic + '%', s: s[2], w: w[2], tip: cic > bCic ? 'Cicilan melewati batas aman. Pertimbangkan pelunasan dipercepat untuk utang berbunga tinggi.' : 'Cicilan masih dalam batas aman.' },
    { k: 'pat', l: 'Kepatuhan Anggaran', icon: 'chart-pie', val: `${agg.anggaranAman} dari ${agg.anggaranTotal} pos aman`, target: 'Target 100%', s: s[3], w: w[3], tip: pat < 1 ? 'Beberapa pos anggaran terlampaui. Tinjau ulang pagu atau kurangi belanja di pos tersebut.' : 'Semua pos anggaran terkendali.' }
  ];
  items.forEach(i => { i.score = Math.round(i.s * i.w); i.status = i.s >= 0.85 ? 'Aman' : i.s >= 0.5 ? 'Perlu Perhatian' : 'Kritis'; i.tone = i.s >= 0.85 ? 'ok' : i.s >= 0.5 ? 'warn' : 'bad'; });
  const total = Math.round(items.reduce((a, i) => a + i.s * i.w, 0));
  return { total, items, label: total >= 80 ? 'Sehat' : total >= 60 ? 'Cukup Sehat' : total >= 40 ? 'Perlu Perhatian' : 'Kritis', tone: total >= 80 ? 'ok' : total >= 60 ? 'info' : total >= 40 ? 'warn' : 'bad' };
}

/* ---------- Nafkah ---------- */
const nafkahOf = per => D('Nafkah').find(n => n.Periode === per);
function nafkahInfo(nf) {
  if (!nf) return null;
  const pagu = D('Nafkah_Pagu').filter(p => p.Nafkah_ID === nf.ID);
  const transfers = D('Transfer_Rekening').filter(t => t.Nafkah_ID === nf.ID).sort((a, b) => a.Tanggal < b.Tanggal ? 1 : -1);
  const exp = D('Pengeluaran').filter(r => r.Nafkah_ID === nf.ID);
  const ditransfer = sumBy(transfers, 'Nominal'), realisasi = sumBy(exp, 'Nominal'), sisa = N(nf.Nominal) - realisasi;
  const perKat = {};
  exp.forEach(r => { perKat[r.Kategori] = (perKat[r.Kategori] || 0) + N(r.Nominal); });
  const pengalihan = D('Nafkah_Pengalihan').filter(p => p.Nafkah_ID === nf.ID);
  const ended = today().slice(0, 7) > nf.Periode;
  const done = [true, ditransfer >= N(nf.Nominal), nf.Status === 'Diterima', realisasi > 0, ended, pengalihan.some(p => p.Status === 'Disetujui') || (ended && sisa <= 0)];
  const cur = done.indexOf(false);
  return { nf, pagu, transfers, exp, ditransfer, realisasi, sisa, perKat, pengalihan, done, cur: cur < 0 ? 6 : cur };
}
const NF_STEPS = ['Tetapkan Pagu', 'Transfer Dana', 'Diterima Istri', 'Realisasi Belanja', 'Laporan Bersama', 'Pengalihan Sisa'];

/* ---------- LHKPN ---------- */
const LHKPN_GROUPS = ['Tanah dan Bangunan', 'Alat Transportasi dan Mesin', 'Harta Bergerak Lainnya', 'Surat Berharga', 'Kas dan Setara Kas', 'Harta Lainnya'];
const GROUP_ICON = { 'Tanah dan Bangunan': 'house', 'Alat Transportasi dan Mesin': 'car', 'Harta Bergerak Lainnya': 'gem', 'Surat Berharga': 'file-text', 'Kas dan Setara Kas': 'banknote', 'Harta Lainnya': 'layers', 'Utang': 'receipt' };
const GROUP_COLOR = { 'Tanah dan Bangunan': '#5BB98B', 'Alat Transportasi dan Mesin': '#4F9AB0', 'Harta Bergerak Lainnya': '#E0A43B', 'Surat Berharga': '#9B87D9', 'Kas dan Setara Kas': '#58C2B0', 'Harta Lainnya': '#8FA79B', 'Utang': '#E5806A' };
function asetKelengkapan(a) {
  const need = ['Nama', 'Jenis', 'Atas_Nama', 'Lokasi', 'Tahun_Perolehan', 'Harga_Perolehan', 'Nilai_Estimasi', 'Asal_Usul', 'Status_Kepemilikan'];
  if (a.Kelompok_LHKPN === 'Tanah dan Bangunan') { need.push('Luas_Tanah_m2', 'No_Sertifikat'); if (/rumah|bangunan|ruko|kontrakan/i.test(a.Jenis + ' ' + a.Nama)) need.push('Luas_Bangunan_m2'); }
  if (a.Kelompok_LHKPN === 'Alat Transportasi dan Mesin') need.push('Merek', 'Tahun_Pembuatan', 'No_Polisi');
  const missing = need.filter(k => a[k] === undefined || a[k] === null || String(a[k]).trim() === '' || (/(Harga|Nilai|Luas)/.test(k) && !N(a[k]))).map(k => k.replace(/_m2$/, '').replace(/_/g, ' '));
  const hasDoc = D('Dokumen').some(d => d.Referensi_ID === a.ID);
  if (!hasDoc) missing.push('Dokumen bukti kepemilikan');
  const total = need.length + 1;
  return { pct: Math.round((total - missing.length) / total * 100), missing, hasDoc };
}
function lhkpnData() {
  const sm = saldoMap();
  const g = {};
  LHKPN_GROUPS.forEach(k => { g[k] = []; });
  D('Aset').filter(a => a.Status === 'Aktif').forEach(a => g[a.Kelompok_LHKPN] && g[a.Kelompok_LHKPN].push({ src: 'Aset', id: a.ID, uraian: a.Nama + (a.Jenis ? ' (' + a.Jenis + ')' : ''), atas: a.Atas_Nama, lokasi: [a.Lokasi, a.No_Sertifikat, a.Luas_Tanah_m2 ? 'LT ' + a.Luas_Tanah_m2 + ' m²' : '', a.Luas_Bangunan_m2 ? 'LB ' + a.Luas_Bangunan_m2 + ' m²' : '', a.Merek, a.No_Polisi].filter(Boolean).join(' · '), tahun: a.Tahun_Perolehan, asal: a.Asal_Usul, perolehan: N(a.Harga_Perolehan), nilai: N(a.Nilai_Dilaporkan) || N(a.Nilai_Estimasi), lengkap: asetKelengkapan(a) }));
  D('Investasi').filter(i => i.Status !== 'Ditutup').forEach(i => {
    const grp = i.Instrumen === 'Emas' ? 'Harta Bergerak Lainnya' : i.Instrumen === 'Deposito' ? 'Kas dan Setara Kas' : i.Instrumen === 'Properti' ? 'Tanah dan Bangunan' : 'Surat Berharga';
    const miss = ['Nama', 'Tgl_Perolehan', 'Nilai_Perolehan', 'Nilai_Terkini'].filter(k => !i[k]).map(k => k.replace(/_/g, ' '));
    g[grp].push({ src: 'Investasi', id: i.ID, uraian: i.Instrumen + ' — ' + i.Nama, atas: i.Atas_Nama || i.Pengelola, lokasi: [i.Bank_Penerbit, i.Jumlah ? fmtD.format(N(i.Jumlah)) + ' ' + (i.Satuan || '') : ''].filter(Boolean).join(' · '), tahun: String(i.Tgl_Perolehan || '').slice(0, 4), asal: 'Hasil Sendiri', perolehan: N(i.Nilai_Perolehan), nilai: N(i.Nilai_Terkini), lengkap: { pct: miss.length ? 70 : 100, missing: miss } });
  });
  D('Rekening').filter(r => r.Aktif !== 'Tidak').forEach(r => g['Kas dan Setara Kas'].push({ src: 'Rekening', id: r.ID, uraian: r.Jenis + ' — ' + r.Nama, atas: r.Pemilik, lokasi: [r.Bank, r.Digit_Akhir ? '•••• ' + r.Digit_Akhir : ''].filter(Boolean).join(' · '), tahun: '', asal: 'Hasil Sendiri', perolehan: N(r.Saldo_Awal), nilai: Math.round(sm[r.ID] || 0), lengkap: { pct: 100, missing: [] } }));
  D('Piutang').filter(p => p.Status !== 'Lunas').forEach(p => g['Harta Lainnya'].push({ src: 'Piutang', id: p.ID, uraian: 'Piutang — ' + p.Debitur, atas: '', lokasi: p.Jenis, tahun: String(p.Tanggal || '').slice(0, 4), asal: 'Hasil Sendiri', perolehan: N(p.Nominal), nilai: N(p.Sisa), lengkap: { pct: 100, missing: [] } }));
  const utang = D('Utang').filter(u => u.Status !== 'Lunas').map(u => ({ src: 'Utang', id: u.ID, uraian: u.Jenis, atas: u.Atas_Nama, lokasi: u.Kreditur, tahun: String(u.Tgl_Mulai || '').slice(0, 4), asal: '', perolehan: N(u.Pokok), nilai: N(u.Sisa), lengkap: { pct: u.Kreditur && u.Pokok ? 100 : 60, missing: [] } }));
  const totalHarta = LHKPN_GROUPS.reduce((s, k) => s + sumBy(g[k], 'nilai'), 0), totalUtang = sumBy(utang, 'nilai');
  const items = LHKPN_GROUPS.flatMap(k => g[k]).concat(utang);
  const lengkap = items.filter(x => x.lengkap.pct >= 100).length;
  return { g, utang, totalHarta, totalUtang, net: totalHarta - totalUtang, items, lengkap, pct: items.length ? Math.round(lengkap / items.length * 100) : 0 };
}

/* ---------- Analitik: transaksi tidak biasa & rekomendasi (aturan lokal) ---------- */
function unusualTx(per) {
  const prev = lastMonths(addM(per, -1), 3), out = [];
  const avg = {};
  D('Pengeluaran').filter(r => !isAdj(r) && prev.indexOf(ymOf(r.Tanggal)) >= 0).forEach(r => { (avg[r.Kategori] = avg[r.Kategori] || []).push(N(r.Nominal)); });
  const cur = pengeluaranOf(per);
  cur.forEach(r => {
    const a = avg[r.Kategori]; const m = a && a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
    if (m && N(r.Nominal) > 2 * m && N(r.Nominal) > 200000) out.push({ r, reason: `${fmtD.format(Math.round(N(r.Nominal) / m * 10) / 10)}× rata-rata kategori` });
  });
  const seen = {};
  cur.forEach(r => { const k = r.Tanggal + '|' + r.Nominal + '|' + r.Kategori; if (seen[k]) out.push({ r, reason: 'Kemungkinan transaksi ganda' }); seen[k] = 1; });
  return out.slice(0, 8);
}
function rekomendasi(per) {
  const prev = lastMonths(addM(per, -1), 3), res = [];
  const byKat = rows => { const m = {}; rows.forEach(r => { m[r.Kategori] = (m[r.Kategori] || 0) + N(r.Nominal); }); return m; };
  const cur = byKat(pengeluaranOf(per)), old = {};
  prev.forEach(p => { const m = byKat(pengeluaranOf(p)); Object.keys(m).forEach(k => { old[k] = (old[k] || 0) + m[k] / prev.length; }); });
  const ar = anggaranRows(per).filter(a => a.Kategori !== 'Nafkah');
  ar.filter(a => a.status !== 'Aman').slice(0, 2).forEach(a => res.push({ icon: 'chart-pie', t: `Kendalikan pos ${a.Kategori}`, s: `Sudah ${Math.round(a.pct)}% dari pagu ${rp(a.Pagu)}.`, save: Math.max(0, a.real - N(a.Pagu) * 0.8) }));
  Object.keys(cur).filter(k => k !== 'Cicilan & Pembayaran Utang' && old[k] && cur[k] > old[k] * 1.25).sort((a, b) => (cur[b] - old[b]) - (cur[a] - old[a])).slice(0, 2)
    .forEach(k => res.push({ icon: 'trending-up', t: `${k} naik ${Math.round((cur[k] / old[k] - 1) * 100)}%`, s: `Rata-rata 3 bulan ${rp(old[k])}, bulan ini ${rp(cur[k])}.`, save: cur[k] - old[k] }));
  const sk = skor(agregat(per));
  sk.items.filter(i => i.tone !== 'ok').forEach(i => res.push({ icon: i.icon, t: i.l, s: i.tip, save: 0 }));
  return res.slice(0, 5);
}

/* ---------- Uang jajan ---------- */
function weekRange(iso) { const d = new Date(iso + 'T00:00:00'), w = (d.getDay() + 6) % 7; const a = new Date(d); a.setDate(d.getDate() - w); const b = new Date(a); b.setDate(a.getDate() + 6); return [localISO(a), localISO(b)]; }
function jajanInfo(anakId, ref) {
  const td = ref || today(), per = td.slice(0, 7);
  const al = D('Uang_Jajan').filter(j => j.Anak_ID === anakId && j.Periode <= per).sort((a, b) => a.Periode < b.Periode ? 1 : -1)[0];
  const weekly = !al || al.Tipe_Periode !== 'Bulanan';
  const [a, b] = weekly ? weekRange(td) : [per + '-01', per + '-31'];
  const exp = D('Pengeluaran').filter(r => r.Anggota === anakId && r.Sumber_Dana === 'Uang Jajan' && r.Tanggal >= a && r.Tanggal <= b);
  const alokasi = al ? N(al.Alokasi) : 0, pakai = sumBy(exp, 'Nominal');
  const wk = Math.ceil(N(td.slice(8, 10)) / 7);
  return { al, weekly, alokasi, pakai, sisa: alokasi - pakai, exp, from: a, to: b, label: weekly ? 'Minggu ini' : 'Bulan ini', minggu: wk };
}

/* ---------- Notifikasi (dihitung lokal) ---------- */
function notifications() {
  const out = [], td = today(), per = td.slice(0, 7);
  D('Persetujuan').filter(p => p.Status === 'Menunggu').forEach(p => {
    const mine = p.Diajukan_Oleh === S.user.ID;
    const need = isS() ? (p.Persetujuan_Suami !== 'Ya') : isI() ? (p.Jenis === 'Pengalihan Sisa Nafkah' && p.Persetujuan_Istri !== 'Ya') : false;
    if (need && !mine) out.push({ icon: 'clipboard-check', tone: 'warn', t: 'Menunggu persetujuan Anda', s: `${p.Jenis} · dari ${uName(p.Diajukan_Oleh)}`, go: 'persetujuan', fresh: true });
    else if (mine) out.push({ icon: 'history', tone: 'info', t: `${p.Jenis} menunggu`, s: 'Pengajuan Anda sedang diproses', go: 'persetujuan' });
  });
  if (!isA()) {
    const nf = nafkahOf(per);
    if (nf && isI() && nf.Status !== 'Diterima' && nafkahInfo(nf).ditransfer > 0) out.push({ icon: 'hand-heart', tone: 'ok', t: `Nafkah ${bulan(per)} sudah ditransfer`, s: 'Konfirmasi penerimaan dana', go: 'nafkah', fresh: true });
    if (nf && isS() && nf.Status === 'Diterima') out.push({ icon: 'circle-check', tone: 'ok', t: `Nafkah ${bulan(per)} diterima Istri`, s: 'Penerimaan sudah dikonfirmasi', go: 'nafkah' });
    if (!nf && isS()) out.push({ icon: 'hand-heart', tone: 'warn', t: 'Nafkah bulan ini belum ditetapkan', s: 'Tetapkan nominal dan pagu', go: 'nafkah', fresh: true });
    anggaranRows(per).filter(a => a.status !== 'Aman' && a.Kategori !== 'Nafkah').slice(0, 3).forEach(a => out.push({ icon: 'chart-pie', tone: a.tone, t: `Anggaran ${a.Kategori} ${Math.round(a.pct)}%`, s: a.status === 'Terlampaui' ? 'Melewati pagu bulanan' : 'Mendekati batas pagu', go: 'anggaran' }));
  }
  dueItems(7).forEach(d => out.push({ icon: d.icon, tone: d.days <= 3 ? 'bad' : 'info', t: d.title, s: (d.days === 0 ? 'Hari ini' : d.days + ' hari lagi') + (d.nominal ? ' · ' + rp(d.nominal) : ''), go: 'kalender' }));
  if (isA()) { const j = jajanInfo(S.user.ID); if (j.alokasi && j.sisa < j.alokasi * 0.2) out.push({ icon: 'wallet', tone: 'warn', t: 'Uang jajan hampir habis', s: 'Sisa ' + rp(j.sisa), go: 'dashboard' }); }
  return out;
}
/** Jatuh tempo terdekat pada/sesudah ref; tanggal 29–31 digeser ke akhir bulan yang lebih pendek (sama dengan jatuhTempo_ di Jadwal.gs). */
function jatuhTempo(base, ulang, ref) {
  if (!base) return null;
  const hari = N(base.slice(8, 10)), pada = ym => ym + '-' + pad(Math.min(hari, new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate()));
  if (ulang === 'Bulanan') { const d = pada(ref.slice(0, 7)); return d >= ref ? d : pada(addM(ref.slice(0, 7), 1)); }
  if (ulang === 'Tahunan') { const d = pada(ref.slice(0, 4) + base.slice(4, 7)); return d >= ref ? d : pada((N(ref.slice(0, 4)) + 1) + base.slice(4, 7)); }
  return base;
}
/** Kejadian jatuh tempo dalam N hari (pengingat, cicilan, deposito). */
function dueItems(days, from) {
  const td = from || today(), out = [], occ = jatuhTempo;
  D('Pengingat').filter(p => p.Aktif !== 'Tidak').forEach(p => { const d = occ(p.Tanggal, p.Ulang, td), n = d ? dayDiff(d, td) : -1; if (n >= 0 && n <= days) out.push({ title: p.Judul, date: d, days: n, nominal: N(p.Nominal), icon: 'bell', src: 'Pengingat', ref: p }); });
  if (isS()) {
    D('Utang').filter(u => u.Status !== 'Lunas' && u.Tgl_Jatuh_Tempo).forEach(u => { const d = occ(u.Tgl_Jatuh_Tempo, 'Bulanan', td), n = dayDiff(d, td); if (n >= 0 && n <= days && !D('Pengingat').some(p => p.Jenis === 'Cicilan' && p.Judul.indexOf(u.Kreditur) >= 0)) out.push({ title: `Cicilan ${u.Jenis} ${u.Kreditur}`, date: d, days: n, nominal: N(u.Cicilan), icon: 'credit-card', src: 'Utang' }); });
    D('Investasi').filter(i => i.Instrumen === 'Deposito' && i.Jatuh_Tempo && i.Status !== 'Ditutup').forEach(i => { const n = dayDiff(i.Jatuh_Tempo, td); if (n >= 0 && n <= days) out.push({ title: 'Deposito jatuh tempo: ' + i.Nama, date: i.Jatuh_Tempo, days: n, nominal: N(i.Nilai_Terkini), icon: 'landmark', src: 'Investasi' }); });
  }
  return out.sort((a, b) => a.days - b.days);
}
const pendingApprovals = () => D('Persetujuan').filter(p => p.Status === 'Menunggu' && (isS() ? p.Persetujuan_Suami !== 'Ya' && p.Diajukan_Oleh !== S.user.ID : isI() ? p.Jenis === 'Pengalihan Sisa Nafkah' && p.Persetujuan_Istri !== 'Ya' && p.Diajukan_Oleh !== S.user.ID : false)).length;

/* ==========================================================================
 * AUTENTIKASI, BOOTSTRAP & CHROME APLIKASI
 * ========================================================================== */
const NAV = [
  { g: 'Menu Utama', icon: 'layout-dashboard', items: [['dashboard', 'Dashboard', 'layout-dashboard'], ['pemasukan', 'Manajemen Pemasukan', 'trending-up'], ['pengeluaran', 'Manajemen Pengeluaran', 'trending-down'], ['nafkah', 'Manajemen Nafkah Istri', 'hand-heart'], ['anggaran', 'Anggaran Keluarga', 'chart-pie'], ['rekening', 'Rekening & Dompet', 'wallet'], ['tabungan', 'Tabungan & Tujuan', 'piggy-bank'], ['investasi', 'Investasi', 'chart-line'], ['aset', 'Aset & Kekayaan', 'landmark'], ['utang', 'Utang & Piutang', 'receipt'], ['jajan', 'Uang Jajan Anak', 'smile']] },
  { g: 'Analisis & Perencanaan', icon: 'chart-column', items: [['networth', 'Net Worth Tracker', 'chart-column'], ['skor', 'Skor Kesehatan Keuangan', 'shield-check'], ['simulasi', 'Simulasi Masa Depan', 'activity'], ['ai', 'Asisten AI', 'bot'], ['jurnal', 'Jurnal Keuangan Keluarga', 'book-open'], ['zakat', 'Kalkulator Zakat', 'calculator']] },
  { g: 'Administrasi & Pelaporan', icon: 'folder-open', items: [['dokresmi', 'Dokumen Resmi', 'stamp'], ['kontak', 'Kontak & Pesan', 'contact'], ['aplikasi', 'Aplikasi Lain', 'layout-grid'], ['lhkpn', 'Persiapan LHKPN', 'file-text'], ['laporan', 'Laporan Keuangan', 'chart-bar'], ['kalender', 'Kalender & Pengingat', 'calendar'], ['dokumen', 'Dokumen Digital Keluarga', 'folder-open'], ['persetujuan', 'Persetujuan & Audit', 'clipboard-check'], ['pengguna', 'Manajemen Pengguna', 'users'], ['lokasi', 'Lokasi Keluarga', 'map-pin'], ['pengaturan', 'Pengaturan & Keamanan', 'settings']] }
];
const KID_LABEL = { dashboard: 'Beranda', pengeluaran: 'Riwayat Jajan', tabungan: 'Tabunganku', kalender: 'Pengingatku', pengaturan: 'Akun Saya' };
const navLabel = id => (isA() && KID_LABEL[id]) || (isI() && id === 'nafkah' ? 'Nafkah & Laporan Bersama' : null) || (NAV.flatMap(g => g.items).find(i => i[0] === id) || [])[1] || '';
const ROLE_LABEL = { Suami: 'Administrator Utama', Istri: 'Pengelola Keuangan', Anak: 'Anak' };

/* ---------- Layar login ---------- */
function authShell(inner) {
  $('#boot').hidden = true; $('#shell').hidden = true;
  const a = $('#auth'); a.hidden = false;
  a.innerHTML = `<div class="auth-wrap"><div class="auth-card">${inner}</div></div>`;
  return a;
}
function pinBoxes(name) {
  return `<div class="pin-row" data-pin="${name}">${Array.from({ length: 6 }, (_, i) => `<input type="password" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Digit ${i + 1}" data-i="${i}">`).join('')}</div>`;
}
function bindPin(root, onFull) {
  const boxes = $$('input', root);
  const val = () => boxes.map(b => b.value).join('');
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => {
      b.value = b.value.replace(/\D/g, '').slice(-1); b.classList.toggle('filled', !!b.value);
      if (b.value && i < 5) boxes[i + 1].focus();
      root.dispatchEvent(new CustomEvent('pinchange'));
      if (val().length === 6 && onFull) onFull(val());
    });
    b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].focus(); boxes[i - 1].value = ''; boxes[i - 1].classList.remove('filled'); } if (e.key === 'ArrowLeft' && i > 0) boxes[i - 1].focus(); if (e.key === 'ArrowRight' && i < 5) boxes[i + 1].focus(); });
    b.addEventListener('paste', e => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!d) return; e.preventDefault(); boxes.forEach((x, k) => { x.value = d[k] || ''; x.classList.toggle('filled', !!x.value); }); (boxes[Math.min(d.length, 5)]).focus(); if (d.length === 6 && onFull) onFull(d); });
  });
  return { val, clear: () => { boxes.forEach(b => { b.value = ''; b.classList.remove('filled'); }); boxes[0].focus(); }, focus: () => boxes[0].focus() };
}
function showLogin(msg) {
  const a = authShell(`<div class="head"><div class="logo-tile">${ic('circle-dollar-sign', 'lg')}</div><h1>${esc(S.appName || 'SAKUKU')}</h1><p class="muted">Sistem Administrasi Keuangan dan Kekayaan Keluarga</p></div>
    <form id="loginForm" novalidate>
      <div class="fld mb-16"><label for="lgUser">Username / Nama Pengguna</label><div class="inp-group"><span class="pre" style="border:0;background:none">${ic('user', 'sm')}</span><input id="lgUser" class="inp" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Masukkan nama pengguna" style="padding-left:44px"></div></div>
      <div class="fld"><div class="row between"><label>PIN Keamanan (6 Digit)</label><span class="small muted"><span id="pinCount">0</span>/6 terisi · <a class="link small" data-act="pinShow" role="button" tabindex="0">Tampilkan</a></span></div>${pinBoxes('login')}</div>
      <div id="lgErr" class="callout t-bad mt-16" hidden></div>
      <button class="btn btn-primary btn-lg btn-block mt-24" id="lgBtn" type="submit">Masuk ${ic('arrow-right', 'sm')}</button>
    </form>
    ${window.__DEMO_HINT__ ? `<div class="callout t-info mt-16 small">${ic('info')}<span>${window.__DEMO_HINT__}</span></div>` : ''}
    <div class="auth-foot"><span class="small muted">Lupa PIN? <b style="color:var(--primary)">Hubungi Administrator</b></span><br><span class="shield-chip">${ic('shield-check', 'sm')}Dilindungi enkripsi &amp; OTP perangkat baru</span></div>`);
  const pin = bindPin($('[data-pin="login"]', a), () => doLogin());
  $('[data-pin="login"]', a).addEventListener('pinchange', () => { $('#pinCount').textContent = pin.val().length; });
  const err = m => { const e = $('#lgErr'); e.innerHTML = ic('circle-alert') + '<span>' + esc(m) + '</span>'; e.hidden = !m; };
  if (msg) err(msg);
  const u = $('#lgUser');
  try { u.value = localStorage.getItem('sakuku_last_user') || ''; } catch (e) { }
  setTimeout(() => (u.value ? pin.focus() : u.focus()), 50);
  $('#loginForm').addEventListener('submit', e => { e.preventDefault(); doLogin(); });
  let busyLogin = false;
  async function doLogin() {
    if (busyLogin) return;
    const user = u.value.trim(), p = pin.val();
    if (!user) { err('Isi username terlebih dahulu.'); u.focus(); return; }
    if (p.length < 6) { err('Lengkapi 6 digit PIN.'); pin.focus(); return; }
    err(''); busyLogin = true;
    const btn = $('#lgBtn');
    try {
      const r = await busy(btn, rpc('login', user, p, S.deviceId));
      if (!r.success) { err(r.message); pin.clear(); return; }
      try { localStorage.setItem('sakuku_last_user', user); } catch (e) { }
      if (r.data.otp) return showOtp(r.data, p);
      afterLogin(r.data, p);
    } catch (e2) { err(e2.message); }
    finally { busyLogin = false; }
  }
}
ACT.pinShow = el => { const row = $('.pin-row'); row.classList.toggle('show'); el.textContent = row.classList.contains('show') ? 'Sembunyikan' : 'Tampilkan'; };
function showOtp(d, pinTyped) {
  const a = authShell(`<div class="head"><div class="logo-tile">${ic('mail', 'lg')}</div><h1>Verifikasi OTP</h1><p class="muted">Perangkat baru terdeteksi. Kode 6 digit telah dikirim ke email <b>${esc(d.email)}</b></p></div>
    ${pinBoxes('otp')}<div class="row between mt-12"><span class="pill t-warn" id="otpTimer">Berlaku 05:00</span><a class="link small" data-act="otpBack" role="button" tabindex="0">Kembali ke login</a></div>
    <div id="otpErr" class="callout t-bad mt-16" hidden></div>
    <button class="btn btn-primary btn-lg btn-block mt-24" id="otpBtn" type="button">Verifikasi ${ic('shield-check', 'sm')}</button>
    <div class="auth-foot small muted">Tidak menerima kode? Periksa folder spam atau masuk ulang untuk meminta kode baru.</div>`);
  let left = 300;
  const t = setInterval(() => { left--; const el = $('#otpTimer'); if (!el) return clearInterval(t); el.textContent = left > 0 ? `Berlaku ${pad(Math.floor(left / 60))}:${pad(left % 60)}` : 'Kode kedaluwarsa'; if (left <= 0) clearInterval(t); }, 1000);
  const pin = bindPin($('[data-pin="otp"]', a), () => verify());
  setTimeout(() => pin.focus(), 50);
  $('#otpBtn').onclick = verify;
  async function verify() {
    const code = pin.val(); if (code.length < 6) return;
    const e = $('#otpErr'); e.hidden = true;
    const r = await busy($('#otpBtn'), rpc('loginOtp', d.otpId, code)).catch(x => ({ success: false, message: x.message }));
    if (!r.success) { e.innerHTML = ic('circle-alert') + '<span>' + esc(r.message) + '</span>'; e.hidden = false; pin.clear(); return; }
    clearInterval(t);
    afterLogin(r.data, pinTyped);
  }
}
ACT.otpBack = () => showLogin();
function showChangePin(oldPin, forced) {
  const a = authShell(`<div class="head"><div class="logo-tile">${ic('key-round', 'lg')}</div><h1>Ganti PIN</h1><p class="muted">${forced ? 'Demi keamanan, ganti PIN awal Anda sebelum melanjutkan.' : 'Buat PIN baru 6 digit.'}</p></div>
    <div class="fld mb-16"><label>PIN Baru</label>${pinBoxes('new')}</div><div class="fld"><label>Ulangi PIN Baru</label>${pinBoxes('rep')}</div>
    <p class="small muted mt-12">Hindari angka berurutan atau berulang (mis. 123456, 111111).</p>
    <div id="cpErr" class="callout t-bad mt-16" hidden></div>
    <button class="btn btn-primary btn-lg btn-block mt-24" id="cpBtn" type="button">Simpan PIN ${ic('check', 'sm')}</button>`);
  const p1 = bindPin($('[data-pin="new"]', a), () => p2.focus()), p2 = bindPin($('[data-pin="rep"]', a));
  setTimeout(() => p1.focus(), 50);
  $('#cpBtn').onclick = async () => {
    const e = $('#cpErr'); e.hidden = true;
    const show = m => { e.innerHTML = ic('circle-alert') + '<span>' + esc(m) + '</span>'; e.hidden = false; };
    if (p1.val().length < 6) return show('Lengkapi PIN baru.');
    if (p1.val() !== p2.val()) { p2.clear(); return show('Ulangi PIN tidak sama.'); }
    try { await busy($('#cpBtn'), server('changePin', { lama: oldPin, baru: p1.val() })); S.user.Wajib_Ganti_PIN = false; toast('PIN berhasil diganti', 'ok'); enterApp(); }
    catch (x) { show(x.message); }
  };
}

/* ---------- Setelah login: cache instan → sinkronisasi delta ---------- */
function afterLogin(d, pinTyped) {
  S.token = d.token; S.user = d.user; S.hist = []; S.ui = { t: {}, tab: {}, open: {} }; S.lhkpnOk = false; S.lhkpn = null; S.chat = []; S.harga = [];
  LOC.asked = false; LOC.warned = false; LOC.sent = null; LOC.lastSent = 0; LOKM.data = null; LOKM.sel = ''; LOKM.fitted = false;
  S.page = 'dashboard'; S.params = {};
  if (d.mustChangePin) return showChangePin(pinTyped, true);
  enterApp(d.boot);
}
/** Masuk aplikasi: data bootstrap dari respons login (1 panggilan) → cache sesi → bootstrap biasa. */
async function enterApp(bootData) {
  if (bootData) { S.data = {}; S.versions = {}; applyBoot(bootData); S.periode = S.today.slice(0, 7); lastSync = Date.now(); startApp(); return; }
  const c = loadCache(S.user.ID);
  if (c) {
    S.data = c.data; S.versions = c.versions; S.users = c.users; S.settings = c.settings; S.agregat = c.agregat; S.selisih = c.selisih || {}; S.today = c.today;
    S.user = Object.assign({}, c.user, S.user);
    S.periode = (S.today || localISO(new Date())).slice(0, 7);
    startApp();
    sync();
  } else {
    S.data = {}; S.versions = {};
    showShell();
    $('#app-container').innerHTML = skeletonPage();
    try { const r = await server('bootstrap'); applyBoot(r); S.periode = S.today.slice(0, 7); startApp(); }
    catch (e) { if (e.code !== 'AUTH') { $('#app-container').innerHTML = `<div class="card">${emptyState({ icon: 'circle-alert', title: 'Gagal memuat data', text: esc(e.message), cta: `<button class="btn btn-primary" data-act="reload">${ic('refresh-cw', 'sm')}Coba lagi</button>` })}</div>`; } }
  }
}
ACT.reload = () => enterApp();
/** Lanjutkan sesi setelah muat ulang (F5): tampil seketika dari cache sesi, segarkan diam-diam. */
function lanjutkanSesi() {
  let ses = null;
  try { ses = JSON.parse(sessionStorage.getItem('sakuku_sesi') || 'null'); } catch (e) { }
  if (!ses || !ses.token) return false;
  const c = loadCache(ses.uid);
  if (!c || !c.user) return false;
  S.token = ses.token; S.user = c.user;
  S.data = c.data; S.versions = c.versions; S.users = c.users; S.settings = c.settings; S.agregat = c.agregat; S.selisih = c.selisih || {}; S.today = c.today;
  S.periode = c.periode || (S.today || localISO(new Date())).slice(0, 7);
  S.page = c.page || 'dashboard'; S.params = c.params || {};
  startApp();
  sync();
  return true;
}
function showShell() { $('#boot').hidden = true; $('#auth').hidden = true; $('#auth').innerHTML = ''; $('#shell').hidden = false; }
function startApp() {
  showShell();
  S.booted = true;
  if (!S.periode) S.periode = today().slice(0, 7);
  $('#brandName').textContent = setg('APP_NAME') || 'SAKUKU';
  go(S.page || 'dashboard', S.params, { noHist: true });
  resetIdle();
  saveCacheSoon();
  catatAlamatApp();
  window.__SAKUKU_STARTED = true;
}
/** Administrator: simpan alamat frontend (GitHub Pages) agar tautan verifikasi dokumen & notifikasi benar. */
function catatAlamatApp() {
  if (!isS() || isDemo() || location.protocol !== 'https:') return;
  const base = location.origin + location.pathname.replace(/[^/]*$/, '');
  if (setg('APP_URL') !== base) server('appUrl', { url: base }, { diam: true }).then(r => { if (r && r.disimpan) S.settings.APP_URL = base; }).catch(() => { });
}
function sessionExpired(msg) {
  if (!S.token) return;
  if (S.user) clearCache(S.user.ID);
  S.token = null; S.booted = false;
  locStop();
  closeAllOverlays();
  showLogin(msg || 'Sesi berakhir. Silakan masuk kembali.');
}
ACT.logout = async () => {
  const ok = await confirmBox({ title: 'Keluar dari SAKUKU?', text: 'Data di perangkat ini akan dibersihkan. Anda perlu memasukkan PIN lagi untuk masuk.', ok: 'Keluar' });
  if (!ok) return;
  const tok = S.token, uid = S.user && S.user.ID;
  if (tok) rpc('logout', tok).catch(() => { });
  if (uid) clearCache(uid);
  S.token = null; S.booted = false; S.user = null; S.data = {};
  locStop();
  closeAllOverlays();
  showLogin();
};
/* Kunci otomatis saat tidak aktif (selaras timeout sesi server). */
let idleT = null;
function resetIdle() {
  clearTimeout(idleT);
  if (!S.token) return;
  idleT = setTimeout(() => { if (S.token) { rpc('logout', S.token).catch(() => { }); sessionExpired('Sesi dikunci karena tidak ada aktivitas.'); } }, (N(setg('SESI_MENIT')) || 30) * 60000);
}
['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, debounce(resetIdle, 1000), { passive: true }));

/* ---------- Chrome: sidebar, top bar, bottom nav ---------- */
function chrome() {
  const pend = pendingApprovals();
  let gi = 0;
  $('#nav').innerHTML = NAV.map((g, n) => {
    const items = g.items.filter(i => canSee(i[0]));
    if (!items.length) return '';
    let jml = 0, aktif = false;
    const isi = items.map(([id, , icn]) => {
      const badge = id === 'persetujuan' && pend ? pend : id === 'nafkah' && isI() && nafkahOf(today().slice(0, 7)) && nafkahOf(today().slice(0, 7)).Status !== 'Diterima' ? '!' : '';
      if (badge) jml += N(badge) || 1;
      if (S.page === id || (S.page === 'aset-form' && id === 'aset')) aktif = true;
      return `<a href="javascript:void(0)" data-go="${id}" class="${S.page === id || (S.page === 'aset-form' && id === 'aset') ? 'active' : ''}" ${S.page === id ? 'aria-current="page"' : ''}>${ic(icn)}<span class="trunc">${esc(navLabel(id))}</span>${badge ? `<span class="badge">${badge}</span>` : ''}</a>`;
    }).join('');
    if (isA()) return `<div class="nav-g">${gi++ ? 'Lainnya' : 'Menu'}</div>` + isi;   // menu anak pendek: selalu terbuka
    const buka = S.ui.navBuka === n;
    return `<div class="nav-sec ${buka ? 'open' : ''} ${aktif ? 'here' : ''}"><button type="button" class="nav-h" data-act="navGrup" data-n="${n}" aria-expanded="${buka}" aria-controls="navSec${n}">${ic(g.icon)}<span class="grow">${esc(g.g)}</span>${jml ? `<span class="badge" aria-label="${jml} perlu ditindaklanjuti">${jml}</span>` : ''}${ic('chevron-down', 'sm chev')}</button><div class="nav-b" id="navSec${n}"><div>${isi}</div></div></div>`;
  }).join('');
  const u = S.user;
  $('#roleChip').textContent = `${u.Nama} · ${ROLE_LABEL[u.Peran] || u.Peran}`;
  $('#topAvatar').outerHTML = avatar(u).replace('class="avatar ', 'id="topAvatar" class="avatar ');
  $('#periodLbl').innerHTML = `<span class="lbl-long">${esc(bulan(S.periode))}</span><span class="show-sm">${esc(bulanS(S.periode) + ' ' + S.periode.slice(2, 4))}</span>`;
  $('#periodInput').value = S.periode;
  $('#periodChip').hidden = isA();
  $('#globalSearch').hidden = isA();
  $('#notifDot').hidden = !notifications().some(n => n.fresh);
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  $('#themeIcon').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  $('#themeText').textContent = dark ? 'Mode Terang' : 'Mode Gelap';
  const bn = isA()
    ? [['dashboard', 'Beranda', 'house'], ['+', 'Catat', 'plus'], ['tabungan', 'Tabungan', 'piggy-bank'], ['pengeluaran', 'Riwayat', 'history']]
    : [['dashboard', 'Dashboard', 'layout-dashboard'], ['pengeluaran', 'Pengeluaran', 'trending-down'], ['+', 'Catat', 'plus'], [isS() ? 'nafkah' : 'nafkah', 'Nafkah', 'hand-heart'], ['menu', 'Menu', 'menu']];
  $('#bottomnav').innerHTML = bn.map(([id, l, icn]) => id === '+' ? `<a href="javascript:void(0)" class="bn-fab" data-act="quickAdd" aria-label="Catat transaksi"><span>${ic(icn)}</span></a>`
    : id === 'menu' ? `<a href="javascript:void(0)" data-act="openNav">${ic(icn)}<span>${l}</span></a>`
      : `<a href="javascript:void(0)" data-go="${id}" class="${S.page === id ? 'on' : ''}">${ic(icn)}<span>${l}</span></a>`).join('');
  const v = VIEWS[S.page] || {};
  $('#fab').hidden = !!v.noFab || isA();
  chromeLoc();
}
/** Buka/tutup kelompok menu kiri. Hanya satu yang terbuka agar menu tetap pendek; setelah masuk ulang semua tertutup. */
ACT.navGrup = el => {
  const n = Number(el.dataset.n);
  S.ui.navBuka = S.ui.navBuka === n ? null : n;
  $$('#nav .nav-h').forEach(h => { const b = Number(h.dataset.n) === S.ui.navBuka; h.parentElement.classList.toggle('open', b); h.setAttribute('aria-expanded', b); });
};
ACT.openNav = () => document.body.classList.add('nav-open');
ACT.closeNav = () => document.body.classList.remove('nav-open');
ACT.toggleTheme = () => {
  const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  try { localStorage.setItem('sakuku_theme', dark ? 'dark' : 'light'); } catch (e) { }
  rerender();
};
CHG.period = null;
document.addEventListener('change', e => { if (e.target.id === 'periodInput' && e.target.value) { S.periode = e.target.value; rerender(); } });

/* Popover notifikasi & menu akun */
function popover(anchor, html, o = {}) {
  $$('.pop.transient').forEach(p => p.remove());
  const p = document.createElement('div');
  p.className = 'pop transient'; p.style.width = (o.w || 340) + 'px'; p.style.padding = '8px';
  p.innerHTML = html;
  document.body.appendChild(p);
  const r = anchor.getBoundingClientRect();
  p.style.position = 'fixed';
  p.style.top = (r.bottom + 8) + 'px';
  p.style.left = Math.max(8, Math.min(window.innerWidth - p.offsetWidth - 8, r.right - p.offsetWidth)) + 'px';
  setTimeout(() => { const off = e => { if (!p.contains(e.target)) { p.remove(); document.removeEventListener('mousedown', off); } }; document.addEventListener('mousedown', off); }, 0);
  p.addEventListener('click', e => { if (e.target.closest('[data-go],[data-act]')) setTimeout(() => p.remove(), 0); });
  return p;
}
ACT.openNotif = el => {
  const list = notifications();
  popover(el, `<div class="row between" style="padding:8px 8px 10px"><h3>Notifikasi</h3><span class="pill t-ok">${list.length} item</span></div>
    <div class="stack sm" style="max-height:420px;overflow:auto;padding:0 4px 4px">${list.length ? list.map(n => `<div class="notif ${n.fresh ? 'new' : ''}" data-go="${n.go}" role="button" tabindex="0"><span class="icon-tile sm ${TONES[n.tone] || ''}">${ic(n.icon, 'sm')}</span><div class="grow"><div class="t">${esc(n.t)}</div><div class="s">${esc(n.s)}</div></div></div>`).join('') : emptyState({ icon: 'bell', title: 'Semua beres', text: 'Tidak ada notifikasi baru.' })}</div>
    ${!isA() ? `<div style="padding:8px 4px 4px"><button class="btn btn-secondary btn-sm btn-block" data-go="persetujuan">Lihat semua persetujuan</button></div>` : ''}`, { w: 360 });
};
ACT.openUserMenu = el => {
  const u = S.user;
  popover(el, `<div class="row" style="padding:10px">${avatar(u, 'lg')}<div class="col"><b>${esc(u.Nama)}</b><span class="small muted">${esc(ROLE_LABEL[u.Peran])} · @${esc(u.Username)}</span></div></div><div class="divider" style="margin:4px 0"></div>
    <div class="pop-item" data-act="changePin">${ic('key-round')}Ganti PIN</div>
    <div class="pop-item" data-act="toggleTheme">${ic(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon')}Ganti tema</div>
    <div class="pop-item" data-go="pengaturan">${ic('settings')}${isS() ? 'Pengaturan & Keamanan' : 'Akun Saya'}</div>
    <div class="pop-item" data-act="logout" style="color:var(--danger)">${ic('log-out')}Keluar</div>`, { w: 280 });
};
ACT.changePin = () => {
  const ov = modal({ title: 'Ganti PIN', size: 'sm', body: `<div class="fld mb-16"><label>PIN Lama</label>${pinBoxes('o')}</div><div class="fld mb-16"><label>PIN Baru</label>${pinBoxes('n')}</div><div class="fld"><label>Ulangi PIN Baru</label>${pinBoxes('r')}</div><div id="cpE" class="callout t-bad mt-16" hidden></div>`,
    foot: `<button class="btn btn-secondary" data-close>Batal</button><button class="btn btn-primary" data-ok>Simpan PIN</button>` });
  const o = bindPin($('[data-pin="o"]', ov), () => n.focus()), n = bindPin($('[data-pin="n"]', ov), () => r.focus()), r = bindPin($('[data-pin="r"]', ov));
  setTimeout(() => o.focus(), 60);
  $('[data-ok]', ov).onclick = async (ev) => {
    const e = $('#cpE', ov), show = m => { e.innerHTML = ic('circle-alert') + esc(m); e.hidden = false; };
    if (o.val().length < 6 || n.val().length < 6) return show('Lengkapi PIN lama dan PIN baru.');
    if (n.val() !== r.val()) return show('Ulangi PIN tidak sama.');
    try { await busy(ev.currentTarget, server('changePin', { lama: o.val(), baru: n.val() })); ov.close(); toast('PIN berhasil diganti', 'ok'); } catch (x) { show(x.message); }
  };
};

/* ---------- Pencarian global ---------- */
const gsRun = debounce(q => {
  const box = $('#gsRes');
  q = q.trim().toLowerCase();
  if (q.length < 2) { box.hidden = true; return; }
  const res = [];
  const add = (arr, page, tbl, icon, title, sub) => arr.forEach(r => { const t = title(r); if ((t + ' ' + sub(r)).toLowerCase().indexOf(q) >= 0) res.push({ page, tbl, icon, t, s: sub(r) }); });
  if (canSee('pengeluaran')) add(D('Pengeluaran'), 'pengeluaran', 'pgl', 'trending-down', r => r.Keterangan || r.Kategori, r => `${r.Kategori} · ${tgl(r.Tanggal)} · ${rp(r.Nominal)}`);
  if (canSee('pemasukan')) add(D('Pemasukan'), 'pemasukan', 'pms', 'trending-up', r => r.Sumber || r.Kategori, r => `${r.Kategori} · ${tgl(r.Tanggal)} · ${rp(r.Nominal)}`);
  if (canSee('aset')) add(D('Aset'), 'aset', 'aset', 'landmark', r => r.Nama, r => `${r.Kelompok_LHKPN} · ${rp(r.Nilai_Estimasi)}`);
  if (canSee('investasi')) add(D('Investasi'), 'investasi', 'inv', 'chart-line', r => r.Nama, r => `${r.Instrumen} · ${rp(r.Nilai_Terkini)}`);
  if (canSee('dokumen')) add(D('Dokumen'), 'dokumen', 'dok', 'file-text', r => r.Nama_File, r => `${r.Jenis} · ${r.Tahun}`);
  if (canSee('tabungan')) add(D('Tujuan_Keuangan'), 'tabungan', 'tj', 'target', r => r.Nama, r => `Tujuan · target ${rp(r.Target)}`);
  box.innerHTML = res.length ? res.slice(0, 10).map((x, i) => `<div class="pop-item" data-act="gsPick" data-i="${i}"><span class="icon-tile sm">${ic(x.icon, 'sm')}</span><div class="grow col" style="gap:0"><span class="semi trunc">${esc(x.t)}</span><span class="xs muted trunc">${esc(x.s)}</span></div></div>`).join('') + (res.length > 10 ? `<div class="small muted center" style="padding:6px">+${res.length - 10} hasil lain</div>` : '') : `<div class="small muted center" style="padding:16px">Tidak ditemukan “${esc(q)}”.</div>`;
  box.__res = res; box.__q = q; box.hidden = false;
}, 200);
document.addEventListener('input', e => { if (e.target.id === 'gsInput') gsRun(e.target.value); });
document.addEventListener('mousedown', e => { if (!e.target.closest('#globalSearch')) $('#gsRes').hidden = true; });
ACT.gsPick = el => {
  const box = $('#gsRes'), x = box.__res[N(el.dataset.i)];
  S.ui.t[x.tbl] = Object.assign(S.ui.t[x.tbl] || { f: {}, page: 1, sort: null }, { q: x.t, page: 1 });
  $('#gsInput').value = ''; box.hidden = true;
  go(x.page);
};

/* ---------- Mulai aplikasi ---------- */
function bootFail(msg) {
  const b = $('#boot'); if (!b) return;
  b.hidden = false;
  b.innerHTML = `<div class="center" style="max-width:440px;padding:24px"><div class="logo-tile" style="margin:0 auto;background:var(--danger)">${ic('triangle-alert', 'xl')}</div><h2 style="margin-top:14px">SAKUKU gagal dimuat</h2><p class="muted small mt-8">${esc(msg)}</p><p class="small mt-12">Muat ulang halaman (F5). Jika tetap gagal, hubungi Administrator.</p></div>`;
}
async function boot() {
  if (!isDemo() && !gasUrl()) { window.__SAKUKU_STARTED = true; return showHubungkan(); }
  daftarkanSW();
  if (lanjutkanSesi()) return;
  API.hangatkan('login');
  try {
    const r = await Promise.race([rpc('getAppInfo'), new Promise(res => setTimeout(() => res({ success: false, timeout: true }), 25000))]);
    S.appName = r.success ? r.data.name : 'SAKUKU';
    if (r.success && !r.data.ready) {
      window.__SAKUKU_STARTED = true;
      authShell(`<div class="head"><div class="logo-tile">${ic('database', 'lg')}</div><h1>Belum di-setup</h1><p class="muted">Buka editor Apps Script, pilih fungsi <b>setupAppEnvironment</b>, lalu klik ▶ Jalankan. Setelah selesai, muat ulang halaman ini.</p></div><button class="btn btn-primary btn-block mt-16" data-act="reloadPage">${ic('refresh-cw', 'sm')}Muat ulang</button>`);
      return;
    }
    if (!r.success && !r.timeout) { window.__SAKUKU_STARTED = true; return showHubungkan(r.message || 'Server tidak dapat dihubungi.'); }
  } catch (e) { S.appName = 'SAKUKU'; if (e && (e.code === 'NET' || e.code === 'CONFIG')) { window.__SAKUKU_STARTED = true; return showHubungkan(e.message); } }
  try { showLogin(); window.__SAKUKU_STARTED = true; }
  catch (e) { bootFail('Kesalahan saat menampilkan halaman masuk: ' + (e && e.message || e)); }
}
ACT.reloadPage = () => location.reload();
/** Layar "Hubungkan ke server": URL /exec belum diisi di js/config.js atau server tidak menjawab. */
function showHubungkan(pesan) {
  const cur = gasUrl() || (CFG.GAS_URL && !/XXXX/.test(CFG.GAS_URL) ? CFG.GAS_URL : '');
  const a = authShell(`<div class="head"><div class="logo-tile">${ic('link', 'lg')}</div><h1>Hubungkan ke server</h1><p class="muted">Tempel <b>URL Aplikasi web</b> dari Apps Script (berakhiran <code>/exec</code>). Sebaiknya juga isi di berkas <code>js/config.js</code> agar berlaku di semua perangkat.</p></div>
    ${pesan ? `<div class="callout t-warn mb-16">${ic('triangle-alert')}<span>${esc(pesan)}</span></div>` : ''}
    <div class="fld"><label for="gasIn">URL /exec</label><input id="gasIn" class="inp" value="${esc(cur)}" placeholder="https://script.google.com/macros/s/AKfycb…/exec" autocomplete="off" spellcheck="false"></div>
    <div id="gasErr" class="callout t-bad mt-12" hidden></div>
    <button class="btn btn-primary btn-lg btn-block mt-16" id="gasBtn">${ic('plug', 'sm')}Uji &amp; simpan</button>`);
  $('#gasBtn', a).onclick = async () => {
    const v = $('#gasIn', a).value.trim(), e = $('#gasErr', a), show = m => { e.innerHTML = ic('circle-alert') + '<span>' + esc(m) + '</span>'; e.hidden = false; };
    if (!GAS_RE.test(v)) return show('URL harus diawali https://script.google.com/macros/s/ dan berakhiran /exec.');
    try { localStorage.setItem('sakuku_gas_url', v); } catch (x) { }
    try { const r = await busy($('#gasBtn', a), rpc('getAppInfo')); if (!r.success) throw r; toast('Terhubung ke ' + (r.data.name || 'SAKUKU') + ' v' + r.data.version, 'ok'); boot(); }
    catch (x) { show((x && x.message) || 'Server tidak menjawab.'); }
  };
}

/* ---------- PWA: service worker, tombol pasang, notifikasi versi baru (gas-pwa-github) ---------- */
let pasangPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pasangPrompt = e; document.body.classList.add('bisa-pasang'); });
window.addEventListener('appinstalled', () => { pasangPrompt = null; document.body.classList.remove('bisa-pasang'); toast('SAKUKU terpasang di perangkat ini', 'ok'); });
ACT.pasangApp = async () => {
  if (!pasangPrompt) return toast('Gunakan menu browser → "Instal aplikasi" / "Tambahkan ke Layar Utama".', 'info', { ms: 6000 });
  pasangPrompt.prompt();
  try { await pasangPrompt.userChoice; } catch (e) { }
  pasangPrompt = null; document.body.classList.remove('bisa-pasang');
};
function daftarkanSW() {
  if (isDemo() || !('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const tawarkan = w => toast('Versi baru SAKUKU tersedia', 'info', { ms: 20000, action: 'Muat ulang', onAction: () => { w.postMessage('lewati'); } });
    if (reg.waiting && navigator.serviceWorker.controller) tawarkan(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) tawarkan(w); }); });
  }).catch(e => console.warn('SW', e));
  let muat = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (muat) return; muat = true; location.reload(); });
}

/* ==========================================================================
 * TAMPILAN: DASHBOARD (3 peran), PEMASUKAN, PENGELUARAN, NAFKAH, ANGGARAN, REKENING
 * ========================================================================== */
const ALL = ['Suami', 'Istri', 'Anak'], SI = ['Suami', 'Istri'], SO = ['Suami'];
const txRow = (r, type) => {
  const k = katOf(r.Kategori, type === 'in' ? 'Pemasukan' : 'Pengeluaran');
  return `<div class="tx">${catTile(r.Kategori, type === 'in' ? 'Pemasukan' : 'Pengeluaran', 'sm')}<div class="meta"><div class="t">${esc((type === 'in' ? r.Sumber : r.Keterangan) || r.Kategori)}</div><div class="s">${esc(k.Nama)} · ${tgl(r.Tanggal)}${r.Anggota && r.Anggota !== 'KELUARGA' ? ' · ' + esc(uName(r.Anggota)) : ''}</div></div><div class="amt ${type === 'in' ? 'pos' : ''}">${type === 'in' ? '+ ' : '− '}${rp(r.Nominal)}</div></div>`;
};
function insights(per) {
  const out = [], inc = inOf(per), exp = outOf(per), prevE = outOf(addM(per, -1));
  if (inc) out.push(`Arus kas bulan ini ${inc >= exp ? 'surplus' : 'defisit'} <b>${rp(Math.abs(inc - exp))}</b> (${pct(Math.abs(inc - exp), inc)}% dari pemasukan).`);
  if (prevE) { const d = (exp - prevE) / prevE * 100; out.push(`Pengeluaran ${d >= 0 ? 'naik' : 'turun'} <b>${Math.abs(Math.round(d))}%</b> dibanding ${bulan(addM(per, -1))}.`); }
  const top = Object.entries(pengeluaranOf(per).reduce((m, r) => { m[r.Kategori] = (m[r.Kategori] || 0) + N(r.Nominal); return m; }, {})).sort((a, b) => b[1] - a[1])[0];
  if (top) out.push(`Pos terbesar: <b>${esc(top[0])}</b> sebesar ${rp(top[1])} (${pct(top[1], exp)}% dari pengeluaran).`);
  const sk = skor(agregat(per)); out.push(`Skor kesehatan keuangan <b>${sk.total}/100</b> — ${sk.label.toLowerCase()}.`);
  return out;
}
function approvalCards(limit) {
  const list = D('Persetujuan').filter(p => p.Status === 'Menunggu').filter(p => isS() ? p.Persetujuan_Suami !== 'Ya' : p.Jenis === 'Pengalihan Sisa Nafkah' && p.Persetujuan_Istri !== 'Ya').filter(p => p.Diajukan_Oleh !== S.user.ID).slice(0, limit || 3);
  if (!list.length) return `<p class="small muted">Tidak ada pengajuan yang menunggu.</p>`;
  return list.map(p => { const d = parseData(p); return `<div class="notif" style="flex-direction:column;cursor:default"><div class="t">${esc(p.Jenis)}</div><div class="s">Diajukan ${esc(uName(p.Diajukan_Oleh))}${d.nominal ? ' · <b>' + rp(d.nominal) + '</b>' : ''}${d.tujuan ? ' → ' + esc(d.tujuan) : ''}${d.nama ? ' · ' + esc(d.nama) : ''}</div>${p.Catatan ? `<div class="xs muted">“${esc(p.Catatan)}”</div>` : ''}<div class="row mt-8"><button class="btn btn-primary btn-sm grow" data-act="pstOk" data-id="${p.ID}">Setujui</button><button class="btn btn-secondary btn-sm grow" data-act="pstNo" data-id="${p.ID}">Tolak</button></div></div>`; }).join('');
}
const parseData = p => { try { return JSON.parse(p.Data || '{}'); } catch (e) { return {}; } };

view('dashboard', {
  roles: ALL,
  get rail() { return !isA(); },
  render() { return isA() ? kidHome() : isI() ? istriHome() : suamiHome(); },
  get kid() { return isA(); }
});
function suamiHome() {
  const per = S.periode, prev = addM(per, -1), nw = networth(), sm = saldoMap();
  const inc = inOf(per), exp = outOf(per), incP = inOf(prev), expP = outOf(prev), selisih = inc - exp;
  const months = lastMonths(per, 12), snaps = D('Snapshot_Kekayaan').slice().sort((a, b) => a.Periode < b.Periode ? -1 : 1);
  const nwSeries = snaps.filter(s => s.Periode < per).slice(-11).map(s => ({ p: s.Periode, v: N(s.Net_Worth) })).concat([{ p: per, v: nw.net }]);
  const nw6 = nwSeries.length > 6 ? nwSeries[nwSeries.length - 7].v : nwSeries[0].v;
  const asetAll = D('Aset').filter(a => a.Status === 'Aktif'), lengkap = asetAll.filter(a => asetKelengkapan(a).pct >= 100).length;
  const ang = anggaranRows(per).filter(a => a.Kategori !== 'Nafkah');
  const angPct = pct(sumBy(ang, 'real'), sumBy(ang, 'Pagu'));
  const kas = D('Rekening').filter(r => r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0);
  const byKat = Object.entries(pengeluaranOf(per).reduce((m, r) => { m[r.Kategori] = (m[r.Kategori] || 0) + N(r.Nominal); return m; }, {})).sort((a, b) => b[1] - a[1]);
  const donut = byKat.slice(0, 5).map(([k, v]) => ({ label: k, value: v, color: katOf(k, 'Pengeluaran').Warna })).concat(byKat.length > 5 ? [{ label: 'Lainnya', value: byKat.slice(5).reduce((s, x) => s + x[1], 0), color: '#C9D6CF' }] : []);
  const recent = D('Pemasukan').filter(r => !isAdj(r)).map(r => [r, 'in']).concat(D('Pengeluaran').filter(r => !isAdj(r)).map(r => [r, 'out'])).sort((a, b) => (b[0].Tanggal + b[0].Dibuat_Pada).localeCompare(a[0].Tanggal + a[0].Dibuat_Pada)).slice(0, 6);
  const due = dueItems(7), notif = notifications().slice(0, 4);
  const main = `<div class="stack">
    ${pageHead('Dashboard', `Ringkasan keuangan keluarga · ${esc(bulan(per))}`, `<button class="btn btn-secondary" data-go="laporan">${ic('chart-bar', 'sm')}Laporan</button><button class="btn btn-primary" data-act="quickAdd">${ic('plus', 'sm')}Transaksi</button>`)}
    <div class="grid">
      <div class="c-4 card"><div class="card-h"><h2>Penghasilan vs Pengeluaran</h2><span class="pill t-draft">${esc(bulanS(per))}</span></div>
        <div class="kv"><dt>Penghasilan</dt><dd class="num pos">${rp(inc)}</dd><dt>Pengeluaran</dt><dd class="num">${rp(exp)}</dd></div><div class="divider"></div>
        <div class="row between"><span class="semi">${selisih >= 0 ? 'Surplus' : 'Defisit'}</span><span class="pill ${selisih >= 0 ? 't-ok' : 't-bad'} num" style="font-size:14px">${rp(selisih, true)}</span></div>
        <div class="mt-12">${progress(inc ? exp / inc * 100 : 0, { status: exp > inc ? 'bad' : exp > inc * 0.85 ? 'warn' : 'ok' })}<div class="xs muted mt-8">${pct(exp, inc)}% penghasilan terpakai</div></div></div>
      <div class="c-4 card hero" data-go="networth" role="button" tabindex="0" style="cursor:pointer"><div class="stat"><span class="lbl">Kekayaan Bersih Saat Ini</span><span class="val lg">${rpBig(nw.net)}</span><span class="small num" style="opacity:.85">${rp(nw.net)}</span></div>
        <div class="mt-12" style="opacity:.95">${spark(nwSeries.map(x => x.v))}</div><div class="row between small" style="margin-top:6px"><span class="muted">Pertumbuhan 6 bulan</span><b>${nw6 ? (nw.net >= nw6 ? '+' : '') + fmtD.format(Math.round((nw.net - nw6) / Math.abs(nw6) * 1000) / 10) + '%' : '—'}</b></div></div>
      <div class="c-4 card"><div class="card-h"><h2>Kelengkapan Dokumentasi Aset</h2><span class="icon-tile sm">${ic('folder-open', 'sm')}</span></div>
        <div class="row" style="gap:18px">${ring(asetAll.length ? lengkap / asetAll.length * 100 : 0, { size: 88 })}<div class="col"><b>${lengkap} dari ${asetAll.length} aset</b><span class="small muted">data & bukti kepemilikan lengkap</span></div></div>
        <a class="link small mt-16" data-go="lhkpn">${asetAll.length - lengkap ? `Lengkapi ${asetAll.length - lengkap} aset` : 'Lihat Persiapan LHKPN'} ${ic('arrow-right', 'sm')}</a></div>
    </div>
    <div class="kpi-row">
      ${statCard({ label: 'Pemasukan', icon: 'trending-up', color: '#5BB98B', value: rpk(inc), foot: delta(inc, incP) + ' dari bulan lalu', go: 'pemasukan' })}
      ${statCard({ label: 'Pengeluaran', icon: 'trending-down', color: '#4F9AB0', value: rpk(exp), foot: delta(exp, expP, true) + ' dari bulan lalu', go: 'pengeluaran' })}
      ${statCard({ label: 'Saldo Keluarga', icon: 'wallet', color: '#58C2B0', value: rpk(kas), foot: D('Rekening').length + ' rekening', go: 'rekening' })}
      ${statCard({ label: 'Total Tabungan', icon: 'piggy-bank', color: '#E06C8B', value: rpk(nw.tabungan), foot: D('Tujuan_Keuangan').filter(t => t.Status !== 'Selesai').length + ' tujuan aktif', go: 'tabungan' })}
      ${statCard({ label: 'Total Investasi', icon: 'chart-line', color: '#E0A43B', value: rpk(nw.investasi), foot: D('Investasi').filter(i => i.Status !== 'Ditutup').length + ' instrumen', go: 'investasi' })}
      ${statCard({ label: 'Total Aset', icon: 'landmark', color: '#5BB98B', value: rpk(nw.aset), foot: asetAll.length + ' aset tercatat', go: 'aset' })}
      ${statCard({ label: 'Total Utang', icon: 'receipt', color: '#E5806A', value: rpk(nw.utang), foot: 'Cicilan ' + rpk(sumBy(D('Utang').filter(u => u.Status !== 'Lunas'), 'Cicilan')) + '/bln', go: 'utang' })}
      ${statCard({ label: 'Penggunaan Anggaran', icon: 'chart-pie', color: '#9B87D9', value: angPct + '%', foot: ang.length ? `${ang.filter(a => a.status === 'Aman').length} dari ${ang.length} pos aman` : 'Belum ada anggaran', go: 'anggaran' })}
    </div>
    <div class="grid">
      <div class="c-7 card" data-export-chart><div class="card-h"><div><h2>Pemasukan vs Pengeluaran — 12 Bulan</h2><div class="sub">Tren arus kas keluarga</div></div><div class="row small"><span class="catdot" style="background:#5BB98B"></span>Pemasukan<span class="catdot" style="background:#9ED3E3;margin-left:8px"></span>Pengeluaran</div></div>
        ${chArea({ labels: months.map(bulanS), tipLabels: months.map(bulan), series: [{ name: 'Pemasukan', values: months.map(inOf), color: '#5BB98B' }, { name: 'Pengeluaran', values: months.map(outOf), color: '#9ED3E3' }], h: 250, title: 'Pemasukan vs pengeluaran 12 bulan' })}</div>
      <div class="c-5 card"><div class="card-h"><h2>Komposisi Pengeluaran</h2><a class="link small" data-go="pengeluaran">Detail</a></div>
        ${exp ? chDonut({ items: donut, centerValue: rpk(exp), size: 190 }) + legend(donut, exp) : emptyState({ icon: 'chart-pie', title: 'Belum ada pengeluaran', text: 'Komposisi muncul setelah pengeluaran dicatat.' })}</div>
      <div class="c-6 card"><div class="card-h"><h2>Perkembangan Kekayaan Bersih</h2>${nw6 ? `<span class="pill ${nw.net >= nw6 ? 't-ok' : 't-bad'}">${nw.net >= nw6 ? '+' : ''}${fmtD.format(Math.round((nw.net - nw6) / Math.abs(nw6) * 1000) / 10)}% · 6 bln</span>` : ''}</div>
        ${chArea({ labels: nwSeries.map(x => bulanS(x.p)), tipLabels: nwSeries.map(x => bulan(x.p)), series: [{ name: 'Kekayaan bersih', values: nwSeries.map(x => x.v), color: '#2E7D57' }], h: 220, zero: false, title: 'Perkembangan kekayaan bersih' })}</div>
      <div class="c-6 card"><div class="card-h"><h2>Penggunaan Anggaran</h2><span class="small muted">Batas aman ${N(setg('AMBANG_KUNING')) || 80}%</span></div>
        ${ang.length ? ang.slice(0, 5).map(a => `<div class="budget-row"><span class="semi trunc">${esc(a.Kategori)}</span><span class="num small semi ${a.tone === 'bad' ? 'neg' : ''}">${Math.round(a.pct)}%</span>${progress(a.pct, { status: a.tone, mark: N(setg('AMBANG_KUNING')) || 80 })}</div>`).join('') + `<a class="link small mt-8" data-go="anggaran">Kelola anggaran ${ic('arrow-right', 'sm')}</a>` : emptyState({ icon: 'chart-pie', title: 'Anggaran belum disusun', cta: `<button class="btn btn-primary btn-sm" data-go="anggaran">Susun anggaran</button>` })}</div>
    </div>
    <div class="card"><div class="card-h"><h2>Transaksi Terbaru</h2><a class="link small" data-go="pengeluaran">Lihat semua</a></div>
      ${recent.length ? `<div class="tx-list">${recent.map(([r, t]) => txRow(r, t)).join('')}</div>` : emptyState({ icon: 'receipt', title: 'Belum ada transaksi', text: 'Mulai catat pemasukan dan pengeluaran keluarga.', cta: `<button class="btn btn-primary btn-sm" data-act="quickAdd">${ic('plus', 'sm')}Catat transaksi pertama</button>` })}</div>
  </div>`;
  const rail = `<div class="stack">
    <div class="card tight"><div class="row">${avatar(S.user, 'lg')}<div class="col"><b style="font-size:16px">Halo, ${esc(S.user.Nama)}</b><span class="row" style="gap:6px"><span class="pill t-ok">${esc(S.user.Peran)}</span><span class="small muted">Kepala Keluarga</span></span></div></div></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:12px"><h2>Insight Otomatis</h2><span class="icon-tile sm">${ic('sparkles', 'sm')}</span></div><ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px" class="small">${insights(per).map(t => `<li>${t}</li>`).join('')}</ul><a class="link small mt-12" data-go="ai">Tanya Asisten AI ${ic('arrow-right', 'sm')}</a></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:12px"><h2>Notifikasi</h2><span class="small muted">${notif.length} baru</span></div><div class="stack sm">${notif.length ? notif.map(n => `<div class="notif ${n.fresh ? 'new' : ''}" data-go="${n.go}" role="button" tabindex="0"><div class="grow"><div class="t">${esc(n.t)}</div><div class="s">${esc(n.s)}</div></div></div>`).join('') : '<p class="small muted">Tidak ada notifikasi.</p>'}</div></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:12px"><h2>Menunggu Persetujuan</h2>${pendingApprovals() ? `<span class="pill t-warn">${pendingApprovals()}</span>` : ''}</div><div class="stack sm">${approvalCards(2)}</div></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:8px"><h2>Jatuh Tempo 7 Hari</h2></div>${due.length ? `<div class="tx-list">${due.slice(0, 5).map(d => `<div class="tx"><span class="icon-tile sm ${d.days <= 3 ? 't-bad' : 't-warn'}">${ic(d.icon, 'sm')}</span><div class="meta"><div class="t">${esc(d.title)}</div><div class="s">${tgl(d.date)} · ${d.days ? d.days + ' hari lagi' : 'hari ini'}</div></div>${d.nominal ? `<div class="amt small">${rpk(d.nominal)}</div>` : ''}</div>`).join('')}</div>` : '<p class="small muted">Tidak ada jatuh tempo dalam 7 hari.</p>'}</div>
    <div class="card tight center" style="background:linear-gradient(180deg,var(--tint),var(--surface))"><span class="icon-tile lg" style="margin:4px auto 10px;background:var(--primary);color:var(--on-primary)">${ic('shield-check', 'lg')}</span><h3>Persiapan LHKPN</h3><p class="small muted mt-8">${lhkpnData().items.length - lhkpnData().lengkap} item harta belum lengkap untuk pelaporan tahunan.</p><button class="btn btn-primary btn-block mt-16" data-go="lhkpn">Lengkapi Sekarang</button></div>
  </div>`;
  return main + rail;
}
function istriHome() {
  const per = S.periode, nf = nafkahOf(per), info = nafkahInfo(nf), me = S.user.ID;
  const tabKelola = sumBy(D('Setoran_Tujuan').filter(s => { const t = D('Tujuan_Keuangan').find(x => x.ID === s.Tujuan_ID); return t && t.Pemilik === me; }), 'Nominal');
  const pagu = info ? info.pagu : [];
  const recent = D('Pengeluaran').filter(r => !isAdj(r)).sort((a, b) => (b.Tanggal + b.Dibuat_Pada).localeCompare(a.Tanggal + a.Dibuat_Pada)).slice(0, 6);
  const main = `<div class="stack">
    ${pageHead('Halo, ' + S.user.Nama, `Pengelola keuangan rumah tangga · ${esc(bulan(per))}`, `<button class="btn btn-primary" data-act="quickAdd">${ic('plus', 'sm')}Catat Belanja</button>`)}
    <div class="kpi-row">
      ${statCard({ label: 'Nafkah Bulan Ini', icon: 'hand-heart', color: '#5BB98B', value: rpk(nf ? nf.Nominal : 0), foot: nf ? statusPill(nf.Status) : 'Belum ditetapkan', go: 'nafkah' })}
      ${statCard({ label: 'Sudah Digunakan', icon: 'shopping-cart', color: '#4F9AB0', value: rpk(info ? info.realisasi : 0), foot: info ? pct(info.realisasi, nf.Nominal) + '% dari nafkah' : '—' })}
      ${statCard({ label: 'Sisa Dana', icon: 'wallet', color: '#E0A43B', value: rpk(info ? info.sisa : 0), foot: 'Tersedia hingga akhir bulan' })}
      ${statCard({ label: 'Tabungan Dikelola', icon: 'piggy-bank', color: '#E06C8B', value: rpk(tabKelola), foot: D('Tujuan_Keuangan').filter(t => t.Pemilik === me).length + ' tujuan', go: 'tabungan' })}
    </div>
    ${nf ? `<div class="card"><div class="card-h"><div><h2>Nafkah ${esc(bulan(per))}</h2><div class="sub">${esc(nf.Catatan || 'Dana nafkah bulanan dari Suami')}</div></div>${statusPill(nf.Status)}</div>
      <div class="row between small mb-8"><span>Terpakai <b class="num">${rp(info.realisasi)}</b></span><span>dari <b class="num">${rp(nf.Nominal)}</b></span></div>${progress(info.realisasi / N(nf.Nominal) * 100, { thick: true, status: info.sisa < 0 ? 'bad' : info.realisasi > N(nf.Nominal) * 0.85 ? 'warn' : 'ok' })}
      <div class="row wrap mt-16">${nf.Status !== 'Diterima' && info.ditransfer > 0 ? `<button class="btn btn-primary" data-act="nfTerima" data-id="${nf.ID}">${ic('circle-check', 'sm')}Konfirmasi dana diterima</button>` : ''}<button class="btn btn-secondary" data-go="nafkah">${ic('file-text', 'sm')}Laporan Bersama</button><button class="btn btn-ghost" data-act="pengalihan" data-id="${nf.ID}">${ic('piggy-bank', 'sm')}Ajukan pengalihan sisa</button></div></div>` :
      `<div class="card">${emptyState({ icon: 'hand-heart', title: 'Nafkah bulan ini belum ditetapkan', text: 'Suami akan menetapkan nominal dan pagu nafkah. Anda akan menerima notifikasi.' })}</div>`}
    <div class="grid">
      <div class="c-7 card"><div class="card-h"><h2>Realisasi per Kategori vs Pagu</h2></div>${pagu.length ? chBars({ labels: pagu.map(p => p.Kategori), series: [{ name: 'Pagu', values: pagu.map(p => p.Pagu), color: '#CFE9DB' }, { name: 'Realisasi', values: pagu.map(p => info.perKat[p.Kategori] || 0), colors: pagu.map(p => (info.perKat[p.Kategori] || 0) > N(p.Pagu) ? '#E5806A' : '#5BB98B') }], h: 240 }) : emptyState({ icon: 'chart-bar', title: 'Pagu belum tersedia' })}</div>
      <div class="c-5 card"><div class="card-h"><h2>Pengeluaran Terbaru</h2><a class="link small" data-go="pengeluaran">Semua</a></div>${recent.length ? `<div class="tx-list">${recent.map(r => txRow(r, 'out')).join('')}</div>` : emptyState({ icon: 'receipt', title: 'Belum ada pengeluaran' })}</div>
    </div></div>`;
  const due = dueItems(7);
  const rail = `<div class="stack">
    <div class="card tight"><div class="row">${avatar(S.user, 'lg')}<div class="col"><b style="font-size:16px">Halo, ${esc(S.user.Nama)}</b><span class="pill t-info">Pengelola Keuangan</span></div></div></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:12px"><h2>Perlu Tindakan</h2></div><div class="stack sm">${approvalCards(2)}</div></div>
    <div class="card tight"><div class="card-h" style="margin-bottom:8px"><h2>Pengingat 7 Hari</h2></div>${due.length ? `<div class="tx-list">${due.slice(0, 5).map(d => `<div class="tx"><span class="icon-tile sm t-warn">${ic(d.icon, 'sm')}</span><div class="meta"><div class="t">${esc(d.title)}</div><div class="s">${tgl(d.date)}</div></div></div>`).join('')}</div>` : '<p class="small muted">Tidak ada pengingat.</p>'}</div>
    <div class="card tight"><h2 class="mb-8">Aksi Cepat</h2><div class="stack sm"><button class="btn btn-secondary btn-block" data-act="quickAdd">${ic('shopping-cart', 'sm')}Catat belanja</button><button class="btn btn-secondary btn-block" data-go="jajan">${ic('smile', 'sm')}Kebutuhan anak</button><button class="btn btn-secondary btn-block" data-go="tabungan">${ic('piggy-bank', 'sm')}Setor tabungan</button></div></div>
  </div>`;
  return main + rail;
}
function kidHome() {
  const me = S.user.ID, j = jajanInfo(me), goal = D('Tujuan_Keuangan').filter(t => t.Pemilik === me && t.Status !== 'Selesai')[0];
  const saved = goal ? sumBy(D('Setoran_Tujuan').filter(s => s.Tujuan_ID === goal.ID), 'Nominal') : 0;
  const recent = D('Pengeluaran').filter(r => r.Anggota === me).sort((a, b) => (b.Tanggal + b.Dibuat_Pada).localeCompare(a.Tanggal + a.Dibuat_Pada)).slice(0, 5);
  return `<div class="stack" style="max-width:620px;margin:0 auto;width:100%">
    <div class="row between"><div class="row">${avatar(S.user, 'lg')}<div class="col"><h1 style="font-size:26px">Hai, ${esc(S.user.Nama)}! ${ic('sparkles')}</h1><span class="muted">Yuk kelola uang jajanmu hari ini</span></div></div></div>
    <div class="kid-hero"><div class="row between" style="position:relative;z-index:1"><span class="semi">Uang Jajan ${esc(j.label)}</span><span class="pill" style="background:rgba(255,255,255,.25);color:#fff">${j.weekly ? 'Minggu ke-' + j.minggu : esc(bulan(today().slice(0, 7)))}</span></div>
      <div style="font-size:34px;font-weight:800;margin:10px 0 14px;position:relative;z-index:1" class="num">${rp(j.alokasi)}</div>
      <div style="position:relative;z-index:1">${progress(j.alokasi ? j.sisa / j.alokasi * 100 : 0, { color: '#fff' })}<div class="row between mt-12"><span>Sisa uang jajan</span><b class="num" style="font-size:20px">${rp(j.sisa)}</b></div></div></div>
    ${goal ? `<div class="card"><div class="card-h"><h2>Celengan Impianku</h2><span class="pill t-ok">Target Aktif</span></div><div class="row" style="gap:18px"><span class="icon-tile lg" style="width:76px;height:76px;border-radius:22px;background:#FDE7EC;color:#E06C8B">${ic('piggy-bank', 'xl')}</span><div class="col grow"><b style="font-size:17px">${esc(goal.Nama)}</b><span class="muted num">${rp(saved)} / ${rp(goal.Target)}</span><div><button class="btn btn-secondary btn-sm mt-8" data-act="setor" data-id="${goal.ID}">${ic('piggy-bank', 'sm')}Tabung</button></div></div>${ring(pct(saved, goal.Target), { size: 88, color: '#F3C26B' })}</div></div>` :
      `<div class="card">${emptyState({ icon: 'piggy-bank', title: 'Belum punya celengan impian', text: 'Buat target tabunganmu sendiri!', cta: `<button class="btn btn-primary btn-sm" data-act="tujuanBaru">Buat target</button>` })}</div>`}
    <div class="card"><div class="card-h"><h2>Jajanku</h2><a class="link small" data-go="pengeluaran">Lihat semua</a></div>${recent.length ? `<div class="tx-list">${recent.map(r => `<div class="tx">${catTile(r.Kategori, 'Pengeluaran', 'lg')}<div class="meta"><div class="t" style="font-size:16px">${esc(r.Kategori)}</div><div class="s">${esc(r.Keterangan || '')} · ${tgl(r.Tanggal)}</div></div><div class="amt neg" style="font-size:16px">−${rp(r.Nominal)}</div></div>`).join('')}</div>` : emptyState({ icon: 'cookie', title: 'Belum ada jajan tercatat', text: 'Catat setiap kali kamu jajan, ya!' })}</div>
    <button class="btn btn-primary btn-lg btn-block" data-act="quickAdd" style="height:58px;border-radius:18px;font-size:17px">${ic('plus')}Catat Jajan</button>
  </div>`;
}
ACT.pstOk = el => prosesPersetujuan(el.dataset.id, 'Setujui');
ACT.pstNo = el => prosesPersetujuan(el.dataset.id, 'Tolak');
async function prosesPersetujuan(id, keputusan) {
  let catatan = '';
  if (keputusan === 'Tolak') { catatan = await askText({ title: 'Tolak pengajuan', label: 'Alasan penolakan', required: true, multi: true, ok: 'Tolak', danger: true }); if (!catatan) return; }
  const p = D('Persetujuan').find(x => x.ID === id);
  act('persetujuanProses', { id, keputusan, catatan }, {
    msg: keputusan === 'Setujui' ? 'Pengajuan disetujui' : 'Pengajuan ditolak',
    apply: () => { const f = 'Persetujuan_' + role(); upsertLocal('Persetujuan', { ID: id, [f]: keputusan === 'Setujui' ? 'Ya' : 'Tidak', Status: keputusan === 'Tolak' ? 'Ditolak' : (p.Jenis === 'Pengalihan Sisa Nafkah' && (isS() ? p.Persetujuan_Istri : p.Persetujuan_Suami) !== 'Ya' ? 'Menunggu' : 'Disetujui') }); }
  });
}

/* ---------- Form transaksi ---------- */
function pemasukanFields(rec) {
  return [
    { k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6, def: today },
    { k: 'Kategori', l: 'Kategori', t: 'select', req: true, col: 6, opts: () => kategoriList('Pemasukan') },
    { k: 'Sumber', l: 'Sumber pemasukan', ph: 'mis. Gaji pokok PNS, Sewa kontrakan', col: 12 },
    { k: 'Nominal', l: 'Nominal', t: 'money', req: true, col: 6 },
    { k: 'Penerima', l: 'Penerima', t: 'select', req: true, col: 6, opts: () => isS() ? memberOptions(false) : [[S.user.ID, S.user.Nama]], def: () => S.user.ID, noEmpty: !isS() },
    { k: 'Rekening', l: 'Rekening penerima', t: 'select', col: 12, opts: () => rekOptions(r => isS() || r.Pemilik === S.user.ID || r.Pemilik === 'KELUARGA'), ph: 'Tidak terkait rekening' },
    { k: 'Berulang', l: 'Pemasukan berulang', t: 'toggle', on: 'Jadikan pemasukan berulang setiap bulan', col: 12, show: () => !(rec && rec.ID) },
    { k: 'Tanggal_Bulanan', l: 'Dibuat otomatis setiap tanggal', t: 'number', min: 1, max: 28, col: 6, show: v => v.Berulang === 'Ya', def: () => Math.min(28, N(today().slice(8, 10))), valid: x => (N(x) < 1 || N(x) > 28) ? 'Isi 1–28.' : '' },
    { k: 'Bukti', l: 'Bukti penerimaan', t: 'file', col: 12, existing: rec && rec.Bukti_File_ID },
    { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2, col: 12 }
  ];
}
function formPemasukan(rec) {
  const editable = !rec || isS() || rec.Dibuat_Oleh === S.user.ID;
  openForm({ title: rec ? 'Ubah Pemasukan' : 'Tambah Pemasukan', sub: rec ? esc(rec.ID) : 'Catat sumber pendapatan keluarga', rec, fields: pemasukanFields(rec),
    del: rec && editable ? () => removeRec('Pemasukan', rec.ID) : null,
    onSubmit: (v, file) => {
      if (!editable) { toast('Anda tidak dapat mengubah data ini.', 'err'); return false; }
      const berulang = v.Berulang === 'Ya', tb = v.Tanggal_Bulanan; delete v.Berulang; delete v.Tanggal_Bulanan;
      if (berulang) {
        saveRec('Transaksi_Berulang', { Jenis: 'Pemasukan', Nama: v.Sumber || v.Kategori, Kategori: v.Kategori, Nominal: v.Nominal, Rekening: v.Rekening, Anggota: v.Penerima, Tanggal_Bulanan: tb, Mulai: v.Tanggal, Terakhir_Dibuat: ymOf(v.Tanggal), Aktif: 'Ya' }, { msg: false })
          .then(r => saveRec('Pemasukan', Object.assign(v, { Berulang_ID: r && r.record ? r.record.ID : '' }), { file, msg: 'Pemasukan & jadwal berulang tersimpan' }));
      } else saveRec('Pemasukan', v, { file });
    } });
}
function pengeluaranFields(rec) {
  return [
    { k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6, def: today },
    { k: 'Kategori', l: 'Kategori', t: 'select', req: true, col: 6, opts: () => isA() ? kategoriList('Pengeluaran', { anak: true }) : kategoriList('Pengeluaran', { all: isS() }).filter(k => k !== 'Nafkah') },
    { k: 'Nominal', l: 'Nominal', t: 'money', req: true, col: 6 },
    { k: 'Metode', l: 'Metode', t: 'select', col: 6, opts: ['Tunai', 'Transfer'], def: 'Transfer', noEmpty: true, show: () => !isA() },
    { k: 'Sumber_Dana', l: 'Sumber dana', t: 'select', col: 6, noEmpty: true, opts: () => isI() ? ['Nafkah', 'Kas Keluarga'] : ['Kas Keluarga', 'Nafkah', 'Uang Jajan'], def: () => isI() ? 'Nafkah' : 'Kas Keluarga', show: () => !isA() },
    { k: 'Anggota', l: 'Untuk anggota keluarga', t: 'select', col: 6, noEmpty: true, opts: () => memberOptions(true), def: 'KELUARGA', show: () => !isA() },
    { k: 'Rekening', l: 'Dibayar dari rekening', t: 'select', col: 12, opts: () => rekOptions(r => isS() || r.Pemilik === S.user.ID || r.Pemilik === 'KELUARGA'), ph: 'Tidak terkait rekening (tunai pribadi)', show: () => !isA(), def: () => { const r = D('Rekening').find(x => x.Pemilik === S.user.ID && x.Aktif !== 'Tidak'); return r ? r.ID : ''; } },
    { k: 'Berulang', l: 'Pengeluaran berulang', t: 'toggle', on: 'Ulangi setiap bulan (tagihan, SPP, cicilan)', col: 12, show: () => !(rec && rec.ID) && !isA() },
    { k: 'Tanggal_Bulanan', l: 'Setiap tanggal', t: 'number', min: 1, max: 28, col: 6, show: v => v.Berulang === 'Ya', def: () => Math.min(28, N(today().slice(8, 10))) },
    { k: 'Struk', l: 'Foto struk / bukti', t: 'file', col: 12, capture: true, existing: rec && rec.Struk_File_ID, show: () => !isA() },
    { k: 'Keterangan', l: isA() ? 'Beli apa?' : 'Keterangan', t: 'textarea', rows: 2, col: 12, ph: isA() ? 'mis. roti dan susu' : '' }
  ];
}
function formPengeluaran(rec, preset) {
  const editable = !rec || isS() || rec.Dibuat_Oleh === S.user.ID;
  openForm({ title: rec ? 'Ubah Pengeluaran' : (isA() ? 'Catat Jajan' : 'Catat Pengeluaran'), sub: rec ? esc(rec.ID) : '', rec: rec || preset, fields: pengeluaranFields(rec),
    del: rec && editable ? () => removeRec('Pengeluaran', rec.ID, D('Pembayaran_Utang').some(b => b.Pengeluaran_ID === rec.ID) ? { text: 'Ini pembayaran utang. Jika dihapus, catatan pembayarannya ikut terhapus dan sisa utang bertambah kembali.' } : {}) : null,
    onSubmit: (v, file) => {
      if (!editable) { toast('Anda tidak dapat mengubah data ini.', 'err'); return false; }
      if (isA()) { v.Anggota = S.user.ID; v.Sumber_Dana = 'Uang Jajan'; v.Metode = 'Tunai'; }
      const berulang = v.Berulang === 'Ya', tb = v.Tanggal_Bulanan; delete v.Berulang; delete v.Tanggal_Bulanan;
      if (berulang) saveRec('Transaksi_Berulang', { Jenis: 'Pengeluaran', Nama: v.Keterangan || v.Kategori, Kategori: v.Kategori, Nominal: v.Nominal, Rekening: v.Rekening, Anggota: v.Anggota, Tanggal_Bulanan: tb, Mulai: v.Tanggal, Terakhir_Dibuat: ymOf(v.Tanggal), Aktif: 'Ya' }, { msg: false })
        .then(r => saveRec('Pengeluaran', Object.assign(v, { Berulang_ID: r && r.record ? r.record.ID : '' }), { file, msg: 'Pengeluaran & jadwal berulang tersimpan' }));
      else saveRec('Pengeluaran', v, { file, local: l => { if (isA()) { l.Anggota = S.user.ID; l.Sumber_Dana = 'Uang Jajan'; } } });
    } });
}
/** Input cepat: nominal besar + grid kategori ber-ikon (4 isian wajib). */
ACT.quickAdd = () => openQuickAdd();
function openQuickAdd(preset = {}) {
  const cats = isA() ? kategoriList('Pengeluaran', { anak: true }) : kategoriList('Pengeluaran').filter(k => k !== 'Nafkah');
  let cat = preset.Kategori || '', file = null, metode = 'Transfer';
  const myRek = D('Rekening').find(x => x.Pemilik === S.user.ID && x.Aktif !== 'Tidak');
  const ov = modal({ title: isA() ? 'Catat Jajan' : 'Input Cepat Pengeluaran', sub: 'Isi nominal, pilih kategori, simpan.', size: 'lg',
    body: `<input id="qaAmt" class="inp big num" inputmode="numeric" placeholder="Rp 0" autocomplete="off" aria-label="Nominal">
      <div class="lbl-txt mt-16 mb-8">Kategori</div><div class="cat-grid" id="qaCats">${cats.map(c => `<button type="button" class="cat-tile ${c === cat ? 'on' : ''}" data-c="${esc(c)}">${catTile(c, 'Pengeluaran')}${esc(c)}</button>`).join('')}</div>
      <div class="form-grid mt-16">
        ${!isA() ? `<div class="fld c6"><label for="qaRek">Rekening</label><select id="qaRek" class="inp"><option value="">Tidak terkait rekening</option>${rekOptions(r => isS() || r.Pemilik === S.user.ID || r.Pemilik === 'KELUARGA').map(([a, b]) => `<option value="${esc(a)}" ${myRek && myRek.ID === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>` : ''}
        <div class="fld ${isA() ? '' : 'c6'}"><label for="qaTgl">Tanggal</label><input id="qaTgl" type="date" class="inp" value="${today()}"></div>
        ${!isA() ? `<div class="fld c6"><label>Metode</label><div class="seg" id="qaMet"><button type="button" class="on" data-m="Transfer">Transfer</button><button type="button" data-m="Tunai">Tunai</button></div></div>
        <div class="fld c6"><label for="qaSd">Sumber dana</label><select id="qaSd" class="inp">${(isI() ? ['Nafkah', 'Kas Keluarga'] : ['Kas Keluarga', 'Nafkah']).map(x => `<option>${x}</option>`).join('')}</select></div>` : ''}
        <div class="fld"><label for="qaKet">Keterangan</label><input id="qaKet" class="inp" placeholder="${isA() ? 'Beli apa?' : 'mis. Belanja supermarket'}"></div>
        ${!isA() ? `<div class="fld"><div class="drop" style="padding:12px">${ic('camera')} <span class="semi">Foto struk</span> <span class="small">(opsional)</span><input type="file" id="qaFile" accept="${ACCEPT_FILE}" capture="environment" aria-label="Foto struk"></div><div id="qaChip"></div></div>` : ''}
      </div><div class="err" id="qaErr" style="display:none;color:var(--bad-tx);margin-top:10px"></div>`,
    foot: `<button class="btn btn-secondary" data-close>Batal</button><button class="btn btn-primary" data-ok>${ic('check', 'sm')}Simpan</button>` });
  const amt = $('#qaAmt', ov);
  if (preset.Nominal) amt.value = fmtN.format(preset.Nominal);
  setTimeout(() => amt.focus(), 60);
  amt.addEventListener('input', () => { const d = amt.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); amt.value = d ? fmtN.format(Number(d)) : ''; });
  $('#qaCats', ov).addEventListener('click', e => { const b = e.target.closest('.cat-tile'); if (!b) return; cat = b.dataset.c; $$('.cat-tile', ov).forEach(x => x.classList.toggle('on', x === b)); });
  const met = $('#qaMet', ov); if (met) met.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; metode = b.dataset.m; $$('button', met).forEach(x => x.classList.toggle('on', x === b)); });
  const fi = $('#qaFile', ov);
  if (fi) fi.addEventListener('change', async () => { try { file = await readFile(fi.files[0]); $('#qaChip', ov).innerHTML = `<div class="file-chip">${/^image/.test(file.mime) ? `<img src="${file.data}" alt="">` : ic('file-text')}<span class="small grow trunc">${esc(file.name)}</span></div>`; } catch (e) { toast(e.message, 'err'); fi.value = ''; } });
  const err = m => { const e = $('#qaErr', ov); e.textContent = m; e.style.display = m ? 'block' : 'none'; };
  const submit = () => {
    const nominal = N(amt.value.replace(/\./g, ''));
    if (nominal <= 0) { err('Isi nominal terlebih dahulu.'); amt.focus(); return; }
    if (!cat) { err('Pilih kategori.'); return; }
    const rec = { Tanggal: $('#qaTgl', ov).value || today(), Kategori: cat, Nominal: nominal, Keterangan: $('#qaKet', ov).value.trim() };
    if (isA()) Object.assign(rec, { Anggota: S.user.ID, Sumber_Dana: 'Uang Jajan', Metode: 'Tunai' });
    else Object.assign(rec, { Rekening: $('#qaRek', ov).value, Metode: metode, Sumber_Dana: $('#qaSd', ov).value, Anggota: cat === 'Pendidikan Anak' ? (S.users.find(u => u.Peran === 'Anak' && u.Status === 'Aktif') || {}).ID || 'KELUARGA' : 'KELUARGA' });
    ov.close();
    saveRec('Pengeluaran', rec, { file, msg: isA() ? 'Jajan tercatat' : 'Pengeluaran tercatat' });
  };
  $('[data-ok]', ov).onclick = submit;
  amt.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
}

/* ---------- Pemasukan ---------- */
view('pemasukan', {
  roles: SI,
  render() {
    const per = S.periode, all = S.ui.tab.pmsAll === '1', t = tabOf('pms', 'semua');
    const rows = D('Pemasukan').filter(r => all || ymOf(r.Tanggal) === per);
    const rutin = sumBy(rows.filter(r => r.Berulang_ID && !isAdj(r)), 'Nominal'), total = sumBy(rows.filter(r => !isAdj(r)), 'Nominal');
    const brl = D('Transaksi_Berulang').filter(b => b.Jenis === 'Pemasukan');
    return `${pageHead('Manajemen Pemasukan', 'Catat seluruh sumber pendapatan: gaji, tunjangan, honorarium, usaha, sewa, dan hasil investasi.', `<button class="btn btn-primary" data-act="pmsAdd">${ic('plus', 'sm')}Tambah Pemasukan</button>`)}
      <div class="row wrap between mb-16">${tabs('pms', [['semua', 'Semua Pemasukan', 'list-checks'], ['berulang', 'Pemasukan Berulang', 'refresh-cw']])}
        <div class="row wrap"><span class="pill t-ok">Total ${all ? 'semua periode' : esc(bulan(per))}: ${rp(total)}</span><span class="pill t-info">Rutin ${rp(rutin)}</span><span class="pill t-draft">Tidak rutin ${rp(total - rutin)}</span></div></div>
      ${t === 'semua' ? `<div class="card flat">${table('pms', { rows, title: 'Laporan Pemasukan', subtitle: all ? 'Semua periode' : bulan(per), ph: 'Cari sumber, kategori, keterangan…', sort: { k: 'Tanggal', d: -1 },
          toolsExtra: `<button class="chip ${all ? 'on' : ''}" data-act="pmsAll">${all ? 'Semua periode' : 'Hanya ' + esc(bulan(per))}</button>`,
          text: r => [r.Sumber, r.Kategori, r.Keterangan, uName(r.Penerima), rekName(r.Rekening)].join(' '),
          filters: [{ k: 'Kategori', l: 'Kategori', opts: kategoriList('Pemasukan', { adj: true }) }, { k: 'Penerima', l: 'Penerima', opts: S.users.map(u => [u.ID, u.Nama]) }, { k: 'Rekening', l: 'Rekening', opts: rekOptions() }],
          cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => `<span class="nowrap">${tgl(r.Tanggal)}</span>`, x: r => r.Tanggal },
            { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, 'Pemasukan'), x: r => r.Kategori },
            { k: 'Sumber', l: 'Sumber', f: r => `<div class="semi">${esc(r.Sumber || '—')}</div>${r.Berulang_ID ? '<span class="xs muted">' + ic('refresh-cw', 'sm') + ' berulang</span>' : ''}`, x: r => r.Sumber },
            { k: 'Penerima', l: 'Penerima', f: r => esc(uName(r.Penerima)), hideSm: true, x: r => uName(r.Penerima) },
            { k: 'Rekening', l: 'Rekening', f: r => `<span class="small">${esc(rekName(r.Rekening))}</span>`, hideSm: true, x: r => rekName(r.Rekening) },
            { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b class="pos">${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
          act: r => `${r.Bukti_File_ID ? `<button class="btn-icon" data-act="preview" data-f="${esc(r.Bukti_File_ID)}" aria-label="Lihat bukti" data-tip="Lihat bukti">${ic('paperclip', 'sm')}</button>` : ''}<button class="btn-icon" data-act="pmsEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button>`,
          click: formPemasukan,
          foot: rs => `<td colspan="5">Total</td><td class="num">${rp(sumBy(rs, 'Nominal'))}</td><td></td>`,
          empty: { icon: 'trending-up', title: 'Belum ada pemasukan', text: 'Catat gaji, tunjangan, atau pendapatan lain.', cta: `<button class="btn btn-primary btn-sm" data-act="pmsAdd">${ic('plus', 'sm')}Tambah pemasukan</button>` } })}</div>`
        : recurringTable(brl, 'Pemasukan')}`;
  }
});
ACT.pmsAdd = () => formPemasukan();
ACT.pmsEdit = el => formPemasukan(D('Pemasukan').find(r => r.ID === el.dataset.id));
ACT.pmsAll = () => { S.ui.tab.pmsAll = S.ui.tab.pmsAll === '1' ? '' : '1'; rerender(); };
ACT.preview = el => previewFile(el.dataset.f, el.dataset.t || 'Bukti transaksi');
function recurringTable(rows, jenis) {
  return `<div class="card flat">${table('brl' + jenis, { rows, title: 'Transaksi Berulang ' + jenis, export: false, ph: 'Cari jadwal…',
    cols: [{ k: 'Nama', l: 'Nama', f: r => `<b>${esc(r.Nama)}</b>` }, { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, jenis) },
      { k: 'Nominal', l: 'Nominal', num: true, f: r => rp(r.Nominal), s: r => N(r.Nominal) }, { k: 'Tanggal_Bulanan', l: 'Tanggal tiap bulan', f: r => 'Tgl ' + esc(r.Tanggal_Bulanan), s: r => N(r.Tanggal_Bulanan) },
      { k: 'Rekening', l: 'Rekening', f: r => `<span class="small">${esc(rekName(r.Rekening))}</span>`, hideSm: true }, { k: 'Terakhir_Dibuat', l: 'Terakhir dibuat', f: r => esc(r.Terakhir_Dibuat ? bulan(r.Terakhir_Dibuat) : '—'), hideSm: true },
      { k: 'Aktif', l: 'Status', f: r => `<label class="switch" data-tip="Aktif/nonaktifkan"><input type="checkbox" ${r.Aktif !== 'Tidak' ? 'checked' : ''} data-change="brlToggle" data-id="${r.ID}"><span class="tr"></span></label>`, s: false }],
    act: r => `<button class="btn-icon danger" data-act="brlDel" data-id="${r.ID}" aria-label="Hapus">${ic('trash2', 'sm')}</button>`,
    empty: { icon: 'refresh-cw', title: 'Belum ada transaksi berulang', text: `Aktifkan opsi “berulang” saat menambah ${jenis.toLowerCase()} untuk tagihan atau pendapatan rutin.` } })}
    <div class="callout t-info" style="margin:16px 20px 20px">${ic('info')}<span class="small">Transaksi berulang dibuat otomatis setiap hari pukul 01.00 WIT pada tanggal yang ditentukan.</span></div></div>`;
}
CHG.brlToggle = el => saveRec('Transaksi_Berulang', { ID: el.dataset.id, Aktif: el.checked ? 'Ya' : 'Tidak' }, { msg: el.checked ? 'Jadwal diaktifkan' : 'Jadwal dinonaktifkan' });
ACT.brlDel = el => removeRec('Transaksi_Berulang', el.dataset.id, { title: 'Hapus jadwal berulang?', text: 'Transaksi yang sudah terbentuk tidak ikut terhapus.' });

/* ---------- Pengeluaran ---------- */
view('pengeluaran', {
  roles: ALL,
  get kid() { return isA(); },
  render() {
    if (isA()) return kidHistory();
    const per = S.periode, all = S.ui.tab.pglAll === '1', t = tabOf('pgl', 'semua');
    const rows = D('Pengeluaran').filter(r => all || ymOf(r.Tanggal) === per);
    const nonAdj = rows.filter(r => !isAdj(r));
    const byK = {}, byA = {};
    nonAdj.forEach(r => { byK[r.Kategori] = (byK[r.Kategori] || 0) + N(r.Nominal); const a = uName(r.Anggota); byA[a] = (byA[a] || 0) + N(r.Nominal); });
    const ks = Object.entries(byK).sort((a, b) => b[1] - a[1]).slice(0, 8), as = Object.entries(byA).sort((a, b) => b[1] - a[1]);
    return `${pageHead('Manajemen Pengeluaran', 'Catat dan kendalikan seluruh pengeluaran keluarga, lengkap dengan foto struk.', `<button class="btn btn-secondary" data-act="quickAdd">${ic('zap', 'sm')}Input Cepat</button><button class="btn btn-primary" data-act="pglAdd">${ic('plus', 'sm')}Catat Pengeluaran</button>`)}
      <div class="row wrap between mb-16">${tabs('pgl', [['semua', 'Semua Pengeluaran', 'list-checks'], ['berulang', 'Pengeluaran Berulang', 'refresh-cw']])}<span class="pill t-info">Total ${all ? 'semua periode' : esc(bulan(per))}: ${rp(sumBy(nonAdj, 'Nominal'))}</span></div>
      ${t === 'semua' ? `<div class="grid mb-16">
        <div class="c-7 card" data-export-chart><div class="card-h"><h2>Pengeluaran per Kategori</h2></div>${ks.length ? chBars({ labels: ks.map(x => x[0]), series: [{ name: 'Pengeluaran', values: ks.map(x => x[1]), colors: ks.map(x => katOf(x[0], 'Pengeluaran').Warna) }], h: 220 }) : emptyState({ icon: 'chart-bar', title: 'Belum ada data' })}</div>
        <div class="c-5 card"><div class="card-h"><h2>Per Anggota Keluarga</h2></div>${as.length ? as.map(([n, v], i) => `<div class="budget-row"><span class="semi">${esc(n)}</span><span class="num small semi">${rp(v)}</span>${progress(v / as[0][1] * 100, { color: PAL[i % PAL.length] })}</div>`).join('') : emptyState({ icon: 'users', title: 'Belum ada data' })}</div></div>
        <div class="card flat">${table('pgl', { rows, title: 'Laporan Pengeluaran', subtitle: all ? 'Semua periode' : bulan(per), ph: 'Cari keterangan, kategori…', sort: { k: 'Tanggal', d: -1 },
          toolsExtra: `<button class="chip ${all ? 'on' : ''}" data-act="pglAll">${all ? 'Semua periode' : 'Hanya ' + esc(bulan(per))}</button>`,
          text: r => [r.Keterangan, r.Kategori, uName(r.Anggota), r.Sumber_Dana, rekName(r.Rekening)].join(' '),
          filters: [{ k: 'Kategori', l: 'Kategori', opts: kategoriList('Pengeluaran', { all: true, adj: true }) }, { k: 'Anggota', l: 'Anggota', opts: memberOptions(true) }, { k: 'Sumber_Dana', l: 'Sumber dana', opts: ['Kas Keluarga', 'Nafkah', 'Uang Jajan'] }, { k: 'Metode', l: 'Metode', opts: ['Tunai', 'Transfer'] }],
          cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => `<span class="nowrap">${tgl(r.Tanggal)}</span>`, x: r => r.Tanggal },
            { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, 'Pengeluaran'), x: r => r.Kategori },
            { k: 'Keterangan', l: 'Keterangan', f: r => `<span class="semi">${esc(r.Keterangan || '—')}</span>${r.Berulang_ID ? '<div class="xs muted">' + ic('refresh-cw', 'sm') + ' berulang</div>' : ''}`, x: r => r.Keterangan },
            { k: 'Anggota', l: 'Anggota', f: r => esc(uName(r.Anggota)), hideSm: true, x: r => uName(r.Anggota) },
            { k: 'Sumber_Dana', l: 'Sumber', f: r => r.Sumber_Dana ? pill(r.Sumber_Dana, r.Sumber_Dana === 'Nafkah' ? 'ok' : r.Sumber_Dana === 'Uang Jajan' ? 'warn' : 'draft') : '', hideSm: true, x: r => r.Sumber_Dana },
            { k: 'Metode', l: 'Metode', f: r => esc(r.Metode || '—'), hideSm: true },
            { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b>${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
          act: r => `${r.Struk_File_ID ? `<button class="btn-icon" data-act="preview" data-f="${esc(r.Struk_File_ID)}" data-t="Struk ${esc(r.Keterangan || r.Kategori)}" aria-label="Lihat struk" data-tip="Lihat struk">${ic('image', 'sm')}</button>` : ''}<button class="btn-icon" data-act="pglEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button>`,
          click: r => formPengeluaran(r),
          foot: rs => `<td colspan="6">Total</td><td class="num">${rp(sumBy(rs, 'Nominal'))}</td><td></td>`,
          empty: { icon: 'receipt', title: 'Belum ada pengeluaran', text: 'Catat belanja, tagihan, dan kebutuhan keluarga.', cta: `<button class="btn btn-primary btn-sm" data-act="quickAdd">${ic('plus', 'sm')}Catat sekarang</button>` } })}</div>`
        : recurringTable(D('Transaksi_Berulang').filter(b => b.Jenis === 'Pengeluaran'), 'Pengeluaran')}`;
  }
});
ACT.pglAdd = () => formPengeluaran();
ACT.pglEdit = el => formPengeluaran(D('Pengeluaran').find(r => r.ID === el.dataset.id));
ACT.pglAll = () => { S.ui.tab.pglAll = S.ui.tab.pglAll === '1' ? '' : '1'; rerender(); };
function kidHistory() {
  const me = S.user.ID, rows = D('Pengeluaran').filter(r => r.Anggota === me).sort((a, b) => (b.Tanggal + b.Dibuat_Pada).localeCompare(a.Tanggal + a.Dibuat_Pada));
  const byDay = {};
  rows.forEach(r => { (byDay[r.Tanggal] = byDay[r.Tanggal] || []).push(r); });
  return `<div class="stack" style="max-width:620px;margin:0 auto;width:100%">${pageHead('Riwayat Jajan', 'Semua jajan yang sudah kamu catat.', `<button class="btn btn-primary" data-act="quickAdd">${ic('plus', 'sm')}Catat Jajan</button>`)}
    ${rows.length ? Object.keys(byDay).map(d => `<div class="card"><div class="row between mb-8"><b>${tgl(d)}</b><span class="small muted num">−${rp(sumBy(byDay[d], 'Nominal'))}</span></div><div class="tx-list">${byDay[d].map(r => `<div class="tx" data-act="kidEdit" data-id="${r.ID}" role="button" tabindex="0" style="cursor:pointer">${catTile(r.Kategori, 'Pengeluaran')}<div class="meta"><div class="t">${esc(r.Kategori)}</div><div class="s">${esc(r.Keterangan || '')}</div></div><div class="amt neg">−${rp(r.Nominal)}</div></div>`).join('')}</div></div>`).join('')
      : `<div class="card">${emptyState({ icon: 'cookie', title: 'Belum ada jajan', text: 'Yuk catat jajan pertamamu!' })}</div>`}</div>`;
}
ACT.kidEdit = el => formPengeluaran(D('Pengeluaran').find(r => r.ID === el.dataset.id));

/* ---------- Nafkah Istri ---------- */
view('nafkah', {
  roles: SI,
  render() {
    const per = S.periode, nf = nafkahOf(per), info = nafkahInfo(nf);
    const hist = D('Nafkah').slice().sort((a, b) => a.Periode < b.Periode ? 1 : -1);
    const histChips = `<div class="row wrap gap-8">${hist.slice(0, 6).map(h => `<button class="chip ${h.Periode === per ? 'on' : ''}" data-act="setPer" data-v="${h.Periode}">${esc(bulanS(h.Periode))} ${h.Periode.slice(2, 4)}</button>`).join('')}</div>`;
    if (isI()) return nafkahIstri(per, nf, info, histChips);
    const acts = `<button class="btn btn-secondary" data-act="nfExport">${ic('download', 'sm')}Unduh Laporan</button><button class="btn btn-primary" data-act="nfSet">${ic(nf ? 'pencil' : 'plus', 'sm')}${nf ? 'Ubah Nafkah' : 'Tetapkan Nafkah'}</button>`;
    if (!nf) return `${pageHead('Manajemen Nafkah Istri', 'Kelola pagu bulanan, pantau realisasi belanja, dan arsipkan bukti transfer nafkah.', acts)}${histChips}<div class="card mt-16">${emptyState({ icon: 'hand-heart', title: `Nafkah ${bulan(per)} belum ditetapkan`, text: 'Tetapkan nominal, tipe (tetap/variabel), dan pagu per kategori.', cta: `<button class="btn btn-primary" data-act="nfSet">${ic('plus', 'sm')}Tetapkan Nafkah</button>` })}</div>`;
    return `${pageHead('Manajemen Nafkah Istri', 'Kelola pagu bulanan, pantau realisasi belanja, dan arsipkan bukti transfer nafkah.', acts)}
      <div class="stack">${histChips}${nfTracker(info)}
      <div class="kpi-row">
        ${statCard({ label: 'Total Nafkah Ditetapkan', icon: 'clipboard-check', value: rp(nf.Nominal), foot: `Tipe ${esc(nf.Tipe)} · ${esc(bulan(per))}` })}
        ${statCard({ label: 'Sudah Ditransfer', icon: 'arrow-left-right', color: '#4F9AB0', value: rp(info.ditransfer), foot: `${pct(info.ditransfer, nf.Nominal)}% terpenuhi (${info.transfers.length}× transfer)` })}
        ${statCard({ label: 'Realisasi Terpakai', icon: 'shopping-cart', color: '#E0A43B', value: rp(info.realisasi), foot: `${pct(info.realisasi, nf.Nominal)}% dari pagu bulanan` })}
        ${statCard({ label: 'Sisa Dana', icon: 'piggy-bank', color: '#5BB98B', value: `<span class="${info.sisa < 0 ? 'neg' : 'pos'}">${rp(info.sisa)}</span>`, foot: 'Tersedia hingga akhir bulan' })}
      </div>
      <div class="grid">
        <div class="c-7 card"><div class="card-h"><div><h2>Pagu per Kategori</h2><div class="sub">Rincian alokasi dan pemakaian oleh istri pada periode berjalan</div></div><span class="pill t-ok">${info.pagu.length} kategori</span></div>${paguTable(info)}</div>
        <div class="c-5 stack">
          <div class="card"><div class="card-h"><div><h2>Riwayat Transfer Nafkah</h2><div class="sub">Bukti pengiriman dana ke rekening istri</div></div><button class="btn btn-primary btn-sm" data-act="nfTransfer">${ic('plus', 'sm')}Transfer</button></div>
            ${info.transfers.length ? `<div class="stack sm">${info.transfers.map(t => `<div class="notif" style="cursor:default"><span class="icon-tile">${ic('arrow-left-right')}</span><div class="grow"><div class="t">${esc(rekName(t.Ke_Rekening))}</div><div class="s">${tgl(t.Tanggal)}${N(t.Biaya) ? ' · biaya ' + rp(t.Biaya) : ''}</div></div><div class="col" style="align-items:flex-end"><b class="num">${rp(t.Nominal)}</b>${t.Bukti_File_ID ? `<a class="link xs" data-act="preview" data-f="${esc(t.Bukti_File_ID)}">${ic('paperclip', 'sm')}Bukti</a>` : `<span class="pill t-info">${ic('circle-check')}${nf.Status === 'Diterima' ? 'Diterima' : 'Terkirim'}</span>`}</div></div>`).join('')}</div>` : emptyState({ icon: 'arrow-left-right', title: 'Belum ada transfer', cta: `<button class="btn btn-primary btn-sm" data-act="nfTransfer">Catat transfer</button>` })}</div>
          ${pengalihanCard(info)}
        </div>
      </div>
      <div class="card flat">${nafkahExpTable(info)}</div></div>`;
  }
});
function nfTracker(info) {
  return `<div class="card"><div class="card-h"><h2>Alur Siklus Nafkah — ${esc(bulan(info.nf.Periode))}</h2><span class="pill t-ok">Tahap ${Math.min(6, info.cur + 1)} dari 6</span></div>
    <div class="steps">${NF_STEPS.map((s, i) => { const st = info.done[i] && i < info.cur ? 'done' : i === info.cur ? 'cur' : info.done[i] ? 'done' : ''; return `<div class="step ${st}"><div class="dot">${st === 'done' ? ic('check') : i + 1}</div><div class="t">${i + 1}. ${s}</div><div class="s">${st === 'done' ? 'Selesai' : st === 'cur' ? 'Aktif' : 'Menunggu'}</div></div>`; }).join('')}</div></div>`;
}
function paguTable(info) {
  if (!info.pagu.length) return emptyState({ icon: 'chart-pie', title: 'Pagu belum dirinci', text: 'Tambahkan pagu per kategori saat menetapkan nafkah.' });
  const k = N(setg('AMBANG_KUNING')) || 80;
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kategori</th><th class="num">Realisasi / Pagu</th><th style="width:34%">Progres</th><th>Status</th></tr></thead><tbody>${info.pagu.map(p => { const r = info.perKat[p.Kategori] || 0, q = N(p.Pagu) ? r / N(p.Pagu) * 100 : 0, tone = q >= 100 ? 'bad' : q >= k ? 'warn' : 'ok'; return `<tr><td><div class="row">${catTile(p.Kategori, 'Pengeluaran', 'sm')}<b>${esc(p.Kategori)}</b></div></td><td class="num"><b>${rp(r)}</b><div class="xs muted">dari ${rp(p.Pagu)}</div></td><td><div class="row">${progress(q, { status: tone })}<span class="small num semi">${Math.round(q)}%</span></div></td><td>${pill(tone === 'bad' ? 'Terlampaui' : tone === 'warn' ? 'Mendekati Batas' : 'Aman', tone)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function pengalihanCard(info) {
  const list = info.pengalihan;
  return `<div class="card"><div class="card-h"><div><h2>Sisa Dana & Pengalihan</h2><div class="sub">Sisa dapat dialihkan ke tabungan jika disetujui kedua pihak</div></div></div>
    <div class="row between"><span class="muted">Sisa saat ini</span><b class="num ${info.sisa < 0 ? 'neg' : 'pos'}" style="font-size:20px">${rp(info.sisa)}</b></div>
    ${list.map(p => { const tj = D('Tujuan_Keuangan').find(t => t.ID === p.Tujuan_Tabungan_ID); return `<div class="notif mt-12" style="cursor:default;flex-direction:column"><div class="row between"><b>${rp(p.Nominal_Sisa)} → ${esc(tj ? tj.Nama : 'Tabungan')}</b>${statusPill(p.Status)}</div><div class="row small"><span>Suami: ${p.Persetujuan_Suami === 'Ya' ? pill('Setuju', 'ok') : p.Persetujuan_Suami === 'Tidak' ? pill('Tolak', 'bad') : pill('Menunggu', 'warn')}</span><span>Istri: ${p.Persetujuan_Istri === 'Ya' ? pill('Setuju', 'ok') : p.Persetujuan_Istri === 'Tidak' ? pill('Tolak', 'bad') : pill('Menunggu', 'warn')}</span></div></div>`; }).join('')}
    ${info.sisa > 0 && !list.some(p => p.Status === 'Menunggu') ? `<button class="btn btn-secondary btn-block mt-16" data-act="pengalihan" data-id="${info.nf.ID}">${ic('piggy-bank', 'sm')}Ajukan Pengalihan ke Tabungan</button>` : ''}</div>`;
}
function nafkahExpTable(info) {
  return table('nfx', { rows: info.exp, title: 'Laporan Bersama Penggunaan Nafkah ' + bulan(info.nf.Periode), subtitle: `Nafkah ${rp(info.nf.Nominal)} · Terpakai ${rp(info.realisasi)} · Sisa ${rp(info.sisa)}`, ph: 'Cari belanja…', sort: { k: 'Tanggal', d: -1 },
    toolsExtra: `<h3 class="hide-sm" style="margin-right:8px">Belanja dari Dana Nafkah</h3>`,
    cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), x: r => r.Tanggal }, { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, 'Pengeluaran'), x: r => r.Kategori }, { k: 'Keterangan', l: 'Keterangan', f: r => esc(r.Keterangan || '—') }, { k: 'Metode', l: 'Metode', hideSm: true }, { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b>${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
    act: r => r.Struk_File_ID ? `<button class="btn-icon" data-act="preview" data-f="${esc(r.Struk_File_ID)}" aria-label="Lihat struk">${ic('image', 'sm')}</button>` : '',
    foot: rs => `<td colspan="4">Total realisasi</td><td class="num">${rp(sumBy(rs, 'Nominal'))}</td><td></td>`,
    empty: { icon: 'shopping-cart', title: 'Belum ada belanja dari dana nafkah' } });
}
function nafkahIstri(per, nf, info, histChips) {
  if (!nf) return `${pageHead('Laporan Bersama Nafkah', 'Transparansi dan perencanaan bersama penggunaan dana nafkah.')}${histChips}<div class="card mt-16">${emptyState({ icon: 'hand-heart', title: `Nafkah ${bulan(per)} belum ditetapkan`, text: 'Anda akan menerima notifikasi saat Suami menetapkan dan mentransfer nafkah.' })}</div>`;
  const items = info.pagu.length ? info.pagu.map(p => ({ label: p.Kategori, value: info.perKat[p.Kategori] || 0, color: katOf(p.Kategori, 'Pengeluaran').Warna })) : Object.keys(info.perKat).map(k => ({ label: k, value: info.perKat[k], color: katOf(k, 'Pengeluaran').Warna }));
  return `${pageHead('Laporan Bersama — ' + bulan(per), 'Dana nafkah, realisasi belanja, dan sisa dana untuk perencanaan bersama.', `<button class="btn btn-secondary" data-act="nfExport">${ic('download', 'sm')}Unduh</button><button class="btn btn-secondary" data-act="paguRevisi" data-id="${nf.ID}">${ic('sliders-horizontal', 'sm')}Usul Revisi Pagu</button>`)}
    <div class="stack">${histChips}
    <div class="callout t-info">${ic('handshake')}<span>Laporan ini untuk transparansi dan perencanaan bersama, bukan pengawasan sepihak.</span></div>
    ${nf.Status !== 'Diterima' && info.ditransfer > 0 ? `<div class="callout t-ok" style="align-items:center">${ic('hand-heart')}<span class="grow">Dana nafkah <b>${rp(info.ditransfer)}</b> telah ditransfer. Konfirmasi bila sudah diterima.</span><button class="btn btn-primary btn-sm" data-act="nfTerima" data-id="${nf.ID}">Konfirmasi Diterima</button></div>` : ''}
    ${nfTracker(info)}
    <div class="kpi-row">${statCard({ label: 'Diterima', icon: 'hand-heart', value: rp(info.ditransfer), foot: statusPill(nf.Status) })}${statCard({ label: 'Digunakan', icon: 'shopping-cart', color: '#4F9AB0', value: rp(info.realisasi), foot: pct(info.realisasi, nf.Nominal) + '% dari nafkah' })}${statCard({ label: 'Sisa', icon: 'wallet', color: '#E0A43B', value: `<span class="${info.sisa < 0 ? 'neg' : 'pos'}">${rp(info.sisa)}</span>`, foot: 'Dari nafkah ' + rp(nf.Nominal) })}</div>
    <div class="grid"><div class="c-5 card"><div class="card-h"><h2>Realisasi per Kategori</h2></div>${info.realisasi ? chDonut({ items, centerValue: rpk(info.realisasi), centerLabel: 'Terpakai' }) + legend(items) : emptyState({ icon: 'chart-pie', title: 'Belum ada belanja' })}</div>
      <div class="c-7 card"><div class="card-h"><h2>Pagu vs Realisasi</h2></div>${paguTable(info)}</div></div>
    ${pengalihanCard(info)}
    <div class="card flat">${nafkahExpTable(info)}</div></div>`;
}
ACT.setPer = el => { S.periode = el.dataset.v; rerender(); };
ACT.nfTerima = el => act('nafkahTerima', { nafkahId: el.dataset.id }, { msg: 'Penerimaan nafkah dikonfirmasi', apply: () => upsertLocal('Nafkah', { ID: el.dataset.id, Status: 'Diterima', Diterima_Pada: new Date().toISOString() }) });
ACT.nfSet = () => {
  const per = S.periode, nf = nafkahOf(per), prev = nf || D('Nafkah').filter(n => n.Periode < per).sort((a, b) => a.Periode < b.Periode ? 1 : -1)[0];
  const pagu = prev ? D('Nafkah_Pagu').filter(p => p.Nafkah_ID === prev.ID) : [];
  const istri = S.users.find(u => u.Peran === 'Istri' && u.Status !== 'Dihapus') || S.users.find(u => u.Peran === 'Istri');
  const rows = (pagu.length ? pagu : [{ Kategori: 'Belanja Bulanan', Pagu: '' }]).map(p => ({ k: p.Kategori, v: p.Pagu }));
  const rowHtml = (r, i) => `<div class="row pg-row" style="gap:8px;margin-bottom:8px"><select class="inp" data-pk>${kategoriList('Pengeluaran').filter(k => k !== 'Nafkah').map(k => `<option ${k === r.k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select><div class="inp-group" style="width:200px;flex:none"><span class="pre">Rp</span><input class="inp num" data-pv data-money inputmode="numeric" value="${r.v ? fmtN.format(N(r.v)) : ''}" placeholder="0"></div><button type="button" class="btn-icon danger" data-rm aria-label="Hapus baris">${ic('trash2', 'sm')}</button></div>`;
  openForm({ title: nf ? 'Ubah Nafkah ' + bulan(per) : 'Tetapkan Nafkah ' + bulan(per), size: 'lg', rec: nf ? Object.assign({}, nf) : { Periode: per, Tipe: prev ? prev.Tipe : 'Tetap', Nominal: prev ? prev.Nominal : '', Rekening_Sumber: prev ? prev.Rekening_Sumber : '', Rekening_Tujuan: prev ? prev.Rekening_Tujuan : '' },
    fields: [
      { k: 'Periode', l: 'Periode', t: 'month', req: true, col: 6 },
      { k: 'Nominal', l: 'Nominal nafkah', t: 'money', req: true, col: 6 },
      { k: 'Tipe', l: 'Tipe nafkah', t: 'seg', req: true, opts: [['Tetap', 'Tetap — otomatis tiap bulan'], ['Variabel', 'Variabel — ditetapkan manual']] },
      { k: 'Rekening_Sumber', l: 'Dari rekening', t: 'select', col: 6, opts: () => rekOptions(r => r.Pemilik !== (istri && istri.ID)) },
      { k: 'Rekening_Tujuan', l: 'Ke rekening istri', t: 'select', col: 6, opts: () => rekOptions(r => r.Pemilik === (istri && istri.ID)) },
      { k: 'Catatan', l: 'Catatan', t: 'textarea', rows: 2 },
      { k: 'pagu', l: 'Pagu per kategori', t: 'html', html: () => `<div id="paguRows">${rows.map(rowHtml).join('')}</div><button type="button" class="btn btn-ghost btn-sm" id="paguAdd">${ic('plus', 'sm')}Tambah baris</button><div class="small muted mt-8" id="paguSum"></div>` }
    ],
    onChange: (v, form) => { const s = $$('[data-pv]', form).reduce((a, i) => a + N(i.value.replace(/\./g, '')), 0); const el = $('#paguSum', form); if (el) el.innerHTML = `Total pagu <b>${rp(s)}</b> dari nafkah <b>${rp(v.Nominal)}</b>${s > N(v.Nominal) ? ' · <span class="neg">melebihi nominal</span>' : ''}`; },
    onSubmit: (v, f, ov) => {
      const pg = $$('.pg-row', ov).map(r => ({ Kategori: $('[data-pk]', r).value, Pagu: N($('[data-pv]', r).value.replace(/\./g, '')) })).filter(x => x.Pagu > 0);
      if (sumBy(pg, 'Pagu') > N(v.Nominal)) { toast('Total pagu melebihi nominal nafkah.', 'err'); return false; }
      const id = nf ? nf.ID : tmpId();
      act('nafkahTetapkan', Object.assign({}, v, { ID: nf ? nf.ID : '', pagu: pg }), { msg: 'Nafkah ditetapkan',
        apply: () => { upsertLocal('Nafkah', Object.assign({ ID: id, Status: nf ? nf.Status : 'Ditetapkan' }, v, { __p: 1 })); S.data.Nafkah_Pagu = D('Nafkah_Pagu').filter(p => p.Nafkah_ID !== id).concat(pg.map((p, i) => Object.assign({ ID: id + '-' + i, Nafkah_ID: id }, p))); S.periode = v.Periode; },
        done: r => { removeLocal('Nafkah', id); upsertLocal('Nafkah', r.nafkah); S.data.Nafkah_Pagu = D('Nafkah_Pagu').filter(p => p.Nafkah_ID !== id && p.Nafkah_ID !== r.nafkah.ID).concat(r.pagu); rerender(); } });
    },
    after: '' });
  const ov = $('#overlay-root').lastElementChild;
  ov.addEventListener('click', e => { if (e.target.closest('#paguAdd')) { $('#paguRows', ov).insertAdjacentHTML('beforeend', rowHtml({ k: '', v: '' })); } if (e.target.closest('[data-rm]')) { e.target.closest('.pg-row').remove(); } ov.querySelector('form').dispatchEvent(new Event('input')); });
};
ACT.nfTransfer = () => {
  const nf = nafkahOf(S.periode); if (!nf) return;
  const info = nafkahInfo(nf);
  openForm({ title: 'Catat Transfer Nafkah', sub: bulan(nf.Periode), rec: { Tanggal: today(), Nominal: Math.max(0, N(nf.Nominal) - info.ditransfer) || '', Dari_Rekening: nf.Rekening_Sumber, Ke_Rekening: nf.Rekening_Tujuan, Biaya: 0 },
    fields: [{ k: 'Tanggal', l: 'Tanggal transfer', t: 'date', req: true, col: 6 }, { k: 'Nominal', l: 'Nominal', t: 'money', req: true, col: 6 },
      { k: 'Dari_Rekening', l: 'Dari rekening', t: 'select', req: true, col: 6, opts: () => rekOptions() }, { k: 'Ke_Rekening', l: 'Ke rekening', t: 'select', req: true, col: 6, opts: () => rekOptions(), valid: (x, a) => x === a.Dari_Rekening ? 'Rekening tujuan harus berbeda.' : '' },
      { k: 'Biaya', l: 'Biaya transfer', t: 'money', col: 6 }, { k: 'Bukti', l: 'Bukti transfer', t: 'file' }, { k: 'Keterangan', l: 'Keterangan', ph: 'Nafkah ' + bulan(nf.Periode) }],
    onSubmit: (v, file) => {
      const id = tmpId();
      act('nafkahTransfer', Object.assign({ nafkahId: nf.ID, file }, v), { msg: 'Transfer nafkah tercatat · Istri diberi notifikasi',
        apply: () => upsertLocal('Transfer_Rekening', Object.assign({ ID: id, Nafkah_ID: nf.ID, __p: 1 }, v)),
        done: r => { removeLocal('Transfer_Rekening', id); upsertLocal('Transfer_Rekening', r.transfer); upsertLocal('Nafkah', r.nafkah); rerender(); } });
    } });
};
ACT.pengalihan = el => {
  const nf = D('Nafkah').find(n => n.ID === el.dataset.id), info = nafkahInfo(nf);
  if (info.sisa <= 0) { toast('Tidak ada sisa dana untuk dialihkan.', 'warn'); return; }
  openForm({ title: 'Ajukan Pengalihan Sisa Nafkah', sub: `Sisa dana ${rp(info.sisa)} · ${bulan(nf.Periode)}`, rec: { nominal: info.sisa },
    intro: `<div class="callout t-info mb-16">${ic('handshake')}<span class="small">Pengalihan berlaku setelah disetujui Suami dan Istri.</span></div>`,
    fields: [{ k: 'tujuanId', l: 'Tujuan tabungan', t: 'select', req: true, opts: () => D('Tujuan_Keuangan').filter(t => t.Status !== 'Selesai').map(t => [t.ID, t.Nama]) },
      { k: 'nominal', l: 'Nominal', t: 'money', req: true, valid: x => N(x) > info.sisa ? 'Melebihi sisa dana.' : '' }, { k: 'catatan', l: 'Catatan', t: 'textarea', rows: 2 }],
    submit: 'Ajukan',
    onSubmit: v => act('pengalihanAjukan', Object.assign({ nafkahId: nf.ID }, v), { msg: 'Pengajuan dikirim untuk disetujui',
      apply: () => upsertLocal('Nafkah_Pengalihan', { ID: tmpId(), Nafkah_ID: nf.ID, Nominal_Sisa: v.nominal, Tujuan_Tabungan_ID: v.tujuanId, Persetujuan_Suami: isS() ? 'Ya' : 'Menunggu', Persetujuan_Istri: isI() ? 'Ya' : 'Menunggu', Status: 'Menunggu' }) })
  });
};
ACT.paguRevisi = el => {
  const nf = D('Nafkah').find(n => n.ID === el.dataset.id), pagu = D('Nafkah_Pagu').filter(p => p.Nafkah_ID === nf.ID);
  const fields = pagu.map((p, i) => ({ k: 'p' + i, l: p.Kategori, t: 'money', col: 6, def: p.Pagu })).concat([{ k: 'catatan', l: 'Alasan usulan', t: 'textarea', req: true, rows: 2 }]);
  openForm({ title: 'Usul Revisi Pagu', sub: `Nafkah ${rp(nf.Nominal)} · ${bulan(nf.Periode)}`, fields, submit: 'Kirim Usulan',
    onSubmit: v => { const pg = pagu.map((p, i) => ({ Kategori: p.Kategori, Pagu: N(v['p' + i]) })).filter(x => x.Pagu > 0); if (sumBy(pg, 'Pagu') > N(nf.Nominal)) { toast('Total pagu melebihi nominal nafkah.', 'err'); return false; } act('paguRevisiAjukan', { nafkahId: nf.ID, pagu: pg, catatan: v.catatan }, { msg: 'Usulan revisi pagu dikirim ke Suami' }); } });
};
ACT.nfExport = () => { const t = TBL.nfx; if (!t) return; ACT.exportTbl({ dataset: { t: 'nfx', fmt: 'pdf' }, closest: () => null }); };

/* ---------- Anggaran ---------- */
view('anggaran', {
  roles: SI,
  render() {
    const per = S.periode, rows = anggaranRows(per), core = rows.filter(a => a.Kategori !== 'Nafkah');
    const tp = sumBy(core, 'Pagu'), tr = sumBy(core, 'real'), worst = core.find(a => a.status !== 'Aman');
    return `${pageHead('Anggaran Keluarga', `Rencana penggunaan uang sebelum dibelanjakan · ${esc(bulan(per))}`, isS() ? `<button class="btn btn-secondary" data-act="angCopy">${ic('copy', 'sm')}Salin dari Bulan Lalu</button><button class="btn btn-primary" data-act="angAdd">${ic('plus', 'sm')}Tambah Pos Anggaran</button>` : '')}
      <div class="stack">${worst ? `<div class="callout ${worst.tone === 'bad' ? 't-bad' : 't-warn'}">${ic('triangle-alert')}<span>Anggaran <b>${esc(worst.Kategori)}</b> sudah terpakai <b>${Math.round(worst.pct)}%</b> (${rp(worst.real)} dari ${rp(worst.Pagu)}).</span></div>` : ''}
      <div class="kpi-row">${statCard({ label: 'Total Pagu', icon: 'chart-pie', value: rp(tp) })}${statCard({ label: 'Total Realisasi', icon: 'shopping-cart', color: '#4F9AB0', value: rp(tr) })}${statCard({ label: 'Sisa', icon: 'wallet', color: '#E0A43B', value: `<span class="${tp - tr < 0 ? 'neg' : ''}">${rp(tp - tr)}</span>` })}${statCard({ label: '% Terpakai', icon: 'gauge', color: '#9B87D9', value: pct(tr, tp) + '%', foot: progress(pct(tr, tp), { status: pct(tr, tp) >= 100 ? 'bad' : pct(tr, tp) >= 80 ? 'warn' : 'ok' }) })}</div>
      ${rows.length ? `<div class="card" data-export-chart><div class="card-h"><h2>Pagu vs Realisasi per Kategori</h2><div class="row small"><span class="catdot" style="background:#CFE9DB"></span>Pagu<span class="catdot" style="background:#5BB98B;margin-left:8px"></span>Realisasi</div></div>${chBars({ labels: core.map(a => a.Kategori), series: [{ name: 'Pagu', values: core.map(a => a.Pagu), color: '#CFE9DB' }, { name: 'Realisasi', values: core.map(a => a.real), colors: core.map(a => a.tone === 'bad' ? '#E5806A' : a.tone === 'warn' ? '#F3C26B' : '#5BB98B') }], h: 240 })}</div>` : ''}
      <div class="card flat">${table('ang', { rows, title: 'Laporan Realisasi Anggaran', subtitle: bulan(per), search: rows.length > 8, sort: { k: 'pct', d: -1 },
        cols: [{ k: 'Kategori', l: 'Kategori', f: r => `<div class="row">${catTile(r.Kategori, 'Pengeluaran', 'sm')}<b>${esc(r.Kategori)}</b></div>`, x: r => r.Kategori },
          { k: 'Pagu', l: 'Pagu', num: true, f: r => rp(r.Pagu), s: r => N(r.Pagu), x: r => N(r.Pagu) }, { k: 'real', l: 'Realisasi', num: true, f: r => rp(r.real), x: r => r.real },
          { k: 'sisa', l: 'Sisa', num: true, f: r => `<span class="${r.sisa < 0 ? 'neg' : ''}">${rp(r.sisa)}</span>`, x: r => r.sisa },
          { k: 'pct', l: 'Progres', f: r => `<div class="row" style="min-width:160px">${progress(r.pct, { status: r.tone, mark: N(setg('AMBANG_KUNING')) || 80 })}<span class="small num semi">${Math.round(r.pct)}%</span></div>`, x: r => Math.round(r.pct) + '%' },
          { k: 'status', l: 'Status', f: r => pill(r.status, r.tone), x: r => r.status }],
        act: isS() ? r => `<button class="btn-icon" data-act="angEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button>` : null,
        click: isS() ? r => formAnggaran(D('Anggaran').find(a => a.ID === r.ID)) : null,
        foot: rs => `<td>Total</td><td class="num">${rp(sumBy(rs.filter(r => r.Kategori !== 'Nafkah'), 'Pagu'))}</td><td class="num">${rp(sumBy(rs.filter(r => r.Kategori !== 'Nafkah'), 'real'))}</td><td class="num">${rp(sumBy(rs.filter(r => r.Kategori !== 'Nafkah'), 'sisa'))}</td><td colspan="${isS() ? 3 : 2}"></td>`,
        empty: { icon: 'chart-pie', title: `Belum ada anggaran ${bulan(per)}`, text: 'Susun pagu per kategori atau salin dari bulan lalu.', cta: isS() ? `<button class="btn btn-primary btn-sm" data-act="angCopy">Salin dari bulan lalu</button>` : '' } })}</div>
      <p class="small muted">${ic('info', 'sm')} Peringatan kuning pada ${N(setg('AMBANG_KUNING')) || 80}% dan merah pada ${N(setg('AMBANG_MERAH')) || 100}% pagu. Pos “Nafkah” dibandingkan dengan total transfer nafkah.</p></div>`;
  }
});
function formAnggaran(rec) {
  const per = S.periode;
  openForm({ title: rec ? 'Ubah Pos Anggaran' : 'Tambah Pos Anggaran', rec: rec || { Periode: per }, del: rec ? () => removeRec('Anggaran', rec.ID) : null,
    fields: [{ k: 'Periode', l: 'Periode', t: 'month', req: true, col: 6 }, { k: 'Kategori', l: 'Kategori', t: 'select', req: true, col: 6, opts: () => kategoriList('Pengeluaran'), valid: (x, a) => D('Anggaran').some(r => r.Periode === a.Periode && r.Kategori === x && r.ID !== (rec && rec.ID)) ? 'Pos ini sudah ada di periode tersebut.' : '' },
      { k: 'Pagu', l: 'Pagu', t: 'money', req: true }, { k: 'Catatan', l: 'Catatan', t: 'textarea', rows: 2 }],
    onSubmit: v => saveRec('Anggaran', v) });
}
ACT.angAdd = () => formAnggaran();
ACT.angEdit = el => formAnggaran(D('Anggaran').find(a => a.ID === el.dataset.id));
ACT.angCopy = () => {
  const ke = S.periode, dari = addM(ke, -1);
  const src = D('Anggaran').filter(a => a.Periode === dari), ada = D('Anggaran').filter(a => a.Periode === ke).map(a => a.Kategori);
  const baru = src.filter(a => ada.indexOf(a.Kategori) < 0);
  if (!baru.length) { toast(src.length ? 'Semua pos sudah ada di periode ini.' : `Tidak ada anggaran di ${bulan(dari)}.`, 'warn'); return; }
  const ids = baru.map(() => tmpId());
  act('anggaranSalin', { dari, ke }, { msg: `${baru.length} pos anggaran disalin dari ${bulan(dari)}`,
    apply: () => baru.forEach((a, i) => upsertLocal('Anggaran', { ID: ids[i], Periode: ke, Kategori: a.Kategori, Pagu: a.Pagu, Catatan: a.Catatan, __p: 1 })),
    done: r => { ids.forEach(id => removeLocal('Anggaran', id)); r.rows.forEach(x => upsertLocal('Anggaran', x)); rerender(); } });
};

/* ---------- Rekening & Dompet ---------- */
const REK_G = { Bank: 'g-bank', 'E-wallet': 'g-ewallet', Tunai: 'g-tunai', Deposito: 'g-deposito', 'Rekening Investasi': 'g-investasi' };
const REK_I = { Bank: 'landmark', 'E-wallet': 'smartphone', Tunai: 'banknote', Deposito: 'lock', 'Rekening Investasi': 'chart-line' };
view('rekening', {
  roles: ALL,
  render() {
    const sm = saldoMap(), owners = ['KELUARGA'].concat(S.users.map(u => u.ID));
    const groups = owners.map(o => ({ o, list: D('Rekening').filter(r => r.Pemilik === o) })).filter(g => g.list.length);
    const ids = D('Rekening').map(r => r.ID);
    const trf = D('Transfer_Rekening').filter(t => ids.indexOf(t.Dari_Rekening) >= 0 || ids.indexOf(t.Ke_Rekening) >= 0);
    const total = D('Rekening').filter(r => r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0);
    return `${pageHead('Rekening & Dompet', 'Kelola rekening bank, dompet digital, tunai, dan deposito keluarga.', !isA() ? `<button class="btn btn-secondary" data-act="trfAdd">${ic('arrow-left-right', 'sm')}Transfer Antar Rekening</button>${isS() ? `<button class="btn btn-primary" data-act="rekAdd">${ic('plus', 'sm')}Tambah Rekening</button>` : ''}` : '')}
      <div class="stack"><div class="row wrap"><span class="pill t-ok" style="font-size:13px;padding:6px 14px">Total saldo: ${rp(total)}</span><span class="small muted">Saldo dihitung dari saldo awal + pemasukan − pengeluaran ± transfer, piutang, dan jual/beli investasi.</span></div>
      ${groups.length ? groups.map(g => { const u = userOf(g.o); return `<section><div class="row mb-16">${u ? avatar(u) : `<span class="icon-tile">${ic('users')}</span>`}<div class="col"><b>${esc(u ? `${u.Peran} — ${u.Nama}` : 'Keluarga (bersama)')}</b><span class="small muted">${g.list.length} rekening · total ${rp(g.list.filter(r => r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0))}</span></div></div>
        <div class="auto-grid lg">${g.list.map(r => `<div class="bank-card ${REK_G[r.Jenis] || 'g-bank'} ${r.Aktif === 'Tidak' ? 'off' : ''}" ${isS() || r.Pemilik === S.user.ID ? `data-act="rekEdit" data-id="${r.ID}" role="button" tabindex="0" style="cursor:pointer"` : ''}>
          <div class="row between" style="position:relative;z-index:1"><span class="type">${esc(r.Jenis)}</span>${ic(REK_I[r.Jenis] || 'wallet', 'lg')}</div>
          <div style="position:relative;z-index:1"><div class="nm">${esc(r.Nama)}</div><div class="no">•••• ${esc(r.Digit_Akhir || '----')}</div></div>
          <div class="row between" style="position:relative;z-index:1;align-items:flex-end"><div><div class="xs" style="opacity:.85">Saldo tersedia</div><div class="bal">${rp(sm[r.ID] || 0)}</div></div>${!isA() && (isS() || r.Pemilik === S.user.ID) ? `<button class="btn" data-act="rekRecon" data-id="${r.ID}">Rekonsiliasi</button>` : ''}</div></div>`).join('')}</div></section>`; }).join('')
        : `<div class="card">${emptyState({ icon: 'wallet', title: 'Belum ada rekening', text: 'Tambahkan rekening bank, e-wallet, atau dompet tunai.', cta: isS() ? `<button class="btn btn-primary btn-sm" data-act="rekAdd">Tambah rekening</button>` : '' })}</div>`}
      ${!isA() ? `<div class="card flat"><div class="card-h"><div><h2>Riwayat Transfer Antar Rekening</h2><div class="sub">Perpindahan dana internal keluarga</div></div></div>${table('trf', { rows: trf, title: 'Riwayat Transfer Antar Rekening', sort: { k: 'Tanggal', d: -1 }, ph: 'Cari transfer…', text: r => [rekName(r.Dari_Rekening), rekName(r.Ke_Rekening), r.Keterangan].join(' '),
        cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), x: r => r.Tanggal }, { k: 'Dari_Rekening', l: 'Dari', f: r => esc(rekName(r.Dari_Rekening)), x: r => rekName(r.Dari_Rekening) }, { k: 'Ke_Rekening', l: 'Ke', f: r => esc(rekName(r.Ke_Rekening)), x: r => rekName(r.Ke_Rekening) },
          { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b class="pos">${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }, { k: 'Biaya', l: 'Biaya', num: true, f: r => rp(r.Biaya), hideSm: true, x: r => N(r.Biaya) },
          { k: 'Keterangan', l: 'Keterangan', f: r => `${esc(r.Keterangan || '—')}${r.Nafkah_ID ? ' ' + pill('Nafkah', 'ok') : ''}`, hideSm: true }],
        act: r => !r.Nafkah_ID && (isS() || r.Dibuat_Oleh === S.user.ID) ? `<button class="btn-icon danger" data-act="trfDel" data-id="${r.ID}" aria-label="Hapus">${ic('trash2', 'sm')}</button>` : '',
        empty: { icon: 'arrow-left-right', title: 'Belum ada transfer' } })}</div>` : ''}</div>`;
  }
});
function formRekening(rec) {
  openForm({ title: rec ? 'Ubah Rekening' : 'Tambah Rekening', rec, del: rec && isS() ? () => removeRec('Rekening', rec.ID, { text: 'Rekening yang sudah dipakai transaksi tidak dapat dihapus; nonaktifkan saja.' }) : null,
    intro: `<div class="callout t-info mb-16">${ic('shield-check')}<span class="small">Demi keamanan, hanya 4 digit terakhir nomor rekening yang disimpan. Jangan pernah memasukkan PIN atau password rekening bank.</span></div>`,
    fields: [{ k: 'Nama', l: 'Nama rekening', req: true, ph: 'mis. BCA Tahapan', col: 6 }, { k: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, opts: ['Bank', 'E-wallet', 'Tunai', 'Deposito', 'Rekening Investasi'] },
      { k: 'Bank', l: 'Bank / penyedia', col: 6, ph: 'mis. BCA, GoPay' }, { k: 'Digit_Akhir', l: '4 digit terakhir', col: 6, max: 4, valid: x => x && !/^\d{4}$/.test(x) ? 'Isi tepat 4 digit angka.' : '' },
      { k: 'Pemilik', l: 'Pemilik', t: 'select', req: true, col: 6, opts: () => memberOptions(true), def: () => S.user.ID }, { k: 'Saldo_Awal', l: 'Saldo awal', t: 'money', col: 6, help: 'Saldo saat mulai dicatat di SAKUKU.', allowZero: true },
      { k: 'Aktif', l: 'Status', t: 'toggle', on: 'Rekening aktif', def: 'Ya' }, { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    onSubmit: v => saveRec('Rekening', v) });
}
ACT.rekAdd = () => formRekening();
ACT.rekEdit = (el, e) => { if (e.target.closest('[data-act="rekRecon"]')) return; formRekening(rekOf(el.dataset.id)); };
ACT.rekRecon = (el, e) => {
  e.stopPropagation();
  const r = rekOf(el.dataset.id), app = Math.round(saldoMap()[r.ID] || 0);
  openForm({ title: 'Rekonsiliasi Saldo', sub: esc(rekName(r.ID)), submit: 'Catat Penyesuaian', rec: { app: rp(app) },
    fields: [{ k: 'app', l: 'Saldo di aplikasi', t: 'readonly', f: () => `<b class="num">${rp(app)}</b>` }, { k: 'aktual', l: 'Saldo aktual (sesuai rekening/buku tabungan)', t: 'money', req: true, allowZero: true },
      { k: 'selisih', l: 'Selisih', t: 'readonly', f: v => { const s = N(v.aktual) - app; return v.aktual === '' ? '<span class="muted">—</span>' : `<b class="num ${s ? (s > 0 ? 'pos' : 'neg') : ''}">${rp(s, true)}</b>${s === 0 ? ' ' + pill('Cocok', 'ok') : ''}`; } },
      { k: 'alasan', l: 'Alasan penyesuaian', t: 'textarea', rows: 2, ph: 'mis. bunga, biaya admin, transaksi lupa dicatat', valid: (x, a) => N(a.aktual) !== app && !x ? 'Isi alasan karena ada selisih.' : '' }],
    onSubmit: v => act('rekonsiliasi', { rekeningId: r.ID, saldoAktual: v.aktual, alasan: v.alasan }, { msg: N(v.aktual) === app ? 'Saldo cocok · rekonsiliasi tercatat' : 'Penyesuaian saldo tercatat',
      apply: () => { const s = N(v.aktual) - app; if (s) upsertLocal(s > 0 ? 'Pemasukan' : 'Pengeluaran', { ID: tmpId(), Tanggal: today(), Kategori: 'Penyesuaian Saldo', Rekening: r.ID, Nominal: Math.abs(s), Keterangan: 'Rekonsiliasi: ' + v.alasan, __p: 1 }); } }) });
};
ACT.trfAdd = () => openForm({ title: 'Transfer Antar Rekening', rec: { Tanggal: today(), Biaya: 0 },
  fields: [{ k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 }, { k: 'Nominal', l: 'Nominal', t: 'money', req: true, col: 6 },
    { k: 'Dari_Rekening', l: 'Dari rekening', t: 'select', req: true, col: 6, opts: () => rekOptions(r => isS() || r.Pemilik === S.user.ID) }, { k: 'Ke_Rekening', l: 'Ke rekening', t: 'select', req: true, col: 6, opts: () => rekOptions(r => isS() || r.Pemilik === S.user.ID), valid: (x, a) => x === a.Dari_Rekening ? 'Harus berbeda dari rekening asal.' : '' },
    { k: 'Biaya', l: 'Biaya transfer', t: 'money', col: 6, allowZero: true }, { k: 'Keterangan', l: 'Keterangan', col: 6 }],
  onSubmit: v => saveRec('Transfer_Rekening', v, { msg: 'Transfer tercatat' }) });
ACT.trfDel = el => removeRec('Transfer_Rekening', el.dataset.id);

/* ==========================================================================
 * TAMPILAN: TABUNGAN, INVESTASI, ASET (+FORM), UTANG & PIUTANG, UANG JAJAN
 * ========================================================================== */
const TJ_ICON = { 'Dana Darurat': 'umbrella', Pendidikan: 'graduation-cap', Rumah: 'house', Renovasi: 'building', Ibadah: 'moon', Pensiun: 'briefcase', Liburan: 'plane', Lainnya: 'target' };
const TJ_COLOR = { 'Dana Darurat': '#4F9AB0', Pendidikan: '#9B87D9', Rumah: '#5BB98B', Renovasi: '#C98A5A', Ibadah: '#2E7D57', Pensiun: '#E0A43B', Liburan: '#58C2B0', Lainnya: '#E06C8B' };
function tujuanInfo(t) {
  const st = D('Setoran_Tujuan').filter(s => s.Tujuan_ID === t.ID).sort((a, b) => a.Tanggal < b.Tanggal ? -1 : 1);
  const saved = sumBy(st, 'Nominal'), sisa = Math.max(0, N(t.Target) - saved);
  const last3 = lastMonths(today().slice(0, 7), 3);
  const avg = sumBy(st.filter(s => last3.indexOf(ymOf(s.Tanggal)) >= 0), 'Nominal') / 3;
  const months = sisa <= 0 ? 0 : avg > 0 ? Math.ceil(sisa / avg) : null;
  return { st, saved, sisa, p: pct(saved, t.Target), avg, eta: months === null ? null : addM(today().slice(0, 7), months) };
}
view('tabungan', {
  roles: ALL,
  get kid() { return isA(); },
  render() {
    const list = D('Tujuan_Keuangan').filter(t => !isA() || t.Pemilik === S.user.ID);
    const sel = list.find(t => t.ID === S.ui.tab.tjSel) || list[0];
    const total = sumBy(D('Setoran_Tujuan').filter(s => list.some(t => t.ID === s.Tujuan_ID)), 'Nominal');
    return `${pageHead(isA() ? 'Tabunganku' : 'Tabungan & Tujuan Keuangan', isA() ? 'Celengan impianmu. Sisihkan uang jajan sedikit demi sedikit!' : 'Dana darurat, pendidikan anak, rumah, ibadah, pensiun, dan tujuan keluarga lainnya.', `<button class="btn btn-primary" data-act="tujuanBaru">${ic('plus', 'sm')}Tujuan Baru</button>`)}
      <div class="stack">${!isA() ? `<div class="row wrap"><span class="pill t-ok" style="font-size:13px;padding:6px 14px">Total terkumpul: ${rp(total)}</span><span class="pill t-draft">${list.length} tujuan</span></div>` : ''}
      ${list.length ? `<div class="auto-grid lg">${list.map(t => { const i = tujuanInfo(t), col = TJ_COLOR[t.Jenis] || '#5BB98B'; return `<div class="card goal-card hover ${sel && sel.ID === t.ID ? '' : ''}" data-act="tjSel" data-id="${t.ID}" role="button" tabindex="0" style="${sel && sel.ID === t.ID ? 'box-shadow:inset 0 0 0 2px var(--brand),var(--shadow)' : ''}">
          <div class="row between"><span class="icon-tile lg" style="background:${tint(col, 18)};color:${deep(col)}">${ic(TJ_ICON[t.Jenis] || 'target', 'lg')}</span>${ring(i.p, { size: 76, color: i.p >= 100 ? '#5BB98B' : col })}</div>
          <div class="mt-12"><h3>${esc(t.Nama)}</h3><div class="row small muted" style="gap:6px;margin-top:4px">${avatar(userOf(t.Pemilik), 'sm')}${esc(uName(t.Pemilik))}${t.Tenggat ? ' · tenggat ' + tgl(t.Tenggat) : ''}</div></div>
          <div class="kv mt-12"><dt>Target</dt><dd class="num">${rp(t.Target)}</dd><dt>Terkumpul</dt><dd class="num pos">${rp(i.saved)}</dd></div>
          <div class="mt-12">${progress(i.p, { color: col })}</div>
          <div class="row between mt-12"><span class="xs muted">${i.p >= 100 ? '🎉 Target tercapai' : i.eta ? 'Estimasi tercapai: ' + esc(bulan(i.eta)) : 'Belum ada setoran rutin'}</span><button class="btn btn-secondary btn-sm" data-act="setor" data-id="${t.ID}">${ic('plus', 'sm')}Setor</button></div></div>`; }).join('')}</div>` :
        `<div class="card">${emptyState({ icon: 'piggy-bank', title: 'Belum ada tujuan keuangan', text: 'Buat tujuan seperti dana darurat, pendidikan anak, atau liburan keluarga.', cta: `<button class="btn btn-primary btn-sm" data-act="tujuanBaru">Buat tujuan</button>` })}</div>`}
      ${sel ? tujuanDetail(sel) : ''}</div>`;
  }
});
function tujuanDetail(t) {
  const i = tujuanInfo(t);
  let acc = 0; const pts = i.st.map(s => { acc += N(s.Nominal); return { d: s.Tanggal, v: acc }; });
  const canEdit = isS() || t.Pemilik === S.user.ID;
  return `<div class="grid"><div class="c-7 card"><div class="card-h"><div><h2>Akumulasi — ${esc(t.Nama)}</h2><div class="sub">${i.p}% dari target ${rp(t.Target)} · rata-rata setoran ${rp(i.avg)}/bulan</div></div>${canEdit ? `<button class="btn btn-ghost btn-sm" data-act="tjEdit" data-id="${t.ID}">${ic('pencil', 'sm')}Ubah</button>` : ''}</div>
      ${pts.length > 1 ? chArea({ labels: pts.map(p => tgl(p.d).slice(3)), tipLabels: pts.map(p => tgl(p.d)), series: [{ name: 'Terkumpul', values: pts.map(p => p.v), color: TJ_COLOR[t.Jenis] || '#5BB98B' }], h: 220, maxLabels: 6 }) : emptyState({ icon: 'chart-line', title: 'Grafik muncul setelah dua setoran' })}</div>
    <div class="c-5 card flat"><div class="card-h"><h2>Riwayat Setoran</h2></div>${table('tj', { rows: i.st.slice().reverse(), title: 'Riwayat Setoran ' + t.Nama, search: false, export: !isA(), pageSize: 8,
      cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), x: r => r.Tanggal }, { k: 'Sumber', l: 'Sumber', f: r => `<span class="small">${esc(r.Sumber || '—')}</span>` }, { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b class="pos">${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
      act: r => canEdit ? `<button class="btn-icon danger" data-act="setorDel" data-id="${r.ID}" aria-label="Hapus">${ic('trash2', 'sm')}</button>` : '', empty: { icon: 'piggy-bank', title: 'Belum ada setoran' } })}</div></div>`;
}
ACT.tjSel = (el, e) => { if (e.target.closest('[data-act="setor"]')) return; S.ui.tab.tjSel = el.dataset.id; rerender(); };
function formTujuan(rec) {
  openForm({ title: rec ? 'Ubah Tujuan' : 'Tujuan Keuangan Baru', rec: rec || { Pemilik: S.user.ID, Jenis: isA() ? 'Lainnya' : 'Dana Darurat' }, del: rec ? () => removeRec('Tujuan_Keuangan', rec.ID, { text: 'Seluruh riwayat setoran tujuan ini ikut terhapus.' }) : null,
    fields: [{ k: 'Nama', l: 'Nama tujuan', req: true, ph: isA() ? 'mis. Sepeda baru' : 'mis. Dana pendidikan Kakak' }, { k: 'Jenis', l: 'Jenis', t: 'select', col: 6, noEmpty: true, opts: Object.keys(TJ_ICON).map(k => [k, k === 'Rumah' ? 'Membeli Rumah' : k]), show: () => !isA() },
      { k: 'Target', l: 'Target dana', t: 'money', req: true, col: 6 }, { k: 'Tenggat', l: 'Tenggat', t: 'date', col: 6 },
      { k: 'Pemilik', l: 'Pemilik / pengelola', t: 'select', col: 6, noEmpty: true, opts: () => isS() ? memberOptions(false) : isI() ? S.users.filter(u => u.Peran !== 'Suami' && u.Status === 'Aktif').map(u => [u.ID, u.Nama]) : [[S.user.ID, S.user.Nama]], show: () => !isA() },
      { k: 'Status', l: 'Status', t: 'select', col: 6, noEmpty: true, opts: ['Aktif', 'Selesai'], show: () => !!rec }],
    onSubmit: v => { if (isA()) { v.Pemilik = S.user.ID; v.Jenis = 'Lainnya'; } saveRec('Tujuan_Keuangan', v); } });
}
ACT.tujuanBaru = () => formTujuan();
ACT.tjEdit = el => formTujuan(D('Tujuan_Keuangan').find(t => t.ID === el.dataset.id));
ACT.setor = el => {
  const t = D('Tujuan_Keuangan').find(x => x.ID === el.dataset.id), i = tujuanInfo(t);
  openForm({ title: isA() ? 'Isi Celengan' : 'Setor ke Tujuan', sub: `${esc(t.Nama)} · kurang ${rp(i.sisa)}`, rec: { Tanggal: today(), Sumber: isA() ? 'Uang Jajan' : 'Kas Keluarga' }, submit: 'Setor',
    fields: [{ k: 'Nominal', l: 'Nominal', t: 'money', req: true, col: 6 }, { k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 },
      { k: 'Sumber', l: 'Sumber dana', t: 'select', noEmpty: true, opts: isA() ? ['Uang Jajan', 'Hadiah', 'Lainnya'] : ['Kas Keluarga', 'Penghasilan Istri', 'Sisa Nafkah', 'Bonus/THR', 'Lainnya'] }, { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    onSubmit: v => saveRec('Setoran_Tujuan', Object.assign({ Tujuan_ID: t.ID }, v), { msg: isA() ? 'Celengan bertambah! 🎉' : 'Setoran tercatat' }) });
};
ACT.setorDel = el => removeRec('Setoran_Tujuan', el.dataset.id);

/* ---------- Investasi ---------- */
const INSTR = ['Emas', 'Deposito', 'Saham', 'Reksa Dana', 'Obligasi', 'Properti'];
const INSTR_ICON = { Emas: 'gem', Deposito: 'landmark', Saham: 'chart-line', 'Reksa Dana': 'chart-pie', Obligasi: 'file-text', Properti: 'building2' };
const INSTR_SAT = { Emas: 'gram', Deposito: 'bilyet', Saham: 'lembar', 'Reksa Dana': 'unit', Obligasi: 'unit', Properti: 'unit' };
view('investasi', {
  roles: SI,
  render() {
    const t = tabOf('inv', 'Semua'), all = D('Investasi');
    const rows = all.filter(r => t === 'Semua' || r.Instrumen === t);
    const act = rows.filter(r => r.Status !== 'Ditutup');
    const cost = sumBy(act, 'Nilai_Perolehan'), val = sumBy(act, 'Nilai_Terkini'), gl = val - cost;
    const snaps = D('Snapshot_Kekayaan').slice().sort((a, b) => a.Periode < b.Periode ? -1 : 1).slice(-11);
    const comp = INSTR.map((k, i) => ({ label: k, value: sumBy(all.filter(r => r.Instrumen === k && r.Status !== 'Ditutup'), 'Nilai_Terkini'), color: PAL[i] })).filter(x => x.value > 0);
    return `${pageHead('Investasi', 'Emas, deposito, saham, reksa dana, obligasi, dan properti investasi keluarga.', `<button class="btn btn-secondary" data-act="invAi">${ic('sparkles', 'sm')}Tanya AI Harga</button><button class="btn btn-primary" data-act="invAdd">${ic('plus', 'sm')}Tambah Investasi</button>`)}
      <div class="stack"><div style="overflow-x:auto">${tabs('inv', [['Semua', 'Semua', 'layers']].concat(INSTR.map(k => [k, k, INSTR_ICON[k]])))}</div>
      <div class="kpi-row">${statCard({ label: 'Nilai Perolehan', icon: 'coins', value: rp(cost) })}${statCard({ label: 'Nilai Terkini', icon: 'chart-line', color: '#E0A43B', value: rp(val) })}${statCard({ label: 'Untung / Rugi', icon: gl >= 0 ? 'trending-up' : 'trending-down', color: gl >= 0 ? '#5BB98B' : '#E5806A', value: `<span class="${gl >= 0 ? 'pos' : 'neg'}">${rp(gl, true)}</span>` })}${statCard({ label: 'Imbal Hasil', icon: 'percent', color: '#9B87D9', value: `<span class="${gl >= 0 ? 'pos' : 'neg'}">${cost ? (gl >= 0 ? '+' : '') + fmtD.format(Math.round(gl / cost * 1000) / 10) + '%' : '—'}</span>` })}</div>
      ${isS() && t === 'Semua' ? `<div class="grid"><div class="c-7 card"><div class="card-h"><h2>Pertumbuhan Nilai Investasi</h2></div>${chArea({ labels: snaps.map(s => bulanS(s.Periode)).concat([bulanS(today())]), tipLabels: snaps.map(s => bulan(s.Periode)).concat(['Saat ini']), series: [{ name: 'Nilai investasi', values: snaps.map(s => s.Total_Investasi).concat([val]), color: '#E0A43B' }], h: 220, zero: false })}</div>
        <div class="c-5 card"><div class="card-h"><h2>Komposisi per Instrumen</h2></div>${comp.length ? chDonut({ items: comp, size: 180 }) + legend(comp) : emptyState({ icon: 'chart-pie', title: 'Belum ada investasi' })}</div></div>` : ''}
      <div class="card flat">${table('inv', { rows, title: 'Laporan Investasi', subtitle: t, ph: 'Cari nama, emiten, bank…', sort: { k: 'Nilai_Terkini', d: -1 }, text: r => [r.Instrumen, r.Nama, r.Bank_Penerbit, uName(r.Pengelola)].join(' '),
        cols: [{ k: 'Instrumen', l: 'Instrumen', f: r => `<span class="cat-pill t-draft">${ic(INSTR_ICON[r.Instrumen] || 'coins')}${esc(r.Instrumen)}</span>`, x: r => r.Instrumen },
          { k: 'Nama', l: 'Nama / Emiten', f: r => `<b>${esc(r.Nama)}</b><div class="xs muted">${esc(r.Bank_Penerbit || '')}${r.Jatuh_Tempo ? ' · JT ' + tgl(r.Jatuh_Tempo) : ''}</div>`, x: r => r.Nama },
          { k: 'Pengelola', l: 'Pengelola', f: r => esc(uName(r.Pengelola)), hideSm: true, x: r => uName(r.Pengelola) },
          { k: 'Jumlah', l: 'Jumlah', num: true, f: r => `${fmtD.format(N(r.Jumlah))} <span class="xs muted">${esc(r.Satuan || '')}</span>`, s: r => N(r.Jumlah), hideSm: true, x: r => N(r.Jumlah) },
          { k: 'Nilai_Perolehan', l: 'Perolehan', num: true, f: r => rp(r.Nilai_Perolehan), s: r => N(r.Nilai_Perolehan), x: r => N(r.Nilai_Perolehan) },
          { k: 'Nilai_Terkini', l: 'Nilai Terkini', num: true, f: r => `<b>${rp(r.Nilai_Terkini)}</b>`, s: r => N(r.Nilai_Terkini), x: r => N(r.Nilai_Terkini) },
          { k: 'gl', l: 'Untung/Rugi', num: true, f: r => { const g = N(r.Nilai_Terkini) - N(r.Nilai_Perolehan); return `<span class="${g >= 0 ? 'pos' : 'neg'} semi">${rp(g, true)}</span><div class="xs muted">${N(r.Nilai_Perolehan) ? fmtD.format(Math.round(g / N(r.Nilai_Perolehan) * 1000) / 10) + '%' : ''}</div>`; }, s: r => N(r.Nilai_Terkini) - N(r.Nilai_Perolehan), x: r => N(r.Nilai_Terkini) - N(r.Nilai_Perolehan) },
          { k: 'Status', l: 'Status', f: r => statusPill(r.Status || 'Aktif'), hideSm: true, x: r => r.Status }],
        act: r => `<button class="btn-icon" data-act="invDetail" data-id="${r.ID}" aria-label="Detail" data-tip="Transaksi & detail">${ic('history', 'sm')}</button><button class="btn-icon" data-act="invEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button>`,
        click: r => invDetail(r),
        foot: rs => `<td colspan="4">Total</td><td class="num">${rp(sumBy(rs, 'Nilai_Perolehan'))}</td><td class="num">${rp(sumBy(rs, 'Nilai_Terkini'))}</td><td class="num">${rp(sumBy(rs, 'Nilai_Terkini') - sumBy(rs, 'Nilai_Perolehan'), true)}</td><td colspan="2"></td>`,
        empty: { icon: 'chart-line', title: 'Belum ada investasi', cta: `<button class="btn btn-primary btn-sm" data-act="invAdd">Tambah investasi</button>` } })}</div>
      <p class="small muted">${ic('info', 'sm')} Nilai terkini diperbarui manual. Catat deposito cukup di salah satu tempat (Investasi atau Rekening jenis Deposito) agar tidak terhitung ganda.</p></div>`;
  }
});
function formInvestasi(rec) {
  const ins = v => v.Instrumen;
  openForm({ title: rec ? 'Ubah Investasi' : 'Tambah Investasi', rec: rec || { Instrumen: S.ui.tab.inv && S.ui.tab.inv !== 'Semua' ? S.ui.tab.inv : 'Emas', Pengelola: S.user.ID, Tgl_Perolehan: today() }, size: 'lg',
    del: rec && isS() ? () => removeRec('Investasi', rec.ID, { text: 'Seluruh riwayat transaksi investasi ini ikut terhapus.' }) : null,
    fields: [{ k: 'Instrumen', l: 'Instrumen', t: 'select', req: true, col: 6, noEmpty: true, opts: INSTR },
      { k: 'Nama', l: 'Nama / emiten / seri', req: true, col: 6, ph: 'mis. Logam Mulia Antam, BBRI, SBR013' },
      { k: 'Bank_Penerbit', l: 'Bank / penerbit / platform', col: 6 },
      { k: 'Pengelola', l: 'Pengelola', t: 'select', col: 6, noEmpty: true, opts: () => isS() ? memberOptions(false) : [[S.user.ID, S.user.Nama]] },
      { k: 'Jumlah', l: 'Jumlah', t: 'number', col: 4, suf: '', step: 'any', show: v => ins(v) !== 'Properti' },
      { k: 'Satuan', l: 'Satuan', col: 4, def: () => 'gram', show: v => ins(v) !== 'Properti', ph: 'gram / lembar / unit' },
      { k: 'Harga_Perolehan', l: 'Harga per satuan', t: 'money', col: 4, show: v => ['Emas', 'Saham', 'Reksa Dana'].indexOf(ins(v)) >= 0, help: 'Emas: per gram · Saham: per lembar · Reksa dana: NAB/unit' },
      { k: 'Nilai_Perolehan', l: 'Nilai perolehan (total)', t: 'money', req: true, col: 6 },
      { k: 'Nilai_Terkini', l: 'Nilai terkini (estimasi)', t: 'money', req: true, col: 6 },
      { k: 'Tgl_Perolehan', l: 'Tanggal perolehan', t: 'date', col: 6 },
      { k: 'Jatuh_Tempo', l: 'Jatuh tempo', t: 'date', col: 6, show: v => ['Deposito', 'Obligasi'].indexOf(ins(v)) >= 0 },
      { k: 'Bunga_Kupon', l: 'Bunga / kupon', col: 6, ph: 'mis. 4,25%', show: v => ['Deposito', 'Obligasi'].indexOf(ins(v)) >= 0 },
      { k: 'Keterangan', l: 'Keterangan / lokasi', t: 'textarea', rows: 2 }],
    onChange: (v, form) => { const s = form.querySelector('#f_Satuan'); if (s && !s.dataset.touched && INSTR_SAT[v.Instrumen]) s.value = INSTR_SAT[v.Instrumen]; },
    onSubmit: v => { if (!rec && v.Jumlah && v.Harga_Perolehan && !v.Nilai_Perolehan) v.Nilai_Perolehan = v.Jumlah * v.Harga_Perolehan; v.Tgl_Nilai = today(); v.Atas_Nama = v.Pengelola; saveRec('Investasi', v); } });
}
ACT.invAdd = () => formInvestasi();
ACT.invEdit = el => formInvestasi(D('Investasi').find(r => r.ID === el.dataset.id));
ACT.invDetail = el => invDetail(D('Investasi').find(r => r.ID === el.dataset.id));
function invDetail(inv) {
  const trx = D('Investasi_Transaksi').filter(t => t.Investasi_ID === inv.ID).sort((a, b) => a.Tanggal < b.Tanggal ? 1 : -1);
  const g = N(inv.Nilai_Terkini) - N(inv.Nilai_Perolehan);
  const ov = modal({ title: inv.Nama, sub: `${esc(inv.Instrumen)} · ${esc(inv.Bank_Penerbit || '')}`, size: 'lg',
    body: `<div class="kpi-row">${statCard({ label: 'Jumlah', value: `${fmtD.format(N(inv.Jumlah))} <span class="small muted">${esc(inv.Satuan || '')}</span>` })}${statCard({ label: 'Perolehan', value: rpk(inv.Nilai_Perolehan) })}${statCard({ label: 'Terkini', value: rpk(inv.Nilai_Terkini) })}${statCard({ label: 'Untung/Rugi', value: `<span class="${g >= 0 ? 'pos' : 'neg'}">${rpk(g)}</span>` })}</div>
      <h3 class="mt-24 mb-8">Riwayat Transaksi</h3>${trx.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Tanggal</th><th>Jenis</th><th class="num">Jumlah</th><th class="num">Nominal</th></tr></thead><tbody>${trx.map(t => `<tr><td>${tgl(t.Tanggal)}</td><td>${pill(t.Jenis, t.Jenis === 'Jual' ? 'warn' : t.Jenis === 'Beli' ? 'info' : 'ok')}</td><td class="num">${t.Jumlah ? fmtD.format(N(t.Jumlah)) : '—'}</td><td class="num">${rp(t.Nominal)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Belum ada transaksi.</p>'}`,
    foot: `<button class="btn btn-secondary" data-close>Tutup</button><button class="btn btn-secondary" data-upd>${ic('refresh-cw', 'sm')}Perbarui Nilai</button><button class="btn btn-primary" data-trx>${ic('plus', 'sm')}Transaksi</button>` });
  $('[data-upd]', ov).onclick = () => { ov.close(); openForm({ title: 'Perbarui Nilai Terkini', sub: esc(inv.Nama), rec: { Nilai_Terkini: inv.Nilai_Terkini }, fields: [{ k: 'Nilai_Terkini', l: 'Nilai terkini', t: 'money', req: true }], onSubmit: v => saveRec('Investasi', { ID: inv.ID, Nilai_Terkini: v.Nilai_Terkini, Tgl_Nilai: today() }, { msg: 'Nilai investasi diperbarui' }) }); };
  $('[data-trx]', ov).onclick = () => { ov.close(); openForm({ title: 'Transaksi Investasi', sub: esc(inv.Nama), rec: { tanggal: today(), jenis: 'Beli' },
    fields: [{ k: 'jenis', l: 'Jenis', t: 'seg', req: true, opts: ['Beli', 'Jual', 'Dividen', 'Bunga'] }, { k: 'tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 },
      { k: 'jumlah', l: 'Jumlah (' + (inv.Satuan || 'unit') + ')', t: 'number', col: 6, show: v => v.jenis === 'Beli' || v.jenis === 'Jual', valid: (x, a) => a.jenis !== 'Jual' ? '' : N(x) > N(inv.Jumlah) ? 'Melebihi kepemilikan.' : N(inv.Jumlah) > 0 && N(x) <= 0 ? 'Isi jumlah yang dijual.' : '' },
      { k: 'nominal', l: 'Nominal total', t: 'money', req: true, col: 6 }, { k: 'rekening', l: 'Rekening', t: 'select', col: 6, opts: () => rekOptions(), help: 'Beli mengurangi saldo rekening; Jual, Dividen, dan Bunga menambahnya.', valid: (x, a) => !x && (a.jenis === 'Beli' || a.jenis === 'Jual') ? 'Pilih rekening.' : '' }, { k: 'keterangan', l: 'Keterangan' }],
    onSubmit: v => act('invTransaksi', Object.assign({ investasiId: inv.ID }, v), { msg: 'Transaksi investasi tercatat',
      apply: () => { upsertLocal('Investasi_Transaksi', { ID: tmpId(), Investasi_ID: inv.ID, Tanggal: v.tanggal, Jenis: v.jenis, Jumlah: v.jumlah, Nominal: v.nominal, Rekening: v.rekening, __p: 1 }); if (v.jenis === 'Beli') upsertLocal('Investasi', { ID: inv.ID, Jumlah: N(inv.Jumlah) + N(v.jumlah), Nilai_Perolehan: N(inv.Nilai_Perolehan) + N(v.nominal), Nilai_Terkini: N(inv.Nilai_Terkini) + N(v.nominal) }); if (v.jenis === 'Jual') { const f = N(inv.Jumlah) ? 1 - N(v.jumlah) / N(inv.Jumlah) : 0; upsertLocal('Investasi', { ID: inv.ID, Jumlah: N(inv.Jumlah) - N(v.jumlah), Nilai_Perolehan: Math.round(N(inv.Nilai_Perolehan) * f), Nilai_Terkini: Math.round(N(inv.Nilai_Terkini) * f) }); } },
      done: r => { upsertLocal('Investasi', r.investasi); rerender(); } }) }); };
}

/* ---------- Aset & Kekayaan ---------- */
view('aset', {
  roles: SI,
  render() {
    const g = S.ui.tab.asetG || '', rows = D('Aset').filter(a => !g || a.Kelompok_LHKPN === g);
    const aktif = D('Aset').filter(a => a.Status === 'Aktif'), inc = aktif.filter(a => asetKelengkapan(a).pct < 100);
    return `${pageHead('Aset & Kekayaan', isI() ? 'Aset atas nama Anda. Aset baru atau perubahan dikirim ke Suami untuk disetujui.' : 'Inventaris tanah, bangunan, kendaraan, harta bergerak, dan harta lainnya — siap untuk LHKPN.', `${isS() ? `<button class="btn btn-secondary" data-go="lhkpn">${ic('file-text', 'sm')}Persiapan LHKPN</button>` : ''}<button class="btn btn-primary" data-go="aset-form">${ic('plus', 'sm')}${isI() ? 'Ajukan Aset' : 'Tambah Aset'}</button>`)}
      <div class="stack"><div class="auto-grid">${LHKPN_GROUPS.map(k => { const l = aktif.filter(a => a.Kelompok_LHKPN === k); return `<div class="card tight hover" data-act="asetG" data-v="${esc(k)}" role="button" tabindex="0" style="${g === k ? 'box-shadow:inset 0 0 0 2px var(--brand),var(--shadow)' : ''}"><div class="row between"><span class="icon-tile" style="background:${tint(GROUP_COLOR[k], 18)};color:${deep(GROUP_COLOR[k])}">${ic(GROUP_ICON[k])}</span><span class="pill t-draft">${l.length} item</span></div><div class="semi small mt-12">${esc(k)}</div><div class="bold num" style="font-size:18px">${rpk(sumBy(l, 'Nilai_Estimasi'))}</div></div>`; }).join('')}</div>
      ${inc.length ? `<div class="callout t-warn" style="align-items:center">${ic('triangle-alert')}<span class="grow"><b>${inc.length} aset</b> belum lengkap datanya (dokumen bukti, nomor sertifikat, atau nomor polisi).</span><button class="btn btn-secondary btn-sm" data-act="asetIncomplete">Lengkapi sekarang</button></div>` : ''}
      ${g ? `<div class="row"><span class="pill t-ok">Filter: ${esc(g)}</span><button class="link small" data-act="asetG" data-v="">Hapus filter</button></div>` : ''}
      <div class="card flat">${table('aset', { rows, title: 'Laporan Aset Keluarga', subtitle: g || 'Semua kelompok', ph: 'Cari nama aset, lokasi…', sort: { k: 'Nilai_Estimasi', d: -1 }, text: r => [r.Nama, r.Jenis, r.Lokasi, r.Kelompok_LHKPN, uName(r.Atas_Nama), r.No_Sertifikat, r.No_Polisi].join(' '),
        filters: [{ k: 'Atas_Nama', l: 'Atas nama', opts: S.users.map(u => [u.ID, u.Nama]) }, { k: 'Status', l: 'Status', opts: ['Aktif', 'Menunggu', 'Dilepas', 'Ditolak'] }],
        cols: [{ k: 'Nama', l: 'Nama Aset', f: r => `<div class="row">${`<span class="icon-tile sm" style="background:${tint(GROUP_COLOR[r.Kelompok_LHKPN] || '#8FA79B', 18)};color:${deep(GROUP_COLOR[r.Kelompok_LHKPN] || '#8FA79B')}">${ic(GROUP_ICON[r.Kelompok_LHKPN] || 'layers', 'sm')}</span>`}<div><b>${esc(r.Nama)}</b><div class="xs muted">${esc(r.Jenis || '')} · ${esc(r.Lokasi || '—')}</div></div></div>`, x: r => r.Nama },
          { k: 'Kelompok_LHKPN', l: 'Kelompok', f: r => `<span class="small">${esc(r.Kelompok_LHKPN)}</span>`, hideSm: true, x: r => r.Kelompok_LHKPN },
          { k: 'Atas_Nama', l: 'Atas Nama', f: r => esc(uName(r.Atas_Nama)), hideSm: true, x: r => uName(r.Atas_Nama) },
          { k: 'Tahun_Perolehan', l: 'Tahun', f: r => esc(r.Tahun_Perolehan || '—'), hideSm: true },
          { k: 'Harga_Perolehan', l: 'Perolehan', num: true, f: r => rp(r.Harga_Perolehan), s: r => N(r.Harga_Perolehan), hideSm: true, x: r => N(r.Harga_Perolehan) },
          { k: 'Nilai_Estimasi', l: 'Nilai Estimasi', num: true, f: r => `<b>${rp(r.Nilai_Estimasi)}</b>`, s: r => N(r.Nilai_Estimasi), x: r => N(r.Nilai_Estimasi) },
          { k: 'kel', l: 'Kelengkapan', f: r => { const k = asetKelengkapan(r); return `<div class="row" style="min-width:110px" data-tip="${esc(k.missing.length ? 'Belum: ' + k.missing.join(', ') : 'Lengkap')}">${progress(k.pct, { status: k.pct >= 100 ? 'ok' : 'warn' })}<span class="xs semi num">${k.pct}%</span></div>`; }, s: r => asetKelengkapan(r).pct, x: r => asetKelengkapan(r).pct + '%' },
          { k: 'Status', l: 'Status', f: r => statusPill(r.Status), x: r => r.Status }],
        click: r => go('aset-form', { id: r.ID }),
        foot: rs => `<td colspan="5" class="hide-sm">Total</td><td class="num">${rp(sumBy(rs.filter(r => r.Status === 'Aktif'), 'Nilai_Estimasi'))}</td><td colspan="2"></td>`,
        empty: { icon: 'landmark', title: 'Belum ada aset', text: 'Catat rumah, tanah, kendaraan, perhiasan, dan harta lainnya.', cta: `<button class="btn btn-primary btn-sm" data-go="aset-form">Tambah aset</button>` } })}</div></div>`;
  }
});
ACT.asetG = el => { S.ui.tab.asetG = S.ui.tab.asetG === el.dataset.v ? '' : el.dataset.v; rerender(); };
ACT.asetIncomplete = () => { const a = D('Aset').filter(x => x.Status === 'Aktif').find(x => asetKelengkapan(x).pct < 100); if (a) go('aset-form', { id: a.ID }); };
const ASET_FIELDS = [
  { sec: 'Informasi Umum', icon: 'info', fields: [{ k: 'Nama', l: 'Nama aset', req: true, col: 6, ph: 'mis. Rumah Tinggal' }, { k: 'Jenis', l: 'Jenis', col: 6, ph: 'mis. Rumah, Tanah, Mobil, Perhiasan' },
    { k: 'Kelompok_LHKPN', l: 'Kelompok harta LHKPN', t: 'select', req: true, col: 6, opts: LHKPN_GROUPS }, { k: 'Atas_Nama', l: 'Atas nama (pemilik)', t: 'select', req: true, col: 6, opts: () => isS() ? memberOptions(false) : [[S.user.ID, S.user.Nama]] },
    { k: 'Lokasi', l: 'Lokasi / alamat', col: 8 }, { k: 'Status_Kepemilikan', l: 'Status kepemilikan', t: 'select', col: 4, opts: ['Milik Sendiri', 'Milik Bersama', 'Dalam Jaminan', 'Sewa/Kontrak'] }] },
  { sec: 'Perolehan', icon: 'calendar', fields: [{ k: 'Tgl_Perolehan', l: 'Tanggal perolehan', t: 'date', col: 4 }, { k: 'Tahun_Perolehan', l: 'Tahun perolehan', t: 'number', col: 4, min: 1950, max: 2100 }, { k: 'Harga_Perolehan', l: 'Harga perolehan', t: 'money', col: 4 },
    { k: 'Asal_Usul', l: 'Asal-usul harta', t: 'select', col: 6, opts: ['Hasil Sendiri', 'Warisan', 'Hibah dengan akta', 'Hibah tanpa akta', 'Hadiah', 'Lainnya'] }] },
  { sec: 'Nilai', icon: 'scale', fields: [{ k: 'Nilai_Estimasi', l: 'Nilai estimasi saat ini', t: 'money', req: true, col: 4 }, { k: 'Nilai_Dilaporkan', l: 'Nilai yang akan dilaporkan', t: 'money', col: 4, help: 'Kosongkan bila sama dengan estimasi.' }, { k: 'Tgl_Penilaian', l: 'Tanggal penilaian', t: 'date', col: 4 }] },
  { sec: 'Khusus Tanah & Bangunan', icon: 'house', show: v => v.Kelompok_LHKPN === 'Tanah dan Bangunan', fields: [{ k: 'Luas_Tanah_m2', l: 'Luas tanah', t: 'number', suf: 'm²', col: 4 }, { k: 'Luas_Bangunan_m2', l: 'Luas bangunan', t: 'number', suf: 'm²', col: 4 }, { k: 'No_Sertifikat', l: 'Nomor sertifikat', col: 4, ph: 'mis. SHM 01234' }] },
  { sec: 'Khusus Kendaraan', icon: 'car', show: v => v.Kelompok_LHKPN === 'Alat Transportasi dan Mesin', fields: [{ k: 'Merek', l: 'Merek / tipe', col: 4 }, { k: 'Tahun_Pembuatan', l: 'Tahun pembuatan', t: 'number', col: 4 }, { k: 'No_Polisi', l: 'Nomor polisi', col: 4 }] },
  { sec: 'Keterangan', icon: 'notebook-pen', fields: [{ k: 'Keterangan', l: 'Keterangan tambahan', t: 'textarea', rows: 3 }] }
];
view('aset-form', {
  roles: SI, noFab: true,
  render(p) {
    const a = p.id ? D('Aset').find(x => x.ID === p.id) : null;
    if (p.id && !a) return emptyState({ icon: 'search', title: 'Aset tidak ditemukan', cta: `<button class="btn btn-primary btn-sm" data-go="aset">Kembali</button>` });
    const v = Object.assign({ Kelompok_LHKPN: S.ui.tab.asetG || 'Tanah dan Bangunan', Atas_Nama: S.user.ID, Status_Kepemilikan: 'Milik Sendiri', Asal_Usul: 'Hasil Sendiri', Tgl_Perolehan: '' }, a || {});
    const k = a ? asetKelengkapan(a) : null, rw = a ? D('Aset_Riwayat').filter(r => r.Aset_ID === a.ID).sort((x, y) => x.Tanggal < y.Tanggal ? 1 : -1) : [];
    const docs = a ? D('Dokumen').filter(d => d.Referensi_ID === a.ID) : [];
    const canEdit = isS() || (a ? a.Atas_Nama === S.user.ID : true);
    return `${pageHead(a ? a.Nama : (isI() ? 'Ajukan Aset Baru' : 'Tambah Aset'), a ? `${esc(a.Kelompok_LHKPN)} · ${statusPill(a.Status)}` : 'Lengkapi data agar siap dipakai untuk Persiapan LHKPN.', a && isS() && a.Status === 'Aktif' ? `<button class="btn btn-secondary" data-act="asetRw" data-id="${a.ID}">${ic('history', 'sm')}Catat Revaluasi / Pelepasan</button>` : '', { back: 'Aset & Kekayaan' })}
      <div class="grid"><div class="c-8"><form id="asetForm" class="stack" novalidate>${ASET_FIELDS.map(s => `<section class="card" data-sec ${s.show && !s.show(v) ? 'hidden' : ''} data-show="${s.show ? s.sec : ''}"><div class="card-h"><div class="row"><span class="icon-tile sm">${ic(s.icon, 'sm')}</span><h2>${esc(s.sec)}</h2></div></div><div class="form-grid">${s.fields.map(f => fieldHtml(f, v[f.k], v)).join('')}</div></section>`).join('')}</form></div>
      <div class="c-4 stack">
        ${k ? `<div class="card"><div class="card-h"><h2>Kelengkapan Data</h2></div><div class="row">${ring(k.pct, { size: 80 })}<div class="col"><b>${k.pct}% lengkap</b><span class="small muted">${k.missing.length ? k.missing.length + ' item perlu dilengkapi' : 'Siap untuk LHKPN'}</span></div></div>${k.missing.length ? `<ul class="small mt-16" style="padding-left:18px;margin:16px 0 0;display:flex;flex-direction:column;gap:4px">${k.missing.map(m => `<li class="neg">${esc(m)}</li>`).join('')}</ul>` : ''}</div>` : `<div class="callout t-info">${ic('info')}<span class="small">${isI() ? 'Aset baru akan berstatus <b>Menunggu</b> sampai disetujui Suami.' : 'Setelah disimpan, Anda dapat mengunggah bukti kepemilikan dan mencatat riwayat nilai.'}</span></div>`}
        ${a ? `<div class="card"><div class="card-h"><h2>Bukti Kepemilikan</h2>${canEdit ? `<button class="btn btn-secondary btn-sm" data-act="docUpload" data-ref="${a.ID}">${ic('upload', 'sm')}Unggah</button>` : ''}</div>${docs.length ? `<div class="stack sm">${docs.map(d => `<div class="file-chip" style="margin:0"><span class="icon-tile sm">${ic(/pdf/.test(d.Mime) ? 'file-text' : 'image', 'sm')}</span><div class="grow col"><span class="small semi trunc">${esc(d.Nama_File)}</span><span class="xs muted">${esc(d.Jenis)} · ${esc(d.Tahun)}</span></div><button class="btn-icon" data-act="preview" data-f="${esc(d.File_ID)}" data-t="${esc(d.Nama_File)}" aria-label="Pratinjau">${ic('eye', 'sm')}</button></div>`).join('')}</div>` : '<p class="small muted">Belum ada dokumen (sertifikat, BPKB, STNK, kuitansi).</p>'}</div>
        <div class="card"><div class="card-h"><h2>Riwayat Aset</h2></div>${rw.length ? `<div class="timeline">${rw.map(r => `<div class="tl-item"><div class="row between"><b class="small">${esc(r.Jenis)}</b><span class="xs muted">${tgl(r.Tanggal)}</span></div><div class="small muted">${r.Jenis === 'Perubahan Kepemilikan' ? esc(uName(r.Nilai_Lama)) + ' → ' + esc(uName(r.Nilai_Baru)) : (r.Nilai_Lama !== '' && r.Nilai_Lama !== undefined && r.Nilai_Lama !== null && r.Jenis !== 'Perolehan' ? rp(r.Nilai_Lama) + ' → ' : '') + rp(r.Nilai_Baru) + (r.Rekening ? ' · masuk ke ' + esc(rekName(r.Rekening)) : '')}</div>${r.Keterangan ? `<div class="xs muted">${esc(r.Keterangan)}</div>` : ''}</div>`).join('')}</div>` : '<p class="small muted">Belum ada riwayat.</p>'}</div>` : ''}
      </div></div>
      <div class="card tight" style="position:sticky;bottom:12px;z-index:5;margin-top:24px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
        ${a && canEdit && (isS() || a.Status === 'Menunggu') ? `<button class="btn btn-soft-danger" data-act="asetDel" data-id="${a.ID}" style="margin-right:auto">${ic('trash2', 'sm')}Hapus</button>` : ''}
        <button class="btn btn-secondary" data-act="back">Batal</button>${canEdit ? `<button class="btn btn-primary" data-act="asetSave" data-id="${a ? a.ID : ''}">${ic('check', 'sm')}${isI() && (!a || a.Status !== 'Menunggu') ? 'Ajukan ke Suami' : 'Simpan'}</button>` : ''}</div>`;
  },
  mount(root) {
    const form = $('#asetForm', root); if (!form) return;
    const all = ASET_FIELDS.flatMap(s => s.fields);
    const upd = () => {
      const v = readForm(form, all);
      $$('[data-sec]', form).forEach((sec, i) => { const s = ASET_FIELDS[i]; if (s.show) sec.hidden = !s.show(v); });
      const ty = $('#f_Tahun_Perolehan', form), tp = $('#f_Tgl_Perolehan', form);
      if (tp && ty && tp.value && !ty.value) ty.value = tp.value.slice(0, 4);
    };
    form.addEventListener('input', e => { const t = e.target; if (t.matches('[data-money]')) { const d = t.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); t.value = d ? fmtN.format(Number(d)) : ''; } const w = t.closest('.fld'); if (w) w.classList.remove('invalid'); upd(); });
    form.addEventListener('change', upd);
  }
});
ACT.asetSave = el => {
  const form = $('#asetForm'), all = ASET_FIELDS.flatMap(s => s.fields), v = readForm(form, all);
  let bad = null;
  all.forEach(f => { const w = form.querySelector(`.fld[data-k="${f.k}"]`); const hide = w && w.closest('[data-sec]').hidden; const miss = f.req && !hide && (v[f.k] === '' || (f.t === 'money' && N(v[f.k]) <= 0)); if (w) { w.classList.toggle('invalid', !!miss); if (miss) { w.querySelector('.err span').textContent = 'Wajib diisi.'; bad = bad || w; } } });
  if (bad) { bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  if (!v.Tahun_Perolehan && v.Tgl_Perolehan) v.Tahun_Perolehan = Number(v.Tgl_Perolehan.slice(0, 4));
  const id = el.dataset.id;
  if (id) v.ID = id;
  const old = id ? D('Aset').find(a => a.ID === id) : null;
  if (isI() && old && old.Status !== 'Menunggu') { saveRec('Aset', v, { msg: 'Perubahan dikirim untuk disetujui' }); back(); return; }
  saveRec('Aset', v, { msg: isI() ? 'Aset diajukan ke Suami' : (id ? 'Aset diperbarui' : 'Aset tersimpan · buka detail untuk unggah bukti'), local: l => { if (!id) l.Status = isI() ? 'Menunggu' : 'Aktif'; } });
  back();
};
ACT.asetDel = el => removeRec('Aset', el.dataset.id, { text: 'Aset beserta riwayat nilainya akan dihapus. ' + (D('Aset_Riwayat').some(r => r.Aset_ID === el.dataset.id && r.Jenis === 'Pelepasan' && r.Rekening) ? 'Uang hasil pelepasannya juga dikeluarkan dari saldo rekening. ' : '') + 'Dokumen bukti tetap tersimpan di Dokumen Digital.', done: () => go('aset', {}, { noHist: true }) });
ACT.asetRw = el => {
  const a = D('Aset').find(x => x.ID === el.dataset.id);
  openForm({ title: 'Catat Riwayat Aset', sub: esc(a.Nama), rec: { jenis: 'Revaluasi', tanggal: today() },
    fields: [{ k: 'jenis', l: 'Jenis', t: 'seg', req: true, opts: ['Revaluasi', 'Pelepasan', 'Perubahan Kepemilikan'] }, { k: 'tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 },
      { k: 'nilaiBaru', l: 'Nilai baru / nilai pelepasan', t: 'money', col: 6, req: true, allowZero: true, show: v => v.jenis !== 'Perubahan Kepemilikan', valid: (x, v) => v.jenis === 'Revaluasi' && N(x) <= 0 ? 'Harus lebih dari 0.' : '' }, { k: 'atasNama', l: 'Pemilik baru', t: 'select', col: 6, req: true, opts: () => memberOptions(false), show: v => v.jenis === 'Perubahan Kepemilikan' },
      { k: 'rekening', l: 'Uang masuk ke rekening', t: 'select', req: true, opts: () => rekOptions(), show: v => v.jenis === 'Pelepasan' && N(v.nilaiBaru) > 0 },
      { k: 'keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    intro: `<p class="small muted mb-16">Nilai saat ini ${rp(a.Nilai_Estimasi)}. Pelepasan menandai aset sebagai “Dilepas” dan nilainya menambah saldo rekening yang dipilih. Isi 0 bila dihibahkan atau hilang.</p>`,
    onSubmit: v => act('asetRiwayat', Object.assign({ asetId: a.ID }, v), { msg: 'Riwayat aset tercatat',
      apply: () => { const patch = { ID: a.ID }; if (v.jenis === 'Revaluasi') patch.Nilai_Estimasi = v.nilaiBaru; if (v.jenis === 'Pelepasan') patch.Status = 'Dilepas'; if (v.jenis === 'Perubahan Kepemilikan') patch.Atas_Nama = v.atasNama; upsertLocal('Aset', patch); upsertLocal('Aset_Riwayat', { ID: tmpId(), Aset_ID: a.ID, Tanggal: v.tanggal, Jenis: v.jenis, Nilai_Lama: v.jenis === 'Perubahan Kepemilikan' ? a.Atas_Nama : a.Nilai_Estimasi, Nilai_Baru: v.jenis === 'Perubahan Kepemilikan' ? v.atasNama : v.nilaiBaru, Rekening: v.jenis === 'Pelepasan' && N(v.nilaiBaru) > 0 ? v.rekening : '', Keterangan: v.keterangan }); } }) });
};

/* ---------- Utang & Piutang ---------- */
view('utang', {
  roles: SO,
  render() {
    const t = tabOf('utg', 'Utang'), utang = D('Utang'), piut = D('Piutang');
    const aktifU = utang.filter(u => u.Status !== 'Lunas'), agg = agregat(S.periode);
    const cic = sumBy(aktifU, 'Cicilan'), ratio = agg.avgPemasukan ? cic / agg.avgPemasukan * 100 : 0, batas = N(setg('BATAS_CICILAN')) || 30;
    const isU = t === 'Utang', rows = isU ? utang : piut;
    return `${pageHead('Utang & Piutang', 'Kewajiban (KPR, kredit kendaraan, pinjaman) dan hak tagih keluarga.', `<button class="btn btn-primary" data-act="${isU ? 'utgAdd' : 'ptgAdd'}">${ic('plus', 'sm')}Tambah ${t}</button>`)}
      <div class="stack">${tabs('utg', [['Utang', 'Utang', 'credit-card'], ['Piutang', 'Piutang', 'handshake']])}
      <div class="kpi-row">${statCard({ label: 'Total Sisa Utang', icon: 'receipt', color: '#E5806A', value: rp(sumBy(aktifU, 'Sisa')), foot: aktifU.length + ' fasilitas aktif' })}${statCard({ label: 'Cicilan per Bulan', icon: 'calendar-clock', color: '#E0A43B', value: rp(cic) })}${statCard({ label: 'Total Piutang', icon: 'handshake', color: '#4F9AB0', value: rp(sumBy(piut.filter(p => p.Status !== 'Lunas'), 'Sisa')), foot: piut.filter(p => p.Status !== 'Lunas').length + ' piutang aktif' })}
        <div class="card stat-card"><span class="lbl muted small semi">Rasio Cicilan terhadap Pendapatan</span><div class="row"><span class="stat"><span class="val ${ratio > batas ? 'neg' : 'pos'}">${Math.round(ratio)}%</span></span>${pill(ratio > batas ? 'Di atas batas' : 'Aman', ratio > batas ? 'bad' : 'ok')}</div>${progress(Math.min(100, ratio / (batas * 2) * 100), { status: ratio > batas ? 'bad' : ratio > batas * 0.8 ? 'warn' : 'ok', mark: 50 })}<span class="xs muted">Batas aman ${batas}% · rata-rata pendapatan ${rpk(agg.avgPemasukan)}</span></div></div>
      <div class="card flat">${isU ? table('utg', { rows, title: 'Laporan Utang', ph: 'Cari kreditur…', sort: { k: 'Sisa', d: -1 },
        cols: [{ k: 'Jenis', l: 'Jenis', f: r => `<b>${esc(r.Jenis)}</b><div class="xs muted">${esc(r.Keterangan || '')}</div>`, x: r => r.Jenis }, { k: 'Kreditur', l: 'Kreditur' },
          { k: 'Pokok', l: 'Pokok', num: true, f: r => rp(r.Pokok), s: r => N(r.Pokok), hideSm: true, x: r => N(r.Pokok) }, { k: 'Cicilan', l: 'Cicilan/bln', num: true, f: r => rp(r.Cicilan), s: r => N(r.Cicilan), x: r => N(r.Cicilan) },
          { k: 'sisaBln', l: 'Sisa tenor', f: r => N(r.Cicilan) ? Math.ceil(N(r.Sisa) / N(r.Cicilan)) + ' bln' : '—', s: r => N(r.Cicilan) ? N(r.Sisa) / N(r.Cicilan) : 0, hideSm: true },
          { k: 'Sisa', l: 'Sisa Utang', num: true, f: r => `<b class="neg">${rp(r.Sisa)}</b>${progress(100 - pct(r.Sisa, r.Pokok), { color: 'var(--brand)' })}`, s: r => N(r.Sisa), x: r => N(r.Sisa) },
          { k: 'Tgl_Jatuh_Tempo', l: 'Jatuh tempo', f: r => r.Status === 'Lunas' ? statusPill('Lunas') : r.Tgl_Jatuh_Tempo ? 'Tgl ' + N(String(r.Tgl_Jatuh_Tempo).slice(8, 10)) + ' tiap bulan' : '—', hideSm: true }],
        act: r => `${r.Status !== 'Lunas' ? `<button class="btn btn-secondary btn-xs" data-act="bayar" data-tipe="Utang" data-id="${r.ID}">Bayar</button>` : ''}<button class="btn-icon" data-act="utgDetail" data-id="${r.ID}" aria-label="Detail">${ic('history', 'sm')}</button>`,
        click: r => formUtang(r), empty: { icon: 'receipt', title: 'Tidak ada utang', text: 'Bagus! Keluarga bebas utang.' } })
        : table('ptg', { rows, title: 'Laporan Piutang', ph: 'Cari debitur…', sort: { k: 'Sisa', d: -1 },
          cols: [{ k: 'Debitur', l: 'Debitur', f: r => `<b>${esc(r.Debitur)}</b><div class="xs muted">${esc(r.Keterangan || '')}</div>`, x: r => r.Debitur }, { k: 'Jenis', l: 'Jenis' },
            { k: 'Nominal', l: 'Nominal', num: true, f: r => rp(r.Nominal), s: r => N(r.Nominal), x: r => N(r.Nominal) }, { k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), hideSm: true },
            { k: 'Jatuh_Tempo', l: 'Jatuh tempo', f: r => tgl(r.Jatuh_Tempo), hideSm: true }, { k: 'Sisa', l: 'Sisa', num: true, f: r => `<b>${rp(r.Sisa)}</b>`, s: r => N(r.Sisa), x: r => N(r.Sisa) }, { k: 'Status', l: 'Status', f: r => statusPill(r.Status) }],
          act: r => r.Status !== 'Lunas' ? `<button class="btn btn-secondary btn-xs" data-act="bayar" data-tipe="Piutang" data-id="${r.ID}">Terima</button>` : '',
          click: r => formPiutang(r), empty: { icon: 'handshake', title: 'Tidak ada piutang' } })}</div></div>`;
  }
});
function formUtang(rec) {
  openForm({ title: rec ? 'Ubah Utang' : 'Tambah Utang', rec: rec || { Jenis: 'KPR', Tgl_Mulai: today(), Atas_Nama: S.user.ID }, del: rec ? () => removeRec('Utang', rec.ID) : null,
    fields: [{ k: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, noEmpty: true, opts: ['KPR', 'Kredit Kendaraan', 'Pinjaman Bank', 'Pinjaman Lainnya'] }, { k: 'Kreditur', l: 'Kreditur', req: true, col: 6 },
      { k: 'Pokok', l: 'Pokok pinjaman', t: 'money', req: true, col: 6 }, { k: 'Sisa', l: 'Sisa utang saat ini', t: 'money', col: 6, help: 'Kosongkan bila sama dengan pokok.', allowZero: true },
      { k: 'Bunga_Persen', l: 'Bunga', t: 'number', suf: '%/thn', col: 4, step: '0.01' }, { k: 'Tenor_Bulan', l: 'Tenor', t: 'number', suf: 'bulan', col: 4 }, { k: 'Cicilan', l: 'Cicilan/bulan', t: 'money', col: 4 },
      { k: 'Tgl_Mulai', l: 'Tanggal mulai', t: 'date', col: 6 }, { k: 'Tgl_Jatuh_Tempo', l: 'Jatuh tempo berikutnya', t: 'date', col: 6, help: 'Tanggal ini dipakai sebagai tanggal jatuh tempo bulanan.' },
      { k: 'Rekening', l: 'Rekening pembayaran', t: 'select', col: 6, opts: () => rekOptions() }, { k: 'Atas_Nama', l: 'Atas nama', t: 'select', col: 6, opts: () => memberOptions(false) }, { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    onSubmit: v => { if (!rec && (v.Sisa === '' || v.Sisa === undefined)) v.Sisa = v.Pokok; saveRec('Utang', v); } });
}
function formPiutang(rec) {
  openForm({ title: rec ? 'Ubah Piutang' : 'Tambah Piutang', rec: rec || { Jenis: 'Keluarga', Tanggal: today() }, del: rec ? () => removeRec('Piutang', rec.ID) : null,
    fields: [{ k: 'Debitur', l: 'Peminjam (debitur)', req: true, col: 6 }, { k: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, noEmpty: true, opts: ['Pribadi', 'Usaha', 'Keluarga'] },
      { k: 'Nominal', l: 'Nominal dipinjamkan', t: 'money', req: true, col: 6 }, { k: 'Sisa', l: 'Sisa belum dibayar', t: 'money', col: 6, allowZero: true },
      { k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 }, { k: 'Jatuh_Tempo', l: 'Jatuh tempo', t: 'date', col: 6 },
      { k: 'Rekening', l: 'Dari rekening', t: 'select', col: 6, opts: () => rekOptions(), help: 'Saldo rekening berkurang sebesar nominal.' }, { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    onSubmit: v => { if (!rec && (v.Sisa === '' || v.Sisa === undefined)) v.Sisa = v.Nominal; saveRec('Piutang', v); } });
}
ACT.utgAdd = () => formUtang();
ACT.ptgAdd = () => formPiutang();
ACT.bayar = el => {
  const tipe = el.dataset.tipe, r = D(tipe).find(x => x.ID === el.dataset.id);
  openForm({ title: tipe === 'Utang' ? 'Catat Pembayaran Utang' : 'Catat Penerimaan Piutang', sub: `${esc(r.Kreditur || r.Debitur)} · sisa ${rp(r.Sisa)}`, rec: { tanggal: today(), nominal: tipe === 'Utang' ? Math.min(N(r.Cicilan) || N(r.Sisa), N(r.Sisa)) : '', rekening: r.Rekening },
    fields: [{ k: 'tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 }, { k: 'nominal', l: 'Nominal', t: 'money', req: true, col: 6, valid: x => N(x) > N(r.Sisa) ? 'Melebihi sisa.' : '' },
      { k: 'rekening', l: tipe === 'Utang' ? 'Dibayar dari rekening' : 'Diterima di rekening', t: 'select', col: 12, opts: () => rekOptions() }, { k: 'keterangan', l: 'Keterangan' }],
    intro: tipe === 'Utang' ? `<p class="small muted mb-16">Pembayaran otomatis dicatat sebagai pengeluaran kategori “Cicilan & Pembayaran Utang”.</p>` : '',
    onSubmit: v => act('bayar', Object.assign({ tipe, refId: r.ID }, v), { msg: tipe === 'Utang' ? 'Pembayaran tercatat' : 'Penerimaan piutang tercatat',
      apply: () => { const s = Math.max(0, N(r.Sisa) - N(v.nominal)); upsertLocal(tipe, { ID: r.ID, Sisa: s, Status: s <= 0 ? 'Lunas' : 'Aktif' }); upsertLocal('Pembayaran_Utang', { ID: tmpId(), Referensi_ID: r.ID, Tipe: tipe, Tanggal: v.tanggal, Nominal: v.nominal, Rekening: v.rekening }); if (tipe === 'Utang') upsertLocal('Pengeluaran', { ID: tmpId(), Tanggal: v.tanggal, Kategori: 'Cicilan & Pembayaran Utang', Anggota: 'KELUARGA', Rekening: v.rekening, Nominal: v.nominal, Keterangan: 'Pembayaran ' + r.Jenis + ' — ' + r.Kreditur, __p: 1 }); } }) });
};
ACT.utgDetail = el => {
  const u = D('Utang').find(x => x.ID === el.dataset.id), pays = D('Pembayaran_Utang').filter(p => p.Referensi_ID === u.ID).sort((a, b) => a.Tanggal < b.Tanggal ? 1 : -1);
  const n = N(u.Cicilan) ? Math.ceil(N(u.Sisa) / N(u.Cicilan)) : 0, day = String(u.Tgl_Jatuh_Tempo || '').slice(8, 10) || '15';
  let sisa = N(u.Sisa); const sched = [];
  for (let i = 0; i < Math.min(n, 12); i++) { const p = Math.min(N(u.Cicilan), sisa); sisa -= p; sched.push({ d: addM(today().slice(0, 7), i + (N(today().slice(8, 10)) > N(day) ? 1 : 0)) + '-' + day, p, s: sisa }); }
  modal({ title: `${u.Jenis} — ${u.Kreditur}`, sub: `Sisa ${rp(u.Sisa)} · ${n} bulan lagi`, size: 'lg', body: `<div class="grid"><div class="c-6"><h3 class="mb-8">Jadwal 12 Bulan ke Depan</h3>${sched.length ? chBars({ labels: sched.map(s => bulanS(s.d)), series: [{ name: 'Sisa utang', values: sched.map(s => s.s), color: '#E5806A' }], h: 200, w: 420 }) + `<table class="tbl compact mt-12"><tbody>${sched.slice(0, 6).map(s => `<tr><td>${tgl(s.d)}</td><td class="num">${rp(s.p)}</td><td class="num muted">${rp(s.s)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Sudah lunas.</p>'}</div>
    <div class="c-6"><h3 class="mb-8">Riwayat Pembayaran</h3>${pays.length ? `<div class="tx-list">${pays.slice(0, 12).map(p => `<div class="tx"><span class="icon-tile sm">${ic('check', 'sm')}</span><div class="meta"><div class="t">${tgl(p.Tanggal)}</div><div class="s">${esc(rekName(p.Rekening))}</div></div><div class="amt">${rp(p.Nominal)}</div></div>`).join('')}</div>` : '<p class="muted small">Belum ada pembayaran tercatat.</p>'}</div></div>`,
    foot: `<button class="btn btn-secondary" data-close>Tutup</button>` });
};

/* ---------- Uang Jajan Anak (tampilan orang tua) ---------- */
view('jajan', {
  roles: SI,
  render() {
    const kids = S.users.filter(u => u.Peran === 'Anak' && u.Status !== 'Dihapus');
    if (!kids.length) return `${pageHead('Uang Jajan Anak', '')}<div class="card">${emptyState({ icon: 'smile', title: 'Belum ada akun anak', text: 'Tambahkan pengguna dengan peran Anak di Manajemen Pengguna.', cta: isS() ? `<button class="btn btn-primary btn-sm" data-go="pengguna">Kelola pengguna</button>` : '' })}</div>`;
    const kid = kids.find(k => k.ID === S.ui.tab.kid) || kids[0], j = jajanInfo(kid.ID);
    const exp = D('Pengeluaran').filter(r => r.Anggota === kid.ID);
    const per = S.periode, mexp = exp.filter(r => ymOf(r.Tanggal) === per);
    const byK = {}; mexp.forEach(r => { byK[r.Kategori] = (byK[r.Kategori] || 0) + N(r.Nominal); });
    const ks = Object.entries(byK).sort((a, b) => b[1] - a[1]);
    const goals = D('Tujuan_Keuangan').filter(t => t.Pemilik === kid.ID);
    return `${pageHead('Uang Jajan Anak', 'Alokasi, penggunaan, dan kebiasaan menabung anak.', `${isS() ? `<button class="btn btn-primary" data-act="jajanSet" data-id="${kid.ID}">${ic('sliders-horizontal', 'sm')}Tetapkan Alokasi</button>` : ''}<button class="btn btn-secondary" data-act="jajanKebutuhan" data-id="${kid.ID}">${ic('plus', 'sm')}Catat Kebutuhan Anak</button>`)}
      <div class="stack"><div class="row wrap">${kids.map(k => `<button class="chip ${k.ID === kid.ID ? 'on' : ''}" data-act="kidSel" data-id="${k.ID}">${esc(k.Nama)}</button>`).join('')}</div>
      <div class="kpi-row">${statCard({ label: 'Alokasi ' + j.label.toLowerCase(), icon: 'wallet', value: rp(j.alokasi), foot: j.al ? (j.weekly ? 'Mingguan' : 'Bulanan') + ' · ' + esc(j.al.Catatan || '') : 'Belum ditetapkan' })}${statCard({ label: 'Terpakai', icon: 'shopping-cart', color: '#4F9AB0', value: rp(j.pakai), foot: progress(j.alokasi ? j.pakai / j.alokasi * 100 : 0, { status: j.pakai > j.alokasi ? 'bad' : 'ok' }) })}${statCard({ label: 'Sisa', icon: 'piggy-bank', color: '#E0A43B', value: `<span class="${j.sisa < 0 ? 'neg' : 'pos'}">${rp(j.sisa)}</span>` })}${statCard({ label: 'Total jajan ' + bulanS(per), icon: 'cookie', color: '#E5806A', value: rp(sumBy(mexp.filter(r => r.Sumber_Dana === 'Uang Jajan'), 'Nominal')) })}</div>
      <div class="grid"><div class="c-7 card"><div class="card-h"><h2>Pengeluaran Anak per Kategori — ${esc(bulan(per))}</h2></div>${ks.length ? chBars({ labels: ks.map(x => x[0]), series: [{ name: 'Nominal', values: ks.map(x => x[1]), colors: ks.map(x => katOf(x[0], 'Pengeluaran').Warna) }], h: 220 }) : emptyState({ icon: 'chart-bar', title: 'Belum ada data bulan ini' })}</div>
        <div class="c-5 card"><div class="card-h"><h2>Tabungan ${esc(kid.Nama)}</h2></div>${goals.length ? goals.map(g => { const i = tujuanInfo(g); return `<div class="row mb-16">${ring(i.p, { size: 64, color: '#F3C26B' })}<div class="col"><b>${esc(g.Nama)}</b><span class="small muted">${rp(i.saved)} dari ${rp(g.Target)}</span></div></div>`; }).join('') : '<p class="small muted">Belum ada target tabungan.</p>'}</div></div>
      <div class="card flat">${table('jjn', { rows: exp, title: 'Penggunaan Uang Jajan ' + kid.Nama, sort: { k: 'Tanggal', d: -1 }, ph: 'Cari jajan…',
        cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), x: r => r.Tanggal }, { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, 'Pengeluaran'), x: r => r.Kategori }, { k: 'Keterangan', l: 'Keterangan', f: r => esc(r.Keterangan || '—') },
          { k: 'Sumber_Dana', l: 'Sumber', f: r => pill(r.Sumber_Dana || '—', r.Sumber_Dana === 'Uang Jajan' ? 'warn' : 'draft'), hideSm: true }, { k: 'Dibuat_Oleh', l: 'Dicatat oleh', f: r => esc(uName(r.Dibuat_Oleh)), hideSm: true }, { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b>${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
        empty: { icon: 'cookie', title: 'Belum ada catatan jajan' } })}</div></div>`;
  }
});
ACT.kidSel = el => { S.ui.tab.kid = el.dataset.id; rerender(); };
ACT.jajanSet = el => {
  const per = S.periode, ex = D('Uang_Jajan').find(j => j.Anak_ID === el.dataset.id && j.Periode === per);
  openForm({ title: 'Tetapkan Uang Jajan', sub: `${esc(uName(el.dataset.id))} · ${esc(bulan(per))}`, rec: ex || { Periode: per, Tipe_Periode: 'Mingguan' },
    fields: [{ k: 'Periode', l: 'Berlaku mulai periode', t: 'month', req: true, col: 6 }, { k: 'Tipe_Periode', l: 'Tipe', t: 'seg', req: true, opts: ['Mingguan', 'Bulanan'] }, { k: 'Alokasi', l: 'Alokasi per periode', t: 'money', req: true }, { k: 'Catatan', l: 'Catatan' }],
    onSubmit: v => saveRec('Uang_Jajan', Object.assign({ Anak_ID: el.dataset.id }, v), { msg: 'Alokasi uang jajan ditetapkan' }) });
};
ACT.jajanKebutuhan = el => formPengeluaran(null, { Anggota: el.dataset.id, Kategori: 'Pendidikan Anak', Sumber_Dana: isI() ? 'Nafkah' : 'Kas Keluarga' });

/* ==========================================================================
 * TAMPILAN: NET WORTH, SKOR, SIMULASI, AI, JURNAL, ZAKAT, LHKPN, LAPORAN,
 *           KALENDER, DOKUMEN, PENGGUNA, PENGATURAN, PERSETUJUAN & AUDIT
 * ========================================================================== */
function snapSeries() {
  const nw = networth(), cur = today().slice(0, 7);
  const s = D('Snapshot_Kekayaan').filter(x => x.Periode < cur).slice().sort((a, b) => a.Periode < b.Periode ? -1 : 1).map(x => ({ p: x.Periode, net: N(x.Net_Worth), kas: N(x.Total_Kas), inv: N(x.Total_Investasi), aset: N(x.Total_Aset), utang: N(x.Total_Utang), piutang: N(x.Total_Piutang), skor: N(x.Skor_Kesehatan) }));
  s.push({ p: cur, net: nw.net, kas: nw.kas, inv: nw.investasi, aset: nw.aset, utang: nw.utang, piutang: nw.piutang, skor: skor(agregat(cur)).total, now: true });
  return s;
}
view('networth', {
  roles: SO,
  render() {
    const s = snapSeries(), cur = s[s.length - 1], prev = s[s.length - 2], yago = s.find(x => x.p === addM(cur.p, -12)) || s[0];
    const mode = tabOf('nw', 'Bulanan');
    const ser = mode === 'Bulanan' ? s.slice(-13) : Object.values(s.reduce((m, x) => { m[x.p.slice(0, 4)] = x; return m; }, {}));
    const parts = [['Kas & Setara Kas', cur.kas, prev && prev.kas, '#58C2B0'], ['Investasi', cur.inv, prev && prev.inv, '#E0A43B'], ['Aset', cur.aset, prev && prev.aset, '#5BB98B'], ['Piutang', cur.piutang, prev && prev.piutang, '#4F9AB0'], ['Utang', -cur.utang, prev && -prev.utang, '#E5806A']];
    return `${pageHead('Net Worth Tracker', 'Perkembangan total kekayaan bersih keluarga setiap bulan dan tahun.')}
      <div class="stack"><div class="grid"><div class="c-5 card hero"><div class="stat"><span class="lbl">Kekayaan Bersih Saat Ini</span><span class="val lg">${rp(cur.net)}</span></div>
        <div class="row wrap mt-16"><span class="pill" style="background:rgba(255,255,255,.2);color:#fff">${prev ? (cur.net >= prev.net ? '▲ ' : '▼ ') + rp(cur.net - prev.net) + ' bulan ini' : '—'}</span><span class="pill" style="background:rgba(255,255,255,.2);color:#fff">${yago && yago !== cur ? (cur.net >= yago.net ? '▲ ' : '▼ ') + fmtD.format(Math.round((cur.net - yago.net) / Math.abs(yago.net || 1) * 1000) / 10) + '% vs ' + bulanS(yago.p) + ' ' + yago.p.slice(2, 4) : ''}</span></div>
        <div class="mt-16">${spark(s.slice(-12).map(x => x.net), { h: 54 })}</div></div>
        <div class="c-7 card"><div class="card-h"><h2>Komposisi Kekayaan</h2><span class="small muted">Harta ${rpk(cur.kas + cur.inv + cur.aset + cur.piutang)} · Utang ${rpk(cur.utang)}</span></div>${parts.map(p => `<div class="budget-row"><span class="row semi" style="gap:8px"><span class="catdot" style="background:${p[3]}"></span>${p[0]}</span><span class="num semi ${p[1] < 0 ? 'neg' : ''}">${rp(p[1])} ${p[2] !== undefined && p[2] !== null ? `<span class="xs ${p[1] - p[2] >= 0 ? 'pos' : 'neg'}">(${rp(p[1] - p[2], true)})</span>` : ''}</span>${progress(Math.abs(p[1]) / Math.max(1, cur.kas + cur.inv + cur.aset + cur.piutang) * 100, { color: p[3] })}</div>`).join('')}</div></div>
      <div class="card" data-export-chart><div class="card-h"><h2>Perkembangan Net Worth</h2>${tabs('nw', [['Bulanan', 'Bulanan'], ['Tahunan', 'Tahunan']])}</div>${chArea({ labels: ser.map(x => mode === 'Bulanan' ? bulanS(x.p) + (x.p.slice(5) === '01' ? ' ' + x.p.slice(2, 4) : '') : x.p.slice(0, 4)), tipLabels: ser.map(x => x.now ? 'Saat ini' : bulan(x.p)), series: [{ name: 'Kekayaan bersih', values: ser.map(x => x.net), color: '#2E7D57' }], h: 260, zero: false })}</div>
      <div class="card"><div class="card-h"><h2>Harta vs Utang per Periode</h2><div class="row small"><span class="catdot" style="background:#5BB98B"></span>Harta<span class="catdot" style="background:#E5806A;margin-left:8px"></span>Utang</div></div>${chBars({ labels: s.slice(-12).map(x => bulanS(x.p)), series: [{ name: 'Harta', values: s.slice(-12).map(x => x.kas + x.inv + x.aset + x.piutang), color: '#5BB98B' }, { name: 'Utang', values: s.slice(-12).map(x => x.utang), color: '#E5806A' }], h: 230 })}</div>
      <div class="card flat">${table('snap', { rows: s.slice().reverse().map(x => Object.assign({ ID: x.p }, x)), title: 'Snapshot Kekayaan Bersih', search: false, pageSize: 12,
        cols: [{ k: 'p', l: 'Periode', f: r => `${esc(bulan(r.p))}${r.now ? ' ' + pill('Saat ini', 'info') : ''}`, x: r => r.p }, { k: 'kas', l: 'Kas', num: true, f: r => rp(r.kas), x: r => r.kas }, { k: 'inv', l: 'Investasi', num: true, f: r => rp(r.inv), x: r => r.inv, hideSm: true }, { k: 'aset', l: 'Aset', num: true, f: r => rp(r.aset), x: r => r.aset, hideSm: true }, { k: 'utang', l: 'Utang', num: true, f: r => `<span class="neg">${rp(r.utang)}</span>`, x: r => r.utang }, { k: 'net', l: 'Net Worth', num: true, f: r => `<b>${rp(r.net)}</b>`, x: r => r.net }, { k: 'skor', l: 'Skor', num: true, f: r => r.skor || '—', hideSm: true }] })}</div>
      <p class="small muted">${ic('info', 'sm')} Snapshot direkam otomatis setiap tanggal 1 pukul 02.00 WIT. Net worth = kas + investasi + aset + piutang − utang.</p></div>`;
  }
});

view('skor', {
  roles: SI,
  render() {
    const agg = agregat(S.periode), sk = skor(agg), trend = isS() ? snapSeries().slice(-12) : [];
    return `${pageHead('Skor Kesehatan Keuangan', 'Penilaian dari dana darurat, rasio tabungan, rasio cicilan utang, dan kepatuhan anggaran.', isS() ? `<button class="btn btn-secondary" data-go="pengaturan" data-p='{"tab":"skor"}'>${ic('sliders-horizontal', 'sm')}Atur bobot indikator</button>` : '')}
      <div class="stack"><div class="grid"><div class="c-5 card center"><h2 class="mb-8">Skor Keluarga</h2>${chGauge(sk.total, { w: 300 })}<div style="font-size:44px;font-weight:800;margin-top:-10px" class="num">${sk.total}<span class="muted" style="font-size:18px"> / 100</span></div>${pill(sk.label, sk.tone)}<p class="small muted mt-12">Dihitung dari rata-rata 3 bulan terakhir dan kondisi ${esc(bulan(S.periode))}.</p></div>
        <div class="c-7 card"><div class="card-h"><h2>Indikator</h2></div><div class="stack sm">${sk.items.map(i => `<div class="notif" style="cursor:default"><span class="icon-tile ${TONES[i.tone]}">${ic(i.icon)}</span><div class="grow"><div class="row between"><span class="t">${esc(i.l)}</span>${pill(i.status, i.tone)}</div><div class="row between small mt-8"><b class="num">${esc(i.val)}</b><span class="muted">${esc(i.target)} · bobot ${i.w}</span></div><div class="mt-8">${progress(i.s * 100, { status: i.tone })}</div></div></div>`).join('')}</div></div></div>
      ${trend.length > 1 ? `<div class="card"><div class="card-h"><h2>Tren Skor 12 Bulan</h2></div>${chArea({ labels: trend.map(x => bulanS(x.p)), series: [{ name: 'Skor', values: trend.map(x => x.skor), color: '#5BB98B' }], h: 200, max: 100, fmt: v => Math.round(v) + '/100' })}</div>` : ''}
      <div class="card"><div class="card-h"><h2>Saran Perbaikan</h2><span class="icon-tile sm">${ic('lightbulb', 'sm')}</span></div><div class="stack sm">${sk.items.map(i => `<div class="row top"><span class="icon-tile sm ${TONES[i.tone]}">${ic(i.tone === 'ok' ? 'circle-check' : 'lightbulb', 'sm')}</span><div><b class="small">${esc(i.l)}</b><p class="small muted">${esc(i.tip)}</p></div></div>`).join('')}</div></div></div>`;
  }
});

/* ---------- Simulasi Masa Depan ---------- */
const fv = (pv, r, n) => pv * Math.pow(1 + r, n);
const pmtFV = (target, pv, rm, months) => { if (months <= 0) return Math.max(0, target - pv); const g = fv(pv, rm, months); if (rm === 0) return Math.max(0, (target - g) / months); return Math.max(0, (target - g) * rm / (Math.pow(1 + rm, months) - 1)); };
const annuity = (L, rm, n) => rm === 0 ? L / n : L * rm / (1 - Math.pow(1 + rm, -n));
view('simulasi', {
  roles: SI,
  render() {
    const t = tabOf('sim', 'rumah'), st = S.ui.sim = S.ui.sim || {};
    const d = Object.assign({ harga: 800000000, dp: 20, tenor: 15, bunga: 7.5, tahun: 3, biaya: 150000000, usia: 38, pensiun: 58, belanja: 10000000, lama: 20, target: 50000000, saldo: 0, inflasi: N(setg('ASUMSI_INFLASI')) || 4, imbal: N(setg('ASUMSI_IMBAL')) || 6, inflasiPend: 8 }, st);
    const F = (k, l, suf, o = {}) => `<div class="fld ${o.col ? 'c' + o.col : 'c6'}"><label for="sim_${k}">${l}</label>${o.money ? `<div class="inp-group"><span class="pre">Rp</span><input id="sim_${k}" class="inp num" data-sim="${k}" data-money inputmode="numeric" value="${fmtN.format(N(d[k]))}"></div>` : `<div class="inp-group"><input id="sim_${k}" class="inp num" type="number" step="any" data-sim="${k}" value="${esc(d[k])}"><span class="suf">${suf || ''}</span></div>`}${o.range ? `<input type="range" min="${o.range[0]}" max="${o.range[1]}" step="${o.range[2]}" value="${esc(d[k])}" data-sim="${k}" aria-label="${esc(l)}" style="accent-color:var(--primary)">` : ''}</div>`;
    const agg = agregat(S.periode), inc = agg.avgPemasukan || 1, im = d.imbal / 100 / 12;
    let inputs = '', res = {}, proj = [], goalName = '', goalJenis = 'Lainnya';
    if (t === 'rumah') {
      inputs = F('harga', 'Harga rumah (nilai saat ini)', '', { money: true, col: 12 }) + F('dp', 'Uang muka', '%', { range: [10, 50, 5] }) + F('tahun', 'Rencana beli dalam', 'tahun') + F('tenor', 'Tenor KPR', 'tahun') + F('bunga', 'Suku bunga KPR', '%/thn') + F('saldo', 'Tabungan saat ini', '', { money: true, col: 12 });
      const price = fv(d.harga, d.inflasi / 100, d.tahun), dpNeed = price * d.dp / 100, m = d.tahun * 12, sav = pmtFV(dpNeed, d.saldo, im, m), cic = annuity(price - dpNeed, d.bunga / 100 / 12, d.tenor * 12);
      res = { a: ['Harga saat dibeli', rp(price)], b: ['Uang muka dibutuhkan', rp(dpNeed)], c: ['Setoran per bulan', rp(sav)], e: ['Cicilan KPR per bulan', rp(cic)], ratio: cic / inc * 100, ratioLbl: 'Cicilan terhadap pendapatan' };
      goalName = 'Uang Muka Rumah'; goalJenis = 'Rumah'; res.target = dpNeed; res.tenggat = (N(today().slice(0, 4)) + N(d.tahun)) + today().slice(4);
      for (let y = 0; y <= d.tahun; y++) proj.push({ l: 'Th ' + y, s: fv(d.saldo, im, y * 12) + (im ? sav * (Math.pow(1 + im, y * 12) - 1) / im : sav * y * 12), n: dpNeed * y / Math.max(1, d.tahun) });
    } else if (t === 'pendidikan') {
      inputs = F('biaya', 'Biaya pendidikan (nilai saat ini)', '', { money: true, col: 12 }) + F('tahun', 'Mulai dalam', 'tahun') + F('inflasiPend', 'Inflasi pendidikan', '%/thn') + F('saldo', 'Dana terkumpul saat ini', '', { money: true, col: 12 });
      const need = fv(d.biaya, d.inflasiPend / 100, d.tahun), sav = pmtFV(need, d.saldo, im, d.tahun * 12);
      res = { a: ['Biaya saat masuk', rp(need)], b: ['Kekurangan dana', rp(Math.max(0, need - fv(d.saldo, im, d.tahun * 12)))], c: ['Setoran per bulan', rp(sav)], e: ['Porsi dari pendapatan', Math.round(sav / inc * 100) + '%'], ratio: sav / inc * 100, ratioLbl: 'Setoran terhadap pendapatan' };
      goalName = 'Dana Pendidikan Anak'; goalJenis = 'Pendidikan'; res.target = need; res.tenggat = (N(today().slice(0, 4)) + N(d.tahun)) + '-07-01';
      for (let y = 0; y <= d.tahun; y++) proj.push({ l: 'Th ' + y, s: fv(d.saldo, im, y * 12) + (im ? sav * (Math.pow(1 + im, y * 12) - 1) / im : sav * y * 12), n: need * y / Math.max(1, d.tahun) });
    } else if (t === 'pensiun') {
      inputs = F('usia', 'Usia saat ini', 'tahun') + F('pensiun', 'Usia pensiun', 'tahun') + F('belanja', 'Kebutuhan bulanan saat pensiun (nilai kini)', '', { money: true, col: 12 }) + F('lama', 'Lama masa pensiun', 'tahun') + F('saldo', 'Dana pensiun saat ini', '', { money: true });
      const yrs = Math.max(1, d.pensiun - d.usia), need = fv(d.belanja, d.inflasi / 100, yrs) * 12 * d.lama, sav = pmtFV(need, d.saldo, im, yrs * 12);
      res = { a: ['Kebutuhan saat pensiun', rp(fv(d.belanja, d.inflasi / 100, yrs)) + '/bln'], b: ['Total dana pensiun', rp(need)], c: ['Setoran per bulan', rp(sav)], e: ['Waktu menabung', yrs + ' tahun'], ratio: sav / inc * 100, ratioLbl: 'Setoran terhadap pendapatan' };
      goalName = 'Dana Pensiun'; goalJenis = 'Pensiun'; res.target = need; res.tenggat = (N(today().slice(0, 4)) + yrs) + '-12-31';
      for (let y = 0; y <= yrs; y += Math.max(1, Math.round(yrs / 12))) proj.push({ l: 'Usia ' + (d.usia + y), s: fv(d.saldo, im, y * 12) + (im ? sav * (Math.pow(1 + im, y * 12) - 1) / im : sav * y * 12), n: need * y / yrs });
    } else {
      inputs = F('target', 'Nilai tujuan (nilai saat ini)', '', { money: true, col: 12 }) + F('tahun', 'Dicapai dalam', 'tahun') + F('saldo', 'Dana terkumpul', '', { money: true });
      const need = fv(d.target, d.inflasi / 100, d.tahun), sav = pmtFV(need, d.saldo, im, d.tahun * 12);
      res = { a: ['Nilai saat tercapai', rp(need)], b: ['Tenggat', bulan(addM(today().slice(0, 7), d.tahun * 12))], c: ['Setoran per bulan', rp(sav)], e: ['Porsi dari pendapatan', Math.round(sav / inc * 100) + '%'], ratio: sav / inc * 100, ratioLbl: 'Setoran terhadap pendapatan' };
      goalName = 'Tujuan Keluarga'; res.target = need; res.tenggat = (N(today().slice(0, 4)) + N(d.tahun)) + today().slice(4);
      for (let y = 0; y <= d.tahun; y++) proj.push({ l: 'Th ' + y, s: fv(d.saldo, im, y * 12) + (im ? sav * (Math.pow(1 + im, y * 12) - 1) / im : sav * y * 12), n: need * y / Math.max(1, d.tahun) });
    }
    const batas = N(setg('BATAS_CICILAN')) || 30;
    S.ui.simGoal = { Nama: goalName, Jenis: goalJenis, Target: Math.round(res.target), Tenggat: res.tenggat };
    return `${pageHead('Simulasi Masa Depan', 'Hitung kemampuan keluarga membeli rumah, membiayai pendidikan, mempersiapkan pensiun, dan mencapai tujuan lain.')}
      <div class="stack"><div style="overflow-x:auto">${tabs('sim', [['rumah', 'Beli Rumah', 'house'], ['pendidikan', 'Pendidikan Anak', 'graduation-cap'], ['pensiun', 'Dana Pensiun', 'umbrella'], ['lainnya', 'Tujuan Lain', 'target']])}</div>
      <div class="grid"><div class="c-5 card"><div class="card-h"><h2>Asumsi</h2><button class="link small" data-act="simReset">Atur ulang</button></div><div class="form-grid" id="simForm">${inputs}${F('inflasi', 'Inflasi umum', '%/thn')}${F('imbal', 'Imbal hasil tabungan/investasi', '%/thn')}</div><p class="xs muted mt-16">Hasil simulasi bersifat perkiraan, bukan nasihat keuangan profesional.</p></div>
        <div class="c-7 stack"><div class="kpi-row" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${[res.a, res.b, res.c, res.e].map((x, i) => statCard({ label: x[0], value: x[1], icon: ['coins', 'target', 'piggy-bank', 'calendar-clock'][i], cls: i === 2 ? 'hero' : '' })).join('')}</div>
          <div class="card"><div class="row between mb-8"><span class="semi">${esc(res.ratioLbl)}</span><b class="${res.ratio > batas ? 'neg' : 'pos'}">${Math.round(res.ratio)}%</b></div>${progress(Math.min(100, res.ratio / (batas * 2) * 100), { thick: true, status: res.ratio > batas ? 'bad' : res.ratio > batas * 0.8 ? 'warn' : 'ok', mark: 50 })}<div class="xs muted mt-8">Batas sehat ${batas}% · rata-rata pendapatan ${rp(agg.avgPemasukan)}/bulan</div></div>
          <div class="card"><div class="card-h"><h2>Proyeksi Dana vs Kebutuhan</h2></div>${chArea({ labels: proj.map(p => p.l), series: [{ name: 'Dana terkumpul', values: proj.map(p => p.s), color: '#5BB98B' }, { name: 'Kebutuhan (linear)', values: proj.map(p => p.n), color: '#9AA9A1', fill: false, dash: true }], h: 220, maxLabels: 8 })}
            <button class="btn btn-primary btn-block mt-16" data-act="simGoal">${ic('piggy-bank', 'sm')}Jadikan Tujuan Tabungan</button></div></div></div></div>`;
  }
});
INP.sim = null;
document.addEventListener('input', debounce(e => { const k = e.target.dataset && e.target.dataset.sim; if (!k || S.page !== 'simulasi') return; S.ui.sim = S.ui.sim || {}; S.ui.sim[k] = e.target.hasAttribute('data-money') ? N(e.target.value.replace(/\D/g, '')) : Number(e.target.value); rerender(); }, 350));
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.sim && t.hasAttribute('data-money')) { const d = t.value.replace(/\D/g, ''); t.value = d ? fmtN.format(Number(d)) : ''; } });
ACT.simReset = () => { S.ui.sim = {}; rerender(); };
ACT.simGoal = () => { const g = S.ui.simGoal; formTujuan(null); setTimeout(() => { const ov = $('#overlay-root').lastElementChild; if (!ov) return; const set = (k, v) => { const el = $('#f_' + k, ov); if (el) { el.value = k === 'Target' ? fmtN.format(v) : v; el.dispatchEvent(new Event('input', { bubbles: true })); } }; set('Nama', g.Nama); set('Jenis', g.Jenis); set('Target', g.Target); set('Tenggat', g.Tenggat); }, 60); };

/* ---------- Asisten AI ---------- */
view('ai', {
  roles: SO, rail: false,
  render() {
    const per = S.periode, on = setg('AI_AKTIF') === 'Ya', key = setg('AI_SIAP');
    const odd = unusualTx(per).filter(x => !(S.ui.okTx || {})[x.r.ID]), rek = rekomendasi(per);
    return `${pageHead('Asisten AI', 'Analisis pola pengeluaran, deteksi transaksi tidak biasa, rekomendasi penghematan, dan ringkasan kondisi keuangan.')}
      <div class="stack"><div class="callout ${on && key ? 't-ok' : 't-info'}" style="align-items:center">${ic('shield-check')}<span class="grow small">Hanya angka agregat per kategori yang dikirim ke penyedia AI. Tanpa nama, nomor rekening, alamat, atau nomor sertifikat. ${!key ? '<b>Penyedia AI belum diatur.</b>' : ''}</span><label class="switch"><input type="checkbox" data-change="aiToggle" ${on ? 'checked' : ''}><span class="tr"></span><span class="small semi">${on ? 'Aktif' : 'Nonaktif'}</span></label></div>
      <div class="grid"><div class="c-7 stack">
        <div class="card"><div class="card-h"><h2>Ringkasan Keuangan ${esc(bulan(per))}</h2><span class="icon-tile sm">${ic('sparkles', 'sm')}</span></div><ul class="stack sm" style="margin:0;padding-left:18px">${insights(per).map(t => `<li>${t}</li>`).join('')}</ul></div>
        <div class="card"><div class="card-h"><h2>Transaksi Tidak Biasa</h2>${pill(odd.length + ' temuan', odd.length ? 'warn' : 'ok')}</div>${odd.length ? `<div class="tx-list">${odd.map(x => `<div class="tx">${catTile(x.r.Kategori, 'Pengeluaran', 'sm')}<div class="meta"><div class="t">${esc(x.r.Keterangan || x.r.Kategori)}</div><div class="s">${tgl(x.r.Tanggal)} · ${pill(x.reason, 'warn')}</div></div><div class="col" style="align-items:flex-end;gap:4px"><b class="num">${rp(x.r.Nominal)}</b><button class="link xs" data-act="okTx" data-id="${x.r.ID}">Tandai wajar</button></div></div>`).join('')}</div>` : `<p class="small muted">Tidak ada transaksi yang menyimpang dari pola 3 bulan terakhir.</p>`}</div>
        <div class="card"><div class="card-h"><h2>Rekomendasi Penghematan</h2></div>${rek.length ? `<div class="stack sm">${rek.map(r => `<div class="row top"><span class="icon-tile sm">${ic(r.icon, 'sm')}</span><div class="grow"><b class="small">${esc(r.t)}</b><p class="small muted">${esc(r.s)}</p>${r.save > 0 ? `<span class="pill t-ok mt-8">Hemat ± ${rpk(r.save)}/bln</span>` : ''}</div></div>`).join('')}</div>` : `<p class="small muted">Keuangan bulan ini terkendali. Pertahankan!</p>`}</div></div>
      <div class="c-5 card" style="display:flex;flex-direction:column"><div class="card-h"><h2>Tanya Asisten</h2><span class="icon-tile sm">${ic('bot', 'sm')}</span></div>
        <div class="chat grow" id="chatBox">${S.chat.length ? S.chat.map(m => `<div class="bub ${m.me ? 'me' : 'ai'}">${esc(m.t)}</div>`).join('') : `<div class="bub ai">Halo! Saya dapat membantu menganalisis keuangan keluarga berdasarkan data agregat. Silakan bertanya.</div>`}</div>
        <div class="row wrap mt-12">${['Ke mana uang kami paling banyak keluar?', 'Bagaimana mencapai dana darurat 6 bulan?', 'Pos mana yang bisa dihemat?'].map(q => `<button class="chip" data-act="aiQ" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
        <div class="row mt-12"><input id="aiIn" class="inp" placeholder="${on && key ? 'Tulis pertanyaan…' : 'Aktifkan Asisten AI untuk bertanya'}" ${on && key ? '' : 'disabled'} aria-label="Pertanyaan"><button class="btn btn-primary" data-act="aiSend" ${on && key ? '' : 'disabled'} aria-label="Kirim">${ic('send', 'sm')}</button></div>
        ${!key ? `<button class="btn btn-secondary btn-sm mt-12" data-go="pengaturan" data-p='{"tab":"ai"}'>Atur penyedia AI</button>` : ''}</div></div></div>`;
  },
  mount(root) { const i = $('#aiIn', root); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.aiSend(); }); const c = $('#chatBox', root); if (c) c.scrollTop = c.scrollHeight; }
});
CHG.aiToggle = el => act('settingSave', { kv: { AI_AKTIF: el.checked ? 'Ya' : 'Tidak' } }, { msg: el.checked ? 'Asisten AI diaktifkan' : 'Asisten AI dinonaktifkan', apply: () => { S.settings.AI_AKTIF = el.checked ? 'Ya' : 'Tidak'; } });
ACT.okTx = el => { S.ui.okTx = Object.assign(S.ui.okTx || {}, { [el.dataset.id]: 1 }); rerender(); };
ACT.aiQ = el => { const i = $('#aiIn'); if (i && !i.disabled) { i.value = el.dataset.q; ACT.aiSend(); } else toast('Aktifkan Asisten AI dan atur penyedia AI terlebih dahulu.', 'info'); };
ACT.aiSend = async () => {
  const i = $('#aiIn'); if (!i || !i.value.trim()) return;
  const q = i.value.trim(); i.value = '';
  S.chat.push({ me: 1, t: q }, { t: '…' }); rerender();
  try { const r = await server('aiAsk', { q }); S.chat[S.chat.length - 1] = { t: r.answer }; }
  catch (e) { S.chat[S.chat.length - 1] = { t: 'Maaf, ' + e.message }; }
  rerender();
};

/* ---------- Jurnal Keuangan Keluarga ---------- */
const JRN_TONE = { 'Pembelian Aset': 'ok', 'Penjualan Aset': 'bad', 'Perubahan Kepemilikan': 'info', 'Keputusan Keuangan': 'lav' };
view('jurnal', {
  roles: SO,
  render() {
    const j = tabOf('jrnJenis', ''), y = tabOf('jrnTh', '');
    const rows = D('Jurnal_Keuangan').filter(r => (!j || r.Jenis === j) && (!y || String(r.Tanggal).slice(0, 4) === y)).sort((a, b) => (b.Tanggal + b.Dibuat_Pada).localeCompare(a.Tanggal + a.Dibuat_Pada));
    const years = uniq(D('Jurnal_Keuangan').map(r => String(r.Tanggal).slice(0, 4))).sort().reverse();
    return `${pageHead('Jurnal Keuangan Keluarga', 'Sejarah pembelian, penjualan, perubahan kepemilikan aset, dan keputusan keuangan keluarga.', `<button class="btn btn-primary" data-act="jrnAdd">${ic('plus', 'sm')}Catat Keputusan</button>`)}
      <div class="card"><div class="row wrap mb-16"><select class="inp" style="width:auto" data-change="jrnF" data-k="jrnJenis" aria-label="Jenis"><option value="">Semua jenis</option>${Object.keys(JRN_TONE).map(k => `<option ${j === k ? 'selected' : ''}>${k}</option>`).join('')}</select><select class="inp" style="width:auto" data-change="jrnF" data-k="jrnTh" aria-label="Tahun"><option value="">Semua tahun</option>${years.map(k => `<option ${y === k ? 'selected' : ''}>${k}</option>`).join('')}</select><span class="small muted">${rows.length} catatan</span></div>
      ${rows.length ? `<div class="timeline">${rows.map(r => `<div class="tl-item"><div class="notif" style="cursor:default;flex-direction:column;gap:6px"><div class="row between wrap"><div class="row wrap" style="gap:8px"><b class="small">${tgl(r.Tanggal)}</b>${pill(r.Jenis, JRN_TONE[r.Jenis] || 'draft')}${pill(r.Sumber || 'Manual', r.Sumber === 'Otomatis' ? 'info' : 'draft')}</div>${r.Sumber !== 'Otomatis' ? `<div class="row" style="gap:2px;margin-left:auto"><button class="btn-icon" data-act="jrnEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button><button class="btn-icon danger" data-act="jrnDel" data-id="${r.ID}" aria-label="Hapus">${ic('trash2', 'sm')}</button></div>` : ''}</div><div class="t" style="font-size:15px">${esc(r.Judul)}</div>${r.Uraian ? `<div class="s">${esc(r.Uraian)}</div>` : ''}${r.Referensi_ID && D('Aset').some(a => a.ID === r.Referensi_ID) ? `<a class="link xs" data-go="aset-form" data-p='${attrP({ id: r.Referensi_ID })}'>${ic('landmark', 'sm')}Lihat aset terkait</a>` : ''}</div></div>`).join('')}</div>` : emptyState({ icon: 'book-open', title: 'Belum ada catatan jurnal', text: 'Pembelian/penjualan aset tercatat otomatis. Catat juga keputusan keuangan penting keluarga.', cta: `<button class="btn btn-primary btn-sm" data-act="jrnAdd">Catat keputusan</button>` })}</div>`;
  }
});
CHG.jrnF = el => { S.ui.tab[el.dataset.k] = el.value; rerender(); };
function formJurnal(rec) {
  openForm({ title: rec ? 'Ubah Catatan' : 'Catat Keputusan Keuangan', rec: rec || { Tanggal: today(), Jenis: 'Keputusan Keuangan', Sumber: 'Manual' }, del: rec ? () => removeRec('Jurnal_Keuangan', rec.ID) : null,
    fields: [{ k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 }, { k: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, noEmpty: true, opts: Object.keys(JRN_TONE) }, { k: 'Judul', l: 'Judul', req: true, ph: 'mis. Melunasi kredit motor lebih cepat' }, { k: 'Uraian', l: 'Uraian / alasan', t: 'textarea', rows: 4 }, { k: 'Referensi_ID', l: 'Terkait aset', t: 'select', opts: () => D('Aset').map(a => [a.ID, a.Nama]) }],
    onSubmit: v => saveRec('Jurnal_Keuangan', Object.assign({ Sumber: 'Manual' }, v)) });
}
ACT.jrnAdd = () => formJurnal();
ACT.jrnEdit = el => formJurnal(D('Jurnal_Keuangan').find(r => r.ID === el.dataset.id));
ACT.jrnDel = el => removeRec('Jurnal_Keuangan', el.dataset.id);

/* ---------- Kalkulator Zakat Mal ---------- */
view('zakat', {
  roles: SO,
  render() {
    const sm = saldoMap(), z = S.ui.zakat = S.ui.zakat || { kas: true, emas: true, inv: true, piut: true, perh: false, utang: true };
    const harga = N(S.ui.zHarga !== undefined ? S.ui.zHarga : setg('HARGA_EMAS')), nisabG = N(setg('NISAB_GRAM')) || 85;
    const kas = D('Rekening').filter(r => r.Aktif !== 'Tidak').reduce((s, r) => s + (sm[r.ID] || 0), 0) + sumBy(D('Investasi').filter(i => i.Instrumen === 'Deposito' && i.Status !== 'Ditutup'), 'Nilai_Terkini');
    const emasG = sumBy(D('Investasi').filter(i => i.Instrumen === 'Emas' && i.Status !== 'Ditutup'), 'Jumlah');
    const emas = harga ? emasG * harga : sumBy(D('Investasi').filter(i => i.Instrumen === 'Emas' && i.Status !== 'Ditutup'), 'Nilai_Terkini');
    const inv = sumBy(D('Investasi').filter(i => ['Saham', 'Reksa Dana', 'Obligasi'].indexOf(i.Instrumen) >= 0 && i.Status !== 'Ditutup'), 'Nilai_Terkini');
    const piut = sumBy(D('Piutang').filter(p => p.Status !== 'Lunas'), 'Sisa'), perh = sumBy(D('Aset').filter(a => a.Status === 'Aktif' && /perhiasan|emas/i.test(a.Jenis + a.Nama)), 'Nilai_Estimasi');
    const utang = sumBy(D('Utang').filter(u => u.Status !== 'Lunas'), 'Cicilan');
    const items = [['kas', 'Kas, tabungan & deposito', kas, 'banknote'], ['emas', `Emas investasi (${fmtD.format(emasG)} gram)`, emas, 'gem'], ['inv', 'Saham, reksa dana & obligasi', inv, 'chart-line'], ['piut', 'Piutang lancar', piut, 'handshake'], ['perh', 'Perhiasan (bila tidak dipakai rutin)', perh, 'star']];
    const total = items.reduce((s, x) => s + (z[x[0]] ? x[2] : 0), 0) - (z.utang ? utang : 0);
    const nisab = harga * nisabG, wajib = harga > 0 && total >= nisab, zakat = wajib ? Math.round(total * 0.025) : 0;
    return `${pageHead('Kalkulator Zakat Mal', 'Menghitung zakat dari harta yang sudah tercatat di SAKUKU, dibandingkan dengan nisab emas.')}
      <div style="max-width:820px;margin:0 auto" class="stack">
      <div class="card"><div class="fld"><label for="zHarga">Harga emas per gram (Rp) <span class="pill t-warn" style="margin-left:6px">diisi manual</span></label><div class="row"><div class="inp-group grow"><span class="pre">Rp</span><input id="zHarga" class="inp num" data-money inputmode="numeric" value="${harga ? fmtN.format(harga) : ''}" placeholder="Isi harga emas hari ini" data-input="zHarga"></div><button class="btn btn-secondary" data-act="zSave">${ic('save', 'sm')}Simpan</button></div><div class="help">Cek harga emas murni terbaru dari sumber resmi. Nisab = ${nisabG} gram × harga emas.</div></div></div>
      <div class="card"><div class="card-h"><h2>Harta yang Diperhitungkan</h2><span class="small muted">Diambil otomatis dari data</span></div>
        ${items.map(x => `<label class="row between" style="padding:12px 0;border-bottom:1px solid var(--border);cursor:pointer"><span class="row"><input type="checkbox" class="check" style="width:18px;height:18px;accent-color:var(--primary)" data-change="zToggle" data-k="${x[0]}" ${z[x[0]] ? 'checked' : ''}>${`<span class="icon-tile sm">${ic(x[3], 'sm')}</span>`}<span class="semi">${esc(x[1])}</span></span><b class="num nowrap">${rp(x[2])}</b></label>`).join('')}
        <label class="row between" style="padding:12px 0;cursor:pointer"><span class="row"><input type="checkbox" style="width:18px;height:18px;accent-color:var(--primary)" data-change="zToggle" data-k="utang" ${z.utang ? 'checked' : ''}><span class="icon-tile sm t-bad">${ic('minus', 'sm')}</span><span class="semi">Dikurangi utang jatuh tempo (cicilan bulan ini)</span></span><b class="num neg nowrap">− ${rp(utang)}</b></label></div>
      <div class="card ${wajib ? 'hero' : ''}"><div class="grid sm"><div class="c-4 stat"><span class="lbl">Total harta bersih</span><span class="val">${rp(total)}</span></div><div class="c-4 stat"><span class="lbl">Nisab (${nisabG} gram emas)</span><span class="val">${harga ? rp(nisab) : '—'}</span></div><div class="c-4 stat"><span class="lbl">Status</span><span>${!harga ? pill('Isi harga emas', 'warn') : wajib ? '<span class="pill" style="background:rgba(255,255,255,.25);color:#fff">Wajib Zakat</span>' : pill('Belum Mencapai Nisab', 'draft')}</span></div></div>
        <div class="divider" style="${wajib ? 'background:rgba(255,255,255,.25)' : ''}"></div><div class="row between wrap"><div class="stat"><span class="lbl">Zakat 2,5%</span><span class="val lg">${rp(zakat)}</span></div><div class="row wrap"><button class="btn ${wajib ? 'btn-secondary' : 'btn-primary'}" data-act="zCatat" data-v="${zakat}" ${zakat ? '' : 'disabled'}>${ic('hand-coins', 'sm')}Catat sebagai Pengeluaran Zakat</button></div></div></div>
      <p class="small muted">${ic('info', 'sm')} Zakat mal wajib bila harta telah mencapai nisab dan dimiliki selama satu tahun (haul). Untuk kepastian hukum, konsultasikan dengan ustaz atau lembaga amil zakat resmi.</p></div>`;
  }
});
INP.zHarga = debounce(el => { const d = el.value.replace(/\D/g, ''); el.value = d ? fmtN.format(Number(d)) : ''; S.ui.zHarga = N(d); rerender(); }, 400);
CHG.zToggle = el => { S.ui.zakat[el.dataset.k] = el.checked; rerender(); };
ACT.zSave = () => { const v = N(S.ui.zHarga !== undefined ? S.ui.zHarga : setg('HARGA_EMAS')); act('settingSave', { kv: { HARGA_EMAS: v } }, { msg: 'Harga emas disimpan', apply: () => { S.settings.HARGA_EMAS = v; } }); };
ACT.zCatat = el => formPengeluaran(null, { Kategori: 'Infaq, Sedekah & Zakat', Nominal: N(el.dataset.v), Keterangan: 'Zakat mal ' + today().slice(0, 4), Sumber_Dana: 'Kas Keluarga', Anggota: 'KELUARGA' });

/* ---------- Persiapan LHKPN (dilindungi OTP) ---------- */
view('lhkpn', {
  roles: SO,
  render() {
    const needOtp = setg('OTP_LHKPN') === 'Ya' && !S.lhkpnOk && S.user.Email;
    if (needOtp) return `${pageHead('Persiapan LHKPN', 'Inventarisasi data kekayaan untuk pengisian e-LHKPN.', '', { badge: pill('Dilindungi OTP', 'ok', 'lock') })}
      <div class="card" style="max-width:480px;margin:24px auto;text-align:center"><span class="icon-tile lg" style="margin:0 auto 14px;width:64px;height:64px;border-radius:18px">${ic('lock', 'xl')}</span><h2>Modul ini dilindungi OTP</h2><p class="muted mt-8">Kami akan mengirim kode 6 digit ke email ${esc(S.user.Email.replace(/^(.).*(.@.*)$/, '$1***$2'))}.</p>
        <div id="lhOtp" class="mt-16" hidden>${pinBoxes('lh')}<div id="lhErr" class="callout t-bad mt-12" hidden></div></div>
        <button class="btn btn-primary btn-block mt-16" data-act="lhSend" id="lhBtn">${ic('mail', 'sm')}Kirim kode OTP</button></div>`;
    const L = lhkpnData(), y = N(today().slice(0, 4)), lastDec = D('Snapshot_Kekayaan').find(s => s.Periode === (y - 1) + '-12');
    const prof = (S.lhkpn && S.lhkpn.profil) || { nama: setg('LHKPN_NAMA'), nip: setg('LHKPN_NIP'), jabatan: setg('LHKPN_JABATAN'), instansi: setg('LHKPN_INSTANSI') };
    const incomplete = L.items.filter(x => x.lengkap.pct < 100);
    const yr = String(y);
    const pms = D('Pemasukan').filter(r => !isAdj(r) && String(r.Tanggal).startsWith(yr)), pgl = D('Pengeluaran').filter(r => !isAdj(r) && String(r.Tanggal).startsWith(yr));
    const kerja = sumBy(pms.filter(r => ['Gaji Suami', 'Tunjangan Suami', 'Honorarium', 'Penghasilan Istri'].indexOf(r.Kategori) >= 0), 'Nominal'), lain = sumBy(pms, 'Nominal') - kerja;
    const cicil = sumBy(pgl.filter(r => r.Kategori === 'Cicilan & Pembayaran Utang'), 'Nominal'), rutin = sumBy(pgl, 'Nominal') - cicil;
    const lepas = D('Aset_Riwayat').filter(r => r.Jenis === 'Pelepasan' && String(r.Tanggal).startsWith(yr)).map(r => ({ n: (D('Aset').find(a => a.ID === r.Aset_ID) || {}).Nama || r.Aset_ID, t: r.Tanggal, v: r.Nilai_Baru })).concat(D('Investasi_Transaksi').filter(r => r.Jenis === 'Jual' && String(r.Tanggal).startsWith(yr)).map(r => ({ n: 'Penjualan ' + ((D('Investasi').find(i => i.ID === r.Investasi_ID) || {}).Nama || ''), t: r.Tanggal, v: r.Nominal })));
    const sect = (k, list, total, color, icon) => `<div class="accordion ${S.ui.open['lh' + k] ? 'open' : ''}"><div class="acc-h" data-act="accToggle" data-k="lh${esc(k)}" role="button" tabindex="0"><span class="icon-tile" style="background:${tint(color, 18)};color:${deep(color)}">${ic(icon)}</span><b class="grow">${esc(k)}</b><span class="pill t-draft">${list.length} item</span><b class="num ${k === 'Utang' ? 'neg' : ''}">${rp(total)}</b><span class="chev">${ic('chevron-down')}</span></div>
      <div class="acc-b">${list.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Uraian</th><th class="hide-sm">Atas nama</th><th>Lokasi / Nomor</th><th class="hide-sm">Tahun</th><th class="hide-sm">Asal-usul</th><th class="num hide-sm">Perolehan</th><th class="num">Nilai dilaporkan</th><th>Status</th></tr></thead><tbody>${list.map(x => `<tr ${x.src === 'Aset' ? `data-go="aset-form" data-p='${attrP({ id: x.id })}' style="cursor:pointer"` : ''}><td><b>${esc(x.uraian)}</b><div class="xs muted">${esc(x.src)}</div></td><td class="hide-sm">${esc(uName(x.atas) || '—')}</td><td class="small">${esc(x.lokasi || '—')}</td><td class="hide-sm">${esc(x.tahun || '—')}</td><td class="hide-sm small">${esc(x.asal || '—')}</td><td class="num hide-sm">${rp(x.perolehan)}</td><td class="num"><b>${rp(x.nilai)}</b></td><td>${x.lengkap.pct >= 100 ? pill('Lengkap', 'ok') : `<span data-tip="${esc('Belum: ' + x.lengkap.missing.join(', '))}">${pill('Belum Lengkap', 'warn')}</span>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted" style="padding:16px 18px">Tidak ada harta pada kelompok ini.</p>'}</div></div>`;
    return `${pageHead('Persiapan LHKPN — Tahun Lapor ' + y, 'Rekap inventarisasi harta, utang, dan kas keluarga sebagai bahan pengisian e-LHKPN.', `<button class="btn btn-secondary" data-act="lhExport" data-fmt="xlsx">${ic('file-spreadsheet', 'sm')}Unduh Excel</button><button class="btn btn-primary" data-act="lhExport" data-fmt="pdf">${ic('printer', 'sm')}Unduh PDF</button>`, { badge: pill('Dilindungi OTP', 'ok', 'lock') })}
      <div class="stack"><div class="callout t-info">${ic('info')}<span class="small">Modul ini adalah <b>alat bantu inventarisasi dan persiapan data</b>, bukan pengganti e-LHKPN resmi KPK. Klasifikasi dan isian wajib diverifikasi terhadap formulir, ketentuan, dan panduan LHKPN yang berlaku saat pengisian.</span></div>
      <div class="kpi-row"><div class="card stat-card"><span class="lbl muted small semi">Kesiapan Data</span><div class="row">${ring(L.pct, { size: 70 })}<div class="col"><b>${L.lengkap} dari ${L.items.length} item</b><span class="xs muted">lengkap</span></div></div></div>
        ${statCard({ label: 'Total Harta', icon: 'landmark', value: rpk(L.totalHarta), foot: LHKPN_GROUPS.length + ' kelompok' })}${statCard({ label: 'Total Utang', icon: 'receipt', color: '#E5806A', value: rpk(L.totalUtang), foot: L.utang.length + ' fasilitas' })}
        ${statCard({ label: 'Kekayaan Bersih', icon: 'shield-check', value: rpk(L.net), cls: 'hero', foot: 'Nilai ' + y })}${statCard({ label: 'Perubahan dari Tahun Lalu', icon: 'trending-up', color: '#4F9AB0', value: lastDec ? `<span class="${L.net >= N(lastDec.Net_Worth) ? 'pos' : 'neg'}">${rp(L.net - N(lastDec.Net_Worth), true)}</span>` : '—', foot: lastDec ? 'vs Desember ' + (y - 1) : 'Belum ada snapshot Desember ' + (y - 1) })}</div>
      <div class="grid"><div class="c-8 stack sm">${LHKPN_GROUPS.map(k => sect(k, L.g[k], sumBy(L.g[k], 'nilai'), GROUP_COLOR[k], GROUP_ICON[k])).join('')}${sect('Utang', L.utang, L.totalUtang, GROUP_COLOR.Utang, 'receipt')}
          <div class="card"><div class="card-h"><h2>Penerimaan & Pengeluaran Kas Tahun ${y}</h2></div><div class="grid sm"><div class="c-6"><div class="lbl-txt mb-8">Penerimaan</div><dl class="kv"><dt>Dari pekerjaan</dt><dd class="num">${rp(kerja)}</dd><dt>Usaha, properti & lainnya</dt><dd class="num">${rp(lain)}</dd><dt><b>Total penerimaan</b></dt><dd class="num pos">${rp(kerja + lain)}</dd></dl></div><div class="c-6"><div class="lbl-txt mb-8">Pengeluaran</div><dl class="kv"><dt>Pengeluaran rutin</dt><dd class="num">${rp(rutin)}</dd><dt>Pembayaran utang</dt><dd class="num">${rp(cicil)}</dd><dt><b>Total pengeluaran</b></dt><dd class="num neg">${rp(rutin + cicil)}</dd></dl></div></div></div>
          <div class="card"><div class="card-h"><h2>Pelepasan Harta ${y}</h2></div>${lepas.length ? `<div class="tx-list">${lepas.map(l => `<div class="tx"><span class="icon-tile sm t-warn">${ic('arrow-up-right', 'sm')}</span><div class="meta"><div class="t">${esc(l.n)}</div><div class="s">${tgl(l.t)}</div></div><div class="amt">${rp(l.v)}</div></div>`).join('')}</div>` : '<p class="small muted">Tidak ada harta yang dilepas tahun ini.</p>'}</div></div>
        <div class="c-4 stack"><div class="card"><div class="card-h"><h2>Data Wajib Lapor</h2><button class="btn-icon" data-act="lhProfil" aria-label="Ubah">${ic('pencil', 'sm')}</button></div><dl class="kv"><dt>Nama</dt><dd>${esc(prof.nama || '—')}</dd><dt>NIP</dt><dd>${esc(prof.nip || '—')}</dd><dt>Jabatan</dt><dd>${esc(prof.jabatan || '—')}</dd><dt>Instansi</dt><dd>${esc(prof.instansi || '—')}</dd></dl></div>
          <div class="card"><div class="card-h"><div class="row"><span class="icon-tile sm t-info">${ic('clipboard-check', 'sm')}</span><div><h2>Data Belum Lengkap</h2><div class="sub">${incomplete.length} item perlu ditinjau</div></div></div></div>${incomplete.length ? `<div class="stack sm">${incomplete.slice(0, 8).map(x => `<div class="notif" style="flex-direction:column;cursor:default"><span class="xs muted">${esc(x.src === 'Aset' ? (D('Aset').find(a => a.ID === x.id) || {}).Kelompok_LHKPN : x.src)}</span><b class="small">${esc(x.uraian)}</b><span class="xs muted">${esc(x.lengkap.missing.join(', '))}</span>${x.src === 'Aset' ? `<button class="btn btn-secondary btn-xs mt-8" style="align-self:flex-end" data-go="aset-form" data-p='${attrP({ id: x.id })}'>Lengkapi</button>` : ''}</div>`).join('')}</div>` : emptyState({ icon: 'circle-check', title: 'Semua data lengkap' })}<div class="row small muted mt-16">${ic('shield-check', 'sm')}Berkas tersimpan privat di Google Drive keluarga.</div></div>
          <div class="card"><div class="card-h"><h2>Tahun Lalu vs Tahun Ini</h2></div>${lastDec ? `<table class="tbl compact"><thead><tr><th></th><th class="num">Des ${y - 1}</th><th class="num">${y}</th></tr></thead><tbody>${[['Kas', 'Total_Kas', networth().kas], ['Investasi', 'Total_Investasi', networth().investasi], ['Aset', 'Total_Aset', networth().aset], ['Utang', 'Total_Utang', networth().utang], ['Bersih', 'Net_Worth', networth().net]].map(r => `<tr><td>${r[0]}</td><td class="num">${rpk(lastDec[r[1]])}</td><td class="num"><b>${rpk(r[2])}</b></td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Snapshot Desember tahun lalu belum tersedia.</p>'}</div></div></div></div>`;
  },
  mount(root) {
    const box = $('[data-pin="lh"]', root);
    if (box) S.__lhPin = bindPin(box, code => verifyLh(code));
  }
});
ACT.accToggle = el => { S.ui.open[el.dataset.k] = !S.ui.open[el.dataset.k]; el.closest('.accordion').classList.toggle('open'); };
ACT.lhSend = async el => {
  try { const r = await busy(el, server('otpRequest')); $('#lhOtp').hidden = false; el.innerHTML = ic('refresh-cw', 'sm') + 'Kirim ulang kode'; toast('Kode OTP dikirim ke ' + r.email, 'ok'); S.__lhPin && S.__lhPin.focus(); }
  catch (e) { toast(e.message, 'err'); }
};
async function verifyLh(code) {
  try { const r = await server('otpVerify', { code }); S.lhkpnOk = true; S.lhkpn = r; toast('Akses LHKPN dibuka', 'ok'); rerender(); }
  catch (e) { const er = $('#lhErr'); if (er) { er.innerHTML = ic('circle-alert') + esc(e.message); er.hidden = false; } S.__lhPin && S.__lhPin.clear(); }
}
ACT.lhProfil = () => openForm({ title: 'Data Wajib Lapor', rec: { LHKPN_NAMA: setg('LHKPN_NAMA'), LHKPN_NIP: setg('LHKPN_NIP'), LHKPN_JABATAN: setg('LHKPN_JABATAN'), LHKPN_INSTANSI: setg('LHKPN_INSTANSI') },
  intro: `<p class="small muted mb-16">NIK dan NPWP tidak disimpan di SAKUKU demi keamanan.</p>`,
  fields: [{ k: 'LHKPN_NAMA', l: 'Nama lengkap' }, { k: 'LHKPN_NIP', l: 'NIP' }, { k: 'LHKPN_JABATAN', l: 'Jabatan' }, { k: 'LHKPN_INSTANSI', l: 'Instansi / unit kerja' }],
  onSubmit: v => act('settingSave', { kv: v }, { msg: 'Data wajib lapor disimpan', apply: () => { Object.assign(S.settings, v); if (S.lhkpn) S.lhkpn.profil = { nama: v.LHKPN_NAMA, nip: v.LHKPN_NIP, jabatan: v.LHKPN_JABATAN, instansi: v.LHKPN_INSTANSI }; } }) });
ACT.lhExport = el => {
  const L = lhkpnData(), rows = [];
  LHKPN_GROUPS.forEach(k => L.g[k].forEach(x => rows.push([k, x.uraian, uName(x.atas), x.lokasi, x.tahun, x.asal, x.perolehan, x.nilai, x.lengkap.pct >= 100 ? 'Lengkap' : 'Belum lengkap: ' + x.lengkap.missing.join(', ')])));
  L.utang.forEach(x => rows.push(['Utang', x.uraian, uName(x.atas), x.lokasi, x.tahun, '', x.perolehan, x.nilai, 'Lengkap']));
  rows.push(['', 'TOTAL HARTA', '', '', '', '', '', L.totalHarta, ''], ['', 'TOTAL UTANG', '', '', '', '', '', L.totalUtang, ''], ['', 'KEKAYAAN BERSIH', '', '', '', '', '', L.net, '']);
  const head = ['Kelompok', 'Uraian', 'Atas Nama', 'Lokasi/Nomor', 'Tahun', 'Asal-usul', 'Nilai Perolehan', 'Nilai Dilaporkan', 'Status'];
  const title = 'Inventarisasi Persiapan LHKPN ' + today().slice(0, 4), sub = [setg('LHKPN_NAMA'), setg('LHKPN_JABATAN'), setg('LHKPN_INSTANSI')].filter(Boolean).join(' · ') + ' · Alat bantu, bukan pengganti e-LHKPN';
  if (el.dataset.fmt === 'xlsx') exportXlsx(title, head, rows); else exportPdf(title, sub, head, rows);
};

/* ---------- Laporan Keuangan ---------- */
const REPORTS = [['pemasukan', 'Laporan Pemasukan', 'trending-up', SI], ['pengeluaran', 'Laporan Pengeluaran', 'trending-down', SI], ['anggaran', 'Realisasi Anggaran', 'chart-pie', SI], ['nafkah', 'Penggunaan Nafkah', 'hand-heart', SI], ['tabungan', 'Laporan Tabungan', 'piggy-bank', SI], ['investasi', 'Laporan Investasi', 'chart-line', SO], ['utang', 'Utang & Piutang', 'receipt', SO], ['aset', 'Aset Keluarga', 'landmark', SO], ['kekayaan', 'Kekayaan Bersih', 'chart-column', SO], ['lhkpn', 'Persiapan LHKPN', 'file-text', SO]];
view('laporan', {
  roles: SI,
  render() {
    const list = REPORTS.filter(r => r[3].indexOf(role()) >= 0), k = list.find(r => r[0] === S.ui.tab.rpt) ? S.ui.tab.rpt : list[0][0];
    const from = S.ui.rFrom || addM(S.periode, -2), to = S.ui.rTo || S.periode, inR = d => { const m = ymOf(d); return m >= from && m <= to; };
    const months = []; for (let m = from; m <= to; m = addM(m, 1)) { months.push(m); if (months.length > 36) break; }
    const per = from === to ? bulan(from) : `${bulan(from)} – ${bulan(to)}`;
    let chart = '', tbl = '';
    const T = (cfg) => table('rpt-' + k, Object.assign({ title: (list.find(r => r[0] === k) || [])[1], subtitle: per, pageSize: 25 }, cfg));
    if (k === 'pemasukan' || k === 'pengeluaran') {
      const src = k === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran', rows = D(src).filter(r => !isAdj(r) && inR(r.Tanggal));
      const byK = {}; rows.forEach(r => { byK[r.Kategori] = (byK[r.Kategori] || 0) + N(r.Nominal); });
      chart = months.length > 1 ? chBars({ labels: months.map(bulanS), series: [{ name: src, values: months.map(m => sumBy(rows.filter(r => ymOf(r.Tanggal) === m), 'Nominal')), color: k === 'pemasukan' ? '#5BB98B' : '#9ED3E3' }], h: 220 }) : chBars({ labels: Object.keys(byK), series: [{ name: src, values: Object.values(byK), colors: Object.keys(byK).map(x => katOf(x, src).Warna) }], h: 220 });
      tbl = T({ rows, sort: { k: 'Tanggal', d: -1 }, filters: [{ k: 'Kategori', l: 'Kategori', opts: Object.keys(byK) }, { k: k === 'pemasukan' ? 'Penerima' : 'Anggota', l: 'Anggota', opts: memberOptions(true) }, { k: 'Rekening', l: 'Rekening', opts: rekOptions() }],
        cols: [{ k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal), x: r => r.Tanggal }, { k: 'Kategori', l: 'Kategori', f: r => catPill(r.Kategori, src), x: r => r.Kategori }, { k: 'Ket', l: 'Keterangan', f: r => esc((k === 'pemasukan' ? r.Sumber : r.Keterangan) || '—'), x: r => k === 'pemasukan' ? r.Sumber : r.Keterangan, s: false },
          { k: 'Anggota', l: 'Anggota', f: r => esc(uName(r.Penerima || r.Anggota)), x: r => uName(r.Penerima || r.Anggota), hideSm: true }, { k: 'Rekening', l: 'Rekening', f: r => esc(rekName(r.Rekening)), x: r => rekName(r.Rekening), hideSm: true }, { k: 'Nominal', l: 'Nominal', num: true, f: r => `<b>${rp(r.Nominal)}</b>`, s: r => N(r.Nominal), x: r => N(r.Nominal) }],
        foot: rs => `<td colspan="5">Total</td><td class="num">${rp(sumBy(rs, 'Nominal'))}</td>` });
    } else if (k === 'anggaran') {
      const rows = months.flatMap(m => anggaranRows(m).map(a => Object.assign({}, a, { ID: a.ID + m }))), ks = uniq(rows.map(r => r.Kategori)).filter(x => x !== 'Nafkah');
      chart = chBars({ labels: ks, series: [{ name: 'Pagu', values: ks.map(x => sumBy(rows.filter(r => r.Kategori === x), 'Pagu')), color: '#CFE9DB' }, { name: 'Realisasi', values: ks.map(x => sumBy(rows.filter(r => r.Kategori === x), 'real')), color: '#5BB98B' }], h: 230 });
      tbl = T({ rows, sort: { k: 'pct', d: -1 }, filters: [{ k: 'status', l: 'Status', opts: ['Aman', 'Mendekati Batas', 'Terlampaui'] }],
        cols: [{ k: 'Periode', l: 'Periode', f: r => esc(bulan(r.Periode)), x: r => r.Periode }, { k: 'Kategori', l: 'Kategori' }, { k: 'Pagu', l: 'Pagu', num: true, f: r => rp(r.Pagu), x: r => N(r.Pagu), s: r => N(r.Pagu) }, { k: 'real', l: 'Realisasi', num: true, f: r => rp(r.real), x: r => r.real }, { k: 'sisa', l: 'Sisa', num: true, f: r => rp(r.sisa), x: r => r.sisa }, { k: 'pct', l: '%', num: true, f: r => Math.round(r.pct) + '%', x: r => Math.round(r.pct) }, { k: 'status', l: 'Status', f: r => pill(r.status, r.tone), x: r => r.status }] });
    } else if (k === 'nafkah') {
      const rows = D('Nafkah').filter(n => n.Periode >= from && n.Periode <= to).map(n => { const i = nafkahInfo(n); return { ID: n.ID, Periode: n.Periode, Nominal: N(n.Nominal), ditransfer: i.ditransfer, realisasi: i.realisasi, sisa: i.sisa, Status: n.Status }; });
      chart = chBars({ labels: rows.map(r => bulanS(r.Periode)), series: [{ name: 'Nafkah', values: rows.map(r => r.Nominal), color: '#CFE9DB' }, { name: 'Realisasi', values: rows.map(r => r.realisasi), color: '#5BB98B' }], h: 220 });
      tbl = T({ rows, sort: { k: 'Periode', d: -1 }, cols: [{ k: 'Periode', l: 'Periode', f: r => esc(bulan(r.Periode)), x: r => r.Periode }, { k: 'Nominal', l: 'Nafkah', num: true, f: r => rp(r.Nominal), x: r => r.Nominal }, { k: 'ditransfer', l: 'Ditransfer', num: true, f: r => rp(r.ditransfer), x: r => r.ditransfer }, { k: 'realisasi', l: 'Realisasi', num: true, f: r => rp(r.realisasi), x: r => r.realisasi }, { k: 'sisa', l: 'Sisa', num: true, f: r => `<span class="${r.sisa < 0 ? 'neg' : 'pos'}">${rp(r.sisa)}</span>`, x: r => r.sisa }, { k: 'Status', l: 'Status', f: r => statusPill(r.Status), x: r => r.Status }],
        foot: rs => `<td>Total</td><td class="num">${rp(sumBy(rs, 'Nominal'))}</td><td class="num">${rp(sumBy(rs, 'ditransfer'))}</td><td class="num">${rp(sumBy(rs, 'realisasi'))}</td><td class="num">${rp(sumBy(rs, 'sisa'))}</td><td></td>` });
    } else if (k === 'tabungan') {
      const rows = D('Tujuan_Keuangan').map(t => { const i = tujuanInfo(t); return { ID: t.ID, Nama: t.Nama, Pemilik: t.Pemilik, Target: N(t.Target), saved: i.saved, p: i.p, eta: i.eta, periode: sumBy(i.st.filter(s => inR(s.Tanggal)), 'Nominal') }; });
      chart = chBars({ labels: rows.map(r => r.Nama), series: [{ name: 'Target', values: rows.map(r => r.Target), color: '#CFE9DB' }, { name: 'Terkumpul', values: rows.map(r => r.saved), color: '#5BB98B' }], h: 220 });
      tbl = T({ rows, cols: [{ k: 'Nama', l: 'Tujuan', f: r => `<b>${esc(r.Nama)}</b>`, x: r => r.Nama }, { k: 'Pemilik', l: 'Pemilik', f: r => esc(uName(r.Pemilik)), x: r => uName(r.Pemilik) }, { k: 'Target', l: 'Target', num: true, f: r => rp(r.Target), x: r => r.Target }, { k: 'saved', l: 'Terkumpul', num: true, f: r => rp(r.saved), x: r => r.saved }, { k: 'periode', l: 'Setoran periode', num: true, f: r => rp(r.periode), x: r => r.periode }, { k: 'p', l: 'Capaian', num: true, f: r => r.p + '%', x: r => r.p }, { k: 'eta', l: 'Estimasi', f: r => esc(r.eta ? bulan(r.eta) : '—'), x: r => r.eta || '' }] });
    } else if (k === 'investasi') {
      const rows = D('Investasi'); const g = INSTR.map(x => sumBy(rows.filter(r => r.Instrumen === x && r.Status !== 'Ditutup'), 'Nilai_Terkini'));
      chart = chBars({ labels: INSTR, series: [{ name: 'Nilai terkini', values: g, colors: PAL }], h: 220 });
      tbl = T({ rows, cols: [{ k: 'Instrumen', l: 'Instrumen' }, { k: 'Nama', l: 'Nama', f: r => `<b>${esc(r.Nama)}</b>`, x: r => r.Nama }, { k: 'Jumlah', l: 'Jumlah', num: true, f: r => fmtD.format(N(r.Jumlah)) + ' ' + esc(r.Satuan || ''), x: r => N(r.Jumlah) }, { k: 'Nilai_Perolehan', l: 'Perolehan', num: true, f: r => rp(r.Nilai_Perolehan), x: r => N(r.Nilai_Perolehan) }, { k: 'Nilai_Terkini', l: 'Terkini', num: true, f: r => rp(r.Nilai_Terkini), x: r => N(r.Nilai_Terkini) }, { k: 'gl', l: 'Untung/Rugi', num: true, f: r => rp(N(r.Nilai_Terkini) - N(r.Nilai_Perolehan), true), x: r => N(r.Nilai_Terkini) - N(r.Nilai_Perolehan) }],
        foot: rs => `<td colspan="3">Total</td><td class="num">${rp(sumBy(rs, 'Nilai_Perolehan'))}</td><td class="num">${rp(sumBy(rs, 'Nilai_Terkini'))}</td><td class="num">${rp(sumBy(rs, 'Nilai_Terkini') - sumBy(rs, 'Nilai_Perolehan'), true)}</td>` });
    } else if (k === 'utang') {
      const rows = D('Utang').map(u => ({ ID: u.ID, Tipe: 'Utang', Nama: u.Jenis + ' — ' + u.Kreditur, Pokok: N(u.Pokok), Sisa: N(u.Sisa), Cicilan: N(u.Cicilan), Status: u.Status })).concat(D('Piutang').map(p => ({ ID: p.ID, Tipe: 'Piutang', Nama: p.Jenis + ' — ' + p.Debitur, Pokok: N(p.Nominal), Sisa: N(p.Sisa), Cicilan: 0, Status: p.Status })));
      chart = chBars({ labels: rows.map(r => r.Nama), series: [{ name: 'Sisa', values: rows.map(r => r.Sisa), colors: rows.map(r => r.Tipe === 'Utang' ? '#E5806A' : '#4F9AB0') }], h: 220 });
      tbl = T({ rows, filters: [{ k: 'Tipe', l: 'Tipe', opts: ['Utang', 'Piutang'] }], cols: [{ k: 'Tipe', l: 'Tipe', f: r => pill(r.Tipe, r.Tipe === 'Utang' ? 'bad' : 'info'), x: r => r.Tipe }, { k: 'Nama', l: 'Uraian' }, { k: 'Pokok', l: 'Pokok/Nominal', num: true, f: r => rp(r.Pokok), x: r => r.Pokok }, { k: 'Cicilan', l: 'Cicilan', num: true, f: r => rp(r.Cicilan), x: r => r.Cicilan }, { k: 'Sisa', l: 'Sisa', num: true, f: r => `<b>${rp(r.Sisa)}</b>`, x: r => r.Sisa }, { k: 'Status', l: 'Status', f: r => statusPill(r.Status), x: r => r.Status }] });
    } else if (k === 'aset') {
      const rows = D('Aset');
      chart = chBars({ labels: LHKPN_GROUPS, series: [{ name: 'Nilai', values: LHKPN_GROUPS.map(g => sumBy(rows.filter(a => a.Kelompok_LHKPN === g && a.Status === 'Aktif'), 'Nilai_Estimasi')), colors: LHKPN_GROUPS.map(g => GROUP_COLOR[g]) }], h: 220 });
      tbl = T({ rows, filters: [{ k: 'Kelompok_LHKPN', l: 'Kelompok', opts: LHKPN_GROUPS }, { k: 'Status', l: 'Status', opts: ['Aktif', 'Menunggu', 'Dilepas'] }], cols: [{ k: 'Nama', l: 'Aset', f: r => `<b>${esc(r.Nama)}</b>`, x: r => r.Nama }, { k: 'Kelompok_LHKPN', l: 'Kelompok' }, { k: 'Atas_Nama', l: 'Atas nama', f: r => esc(uName(r.Atas_Nama)), x: r => uName(r.Atas_Nama) }, { k: 'Tahun_Perolehan', l: 'Tahun' }, { k: 'Harga_Perolehan', l: 'Perolehan', num: true, f: r => rp(r.Harga_Perolehan), x: r => N(r.Harga_Perolehan) }, { k: 'Nilai_Estimasi', l: 'Estimasi', num: true, f: r => rp(r.Nilai_Estimasi), x: r => N(r.Nilai_Estimasi) }, { k: 'Status', l: 'Status', f: r => statusPill(r.Status), x: r => r.Status }] });
    } else if (k === 'kekayaan') {
      const s = snapSeries(); chart = chArea({ labels: s.map(x => bulanS(x.p)), series: [{ name: 'Net worth', values: s.map(x => x.net), color: '#2E7D57' }], h: 230, zero: false });
      tbl = T({ rows: s.slice().reverse().map(x => Object.assign({ ID: x.p }, x)), cols: [{ k: 'p', l: 'Periode', f: r => esc(bulan(r.p)), x: r => r.p }, { k: 'kas', l: 'Kas', num: true, f: r => rp(r.kas), x: r => r.kas }, { k: 'inv', l: 'Investasi', num: true, f: r => rp(r.inv), x: r => r.inv }, { k: 'aset', l: 'Aset', num: true, f: r => rp(r.aset), x: r => r.aset }, { k: 'utang', l: 'Utang', num: true, f: r => rp(r.utang), x: r => r.utang }, { k: 'net', l: 'Net worth', num: true, f: r => `<b>${rp(r.net)}</b>`, x: r => r.net }] });
    } else if (k === 'lhkpn') {
      if (setg('OTP_LHKPN') === 'Ya' && !S.lhkpnOk && S.user.Email) tbl = emptyState({ icon: 'lock', title: 'Buka modul Persiapan LHKPN terlebih dahulu', text: 'Laporan ini memerlukan verifikasi OTP.', cta: `<button class="btn btn-primary btn-sm" data-go="lhkpn">Buka Persiapan LHKPN</button>` });
      else { const L = lhkpnData(); const rows = L.items.map((x, i) => Object.assign({ ID: 'L' + i, grp: x.src === 'Utang' ? 'Utang' : LHKPN_GROUPS.find(g => L.g[g].indexOf(x) >= 0) }, x)); chart = chBars({ labels: LHKPN_GROUPS.concat(['Utang']), series: [{ name: 'Nilai', values: LHKPN_GROUPS.map(g => sumBy(L.g[g], 'nilai')).concat([L.totalUtang]), colors: LHKPN_GROUPS.concat(['Utang']).map(g => GROUP_COLOR[g]) }], h: 220 });
        tbl = T({ rows, filters: [{ k: 'grp', l: 'Kelompok', opts: LHKPN_GROUPS.concat(['Utang']) }], cols: [{ k: 'grp', l: 'Kelompok' }, { k: 'uraian', l: 'Uraian', f: r => `<b>${esc(r.uraian)}</b>`, x: r => r.uraian }, { k: 'lokasi', l: 'Lokasi/Nomor' }, { k: 'tahun', l: 'Tahun' }, { k: 'nilai', l: 'Nilai', num: true, f: r => rp(r.nilai), x: r => r.nilai }, { k: 'st', l: 'Status', f: r => r.lengkap.pct >= 100 ? pill('Lengkap', 'ok') : pill('Belum lengkap', 'warn'), x: r => r.lengkap.pct >= 100 ? 'Lengkap' : 'Belum lengkap' }] }); }
    }
    const periodless = ['tabungan', 'investasi', 'utang', 'aset', 'kekayaan', 'lhkpn'].indexOf(k) >= 0;
    return `${pageHead('Laporan Keuangan', 'Laporan dengan grafik, tabel berfilter, dan unduhan Excel/PDF.')}
      <div class="side-layout"><div class="side"><div class="card tight"><div class="vtabs" role="tablist">${list.map(r => `<button role="tab" aria-selected="${r[0] === k}" class="${r[0] === k ? 'on' : ''}" data-act="rptSel" data-k="${r[0]}">${ic(r[2], 'sm')}${esc(r[1])}</button>`).join('')}</div></div></div>
      <div id="rptMain"><div class="stack"><div class="card"><div class="card-h"><div><h2>${esc((list.find(r => r[0] === k) || [])[1])}</h2><div class="sub">${periodless ? 'Posisi saat ini' : esc(per)}</div></div>${!periodless ? `<div class="row wrap"><label class="small muted">Dari <input type="month" class="inp" style="width:auto;height:36px" value="${from}" data-change="rptRange" data-k="rFrom"></label><label class="small muted">s.d. <input type="month" class="inp" style="width:auto;height:36px" value="${to}" data-change="rptRange" data-k="rTo"></label></div>` : ''}</div><div data-export-chart>${chart}</div></div>
      <div class="card flat">${tbl}</div></div></div></div>`;
  }
});
ACT.rptSel = el => { S.ui.tab.rpt = el.dataset.k; rerender(); };
CHG.rptRange = el => { S.ui[el.dataset.k] = el.value; if (S.ui.rFrom && S.ui.rTo && S.ui.rFrom > S.ui.rTo) { const t = S.ui.rFrom; S.ui.rFrom = S.ui.rTo; S.ui.rTo = t; } rerender(); };

/* ---------- Kalender & Pengingat ---------- */
const PNG_JENIS = ['Listrik & Air', 'Internet', 'Cicilan', 'Sekolah Anak', 'Transfer Nafkah', 'Asuransi', 'Jatuh Tempo Deposito', 'Evaluasi Anggaran', 'Pajak', 'Lainnya'];
const PNG_COLOR = { 'Listrik & Air': '#E0A43B', Internet: '#4F9AB0', Cicilan: '#E5806A', 'Sekolah Anak': '#9B87D9', 'Transfer Nafkah': '#5BB98B', Asuransi: '#58C2B0', 'Jatuh Tempo Deposito': '#6F5BB0', 'Evaluasi Anggaran': '#2E7D57', Pajak: '#8FA79B', Lainnya: '#E06C8B' };
view('kalender', {
  roles: ALL,
  render() {
    const m = S.ui.calM || today().slice(0, 7), sel = S.ui.calD || today();
    const first = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const evs = dueItems(45, m + '-01').concat(dueItems(45, addM(m, -1) + '-20')).reduce((a, e) => { if (!a.some(x => x.title === e.title && x.date === e.date)) a.push(e); return a; }, []);
    const byDay = {}; evs.forEach(e => { (byDay[e.date] = byDay[e.date] || []).push(e); });
    if (isS()) D('Nafkah').filter(n => n.Periode === m).forEach(n => { const d = m + '-01'; (byDay[d] = byDay[d] || []).push({ title: 'Nafkah ' + bulan(m), icon: 'hand-heart', src: 'Nafkah', nominal: N(n.Nominal) }); });
    const cells = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(localISO(d)); }
    const up = dueItems(30), list = D('Pengingat');
    const canEdit = r => isS() || r.Dibuat_Oleh === S.user.ID;
    return `${pageHead(isA() ? 'Pengingatku' : 'Kalender & Pengingat', 'Tagihan, cicilan, sekolah, nafkah, asuransi, dan jatuh tempo deposito.', !isA() ? `<button class="btn btn-primary" data-act="pngAdd">${ic('plus', 'sm')}Tambah Pengingat</button>` : '')}
      <div class="grid"><div class="c-8 card"><div class="card-h"><div class="row"><button class="btn-icon" data-act="calNav" data-k="-1" aria-label="Bulan sebelumnya">${ic('chevron-left')}</button><h2 style="min-width:128px;text-align:center">${esc(bulan(m))}</h2><button class="btn-icon" data-act="calNav" data-k="1" aria-label="Bulan berikutnya">${ic('chevron-right')}</button></div><button class="btn btn-secondary btn-sm" data-act="calNav" data-k="0">Hari ini</button></div>
        <div class="cal">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(h => `<div class="dh">${h}</div>`).join('')}${cells.map(d => { const e = byDay[d] || []; return `<div class="d ${d.slice(0, 7) !== m ? 'out' : ''} ${d === today() ? 'today' : ''} ${d === sel ? 'sel' : ''}" data-act="calDay" data-d="${d}" role="button" tabindex="0" aria-label="${tgl(d)}, ${e.length} acara"><span class="n">${N(d.slice(8))}</span>${e.slice(0, 2).map(x => `<span class="ev" style="background:${tint(PNG_COLOR[x.ref ? x.ref.Jenis : ''] || (x.src === 'Utang' ? '#E5806A' : '#5BB98B'), 20)};color:${deep(PNG_COLOR[x.ref ? x.ref.Jenis : ''] || (x.src === 'Utang' ? '#E5806A' : '#5BB98B'))}">${esc(x.title)}</span>`).join('')}${e.length > 2 ? `<span class="xs muted">+${e.length - 2}</span>` : ''}<span class="dots">${e.map(() => '<span class="catdot" style="width:6px;height:6px;background:var(--brand)"></span>').join('')}</span></div>`; }).join('')}</div>
        <div class="mt-16"><h3 class="mb-8">${tgl(sel)}</h3>${(byDay[sel] || []).length ? `<div class="tx-list">${byDay[sel].map(e => `<div class="tx"><span class="icon-tile sm">${ic(e.icon, 'sm')}</span><div class="meta"><div class="t">${esc(e.title)}</div><div class="s">${esc(e.src)}${e.ref ? ' · ' + jamOf(e.ref) + ' WIT · ' + esc(kanalList(e.ref.Kanal).join(', ')) : ''}</div></div>${e.nominal ? `<div class="amt">${rp(e.nominal)}</div>` : ''}</div>`).join('')}</div>` : '<p class="small muted">Tidak ada acara.</p>'}</div></div>
      <div class="c-4 stack"><div class="card"><div class="card-h"><h2>30 Hari ke Depan</h2></div>${up.length ? `<div class="tx-list">${up.map(e => `<div class="tx"><span class="pill ${e.days <= 3 ? 't-bad' : e.days <= 7 ? 't-warn' : 't-draft'}" style="min-width:62px;justify-content:center">${e.days ? e.days + ' hari' : 'Hari ini'}</span><div class="meta"><div class="t">${esc(e.title)}</div><div class="s">${tgl(e.date)}${e.ref ? ' · ' + jamOf(e.ref) + ' · ' + esc(kanalList(e.ref.Kanal).join(', ')) : ''}</div></div>${e.nominal ? `<div class="amt small">${rpk(e.nominal)}</div>` : ''}</div>`).join('')}</div>` : emptyState({ icon: 'calendar', title: 'Tidak ada jadwal' })}</div></div></div>
      <div class="card flat mt-24">${table('png', { rows: list, title: 'Daftar Pengingat', export: false, ph: 'Cari pengingat…', sort: { k: 'Tanggal', d: 1 },
        cols: [{ k: 'Judul', l: 'Judul', f: r => `<div class="row"><span class="catdot" style="background:${PNG_COLOR[r.Jenis] || '#8FA79B'}"></span><b>${esc(r.Judul)}</b></div>` }, { k: 'Jenis', l: 'Jenis', hideSm: true }, { k: 'Tanggal', l: 'Jadwal', f: r => `${r.Ulang === 'Bulanan' ? 'Tgl ' + N(String(r.Tanggal).slice(8)) + ' tiap bulan' : r.Ulang === 'Tahunan' ? tgl(r.Tanggal).slice(0, 6) + ' tiap tahun' : tgl(r.Tanggal)}<div class="xs muted">${ic('clock', 'sm')} ${jamOf(r)} WIT</div>`, x: r => r.Tanggal + ' ' + jamOf(r) },
          { k: 'Hari_Sebelum', l: 'Ingatkan', f: r => N(r.Hari_Sebelum) ? 'H-' + N(r.Hari_Sebelum) : 'Hari H', hideSm: true }, { k: 'Penerima', l: 'Penerima', f: r => String(r.Penerima || '').split(',').filter(Boolean).map(id => avatar(userOf(id), 'sm')).join(''), hideSm: true, s: false }, { k: 'Kanal', l: 'Kanal', f: r => `<div class="row" style="gap:4px">${kanalIcons(r.Kanal)}</div>`, x: r => kanalList(r.Kanal).join(', '), hideSm: true, s: false }, { k: 'Nominal', l: 'Nominal', num: true, f: r => N(r.Nominal) ? rp(r.Nominal) : '—', hideSm: true },
          { k: 'Aktif', l: 'Aktif', f: r => canEdit(r) ? `<label class="switch"><input type="checkbox" ${r.Aktif !== 'Tidak' ? 'checked' : ''} data-change="pngToggle" data-id="${r.ID}"><span class="tr"></span></label>` : statusPill(r.Aktif !== 'Tidak' ? 'Aktif' : 'Nonaktif'), s: false }],
        click: r => canEdit(r) && !isA() ? formPengingat(r) : null, empty: { icon: 'bell', title: 'Belum ada pengingat' } })}</div>`;
  }
});
ACT.calNav = el => { const k = N(el.dataset.k); S.ui.calM = k === 0 ? today().slice(0, 7) : addM(S.ui.calM || today().slice(0, 7), k); if (k === 0) S.ui.calD = today(); rerender(); };
ACT.calDay = el => { S.ui.calD = el.dataset.d; if (el.dataset.d.slice(0, 7) !== (S.ui.calM || today().slice(0, 7))) S.ui.calM = el.dataset.d.slice(0, 7); rerender(); };
CHG.pngToggle = el => saveRec('Pengingat', { ID: el.dataset.id, Aktif: el.checked ? 'Ya' : 'Tidak' }, { msg: el.checked ? 'Pengingat aktif' : 'Pengingat dinonaktifkan' });
function formPengingat(rec) {
  const users = S.users.filter(u => u.Status === 'Aktif');
  const cur = rec ? String(rec.Penerima || '').split(',') : [S.user.ID];
  const kan = rec ? kanalList(rec.Kanal) : ['Email'];
  const r0 = rec ? Object.assign({}, rec, { Jam: jamOf(rec) }) : { Tanggal: today(), Jam: '07:00', Ulang: 'Bulanan', Hari_Sebelum: 3, Jenis: 'Lainnya' };
  openForm({ title: rec ? 'Ubah Pengingat' : 'Tambah Pengingat', rec: r0, del: rec ? () => removeRec('Pengingat', rec.ID) : null,
    fields: [{ k: 'Judul', l: 'Judul', req: true, ph: 'mis. Bayar listrik & air' }, { k: 'Jenis', l: 'Jenis', t: 'select', col: 6, noEmpty: true, opts: PNG_JENIS }, { k: 'Tanggal', l: 'Tanggal', t: 'date', req: true, col: 6 },
      { k: 'Ulang', l: 'Ulangi', t: 'seg', req: true, opts: ['Sekali', 'Bulanan', 'Tahunan'] },
      { k: 'Jam', l: 'Jam (WIT)', t: 'time', req: true, col: 4, max: '23:55', valid: x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? (x > '23:55' ? 'Maksimal pukul 23:55.' : '') : 'Isi jam dan menit, mis. 07:30.' },
      { k: 'Hari_Sebelum', l: 'Ingatkan H-', t: 'number', min: 0, max: 30, col: 4, suf: 'hari' }, { k: 'Nominal', l: 'Perkiraan nominal', t: 'money', col: 4, allowZero: true },
      { k: 'Penerima', l: 'Penerima', t: 'html', html: () => `<div class="row wrap">${users.filter(u => isS() || u.ID === S.user.ID || u.Peran === 'Anak').map(u => `<label class="chip"><input type="checkbox" data-pen value="${u.ID}" ${cur.indexOf(u.ID) >= 0 ? 'checked' : ''} style="accent-color:var(--primary)">${esc(u.Nama)}</label>`).join('')}</div>` },
      { k: 'Kanal', l: 'Kanal notifikasi (boleh lebih dari satu)', t: 'html', html: () => `<div class="row wrap">${KANAL.map(k => `<label class="chip"><input type="checkbox" data-kan value="${k}" ${kan.indexOf(k) >= 0 ? 'checked' : ''} style="accent-color:var(--primary)">${ic(KANAL_IC[k], 'sm')}${k}${setg(KANAL_SET[k]) !== 'Ya' ? ' <span class="xs muted">(nonaktif)</span>' : ''}</label>`).join('')}</div>
        <div class="help">Dikirim pada jam yang dipilih (paling lambat ±5 menit), pada hari H- dan hari H. Kanal bertanda <i>nonaktif</i> belum dinyalakan di Pengaturan → Notifikasi & Integrasi; bila tidak ada kanal yang bisa dipakai, pengingat dikirim lewat Email.</div>` }],
    onSubmit: (v, f, ov) => {
      const k = $$('[data-kan]:checked', ov).map(i => i.value);
      if (!k.length) { toast('Pilih minimal satu kanal notifikasi.', 'err'); return false; }
      v.Kanal = k.join(','); v.Penerima = $$('[data-pen]:checked', ov).map(i => i.value).join(',') || S.user.ID; saveRec('Pengingat', v);
    } });
}
ACT.pngAdd = () => formPengingat();

/* ---------- Dokumen Digital Keluarga ---------- */
const DOK_JENIS = ['Sertifikat Tanah', 'BPKB & STNK', 'Bukti Pembelian Kendaraan', 'Dokumen Investasi', 'Bukti Transaksi', 'Bukti Pajak', 'Dokumen Pinjaman', 'Dokumen Asuransi', 'Lainnya'];
view('dokumen', {
  roles: SI,
  render() {
    const docs = D('Dokumen'), j = S.ui.dokJ || '', y = S.ui.dokY || '';
    const rows = docs.filter(d => (!j || d.Jenis === j) && (!y || String(d.Tahun) === y));
    const sel = docs.find(d => d.ID === S.ui.dokSel);
    const refName = id => { const a = D('Aset').find(x => x.ID === id) || D('Investasi').find(x => x.ID === id) || D('Utang').find(x => x.ID === id); return a ? (a.Nama || (a.Jenis + ' ' + a.Kreditur)) : ''; };
    return `${pageHead('Dokumen Digital Keluarga', 'Sertifikat, BPKB/STNK, dokumen investasi, bukti pajak, pinjaman, dan asuransi — tersimpan privat di Google Drive.', `<button class="btn btn-primary" data-act="docUpload">${ic('upload', 'sm')}Unggah Dokumen</button>`)}
      <div class="side-layout"><div class="side"><div class="card tight"><div class="vtabs"><button class="${!j ? 'on' : ''}" data-act="dokJ" data-v="">${ic('folder-open', 'sm')}Semua dokumen <span class="pill t-draft" style="margin-left:auto">${docs.length}</span></button>${DOK_JENIS.map(k => { const n = docs.filter(d => d.Jenis === k); return `<button class="${j === k ? 'on' : ''}" data-act="dokJ" data-v="${esc(k)}">${ic('folder', 'sm')}<span class="trunc">${esc(k)}</span>${n.length ? `<span class="pill t-draft" style="margin-left:auto">${n.length}</span>` : ''}</button>${j === k ? uniq(n.map(d => String(d.Tahun))).sort().reverse().map(t => `<button class="${y === t ? 'on' : ''}" style="padding-left:40px;min-height:34px" data-act="dokY" data-v="${t}">${t}</button>`).join('') : ''}`; }).join('')}</div></div></div>
      <div><div class="grid"><div class="${sel ? 'c-7' : 'c-12'}"><div class="card"><div class="card-h"><h2>${esc(j || 'Semua dokumen')}${y ? ' · ' + y : ''}</h2><span class="small muted">${rows.length} berkas</span></div>${rows.length ? `<div class="auto-grid">${rows.map(d => `<div class="doc-card ${sel && sel.ID === d.ID ? 'on' : ''}" data-act="dokSel" data-id="${d.ID}" role="button" tabindex="0"><div class="doc-thumb">${ic(/pdf/.test(d.Mime) ? 'file-text' : 'image', 'xl')}</div><div><div class="semi small trunc" title="${esc(d.Nama_File)}">${esc(d.Nama_File)}</div><div class="row wrap mt-8" style="gap:6px">${pill(/pdf/.test(d.Mime) ? 'PDF' : 'IMG', /pdf/.test(d.Mime) ? 'bad' : 'info')}<span class="xs muted">${esc(d.Tahun)}</span></div>${d.Referensi_ID && refName(d.Referensi_ID) ? `<div class="xs muted mt-8 trunc">Terkait: ${esc(refName(d.Referensi_ID))}</div>` : ''}</div></div>`).join('')}</div>` : emptyState({ icon: 'folder-open', title: 'Belum ada dokumen di folder ini', text: 'Unggah pindaian sertifikat, BPKB, polis, atau bukti pajak.', cta: `<button class="btn btn-primary btn-sm" data-act="docUpload">Unggah dokumen</button>` })}</div></div>
        ${sel ? `<div class="c-5"><div class="card" style="position:sticky;top:84px"><div class="card-h"><h2 class="trunc">${esc(sel.Nama_File)}</h2><button class="btn-icon" data-act="dokSel" data-id="" aria-label="Tutup">${ic('x', 'sm')}</button></div><div class="doc-thumb" style="height:160px">${ic(/pdf/.test(sel.Mime) ? 'file-text' : 'image', 'xl')}</div>
          <dl class="kv mt-16"><dt>Jenis</dt><dd>${esc(sel.Jenis)}</dd><dt>Tahun</dt><dd>${esc(sel.Tahun)}</dd><dt>Ukuran</dt><dd>${(N(sel.Ukuran) / 1024).toFixed(0)} KB</dd><dt>Pemilik</dt><dd>${esc(uName(sel.Pemilik))}</dd>${sel.Referensi_ID ? `<dt>Terkait</dt><dd>${esc(refName(sel.Referensi_ID) || sel.Referensi_ID)}</dd>` : ''}<dt>Diunggah</dt><dd>${tglJam(sel.Dibuat_Pada)}</dd></dl>${sel.Keterangan ? `<p class="small muted mt-12">${esc(sel.Keterangan)}</p>` : ''}
          <div class="row wrap mt-16"><button class="btn btn-primary grow" data-act="preview" data-f="${esc(sel.File_ID)}" data-t="${esc(sel.Nama_File)}">${ic('eye', 'sm')}Pratinjau & Unduh</button>${isS() || sel.Pemilik === S.user.ID ? `<button class="btn btn-soft-danger" data-act="dokDel" data-id="${sel.ID}">${ic('trash2', 'sm')}</button>` : ''}</div></div></div>` : ''}</div></div></div>`;
  }
});
ACT.dokJ = el => { S.ui.dokJ = el.dataset.v; S.ui.dokY = ''; rerender(); };
ACT.dokY = el => { S.ui.dokY = S.ui.dokY === el.dataset.v ? '' : el.dataset.v; rerender(); };
ACT.dokSel = el => { S.ui.dokSel = el.dataset.id; rerender(); };
ACT.dokDel = el => removeRec('Dokumen', el.dataset.id, { text: 'Berkas di Google Drive dipindahkan ke sampah.', done: () => { S.ui.dokSel = ''; } });
ACT.docUpload = el => {
  const ref = el && el.dataset ? el.dataset.ref : '';
  const a = ref ? D('Aset').find(x => x.ID === ref) : null;
  const jenisDef = a ? (a.Kelompok_LHKPN === 'Tanah dan Bangunan' ? 'Sertifikat Tanah' : a.Kelompok_LHKPN === 'Alat Transportasi dan Mesin' ? 'BPKB & STNK' : 'Lainnya') : (S.ui.dokJ || 'Lainnya');
  openForm({ title: 'Unggah Dokumen', sub: a ? 'Bukti kepemilikan: ' + esc(a.Nama) : 'Disimpan privat di folder Drive keluarga', rec: { Jenis: jenisDef, Tahun: today().slice(0, 4), Referensi_ID: ref },
    fields: [{ k: 'File', l: 'Berkas', t: 'file', req: true, ph: 'PDF, JPG, atau PNG · maks. 5 MB' }, { k: 'Jenis', l: 'Jenis dokumen', t: 'select', req: true, col: 6, noEmpty: true, opts: DOK_JENIS }, { k: 'Tahun', l: 'Tahun', t: 'number', col: 6, min: 1950, max: 2100 },
      { k: 'Referensi_ID', l: 'Terkait dengan', t: 'select', opts: () => D('Aset').map(x => [x.ID, 'Aset: ' + x.Nama]).concat(D('Investasi').map(x => [x.ID, 'Investasi: ' + x.Nama]), D('Utang').map(x => [x.ID, 'Utang: ' + x.Jenis + ' ' + x.Kreditur])) }, { k: 'Keterangan', l: 'Keterangan', t: 'textarea', rows: 2 }],
    submit: 'Unggah',
    onSubmit: (v, file) => { if (!file) { toast('Pilih berkas terlebih dahulu.', 'err'); return false; } v.Tahun = String(v.Tahun || today().slice(0, 4)); saveRec('Dokumen', v, { file, msg: 'Mengunggah dokumen…', local: l => { l.Nama_File = file.name; l.Mime = file.mime; l.Ukuran = file.size; l.Pemilik = S.user.ID; } }); } });
};

/* ---------- Manajemen Pengguna ---------- */
view('pengguna', {
  roles: SO,
  render() {
    const delN = S.users.filter(u => u.Status === 'Dihapus').length;
    if (!delN) S.ui.usrDel = false;
    return `${pageHead('Manajemen Pengguna', 'Akun anggota keluarga, peran, dan keamanan akses.', `<button class="btn btn-primary" data-act="usrAdd">${ic('user-plus', 'sm')}Tambah Pengguna</button>`)}
      <div class="stack">${S.ui.usrDel ? `<div class="callout t-info">${ic('archive')}<span class="small">Pengguna terhapus tidak dapat masuk dan tidak menerima notifikasi. Seluruh catatan keuangan, rekening, dokumen, log, dan riwayat perubahan miliknya tetap tersimpan. Gunakan <b>Pulihkan</b> untuk mengaktifkan kembali dengan PIN baru.</span></div>` : ''}<div class="card flat">${table('usr', { rows: S.users.filter(u => S.ui.usrDel ? u.Status === 'Dihapus' : u.Status !== 'Dihapus'), title: S.ui.usrDel ? 'Pengguna Terhapus' : 'Daftar Pengguna', subtitle: S.ui.usrDel ? 'Akun tidak dapat masuk; seluruh data riwayatnya tetap tersimpan.' : '', export: false, search: false,
        toolsExtra: delN ? `<button class="btn btn-ghost btn-sm" data-act="usrShowDel">${ic(S.ui.usrDel ? 'users' : 'archive', 'sm')}${S.ui.usrDel ? 'Kembali ke pengguna aktif' : 'Pengguna terhapus (' + delN + ')'}</button>` : '',
        cols: [{ k: 'Nama', l: 'Nama', f: r => `<div class="row">${avatar(r)}<div><b>${esc(r.Nama)}</b><div class="xs muted">@${esc(r.Username)}</div></div></div>` }, { k: 'Peran', l: 'Peran', f: r => pill(r.Peran, r.Peran === 'Suami' ? 'ok' : r.Peran === 'Istri' ? 'info' : 'warn') },
          { k: 'Status', l: 'Status', f: r => r.Terkunci ? pill('Terkunci', 'bad', 'lock') : statusPill(r.Status) }, { k: 'Email', l: 'Email', f: r => esc(r.Email || '—'), hideSm: true }, { k: 'Terakhir_Masuk', l: 'Terakhir masuk', f: r => tglJam(r.Terakhir_Masuk), hideSm: true }],
        act: r => r.Status === 'Dihapus' ? `<button class="btn btn-secondary btn-xs" data-act="usrRestore" data-id="${r.ID}">${ic('rotate-ccw', 'sm')}Pulihkan</button>` : `<button class="btn btn-ghost btn-xs" data-act="fotoUbah" data-id="${r.ID}" aria-label="Foto profil ${esc(r.Nama)}">${ic('camera', 'sm')}</button>${r.Terkunci ? `<button class="btn btn-secondary btn-xs" data-act="usrUnlock" data-id="${r.ID}">Buka kunci</button>` : ''}<button class="btn btn-secondary btn-xs" data-act="usrReset" data-id="${r.ID}">${ic('key-round', 'sm')}Reset PIN</button><button class="btn-icon" data-act="usrEdit" data-id="${r.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button>${r.ID !== S.user.ID ? `<button class="btn-icon danger" data-act="usrDel" data-id="${r.ID}" aria-label="Hapus pengguna" data-tip="Hapus pengguna">${ic('user-x', 'sm')}</button>` : ''}` })}</div>
      <div class="grid">${[['Suami', 'Administrator Utama', 'Akses penuh: pemasukan, anggaran, nafkah, aset, utang, investasi, LHKPN, laporan, pengguna, dan pengaturan.', 'ok'], ['Istri', 'Pengelola Keuangan', 'Mencatat belanja & kebutuhan anak, menerima nafkah, melapor realisasi, mengelola tabungan/investasi sendiri, mengajukan aset atas namanya.', 'info'], ['Anak', 'Pengguna Terbatas', 'Melihat alokasi uang jajan, mencatat jajan, menabung, dan memantau target tabungan pribadi.', 'warn']].map(r => `<div class="c-4 card"><div class="row mb-8">${pill(r[0], r[3])}<b>${r[1]}</b></div><p class="small muted">${r[2]}</p></div>`).join('')}</div></div>`;
  }
});
function formUser(rec) {
  openForm({ title: rec ? 'Ubah Pengguna' : 'Tambah Pengguna', rec: rec || { Peran: 'Anak', Status: 'Aktif', Warna: '#5BB98B' },
    fields: [{ k: 'Nama', l: 'Nama', req: true, col: 6 }, { k: 'Username', l: 'Username', req: true, col: 6, valid: x => /^[a-z0-9._]{3,20}$/i.test(x) ? '' : '3–20 karakter: huruf, angka, titik, garis bawah.' },
      { k: 'Peran', l: 'Peran', t: 'select', req: true, col: 6, noEmpty: true, opts: ['Suami', 'Istri', 'Anak'] }, { k: 'Status', l: 'Status', t: 'select', col: 6, noEmpty: true, opts: ['Aktif', 'Nonaktif'] },
      { k: 'Email', l: 'Email (notifikasi & OTP)', t: 'email', col: 6 }, { k: 'No_WA', l: 'No. WhatsApp', t: 'tel', col: 6, ph: '62812…' }, { k: 'Telegram_Chat_ID', l: 'Telegram Chat ID', col: 6 },
      { k: 'Warna', l: 'Warna avatar', t: 'select', col: 6, noEmpty: true, opts: [['#2E7D57', 'Hijau'], ['#4F9AB0', 'Biru'], ['#E0A43B', 'Kuning'], ['#9B87D9', 'Ungu'], ['#E06C8B', 'Merah muda'], ['#58C2B0', 'Tosca']] }],
    intro: rec ? '' : `<div class="callout t-info mb-16">${ic('key-round')}<span class="small">PIN awal dibuat otomatis dan ditampilkan sekali. Pengguna wajib menggantinya saat login pertama.</span></div>`,
    onSubmit: async (v, f, ov) => {
      const btn = $('[data-submit]', ov);
      try { const r = await busy(btn, server('userSave', { user: v })); upsertLocalUser(r.user); ov.close(); rerender(); scheduleSync(300); if (r.pin) showPin(r.user, r.pin); else toast('Pengguna diperbarui', 'ok'); }
      catch (e) { toast(e.message, 'err'); }
      return false;
    } });
}
function upsertLocalUser(u) { const i = S.users.findIndex(x => x.ID === u.ID); if (i >= 0) S.users[i] = Object.assign({}, S.users[i], u); else S.users.push(u); }
function showPin(u, pin) { modal({ title: 'PIN untuk ' + u.Nama, size: 'sm', body: `<p class="muted">Berikan PIN berikut kepada <b>${esc(u.Nama)}</b> (@${esc(u.Username)}). PIN hanya ditampilkan sekali.</p><div class="center mt-16" style="font-size:34px;font-weight:800;letter-spacing:10px" class="num">${esc(pin)}</div>`, foot: `<button class="btn btn-primary" data-close>Selesai</button>` }); }
ACT.usrAdd = () => formUser();
ACT.usrEdit = el => formUser(S.users.find(u => u.ID === el.dataset.id));
ACT.usrReset = async el => { const u = S.users.find(x => x.ID === el.dataset.id); if (!await confirmBox({ title: 'Reset PIN ' + u.Nama + '?', text: 'PIN lama tidak berlaku lagi. PIN baru ditampilkan sekali.', ok: 'Reset PIN' })) return; try { const r = await busy(el, server('userResetPin', { id: u.ID })); upsertLocalUser(r.user); rerender(); showPin(r.user, r.pin); } catch (e) { toast(e.message, 'err'); } };
ACT.usrUnlock = async el => { try { const r = await busy(el, server('userResetPin', { id: el.dataset.id, unlockOnly: true })); upsertLocalUser(r.user); rerender(); toast('Akun dibuka', 'ok'); } catch (e) { toast(e.message, 'err'); } };

/* ---------- Pengaturan & Keamanan ---------- */
view('pengaturan', {
  roles: ALL, noFab: true,
  render(p) {
    if (p && p.tab) { S.ui.tab.set = p.tab; delete p.tab; }
    const tabsList = isS() ? [['umum', 'Umum', 'settings'], ['kategori', 'Kategori', 'tag'], ['skor', 'Anggaran & Skor', 'sliders-horizontal'], ['integrasi', 'Notifikasi & Integrasi', 'bell'], ['ai', 'Penyedia AI', 'bot'], ['backup', 'Backup', 'database'], ['migrasi', 'Migrasi Data', 'server'], ['keamanan', 'Keamanan', 'shield-check'], ['akun', 'Akun & Tampilan', 'user']] : [['akun', 'Akun & Tampilan', 'user']];
    const t = tabsList.find(x => x[0] === S.ui.tab.set) ? S.ui.tab.set : tabsList[0][0];
    const sw = (k, label, help) => `<div class="row between" style="padding:12px 0;border-bottom:1px solid var(--border)"><div><div class="semi">${label}</div>${help ? `<div class="small muted">${help}</div>` : ''}</div><label class="switch"><input type="checkbox" data-change="setSw" data-k="${k}" ${setg(k) === 'Ya' ? 'checked' : ''}><span class="tr"></span></label></div>`;
    const inp = (k, label, o = {}) => `<div class="fld ${o.col ? 'c' + o.col : 'c6'}"><label for="st_${k}">${label}</label><div class="inp-group">${o.money ? '<span class="pre">Rp</span>' : ''}<input id="st_${k}" class="inp ${o.money ? 'num' : ''}" data-set="${k}" value="${esc(o.money ? fmtN.format(N(setg(k))) : setg(k))}" ${o.money ? 'data-money inputmode="numeric"' : ''} ${o.type ? `type="${o.type}"` : ''}>${o.suf ? `<span class="suf">${o.suf}</span>` : ''}</div>${o.help ? `<div class="help">${o.help}</div>` : ''}</div>`;
    let body = '';
    if (t === 'umum') body = `<div class="card"><div class="card-h"><h2>Identitas Aplikasi</h2></div><div class="form-grid">${inp('APP_NAME', 'Nama aplikasi')}${inp('KELUARGA_NAMA', 'Nama keluarga', { help: 'Dipakai di kop Dokumen Resmi & pesan, mis. Keluarga Firdaus.' })}${inp('KELUARGA_ALAMAT', 'Alamat keluarga', { col: 12 })}<div class="fld c6"><label>Zona waktu</label><div class="inp">WIT — Asia/Jayapura</div></div></div><button class="btn btn-primary mt-16" data-act="setSave">${ic('save', 'sm')}Simpan</button></div>
      <div class="card"><div class="card-h"><h2>Data Wajib Lapor LHKPN</h2></div><div class="form-grid">${inp('LHKPN_NAMA', 'Nama lengkap')}${inp('LHKPN_NIP', 'NIP')}${inp('LHKPN_JABATAN', 'Jabatan')}${inp('LHKPN_INSTANSI', 'Instansi')}</div><button class="btn btn-primary mt-16" data-act="setSave">${ic('save', 'sm')}Simpan</button></div>
      <div class="danger-zone"><div class="row between wrap"><div><h3>Tutup Buku Tahunan</h3><p class="small muted">${setg('TAHUN_DITUTUP') ? 'Tahun terakhir ditutup: <b>' + esc(setg('TAHUN_DITUTUP')) + '</b>. ' : ''}Transaksi tahun yang ditutup dikunci; perubahan hanya oleh Administrator dengan alasan tertulis.</p></div><button class="btn btn-danger" data-act="tutupBuku">${ic('lock', 'sm')}Tutup Buku ${N(today().slice(0, 4)) - 1}</button></div></div>`;
    if (t === 'kategori') { const kt = tabOf('katJ', 'Pengeluaran'); const list = D('Kategori').filter(k => k.Jenis === kt).sort((a, b) => N(a.Urutan) - N(b.Urutan));
      body = `<div class="card"><div class="card-h"><div>${tabs('katJ', [['Pengeluaran', 'Pengeluaran'], ['Pemasukan', 'Pemasukan']])}</div><button class="btn btn-primary btn-sm" data-act="katAdd">${ic('plus', 'sm')}Tambah</button></div><div class="tx-list">${list.map((k, i) => `<div class="tx">${catTile(k.Nama, k.Jenis, 'sm')}<div class="meta"><div class="t">${esc(k.Nama)}</div><div class="s">${k.Induk ? 'Sub dari ' + esc(k.Induk) : esc(k.Jenis)}</div></div><button class="btn-icon" data-act="katMove" data-id="${k.ID}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Naik">${ic('chevron-up', 'sm')}</button><button class="btn-icon" data-act="katMove" data-id="${k.ID}" data-d="1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Turun">${ic('chevron-down', 'sm')}</button><label class="switch" data-tip="Aktif"><input type="checkbox" data-change="katToggle" data-id="${k.ID}" ${k.Aktif !== 'Tidak' ? 'checked' : ''}><span class="tr"></span></label><button class="btn-icon" data-act="katEdit" data-id="${k.ID}" aria-label="Ubah">${ic('pencil', 'sm')}</button></div>`).join('')}</div></div>`; }
    if (t === 'skor') body = `<div class="card"><div class="card-h"><h2>Peringatan Anggaran</h2></div><div class="form-grid">${inp('AMBANG_KUNING', 'Peringatan kuning', { suf: '%', type: 'number' })}${inp('AMBANG_MERAH', 'Peringatan merah', { suf: '%', type: 'number' })}</div></div>
      <div class="card"><div class="card-h"><h2>Skor Kesehatan Keuangan</h2></div><div class="form-grid">${inp('BOBOT_SKOR', 'Bobot indikator (dana darurat, tabungan, cicilan, anggaran)', { col: 12, help: '4 angka dipisah koma, total 100. Contoh: 25,25,25,25' })}${inp('TARGET_DANA_DARURAT', 'Target dana darurat', { suf: '× pengeluaran', type: 'number' })}${inp('TARGET_TABUNGAN', 'Target rasio tabungan', { suf: '%', type: 'number' })}${inp('BATAS_CICILAN', 'Batas rasio cicilan', { suf: '%', type: 'number' })}</div></div>
      <div class="card"><div class="card-h"><h2>Asumsi Simulasi & Zakat</h2></div><div class="form-grid">${inp('ASUMSI_INFLASI', 'Inflasi', { suf: '%/thn', type: 'number' })}${inp('ASUMSI_IMBAL', 'Imbal hasil', { suf: '%/thn', type: 'number' })}${inp('HARGA_EMAS', 'Harga emas per gram', { money: true, help: 'Diisi manual dari sumber resmi.' })}${inp('NISAB_GRAM', 'Nisab', { suf: 'gram', type: 'number' })}</div><button class="btn btn-primary mt-16" data-act="setSave">${ic('save', 'sm')}Simpan Pengaturan</button></div>`;
    if (t === 'integrasi') body = `<div class="card"><div class="card-h"><h2>Kanal Notifikasi</h2></div>${sw('EMAIL_AKTIF', 'Email (Gmail)', 'Ringkasan bulanan, notifikasi nafkah, peringatan anggaran, pengingat, OTP.')}${sw('WA_AKTIF', 'WhatsApp (Fonnte)', 'Opsional. Isi nomor WA di Manajemen Pengguna.')}${sw('TELEGRAM_AKTIF', 'Telegram Bot', 'Opsional. Isi Chat ID di Manajemen Pengguna.')}
        <div class="row wrap mt-16"><button class="btn btn-secondary btn-sm" data-act="testKanal" data-k="email">${ic('mail', 'sm')}Uji email</button><button class="btn btn-secondary btn-sm" data-act="testKanal" data-k="wa">${ic('message-circle', 'sm')}Uji WhatsApp</button><button class="btn btn-secondary btn-sm" data-act="testKanal" data-k="telegram">${ic('send', 'sm')}Uji Telegram</button></div></div>
      <div class="card"><div class="card-h"><div><h2>Kunci Rahasia</h2><div class="sub">Disimpan di Script Properties, tidak pernah ditampilkan kembali.</div></div></div>${[['FONNTE_TOKEN', 'Token Fonnte (WhatsApp)', setg('HAS_FONNTE'), setg('FONNTE_SAMAR')], ['TELEGRAM_TOKEN', 'Token Bot Telegram', setg('HAS_TELEGRAM'), setg('TELEGRAM_SAMAR')]].map(s => `<div class="row between wrap" style="padding:12px 0;border-bottom:1px solid var(--border)"><div><div class="semi">${s[1]}</div><div class="small">${s[2] ? pill('Tersimpan ' + (s[3] || '••••••'), 'ok') : pill('Belum diisi', 'draft')}</div></div><div class="row"><button class="btn btn-secondary btn-sm" data-act="secretSet" data-k="${s[0]}">${s[2] ? 'Ganti' : 'Isi'}</button>${s[2] ? `<button class="btn btn-ghost btn-sm" data-act="secretDel" data-k="${s[0]}">Hapus</button>` : ''}</div></div>`).join('')}</div>
      <div class="card"><div class="card-h"><div><h2>Pesan WhatsApp massal</h2><div class="sub">Pengaturan blast di menu Kontak &amp; Pesan.</div></div></div><div class="form-grid">${inp('WA_BATCH', 'Pesan per gelombang', { type: 'number', help: '10, 20, atau 50. Lebih kecil = lebih aman dari blokir.' })}${inp('WA_JEDA', 'Jeda antarpesan (detik)', { help: 'Rentang acak, contoh 3-8.' })}</div><button class="btn btn-primary btn-sm mt-12" data-act="setSave">${ic('save', 'sm')}Simpan</button></div>`;
    if (t === 'ai') body = `<div class="card"><div class="card-h"><div><h2>Asisten AI</h2><div class="sub">Hanya angka agregat yang dikirim ke AI — tanpa nama, nomor rekening, atau dokumen.</div></div></div>${sw('AI_AKTIF', 'Aktifkan fitur AI (opt-in)', 'Asisten AI, Tanya AI Harga, dan tombol “Jelaskan dengan AI”.')}${sw('AI_JELASKAN_OTOMATIS', 'Penjelasan otomatis di Dashboard', 'Ringkasan AI dibuat sekali sehari saat dashboard dibuka.')}</div>
      <div class="card"><div class="card-h"><div><h2>Penyedia AI</h2><div class="sub">Kunci API disimpan di Script Properties. Penyedia teratas dicoba lebih dulu; bila kuota habis, otomatis pindah ke berikutnya.</div></div></div><div id="panelAi"><div class="small muted">Memuat…</div></div></div>`;
    if (t === 'migrasi') body = migrasiCard();
    if (t === 'backup') body = `<div class="card"><div class="card-h"><div><h2>Backup Database</h2><div class="sub">Otomatis setiap Minggu 03.00 WIT, menyimpan 8 versi terakhir di folder Drive “Backup”.</div></div><button class="btn btn-primary btn-sm" data-act="backupNow">${ic('database', 'sm')}Backup Sekarang</button></div><div id="bkList"><div class="center" style="padding:20px"><span class="spin"></span></div></div></div>
      <div class="callout t-warn">${ic('triangle-alert')}<span class="small">Apps Script tidak memiliki enkripsi berkas bawaan. Perlindungan backup bergantung pada keamanan akun Google pemilik — <b>aktifkan verifikasi 2 langkah</b>.</span></div>`;
    if (t === 'keamanan') body = `<div class="card"><div class="card-h"><h2>Sesi & OTP</h2></div><div class="form-grid">${inp('SESI_MENIT', 'Sesi berakhir setelah tidak aktif', { suf: 'menit', type: 'number' })}</div><button class="btn btn-primary btn-sm mt-12" data-act="setSave">Simpan</button>
        <div class="mt-16">${sw('OTP_PERANGKAT_BARU', 'OTP saat Suami masuk dari perangkat baru', 'Kode 6 digit dikirim ke email Suami.')}${sw('OTP_LHKPN', 'OTP saat membuka Persiapan LHKPN', '')}</div>
        <div class="callout t-info mt-16">${ic('shield-check')}<span class="small">PIN disimpan sebagai hash SHA-256 ber-salt. Akun terkunci 15 menit setelah 5 kali salah. SAKUKU tidak menyimpan PIN/password bank, nomor kartu, nomor rekening lengkap, NIK, atau NPWP.</span></div></div>
      <div class="danger-zone"><div class="row between wrap"><div><h3>Hapus Data Contoh</h3><p class="small muted">Menghapus semua data contoh (ID berisi “DEMO”) agar siap diisi data asli keluarga. Akun & kategori tetap.</p></div><button class="btn btn-danger" data-act="demoDel">${ic('trash2', 'sm')}Hapus Data Contoh</button></div></div>`;
    if (t === 'akun') body = `<div class="card"><div class="row" style="gap:16px">${avatar(S.user, 'xl')}<div class="col"><b style="font-size:17px">${esc(S.user.Nama)}</b><span class="muted">${esc(ROLE_LABEL[S.user.Peran])} · @${esc(S.user.Username)}</span><div class="row wrap mt-8"><button class="btn btn-secondary btn-sm" data-act="fotoUbah" data-id="${S.user.ID}">${ic('camera', 'sm')}${fotoOf(S.user.ID) ? 'Ganti foto' : 'Unggah foto'}</button>${fotoOf(S.user.ID) ? `<button class="btn btn-ghost btn-sm" data-act="fotoHapus" data-id="${S.user.ID}">${ic('trash2', 'sm')}Hapus foto</button>` : ''}</div></div></div><div class="row wrap mt-16"><button class="btn btn-secondary pasang-only" data-act="pasangApp">${ic('arrow-down-to-line', 'sm')}Pasang di perangkat ini</button><button class="btn btn-primary" data-act="changePin">${ic('key-round', 'sm')}Ganti PIN</button><button class="btn btn-secondary" data-act="toggleTheme">${ic(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon', 'sm')}${document.documentElement.getAttribute('data-theme') === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</button><button class="btn btn-secondary" data-act="clearDevice">${ic('trash2', 'sm')}Hapus cache perangkat ini</button></div></div>
      ${locCard()}<div class="card"><h2 class="mb-8">Tentang</h2><p class="small muted">SAKUKU — Sistem Administrasi Keuangan dan Kekayaan Keluarga · versi ${esc(S.version || '1.1.0')}. Data tersimpan di Google Sheets & Drive milik keluarga.</p></div>`;
    return `${pageHead(isS() ? 'Pengaturan & Keamanan' : 'Akun Saya', isS() ? 'Kategori, anggaran, notifikasi, integrasi, backup, dan keamanan aplikasi.' : 'Ganti PIN dan atur tampilan.')}
      <div class="side-layout"><div class="side"><div class="card tight"><div class="vtabs">${tabsList.map(x => `<button class="${x[0] === t ? 'on' : ''}" data-act="setTab" data-v="${x[0]}">${ic(x[2], 'sm')}${x[1]}</button>`).join('')}${isS() ? `<button data-go="persetujuan">${ic('clipboard-check', 'sm')}Persetujuan & Audit</button>` : ''}</div></div></div><div class="stack" id="setMain">${body}</div></div>`;
  },
  mount(root) {
    $$('[data-set][data-money]', root).forEach(i => i.addEventListener('input', () => { const d = i.value.replace(/\D/g, ''); i.value = d ? fmtN.format(Number(d)) : ''; }));
    if ($('#bkList', root)) loadBackups();
    if ($('#panelAi', root)) pasangPanelAi($('#panelAi', root));
  }
});
ACT.setTab = el => { S.ui.tab.set = el.dataset.v; rerender(); };
ACT.setSave = el => {
  const kv = {};
  $$('[data-set]').forEach(i => { kv[i.dataset.set] = i.hasAttribute('data-money') ? N(i.value.replace(/\D/g, '')) : i.value.trim(); });
  act('settingSave', { kv }, { msg: 'Pengaturan disimpan', apply: () => Object.assign(S.settings, kv) });
};
CHG.setSw = el => { const kv = { [el.dataset.k]: el.checked ? 'Ya' : 'Tidak' }; act('settingSave', { kv }, { msg: 'Pengaturan disimpan', apply: () => Object.assign(S.settings, kv) }); };
ACT.secretSet = async el => { const v = await askText({ title: 'Isi kunci rahasia', text: 'Nilai disimpan terenkripsi di Script Properties dan tidak akan ditampilkan kembali.', label: el.dataset.k.replace(/_/g, ' '), required: true, type: 'password' }); if (!v) return; act('secretSave', { key: el.dataset.k, value: v }, { msg: 'Kunci tersimpan', apply: () => { S.settings['HAS_' + ({ FONNTE_TOKEN: 'FONNTE', TELEGRAM_TOKEN: 'TELEGRAM' })[el.dataset.k]] = true; }, done: r => { S.settings[({ FONNTE_TOKEN: 'FONNTE', TELEGRAM_TOKEN: 'TELEGRAM' })[el.dataset.k] + '_SAMAR'] = r.samar; rerender(); } }); };
ACT.secretDel = async el => { if (!await confirmBox({ title: 'Hapus kunci?', text: 'Integrasi terkait berhenti berfungsi.', ok: 'Hapus', danger: true })) return; act('secretSave', { key: el.dataset.k, value: '__HAPUS__' }, { msg: 'Kunci dihapus', apply: () => { S.settings['HAS_' + ({ FONNTE_TOKEN: 'FONNTE', TELEGRAM_TOKEN: 'TELEGRAM' })[el.dataset.k]] = false; } }); };
ACT.testKanal = async el => { try { const r = await busy(el, server('integrasiUji', { kanal: el.dataset.k })); toast(r.message, 'ok'); } catch (e) { toast(e.message, 'err'); } };
ACT.tutupBuku = async el => {
  const y = N(today().slice(0, 4)) - 1;
  const v = await askText({ title: `Tutup buku tahun ${y}?`, text: `Seluruh transaksi tahun ${y} dan sebelumnya akan dikunci. Ketik TUTUP BUKU untuk konfirmasi.`, label: 'Konfirmasi', required: true, ok: 'Tutup Buku', danger: true });
  if (v === null) return;
  if (v !== 'TUTUP BUKU') { toast('Konfirmasi tidak sesuai.', 'err'); return; }
  act('tutupBuku', { tahun: y }, { msg: `Tahun ${y} ditutup`, apply: () => { S.settings.TAHUN_DITUTUP = String(y); } });
};
ACT.demoDel = async el => { if (!await confirmBox({ title: 'Hapus semua data contoh?', text: 'Tindakan ini tidak dapat dibatalkan dari aplikasi (gunakan backup bila perlu).', ok: 'Hapus Data Contoh', danger: true })) return; try { const r = await busy(el, server('dataContohHapus')); toast(r.dihapus + ' baris data contoh dihapus', 'ok'); Object.keys(S.data).forEach(k => { S.data[k] = D(k).filter(x => String(x.ID).indexOf('-DEMO-') < 0); }); rerender(); scheduleSync(200); } catch (e) { toast(e.message, 'err'); } };
ACT.clearDevice = async () => { if (!await confirmBox({ title: 'Hapus cache perangkat?', text: 'Data salinan di perangkat ini dihapus. Data di server tetap aman.', ok: 'Hapus' })) return; clearCache(S.user.ID); toast('Cache perangkat dihapus', 'ok'); };
ACT.backupNow = async el => { try { const r = await busy(el, server('backupNow')); toast('Backup dibuat: ' + r.nama, 'ok'); loadBackups(); } catch (e) { toast(e.message, 'err'); } };
async function loadBackups() {
  const box = $('#bkList'); if (!box) return;
  try {
    const list = await server('backupList');
    if (!$('#bkList')) return;
    $('#bkList').innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Nama</th><th>Tanggal</th><th class="num">Ukuran</th><th></th></tr></thead><tbody>${list.map(b => `<tr><td class="small semi">${esc(b.nama)}</td><td class="small">${tglJam(b.tanggal)}</td><td class="num small">${(b.ukuran / 1024).toFixed(0)} KB</td><td class="act"><button class="btn btn-secondary btn-xs" data-act="backupRestore" data-id="${esc(b.id)}" data-n="${esc(b.nama)}">Pulihkan</button></td></tr>`).join('')}</tbody></table></div>` : emptyState({ icon: 'database', title: 'Belum ada backup', text: 'Klik “Backup Sekarang” untuk membuat salinan pertama.' });
  } catch (e) { if ($('#bkList')) $('#bkList').innerHTML = `<p class="small neg">${esc(e.message)}</p>`; }
}
ACT.backupRestore = async el => {
  const v = await askText({ title: 'Pulihkan ' + el.dataset.n + '?', text: 'Seluruh data saat ini diganti dengan isi backup (akun & PIN tidak diubah). Backup pengaman dibuat otomatis sebelum memulihkan. Ketik PULIHKAN untuk melanjutkan.', label: 'Konfirmasi', required: true, ok: 'Pulihkan', danger: true });
  if (v === null) return;
  try { await busy(el, server('backupRestore', { fileId: el.dataset.id, konfirmasi: v })); toast('Data dipulihkan dari backup', 'ok'); S.versions = {}; sync(); } catch (e) { toast(e.message, 'err'); }
};
function formKategori(rec) {
  const kt = tabOf('katJ', 'Pengeluaran');
  openForm({ title: rec ? 'Ubah Kategori' : 'Tambah Kategori', rec: rec || { Jenis: kt, Warna: '#5BB98B', Ikon: 'tag' }, del: rec ? () => removeRec('Kategori', rec.ID, { text: 'Kategori yang sudah dipakai tidak dapat dihapus; nonaktifkan saja.' }) : null,
    fields: [{ k: 'Nama', l: 'Nama kategori', req: true, col: 6 }, { k: 'Jenis', l: 'Jenis', t: 'select', req: true, col: 6, noEmpty: true, opts: ['Pengeluaran', 'Pemasukan'] },
      { k: 'Ikon', l: 'Ikon', t: 'select', col: 6, noEmpty: true, opts: ['tag', 'house', 'shopping-cart', 'utensils', 'graduation-cap', 'heart-pulse', 'fuel', 'zap', 'shirt', 'plane', 'gift', 'hand-coins', 'credit-card', 'landmark', 'briefcase', 'coins', 'car', 'smartphone', 'gamepad2', 'cookie', 'star', 'umbrella'] },
      { k: 'Warna', l: 'Warna', t: 'select', col: 6, noEmpty: true, opts: [['#5BB98B', 'Hijau'], ['#4F9AB0', 'Biru'], ['#E0A43B', 'Kuning'], ['#E5806A', 'Koral'], ['#9B87D9', 'Ungu'], ['#E06C8B', 'Merah muda'], ['#58C2B0', 'Tosca'], ['#8FA79B', 'Abu']] },
      { k: 'Induk', l: 'Sub dari', t: 'select', opts: [['Uang Jajan', 'Uang Jajan (kategori anak)']], ph: 'Kategori utama' }],
    onSubmit: v => saveRec('Kategori', Object.assign(rec ? {} : { Urutan: D('Kategori').length + 1, Aktif: 'Ya' }, v)) });
}
ACT.katAdd = () => formKategori();
ACT.katEdit = el => formKategori(D('Kategori').find(k => k.ID === el.dataset.id));
CHG.katToggle = el => saveRec('Kategori', { ID: el.dataset.id, Aktif: el.checked ? 'Ya' : 'Tidak' }, { msg: el.checked ? 'Kategori diaktifkan' : 'Kategori dinonaktifkan' });
ACT.katMove = el => {
  const k = D('Kategori').find(x => x.ID === el.dataset.id), list = D('Kategori').filter(x => x.Jenis === k.Jenis).sort((a, b) => N(a.Urutan) - N(b.Urutan));
  const i = list.indexOf(k), j = i + N(el.dataset.d); if (j < 0 || j >= list.length) return;
  const o = list[j], a = N(k.Urutan) || i + 1, b = N(o.Urutan) || j + 1;
  const s0 = snap(); upsertLocal('Kategori', { ID: k.ID, Urutan: b }); upsertLocal('Kategori', { ID: o.ID, Urutan: a === b ? a + N(el.dataset.d) : a }); rerender();
  server('saveMany', { items: [{ sheet: 'Kategori', record: { ID: k.ID, Urutan: b } }, { sheet: 'Kategori', record: { ID: o.ID, Urutan: a === b ? a + N(el.dataset.d) : a } }] }).catch(e => { restore(s0); rerender(); toast(e.message, 'err'); });
};

/* ---------- Persetujuan & Audit Log ---------- */
view('persetujuan', {
  roles: SI,
  render() {
    const t = isS() ? tabOf('pst', 'persetujuan') : 'persetujuan';
    const list = D('Persetujuan').slice().sort((a, b) => (a.Status === 'Menunggu' ? 0 : 1) - (b.Status === 'Menunggu' ? 0 : 1) || String(b.Dibuat_Pada).localeCompare(String(a.Dibuat_Pada)));
    const pend = pendingApprovals();
    let body = '';
    if (t === 'persetujuan') body = list.length ? `<div class="auto-grid lg">${list.map(p => { const d = parseData(p); const canAct = p.Status === 'Menunggu' && p.Diajukan_Oleh !== S.user.ID && (isS() ? p.Persetujuan_Suami !== 'Ya' : p.Jenis === 'Pengalihan Sisa Nafkah' && p.Persetujuan_Istri !== 'Ya');
        return `<div class="card"><div class="row between mb-8">${pill(p.Jenis, p.Jenis.indexOf('Aset') >= 0 ? 'lav' : p.Jenis.indexOf('Pagu') >= 0 ? 'info' : 'ok')}${statusPill(p.Status)}</div><div class="row">${avatar(userOf(p.Diajukan_Oleh), 'sm')}<span class="small"><b>${esc(uName(p.Diajukan_Oleh))}</b> · ${tglJam(p.Dibuat_Pada)}</span></div>
          <div class="mt-12 small">${d.nominal ? `Nominal <b class="num">${rp(d.nominal)}</b>` : ''}${d.tujuan ? ` → ${esc(d.tujuan)}` : ''}${d.periode ? ` · ${esc(bulan(d.periode))}` : ''}${d.nama ? `Aset: <b>${esc(d.nama)}</b>` : ''}${d.pagu ? `<div class="mt-8">${d.pagu.map(x => `<div class="row between"><span>${esc(x.Kategori)}</span><b class="num">${rp(x.Pagu)}</b></div>`).join('')}</div>` : ''}${d.patch ? `<div class="mt-8">${Object.keys(d.patch).map(k => `<div class="row between"><span class="muted">${esc(k.replace(/_/g, ' '))}</span><b>${esc(/Nilai|Harga/.test(k) ? rp(d.patch[k]) : d.patch[k])}</b></div>`).join('')}</div>` : ''}</div>
          ${p.Catatan ? `<p class="small muted mt-8">“${esc(p.Catatan)}”</p>` : ''}${p.Jenis === 'Pengalihan Sisa Nafkah' ? `<div class="row small mt-8">Suami ${p.Persetujuan_Suami === 'Ya' ? pill('Setuju', 'ok') : p.Persetujuan_Suami === 'Tidak' ? pill('Tolak', 'bad') : pill('Menunggu', 'warn')} Istri ${p.Persetujuan_Istri === 'Ya' ? pill('Setuju', 'ok') : p.Persetujuan_Istri === 'Tidak' ? pill('Tolak', 'bad') : pill('Menunggu', 'warn')}</div>` : ''}
          ${canAct ? `<div class="row mt-16"><button class="btn btn-primary btn-sm grow" data-act="pstOk" data-id="${p.ID}">${ic('check', 'sm')}Setujui</button><button class="btn btn-secondary btn-sm grow" data-act="pstNo" data-id="${p.ID}">Tolak</button></div>` : p.Diproses_Oleh ? `<p class="xs muted mt-12">Diproses ${esc(uName(p.Diproses_Oleh))}</p>` : ''}</div>`; }).join('')}</div>` : `<div class="card">${emptyState({ icon: 'clipboard-check', title: 'Tidak ada permintaan persetujuan', text: 'Pengajuan pengalihan nafkah, aset atas nama istri, dan revisi pagu akan muncul di sini.' })}</div>`;
    else if (!S.audit) body = `<div class="card">${skeletonPage()}</div>`;
    else if (t === 'log') body = `<div class="card flat">${table('log', { rows: S.audit.log, title: 'Log Aktivitas', ph: 'Cari aktivitas…', filters: [{ k: 'Pengguna', l: 'Pengguna', opts: S.users.map(u => [u.ID, u.Nama]).concat([['SISTEM', 'Sistem']]) }, { k: 'Modul', l: 'Modul', opts: uniq(S.audit.log.map(l => l.Modul)) }],
        cols: [{ k: 'Waktu', l: 'Waktu', f: r => `<span class="nowrap small">${tglJam(r.Waktu)}</span>`, x: r => r.Waktu }, { k: 'Pengguna', l: 'Pengguna', f: r => esc(r.Pengguna === 'SISTEM' ? 'Sistem' : uName(r.Pengguna)), x: r => uName(r.Pengguna) }, { k: 'Aksi', l: 'Aksi', f: r => pill(r.Aksi, /Hapus|Gagal/.test(r.Aksi) ? 'bad' : r.Aksi === 'Tambah' ? 'ok' : 'info') }, { k: 'Modul', l: 'Modul' }, { k: 'Referensi_ID', l: 'Referensi', f: r => `<span class="small muted">${esc(r.Referensi_ID)}</span>`, hideSm: true }, { k: 'Detail', l: 'Detail', hideSm: true }] })}</div>`;
    else body = `<div class="card flat">${table('rwp', { rows: S.audit.riwayat, title: 'Riwayat Perubahan Data', ph: 'Cari perubahan…', filters: [{ k: 'Sheet', l: 'Data', opts: uniq(S.audit.riwayat.map(r => r.Sheet)) }],
        cols: [{ k: 'Waktu', l: 'Waktu', f: r => `<span class="nowrap small">${tglJam(r.Waktu)}</span>`, x: r => r.Waktu }, { k: 'Pengguna', l: 'Pengguna', f: r => esc(uName(r.Pengguna)), x: r => uName(r.Pengguna) }, { k: 'Sheet', l: 'Data', f: r => `${esc(r.Sheet)}<div class="xs muted">${esc(r.Referensi_ID)}</div>` }, { k: 'Kolom', l: 'Kolom' },
          { k: 'chg', l: 'Nilai Lama → Nilai Baru', f: r => `<span class="neg" style="text-decoration:line-through">${esc(String(r.Nilai_Lama).slice(0, 60))}</span> → <span class="pos semi">${esc(String(r.Nilai_Baru).slice(0, 60))}</span>`, x: r => r.Nilai_Lama + ' → ' + r.Nilai_Baru, s: false }, { k: 'Alasan', l: 'Alasan', hideSm: true }] })}</div>`;
    return `${pageHead(isS() ? 'Persetujuan & Audit Log' : 'Persetujuan', 'Pengajuan yang memerlukan persetujuan, serta jejak audit seluruh aktivitas.')}
      ${isS() ? `<div class="mb-16">${tabs('pst', [['persetujuan', `Persetujuan${pend ? ' (' + pend + ')' : ''}`, 'clipboard-check'], ['log', 'Log Aktivitas', 'history'], ['riwayat', 'Riwayat Perubahan', 'file-text']])}</div>` : ''}${body}`;
  },
  mount() { const t = isS() ? tabOf('pst', 'persetujuan') : 'persetujuan'; if (t !== 'persetujuan' && !S.audit && !S.__auditLoading) { S.__auditLoading = true; server('auditLog', { limit: 400 }).then(r => { S.audit = r; S.__auditLoading = false; rerender(); }).catch(e => { S.__auditLoading = false; toast(e.message, 'err'); }); } }
});

/* ==========================================================================
 * UPGRADE v1.1.0
 *  - Hapus / pulihkan pengguna (riwayat tetap tersimpan)
 *  - Lokasi Keluarga: berbagi lokasi atas izin anggota + peta untuk Administrator
 *  - Pengingat multi-kanal + jam & menit (helper tampilan)
 *  - Tanya AI harga komoditas & pasar (Gemini + Google Search)
 * ========================================================================== */

/* URL berisi garis miring ganda disusun saat runtime (lihat catatan di 01-core). */
const LEAFLET = CDN + 'leaflet@1.9.4/dist/';
const TILE_URL = ['https:', '', '{s}.tile.openstreetmap.org', '{z}', '{x}', '{y}.png'].join(SL);
const OSM_URL = ['https:', '', 'www.openstreetmap.org', 'copyright'].join(SL);
const GMAPS_URL = ['https:', '', 'www.google.com', 'maps', 'search', ''].join(SL);
const KANAL = ['Email', 'WhatsApp', 'Telegram'];
const KANAL_IC = { Email: 'mail', WhatsApp: 'message-circle', Telegram: 'send' };
const KANAL_SET = { Email: 'EMAIL_AKTIF', WhatsApp: 'WA_AKTIF', Telegram: 'TELEGRAM_AKTIF' };

/* ---------- Helper umum ---------- */
function kanalList(v) {
  const out = [];
  String(v || '').split(/[,+]/).map(x => x.trim().toLowerCase()).forEach(x => { const k = KANAL.find(c => c.toLowerCase() === x); if (k && out.indexOf(k) < 0) out.push(k); });
  return out.length ? out : ['Email'];
}
const jamOf = r => { const m = String((r && r.Jam) || '').match(/^(\d{1,2})[:.](\d{2})/); return m ? pad(m[1]) + ':' + m[2] : '06:00'; };
const kanalIcons = v => kanalList(v).map(k => `<span class="kan-ic" data-tip="${k}">${ic(KANAL_IC[k], 'sm')}</span>`).join('');
function agoText(iso) {
  if (!iso) return '—';
  const d = new Date(iso), s = Math.round((Date.now() - d.getTime()) / 1000);
  if (isNaN(s)) return '—';
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.round(s / 60) + ' menit lalu';
  if (s < 86400) return Math.round(s / 3600) + ' jam lalu';
  return tglJam(iso);
}
function distM(a, b) {
  const R = 6371000, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function devLabel() {
  const u = navigator.userAgent || '';
  return /Android/i.test(u) ? 'Android' : /iPhone|iPad|iPod/i.test(u) ? 'iPhone/iPad' : /Windows/i.test(u) ? 'Windows' : /Macintosh/i.test(u) ? 'Mac' : /Linux/i.test(u) ? 'Linux' : 'Perangkat';
}
function loadCss(href) {
  if (LOADED[href]) return LOADED[href];
  LOADED[href] = new Promise((res, rej) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = res; l.onerror = () => { delete LOADED[href]; rej(new Error('Gagal memuat tampilan peta. Periksa koneksi internet.')); }; document.head.appendChild(l); });
  return LOADED[href];
}
async function ensureLeaflet() { await Promise.all([loadCss(LEAFLET + 'leaflet.css'), loadScript(LEAFLET + 'leaflet.js')]); return window.L; }
/** Markdown ringan → HTML aman (tebal, poin, judul, paragraf). */
function mdLite(src) {
  const bold = new RegExp('\\*\\*([^*]+)\\*\\*', 'g');
  const lines = esc(src || '').split(/\r?\n/);
  let html = '', inList = false;
  lines.forEach(l => {
    const t = l.replace(bold, '<b>$1</b>');
    const li = t.match(/^\s{0,6}[-*•]\s+(.+)$/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${li[1]}</li>`; return; }
    if (inList) { html += '</ul>'; inList = false; }
    const h = t.match(/^#{1,4}\s+(.+)$/);
    if (h) html += `<p class="semi">${h[1]}</p>`;
    else if (t.trim()) html += `<p>${t}</p>`;
  });
  if (inList) html += '</ul>';
  return html;
}
const liveUsers = () => S.users.filter(u => u.Status !== 'Dihapus');

/* ==========================================================================
 * 1) HAPUS & PULIHKAN PENGGUNA
 * ========================================================================== */
function userFootprint(id) {
  const has = (n, f) => D(n).filter(f).length;
  return [
    ['Pemasukan', has('Pemasukan', r => r.Penerima === id || r.Dibuat_Oleh === id)],
    ['Pengeluaran', has('Pengeluaran', r => r.Anggota === id || r.Dibuat_Oleh === id)],
    ['Rekening & dompet', has('Rekening', r => r.Pemilik === id)],
    ['Investasi', has('Investasi', r => r.Pengelola === id)],
    ['Aset', has('Aset', r => r.Atas_Nama === id)],
    ['Tabungan & tujuan', has('Tujuan_Keuangan', r => r.Pemilik === id)],
    ['Uang jajan', has('Uang_Jajan', r => r.Anak_ID === id)],
    ['Dokumen', has('Dokumen', r => r.Pemilik === id)],
    ['Pengingat', has('Pengingat', r => String(r.Penerima || '').split(',').indexOf(id) >= 0)]
  ].filter(x => x[1] > 0);
}
ACT.usrDel = el => {
  const u = S.users.find(x => x.ID === el.dataset.id);
  if (!u) return;
  const fp = userFootprint(u.ID);
  const ov = modal({ title: 'Hapus pengguna ' + u.Nama + '?',
    body: `<div class="row mb-16">${avatar(u, 'lg')}<div class="col"><b>${esc(u.Nama)}</b><span class="small muted">${esc(ROLE_LABEL[u.Peran] || u.Peran)} · @${esc(u.Username)}</span></div></div>
      <div class="callout t-warn mb-16">${ic('triangle-alert')}<div class="small"><b>Yang terjadi setelah dihapus:</b><ul class="tight-list"><li>Akun tidak dapat masuk lagi dan sesi yang sedang aktif langsung berakhir.</li><li>Tidak menerima notifikasi/pengingat dan berhenti berbagi lokasi.</li><li>Nama tidak muncul lagi di pilihan anggota untuk data baru.</li></ul></div></div>
      <div class="callout t-ok mb-16">${ic('shield-check')}<div class="small"><b>Tetap disimpan sebagai data riwayat:</b> ${fp.length ? fp.map(x => `${esc(x[0])} (${x[1]})`).join(', ') + ', ' : ''}log aktivitas, dan riwayat perubahan. Di laporan, namanya ditandai <i>(dihapus)</i>. Akun dapat dipulihkan kembali bila diperlukan.</div></div>
      <div class="form-grid"><div class="fld c12" data-k="alasan"><label for="udAlasan">Alasan penghapusan<span class="req">*</span></label><input id="udAlasan" class="inp" maxlength="300" placeholder="mis. Akun ganda / tidak dipakai lagi"><div class="err">${ic('circle-alert', 'sm')}<span>Wajib diisi.</span></div></div>
      <div class="fld c12" data-k="konf"><label for="udKonf">Ketik username <b>${esc(u.Username)}</b> untuk konfirmasi<span class="req">*</span></label><input id="udKonf" class="inp" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="err">${ic('circle-alert', 'sm')}<span>Username tidak sesuai.</span></div></div></div>`,
    foot: `<button class="btn btn-secondary" data-close>Batal</button><button class="btn btn-danger" data-ok>${ic('user-x', 'sm')}Hapus Pengguna</button>` });
  $('[data-ok]', ov).onclick = async e => {
    const a = $('#udAlasan', ov), k = $('#udKonf', ov);
    const badA = !a.value.trim(), badK = k.value.trim().toLowerCase() !== String(u.Username).toLowerCase();
    a.closest('.fld').classList.toggle('invalid', badA); k.closest('.fld').classList.toggle('invalid', badK);
    if (badA || badK) { (badA ? a : k).focus(); return; }
    try {
      const r = await busy(e.currentTarget, server('userDelete', { id: u.ID, alasan: a.value.trim(), konfirmasi: k.value.trim() }));
      upsertLocalUser(r.user); ov.close(); rerender(); scheduleSync(300);
      toast(u.Nama + ' dihapus. Data riwayatnya tetap tersimpan.', 'ok');
    } catch (x) { toast(x.message, 'err'); }
  };
};
ACT.usrRestore = async el => {
  const u = S.users.find(x => x.ID === el.dataset.id);
  if (!u || !await confirmBox({ title: 'Pulihkan ' + u.Nama + '?', text: 'Akun aktif kembali dengan PIN baru yang ditampilkan sekali. Pengguna wajib mengganti PIN saat masuk.', ok: 'Pulihkan' })) return;
  try { const r = await busy(el, server('userRestore', { id: u.ID })); upsertLocalUser(r.user); rerender(); scheduleSync(300); showPin(r.user, r.pin); }
  catch (e) { toast(e.message, 'err'); }
};
ACT.usrShowDel = () => { S.ui.usrDel = !S.ui.usrDel; rerender(); };

/* ==========================================================================
 * 2) LOKASI KELUARGA
 * ========================================================================== */
/* ---------- a. Berbagi lokasi dari perangkat anggota (atas izin) ---------- */
const LOC = { watch: null, timer: 0, pos: null, sent: null, lastSent: 0, busy: false, err: '', asked: false, warned: false };
const locIntervalMs = () => Math.max(1, N(setg('LOKASI_INTERVAL')) || 5) * 60000;
function locWanted() { return !!(S.token && S.user && setg('LOKASI_AKTIF') === 'Ya' && S.user.Berbagi_Lokasi === 'Ya'); }
function locErrMsg(e) {
  if (!e) return 'Lokasi tidak tersedia.';
  if (e.code === 1) return 'Izin lokasi diblokir di browser. Buka pengaturan situs pada browser, izinkan Lokasi untuk SAKUKU, lalu muat ulang.';
  if (e.code === 3) return 'Lokasi belum didapat (waktu habis). Pastikan GPS/Lokasi perangkat menyala.';
  return 'Lokasi belum tersedia. Pastikan GPS/Lokasi perangkat menyala.';
}
function locAfterBoot(r) {
  if (locWanted()) locStart(); else locStop();
  if (r && r.lokasiMinta) locRequested();
  else locMaybeAsk();
  chromeLoc();
}
function locStart() {
  if (!navigator.geolocation) { LOC.err = 'Browser perangkat ini tidak mendukung lokasi.'; return; }
  if (LOC.watch === null) {
    try { LOC.watch = navigator.geolocation.watchPosition(p => locGot(p), locErr, { enableHighAccuracy: true, maximumAge: 60000, timeout: 45000 }); }
    catch (e) { LOC.err = e.message; LOC.watch = null; }
  }
  if (!LOC.timer) LOC.timer = setInterval(locTick, 60000);
}
function locStop() {
  if (LOC.watch !== null && navigator.geolocation) { try { navigator.geolocation.clearWatch(LOC.watch); } catch (e) { } }
  LOC.watch = null;
  if (LOC.timer) { clearInterval(LOC.timer); LOC.timer = 0; }
  chromeLoc();
}
function locTick() {
  if (!locWanted() || document.visibilityState !== 'visible') return;
  if (Date.now() - LOC.lastSent < locIntervalMs() - 5000) return;
  navigator.geolocation.getCurrentPosition(p => locGot(p), locErr, { enableHighAccuracy: true, maximumAge: 30000, timeout: 30000 });
}
function locGot(p, force) {
  const c = p.coords, now = Date.now();
  LOC.err = '';
  LOC.pos = { lat: c.latitude, lng: c.longitude, acc: c.accuracy };
  const moved = LOC.sent ? distM(LOC.sent, LOC.pos) : Infinity;
  const due = !LOC.lastSent || now - LOC.lastSent >= locIntervalMs() || (moved >= 250 && now - LOC.lastSent >= 60000);
  if (force || due) locSend(force);
}
function locErr(e) {
  LOC.err = locErrMsg(e);
  if (e && e.code === 1) { locStop(); if (!LOC.warned) { LOC.warned = true; toast(LOC.err, 'err', { ms: 9000 }); } }
  if (S.page === 'pengaturan') rerender();
}
async function locSend(force) {
  if (!LOC.pos || LOC.busy || !S.token) return;
  LOC.busy = true;
  try {
    const r = await rpc('api', S.token, 'lokasiKirim', { lat: LOC.pos.lat, lng: LOC.pos.lng, acc: LOC.pos.acc, dev: devLabel(), force: !!force });
    if (r && r.success && r.data) {
      if (r.data.ok && !r.data.skipped) { LOC.lastSent = Date.now(); LOC.sent = Object.assign({ at: new Date().toISOString() }, LOC.pos); }
      if (r.data.off || r.data.consent === false) { if (r.data.consent === false && S.user) S.user.Berbagi_Lokasi = 'Tidak'; locStop(); }
    }
  } catch (e) { }
  finally { LOC.busy = false; chromeLoc(); if (S.page === 'pengaturan') rerender(); }
}
function locRequested() {
  if (locWanted() && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(p => { locGot(p, true); toast('Administrator meminta lokasi terkini Anda — lokasi sudah dikirim.', 'info'); }, locErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  } else if (setg('LOKASI_AKTIF') === 'Ya' && !isS()) locAsk({ requested: true });
}
function locMaybeAsk() {
  if (LOC.asked || !S.user || isS() || setg('LOKASI_AKTIF') !== 'Ya' || S.user.Berbagi_Lokasi) return;
  let last = 0; try { last = N(localStorage.getItem('sakuku_locask_' + S.user.ID)); } catch (e) { }
  if (Date.now() - last < 7 * 864e5) return;
  LOC.asked = true;
  setTimeout(() => { if (S.token && !$('#overlay-root').children.length) locAsk({}); }, 1500);
}
function locAsk(o) {
  const admin = (S.users.find(u => u.Peran === 'Suami' && u.Status === 'Aktif') || {}).Nama || 'Administrator';
  const ov = modal({ title: o.requested ? 'Permintaan lokasi dari ' + admin : 'Bagikan lokasi ke Administrator?', size: 'sm',
    body: `<div class="center mb-16"><span class="icon-tile lg" style="margin:auto">${ic('map-pin')}</span></div>
      <p class="muted">${o.requested ? `${esc(admin)} meminta lokasi terkini Anda.` : `${esc(admin)} mengaktifkan fitur <b>Lokasi Keluarga</b>.`} Jika Anda setuju:</p>
      <ul class="tight-list small muted"><li>Lokasi perangkat ini dikirim ke Administrator kira-kira setiap ${N(setg('LOKASI_INTERVAL')) || 5} menit, <b>hanya selama SAKUKU terbuka</b>.</li><li>Ikon ${ic('map-pin', 'sm')} di bagian atas menandakan lokasi sedang dibagikan.</li><li>Anda dapat menghentikannya kapan saja di <b>Akun Saya</b>.</li></ul>`,
    foot: `<button class="btn btn-secondary" data-later>Tidak sekarang</button><button class="btn btn-primary" data-ok>${ic('map-pin', 'sm')}Izinkan & Bagikan</button>` });
  $('[data-later]', ov).onclick = () => { try { localStorage.setItem('sakuku_locask_' + S.user.ID, String(Date.now())); } catch (e) { } ov.close(); };
  $('[data-ok]', ov).onclick = e => { locEnable(e.currentTarget).then(ok => { if (ok) ov.close(); }); };
}
function locEnable(btn) {
  return new Promise(resolve => {
    if (!navigator.geolocation) { toast('Browser perangkat ini tidak mendukung lokasi.', 'err'); return resolve(false); }
    if (btn) { btn.disabled = true; btn.dataset.h = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> Meminta izin…'; }
    const done = ok => { if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.h; } resolve(ok); };
    navigator.geolocation.getCurrentPosition(async p => {
      try {
        const r = await server('lokasiIzin', { on: true });
        S.user = Object.assign({}, S.user, r.user); upsertLocalUser(r.user);
        LOC.err = ''; locStart(); locGot(p, true);
        toast('Berbagi lokasi aktif', 'ok'); rerender(); done(true);
      } catch (e) { toast(e.message, 'err'); done(false); }
    }, e => { LOC.err = locErrMsg(e); toast(LOC.err, 'err', { ms: 9000 }); done(false); if (S.page === 'pengaturan') rerender(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  });
}
async function locDisable() {
  try {
    const r = await server('lokasiIzin', { on: false });
    S.user = Object.assign({}, S.user, r.user); upsertLocalUser(r.user);
    locStop(); LOC.sent = null; LOC.lastSent = 0;
    toast('Berbagi lokasi dihentikan', 'ok');
  } catch (e) { toast(e.message, 'err'); }
  rerender();
}
CHG.locToggle = el => { if (el.checked) locEnable(null).then(ok => { if (!ok) rerender(); }); else locDisable(); };
function chromeLoc() {
  const c = $('#locChip'); if (!c) return;
  const on = locWanted() && LOC.watch !== null;
  c.hidden = !on;
  c.title = on ? 'Lokasi Anda dibagikan ke Administrator' + (LOC.sent ? ' · terakhir ' + agoText(LOC.sent.at) : '') : '';
}
ACT.locInfo = () => go('pengaturan', { tab: 'akun' });
/** Kartu di Akun Saya / Pengaturan → Akun & Tampilan. */
function locCard() {
  if (setg('LOKASI_AKTIF') !== 'Ya' && S.user.Berbagi_Lokasi !== 'Ya') return '';
  const on = S.user.Berbagi_Lokasi === 'Ya', st = on && setg('LOKASI_AKTIF') !== 'Ya';
  return `<div class="card"><div class="card-h"><div><h2>Berbagi Lokasi</h2><div class="sub">Lokasi perangkat ini dapat dilihat Administrator di menu Lokasi Keluarga.</div></div><label class="switch"><input type="checkbox" data-change="locToggle" ${on ? 'checked' : ''}><span class="tr"></span><span class="small semi">${on ? 'Aktif' : 'Nonaktif'}</span></label></div>
    ${st ? `<p class="small muted">Fitur sedang dinonaktifkan Administrator, lokasi tidak dikirim.</p>` : on ? `<div class="row wrap" style="gap:8px">${LOC.err ? pill('Bermasalah', 'bad', 'circle-alert') : LOC.sent ? pill('Terkirim ' + agoText(LOC.sent.at), 'ok', 'map-pin') : pill('Menunggu sinyal lokasi…', 'info', 'locate-fixed')}${LOC.sent ? `<span class="small muted">Akurasi ±${Math.round(LOC.sent.acc)} m</span>` : ''}</div>${LOC.err ? `<p class="small neg mt-8">${esc(LOC.err)}</p>` : ''}` : ''}
    <ul class="tight-list small muted mt-12"><li>Dikirim kira-kira setiap ${N(setg('LOKASI_INTERVAL')) || 5} menit dan saat Anda berpindah, <b>hanya selama SAKUKU terbuka</b> di perangkat ini.</li><li>Riwayat lokasi disimpan ${N(setg('LOKASI_RETENSI')) || 30} hari lalu dihapus otomatis.</li></ul></div>`;
}

/* ---------- b. Peta Lokasi Keluarga (Administrator) ---------- */
const LOKM = { map: null, el: null, layer: null, fitted: false, sel: '', tgl: '', data: null, at: 0, loading: false, err: '' };
view('lokasi', {
  roles: SO, noFab: true,
  render() {
    const aktif = setg('LOKASI_AKTIF') === 'Ya', tg = LOKM.tgl || today(), d = LOKM.data;
    const head = pageHead('Lokasi Keluarga', 'Posisi anggota keluarga yang mengizinkan berbagi lokasi, beserta jejak perjalanan per hari.',
      aktif ? `<input type="date" class="inp" style="width:auto" value="${tg}" max="${today()}" data-change="lokTgl" aria-label="Tanggal jejak"><button class="btn btn-secondary" data-act="lokReload">${ic('refresh-cw', 'sm')}Perbarui</button>` : '');
    const settingsCard = `<div class="card"><div class="card-h"><div><h2>Pengaturan Lokasi</h2><div class="sub">Berlaku untuk seluruh anggota keluarga.</div></div><label class="switch"><input type="checkbox" data-change="lokAktif" ${aktif ? 'checked' : ''}><span class="tr"></span><span class="small semi">${aktif ? 'Aktif' : 'Nonaktif'}</span></label></div>
      <div class="form-grid"><div class="fld c6"><label for="lkInt">Kirim lokasi setiap</label><div class="inp-group"><input id="lkInt" class="inp num" type="number" min="1" max="60" value="${N(setg('LOKASI_INTERVAL')) || 5}"><span class="suf">menit</span></div></div>
      <div class="fld c6"><label for="lkRet">Simpan riwayat selama</label><div class="inp-group"><input id="lkRet" class="inp num" type="number" min="1" max="365" value="${N(setg('LOKASI_RETENSI')) || 30}"><span class="suf">hari</span></div></div></div>
      <button class="btn btn-primary btn-sm mt-12" data-act="lokSaveSet">${ic('save', 'sm')}Simpan</button></div>`;
    const info = `<div class="callout t-info">${ic('shield-check')}<div class="small"><b>Privasi & cara kerja.</b> Lokasi hanya dikirim dari perangkat anggota yang <b>menyetujui</b> berbagi lokasi, dan hanya <b>selama aplikasi SAKUKU terbuka</b> di perangkat tersebut (aplikasi web tidak bisa melacak di latar belakang). Anggota melihat ikon ${ic('map-pin', 'sm')} saat lokasinya dibagikan dan dapat menghentikannya kapan saja. Setiap kali peta dibuka tercatat di Log Aktivitas.</div></div>`;
    if (!aktif) return `${head}<div class="stack">${`<div class="card">${emptyState({ icon: 'map-pin', title: 'Fitur Lokasi Keluarga belum aktif', text: 'Aktifkan fitur ini, lalu minta anggota keluarga membuka SAKUKU di ponselnya dan menyetujui berbagi lokasi.' })}</div>`}${settingsCard}${info}</div>`;
    const users = liveUsers().filter(u => u.Status === 'Aktif');
    const info2 = id => d && d.users ? d.users.find(x => x.id === id) || {} : {};
    const iv = N(setg('LOKASI_INTERVAL')) || 5;
    const list = users.map(u => {
      const x = info2(u.ID), last = x.last, berbagi = x.berbagi !== undefined ? x.berbagi : u.Berbagi_Lokasi === 'Ya';
      const old = last ? (Date.now() - new Date(last.t).getTime()) / 60000 > iv * 3 : true;
      const nPts = d ? d.points.filter(p => p.u === u.ID).length : 0;
      return `<div class="lok-mem ${LOKM.sel === u.ID ? 'on' : ''}"><div class="row">${avatar(u)}<div class="grow" style="min-width:0"><div class="semi trunc">${esc(u.Nama)} <span class="xs muted">${esc(u.Peran)}</span></div>
        <div class="xs muted">${last ? `${old ? 'Terakhir terlihat ' : ''}${agoText(last.t)} · ±${Math.round(last.acc || 0)} m${last.dev ? ' · ' + esc(last.dev) : ''}` : 'Belum ada data lokasi'}</div></div>
        ${berbagi ? (last && !old ? pill('Aktif', 'ok') : pill('Berbagi', 'info')) : pill('Belum izin', 'draft')}</div>
        <div class="row wrap mt-8" style="gap:6px">${last ? `<button class="btn btn-secondary btn-xs" data-act="lokFocus" data-id="${u.ID}">${ic('locate-fixed', 'sm')}Lihat</button>` : ''}
        <button class="btn btn-secondary btn-xs" data-act="lokTrail" data-id="${u.ID}" ${nPts ? '' : 'disabled'}>${ic('route', 'sm')}Jejak${nPts ? ' (' + nPts + ')' : ''}</button>
        ${u.ID !== S.user.ID ? `<button class="btn btn-secondary btn-xs" data-act="lokMinta" data-id="${u.ID}">${ic('bell-ring', 'sm')}${x.diminta ? 'Diminta…' : 'Minta lokasi'}</button>` : ''}
        ${last ? `<a class="btn btn-ghost btn-xs" href="${GMAPS_URL}?api=1&query=${last.lat},${last.lng}" target="_blank" rel="noopener">${ic('external-link', 'sm')}Maps</a>` : ''}</div></div>`;
    }).join('');
    const nShare = d ? d.users.filter(x => x.berbagi).length : users.filter(u => u.Berbagi_Lokasi === 'Ya').length;
    return `${head}<div class="stack"><div class="grid"><div class="c-8"><div class="card tight lok-card">${LOKM.err ? `<div class="callout t-bad" style="margin:12px">${ic('circle-alert')}<span class="small">${esc(LOKM.err)}</span></div>` : ''}<div id="lokMapHost" class="lok-host">${!LOKM.el ? `<div class="center" style="padding:60px"><span class="spin"></span><p class="muted mt-12">Memuat peta…</p></div>` : ''}</div>
        <div class="row between wrap lok-legend"><span class="small muted">${d ? `Jejak ${tg === today() ? 'hari ini' : tgl(tg)}${LOKM.sel ? ': <b>' + esc(uName(LOKM.sel)) + '</b>' : ' — pilih “Jejak” pada anggota'}` : 'Memuat data lokasi…'}</span>${LOKM.sel ? `<button class="link xs" data-act="lokTrail" data-id="">Sembunyikan jejak</button>` : ''}</div></div></div>
      <div class="c-4 stack"><div class="card"><div class="card-h"><h2>Anggota</h2>${pill(nShare + ' berbagi', nShare ? 'ok' : 'draft')}</div><div class="stack sm">${list || emptyState({ icon: 'users', title: 'Belum ada anggota aktif' })}</div></div></div></div>
      ${info}${settingsCard}</div>`;
  },
  mount(root) {
    if (setg('LOKASI_AKTIF') !== 'Ya') return;
    lokMapAttach(root);
    if (!LOKM.loading && (!LOKM.data || Date.now() - LOKM.at > 110000) && document.visibilityState === 'visible') lokLoad(!LOKM.data);
  }
});
async function lokLoad(log) {
  LOKM.loading = true;
  try {
    LOKM.data = await server('lokasiData', { tanggal: LOKM.tgl || today(), log: !!log });
    LOKM.at = Date.now(); LOKM.err = '';
  } catch (e) { LOKM.err = e.message; LOKM.at = Date.now(); }
  LOKM.loading = false;
  if (S.page === 'lokasi') rerender();
}
function lokMapAttach(root) {
  const host = $('#lokMapHost', root); if (!host) return;
  if (!LOKM.el) { LOKM.el = document.createElement('div'); LOKM.el.className = 'lok-map'; }
  ensureLeaflet().then(L => {
    if (!host.isConnected) return;
    host.innerHTML = ''; host.appendChild(LOKM.el);
    if (!LOKM.map) {
      LOKM.map = L.map(LOKM.el, { zoomControl: true }).setView([-3.6954, 128.1814], 12);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: `&copy; <a href="${OSM_URL}" target="_blank" rel="noopener">OpenStreetMap</a>` }).addTo(LOKM.map);
      LOKM.layer = L.layerGroup().addTo(LOKM.map);
    }
    setTimeout(() => { if (LOKM.map) { LOKM.map.invalidateSize(); lokDraw(); } }, 30);
  }).catch(e => { if (host.isConnected) host.innerHTML = `<div style="padding:24px">${emptyState({ icon: 'map-pin-off', title: 'Peta gagal dimuat', text: esc(e.message) })}</div>`; });
}
function lokDraw() {
  const L = window.L, d = LOKM.data;
  if (!L || !LOKM.map || !d) return;
  LOKM.layer.clearLayers();
  const bounds = [], iv = N(setg('LOKASI_INTERVAL')) || 5;
  d.users.forEach(x => {
    const u = userOf(x.id); if (!u || !x.last) return;
    const ll = [x.last.lat, x.last.lng], col = u.Warna || '#2E7D57';
    const old = (Date.now() - new Date(x.last.t).getTime()) / 60000 > iv * 3;
    const ini = String(u.Nama).split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
    if (x.last.acc && x.last.acc < 3000) L.circle(ll, { radius: x.last.acc, color: col, weight: 1, opacity: .5, fillOpacity: .08 }).addTo(LOKM.layer);
    L.marker(ll, { icon: L.divIcon({ className: 'lok-pin-wrap', html: `<div class="lok-pin ${old ? 'old' : ''}" style="--c:${col}"><span>${esc(ini)}</span></div>`, iconSize: [40, 48], iconAnchor: [20, 46], popupAnchor: [0, -42] }) })
      .bindPopup(`<b>${esc(u.Nama)}</b><br><span class="xs">${esc(agoText(x.last.t))} · ±${Math.round(x.last.acc || 0)} m</span>`).addTo(LOKM.layer);
    bounds.push(ll);
  });
  if (LOKM.sel) {
    const pts = d.points.filter(p => p.u === LOKM.sel).sort((a, b) => a.t < b.t ? -1 : 1), u = userOf(LOKM.sel) || {}, col = u.Warna || '#2E7D57';
    if (pts.length) {
      const lls = pts.map(p => [p.lat, p.lng]);
      L.polyline(lls, { color: col, weight: 4, opacity: .75 }).addTo(LOKM.layer);
      pts.forEach((p, i) => L.circleMarker([p.lat, p.lng], { radius: i === 0 || i === pts.length - 1 ? 6 : 4, color: '#fff', weight: 1.5, fillColor: col, fillOpacity: 1 }).bindTooltip(tglJam(p.t).slice(-5) + (i === 0 ? ' · awal' : i === pts.length - 1 ? ' · akhir' : '')).addTo(LOKM.layer));
      if (LOKM.fitSel) { LOKM.map.fitBounds(L.latLngBounds(lls).pad(0.25), { maxZoom: 17 }); LOKM.fitSel = false; }
    }
  }
  if (!LOKM.fitted && bounds.length) { LOKM.map.fitBounds(L.latLngBounds(bounds).pad(0.3), { maxZoom: 16 }); LOKM.fitted = true; }
}
ACT.lokReload = el => { busy(el, lokLoad(true)); };
CHG.lokTgl = el => { LOKM.tgl = el.value || today(); LOKM.data = null; LOKM.fitSel = !!LOKM.sel; rerender(); };
ACT.lokFocus = el => {
  const x = LOKM.data && LOKM.data.users.find(u => u.id === el.dataset.id);
  if (!x || !x.last || !LOKM.map) return;
  LOKM.map.setView([x.last.lat, x.last.lng], Math.max(LOKM.map.getZoom(), 16));
  LOKM.layer.eachLayer(l => { if (l.getLatLng && l.getPopup && l.getPopup() && Math.abs(l.getLatLng().lat - x.last.lat) < 1e-9 && Math.abs(l.getLatLng().lng - x.last.lng) < 1e-9) l.openPopup(); });
  if (LOKM.el) LOKM.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
ACT.lokTrail = el => { LOKM.sel = LOKM.sel === el.dataset.id ? '' : el.dataset.id; LOKM.fitSel = !!LOKM.sel; rerender(); };
ACT.lokMinta = async el => {
  try {
    const r = await busy(el, server('lokasiMinta', { id: el.dataset.id }));
    const x = LOKM.data && LOKM.data.users.find(u => u.id === el.dataset.id); if (x) x.diminta = true;
    toast(r.berbagi ? 'Permintaan dikirim. Lokasi masuk saat SAKUKU terbuka di perangkatnya.' : 'Permintaan dikirim. Anggota akan diminta persetujuan berbagi lokasi saat membuka SAKUKU.', 'ok', { ms: 6000 });
    rerender();
  } catch (e) { toast(e.message, 'err'); }
};
CHG.lokAktif = el => act('settingSave', { kv: { LOKASI_AKTIF: el.checked ? 'Ya' : 'Tidak' } }, { msg: el.checked ? 'Fitur Lokasi Keluarga diaktifkan' : 'Fitur Lokasi Keluarga dinonaktifkan', apply: () => { S.settings.LOKASI_AKTIF = el.checked ? 'Ya' : 'Tidak'; LOKM.data = null; }, done: () => { locAfterBoot(null); } });
ACT.lokSaveSet = () => {
  const kv = { LOKASI_INTERVAL: Math.max(1, Math.min(60, N($('#lkInt').value) || 5)), LOKASI_RETENSI: Math.max(1, Math.min(365, N($('#lkRet').value) || 30)) };
  act('settingSave', { kv }, { msg: 'Pengaturan lokasi disimpan', apply: () => Object.assign(S.settings, kv) });
};

/* ==========================================================================
 * 3) TANYA AI HARGA KOMODITAS & PASAR (Investasi)
 * ========================================================================== */
S.harga = [];
function hargaChips() {
  const inv = D('Investasi').filter(r => r.Status !== 'Ditutup');
  const has = k => inv.some(r => r.Instrumen === k);
  const saham = uniq(inv.filter(r => r.Instrumen === 'Saham').map(r => String(r.Nama).split(/[\s(]/)[0])).slice(0, 3);
  const q = ['Harga emas Antam hari ini (harga jual & buyback)', 'Harga emas di Pegadaian hari ini', 'IHSG hari ini', 'Kurs USD/IDR hari ini (JISDOR)'];
  if (saham.length) q.splice(2, 0, 'Harga saham ' + saham.join(', ') + ' terkini');
  else q.splice(2, 0, 'Harga saham BBRI dan BBCA terkini');
  if (has('Emas')) q.push('Berapa estimasi nilai emas kami saat ini?');
  if (has('Reksa Dana')) q.push('Perkembangan NAB reksa dana terkini');
  return q;
}
function hargaBody() {
  if (!S.harga.length) return `<div class="bub ai">Tanyakan harga emas, saham, kurs, atau komoditas lain. Jawaban dicari dari <b>beberapa sumber web terbaru</b> dan setiap angka disertai sumbernya.</div>`;
  return S.harga.map(m => m.me ? `<div class="bub me">${esc(m.t)}</div>`
    : m.wait ? `<div class="bub ai"><span class="spin"></span> Mencari dari beberapa sumber…</div>`
      : m.err ? `<div class="bub ai neg">${esc(m.err)}</div>`
        : `<div class="bub ai md">${m.tanpaWeb ? `<div class="callout t-warn mb-8 xs">${ic('triangle-alert', 'sm')}<span>Tanpa data web terbaru${m.galatWeb ? ' (' + esc(m.galatWeb) + ')' : ''}. Cek angka di sumber resmi.</span></div>` : ''}${mdLite(m.answer)}
          ${m.sources && m.sources.length ? `<div class="src-list"><div class="xs semi muted mb-8">${ic('globe', 'sm')} Sumber (${m.sources.length})</div>${m.sources.map((s, i) => `<a class="src" href="${esc(s.uri)}" target="_blank" rel="noopener" title="${esc(s.title)}"><span class="n">${i + 1}</span><span class="trunc">${esc(s.title)}</span>${ic('external-link', 'sm')}</a>`).join('')}</div>` : `<div class="xs muted mt-8">${ic('info', 'sm')} Model menjawab tanpa menelusuri web — periksa kembali angkanya.</div>`}
          ${m.suggest ? `<iframe class="gsugg" sandbox="allow-popups allow-popups-to-escape-sandbox" srcdoc="${esc('<base target="_blank">' + m.suggest)}" title="Saran penelusuran Google"></iframe>` : ''}
          <div class="xs muted mt-8">${esc([m.penyedia, m.model].filter(Boolean).join(' · '))} · ${esc(m.waktu || '')}</div></div>`).join('');
}
ACT.invAi = () => {
  const on = setg('AI_AKTIF') === 'Ya', key = setg('AI_SIAP'), ok = on && key;
  const ov = modal({ title: 'Tanya AI: Harga Komoditas & Pasar', sub: setg('AI_WEB') ? 'Gemini + Google Search · mencari dari beberapa sumber terbaru' : 'Penelusuran web aktif bila penyedia Google Gemini diatur', drawer: true, size: 'lg',
    body: `${!ok ? `<div class="callout t-info mb-16">${ic('info')}<div class="small">${!on ? 'Asisten AI belum diaktifkan.' : 'Penyedia AI belum diatur.'} ${isS() ? `<button class="link" data-go="pengaturan" data-p='{"tab":"ai"}' data-close>Buka Pengaturan → Penyedia AI</button>` : 'Minta Administrator mengaktifkannya di Pengaturan.'}</div></div>` : ''}
      <div class="chat harga-chat" id="hgBox">${hargaBody()}</div>
      <div class="row wrap mt-12" id="hgChips">${hargaChips().map(q => `<button class="chip" data-hq="${esc(q)}" ${ok ? '' : 'disabled'}>${esc(q)}</button>`).join('')}</div>
      <div class="row mt-12"><input id="hgIn" class="inp" maxlength="500" placeholder="${ok ? 'mis. Harga emas Antam 10 gram hari ini?' : 'Aktifkan Asisten AI untuk bertanya'}" ${ok ? '' : 'disabled'} aria-label="Pertanyaan harga"><button class="btn btn-primary" id="hgSend" ${ok ? '' : 'disabled'} aria-label="Kirim">${ic('send', 'sm')}</button></div>
      <p class="xs muted mt-12">${ic('shield-check', 'sm')} Yang dikirim ke penyedia AI: pertanyaan Anda serta total jumlah dan nilai per jenis investasi (tanpa nama instrumen, nama anggota, rekening, atau dokumen). Harga dapat berubah sewaktu-waktu; bukan nasihat investasi.</p>`,
    foot: `${S.harga.length ? `<button class="btn btn-ghost" data-clear style="margin-right:auto">${ic('trash2', 'sm')}Bersihkan</button>` : ''}<button class="btn btn-secondary" data-close>Tutup</button>` });
  const box = $('#hgBox', ov), inp = $('#hgIn', ov);
  const paint = () => { box.innerHTML = hargaBody(); box.scrollTop = box.scrollHeight; };
  const send = async q => {
    q = String(q || '').trim(); if (!q || !ok) return;
    if (S.harga.some(m => m.wait)) return;
    inp.value = ''; S.harga.push({ me: 1, t: q }, { wait: 1 }); paint();
    try { const r = await server('aiHarga', { q }); S.harga[S.harga.length - 1] = r; }
    catch (e) { S.harga[S.harga.length - 1] = { err: 'Maaf, ' + e.message }; }
    if (S.harga.length > 20) S.harga = S.harga.slice(-20);
    if (box.isConnected) paint();
  };
  $('#hgSend', ov).onclick = () => send(inp.value);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(inp.value); });
  $('#hgChips', ov).addEventListener('click', e => { const b = e.target.closest('[data-hq]'); if (b) send(b.dataset.hq); });
  const clr = $('[data-clear]', ov); if (clr) clr.onclick = () => { S.harga = []; paint(); clr.remove(); };
  box.scrollTop = box.scrollHeight;
  setTimeout(() => { if (ok && window.innerWidth > 767) inp.focus(); }, 60);
};

/* ==========================================================================
 * TAMPILAN v2.0: APLIKASI LAIN · FOTO PROFIL · KONTAK & PESAN (CRM) ·
 * DOKUMEN RESMI (template ber-QR) · MIGRASI DATA · PENYEDIA AI · JELASKAN DENGAN AI
 * ========================================================================== */

/* ---------- Foto profil: unggah → potong persegi → JPEG ±192 px (≤ 46 rb karakter) ---------- */
function fotoKecil(file) {
  return new Promise((res, rej) => {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return rej(new Error('Pilih foto JPG, PNG, atau WebP.'));
    if (file.size > 15 * 1024 * 1024) return rej(new Error('Ukuran foto maksimal 15 MB.'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Foto tidak dapat dibaca.'));
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(img.width, img.height), sx = (img.width - s) / 2, sy = (img.height - s) / 2, c = document.createElement('canvas');
        c.width = c.height = 192;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, s, s, 0, 0, 192, 192);
        let q = 0.86, out = c.toDataURL('image/jpeg', q);
        while (out.length > 46000 && q > 0.4) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        if (out.length > 46000) { c.width = c.height = 128; c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, 128, 128); out = c.toDataURL('image/jpeg', 0.7); }
        res(out);
      };
      img.onerror = () => rej(new Error('Format foto tidak didukung browser ini.'));
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
ACT.fotoUbah = el => {
  const uid = el.dataset.id || S.user.ID, inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const foto = await fotoKecil(f);
      const lama = (S.data.Foto_Profil || []).find(x => x.Pengguna === uid);
      upsertLocal('Foto_Profil', Object.assign({}, lama || { ID: tmpId() }, { Pengguna: uid, Foto: foto }));
      rerender();
      const r = await busy(el, server('userFoto', { uid, foto }));
      S.data.Foto_Profil = D('Foto_Profil').filter(x => x.Pengguna !== uid).concat(r.record ? [r.record] : []);
      rerender(); toast('Foto profil diperbarui', 'ok'); scheduleSync(800);
    } catch (e) { toast(e.message, 'err'); scheduleSync(100); }
  };
  inp.click();
};
ACT.fotoHapus = async el => {
  const uid = el.dataset.id || S.user.ID;
  if (!await confirmBox({ title: 'Hapus foto profil?', text: 'Avatar kembali ke inisial nama.', ok: 'Hapus' })) return;
  const s0 = snap();
  S.data.Foto_Profil = D('Foto_Profil').filter(x => x.Pengguna !== uid); rerender();
  try { await server('userFoto', { uid, foto: '' }); toast('Foto dihapus', 'ok'); scheduleSync(800); } catch (e) { restore(s0); rerender(); toast(e.message, 'err'); }
};

/* ---------- Aplikasi Lain ---------- */
const APL_IKON = ['app-window', 'globe', 'layout-grid', 'briefcase', 'graduation-cap', 'building2', 'landmark', 'calendar', 'file-text', 'shield-check', 'chart-bar', 'heart-pulse', 'shopping-cart', 'users', 'map', 'message-circle', 'book-open', 'wallet'];
const APL_WARNA = [['#2E7D57', 'Hijau'], ['#4F9AB0', 'Biru'], ['#E0A43B', 'Kuning'], ['#9B87D9', 'Ungu'], ['#E06C8B', 'Merah muda'], ['#58C2B0', 'Tosca'], ['#5F7268', 'Abu']];
const aplDaftar = () => D('Aplikasi').filter(a => isS() || a.Aktif === 'Ya').slice().sort((a, b) => N(a.Urutan) - N(b.Urutan) || String(a.Nama).localeCompare(b.Nama));
function aplAkses(a) {
  const pr = String(a.Akses_Peran || '').split(',').filter(Boolean), us = String(a.Akses_Pengguna || '').split(',').filter(Boolean);
  if (!pr.length && !us.length) return 'Semua anggota';
  return pr.map(x => x === 'Suami' ? 'Suami' : x === 'Istri' ? 'Istri' : 'Anak').concat(us.map(id => (S.users.find(u => u.ID === id) || {}).Nama || id)).join(', ');
}
view('aplikasi', {
  roles: ALL, noFab: true,
  render() {
    const list = aplDaftar();
    const kartu = a => {
      const col = a.Warna || '#2E7D57', dalam = a.Cara_Buka === 'Di dalam SAKUKU';
      const isi = `<span class="icon-tile lg" style="background:${tint(col, 18)};color:${deep(col)}">${ic(a.Ikon || 'app-window')}</span>
        <div class="grow col" style="gap:2px;min-width:0"><b class="trunc">${esc(a.Nama)}</b><span class="small muted line2">${esc(a.Deskripsi || a.URL.replace(/^https:\/\//, ''))}</span>
        <span class="row wrap" style="gap:6px;margin-top:4px">${pill(dalam ? 'Di dalam SAKUKU' : 'Tab baru', 'draft', dalam ? 'maximize-2' : 'external-link')}${isS() ? pill(aplAkses(a), 'info', 'users') : ''}${a.Aktif === 'Ya' ? '' : pill('Nonaktif', 'bad')}</span></div>`;
      const buka = dalam ? `<button type="button" class="apl-card" data-act="aplBuka" data-id="${esc(a.ID)}">${isi}</button>` : `<a class="apl-card" href="${esc(a.URL)}" target="_blank" rel="noopener noreferrer">${isi}</a>`;
      return `<div class="apl-wrap">${buka}${isS() ? `<button class="btn-icon apl-edit" data-act="aplUbah" data-id="${esc(a.ID)}" aria-label="Ubah ${esc(a.Nama)}">${ic('pencil', 'sm')}</button>` : ''}</div>`;
    };
    return `${pageHead('Aplikasi Lain', isS() ? 'Kelola tautan aplikasi web lain dan tentukan anggota yang boleh membukanya.' : 'Aplikasi web lain yang dibagikan untuk Anda.', isS() ? `<button class="btn btn-primary" data-act="aplUbah">${ic('plus', 'sm')}Tambah aplikasi</button>` : '')}
      ${list.length ? `<div class="apl-grid">${list.map(kartu).join('')}</div>` : `<div class="card">${emptyState({ icon: 'layout-grid', title: 'Belum ada aplikasi', text: isS() ? 'Tambahkan tautan aplikasi lain (mis. KOMPAS MR, absensi, portal sekolah), lalu atur siapa yang boleh mengaksesnya.' : 'Administrator belum membagikan aplikasi untuk Anda.', cta: isS() ? `<button class="btn btn-primary" data-act="aplUbah">${ic('plus', 'sm')}Tambah aplikasi</button>` : '' })}</div>`}
      ${isS() && list.length ? `<p class="small muted mt-16">${ic('info', 'sm')} Tautan “Di dalam SAKUKU” dibuka di jendela aplikasi. Sebagian situs menolak dibuka di dalam aplikasi lain; gunakan tombol “Buka di tab baru” bila halaman kosong.</p>` : ''}`;
  }
});
ACT.aplBuka = el => {
  const a = D('Aplikasi').find(x => x.ID === el.dataset.id); if (!a) return;
  modal({ title: a.Nama, sub: esc(a.URL), size: 'xl', body: `<div class="apl-frame"><iframe src="${esc(a.URL)}" title="${esc(a.Nama)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads" referrerpolicy="no-referrer" loading="eager"></iframe></div>`,
    foot: `<span class="small muted grow">Halaman kosong? Situs ini mungkin menolak dibuka di dalam aplikasi.</span><a class="btn btn-secondary" href="${esc(a.URL)}" target="_blank" rel="noopener noreferrer">${ic('external-link', 'sm')}Buka di tab baru</a><button class="btn btn-primary" data-close>Tutup</button>` });
};
ACT.aplUbah = el => {
  const rec = el && el.dataset.id ? D('Aplikasi').find(x => x.ID === el.dataset.id) : null;
  const pr = String((rec && rec.Akses_Peran) || '').split(','), us = String((rec && rec.Akses_Pengguna) || '').split(',');
  const anggota = S.users.filter(u => u.Status !== 'Dihapus');
  openForm({ title: rec ? 'Ubah aplikasi' : 'Tambah aplikasi', rec: rec || { Ikon: 'app-window', Warna: '#2E7D57', Cara_Buka: 'Tab baru', Aktif: 'Ya', Urutan: D('Aplikasi').length + 1 },
    fields: [
      { k: 'Nama', l: 'Nama aplikasi', req: true, col: 6, max: 60, ph: 'mis. KOMPAS MR' },
      { k: 'URL', l: 'Alamat (https://…)', req: true, col: 6, ph: 'https://…', valid: x => /^https:\/\/[^\s<>"']+$/.test(x) ? '' : 'Harus diawali https:// tanpa spasi.' },
      { k: 'Deskripsi', l: 'Keterangan singkat', col: 12, max: 160 },
      { k: 'Ikon', l: 'Ikon', t: 'select', col: 4, noEmpty: true, opts: APL_IKON.map(x => [x, x.replace(/-/g, ' ')]) },
      { k: 'Warna', l: 'Warna', t: 'select', col: 4, noEmpty: true, opts: APL_WARNA },
      { k: 'Urutan', l: 'Urutan', t: 'number', col: 4, min: 0 },
      { k: 'Cara_Buka', l: 'Cara membuka', t: 'seg', col: 12, req: true, opts: [['Tab baru', 'Tab baru'], ['Di dalam SAKUKU', 'Di dalam SAKUKU']] },
      { k: 'akses', l: 'Boleh diakses oleh', t: 'html', col: 12, html: () => `<div class="stack sm"><div class="small muted">Kosongkan semua = semua anggota. Centang peran dan/atau anggota tertentu.</div>
        <div class="row wrap">${['Suami', 'Istri', 'Anak'].map(p => `<label class="chk"><input type="checkbox" data-aplperan value="${p}" ${pr.indexOf(p) >= 0 ? 'checked' : ''}> Semua ${p === 'Suami' ? 'Suami' : p === 'Istri' ? 'Istri' : 'Anak'}</label>`).join('')}</div>
        <div class="row wrap">${anggota.map(u => `<label class="chk">${avatar(u, 'sm')}<input type="checkbox" data-aplorang value="${esc(u.ID)}" ${us.indexOf(u.ID) >= 0 ? 'checked' : ''}> ${esc(u.Nama)}</label>`).join('')}</div></div>` },
      { k: 'Aktif', l: 'Status', t: 'toggle', col: 12, on: 'Tampilkan di menu' }],
    del: rec ? () => removeRec('Aplikasi', rec.ID, { title: 'Hapus aplikasi ' + rec.Nama + '?', text: 'Tautan hilang dari menu semua anggota.' }) : null,
    onSubmit: (v, f, ov) => {
      v.Akses_Peran = $$('[data-aplperan]:checked', ov).map(x => x.value).join(',');
      v.Akses_Pengguna = $$('[data-aplorang]:checked', ov).map(x => x.value).join(',');
      saveRec('Aplikasi', v, { msg: rec ? 'Aplikasi diperbarui' : 'Aplikasi ditambahkan' });
    } });
};

/* ---------- Kontak & Pesan (CRM + antrean notifikasi + blast) ---------- */
const SEGMEN = ['Keluarga Inti', 'Keluarga Besar', 'Sekolah', 'Kreditur/Bank', 'Rekan', 'Lainnya'];
const KANAL_CRM = ['WhatsApp', 'Email', 'Telegram'];
const NQ = { data: null, memuat: false };
const WA_TONE = { Terdaftar: 'ok', 'Tidak Terdaftar': 'bad' };
const ANT_TONE = { Terkirim: 'ok', Antri: 'warn', Proses: 'info', Gagal: 'bad', Batal: 'draft' };
function muatAntrean(paksa) {
  if (NQ.memuat || (NQ.data && !paksa)) return;
  NQ.memuat = true;
  server('notif.antrean', {}).then(d => { NQ.data = d; }).catch(e => toast(e.message, 'err')).finally(() => { NQ.memuat = false; if (S.page === 'kontak') rerender(); });
}
view('kontak', {
  roles: SO, noFab: true,
  render() {
    const t = S.ui.tab.crm || 'kontak', kontak = D('CRM_Kontak');
    const tabsHtml = tabs('crm', [['kontak', 'Kontak', 'contact'], ['kirim', 'Kirim Pesan', 'megaphone'], ['antrean', 'Antrean', 'inbox'], ['matriks', 'Aturan Notifikasi', 'bell-ring']], 'kontak');
    let body = '';
    if (t === 'kontak') {
      body = card('', table('crm', {
        title: 'Kontak SAKUKU', rows: kontak, ph: 'Cari nama, nomor, email, tag…', text: r => [r.Nama, r.No_WA, r.Email, r.Tag, r.Segmen, r.Catatan].join(' '),
        filters: [{ k: 'Segmen', l: 'Segmen', opts: SEGMEN }, { k: 'Status_WA', l: 'Status WA', opts: ['Terdaftar', 'Tidak Terdaftar', ['', 'Belum dicek']], fn: (r, v) => (r.Status_WA || '') === v }, { k: 'Opt_Out', l: 'Opt-out', opts: [['Ya', 'Menolak pesan'], ['Tidak', 'Menerima']], fn: (r, v) => (r.Opt_Out === 'Ya' ? 'Ya' : 'Tidak') === v }],
        toolsExtra: `<button class="btn btn-secondary btn-sm" data-act="crmSinkron">${ic('refresh-cw', 'sm')}<span class="hide-sm">Sinkron anggota</span></button><button class="btn btn-secondary btn-sm" data-act="crmCekWa">${ic('badge-check', 'sm')}<span class="hide-sm">Cek nomor WA</span></button><button class="btn btn-primary btn-sm" data-act="crmUbah">${ic('plus', 'sm')}Kontak</button>`,
        cols: [{ k: 'Nama', l: 'Nama', f: r => `<div class="col" style="gap:2px"><b>${esc(r.Nama)}</b><span class="row wrap" style="gap:4px">${String(r.Tag || '').split(',').filter(Boolean).map(x => `<span class="chip xs">${esc(x.trim())}</span>`).join('')}${r.Opt_Out === 'Ya' ? pill('Opt-out', 'bad', 'ban') : ''}</span></div>` },
          { k: 'Segmen', l: 'Segmen', f: r => pill(r.Segmen || 'Lainnya', 'draft') },
          { k: 'No_WA', l: 'WhatsApp', f: r => r.No_WA ? `<div class="col" style="gap:2px"><span class="num">${esc(r.No_WA)}</span>${r.Status_WA ? pill(r.Status_WA, WA_TONE[r.Status_WA] || 'draft') : '<span class="xs muted">belum dicek</span>'}</div>` : '<span class="muted">—</span>' },
          { k: 'Email', l: 'Email', f: r => esc(r.Email || '—'), hideSm: true },
          { k: 'Jumlah_Pesan', l: 'Pesan', num: true, f: r => fmtN.format(N(r.Jumlah_Pesan)) },
          { k: 'Terakhir_Dihubungi', l: 'Terakhir', f: r => r.Terakhir_Dihubungi ? tglJam(r.Terakhir_Dihubungi) : '—', hideSm: true }],
        act: r => `<button class="btn btn-ghost btn-xs" data-act="crmRiwayat" data-id="${esc(r.ID)}">${ic('history', 'sm')}</button><button class="btn btn-secondary btn-xs" data-act="crmUbah" data-id="${esc(r.ID)}">Ubah</button>`,
        empty: { icon: 'contact', title: 'Belum ada kontak', text: 'Tekan “Sinkron anggota” untuk memasukkan anggota keluarga, lalu tambahkan kontak sekolah, keluarga besar, atau kreditur.' }
      }));
    }
    if (t === 'kirim') body = crmKirimHtml();
    if (t === 'antrean') { muatAntrean(); body = crmAntreanHtml(); }
    if (t === 'matriks') { muatAntrean(); body = crmMatriksHtml(); }
    return `${pageHead('Kontak & Pesan', 'Kontak keluarga besar, sekolah, dan kreditur · pesan massal WhatsApp/Email/Telegram yang aman dari blokir · antrean notifikasi.')}
      <div class="stack">${tabsHtml}${!setg('HAS_FONNTE') && t !== 'matriks' ? `<div class="callout t-info">${ic('info')}<span class="small">WhatsApp memakai Fonnte. Isi token di <button class="link" data-go="pengaturan" data-p='{"tab":"integrasi"}'>Pengaturan → Notifikasi &amp; Integrasi</button> dan aktifkan kanalnya.</span></div>` : ''}${body}</div>`;
  }
});
function crmKirimHtml() {
  const f = S.ui.crmF || (S.ui.crmF = { judul: '', kanal: 'WhatsApp', subjek: '', pesan: 'Assalamu\'alaikum {panggilan},\n\n— {keluarga}', segmen: [], tag: '', ukuran: String(N(setg('WA_BATCH')) || 20) });
  const blasts = D('Blast').slice().sort((a, b) => String(b.Dibuat_Pada).localeCompare(String(a.Dibuat_Pada))).slice(0, 10);
  const nSas = D('CRM_Kontak').filter(k => (!f.segmen.length || f.segmen.indexOf(k.Segmen) >= 0) && k.Opt_Out !== 'Ya').length;
  return `<div class="grid"><div class="c-7 card"><div class="card-h"><div><h2>Pesan massal</h2><div class="sub">Dikirim bertahap per gelombang dengan jeda acak ${esc(setg('WA_JEDA') || '3-8')} detik agar nomor aman dari blokir.</div></div></div>
    <div class="form-grid">
      <div class="fld c6"><label for="cb_judul">Judul (untuk riwayat)</label><input id="cb_judul" class="inp" data-crmf="judul" value="${esc(f.judul)}" placeholder="mis. Undangan arisan"></div>
      <div class="fld c6"><label>Kanal</label><div class="seg">${KANAL_CRM.map(k => `<button type="button" class="${f.kanal === k ? 'on' : ''}" data-act="crmKanal" data-v="${k}">${esc(k)}</button>`).join('')}</div></div>
      ${f.kanal === 'Email' ? `<div class="fld c12"><label for="cb_subjek">Subjek email</label><input id="cb_subjek" class="inp" data-crmf="subjek" value="${esc(f.subjek)}"></div>` : ''}
      <div class="fld c12"><label>Sasaran segmen <span class="xs muted">(kosong = semua)</span></label><div class="row wrap">${SEGMEN.map(s => `<label class="chk"><input type="checkbox" data-crmseg value="${esc(s)}" ${f.segmen.indexOf(s) >= 0 ? 'checked' : ''}> ${esc(s)}</label>`).join('')}</div></div>
      <div class="fld c6"><label for="cb_tag">Tag (opsional, pisahkan koma)</label><input id="cb_tag" class="inp" data-crmf="tag" value="${esc(f.tag)}" placeholder="mis. arisan, rt05"></div>
      <div class="fld c6"><label>Pesan per gelombang</label><div class="seg">${['10', '20', '50'].map(k => `<button type="button" class="${f.ukuran === k ? 'on' : ''}" data-act="crmUkuran" data-v="${k}">${k}</button>`).join('')}</div></div>
      <div class="fld c12"><label for="cb_pesan">Isi pesan</label><textarea id="cb_pesan" class="inp" rows="6" data-crmf="pesan">${esc(f.pesan)}</textarea>
        <div class="row wrap mt-8">${['{nama}', '{panggilan}', '{keluarga}'].map(v => `<button type="button" class="chip" data-act="crmVar" data-v="${v}">${v}</button>`).join('')}<span class="xs muted">Variabel diganti otomatis per kontak.</span></div></div>
    </div>
    <div id="crmPrev"></div>
    <div class="row wrap mt-16"><span class="small muted grow">±${nSas} kontak di segmen terpilih (sebelum dicek tujuan &amp; opt-out)</span><button class="btn btn-secondary" data-act="crmPratinjau">${ic('eye', 'sm')}Pratinjau</button><button class="btn btn-primary" data-act="crmKirim">${ic('send', 'sm')}Kirim</button></div></div>
    <div class="c-5 card"><div class="card-h"><h2>Riwayat pesan massal</h2></div>${blasts.length ? `<div class="stack sm">${blasts.map(b => { const tot = N(b.Total) || 1, ok = N(b.Terkirim), gg = N(b.Gagal); return `<div class="blast"><div class="row between"><b class="trunc">${esc(b.Judul)}</b>${pill(b.Status, { Berjalan: 'warn', Selesai: 'ok', Dihentikan: 'bad' }[b.Status] || 'draft')}</div>
      <div class="xs muted">${esc(b.Kanal)} · ${tglJam(b.Dibuat_Pada)} · ${fmtN.format(ok)}/${fmtN.format(tot)} terkirim${gg ? ' · ' + gg + ' gagal' : ''}</div>${progress(pct(ok + gg, tot), { status: gg ? 'warn' : 'ok' })}
      ${b.Status === 'Berjalan' ? `<div class="row mt-8"><button class="btn btn-ghost btn-xs" data-act="crmStop" data-id="${esc(b.ID)}">${ic('circle-pause', 'sm')}Hentikan</button><button class="btn btn-ghost btn-xs" data-act="antKuras">${ic('send', 'sm')}Kirim gelombang berikut</button></div>` : ''}</div>`; }).join('')}</div>` : emptyState({ icon: 'megaphone', title: 'Belum ada pesan massal' })}</div></div>`;
}
function crmSasaran() { const f = S.ui.crmF; return { segmen: f.segmen.slice(), tag: f.tag.split(',').map(x => x.trim()).filter(Boolean) }; }
document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-crmf]'); if (el && S.ui.crmF) S.ui.crmF[el.dataset.crmf] = el.value; });
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-crmseg]') && S.ui.crmF) { S.ui.crmF.segmen = $$('[data-crmseg]:checked').map(x => x.value); rerender(); } });
ACT.crmKanal = el => { S.ui.crmF.kanal = el.dataset.v; rerender(); };
ACT.crmUkuran = el => { S.ui.crmF.ukuran = el.dataset.v; rerender(); };
ACT.crmVar = el => { const ta = $('#cb_pesan'); if (!ta) return; const p = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, p) + el.dataset.v + ta.value.slice(p); S.ui.crmF.pesan = ta.value; ta.focus(); ta.setSelectionRange(p + el.dataset.v.length, p + el.dataset.v.length); };
function crmPayload(pratinjau) { const f = S.ui.crmF; return { judul: f.judul, kanal: f.kanal, subjek: f.subjek, pesan: f.pesan, sasaran: crmSasaran(), ukuranBatch: N(f.ukuran), pratinjau: !!pratinjau }; }
ACT.crmPratinjau = async el => {
  try {
    const r = await busy(el, server('crm.blast', crmPayload(true)));
    $('#crmPrev').innerHTML = `<div class="callout t-ok mt-16">${ic('users')}<div class="small"><b>${fmtN.format(r.total)} penerima</b>${r.dilewati.optOut || r.dilewati.tanpaTujuan ? ` · dilewati: ${r.dilewati.optOut} opt-out, ${r.dilewati.tanpaTujuan} tanpa ${esc(S.ui.crmF.kanal)}` : ''}<div class="bub ai mt-8" style="white-space:pre-wrap">${esc(r.contoh)}</div></div></div>`;
  } catch (e) { toast(e.message, 'err'); }
};
ACT.crmKirim = async el => {
  let pv;
  try { pv = await busy(el, server('crm.blast', crmPayload(true))); } catch (e) { return toast(e.message, 'err'); }
  if (!await confirmBox({ title: 'Kirim ke ' + pv.total + ' kontak?', html: `Pesan dikirim bertahap ${esc(S.ui.crmF.ukuran)} per gelombang lewat <b>${esc(S.ui.crmF.kanal)}</b>. Anda bisa menghentikannya dari riwayat.`, ok: 'Kirim sekarang' })) return;
  try {
    const r = await busy(el, server('crm.blast', crmPayload(false)));
    toast(r.total + ' pesan masuk antrean', 'ok');
    S.ui.crmF.judul = ''; NQ.data = null; scheduleSync(300); S.ui.tab.crm = 'antrean'; rerender();
  } catch (e) { toast(e.message, 'err'); }
};
ACT.crmStop = async el => { if (!await confirmBox({ title: 'Hentikan pesan massal?', text: 'Pesan yang belum terkirim dibatalkan.', ok: 'Hentikan', danger: true })) return; act('crm.blastStop', { id: el.dataset.id }, { msg: 'Pesan massal dihentikan', done: () => { NQ.data = null; } }); };
ACT.crmSinkron = async el => { try { const r = await busy(el, server('crm.sinkron')); toast(`Sinkron: ${r.baru} baru, ${r.diperbarui} diperbarui`, 'ok'); scheduleSync(150); } catch (e) { toast(e.message, 'err'); } };
ACT.crmCekWa = async el => { try { const r = await busy(el, server('crm.cekWa', {})); toast(`${r.dicek} nomor dicek · ${r.terdaftar} terdaftar di WhatsApp`, 'ok'); scheduleSync(150); } catch (e) { toast(e.message, 'err'); } };
ACT.crmUbah = el => {
  const rec = el && el.dataset.id ? D('CRM_Kontak').find(x => x.ID === el.dataset.id) : null;
  openForm({ title: rec ? 'Ubah kontak' : 'Tambah kontak', rec: rec || { Segmen: 'Keluarga Besar', Opt_Out: 'Tidak' },
    fields: [{ k: 'Nama', l: 'Nama', req: true, col: 6, max: 80 }, { k: 'Segmen', l: 'Segmen', t: 'select', col: 6, noEmpty: true, opts: SEGMEN },
      { k: 'No_WA', l: 'Nomor WhatsApp', t: 'tel', col: 6, ph: '08…', valid: x => !x || /^(\+?62|0)8\d{7,12}$/.test(String(x).replace(/[\s-]/g, '')) ? '' : 'Contoh: 0812xxxxxxx' },
      { k: 'Email', l: 'Email', t: 'email', col: 6 }, { k: 'Telegram_Chat_ID', l: 'Telegram Chat ID', col: 6 }, { k: 'Tag', l: 'Tag (pisahkan koma)', col: 6, ph: 'arisan, rt05' },
      { k: 'Catatan', l: 'Catatan', t: 'textarea', col: 12, rows: 2 }, { k: 'Opt_Out', l: 'Opt-out', t: 'toggle', col: 12, on: 'Tidak mau menerima pesan massal' }],
    del: rec && rec.Sumber !== 'Pengguna' ? () => removeRec('CRM_Kontak', rec.ID, { title: 'Hapus kontak ' + rec.Nama + '?' }) : null,
    onSubmit: v => { saveRec('CRM_Kontak', v, { msg: rec ? 'Kontak diperbarui' : 'Kontak ditambahkan' }); } });
};
ACT.crmRiwayat = async el => {
  const k = D('CRM_Kontak').find(x => x.ID === el.dataset.id); if (!k) return;
  const ov = modal({ title: 'Riwayat · ' + k.Nama, drawer: true, body: `<div class="center" style="padding:30px"><span class="spin"></span></div>`,
    foot: `<button class="btn btn-secondary" data-close>Tutup</button><button class="btn btn-primary" data-add>${ic('plus', 'sm')}Catat interaksi</button>` });
  const muat = async () => {
    try {
      const rows = await server('crm.interaksi', { id: k.ID });
      if (!ov.isConnected) return;
      $('.m-body', ov).innerHTML = rows.length ? `<div class="tx-list">${rows.map(r => `<div class="tx"><span class="icon-tile sm">${ic(r.Kanal === 'Email' ? 'mail' : r.Kanal === 'WhatsApp' ? 'message-circle' : r.Kanal === 'Telegram' ? 'send' : 'phone', 'sm')}</span><div class="meta"><div class="t">${esc(r.Ringkasan)}</div><div class="s">${esc(r.Kanal)} · ${esc(r.Arah)} · ${tglJam(r.Tanggal)}</div></div></div>`).join('')}</div>` : emptyState({ icon: 'history', title: 'Belum ada interaksi' });
    } catch (e) { $('.m-body', ov).innerHTML = emptyState({ icon: 'circle-alert', title: 'Gagal memuat', text: esc(e.message) }); }
  };
  $('[data-add]', ov).onclick = async () => {
    const t = await askText({ title: 'Catat interaksi', text: 'Mis. telepon, kunjungan, atau pesan pribadi.', label: 'Ringkasan', required: true, multi: true });
    if (!t) return;
    try { await server('crm.interaksiTambah', { id: k.ID, ringkasan: t, kanal: 'Telepon' }); toast('Interaksi dicatat', 'ok'); muat(); scheduleSync(500); } catch (e) { toast(e.message, 'err'); }
  };
  muat();
};
function crmAntreanHtml() {
  const d = NQ.data;
  if (!d) return card('', `<div class="center" style="padding:40px"><span class="spin"></span><p class="muted mt-12">Memuat antrean…</p></div>`);
  const h = d.hitung || {};
  return card('Antrean notifikasi', `<div class="row wrap mb-16">${['Antri', 'Proses', 'Terkirim', 'Gagal', 'Batal'].map(s => pill(s + ': ' + fmtN.format(h[s] || 0), ANT_TONE[s])).join('')}</div>
    ${table('ant', { title: 'Antrean notifikasi', rows: d.baris, export: false, ph: 'Cari penerima, isi pesan…', text: r => [r.Nama_Penerima, r.Tujuan, r.Subjek, r.Pesan, r.Event].join(' '),
      filters: [{ k: 'Status', l: 'Status', opts: ['Antri', 'Proses', 'Terkirim', 'Gagal', 'Batal'] }, { k: 'Kanal', l: 'Kanal', opts: KANAL_CRM }],
      cols: [{ k: 'Nama_Penerima', l: 'Penerima', f: r => `<div class="col" style="gap:2px"><b>${esc(r.Nama_Penerima || '—')}</b><span class="xs muted">${esc(r.Kanal)} · ${esc(r.Tujuan)}</span></div>` },
        { k: 'Pesan', l: 'Pesan', f: r => `<span class="small line2">${esc(r.Subjek ? r.Subjek + ' — ' : '')}${esc(String(r.Pesan || '').replace(/<[^>]+>/g, ' '))}</span>` },
        { k: 'Event', l: 'Kejadian', f: r => pill(r.Event || '—', 'draft'), hideSm: true },
        { k: 'Status', l: 'Status', f: r => `${pill(r.Status, ANT_TONE[r.Status] || 'draft')}${r.Respon && r.Status !== 'Terkirim' ? `<div class="xs muted line2">${esc(r.Respon)}</div>` : ''}` },
        { k: 'Dibuat_Pada', l: 'Waktu', f: r => tglJam(r.Dikirim_Pada || r.Dibuat_Pada), hideSm: true }],
      act: r => r.Status === 'Gagal' || r.Status === 'Batal' ? `<button class="btn btn-ghost btn-xs" data-act="antUlang" data-id="${esc(r.ID)}">${ic('rotate-ccw', 'sm')}Ulang</button>` : r.Status === 'Antri' ? `<button class="btn btn-ghost btn-xs" data-act="antBatal" data-id="${esc(r.ID)}">${ic('ban', 'sm')}Batal</button>` : '',
      empty: { icon: 'inbox', title: 'Antrean kosong', text: 'Notifikasi otomatis dan pesan massal akan tampil di sini.' } })}`,
    { extra: `<div class="row wrap"><button class="btn btn-ghost btn-sm" data-act="antMuat">${ic('refresh-cw', 'sm')}Muat ulang</button>${h.Gagal ? `<button class="btn btn-secondary btn-sm" data-act="antUlang" data-semua="1">${ic('rotate-ccw', 'sm')}Ulang yang gagal</button>` : ''}<button class="btn btn-primary btn-sm" data-act="antKuras">${ic('send', 'sm')}Kirim sekarang</button></div>`, sub: 'Dikirim otomatis tiap 5 menit dan setelah ada transaksi. Nomor HP disamarkan.' });
}
ACT.antMuat = () => { NQ.data = null; muatAntrean(true); rerender(); };
ACT.antKuras = async el => { try { const r = await busy(el, server('notif.kuras')); toast((r && r.dikirim !== undefined ? r.dikirim + ' pesan diproses' : 'Antrean diproses'), 'ok'); NQ.data = null; muatAntrean(true); scheduleSync(400); } catch (e) { toast(e.message, 'err'); } };
ACT.antUlang = async el => { try { const r = await busy(el, server('notif.ulang', el.dataset.semua ? { semuaGagal: true } : { ids: [el.dataset.id] })); toast(r.jumlah + ' pesan dijadwalkan ulang', 'ok'); NQ.data = null; muatAntrean(true); } catch (e) { toast(e.message, 'err'); } };
ACT.antBatal = async el => { try { await busy(el, server('notif.batal', { ids: [el.dataset.id] })); toast('Pesan dibatalkan', 'ok'); NQ.data = null; muatAntrean(true); } catch (e) { toast(e.message, 'err'); } };
function crmMatriksHtml() {
  const d = NQ.data;
  if (!d) return card('', `<div class="center" style="padding:40px"><span class="spin"></span></div>`);
  const m = S.ui.matriks || (S.ui.matriks = clone(d.matriks)), glob = { Email: setg('EMAIL_AKTIF') === 'Ya', WhatsApp: setg('WA_AKTIF') === 'Ya', Telegram: setg('TELEGRAM_AKTIF') === 'Ya' };
  return card('Aturan notifikasi per kejadian', `<div class="callout t-info mb-16">${ic('info')}<span class="small">Dua lapis saklar: kanal harus aktif di <button class="link" data-go="pengaturan" data-p='{"tab":"integrasi"}'>Pengaturan</button> <b>dan</b> dicentang di tabel ini. ${KANAL_CRM.map(k => k + ': ' + (glob[k] ? '<b class="t-ok">aktif</b>' : '<b>nonaktif</b>')).join(' · ')}</span></div>
    <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Kejadian</th>${KANAL_CRM.map(k => `<th class="num">${k}</th>`).join('')}</tr></thead><tbody>
    ${Object.keys(m).map(ev => `<tr><td><b class="small">${esc(ev)}</b><div class="xs muted">${esc(m[ev].label || '')}</div></td>${KANAL_CRM.map(k => `<td class="num"><label class="switch sm"><input type="checkbox" data-mtx="${esc(ev)}" data-k="${k}" ${m[ev][k] ? 'checked' : ''} ${glob[k] ? '' : 'disabled'}><span class="tr"></span></label></td>`).join('')}</tr>`).join('')}
    </tbody></table></div><div class="row mt-16"><span class="grow"></span><button class="btn btn-primary" data-act="mtxSimpan">${ic('save', 'sm')}Simpan aturan</button></div>`);
}
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-mtx]'); if (el && S.ui.matriks) S.ui.matriks[el.dataset.mtx][el.dataset.k] = el.checked; });
ACT.mtxSimpan = async el => { try { const r = await busy(el, server('notif.matriks', { matriks: S.ui.matriks })); if (NQ.data) NQ.data.matriks = r.matriks; S.ui.matriks = clone(r.matriks); toast('Aturan notifikasi disimpan', 'ok'); scheduleSync(300); } catch (e) { toast(e.message, 'err'); } };

/* ---------- Dokumen Resmi (mesin dokumen ber-QR) ---------- */
const DE_TONE = { DRAF: 'draft', MENUNGGU_TTD: 'warn', TERBIT: 'ok', DITARIK: 'bad' };
const DE_LABEL = { DRAF: 'Draf', MENUNGGU_TTD: 'Menunggu tanda tangan', TERBIT: 'Terbit', DITARIK: 'Ditarik' };
const deTpl = id => D('DE_Template').find(t => t.ID === id) || {};
const deJson = (s, d) => { try { return JSON.parse(s || ''); } catch (e) { return d; } };
const dePers = id => D('DE_Persetujuan').filter(p => p.Dokumen_ID === id);
const dePill = d => pill(DE_LABEL[d.Status] || d.Status, DE_TONE[d.Status] || 'draft') + (d.Galat ? ' ' + pill('Gagal PDF', 'bad', 'triangle-alert') : '');
const deUrlV = kode => (setg('APP_URL') || (location.origin + location.pathname.replace(/[^/]*$/, ''))) + 'verifikasi.html?k=' + kode;
function deSlotSaya(d) {
  if (d.Status !== 'MENUNGGU_TTD') return [];
  const ps = dePers(d.ID);
  return deJson(d.Penandatangan, []).filter(s => s.uid === S.user.ID && (ps.find(p => String(p.Slot) === String(s.slot)) || {}).Status === 'Menunggu');
}
view('dokresmi', {
  roles: SI, noFab: true,
  render() {
    const docs = D('DE_Dokumen').slice().sort((a, b) => String(b.Diubah_Pada).localeCompare(String(a.Diubah_Pada)));
    const inbox = docs.filter(d => deSlotSaya(d).length);
    const tl = [['dokumen', 'Dokumen', 'file-text']].concat(inbox.length || !isS() ? [['ttd', 'Perlu tanda tangan' + (inbox.length ? ' (' + inbox.length + ')' : ''), 'signature']] : []).concat(isS() ? [['template', 'Template', 'file-pen'], ['pejabat', 'Penanda tangan', 'stamp']] : []);
    const t = tl.find(x => x[0] === S.ui.tab.de) ? S.ui.tab.de : 'dokumen';
    let body = '';
    if (t === 'dokumen') body = card('', table('ded', {
      title: 'Dokumen Resmi', rows: docs, ph: 'Cari judul, nomor…', text: r => [r.Judul, r.Nomor, deTpl(r.Template_ID).Nama, r.Status].join(' '),
      filters: [{ k: 'Status', l: 'Status', opts: Object.keys(DE_LABEL).map(k => [k, DE_LABEL[k]]) }, { k: 'Template_ID', l: 'Template', opts: D('DE_Template').map(x => [x.ID, x.Nama]) }],
      toolsExtra: `<button class="btn btn-primary btn-sm" data-act="deBaru">${ic('plus', 'sm')}Buat dokumen</button>`,
      cols: [{ k: 'Judul', l: 'Dokumen', f: r => `<div class="col" style="gap:2px"><b>${esc(r.Judul)}</b><span class="xs muted">${esc(deTpl(r.Template_ID).Nama || '—')}</span></div>` },
        { k: 'Nomor', l: 'Nomor', f: r => r.Nomor ? `<span class="num small">${esc(r.Nomor)}</span>` : '<span class="muted">—</span>' },
        { k: 'Status', l: 'Status', f: r => dePill(r) },
        { k: 'ttd', l: 'Tanda tangan', s: false, hideSm: true, f: r => { const sl = deJson(r.Penandatangan, []); if (!sl.length) return '<span class="xs muted">tanpa TTD</span>'; const ok = dePers(r.ID).filter(p => p.Status === 'Disetujui').length; return `<span class="small">${r.Status === 'TERBIT' || r.Status === 'DITARIK' ? sl.length : ok}/${sl.length}</span>`; } },
        { k: 'Diubah_Pada', l: 'Diperbarui', f: r => tgl(r.Tanggal_Terbit || r.Diubah_Pada), hideSm: true }],
      click: r => deDetail(r.ID),
      empty: { icon: 'stamp', title: 'Belum ada dokumen resmi', text: 'Buat surat pernyataan, kwitansi, atau sertifikat dari template Google Docs/Sheets/Slides. Dokumen terbit memiliki QR untuk cek keaslian.', cta: `<button class="btn btn-primary" data-act="deBaru">${ic('plus', 'sm')}Buat dokumen</button>` }
    }));
    if (t === 'ttd') body = inbox.length ? `<div class="stack">${inbox.map(d => `<div class="card"><div class="row between wrap"><div class="col" style="gap:2px"><b>${esc(d.Judul)}</b><span class="small muted">${esc(deTpl(d.Template_ID).Nama || '')} · diajukan ${tglJam(d.Diubah_Pada)} oleh ${esc((S.users.find(u => u.ID === d.Dibuat_Oleh) || {}).Nama || '—')}</span></div>
      <div class="row wrap"><button class="btn btn-ghost btn-sm" data-act="dePrev" data-id="${esc(d.ID)}">${ic('eye', 'sm')}Pratinjau</button><button class="btn btn-soft-danger btn-sm" data-act="deTolak" data-id="${esc(d.ID)}">Tolak</button><button class="btn btn-primary btn-sm" data-act="deSetuju" data-id="${esc(d.ID)}">${ic('signature', 'sm')}Setujui</button></div></div></div>`).join('')}</div>` : card('', emptyState({ icon: 'signature', title: 'Tidak ada dokumen yang menunggu tanda tangan Anda' }));
    if (t === 'template') body = deTemplateHtml();
    if (t === 'pejabat') body = dePejabatHtml();
    return `${pageHead('Dokumen Resmi', 'Surat, kwitansi, dan sertifikat keluarga dari template Google Docs/Sheets/Slides — disetujui dengan PIN, terbit sebagai PDF ber-QR yang bisa dicek keasliannya.')}
      <div class="stack"><div>${tabs('de', tl, 'dokumen')}</div>${body}</div>`;
  }
});
function deDetail(id) {
  const d = D('DE_Dokumen').find(x => x.ID === id); if (!d) return;
  const tpl = deTpl(d.Template_ID), sl = deJson(d.Penandatangan, []), ps = dePers(d.ID), saya = deSlotSaya(d), milik = isS() || d.Dibuat_Oleh === S.user.ID;
  const tombol = [];
  if (d.Status === 'DRAF' && milik) tombol.push(`<button class="btn btn-secondary" data-dex="ubah">${ic('pencil', 'sm')}Ubah</button>`, sl.length || JSON.parse(tpl.Slot_TTD || '[]').length ? `<button class="btn btn-primary" data-dex="ajukan">${ic('send', 'sm')}Ajukan tanda tangan</button>` : `<button class="btn btn-primary" data-dex="terbit">${ic('stamp', 'sm')}Terbitkan</button>`);
  if (saya.length) tombol.push(`<button class="btn btn-primary" data-dex="setuju">${ic('signature', 'sm')}Setujui</button>`);
  if (d.Status === 'MENUNGGU_TTD' && isS() && !saya.length) tombol.push(`<button class="btn btn-secondary" data-dex="bypass">${ic('stamp', 'sm')}Terbitkan (bypass)</button>`);
  if (d.Galat && milik) tombol.push(`<button class="btn btn-primary" data-dex="ulang">${ic('rotate-ccw', 'sm')}Terbitkan ulang</button>`);
  if ((d.Status === 'TERBIT' || d.Status === 'DITARIK') && d.File_PDF_ID) tombol.push(`<button class="btn btn-primary" data-dex="pdf">${ic('download', 'sm')}Lihat / unduh PDF</button>`);
  else tombol.push(`<button class="btn btn-secondary" data-dex="prev">${ic('eye', 'sm')}Pratinjau</button>`);
  if (d.Status === 'TERBIT') tombol.push(`<button class="btn btn-secondary" data-dex="salin">${ic('copy', 'sm')}Salin tautan verifikasi</button>`);
  if (d.Status === 'TERBIT' && isS()) tombol.push(`<button class="btn btn-soft-danger" data-dex="tarik">Tarik dokumen</button>`);
  if (d.Status === 'DRAF' && milik) tombol.push(`<button class="btn btn-soft-danger" data-dex="hapus">${ic('trash2', 'sm')}Hapus draf</button>`);
  const isian = deJson(d.Data_Isian, {}), bid = deJson(tpl.Bidang, []);
  const ov = modal({ title: d.Judul, sub: dePill(d) + (d.Nomor ? ' · <span class="num">' + esc(d.Nomor) + '</span>' : ''), drawer: true, size: 'lg',
    body: `${d.Galat ? `<div class="callout t-bad mb-16">${ic('triangle-alert')}<span class="small">Pembuatan PDF gagal: ${esc(d.Galat)}</span></div>` : ''}${d.Catatan ? `<div class="callout t-info mb-16">${ic('info')}<span class="small">${esc(d.Catatan)}</span></div>` : ''}
      <div class="row wrap mb-16">${tombol.join('')}</div>
      ${sl.length ? `<h3 class="mb-8">Penanda tangan</h3><div class="stack sm mb-16">${sl.map(s => { const p = ps.find(x => String(x.Slot) === String(s.slot)) || {}; const st = d.Status === 'TERBIT' || d.Status === 'DITARIK' ? (p.Status || 'Disetujui') : (p.Status || (d.Status === 'DRAF' ? 'Belum diajukan' : 'Menunggu')); return `<div class="row"><span class="icon-tile sm">${ic('signature', 'sm')}</span><div class="grow col" style="gap:0"><b class="small">${s.slot}. ${esc(s.nama)}</b><span class="xs muted">${esc(s.jabatan)}${p.Waktu ? ' · ' + tglJam(p.Waktu) + ' · ' + (p.Metode === 'BYPASS' ? 'bypass administrator' : 'login + PIN') : ''}</span>${p.Catatan ? `<span class="xs muted">${esc(p.Catatan)}</span>` : ''}</div>${statusPill(st)}</div>`; }).join('')}</div>` : ''}
      ${d.Status === 'TERBIT' ? `<div class="callout t-ok mb-16">${ic('qr-code')}<div class="small"><b>Kode verifikasi:</b> <span class="num">${esc(d.Kode_Verifikasi)}</span><br>Siapa pun dapat memindai QR di dokumen atau membuka halaman verifikasi untuk memastikan keaslian.<div class="xs muted mt-8" style="word-break:break-all">SHA-256: ${esc(d.Hash_PDF)}</div></div></div>` : ''}
      <h3 class="mb-8">Isian</h3><div class="kv2">${bid.map(b => `<div><span>${esc(b.label)}</span><b>${b.tipe === 'tabel' ? (isian[b.k] || []).length + ' baris' : b.tipe === 'cek' ? (isian[b.k] ? 'Ya' : 'Tidak') : esc(b.tipe === 'angka' && isian[b.k] ? rp(isian[b.k]) : b.tipe === 'tanggal' ? tgl(isian[b.k]) : isian[b.k] || '—')}</b></div>`).join('')}</div>`,
    foot: `<button class="btn btn-secondary" data-close>Tutup</button>` });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-dex]'); if (!b) return;
    const x = b.dataset.dex;
    if (x === 'ubah') { ov.close(); deForm(d); }
    if (x === 'ajukan') { if (!await confirmBox({ title: 'Ajukan untuk ditandatangani?', text: 'Penanda tangan menerima notifikasi. Isian tidak dapat diubah selama menunggu.', ok: 'Ajukan' })) return; act('de.ajukan', { id: d.ID }, { msg: 'Dokumen diajukan', done: () => ov.close() }); }
    if (x === 'terbit') deTerbit(d, ov, b);
    if (x === 'bypass') { const al = await askText({ title: 'Terbitkan tanpa menunggu semua tanda tangan?', text: 'Slot yang belum menyetujui ditandai “disetujui administrator”. Tulis alasannya.', label: 'Alasan', required: true }); if (al) deTerbit(d, ov, b, al); }
    if (x === 'ulang') { try { await busy(b, server('de.terbitUlang', { id: d.ID })); toast('Dokumen terbit', 'ok'); ov.close(); scheduleSync(100); } catch (er) { toast(er.message, 'err'); } }
    if (x === 'setuju') { ov.close(); deSetuju(d); }
    if (x === 'pdf') previewFile(d.File_PDF_ID, d.Judul);
    if (x === 'prev') previewFile(null, 'Pratinjau · ' + d.Judul, () => server('de.pratinjau', { id: d.ID }));
    if (x === 'salin') { try { await navigator.clipboard.writeText(deUrlV(d.Kode_Verifikasi)); toast('Tautan verifikasi disalin', 'ok'); } catch (er) { askText({ title: 'Tautan verifikasi', value: deUrlV(d.Kode_Verifikasi), label: 'Salin tautan ini' }); } }
    if (x === 'tarik') { const al = await askText({ title: 'Tarik dokumen ' + d.Nomor + '?', text: 'Dokumen tidak berlaku lagi; halaman verifikasi menampilkan status DITARIK. Draf revisi dibuat otomatis.', label: 'Alasan penarikan', required: true, danger: true, ok: 'Tarik dokumen' }); if (al) act('de.tarik', { id: d.ID, alasan: al, salin: true }, { msg: 'Dokumen ditarik · draf revisi dibuat', done: () => ov.close() }); }
    if (x === 'hapus') { if (!await confirmBox({ title: 'Hapus draf ini?', ok: 'Hapus', danger: true })) return; act('de.hapus', { id: d.ID }, { msg: 'Draf dihapus', done: () => ov.close() }); }
  });
}
async function deTerbit(d, ov, btn, alasan) {
  try { const r = await busy(btn, server('de.terbit', { id: d.ID, alasan: alasan || '' })); upsertLocal('DE_Dokumen', r.record); toast('Dokumen terbit · ' + r.record.Nomor, 'ok'); if (ov) ov.close(); scheduleSync(100); deDetail(r.record.ID); }
  catch (e) { toast(e.message, 'err', { ms: 9000 }); scheduleSync(100); }
}
ACT.dePrev = el => { const d = D('DE_Dokumen').find(x => x.ID === el.dataset.id); previewFile(null, 'Pratinjau · ' + (d ? d.Judul : ''), () => server('de.pratinjau', { id: el.dataset.id })); };
ACT.deSetuju = el => deSetuju(D('DE_Dokumen').find(x => x.ID === el.dataset.id));
ACT.deTolak = async el => {
  const d = D('DE_Dokumen').find(x => x.ID === el.dataset.id), s = deSlotSaya(d)[0]; if (!s) return;
  const cat = await askText({ title: 'Kembalikan dokumen?', text: 'Pembuat dokumen menerima catatan Anda dan dapat memperbaikinya.', label: 'Catatan perbaikan', required: true, multi: true, ok: 'Kembalikan', danger: true });
  if (cat) act('de.tolak', { id: d.ID, slot: s.slot, catatan: cat }, { msg: 'Dokumen dikembalikan' });
};
function deSetuju(d) {
  if (!d) return;
  const s = deSlotSaya(d)[0]; if (!s) return toast('Tidak ada slot tanda tangan untuk Anda.', 'info');
  const ov = modal({ title: 'Setujui & tandatangani', size: 'sm', body: `<p class="muted small">Anda menandatangani <b>${esc(d.Judul)}</b> sebagai <b>${esc(s.jabatan)}</b> (slot ${s.slot}). Masukkan PIN login Anda untuk konfirmasi.</p>
      <div class="fld mt-16"><label>PIN Anda</label>${pinBoxes('ttd')}</div><div id="ttdE" class="callout t-bad mt-12" hidden></div>
      <p class="xs muted mt-12">${ic('shield-check', 'sm')} 5 kali PIN salah mengunci persetujuan selama 15 menit. Bila semua penanda tangan setuju, PDF ber-QR langsung diterbitkan.</p>`,
    foot: `<button class="btn btn-ghost" data-pv>${ic('eye', 'sm')}Pratinjau</button><button class="btn btn-secondary" data-close>Batal</button><button class="btn btn-primary" data-ok>${ic('signature', 'sm')}Setujui</button>` });
  const pin = bindPin($('[data-pin="ttd"]', ov), () => kirim());
  setTimeout(() => pin.focus(), 60);
  $('[data-pv]', ov).onclick = () => previewFile(null, 'Pratinjau · ' + d.Judul, () => server('de.pratinjau', { id: d.ID }));
  $('[data-ok]', ov).onclick = kirim;
  async function kirim() {
    const v = pin.val(); if (v.length < 6) return;
    const e = $('#ttdE', ov); e.hidden = true;
    try {
      const r = await busy($('[data-ok]', ov), server('de.setujui', { id: d.ID, slot: s.slot, pin: v }));
      ov.close(); upsertLocal('DE_Dokumen', r.record); rerender(); scheduleSync(100);
      toast(r.lengkap ? 'Dokumen terbit · ' + r.record.Nomor : 'Persetujuan tercatat', 'ok');
      if (r.lengkap) deDetail(r.record.ID);
    } catch (x) { e.innerHTML = ic('circle-alert') + '<span>' + esc(x.message) + '</span>'; e.hidden = false; pin.clear(); }
  }
}
ACT.deBaru = () => {
  const tpls = D('DE_Template').filter(t => t.Aktif === 'Ya');
  if (!tpls.length) return toast(isS() ? 'Belum ada template aktif. Tambahkan di tab Template.' : 'Belum ada template aktif. Hubungi Administrator.', 'info', { ms: 6000 });
  deForm(null);
};
/** Form dinamis dari skema template (Bidang hasil pindai placeholder). */
function deForm(dok) {
  const tpls = D('DE_Template').filter(t => t.Aktif === 'Ya' || (dok && t.ID === dok.Template_ID));
  const st = { tpl: dok ? dok.Template_ID : tpls[0].ID, isian: dok ? deJson(dok.Data_Isian, {}) : {}, ttd: {}, judul: dok ? dok.Judul : '' };
  if (dok) deJson(dok.Penandatangan, []).forEach(s => { st.ttd[s.slot] = s.pejabat; });
  const pej = D('DE_Pejabat').filter(p => p.Aktif === 'Ya');
  const ov = modal({ title: dok ? 'Ubah draf dokumen' : 'Buat dokumen resmi', drawer: true, size: 'lg', body: '<div data-deform></div>',
    foot: `<button class="btn btn-ghost" data-act2="prev" style="margin-right:auto">${ic('eye', 'sm')}Pratinjau</button><button class="btn btn-secondary" data-act2="draf">Simpan draf</button><button class="btn btn-primary" data-act2="lanjut"></button>` });
  const root = $('[data-deform]', ov);
  const bidangKe = b => {
    const v = st.isian[b.k], id = 'de_' + b.k, req = b.wajib ? '<span class="req">*</span>' : '';
    if (b.tipe === 'tabel') {
      const rows = Array.isArray(v) && v.length ? v : [{}];
      return `<div class="fld c12" data-k="${esc(b.k)}"><label>${esc(b.label)}</label><div class="tbl-wrap"><table class="tbl compact de-tabel" data-tabel="${esc(b.k)}"><thead><tr><th>No</th>${b.kolom.map(c => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td>${b.kolom.map(c => `<td><input class="inp" data-kol="${esc(c.k)}" value="${esc(r[c.k] === undefined ? '' : r[c.k])}" ${c.tipe === 'angka' ? 'inputmode="numeric"' : ''} ${c.tipe === 'tanggal' ? 'type="date"' : ''}></td>`).join('')}<td><button type="button" class="btn-icon" data-hapusbaris aria-label="Hapus baris">${ic('x', 'sm')}</button></td></tr>`).join('')}</tbody></table></div><button type="button" class="btn btn-ghost btn-sm mt-8" data-tambahbaris="${esc(b.k)}">${ic('plus', 'sm')}Tambah baris</button></div>`;
    }
    if (b.tipe === 'cek') return `<div class="fld c12" data-k="${esc(b.k)}"><label class="chk"><input type="checkbox" id="${id}" data-bid="${esc(b.k)}" ${v ? 'checked' : ''}> ${esc(b.label)}</label></div>`;
    const ctl = b.tipe === 'paragraf' ? `<textarea id="${id}" class="inp" rows="4" data-bid="${esc(b.k)}">${esc(v || '')}</textarea>`
      : b.tipe === 'angka' ? `<div class="inp-group"><span class="pre">Rp</span><input id="${id}" class="inp num" inputmode="numeric" data-bid="${esc(b.k)}" data-money value="${v ? fmtN.format(N(v)) : ''}"></div>`
        : `<input id="${id}" class="inp" type="${b.tipe === 'tanggal' ? 'date' : b.tipe === 'email' ? 'email' : b.tipe === 'tel' ? 'tel' : 'text'}" data-bid="${esc(b.k)}" value="${esc(v || '')}">`;
    return `<div class="fld ${b.tipe === 'paragraf' ? 'c12' : 'c6'}" data-k="${esc(b.k)}"><label for="${id}">${esc(b.label)}${req}</label>${ctl}<div class="err">${ic('circle-alert', 'sm')}<span>Wajib diisi.</span></div></div>`;
  };
  function gambar() {
    const tpl = deTpl(st.tpl), bid = deJson(tpl.Bidang, []), slot = deJson(tpl.Slot_TTD, []);
    $('[data-act2="lanjut"]', ov).innerHTML = slot.length ? ic('send', 'sm') + 'Simpan &amp; ajukan' : ic('stamp', 'sm') + 'Simpan &amp; terbitkan';
    root.innerHTML = `<div class="form-grid">
      <div class="fld c6"><label for="de_tpl">Template</label><select id="de_tpl" class="inp" ${dok ? 'disabled' : ''}>${tpls.map(t => `<option value="${esc(t.ID)}" ${t.ID === st.tpl ? 'selected' : ''}>${esc(t.Nama)}</option>`).join('')}</select>${tpl.Keterangan ? `<div class="help">${esc(tpl.Keterangan)}</div>` : ''}</div>
      <div class="fld c6"><label for="de_judul">Judul dokumen</label><input id="de_judul" class="inp" value="${esc(st.judul || tpl.Nama || '')}" maxlength="120"></div>
      ${bid.map(bidangKe).join('')}
      ${slot.length ? `<div class="fld c12"><label>Penanda tangan</label>${pej.length ? `<div class="form-grid">${slot.map(n => `<div class="fld c6"><label class="xs muted" for="de_s${n}">Slot ${n}</label><select id="de_s${n}" class="inp" data-slot="${n}"><option value="">Pilih…</option>${pej.map(p => `<option value="${esc(p.ID)}" ${st.ttd[n] === p.ID ? 'selected' : ''}>${esc(p.Nama)} — ${esc(p.Jabatan)}</option>`).join('')}</select></div>`).join('')}</div>` : `<div class="callout t-warn">${ic('triangle-alert')}<span class="small">Belum ada penanda tangan aktif. ${isS() ? 'Tambahkan di tab Penanda tangan.' : 'Hubungi Administrator.'}</span></div>`}</div>` : ''}
    </div>`;
  }
  const baca = () => {
    const tpl = deTpl(st.tpl), bid = deJson(tpl.Bidang, []), out = {};
    bid.forEach(b => {
      if (b.tipe === 'tabel') { out[b.k] = $$(`[data-tabel="${b.k}"] tbody tr`, root).map(tr => { const o = {}; $$('[data-kol]', tr).forEach(i => { o[i.dataset.kol] = i.value.trim(); }); return o; }).filter(o => Object.values(o).some(Boolean)); return; }
      const el = $(`[data-bid="${b.k}"]`, root); if (!el) return;
      out[b.k] = b.tipe === 'cek' ? el.checked : b.tipe === 'angka' ? (el.value ? N(el.value.replace(/\./g, '')) : '') : el.value.trim();
    });
    st.isian = out; st.judul = $('#de_judul', root).value.trim();
    $$('[data-slot]', root).forEach(s => { st.ttd[s.dataset.slot] = s.value; });
    return out;
  };
  const valid = () => {
    const tpl = deTpl(st.tpl), bid = deJson(tpl.Bidang, []); let bad = null;
    bid.forEach(b => { const w = $(`.fld[data-k="${b.k}"]`, root); if (!w || b.tipe === 'tabel' || b.tipe === 'cek') return; const kosong = st.isian[b.k] === '' || st.isian[b.k] === undefined; w.classList.toggle('invalid', b.wajib && kosong); if (b.wajib && kosong && !bad) bad = w; });
    if (bad) { bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); const i = $('input,textarea', bad); if (i) i.focus(); return false; }
    return true;
  };
  root.addEventListener('change', e => { if (e.target.id === 'de_tpl') { baca(); st.tpl = e.target.value; st.isian = {}; st.judul = ''; gambar(); } });
  root.addEventListener('input', e => { const t = e.target; if (t.matches('[data-money]')) { const dd = t.value.replace(/\D/g, ''); t.value = dd ? fmtN.format(Number(dd)) : ''; } const w = t.closest('.fld'); if (w) w.classList.remove('invalid'); });
  root.addEventListener('click', e => {
    const tb = e.target.closest('[data-tambahbaris]');
    if (tb) { baca(); const k = tb.dataset.tambahbaris; st.isian[k] = (st.isian[k] || []).concat([{}]); if (st.isian[k].length === 1) st.isian[k].push({}); gambar(); }
    const hb = e.target.closest('[data-hapusbaris]');
    if (hb) { const tr = hb.closest('tr'), body = tr.parentElement; if (body.children.length > 1) tr.remove(); else $$('input', tr).forEach(i => { i.value = ''; }); }
  });
  gambar();
  const payload = () => ({ id: dok ? dok.ID : '', templateId: st.tpl, judul: st.judul, data: st.isian, penandatangan: st.ttd });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-act2]'); if (!b) return;
    baca();
    if (b.dataset.act2 === 'prev') return previewFile(null, 'Pratinjau dokumen', () => server('de.pratinjau', { templateId: st.tpl, judul: st.judul, data: st.isian, penandatangan: st.ttd }));
    if (!valid()) return;
    const slot = deJson(deTpl(st.tpl).Slot_TTD, []);
    if (b.dataset.act2 === 'lanjut' && slot.some(n => !st.ttd[n])) return toast('Pilih penanda tangan untuk setiap slot.', 'warn');
    try {
      const r = await busy(b, server('de.buat', Object.assign(payload(), { penandatangan: slot.length && slot.every(n => st.ttd[n]) ? st.ttd : null })));
      upsertLocal('DE_Dokumen', r.record);
      if (b.dataset.act2 === 'draf') { toast('Draf tersimpan', 'ok'); ov.close(); rerender(); scheduleSync(200); return; }
      if (slot.length) { await server('de.ajukan', { id: r.record.ID }); toast('Dokumen diajukan ke penanda tangan', 'ok'); ov.close(); scheduleSync(100); return; }
      ov.close(); deTerbit(r.record, null, null);
    } catch (x) { toast(x.message, 'err', { ms: 8000 }); scheduleSync(200); }
  });
}
function deTemplateHtml() {
  const list = D('DE_Template').slice().sort((a, b) => String(a.Nama).localeCompare(b.Nama));
  const urlF = t => t.Engine === 'sheets' ? 'https://docs.google.com/spreadsheets/d/' + t.File_ID + '/edit' : t.Engine === 'slides' ? 'https://docs.google.com/presentation/d/' + t.File_ID + '/edit' : 'https://docs.google.com/document/d/' + t.File_ID + '/edit';
  return `<div class="grid"><div class="c-8 card"><div class="card-h"><div><h2>Template</h2><div class="sub">Desain di Google Docs, Sheets, atau Slides milik akun pemilik aplikasi, lalu tempel tautannya di sini.</div></div><div class="row wrap"><button class="btn btn-secondary btn-sm" data-act="deContoh">${ic('wand-sparkles', 'sm')}Buat contoh</button><button class="btn btn-primary btn-sm" data-act="deTplTambah">${ic('plus', 'sm')}Tambah</button></div></div>
    ${list.length ? `<div class="stack sm">${list.map(t => { const b = deJson(t.Bidang, []), s = deJson(t.Slot_TTD, []); return `<div class="tpl-row"><span class="icon-tile">${ic(t.Engine === 'sheets' ? 'file-spreadsheet' : t.Engine === 'slides' ? 'layers' : 'file-text')}</span><div class="grow col" style="gap:2px;min-width:0"><b class="trunc">${esc(t.Nama)}</b><span class="xs muted">${esc(t.Kode)} · ${esc({ docs: 'Google Docs', sheets: 'Google Sheets', slides: 'Google Slides' }[t.Engine] || t.Engine)} · versi ${esc(t.Versi)} · ${b.length} isian · ${s.length ? s.length + ' tanda tangan' : 'tanpa TTD'} · nomor <span class="num">${esc(t.Format_Nomor)}</span></span></div>${t.Aktif === 'Ya' ? pill('Aktif', 'ok') : pill('Nonaktif', 'draft')}
      <div class="row"><a class="btn btn-ghost btn-xs" href="${esc(urlF(t))}" target="_blank" rel="noopener">${ic('external-link', 'sm')}<span class="hide-sm">Buka</span></a><button class="btn btn-ghost btn-xs" data-act="deTplPindai" data-id="${esc(t.ID)}">${ic('scan-line', 'sm')}<span class="hide-sm">Pindai ulang</span></button><button class="btn btn-secondary btn-xs" data-act="deTplUbah" data-id="${esc(t.ID)}">Ubah</button></div></div>`; }).join('')}</div>` : emptyState({ icon: 'file-pen', title: 'Belum ada template', text: 'Tekan “Buat contoh” untuk membuat Surat Pernyataan contoh di Google Docs.' })}</div>
    <div class="c-4 card"><div class="card-h"><h2>Cara menulis placeholder</h2></div><div class="small stack sm de-help">
      <div><b>Isian bebas</b> — tulis <code>{{NAMA_LENGKAP}}</code>, <code>{{ALAMAT}}</code>. Form dibuat otomatis dari nama placeholder.</div>
      <div><b>Otomatis dari sistem</b> — <code>{{NOMOR}}</code> <code>{{TANGGAL}}</code> <code>{{TAHUN}}</code> <code>{{BULAN_ROMAWI}}</code> <code>{{KELUARGA_NAMA}}</code> <code>{{KELUARGA_ALAMAT}}</code></div>
      <div><b>QR & verifikasi</b> — <code>{{QR}}</code> <code>{{KODE_VERIFIKASI}}</code> <code>{{URL_VERIFIKASI}}</code></div>
      <div><b>Penanda tangan</b> (n = 1, 2, …) — <code>{{NAMA_PEJABAT_1}}</code> <code>{{JABATAN_1}}</code> <code>{{NIP_1}}</code> <code>{{TTD_1}}</code> <code>{{QR_1}}</code></div>
      <div><b>Pengubah</b> — <code>{{NOMINAL|rupiah}}</code> <code>{{NOMINAL|terbilang:rupiah}}</code> <code>{{TGL|tanggal:d MMMM yyyy}}</code> <code>{{NAMA|kapital}}</code> <code>{{KOTA|bawaan:Ambon}}</code></div>
      <div><b>Bagian bersyarat</b> — <code>{{?CATATAN}}</code>…<code>{{/CATATAN}}</code> tampil hanya bila diisi/dicentang.</div>
      <div><b>Baris tabel berulang</b> (Docs/Sheets) — di satu baris tabel: <code>{{#ITEM}}{{ITEM.NO}}</code> · <code>{{ITEM.BARANG}}</code> · <code>{{ITEM.HARGA|rupiah}}{{/ITEM}}</code></div>
      <div class="xs muted">Template master tidak pernah diubah; setiap dokumen dibuat dari salinan. Setelah mengubah template, tekan “Pindai ulang”.</div></div></div></div>`;
}
ACT.deContoh = async el => { try { const r = await busy(el, server('de.contoh')); toast('Template contoh dibuat (' + r.bidang + ' isian)', 'ok'); scheduleSync(100); } catch (e) { toast(e.message, 'err'); } };
ACT.deTplTambah = async el => {
  const v = await askText({ title: 'Tambah template', text: 'Tempel tautan Google Docs, Sheets, atau Slides (berkas di Drive akun pemilik aplikasi).', label: 'Tautan / ID berkas', required: true });
  if (!v) return;
  try { const r = await busy(el, server('de.pindai', { file: v })); toast(`Template dipindai: ${r.placeholder} placeholder, ${r.bidang} isian`, 'ok'); scheduleSync(100); } catch (e) { toast(e.message, 'err', { ms: 9000 }); }
};
ACT.deTplPindai = async el => { const t = deTpl(el.dataset.id); try { const r = await busy(el, server('de.pindai', { id: t.ID, file: t.File_ID })); toast(r.berubah ? 'Skema diperbarui (versi ' + r.record.Versi + ')' : 'Tidak ada perubahan placeholder', 'ok'); scheduleSync(100); } catch (e) { toast(e.message, 'err'); } };
ACT.deTplUbah = el => {
  const t = deTpl(el.dataset.id);
  openForm({ title: 'Ubah template', rec: { Nama: t.Nama, Kode: t.Kode, Format_Nomor: t.Format_Nomor, Keterangan: t.Keterangan, Aktif: t.Aktif },
    fields: [{ k: 'Nama', l: 'Nama template', req: true, col: 8 }, { k: 'Kode', l: 'Kode (A–Z, 0–9)', req: true, col: 4, max: 8 },
      { k: 'Format_Nomor', l: 'Format nomor', req: true, col: 12, help: 'Pakai {URUT:3} {KODE} {BULAN_ROMAWI} {BULAN} {TAHUN}. Contoh: {URUT:3}/SP/{BULAN_ROMAWI}/{TAHUN}', valid: x => /\{URUT/.test(x) ? '' : 'Wajib memuat {URUT} atau {URUT:3}.' },
      { k: 'Keterangan', l: 'Keterangan', t: 'textarea', col: 12, rows: 2 }, { k: 'Aktif', l: 'Status', t: 'toggle', col: 12, on: 'Dapat dipakai membuat dokumen' }],
    onSubmit: v => { act('de.templateSimpan', { id: t.ID, nama: v.Nama, kode: v.Kode, formatNomor: v.Format_Nomor, keterangan: v.Keterangan, aktif: v.Aktif }, { msg: 'Template diperbarui', apply: () => upsertLocal('DE_Template', Object.assign({}, t, { Nama: v.Nama, Kode: String(v.Kode).toUpperCase(), Format_Nomor: v.Format_Nomor, Keterangan: v.Keterangan, Aktif: v.Aktif })) }); } });
};
function dePejabatHtml() {
  return card('', table('dep', { title: 'Penanda tangan', rows: D('DE_Pejabat'), export: false, ph: 'Cari nama, jabatan…',
    toolsExtra: `<button class="btn btn-primary btn-sm" data-act="depUbah">${ic('plus', 'sm')}Penanda tangan</button>`,
    cols: [{ k: 'Nama', l: 'Nama', f: r => { const u = S.users.find(x => x.ID === r.Pengguna); return `<div class="row">${u ? avatar(u, 'sm') : ''}<div class="col" style="gap:0"><b>${esc(r.Nama)}</b><span class="xs muted">${u ? '@' + esc(u.Username) : 'belum terhubung ke akun'}</span></div></div>`; } },
      { k: 'Jabatan', l: 'Jabatan' }, { k: 'NIP', l: 'NIP', f: r => esc(r.NIP || '—'), hideSm: true },
      { k: 'Spesimen_File_ID', l: 'Spesimen', f: r => r.Spesimen_File_ID ? pill('Ada', 'ok', 'check') : pill('Teks elektronik', 'draft') },
      { k: 'Aktif', l: 'Status', f: r => r.Aktif === 'Ya' ? pill('Aktif', 'ok') : pill('Nonaktif', 'draft') }],
    act: r => `<button class="btn btn-ghost btn-xs" data-act="depSpesimen" data-id="${esc(r.ID)}">${ic('signature', 'sm')}<span class="hide-sm">Spesimen</span></button><button class="btn btn-secondary btn-xs" data-act="depUbah" data-id="${esc(r.ID)}">Ubah</button>`,
    empty: { icon: 'stamp', title: 'Belum ada penanda tangan', text: 'Hubungkan penanda tangan ke akun anggota agar ia bisa menyetujui dengan PIN-nya sendiri.' } }),
    { sub: 'Penanda tangan menyetujui dokumen dengan login + PIN akun miliknya. Spesimen tanda tangan (PNG transparan) opsional.' });
}
ACT.depUbah = el => {
  const rec = el && el.dataset.id ? D('DE_Pejabat').find(x => x.ID === el.dataset.id) : null;
  openForm({ title: rec ? 'Ubah penanda tangan' : 'Tambah penanda tangan', rec: rec || { Aktif: 'Ya' },
    fields: [{ k: 'Pengguna', l: 'Akun anggota (yang menyetujui dengan PIN)', t: 'select', req: true, col: 12, opts: S.users.filter(u => u.Status === 'Aktif').map(u => [u.ID, u.Nama + ' (' + u.Peran + ')']) },
      { k: 'Nama', l: 'Nama di dokumen', req: true, col: 6, max: 100 }, { k: 'Jabatan', l: 'Jabatan / peran', req: true, col: 6, ph: 'mis. Kepala Keluarga' },
      { k: 'NIP', l: 'NIP (opsional)', col: 6 }, { k: 'Aktif', l: 'Status', t: 'toggle', col: 6, on: 'Aktif' }],
    onChange: (v, form) => { const n = $('#f_Nama', form); if (n && !n.value && v.Pengguna) { const u = S.users.find(x => x.ID === v.Pengguna); if (u) n.value = u.Nama; } },
    del: rec ? () => removeRec('DE_Pejabat', rec.ID, { title: 'Hapus penanda tangan ' + rec.Nama + '?', text: 'Dokumen yang sudah terbit tidak berubah.' }) : null,
    onSubmit: v => { saveRec('DE_Pejabat', v, { msg: rec ? 'Penanda tangan diperbarui' : 'Penanda tangan ditambahkan' }); } });
};
ACT.depSpesimen = el => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) return toast('Spesimen harus PNG atau JPG.', 'err');
    if (f.size > 1024 * 1024) return toast('Ukuran spesimen maksimal 1 MB.', 'err');
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    try { const r = await busy(el, server('de.spesimen', { id: el.dataset.id, file: { name: f.name, mime: f.type, data } })); upsertLocal('DE_Pejabat', r.record); rerender(); toast('Spesimen tanda tangan disimpan', 'ok'); } catch (e) { toast(e.message, 'err'); }
  };
  inp.click();
};

/* ---------- Migrasi dari SAKUKU v1.x (tab Pengaturan) ---------- */
function migrasiCard() {
  const m = S.ui.mig || (S.ui.mig = { sumber: '', hasil: null, modePin: 'reset', lewatiLokasi: false, jalan: false, log: [] });
  const h = m.hasil;
  return `<div class="card"><div class="card-h"><div><h2>Migrasi data dari SAKUKU lama (v1.x)</h2><div class="sub">Spreadsheet lama hanya dibaca — tidak pernah diubah. Aman diulang untuk sinkron ulang sebelum pindah penuh.</div></div></div>
    <ol class="mig-steps small"><li>Pasang SAKUKU v2 di <b>akun Google yang sama</b> dengan aplikasi lama agar berkas bukti &amp; dokumen di Drive tetap terbaca.</li><li>Sebaiknya jalankan <code>setupTanpaDataContoh</code>, atau hapus data contoh di tab Keamanan.</li><li>Tempel tautan spreadsheet lama (Drive → <b>SAKUKU_Database</b>), lalu Pindai.</li></ol>
    <div class="row wrap mt-12"><input id="migSrc" class="inp grow" value="${esc(m.sumber)}" placeholder="https://docs.google.com/spreadsheets/d/…/edit" ${m.jalan ? 'disabled' : ''}><button class="btn btn-secondary" data-act="migPindai" ${m.jalan ? 'disabled' : ''}>${ic('scan-line', 'sm')}Pindai</button></div>
    ${h ? `<div class="mt-16"><div class="row between wrap mb-8"><b>${esc(h.judul)}</b><span class="small muted">Hasil pindai (belum ada yang ditulis)</span></div>
      ${h.adaDataContoh ? `<div class="callout t-warn mb-12">${ic('triangle-alert')}<span class="small">Aplikasi baru masih berisi <b>data contoh</b>. Hapus dulu agar tidak tercampur. <button class="link" data-act="demoDel">Hapus data contoh</button></span></div>` : ''}
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Sheet</th><th class="num">Baris lama</th><th class="num">Tambah</th><th class="num">Perbarui</th><th class="num">Lewati</th><th>Status</th></tr></thead><tbody>
      ${h.sheet.filter(s => s.ada).map(s => { const lg = m.log.find(x => x.sheet === s.sheet); return `<tr><td>${esc(s.sheet)}</td><td class="num">${fmtN.format(s.sumber)}</td><td class="num">${fmtN.format(lg ? lg.tambah : s.tambah)}</td><td class="num">${fmtN.format(lg ? lg.ubah : s.ubah)}</td><td class="num">${fmtN.format(lg ? lg.lewati : s.lewati)}</td><td>${lg ? (lg.err ? pill('Gagal', 'bad') : pill('Selesai', 'ok')) : m.jalan && m.kini === s.sheet ? '<span class="spin"></span>' : '<span class="xs muted">—</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="form-grid mt-16"><div class="fld c12"><label>PIN pengguna lama</label><div class="radio-cards">
        <label class="radio-card"><input type="radio" name="migPin" value="reset" ${m.modePin === 'reset' ? 'checked' : ''}><div><b>Buat PIN baru</b><div class="xs muted">PIN baru tiap anggota ditampilkan sekali; wajib diganti saat login.</div></div></label>
        <label class="radio-card"><input type="radio" name="migPin" value="pin_lama" ${m.modePin === 'pin_lama' ? 'checked' : ''}><div><b>Pakai PIN lama</b><div class="xs muted">Salin dulu nilai <code>PIN_PEPPER</code> dari Script Properties proyek lama ke proyek baru. ${h.pepperCocok === true ? '<b class="t-ok">✓ PIN_PEPPER cocok</b>' : h.pepperCocok === false ? '<b class="t-bad">✗ belum cocok</b>' : ''}</div></div></label></div></div>
        ${m.modePin === 'pin_lama' ? `<div class="fld c6"><label for="migU">Username lama (cek)</label><input id="migU" class="inp" autocomplete="off"></div><div class="fld c6"><label for="migP">PIN lama</label><div class="row"><input id="migP" class="inp" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn btn-secondary" data-act="migCekPin">Cek</button></div></div>` : ''}
        <div class="fld c12"><label class="chk"><input type="checkbox" id="migLok" ${m.lewatiLokasi ? 'checked' : ''}> Jangan bawa riwayat lokasi anggota</label></div></div>
      <div class="callout t-info mt-12">${ic('info')}<span class="small">Sheet <b>Users</b> diproses terakhir. Akun bawaan setup (ayah/ibu/kakak) diganti akun lama, sehingga Anda akan keluar otomatis dan masuk lagi dengan akun lama.</span></div>
      <div class="row mt-16"><span class="grow small muted">${m.log.length ? m.log.length + ' sheet diproses' : ''}</span><button class="btn btn-primary" data-act="migJalan" ${m.jalan ? 'disabled' : ''}>${m.jalan ? '<span class="spin"></span> Memproses…' : ic('cloud-download', 'sm') + 'Jalankan migrasi'}</button></div></div>` : ''}</div>`;
}
document.addEventListener('change', e => {
  if (!S.ui.mig) return;
  if (e.target.name === 'migPin') { S.ui.mig.modePin = e.target.value; rerender(); }
  if (e.target.id === 'migLok') S.ui.mig.lewatiLokasi = e.target.checked;
  if (e.target.id === 'migSrc') S.ui.mig.sumber = e.target.value.trim();
});
ACT.migPindai = async el => {
  const m = S.ui.mig; m.sumber = $('#migSrc').value.trim();
  if (!m.sumber) return toast('Tempel tautan spreadsheet lama.', 'warn');
  try { m.hasil = await busy(el, server('migrasi.pindai', { sumber: m.sumber }, { solo: true })); m.log = []; rerender(); } catch (e) { toast(e.message, 'err', { ms: 8000 }); }
};
ACT.migCekPin = async el => {
  const m = S.ui.mig, u = $('#migU').value.trim(), p = $('#migP').value.trim();
  if (!u || !/^\d{6}$/.test(p)) return toast('Isi username dan PIN lama 6 digit.', 'warn');
  try { const r = await busy(el, server('migrasi.pindai', { sumber: m.sumber, username: u, pinUji: p }, { solo: true })); m.hasil = r; rerender(); toast(r.pepperCocok ? 'PIN_PEPPER cocok — PIN lama bisa dipakai' : 'Belum cocok: salin PIN_PEPPER proyek lama, atau pilih “Buat PIN baru”.', r.pepperCocok ? 'ok' : 'warn', { ms: 7000 }); } catch (e) { toast(e.message, 'err'); }
};
ACT.migJalan = async () => {
  const m = S.ui.mig, sheets = m.hasil.sheet.filter(s => s.ada).map(s => s.sheet);
  if (m.modePin === 'pin_lama' && m.hasil.pepperCocok !== true && !await confirmBox({ title: 'PIN_PEPPER belum dicek cocok', text: 'Bila tidak cocok, anggota tidak bisa masuk dengan PIN lama (Administrator dapat me-reset PIN). Lanjutkan?', ok: 'Lanjutkan' })) return;
  if (!await confirmBox({ title: 'Mulai migrasi ' + sheets.length + ' sheet?', text: 'Data lama ditambahkan/diperbarui di aplikasi baru. Proses dapat diulang dengan aman.', ok: 'Mulai' })) return;
  m.jalan = true; m.log = []; rerender();
  let pins = null;
  for (const sh of sheets) {
    m.kini = sh; rerender();
    try {
      const r = await server('migrasi.jalankan', { sumber: m.sumber, sheet: sh, modePin: m.modePin, lewatiLokasi: m.lewatiLokasi }, { solo: true });
      m.log.push(r); if (r.pins) pins = r.pins;
    } catch (e) { m.log.push({ sheet: sh, err: e.message, tambah: 0, ubah: 0, lewati: 0 }); if (e.code === 'AUTH') break; toast(sh + ': ' + e.message, 'err', { ms: 8000 }); }
  }
  m.jalan = false; m.kini = ''; rerender();
  const tampil = () => { if (pins && Object.keys(pins).length) modal({ title: 'PIN baru anggota', size: 'sm', body: `<p class="muted small">Catat dan berikan PIN ini. Hanya ditampilkan sekali; wajib diganti saat login pertama.</p><div class="stack sm mt-12">${Object.keys(pins).map(u => `<div class="row between"><b>@${esc(u)}</b><span class="num" style="font-size:22px;letter-spacing:4px">${esc(pins[u])}</span></div>`).join('')}</div>`, foot: `<button class="btn btn-primary" data-close>Sudah dicatat</button>` }); };
  toast('Migrasi selesai', 'ok', { ms: 6000 });
  if (sheets.indexOf('Users') >= 0) { tampil(); setTimeout(() => sessionExpired('Migrasi selesai. Masuk dengan akun dari aplikasi lama.'), pins ? 400 : 0); }
  else scheduleSync(100);
};

/* ---------- Penyedia AI (komponen js/ai-setup.js) ---------- */
function pasangPanelAi(el) {
  if (!window.AiSetup) { el.innerHTML = `<div class="callout t-bad">${ic('circle-alert')}<span class="small">Berkas js/ai-setup.js belum termuat. Pastikan berkas itu ikut diunggah ke GitHub.</span></div>`; return; }
  const ikon = { naik: 'chevron-up', turun: 'chevron-down', uji: 'zap', ubah: 'pencil', hapus: 'trash2', tambah: 'plus', muat: 'refresh-cw', tautan: 'external-link', info: 'info' };
  AiSetup.pasang(el, {
    api: (aksi, data) => API.kirim({ action: aksi, token: S.token, payload: data || {} }).then(r => { if (r && r.code === 'AUTH') sessionExpired(r.message); return r; }).catch(e => ({ success: false, message: e.message })),
    toast: (m, j) => toast(m, j === 'bad' ? 'err' : j || 'ok'),
    konfirmasi: (html, op) => confirmBox({ title: 'Konfirmasi', html: html, ok: (op && op.ok) || 'Ya', danger: !!(op && op.bahaya) }),
    panel: ({ judul, isi, kaki }) => { const ov = modal({ title: judul, body: isi, foot: kaki, drawer: true }); return { el: ov, tutup: () => ov.close() }; },
    ikon: n => ic(ikon[n] || 'info', 'sm'),
    saatBerubah: () => scheduleSync(800)
  });
}

/* ---------- Jelaskan dengan AI (dashboard, laporan, net worth, skor) ---------- */
const AIJ = {};
function aiData(page) {
  const per = S.periode;
  if (page === 'dashboard') {
    if (isA()) { const mine = D('Pengeluaran').filter(r => ymOf(r.Tanggal) === per), kat = {}; mine.forEach(r => { kat[r.Kategori] = (kat[r.Kategori] || 0) + N(r.Nominal); }); return { periode: per, jajan_terpakai: sumBy(mine, 'Nominal'), per_kategori: kat, tabungan: D('Tujuan_Keuangan').map(t => ({ tujuan: t.Nama, target: N(t.Target) })) }; }
    const agg = agregat(per), sk = skor(agg);
    return Object.assign({ periode: per, skor_kesehatan: sk.total }, agg, isS() ? { kekayaan_bersih: Math.round(networth().net) } : {});
  }
  if (page === 'networth') { const nw = networth(); return { komponen: nw, tren_12_bulan: snapSeries().slice(-12).map(x => ({ p: x.p, v: Math.round(x.v) })) }; }
  if (page === 'skor') { const agg = agregat(per), sk = skor(agg); return { periode: per, skor_total: sk.total, indikator: (sk.items || []).map(i => ({ indikator: i.l, nilai: i.val, target: i.target, status: i.status })) }; }
  if (page === 'laporan') {
    const id = Object.keys(TBL).find(k => /^rpt-/.test(k)), cfg = id && TBL[id];
    if (!cfg) return { periode: per };
    const strip = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.trim(); };
    const cols = cfg.cols.filter(c => c.x !== false).slice(0, 8);
    return { laporan: cfg.title, rentang: cfg.subtitle, kolom: cols.map(c => c.l), baris: tableRows(id).slice(0, 40).map(r => cols.map(c => c.x ? c.x(r) : c.f ? strip(c.f(r)) : r[c.k])) };
  }
  return {};
}
const AI_JUDUL = { dashboard: 'Dashboard', networth: 'Net Worth Tracker', skor: 'Skor Kesehatan Keuangan', laporan: 'Laporan Keuangan' };
function aiCard(page) {
  if (!setg('AI_SIAP')) return '';
  const k = page + '|' + S.periode + '|' + (page === 'laporan' ? (S.ui.tab.rpt || '') + (S.ui.rFrom || '') + (S.ui.rTo || '') : ''), x = AIJ[k] || {};
  return `<div class="card ai-card"><div class="row between wrap"><div class="row">${ic('sparkles')}<b>Penjelasan AI</b>${x.penyedia ? `<span class="xs muted">${esc(x.penyedia)}</span>` : ''}</div><button class="btn btn-secondary btn-sm" data-act="aiJelas" data-page="${page}" ${x.wait ? 'disabled' : ''}>${x.wait ? '<span class="spin"></span> Menganalisis…' : ic('wand-sparkles', 'sm') + (x.teks ? 'Jelaskan ulang' : 'Jelaskan dengan AI')}</button></div>
    ${x.teks ? `<div class="md small mt-8">${mdLite(x.teks)}</div><div class="xs muted mt-8">Dibuat dari angka ringkasan saja · bukan nasihat keuangan profesional.</div>` : x.err ? `<p class="small t-bad mt-8">${esc(x.err)}</p>` : `<p class="small muted mt-8">AI meringkas angka di halaman ini dengan bahasa sederhana: kesimpulan, temuan penting, dan satu saran.</p>`}</div>`;
}
async function aiJelaskan(page) {
  const k = page + '|' + S.periode + '|' + (page === 'laporan' ? (S.ui.tab.rpt || '') + (S.ui.rFrom || '') + (S.ui.rTo || '') : '');
  if ((AIJ[k] || {}).wait) return;
  AIJ[k] = { wait: true }; rerender();
  try { const r = await server('aiJelaskan', { judul: AI_JUDUL[page] + ' ' + bulan(S.periode), data: aiData(page) }, { diam: true }); AIJ[k] = { teks: r.teks, penyedia: r.penyedia }; if (page === 'dashboard') try { sessionStorage.setItem('sakuku_aij_' + S.user.ID, JSON.stringify({ k, tgl: today(), v: AIJ[k] })); } catch (e) { } }
  catch (e) { AIJ[k] = { err: e.message }; }
  rerender();
}
ACT.aiJelas = el => aiJelaskan(el.dataset.page);
/* Sisipkan kartu AI di bawah judul halaman + penjelasan otomatis dashboard sekali sehari. */
['dashboard', 'networth', 'skor', 'laporan'].forEach(id => {
  const v = VIEWS[id]; if (!v) return;
  const asli = v.render;
  v.render = function (p) {
    const html = asli.call(this, p), kartu = aiCard(id);
    if (!kartu) return html;
    const i = html.indexOf(PH_END);
    if (i >= 0) return html.slice(0, i + PH_END.length) + kartu + html.slice(i + PH_END.length);
    return kartu + html;
  };
  if (id === 'dashboard') {
    const m0 = v.mount;
    v.mount = function (root, p) {
      if (m0) m0.call(this, root, p);
      if (!setg('AI_SIAP') || setg('AI_JELASKAN_OTOMATIS') !== 'Ya') return;
      const k = 'dashboard|' + S.periode + '|';
      if (AIJ[k]) return;
      try { const c = JSON.parse(sessionStorage.getItem('sakuku_aij_' + S.user.ID) || 'null'); if (c && c.k === k && c.tgl === today()) { AIJ[k] = c.v; rerender(); return; } } catch (e) { }
      if (S.periode === today().slice(0, 7)) setTimeout(() => { if (S.page === 'dashboard' && !AIJ[k]) aiJelaskan('dashboard'); }, 1500);
    };
  }
});

/* ---------- Mulai aplikasi (dipanggil sekali; tidak bergantung pada event load saja) ---------- */
let __booted = false;
function startBoot() { if (__booted) return; __booted = true; boot(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startBoot);
else startBoot();
window.addEventListener('load', startBoot);
