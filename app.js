/* Logbook Bimbingan Skripsi — frontend PWA (vanilla JS, tanpa framework agar ringan) */
(function () {
'use strict';

const CFG = window.LB_CONFIG || {};
const DEMO = typeof window.MockApi !== 'undefined';
const ICON = CFG.ICON || 'icons/icon-192.png';

const DEFAULT_STAGES = [
  { c: 'T01', f: 'A', n: 'ACC Judul' },
  { c: 'T02', f: 'A', n: 'Bimbingan Bab 1' },
  { c: 'T03', f: 'A', n: 'Bimbingan Bab 2' },
  { c: 'T04', f: 'A', n: 'Bimbingan Bab 3' },
  { c: 'T05', f: 'A', n: 'ACC Seminar Proposal' },
  { c: 'T06', f: 'A', n: 'Mendaftar Seminar Proposal di Prodi', x: 'link', xl: 'Formulir pendaftaran Seminar Proposal' },
  { c: 'T07', f: 'A', n: 'Seminar Proposal' },
  { c: 'T08', f: 'A', n: 'ACC Proposal setelah Seminar (TTD Pengesahan)' },
  { c: 'T09', f: 'A', n: 'Mengumpulkan Proposal di Prodi' },
  { c: 'T10', f: 'B', n: 'Revisi Bab 4' },
  { c: 'T11', f: 'B', n: 'ACC Aplikasi' },
  { c: 'T12', f: 'B', n: 'Revisi Bab 5' },
  { c: 'T13', f: 'C', n: 'ACC Ujian Skripsi' },
  { c: 'T14', f: 'C', n: 'Upload Uji Similarity' },
  { c: 'T15', f: 'C', n: 'Hasil Uji Similarity Keluar', x: 'persen', xl: 'Hasil similarity (%)' },
  { c: 'T16', f: 'C', n: 'Mendaftar Ujian Skripsi di Prodi', x: 'link', xl: 'Formulir pendaftaran Ujian Skripsi' },
  { c: 'T17', f: 'C', n: 'Ujian Skripsi' }
];
// Tahapan aktif: diambil dari Pengaturan dosen (bisa ditambah, mis. Yudisium, Wisuda).
let STAGES = DEFAULT_STAGES.slice();
let TOTAL = STAGES.length;
const XL = { T06: 'Formulir pendaftaran Seminar Proposal', T16: 'Formulir pendaftaran Ujian Skripsi' };
function applyStages(list) {
  if (!Array.isArray(list) || !list.length) return;
  STAGES = list.map(t => ({ c: t.c, f: t.f, n: t.n, x: t.x || undefined, ct: t.ct || '', b: !!t.b,
    xl: t.x === 'link' ? (XL[t.c] || 'Formulir pendaftaran') : t.x === 'persen' ? 'Hasil similarity (%)' : '' }));
  TOTAL = STAGES.length;
}
const FASE = {
  A: 'Fase A · Proposal',
  B: 'Fase B · Penelitian (±2 bulan)',
  C: 'Fase C · Ujian Skripsi',
  D: 'Fase D · Penyelesaian'
};
const FASE_SHORT = { A: 'Proposal', B: 'Penelitian', C: 'Ujian', D: 'Penyelesaian' };
const FASE_LABEL = { N: 'Belum mengisi', A: 'Proposal', B: 'Penelitian', C: 'Ujian Skripsi', D: 'Penyelesaian', S: 'Selesai' };
const faseRange = f => { const ix = STAGES.map((s, i) => s.f === f ? i + 1 : 0).filter(Boolean); return ix.length ? 'tahap ' + ix[0] + (ix.length > 1 ? '–' + ix[ix.length - 1] : '') : ''; };
// Jenis lampiran bawaan; daftar aktif diambil dari Pengaturan dosen (meta.jenisLampiran).
const JENIS_DEF = ['PPT Ujian Hasil', 'SK', 'Undangan Seminar Proposal', 'Undangan Ujian Skripsi',
  'Link Download Aplikasi', 'Dokumen Skripsi', 'Proposal Bab 1-3'];
const jenisL = () => { const j = state.meta && state.meta.jenisLampiran; return j && j.length ? j : JENIS_DEF; };
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MAX_UPLOAD = 10 * 1024 * 1024;

/* ---------------- util ---------------- */
const $ = (s, el) => (el || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ---- multi-server: setiap dosen memakai server Google Apps Script sendiri ---- */
const GLOBAL_KEYS = new Set(['theme', 'mute', 'instHide', 'tab', 'server', 'servers']);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
const RE_GAS = /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/;
const curServer = () => LS.get('lb_server', null);
const apiUrl = () => { const c = curServer(); return (c && c.url) || CFG.API_URL || ''; };
const hash36 = s => { let h = 0; String(s || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return h.toString(36); };
let NS = '';
// Data/sesi disimpan terpisah per server (server bawaan config.js memakai ruang lama agar sesi lama tetap berlaku).
function setNS() { const u = apiUrl(); NS = (u && u !== CFG.API_URL) ? 's' + hash36(u) + '_' : ''; }
setNS();
const S = {
  key(k) { return 'lb_' + (GLOBAL_KEYS.has(k) ? '' : NS) + k; },
  get(k, d) { try { const v = localStorage.getItem(S.key(k)); return v == null ? (d === undefined ? null : d) : JSON.parse(v); } catch (e) { return d === undefined ? null : d; } },
  set(k, v) { try { localStorage.setItem(S.key(k), JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(S.key(k)); } catch (e) { } }
};
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fmtTgl = s => { if (!s) return ''; const p = String(s).slice(0, 10).split('-'); return p.length < 3 ? s : (+p[2]) + ' ' + BULAN[+p[1] - 1] + ' ' + p[0]; };
const fmtWaktu = t => { const d = new Date(t); return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad(d.getHours()) + '.' + pad(d.getMinutes()); };
const daysSince = v => { if (!v) return null; const t = new Date(v).getTime(); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
const safeUrl = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : '';
const waNum = hp => { let n = String(hp || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); return n; };
const kons = () => (state.meta && state.meta.konsentrasi) || [];

function toast(msg, type, action) {
  const t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = action.fn; t.appendChild(b); }
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), action ? 9000 : 3600);
  setTimeout(() => t.remove(), action ? 9400 : 4000);
}

function modal(html) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
  const close = () => { m.remove(); if (!document.querySelector('.modal')) document.body.classList.remove('noscroll'); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(m);
  document.body.classList.add('noscroll');
  m._close = close;
  // Tab yang menempel (sticky) diletakkan tepat di bawah header jendela agar tidak saling tumpang tindih.
  requestAnimationFrame(() => {
    const h = m.querySelector('.m-h'), t = m.querySelector('.sheet > .tabs');
    if (h && t) t.style.top = h.offsetHeight + 'px';
    if (h) m.style.setProperty('--dh', h.offsetHeight + 'px');
  });
  return m;
}

async function busy(btn, fn) {
  if (!btn) return fn();
  const html = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Memproses…';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = html; }
}

/* ---------------- API ---------------- */
const Api = {
  async call(action, data, url) {
    const body = Object.assign({ action: action }, data || {});
    let j;
    if (DEMO) {
      j = await window.MockApi.call(action, body);
    } else {
      let res;
      try {
        // text/plain -> tidak ada preflight CORS (didukung GAS)
        res = await fetch(url || apiUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
      } catch (e) { const er = new Error('Tidak ada koneksi internet.'); er.net = true; throw er; }
      try { j = await res.json(); } catch (e) { const er = new Error('Server sedang sibuk, coba lagi.'); er.net = true; throw er; }
    }
    if (!j.ok) {
      const msg = String(j.error || 'Terjadi kesalahan.');
      const er = new Error(msg.replace(/^SESI:\s*/, ''));
      er.sesi = /^SESI:/.test(msg);
      throw er;
    }
    return j;
  }
};

/* ---------------- state ---------------- */
const app = document.getElementById('app');
let sesi = S.get('sesi');
const state = { me: null, dash: null, meta: S.get('meta') };
const M = () => state.meta || {};
if (state.meta) applyStages(state.meta.tahapan);
const dsk = () => M().namaSingkat || CFG.DOSEN_SINGKAT || 'Dosen';
const dnm = () => M().namaDosen || CFG.DOSEN || '';
const appName = () => { const n = M().namaAplikasi; return (!n || n === 'Logbook Bimbingan Skripsi') ? (CFG.APP_NAME || 'SKRIPSIKU') : n; };
const TAGLINE = CFG.TAGLINE || 'Setiap langkah adalah kemajuan';
// Wordmark: "SKRIPSI" + "KU" berwarna aksen bila nama aplikasi SKRIPSIKU.
const wordmark = () => { const n = appName(); return /^skripsiku$/i.test(n) ? '<span class="wm">SKRIPSI<em>KU</em></span>' : '<span class="wm">' + esc(n) + '</span>'; };
function setMeta(m) {
  if (!m) return;
  state.meta = m; S.set('meta', m);
  applyStages(m.tahapan);
  if (state.dash) state.dash.meta = m;
  document.title = appName() + ' — ' + TAGLINE;
}
const ui = {
  open: {},
  f: Object.assign({ q: '', ang: '', peran: '', kons: '', fase: '', sort: 'no', macet: false, rev: false }, S.get('f', {})),
  list: [],
  view: S.get('view', 'home'),
  mtab: S.get('mtab', 'log'),
  dtab: 'tl',
  lj: '',
  sang: null,
  gp: null
};
let installEvt = null;

/* ---------------- antrean simpan (offline-first) ---------------- */
const Q = {
  busy: false,
  list() { return S.get('queue', []); },
  save(l) { S.set('queue', l); updateSync(); },
  add(item) {
    const l = Q.list().filter(x => x.key !== item.key);
    l.push(item); Q.save(l); Q.flush();
  },
  async flush() {
    if (Q.busy || !sesi) return;
    Q.busy = true; updateSync();
    let netFail = false;
    try {
      for (;;) {
        const l = Q.list();
        if (!l.length) break;
        const it = l[0];
        try {
          const r = await Api.call(it.action, Object.assign({}, it.data, { token: sesi.token }));
          if (r.diperbarui && state.me) { state.me.profil.diperbarui = r.diperbarui; cacheMe(); }
        } catch (e) {
          if (e.net) { netFail = true; break; }
          if (e.sesi) { Q.save([]); Q.busy = false; return logout(e.message); }
          toast('Gagal menyimpan: ' + e.message, 'err');
        }
        Q.save(Q.list().filter(x => !(x.key === it.key && x.ts === it.ts)));
      }
    } finally { Q.busy = false; updateSync(); }
    if (netFail) setTimeout(() => Q.flush(), 15000);
  }
};

function updateSync() {
  const el = $('#sync'); if (!el) return;
  const n = Q.list().length;
  if (!n) { el.className = 'sync'; el.textContent = '✓ Tersimpan'; }
  else if (!navigator.onLine) { el.className = 'sync warn'; el.textContent = '⚠ Offline · ' + n + ' menunggu'; }
  else { el.className = 'sync'; el.textContent = '⟳ Menyimpan…'; }
}
window.addEventListener('online', () => { updateSync(); Q.flush(); });
window.addEventListener('offline', updateSync);

/* ---------------- turunan data ---------------- */
function derive(st, batas) {
  const pr = st.progres || {};
  const done = STAGES.filter(s => pr[s.c] && pr[s.c].ok);
  const n = done.length;
  const next = STAGES.find(s => !(pr[s.c] && pr[s.c].ok)) || null;
  const last = done.length ? done[done.length - 1] : null;
  let latestTgl = '';
  done.forEach(s => { if (pr[s.c].tgl > latestTgl) latestTgl = pr[s.c].tgl; });
  const upd = st.diperbarui || latestTgl;
  const d = daysSince(upd);
  const pernah = !!st.diperbarui || n > 0;
  const fase = !pernah ? 'N' : (!next ? 'S' : next.f);
  const macet = fase !== 'S' && fase !== 'N' && d != null && d > (batas || 30);
  return { n, pct: Math.round(n / TOTAL * 100), next, last, lastTgl: last ? pr[last.c].tgl : '', fase, d, pernah, macet };
}

/* ---------------- boot ---------------- */
function boot() {
  if (DEMO) addDemoBar();
  if (/[?&]dev\b/.test(location.search)) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(devOpen, 300); }
  if (readServerParam()) return;
  if (!DEMO && !apiUrl()) return renderConnect();
  document.title = appName() + ' — ' + TAGLINE;
  if (!sesi) { renderLogin(); refreshMeta(); return; }
  if (sesi.role === 'mhs') openMhs(); else openDosen();
}

// Ambil identitas dosen & pengaturan terbaru (untuk halaman login).
async function refreshMeta() {
  try {
    const r = await Api.call('meta', {});
    const changed = JSON.stringify(r.meta) !== JSON.stringify(state.meta);
    setMeta(r.meta);
    // Hanya perbarui identitas di bagian atas; formulir login tidak digambar ulang.
    const br = $('.land .brand');
    if (changed && !sesi && br) br.outerHTML = brandHtml();
    const cur = curServer(); if (cur && r.meta) { LS.set('lb_servers', servers().map(x => x.url === cur.url ? Object.assign(x, { nama: r.meta.namaDosen, instansi: r.meta.instansi }) : x)); }
  } catch (e) { }
}

function logout(msg) {
  if (Q.list().length && !msg && !confirm('Masih ada perubahan yang belum terkirim ke server. Tetap keluar?')) return;
  if (sesi && sesi.nim) S.del('me_' + sesi.nim);
  S.del('dash'); S.del('queue'); S.del('sesi');
  sesi = null; state.me = null; state.dash = null;
  renderLogin();
  if (msg) toast(msg, 'err');
}

function topbar(role) {
  const me = role === 'mhs' && state.me ? state.me.profil : null;
  const nama = me ? me.nama : dnm() || dsk();
  return `<header class="top"><div class="top-in">
    <span class="top-av">${me ? avatar(me.nama, me.foto, 40) : `<button type="button" class="av-btn" data-act="fotodsn" title="Foto dosen">${avatar(dsk(), fotoDsn(), 40)}</button>`}</span>
    <div class="t"><small>${greet()},</small><b>${esc(titleCase(firstName(role === 'mhs' ? nama : dsk())))}</b></div>
    <span class="top-app">${wordmark()}<small>${esc(TAGLINE)}</small></span>
    ${role === 'mhs' ? '<span id="sync" class="sync"></span>' : ''}
    ${themeSw()}
    ${role === 'mhs' ? `<button class="ib" data-act="mute" title="Efek suara" aria-label="Efek suara">${S.get('mute', false) ? ic('mute') : ic('vol')}</button>
      <button class="ib bell" data-act="notif" title="Notifikasi" aria-label="Notifikasi">${ic('bell')}<span id="bellN" class="bub" hidden>0</span></button>` : ''}
    ${isStandalone() ? '' : `<button class="ib" data-act="install" data-inst title="Pasang aplikasi" aria-label="Pasang aplikasi">${ic('dl')}</button>`}
    <button class="ib" data-act="logout" title="Keluar" aria-label="Keluar">${ic('out')}</button>
  </div></header>
  ${navBar(role)}`;
}

/* ================= LOGIN ================= */
function brandHtml() {
  return `<div class="brand"><img src="${esc(ICON)}" alt="" data-act="devtap"><div><h1>${wordmark()}</h1><p class="tagline">${esc(TAGLINE)}</p>${dnm() ? `<p class="brand-dsn">${avatar(dsk(), fotoDsn(), 28)}<span>Pembimbing: ${esc(dnm())}${M().instansi ? ' · ' + esc(M().instansi) : ''}</span></p>` : ''}</div></div>`;
}

function renderLogin(tab) {
  tab = tab || S.get('tab', 'mhs');
  S.set('tab', tab);
  const formMhs = `
    <form id="fLoginMhs" class="form" autocomplete="on">
      <label>NIM<input name="nim" type="text" inputmode="numeric" autocomplete="username" placeholder="contoh: 2304411433" required></label>
      <div class="pinwrap"></div>
      <button class="btn primary block pill" type="submit">Lanjut</button>
      <p class="hint">Mahasiswa bimbingan baru yang belum terdaftar: masukkan NIM, sistem akan menampilkan formulir pendaftaran.</p>
    </form>`;
  const formDosen = `
    <form id="fLoginDosen" class="form">
      <label>PIN Dosen<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>
      <button class="btn primary block pill" type="submit">Masuk ke dasbor</button>
    </form>`;
  app.innerHTML = `<div class="land">
   <section class="land-hero">
    ${brandHtml()}
    <h1 class="hero-h hero-h2">Logbook dan monitoring bimbingan Skripsi</h1>
    <p class="hero-q">Masa depanmu dimulai dari perjuangan hari ini!</p>
    <p class="hero-p hero-tg">Setiap langkah adalah kemajuan</p>
    <ul class="hero-f">
      <li><span class="kic sm">${ic('check', 18)}</span>Ceklis tahapan berurutan</li>
      <li><span class="kic sm">${ic('bell', 18)}</span>Notifikasi revisi dosen</li>
      <li><span class="kic sm">${ic('clip', 18)}</span>Lampiran tersimpan aman</li>
    </ul>
   </section>
   <div class="auth">
    <div class="card login-card">
      <h2 class="lc-h">Masuk</h2>
      <div class="seg"><button type="button" data-act="tab" data-v="mhs" class="${tab === 'mhs' ? 'on' : ''}">Mahasiswa</button><button type="button" data-act="tab" data-v="dosen" class="${tab === 'dosen' ? 'on' : ''}">Dosen</button></div>
      ${tab === 'mhs' ? formMhs : formDosen}
    </div>
    ${DEMO ? demoHint(tab) : ''}
    ${installCard('login')}
   </div>
  </div>`;
}

function demoHint(tab) {
  if (tab === 'dosen') return `<div class="demo-hint"><b>Coba demo:</b> PIN dosen <b>123456</b></div>`;
  return `<div class="demo-hint"><b>Coba demo</b> — klik salah satu NIM:
    <div class="nims">
      <button data-act="fillnim" data-v="2304411433">2304411433 · sudah punya PIN <b>1234</b></button>
      <button data-act="fillnim" data-v="2304411878">2304411878 · login pertama (buat PIN)</button>
      <button data-act="fillnim" data-v="2304419999">2304419999 · belum terdaftar (daftar)</button>
    </div></div>`;
}

async function onLoginMhs(form, btn) {
  const nim = form.nim.value.replace(/\D/g, '');
  if (nim.length < 8) return toast('NIM tidak valid.', 'err');
  if (!form.pin) {
    const r = await busy(btn, () => Api.call('login', { nim }));
    setMeta(r.meta);
    if (r.status === 'not_found') return renderRegister(nim);
    if (r.status === 'need_pin') return renderSetPin(nim, r.profil);
    form.querySelector('.pinwrap').innerHTML = `<div class="form"><p class="hello">Halo, <b>${esc(r.nama)}</b> 👋</p>
      <label>PIN<input name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required></label></div>`;
    form.nim.readOnly = true;
    btn.textContent = 'Masuk';
    form.pin.focus();
    return;
  }
  const r = await busy(btn, () => Api.call('login', { nim, pin: form.pin.value }));
  startMhs(r);
}

function startMhs(r) {
  sesi = { role: 'mhs', token: r.token, nim: r.data.profil.nim };
  S.set('sesi', sesi);
  state.me = r.data; setMeta(r.data.meta);
  cacheMe();
  renderMhs();
  toast('Berhasil masuk.', 'ok');
  setTimeout(() => checkNewRevisi(true), 1200);
}

function konsOptions(sel) {
  return '<option value="">— pilih konsentrasi —</option>' + kons().map(k => `<option ${k === sel ? 'selected' : ''}>${esc(k)}</option>`).join('');
}

function renderSetPin(nim, p) {
  app.innerHTML = `<div class="auth">
    <div class="brand"><img src="${esc(ICON)}" alt=""><div><h1>Login pertama</h1><p>Pastikan data di bawah adalah data Anda.</p></div></div>
    <div class="card"><form id="fSetPin" class="form">
      <button type="button" class="back" data-act="tologin">← Kembali</button>
      <div class="confirm">
        <b>${esc(p.nama)}</b>
        <span class="muted">${esc(p.nim)} · Angkatan ${esc(p.angkatan)}</span>
        <span class="judul">${esc(p.judul)}</span>
        <span style="justify-self:start;margin-top:4px">${dosenChip(p.peran)}</span>
      </div>
      <input type="hidden" name="nim" value="${esc(nim)}">
      <label>Konsentrasi<select name="konsentrasi" required>${konsOptions('')}</select></label>
      <label>No. HP/WhatsApp <span class="muted">(opsional)</span><input name="hp" type="tel" inputmode="tel" placeholder="08…"></label>
      <div class="row2">
        <label>Buat PIN (4–6 angka)<input name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label>
        <label>Ulangi PIN<input name="pin2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label>
      </div>
      <button class="btn primary block" type="submit">Simpan & Masuk</button>
      <p class="hint">Data tidak sesuai? Hubungi dosen pembimbing untuk diperbaiki.</p>
    </form></div></div>`;
}

function renderRegister(nim) {
  app.innerHTML = `<div class="auth">
    <div class="brand"><img src="${esc(ICON)}" alt=""><div><h1>Daftar mahasiswa bimbingan</h1><p>NIM belum ada di daftar. Lengkapi data berikut.</p></div></div>
    <div class="card"><form id="fRegister" class="form">
      <button type="button" class="back" data-act="tologin">← Kembali</button>
      <div class="row2">
        <label>NIM<input name="nim" type="text" value="${esc(nim)}" readonly></label>
        <label>Angkatan<input type="text" value="${esc(nim.slice(0, 2))} (20${esc(nim.slice(0, 2))})" readonly></label>
      </div>
      <label>Nama lengkap<input name="nama" type="text" required></label>
      <label>Judul skripsi<textarea name="judul" rows="3" required></textarea></label>
      <label>Peran ${esc(dsk())} sebagai
        <div class="seg sm" style="margin-top:6px">
          <label><input type="radio" name="peran" value="Pembimbing 1" required> Pembimbing 1</label>
          <label><input type="radio" name="peran" value="Pembimbing 2"> Pembimbing 2</label>
        </div></label>
      <label>Nama pembimbing lainnya<input name="pembimbingLain" type="text" placeholder="Nama dan gelar"></label>
      <label>Konsentrasi<select name="konsentrasi" required>${konsOptions('')}</select></label>
      <label>No. HP/WhatsApp <span class="muted">(opsional)</span><input name="hp" type="tel" inputmode="tel" placeholder="08…"></label>
      <div class="row2">
        <label>Buat PIN (4–6 angka)<input name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label>
        <label>Ulangi PIN<input name="pin2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label>
      </div>
      <button class="btn primary block" type="submit">Daftar & Masuk</button>
    </form></div></div>`;
}

function checkPin(f) {
  if (!/^\d{4,6}$/.test(f.pin.value)) { toast('PIN harus 4–6 digit angka.', 'err'); return false; }
  if (f.pin.value !== f.pin2.value) { toast('Ulangan PIN tidak sama.', 'err'); return false; }
  return true;
}

/* ---------------- avatar / foto profil ---------------- */
const AV_COL = ['#0e4f5c', '#7c3aed', '#2563eb', '#0f8a5f', '#b45309', '#be185d', '#0369a1', '#4d7c0f'];
const hashStr = s => { let h = 0; String(s || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return h; };
function initials(n) {
  const w = String(n || '?').replace(/[^A-Za-zÀ-ɏ\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
// Foto = URL langsung atau Google Drive File ID (bukan Base64 di Sheets).
function fotoUrl(f, px) {
  if (!f) return '';
  if (/^(https?:|data:)/i.test(f)) return f;
  return 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(f) + '=s' + (px || 160) + '-c';
}
function avatar(name, foto, size, cls) {
  const url = fotoUrl(foto, Math.min(400, size * 2));
  return `<span class="av ${cls || ''}" style="--s:${size}px;--c:${AV_COL[hashStr(name) % AV_COL.length]}"><i>${esc(initials(name))}</i>${url ? `<img src="${esc(url)}" alt="Foto ${esc(name)}" loading="lazy" decoding="async" data-fid="${esc(foto)}" onerror="LBimgErr(this)">` : ''}</span>`;
}
// Gagal dimuat -> coba URL thumbnail Drive, lalu kembali ke inisial (placeholder).
window.LBimgErr = function (img) {
  const f = img.dataset.fid;
  if (f && !/^(https?:|data:)/i.test(f) && !img.dataset.alt) {
    img.dataset.alt = '1';
    img.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f) + '&sz=w400';
    return;
  }
  img.remove();
};
async function squareJpeg(file, px) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  cv.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, px, px);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
  return readB64(blob);
}
function openFoto(nim, nama, foto) {
  const isDosen = sesi && sesi.role === 'dosen';
  const m = modal(`<header class="m-h"><h3>Foto profil</h3><button class="x" data-close>✕</button></header>
    <div class="m-b foto-box">
      ${avatar(nama, foto, 160, 'big')}
      <b>${esc(nama)}</b>
      <p class="hint" style="text-align:center">Gunakan foto wajah yang jelas. Foto otomatis dipotong persegi & dikecilkan.</p>
      <input type="file" accept="image/*" id="fotoIn" hidden>
      <div class="m-actions" style="justify-content:center">
        <button class="btn primary" type="button" id="fotoPick">📷 ${foto ? 'Ganti foto' : 'Pilih foto'}</button>
        ${foto ? '<button class="btn danger" type="button" id="fotoDel">Hapus foto</button>' : ''}
      </div>
    </div>`);
  const save = async (data, btn) => {
    try {
      const r = await busy(btn, () => Api.call('setFoto', { token: sesi.token, nim, data }));
      if (isDosen) {
        const s = state.dash.students.find(x => x.nim === nim); if (s) s.foto = r.foto;
        S.set('dash', state.dash); m._close(); refreshDetail();
      } else {
        state.me.profil.foto = r.foto;
        (state.me.sebaran || []).forEach(x => { if (x.saya) x.foto = r.foto; });
        cacheMe(); m._close(); safeRerenderMhs();
      }
      toast(data ? 'Foto profil diperbarui.' : 'Foto profil dihapus.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  };
  const inp = m.querySelector('#fotoIn');
  m.querySelector('#fotoPick').addEventListener('click', e => { e.stopPropagation(); inp.click(); });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Pilih file gambar.', 'err');
    try { await save(await squareJpeg(f, 400), m.querySelector('#fotoPick')); }
    catch (e) { toast('Foto tidak dapat dibaca.', 'err'); }
  });
  const del = m.querySelector('#fotoDel');
  if (del) del.addEventListener('click', e => { e.stopPropagation(); if (confirm('Hapus foto profil?')) save('', del); });
}

// Status (titik warna) konsisten di semua tampilan.
function statusOf(s, v, openRev) {
  if (v.macet) return { k: 's-mac', l: 'Macet' };
  if (openRev) return { k: 's-rev', l: 'Ada revisi' };
  if (v.fase === 'S') return { k: 's-done', l: 'Selesai' };
  if (!v.pernah) return { k: 's-none', l: 'Belum mengisi' };
  return { k: 's-akt', l: 'Aktif' };
}
const STATUS_LEGEND = '<div class="st-legend"><span><i class="sd s-akt"></i>Aktif</span><span><i class="sd s-rev"></i>Ada revisi</span><span><i class="sd s-mac"></i>Macet</span><span><i class="sd s-done"></i>Selesai</span><span><i class="sd s-none"></i>Belum mengisi</span></div>';
const ring = (pct, size) => `<span class="ring" style="--p:${pct};--rs:${size || 40}px"><b>${pct}<small>%</small></b></span>`;

/* ================= UI v2: kaca (glass), ikon, tema ================= */
const ICP = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  clip: '<path d="m21 11.5-8.5 8.5a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-.5A5.5 5.5 0 0 1 8 14h2a5.5 5.5 0 0 1 5.5 5.5v.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a5 5 0 0 1 3.5 5v1"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
  pres: '<path d="M3 4h18M5 4v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4M12 16v4M9 21l3-1 3 1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M3 21v-5h5M21 3v5h-5"/>',
  vol: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  mega: '<path d="m3 11 15-6v14L3 13z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>'
};
const ic = (n, s) => `<svg class="ic" width="${s || 20}" height="${s || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICP[n] || ''}</svg>`;

function greet() {
  const h = new Date().getHours();
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
}
const firstName = n => { const w = String(n || '').trim().split(/\s+/); const f = w[0] || ''; return f.length <= 3 && w[1] ? f + ' ' + w[1] : f; };
const titleCase = s => String(s || '').toLowerCase().replace(/(^|\s|-)\S/g, c => c.toUpperCase());

// Tema terang/gelap
function applyTheme(t) {
  t = t || S.get('theme', (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = t === 'dark' ? '#161f31' : '#ffffff';
  return t;
}
applyTheme();
const themeSw = () => {
  const t = document.documentElement.dataset.theme;
  return `<div class="themesw" role="group" aria-label="Tema">
    <button type="button" data-act="theme" data-v="light" class="${t !== 'dark' ? 'on' : ''}" title="Terang">${ic('sun', 16)}<span>Terang</span></button>
    <button type="button" data-act="theme" data-v="dark" class="${t === 'dark' ? 'on' : ''}" title="Gelap">${ic('moon', 16)}<span>Gelap</span></button></div>`;
};

// Navigasi: rel kiri (laptop) / kapsul bawah (HP)
function navBar(role) {
  const items = role === 'mhs'
    ? [['log', 'book', 'Logbook'], ['info', 'mega', 'Pengumuman'], ['lamp', 'clip', 'Lampiran'], ['seb', 'grid', 'Sebaran'], ['profil', 'user', 'Profil']]
    : [['home', 'home', 'Beranda'], ['daftar', 'users', 'Mahasiswa'], ['sebaran', 'grid', 'Sebaran'], ['lampiran', 'clip', 'Lampiran'], ['info', 'mega', 'Pengumuman'], ['settings', 'gear', 'Pengaturan']];
  const cur = role === 'mhs' ? (ui.mtab || 'log') : (ui.view || 'home');
  let badge = {};
  if (role === 'mhs' && state.me) badge = { log: openRevisi().length, info: unreadInfo().length, lamp: (state.me.lampiran || []).length };
  return `<nav class="rail" aria-label="Navigasi"><div class="rail-brand"><img src="${esc(ICON)}" alt=""><div>${wordmark()}<small>${esc(TAGLINE)}</small></div></div><p class="rail-sec">Menu utama</p>${items.map(([k, i, l]) =>
    `<button type="button" data-act="nav" data-v="${k}" class="${cur === k ? 'on' : ''}" aria-label="${l}" title="${l}">${ic(i, 22)}<span>${l}</span>${badge[k] ? `<b class="nb">${badge[k]}</b>` : ''}</button>`).join('')}<div class="rail-foot">${esc(M().instansi || '')}</div></nav>`;
}

// Pengukur busur (seperti termostat): 270°
function gauge(pct, big, label, sub) {
  const r = 78, C = 2 * Math.PI * r, arc = C * 0.75, val = arc * Math.max(0, Math.min(100, pct)) / 100;
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  return `<div class="gauge">
    <svg viewBox="0 0 200 200" role="img" aria-label="Progres ${pct}%">
      <defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f6c344"/><stop offset="1" stop-color="#f08a24"/></linearGradient></defs>
      <circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--track)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arc} ${C}" transform="rotate(135 100 100)"/>
      <circle class="gv" cx="100" cy="100" r="${r}" fill="none" stroke="url(#${id})" stroke-width="16" stroke-linecap="round" stroke-dasharray="${val} ${C}" transform="rotate(135 100 100)"/>
    </svg>
    <div class="gc"><b>${big}</b><span>${label}</span></div>
    ${sub ? `<div class="gs">${sub}</div>` : ''}
  </div>`;
}

const statCard = (icon, val, label, sub, tone, act) =>
  `<${act ? 'button type="button" ' + act : 'div'} class="kpi ${tone || ''}"><span class="kic">${ic(icon, 22)}</span><span class="kx"><b>${val}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</span></${act ? 'button' : 'div'}>`;

/* ================= PASANG APLIKASI (PWA) ================= */
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const UA = navigator.userAgent || '';
const PLAT = /iphone|ipad|ipod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ? 'ios'
  : /android/i.test(UA) ? 'android' : 'desktop';
const instHidden = () => { const t = S.get('instHide', 0); return t && Date.now() - t < 7 * 86400000; };

function installCard(where) {
  if (isStandalone()) return '';
  if (where !== 'login' && instHidden()) return '';
  return `<div class="inst" data-inst>
    <img src="${esc(ICON)}" alt="">
    <div class="inst-t"><b>Pasang SKRIPSIKU di ${PLAT === 'desktop' ? 'laptop' : 'HP'} Anda</b>
      <span>Buka lebih cepat dari layar utama tanpa membuka browser, dan tetap bisa dilihat saat sinyal lemah.</span></div>
    <button type="button" class="btn primary sm" data-act="install">${ic('dl', 17)} Pasang aplikasi</button>
    ${where === 'login' ? '' : '<button type="button" class="x" data-act="insthide" title="Sembunyikan" aria-label="Sembunyikan">✕</button>'}
  </div>`;
}

async function doInstall() {
  if (installEvt) {
    const ev = installEvt; installEvt = null;
    ev.prompt();
    try {
      const r = await ev.userChoice;
      if (r && r.outcome === 'accepted') toast('SKRIPSIKU sedang dipasang…', 'ok');
      else toast('Pemasangan dibatalkan. Anda bisa memasangnya kapan saja.', '');
    } catch (e) { }
    return;
  }
  installGuide();
}

function installGuide(tab) {
  tab = tab || PLAT;
  const steps = {
    android: ['Buka SKRIPSIKU di <b>Google Chrome</b>.', 'Ketuk menu <b>⋮</b> di kanan atas.', 'Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.', 'Ketuk <b>Instal</b>. Ikon SKRIPSIKU muncul di layar utama HP.'],
    ios: ['Buka SKRIPSIKU di <b>Safari</b> (bukan Chrome/WhatsApp).', 'Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di bagian bawah.', 'Gulir dan pilih <b>Tambah ke Layar Utama</b>.', 'Ketuk <b>Tambah</b> di kanan atas. Ikon SKRIPSIKU muncul di layar utama.'],
    desktop: ['Buka SKRIPSIKU di <b>Google Chrome</b> atau <b>Microsoft Edge</b>.', 'Klik ikon <b>Pasang</b> (layar dengan panah ke bawah) di ujung kanan kolom alamat.', 'Atau buka menu <b>⋮</b> → <b>Transmisikan, simpan, dan bagikan</b> → <b>Instal halaman sebagai aplikasi</b> (Edge: <b>Aplikasi</b> → <b>Instal situs ini sebagai aplikasi</b>).', 'Klik <b>Instal</b>. SKRIPSIKU terbuka di jendela sendiri dan tersimpan di menu Start / Launchpad serta desktop.']
  };
  const T = { android: 'HP Android', ios: 'iPhone / iPad', desktop: 'Laptop / PC' };
  const m = modal(`<header class="m-h"><h3>${ic('dl', 20)} Pasang SKRIPSIKU</h3><button class="x" data-close>✕</button></header>
    <div class="m-b">
      ${DEMO || !/^https:$/.test(location.protocol) && location.hostname !== 'localhost' ? '<div class="info">Ini versi demo yang dibuka dari file. Fitur pasang aplikasi aktif setelah SKRIPSIKU diunggah ke Netlify (alamat <b>https://</b>). Langkahnya seperti di bawah ini.</div>' : ''}
      <nav class="dtabs" style="margin:0">${Object.keys(T).map(k => `<button type="button" data-g="${k}" class="${k === tab ? 'on' : ''}">${T[k]}</button>`).join('')}</nav>
      <ol class="guide">${steps[tab].map(s => `<li>${s}</li>`).join('')}</ol>
      <p class="hint">Setelah terpasang, SKRIPSIKU tersimpan seperti aplikasi biasa: punya ikon sendiri, terbuka tanpa bilah browser, dan data terakhir tetap bisa dilihat saat offline.</p>
    </div>`);
  m.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); m._close(); installGuide(b.dataset.g); }));
}

function hideInstallUI() { document.querySelectorAll('[data-inst]').forEach(el => el.remove()); }

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => {
  installEvt = null; hideInstallUI();
  toast('SKRIPSIKU terpasang. Buka dari layar utama atau menu aplikasi.', 'ok');
});

/* ================= SERVER DOSEN (multi-server) ================= */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); };
const servers = () => LS.get('lb_servers', []);
const shortUrl = u => String(u || '').replace(/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\//, '…/').replace(/\/exec$/, '').replace(/^(…\/.{6}).*(.{6})$/, '$1…$2');
const appBase = () => location.origin + location.pathname.replace(/index\.html$/, '');
const shareLink = u => appBase() + '?s=' + b64u(u || apiUrl());

function parseServerInput(v) {
  v = String(v || '').trim();
  if (!v) return '';
  try { const q = new URL(v).searchParams; const s = q.get('s') || q.get('server'); if (s) v = /^https?:/.test(s) ? s : unb64u(s); } catch (e) { }
  if (!/^https?:/.test(v)) { try { v = unb64u(v); } catch (e) { } }
  v = v.split('?')[0].replace(/\/dev$/, '/exec');
  return RE_GAS.test(v) ? v : '';
}

// Link dari dosen: ...?s=<kode server>  -> simpan & hubungkan otomatis.
function readServerParam() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('s') || q.get('server');
  if (!raw) return false;
  const url = parseServerInput(/^https?:/.test(raw) ? raw : (() => { try { return unb64u(raw); } catch (e) { return ''; } })());
  // iPhone (Safari, belum dipasang): biarkan parameter di alamat agar ikut tersimpan saat "Tambah ke Layar Utama".
  if (!(PLAT === 'ios' && !isStandalone())) history.replaceState(null, '', location.pathname + location.hash);
  if (!url) { toast('Link server tidak valid.', 'err'); return false; }
  if (url === apiUrl()) return false;
  connectServer(url, null, true);
  return true;
}

async function connectServer(url, btn, fromLink) {
  if (!DEMO && !url) return toast('Tempel link dari dosen atau URL Web App (berakhiran /exec).', 'err');
  try {
    if (!btn && fromLink) app.innerHTML = '<div class="boot"><span class="spin lg"></span><p class="hint" style="margin-top:12px">Menghubungkan ke server dosen…</p></div>';
    const r = await busy(btn, () => Api.call('meta', {}, url));
    switchServer(url, r.meta);
    toast('Terhubung ke server ' + String(r.meta.namaDosen || 'dosen').replace(/\.$/, '') + '.', 'ok');
  } catch (e) {
    toast('Server tidak dapat dihubungi: ' + e.message, 'err');
    if (fromLink) { if (apiUrl()) { renderLogin(); refreshMeta(); } else renderConnect(); }
  }
}

function switchServer(url, meta) {
  const list = servers().filter(x => x.url !== url);
  list.unshift({ url, nama: meta ? meta.namaDosen : '', instansi: meta ? meta.instansi : '', t: Date.now() });
  LS.set('lb_servers', list.slice(0, 10));
  LS.set('lb_server', { url });
  setNS();
  sesi = S.get('sesi');
  state.me = null; state.dash = null; state.meta = S.get('meta');
  STAGES = DEFAULT_STAGES.slice(); TOTAL = STAGES.length;
  if (meta) setMeta(meta); else if (state.meta) applyStages(state.meta.tahapan);
  document.querySelectorAll('.modal').forEach(m => m._close && m._close());
  if (!sesi) { renderLogin(); refreshMeta(); } else if (sesi.role === 'mhs') openMhs(); else openDosen();
}

function forgetServer(url) {
  LS.set('lb_servers', servers().filter(x => x.url !== url));
  if (curServer() && curServer().url === url) { LS.set('lb_server', null); localStorage.removeItem('lb_server'); setNS(); }
}

function serverListHtml() {
  const cur = apiUrl();
  const list = servers().slice();
  if (CFG.API_URL && !list.some(x => x.url === CFG.API_URL)) { const dm = LS.get('lb_meta', null) || {}; list.push({ url: CFG.API_URL, nama: dm.namaDosen || 'Server bawaan aplikasi', instansi: dm.instansi || '', bawaan: true }); }
  if (!list.length) return '';
  return `<ul class="srv-list">${list.map(x => `<li class="${x.url === cur ? 'on' : ''}">
      <span class="kic sm">${ic('users', 18)}</span>
      <div><b>${esc(x.nama || 'Server dosen')}</b><small>${esc(x.instansi || shortUrl(x.url))}</small></div>
      ${x.url === cur ? '<span class="okb">✓ Aktif</span>' : `<button type="button" class="btn sm ghost" data-srv="${esc(x.url)}">Pakai</button>`}
      ${x.bawaan || x.url === cur ? '' : `<button type="button" class="x" data-srvdel="${esc(x.url)}" title="Hapus dari daftar">✕</button>`}
    </li>`).join('')}</ul>`;
}

function bindServerList(root) {
  root.querySelectorAll('[data-srv]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); connectServer(b.dataset.srv, b); }));
  root.querySelectorAll('[data-srvdel]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); forgetServer(b.dataset.srvdel); b.closest('li').remove(); }));
}

const connectForm = (lbl) => `<form class="form srv-form" data-connect>
    <label>${lbl || 'Link dari dosen'}<textarea name="srv" rows="2" placeholder="https://…?s=…  atau  https://script.google.com/macros/s/…/exec" required></textarea></label>
    <button class="btn primary block" type="submit">${ic('sync', 17)} Hubungkan</button>
  </form>`;

function bindConnectForm(root) {
  const f = root.querySelector('[data-connect]');
  if (f) f.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const url = parseServerInput(f.srv.value);
    if (!url) return toast('Link/URL tidak valid. Gunakan link dari dosen atau URL Web App yang berakhiran /exec.', 'err');
    connectServer(url, f.querySelector('[type=submit]'));
  });
}

// Belum ada server (mis. mahasiswa membuka aplikasi tanpa link dosen)
function renderConnect() {
  app.innerHTML = `<div class="land">
    <section class="land-hero">${brandHtml()}
      <h1 class="hero-h">Buka link dari dosen pembimbing Anda.</h1>
      <p class="hero-p">SKRIPSIKU terhubung ke server dosen pembimbing masing-masing. Buka link yang dibagikan dosen Anda, atau tempel link tersebut di sini.</p>
    </section>
    <div class="auth"><div class="card login-card">
      <h2 class="lc-h">Tempel link dosen</h2>
      ${connectForm('Link dari dosen')}
    </div></div></div>`;
  bindConnectForm(app);
}

function guideHtml() {
  const base = /^https?:/.test(location.protocol) ? appBase() : '';
  return `<div class="info">Setiap dosen memakai server sendiri (Google Sheets + Google Apps Script di akun Google dosen tersebut). Data mahasiswa, lampiran, dan PIN tiap dosen terpisah sepenuhnya. Pemasangan dilakukan oleh pengembang.</div>
    <div class="dl-row">
      <a class="btn ghost sm" href="${base}unduh/Database_KOSONG_SKRIPSIKU.xlsx" download>${ic('dl', 16)} Database kosong (.xlsx)</a>
      <a class="btn ghost sm" href="${base}unduh/Code.gs.txt" download="Code.gs">${ic('dl', 16)} Code.gs</a>
      <a class="btn ghost sm" href="${base}unduh/appsscript.json" download>${ic('dl', 16)} appsscript.json</a>
    </div>
    <ol class="guide">
      <li>Di akun Google dosen: unggah <b>Database kosong</b> ke Google Drive, lalu <b>Buka dengan → Google Spreadsheet</b> dan simpan sebagai Google Spreadsheet.</li>
      <li>Di Spreadsheet: <b>Ekstensi → Apps Script</b>. Hapus isi bawaan, tempel isi <b>Code.gs</b>, lalu simpan.</li>
      <li>Pilih fungsi <b>setup</b> → <b>Jalankan</b> → izinkan akses.</li>
      <li><b>Terapkan → Deployment baru → Aplikasi web</b>. Jalankan sebagai: <b>Saya</b>; Akses: <b>Siapa saja</b>. Salin URL yang berakhiran <b>/exec</b>.</li>
      <li>Di Panel Pengembang → tab <b>Server</b>: tempel URL tadi → <b>Hubungkan</b> → <b>Uji &amp; sinkronkan</b>.</li>
      <li>Salin <b>link dosen</b> server tersebut dan berikan ke dosen. Dosen masuk (PIN awal <b>123456</b>), mengganti PIN di Pengaturan, mengimpor mahasiswa, lalu membagikan link ke mahasiswa.</li>
    </ol>`;
}

// Dosen: hanya membagikan link (tanpa pengaturan server)
function serverPane() {
  const link = shareLink();
  return `<div class="m-b pane" data-pane="server">
    <h4>Link untuk mahasiswa</h4>
    <p class="hint">Bagikan link ini ke mahasiswa bimbingan. Saat dibuka, aplikasi otomatis terhubung ke data bimbingan Anda.</p>
    <div class="copyrow"><input type="text" readonly value="${esc(link)}" id="srvLink"><button type="button" class="btn sm primary" data-copy="${esc(link)}">Salin</button></div>
    <div class="m-actions">
      <a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Assalamualaikum, silakan buka SKRIPSIKU untuk logbook bimbingan skripsi dengan ' + dsk() + ': ' + link)}">Bagikan lewat WhatsApp</a>
      <button type="button" class="btn sm ghost" id="srvQR">Tampilkan QR code</button>
    </div>
    <div id="qrBox" class="qr-box" hidden></div>
  </div>`;
}

function bindServerPane(m) {
  const b = m.querySelector('#srvQR');
  if (b) b.addEventListener('click', e => { e.stopPropagation(); showQR(m.querySelector('#srvLink').value, m.querySelector('#qrBox')); });
}

async function showQR(text, box) {
  try {
    const Q = await loadQR(); const q = Q(0, 'M'); q.addData(text); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }) + `<p class="hint">Pindai dengan kamera HP untuk membuka SKRIPSIKU.</p>`;
    box.hidden = false;
  } catch (er) { toast('QR code tidak dapat dibuat (periksa koneksi).', 'err'); }
}

/* ================= PANEL PENGEMBANG ================= */
// SHA-256 sederhana (berjalan juga di file:// tanpa crypto.subtle)
function sha256(ascii) {
  const r = (v, a) => (v >>> a) | (v << (32 - a));
  const K = [], H = [];
  let p = 2, n = 0;
  const isP = x => { for (let f = 2; f * f <= x; f++) if (x % f === 0) return false; return true; };
  while (n < 64) { if (isP(p)) { if (n < 8) H[n] = (Math.pow(p, 1 / 2) * 4294967296) | 0; K[n++] = (Math.pow(p, 1 / 3) * 4294967296) | 0; } p++; }
  const s = unescape(encodeURIComponent(ascii)), bl = s.length * 8, w = [];
  let str = s + '\x80'; while (str.length % 64 - 56) str += '\x00';
  for (let i = 0; i < str.length; i++) { const j = str.charCodeAt(i); w[i >> 2] |= j << ((3 - i) % 4) * 8; }
  w[w.length] = (bl / 4294967296) | 0; w[w.length] = bl;
  for (let j = 0; j < w.length;) {
    const W = w.slice(j, j += 16), o = H.slice(0);
    let h = H.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = W[i - 15], w2 = W[i - 2], a = h[0], e = h[4];
      const t1 = h[7] + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & h[5]) ^ (~e & h[6])) + K[i] +
        (W[i] = i < 16 ? W[i] : (W[i - 16] + (r(w15, 7) ^ r(w15, 18) ^ (w15 >>> 3)) + W[i - 7] + (r(w2, 17) ^ r(w2, 19) ^ (w2 >>> 10))) | 0);
      const t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
      h = [(t1 + t2) | 0].concat(h); h[4] = (h[4] + t1) | 0; h.length = 8;
    }
    for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
    void o;
  }
  return H.map(x => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
}
const DEV_HASH = () => (CFG.DEV_PIN_HASH || '0ece2784eec73d4d46899f5f57dabb898323c67746e51f7ba10b171a7dd1c7ef').toLowerCase();
const isDev = () => { try { return sessionStorage.getItem('lb_dev') === '1'; } catch (e) { return false; } };
let devTaps = [];
function devTap() {
  const t = Date.now(); devTaps = devTaps.filter(x => t - x < 3000); devTaps.push(t);
  if (devTaps.length >= 5) { devTaps = []; devOpen(); }
}

function devOpen() {
  if (isDev()) return openDevPanel();
  const m = modal(`<header class="m-h"><h3>${ic('gear', 20)} Masuk pengembang</h3><button class="x" data-close>✕</button></header>
    <form class="m-b form" id="fDev">
      <p class="hint">Khusus pengembang SKRIPSIKU: mengelola server Google Apps Script tiap dosen.</p>
      <label>PIN pengembang<input name="pin" type="password" autocomplete="off" required></label>
      <button class="btn primary block" type="submit">Masuk</button>
    </form>`);
  const f = m.querySelector('#fDev'); f.pin.focus();
  f.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    if (sha256(f.pin.value) !== DEV_HASH()) { snd('lock'); return toast('PIN pengembang salah.', 'err'); }
    try { sessionStorage.setItem('lb_dev', '1'); } catch (er) { }
    m._close(); openDevPanel();
  });
}

function openDevPanel(tab) {
  tab = tab || 'srv';
  const cur = apiUrl();
  const m = modal(`<header class="m-h"><h3>🛠 Panel Pengembang</h3><button class="x" data-close>✕</button></header>
    <div class="tabs">
      <button type="button" data-dp="srv">🌐 Server</button>
      <button type="button" data-dp="guide">📘 Pasang server dosen</button>
      <button type="button" data-dp="sec">🔒 Keamanan</button>
    </div>
    <div class="m-b dpane" data-dp="srv">
      <div class="srv-card">
        <div class="srv-h"><span class="kic">${ic('sync', 22)}</span><div><b>Server aktif</b><small class="mono" style="word-break:break-all">${esc(cur || '(belum ada)')}</small></div><span class="srv-st" id="dSt">—</span></div>
        <div id="dRes" class="srv-res hint">Uji koneksi ke server ini dan muat ulang identitas dosen, tahapan, serta pengaturan terbaru.</div>
        <div class="m-actions"><button type="button" class="btn primary" id="dSync">${ic('sync', 17)} Uji &amp; sinkronkan</button>
          <button type="button" class="btn ghost" id="dClear">Bersihkan cache lokal</button></div>
      </div>
      ${cur ? `<label>Link dosen/mahasiswa untuk server ini<div class="copyrow"><input type="text" readonly value="${esc(shareLink())}"><button type="button" class="btn sm primary" data-copy="${esc(shareLink())}">Salin</button></div></label>` : ''}
      <h4>Daftar server</h4>
      ${serverListHtml() || '<p class="hint">Belum ada server tersimpan.</p>'}
      <h4>Ganti / tambah link GAS</h4>
      ${connectForm('URL Web App (berakhiran /exec) atau link dosen')}
    </div>
    <div class="m-b dpane" data-dp="guide">${guideHtml()}
      <label>Link aplikasi (tanpa server tertentu)<div class="copyrow"><input type="text" readonly value="${esc(/^https?:/.test(location.protocol) ? appBase() : '')}"><button type="button" class="btn sm primary" data-copy="${esc(/^https?:/.test(location.protocol) ? appBase() : '')}">Salin</button></div></label>
    </div>
    <div class="m-b dpane" data-dp="sec">
      <p class="hint">PIN pengembang disimpan sebagai <b>hash</b> di <code>config.js</code> (<code>DEV_PIN_HASH</code>). Untuk mengganti: buat hash baru di bawah, tempel ke <code>config.js</code>, lalu deploy ulang ke Netlify.</p>
      <label>PIN pengembang baru<input type="password" id="dNew" autocomplete="new-password"></label>
      <button type="button" class="btn ghost" id="dGen">Buat hash</button>
      <div class="copyrow" id="dHashRow" hidden><input type="text" readonly id="dHash"><button type="button" class="btn sm primary" id="dCopy">Salin</button></div>
      <button type="button" class="btn danger" id="dOut">Keluar dari mode pengembang</button>
    </div>`);
  const show = t => {
    m.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.dp === t));
    m.querySelectorAll('.dpane').forEach(p => { p.hidden = p.dataset.dp !== t; });
  };
  m.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); show(b.dataset.dp); }));
  show(tab);
  bindConnectForm(m); bindServerList(m);
  m.querySelector('#dSync').addEventListener('click', async e => {
    e.stopPropagation();
    const st = m.querySelector('#dSt'), res = m.querySelector('#dRes'), t0 = performance.now();
    try {
      const r = await busy(e.currentTarget, () => Api.call('meta', {}));
      const ms = Math.round(performance.now() - t0);
      setMeta(r.meta);
      const c = curServer(); if (c) LS.set('lb_servers', servers().map(x => x.url === c.url ? Object.assign(x, { nama: r.meta.namaDosen, instansi: r.meta.instansi }) : x));
      st.textContent = 'Terhubung'; st.className = 'srv-st ok';
      res.innerHTML = `<b>Sinkron ${esc(fmtWaktu(Date.now()))}</b> · respons ${ms} ms · versi server ${esc(r.meta.versi || '-')}<br>Dosen: <b>${esc(r.meta.namaDosen || '-')}</b>${r.meta.instansi ? ' · ' + esc(r.meta.instansi) : ''} · ${(r.meta.tahapan || []).length} tahapan · ${(r.meta.konsentrasi || []).length} konsentrasi`;
      const br = $('.land .brand'); if (br) br.outerHTML = brandHtml();
    } catch (er) { st.textContent = 'Gagal'; st.className = 'srv-st err'; res.textContent = 'Server tidak merespons: ' + er.message; }
  });
  m.querySelector('#dClear').addEventListener('click', e => {
    e.stopPropagation();
    ['meta', 'dash', 'queue'].forEach(k => S.del(k));
    Object.keys(localStorage).filter(k => k.indexOf(S.key('me_')) === 0).forEach(k => localStorage.removeItem(k));
    toast('Cache lokal server ini dibersihkan.', 'ok');
  });
  m.querySelector('#dGen').addEventListener('click', e => {
    e.stopPropagation();
    const v = m.querySelector('#dNew').value;
    if (v.length < 6) return toast('PIN pengembang minimal 6 karakter.', 'err');
    const h = "DEV_PIN_HASH: '" + sha256(v) + "',";
    m.querySelector('#dHash').value = h; m.querySelector('#dHashRow').hidden = false;
  });
  m.querySelector('#dCopy').addEventListener('click', e => { e.stopPropagation(); copyText(m.querySelector('#dHash').value); });
  m.querySelector('#dOut').addEventListener('click', e => { e.stopPropagation(); try { sessionStorage.removeItem('lb_dev'); } catch (er) { } m._close(); toast('Keluar dari mode pengembang.'); });
}

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Disalin.', 'ok'); }
  catch (e) { const i = document.createElement('textarea'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast('Disalin.', 'ok'); } catch (er) { } i.remove(); }
}

async function loadQR() {
  if (window.qrcode) return window.qrcode;
  try { await loadScript('vendor/qrcode.js'); } catch (e) { await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'); }
  return window.qrcode;
}

/* ================= FOTO DOSEN & PENGUMUMAN ================= */
const fotoDsn = () => M().fotoDosen || '';
// Label pembimbing dengan foto kecil dosen (24 px: pas dengan tinggi label)
const dosenChip = peran => `<span class="chip role chip-dsn">${avatar(dsk(), fotoDsn(), 24)}${esc(dsk())} · ${esc(peran)}</span>`;

const INFO_JENIS = ['Buku Panduan', 'Pengumuman', 'Surat Edaran', 'Template', 'Lainnya'];
const INFO_IC = { 'Buku Panduan': 'book', 'Pengumuman': 'bell', 'Surat Edaran': 'note', 'Template': 'grid', 'Lainnya': 'clip' };
const infoUrl = x => {
  if (x.fid && x.fid !== 'demo') return { dl: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(x.fid), view: safeUrl(x.link) };
  return { dl: '', view: safeUrl(x.link) };
};
const seenInfoKey = () => 'seenInfo_' + (sesi && sesi.nim);
const unreadInfo = () => {
  const seen = new Set(S.get(seenInfoKey(), []));
  return ((state.me && state.me.info) || []).filter(x => !seen.has(x.id) && (daysSince(x.tanggal) || 0) <= 30);
};
function markInfoSeen(ids) { S.set(seenInfoKey(), [...new Set([...S.get(seenInfoKey(), []), ...ids])]); updateBell(); }

function infoItem(x, admin, isNew) {
  const u = infoUrl(x);
  const btns = admin
    ? `<button type="button" class="btn sm ghost" data-act="infopin" data-id="${esc(x.id)}" data-v="${x.pin ? '0' : '1'}">${x.pin ? 'Lepas sematan' : 'Sematkan'}</button>
       <button type="button" class="btn sm danger" data-act="infodel" data-id="${esc(x.id)}">Hapus</button>`
    : '';
  const open = u.dl ? `<a class="btn sm primary" href="${esc(u.dl)}" target="_blank" rel="noopener" data-seen="${esc(x.id)}">${ic('dl', 16)} Unduh</a>${u.view ? `<a class="btn sm ghost" href="${esc(u.view)}" target="_blank" rel="noopener" data-seen="${esc(x.id)}">Lihat</a>` : ''}`
    : u.view ? `<a class="btn sm primary" href="${esc(u.view)}" target="_blank" rel="noopener" data-seen="${esc(x.id)}">${ic('chev', 16)} Buka</a>`
    : (x.link || x.fid) ? '<span class="muted" style="font-size:12px">(demo)</span>' : '';
  return `<li class="ifo ${x.pin ? 'pin' : ''}" id="info-${esc(x.id)}">
    <span class="kic ${'j' + INFO_JENIS.indexOf(x.jenis)}">${ic(INFO_IC[x.jenis] || 'clip', 20)}</span>
    <div class="ifo-m">
      <div class="ifo-h"><span class="ifo-j">${esc(x.jenis)}</span>${x.pin ? '<span class="ifo-pin">📌 Disematkan</span>' : ''}${isNew ? '<span class="newb">BARU</span>' : ''}<small>${esc(fmtTgl(x.tanggal))}</small></div>
      <b>${esc(x.judul)}</b>
      ${x.ket ? `<p>${esc(x.ket)}</p>` : ''}
      <div class="ifo-a">${open}${btns}</div>
    </div></li>`;
}

// Halaman depan mahasiswa: cukup satu baris pengingat bila ada pengumuman baru
function infoStrip(d) {
  const nu = unreadInfo();
  if (!nu.length) return '';
  return `<button type="button" class="info-strip" data-act="nav" data-v="info">
    <span class="kic sm">${ic('mega', 18)}</span>
    <span class="is-t"><b>${nu.length} pengumuman baru</b><small>${esc(nu[0].jenis)}: ${esc(nu[0].judul)}</small></span>
    <span class="go">Lihat</span></button>`;
}

// Menu Pengumuman & Unduhan (mahasiswa)
const pendingBox = () => `<section class="card pend-box"><span class="kic sm">⏳</span><div><b>Pendaftaran Anda menunggu konfirmasi dosen</b><p>Logbook dan lampiran sudah bisa diisi. Menu Sebaran dan Pengumuman akan terbuka setelah dosen pembimbing mengonfirmasi bahwa Anda mahasiswa bimbingannya.</p></div></section>`;
function infoPage(d) {
  if (d.profil && d.profil.menunggu) return pendingBox();
  const all = d.info || [];
  const nu = new Set(unreadInfo().map(x => x.id));
  const f = ui.ij || '';
  const list = all.filter(x => !f || x.jenis === f);
  const chips = ['', ...INFO_JENIS].filter(j => !j || all.some(x => x.jenis === j)).map(j =>
    `<button type="button" class="lj ${f === j ? 'on' : ''}" data-act="ij" data-v="${esc(j)}">${j ? esc(j) : 'Semua'} <b>${j ? all.filter(x => x.jenis === j).length : all.length}</b></button>`).join('');
  return `<section class="card infobox" id="infoBox">
      <div class="sec-h"><h3>${ic('mega', 20)} Pengumuman &amp; Unduhan</h3><span class="chip-dsn-wrap"><span class="chip chip-dsn">${avatar(dsk(), fotoDsn(), 24)}dari ${esc(dsk())}</span></span></div>
      <p class="hint">Buku panduan, pengumuman, dan surat edaran dari dosen pembimbing. Yang disematkan selalu di atas.</p>
    </section>
    ${all.length ? `<div class="lj-bar card">${chips}</div>
    <ul class="ifo-list">${list.map(x => infoItem(x, false, nu.has(x.id))).join('') || '<li class="empty">Tidak ada item untuk jenis ini.</li>'}</ul>`
    : '<section class="card"><p class="none">Belum ada pengumuman atau dokumen dari dosen.</p></section>'}`;
}

// Halaman dosen: kelola pengumuman & unduhan
function infoAdminHtml() {
  const list = state.dash.info || [];
  return `<section class="card infobox">
      <div class="sec-h"><h3>${ic('plus', 19)} Tambah pengumuman / unduhan</h3></div>
      <p class="hint">Tampil di menu <b>Pengumuman</b> semua mahasiswa bimbingan Anda, dan mahasiswa mendapat notifikasi. File yang diunggah dapat diunduh mahasiswa.</p>
      <form id="fInfo" class="form" style="margin-top:12px">
        <div class="row2">
          <label>Jenis<select name="jenis">${INFO_JENIS.map(j => `<option>${j}</option>`).join('')}</select></label>
          <label>Judul<input name="judul" type="text" required placeholder="mis. Buku Panduan Penulisan Skripsi 2026"></label>
        </div>
        <label>Keterangan <span class="muted" style="font-weight:400">(opsional)</span><textarea name="ket" rows="2" placeholder="Isi singkat pengumuman…"></textarea></label>
        <div class="seg sm"><label><input type="radio" name="mode" value="file" checked> Unggah file</label><label><input type="radio" name="mode" value="link"> Tempel link</label><label><input type="radio" name="mode" value="none"> Teks saja</label></div>
        <div class="i-file"><input type="file" name="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"><small class="muted">Maks. 10 MB. File besar: unggah ke Google Drive lalu tempel link-nya.</small></div>
        <div class="i-link" hidden><input type="url" name="link" placeholder="https://drive.google.com/…"></div>
        <label class="tog"><input type="checkbox" name="pin"> Sematkan di paling atas</label>
        <button class="btn primary" type="submit" style="justify-self:start">${ic('plus', 17)} Terbitkan ke mahasiswa</button>
      </form>
    </section>
    <section class="card infobox">
      <div class="sec-h"><h3>${ic('bell', 19)} Pengumuman &amp; unduhan aktif <span class="cnt0">${list.length}</span></h3></div>
      ${list.length ? `<ul class="ifo-list">${list.map(x => infoItem(x, true, false)).join('')}</ul>` : '<p class="hint">Belum ada. Tambahkan buku panduan, pengumuman, atau surat edaran di atas.</p>'}
    </section>`;
}

function bindInfoAdmin() {
  const f = $('#fInfo'); if (!f) return;
  const setMode = v => { f.querySelector('.i-file').hidden = v !== 'file'; f.querySelector('.i-link').hidden = v !== 'link'; };
  f.querySelectorAll('input[name=mode]').forEach(r => r.addEventListener('change', e => { e.stopPropagation(); setMode(r.value); }));
  f.addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    const p = { token: sesi.token, jenis: f.jenis.value, judul: f.judul.value, ket: f.ket.value, pin: f.pin.checked };
    const mode = f.mode.value;
    if (mode === 'link') { if (!/^https?:\/\/\S+$/i.test(f.link.value.trim())) return toast('Link harus diawali https://', 'err'); p.link = f.link.value.trim(); }
    if (mode === 'file') {
      let file = f.file.files[0];
      if (!file) return toast('Pilih file terlebih dahulu.', 'err');
      file = await compressImage(file);
      if (file.size > MAX_UPLOAD) return toast('File lebih dari 10 MB. Unggah ke Google Drive lalu tempel link-nya.', 'err');
      p.fileName = file.name; p.mime = file.type || 'application/octet-stream'; p.data = await readB64(file);
    }
    if (mode === 'none' && !p.ket.trim()) return toast('Isi keterangan pengumuman.', 'err');
    try {
      const r = await busy(f.querySelector('[type=submit]'), () => Api.call('addInfo', p));
      state.dash = r.data; S.set('dash', r.data); renderDosenBody();
      toast('Diterbitkan. Tampil di menu Pengumuman semua mahasiswa.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

function openFotoDosen() {
  const m = modal(`<header class="m-h"><h3>Foto dosen</h3><button class="x" data-close>✕</button></header>
    <div class="m-b foto-box">
      ${avatar(dsk(), fotoDsn(), 160)}
      <b>${esc(dnm())}</b>
      <p class="hint" style="text-align:center">Tampil kecil (24–40 px) di samping nama Anda pada aplikasi mahasiswa. Gunakan foto wajah yang jelas; otomatis dipotong persegi 400×400 px.</p>
      <input type="file" accept="image/*" id="fdIn" hidden>
      <div class="m-actions" style="justify-content:center">
        <button class="btn primary" type="button" id="fdPick">📷 ${fotoDsn() ? 'Ganti foto' : 'Pilih foto'}</button>
        ${fotoDsn() ? '<button class="btn danger" type="button" id="fdDel">Hapus foto</button>' : ''}
      </div>
    </div>`);
  const save = async (data, btn) => {
    try {
      const r = await busy(btn, () => Api.call('setFotoDosen', { token: sesi.token, data }));
      setMeta(r.meta); S.set('dash', state.dash);
      m._close(); document.querySelectorAll('.modal').forEach(x => x._close && x._close());
      renderDosen(); toast(data ? 'Foto dosen diperbarui.' : 'Foto dosen dihapus.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  };
  const inp = m.querySelector('#fdIn');
  m.querySelector('#fdPick').addEventListener('click', e => { e.stopPropagation(); inp.click(); });
  inp.addEventListener('change', async () => { const f = inp.files[0]; if (!f) return; try { await save(await squareJpeg(f, 400), m.querySelector('#fdPick')); } catch (e) { toast('Foto tidak dapat dibaca.', 'err'); } });
  const del = m.querySelector('#fdDel');
  if (del) del.addEventListener('click', e => { e.stopPropagation(); if (confirm('Hapus foto dosen?')) save('', del); });
}

/* ================= FOTO UJIAN SKRIPSI (galeri motivasi) ================= */
// Thumbnail kecil dari Drive (=s160-c persegi, =w400 grid); ukuran penuh hanya saat diperbesar.
const ujianUrl = (f, w, sq) => !f ? '' : /^(https?:|data:)/i.test(f) ? f : 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(f) + (sq ? '=s' + w + '-c' : '=w' + (w || 800));
const ujianImg = (f, w, alt, sq) => `<img src="${esc(ujianUrl(f, w, sq))}" alt="${esc(alt || 'Foto ujian skripsi')}" loading="lazy" decoding="async" data-fid="${esc(f)}" onerror="LBimgErr(this)">`;

async function resizeJpeg(file, max) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  return readB64(await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8)));
}

// items: {nim?, nama, angkatan, foto, fotoUjian, ket, tgl, saya?, hide?}
const UG_STRIP = 12, UG_PAGE = 24;
const EYE_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.6 3.6M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M2 2l20 20"/></svg>';
const byNewest = (a, b) => (b.tgl || '').localeCompare(a.tgl || '') || a.nama.localeCompare(b.nama, 'id');
function ugMotiv(items, admin) {
  return admin ? 'Foto yang tampil juga terlihat oleh semua mahasiswa bimbingan di menu Sebaran.'
    : items.some(x => x.saya) ? 'Terima kasih sudah berbagi. Semoga menjadi semangat bagi teman-teman.'
    : 'Teman-temanmu sudah berhasil. Satu langkah lagi, kamu pasti menyusul!';
}
// Baris ringkas: maksimal 12 foto terbaru (teman seangkatan didahulukan), tinggi tetap.
function ujianStrip(items, admin, myAng) {
  const top = [...items].sort((a, b) => (myAng ? (b.angkatan === myAng) - (a.angkatan === myAng) : 0) || byNewest(a, b)).slice(0, UG_STRIP);
  ui.gal = top;
  const more = items.length - top.length;
  return `<section class="card ujian-gal">
    <div class="sec-h"><h3>🎓 Sudah ujian skripsi <span class="cnt0">${items.length}</span></h3>
      ${items.length ? `<button type="button" class="btn sm" data-act="galopen">Lihat semua (${items.length})</button>` : ''}</div>
    <p class="hint">${ugMotiv(items, admin)}</p>
    ${items.length ? `<div class="us-row" role="list">${top.map((x, i) => `<button type="button" role="listitem" class="us${x.hide ? ' off' : ''}" data-act="ujianview" data-i="${i}" title="${esc(titleCase(x.nama))}${x.tgl ? ' · ' + esc(fmtTgl(x.tgl)) : ''}">
        <span class="us-ring">${ujianImg(x.fotoUjian, 160, 'Foto ujian ' + x.nama, true)}</span>
        <span class="us-n">${x.saya ? 'Anda' : esc(titleCase(firstName(x.nama)))}</span><small>${x.hide ? 'Disembunyikan' : 'Angk. ' + esc(x.angkatan)}</small></button>`).join('')}
      ${more > 0 ? `<button type="button" class="us us-more" data-act="galopen"><span class="us-ring">+${more}</span><span class="us-n">Lihat semua</span><small>${items.length} foto</small></button>` : ''}</div>`
      : '<p class="none" style="padding:14px 0 4px">Belum ada foto ujian skripsi.</p>'}
  </section>`;
}
// Halaman galeri lengkap: filter angkatan, cari nama, urutan, muat 24 per halaman.
function galeriHtml(items, admin) {
  const g = ui.gp;
  const angks = [...new Set(items.map(x => x.angkatan))].sort();
  const q = g.q.trim().toLowerCase();
  const list = items.filter(x => (!g.ang || x.angkatan === g.ang) && (!q || x.nama.toLowerCase().includes(q)))
    .sort((a, b) => g.sort === 'lama' ? -byNewest(a, b) : byNewest(a, b));
  ui.gal = list;
  const shown = list.slice(0, g.n);
  const nHide = admin ? items.filter(x => x.hide).length : 0;
  return `<section class="card ujian-gal gp">
    <div class="gp-h"><button type="button" class="btn sm" data-act="galback">← Kembali</button>
      <div><h3>🎓 Galeri ujian skripsi <span class="cnt0">${items.length}</span></h3><p class="hint">${ugMotiv(items, admin)}${nHide ? ` ${nHide} foto disembunyikan dari mahasiswa.` : ''}</p></div></div>
    <div class="gp-f">
      <input type="search" id="gpQ" placeholder="Cari nama mahasiswa" value="${esc(g.q)}" aria-label="Cari nama">
      <select id="gpAng" aria-label="Angkatan"><option value="">Semua angkatan</option>${angks.map(a => `<option value="${esc(a)}"${a === g.ang ? ' selected' : ''}>Angkatan ${esc(a)}</option>`).join('')}</select>
      <select id="gpSort" aria-label="Urutan"><option value="baru">Terbaru</option><option value="lama"${g.sort === 'lama' ? ' selected' : ''}>Terlama</option></select>
    </div>
    ${shown.length ? `<div class="ug-grid">${shown.map((x, i) => `<figure class="ug${x.hide ? ' off' : ''}">
        <button type="button" class="ug-img" data-act="ujianview" data-i="${i}" title="Perbesar">${ujianImg(x.fotoUjian, 400, 'Foto ujian ' + x.nama)}${x.hide ? '<span class="ug-badge">Disembunyikan</span>' : ''}</button>
        <figcaption>${avatar(x.nama, x.foto, 28)}<span><b>${esc(titleCase(x.nama))}${x.saya ? ' <span class="you">Anda</span>' : ''}</b><small>Angkatan ${esc(x.angkatan)}${x.tgl ? ' · ' + esc(fmtTgl(x.tgl)) : ''}</small></span>
        ${admin ? `<button type="button" class="x" data-act="ujianhide" data-nim="${esc(x.nim)}" data-v="${x.hide ? '0' : '1'}" title="${x.hide ? 'Tampilkan lagi ke mahasiswa' : 'Sembunyikan dari mahasiswa'}" aria-label="${x.hide ? 'Tampilkan lagi' : 'Sembunyikan'}">${x.hide ? EYE_ON : EYE_OFF}</button><button type="button" class="x" data-act="ujiandel" data-nim="${esc(x.nim)}" title="Hapus foto">🗑</button>` : ''}</figcaption>
        ${x.ket ? `<p class="ug-ket">${esc(x.ket)}</p>` : ''}
      </figure>`).join('')}</div>` : '<p class="none" style="padding:18px">Tidak ada foto yang sesuai pencarian.</p>'}
    <div class="gp-foot"><span class="muted">Menampilkan ${shown.length} dari ${list.length} foto</span>
      ${list.length > g.n ? `<button type="button" class="btn" data-act="galmore">Muat ${Math.min(UG_PAGE, list.length - g.n)} foto lagi</button>` : ''}</div>
  </section>`;
}
const ugItem = s => ({ nim: s.nim, nama: s.nama, angkatan: s.angkatan, foto: s.foto, fotoUjian: s.fotoUjian, ket: s.fotoUjianKet, tgl: (s.progres.T17 || {}).tgl, hide: !!s.fotoUjianHide });
function galRender() {
  const y = window.scrollY;
  if (sesi && sesi.role === 'dosen') renderDosenBody(); else renderMhs();
  window.scrollTo(0, y);
}
function galOpen(on) {
  ui.gp = on ? { q: '', ang: '', sort: 'baru', n: UG_PAGE } : null;
  if (sesi && sesi.role === 'dosen') renderDosenBody(); else renderMhs();
  window.scrollTo(0, 0);
}

function ujianView(i) {
  const x = (ui.gal || [])[i]; if (!x) return;
  const admin = sesi && sesi.role === 'dosen';
  modal(`<header class="m-h"><div class="prof" style="gap:10px">${avatar(x.nama, x.foto, 40)}<div><h3>${esc(titleCase(x.nama))}</h3><p class="muted">Ujian skripsi${x.tgl ? ' · ' + esc(fmtTgl(x.tgl)) : ''}</p></div></div><button class="x" data-close>✕</button></header>
    <div class="m-b"><div class="ug-big">${ujianImg(x.fotoUjian, 1600)}</div>
      ${x.ket ? `<p>${esc(x.ket)}</p>` : ''}
      ${x.hide ? '<p class="hint">Foto ini sedang disembunyikan dari mahasiswa.</p>' : ''}
      ${admin ? `<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-act="ujianhide" data-nim="${esc(x.nim)}" data-v="${x.hide ? '0' : '1'}">${x.hide ? EYE_ON + ' Tampilkan lagi' : EYE_OFF + ' Sembunyikan dari mahasiswa'}</button><button type="button" class="btn danger sm" data-act="ujiandel" data-nim="${esc(x.nim)}">🗑 Hapus foto ini</button></div>` : ''}
    </div>`);
}

// Mahasiswa: unggah/ganti/hapus foto ujian (setelah tahap Ujian Skripsi selesai)
// Mahasiswa menulis catatan revisi sendiri pada suatu tahap (dapat dibaca dosen).
function openMNote(code) {
  const s = STAGES.find(x => x.c === code); if (!s) return;
  const m = modal(`<header class="m-h"><h3>✍️ Catatan revisi</h3><button class="x" data-close>✕</button></header>
    <form class="m-b form" id="fMNote">
      <p class="muted" style="margin:0">Tahap ${STAGES.indexOf(s) + 1}: <b style="color:var(--ink)">${esc(s.n)}</b></p>
      <p class="hint">Catat hal yang dibahas saat bimbingan atau bagian yang sudah Anda revisi. Catatan ini <b>dapat dibaca dosen pembimbing</b>, tetapi tidak terlihat oleh teman-teman.</p>
      <textarea name="teks" rows="5" maxlength="1500" required placeholder="mis. Bimbingan 12 Des: rumusan masalah diringkas menjadi dua, latar belakang ditambah data observasi."></textarea>
      <div class="m-actions"><button type="submit" class="btn primary">Simpan catatan</button><button type="button" class="btn ghost" data-close>Batal</button></div>
    </form>`);
  const f = m.querySelector('#fMNote');
  setTimeout(() => f.teks.focus(), 50);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const teks = f.teks.value.trim();
    if (teks.length < 2) return toast('Catatan masih kosong.', 'err');
    try {
      const r = await busy(f.querySelector('[type=submit]'), () => Api.call('addCatatan', { token: sesi.token, tahap: code, teks }));
      state.me.catatan = (state.me.catatan || []).concat([r.item]);
      cacheMe(); m._close(); safeRerenderMhs();
      toast('Catatan revisi tersimpan dan dapat dibaca dosen.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

function openFotoUjian() {
  const p = state.me.profil;
  const m = modal(`<header class="m-h"><h3>📸 Foto ujian skripsi</h3><button class="x" data-close>✕</button></header>
    <div class="m-b">
      <p class="hint">Unggah foto kegiatan ujian atau bukti telah selesai ujian. Foto ini <b>dapat dilihat semua mahasiswa bimbingan</b> di menu Sebaran untuk menyemangati teman-teman.</p>
      <div class="ug-big ug-prev">${p.fotoUjian ? ujianImg(p.fotoUjian, 1200) : '<span class="hint">Belum ada foto</span>'}</div>
      <input type="file" accept="image/*" id="fuIn" hidden>
      <label>Keterangan <span class="muted" style="font-weight:400">(opsional)</span><input type="text" id="fuKet" maxlength="200" value="${esc(p.fotoUjianKet || '')}" placeholder="mis. Alhamdulillah, ujian skripsi selesai!"></label>
      <div class="m-actions">
        <button type="button" class="btn primary" id="fuPick">📷 ${p.fotoUjian ? 'Ganti foto' : 'Pilih foto'}</button>
        ${p.fotoUjian ? '<button type="button" class="btn danger" id="fuDel">Hapus</button>' : ''}
      </div>
    </div>`);
  const save = async (data, btn) => {
    try {
      const r = await busy(btn, () => Api.call('setFotoUjian', { token: sesi.token, data, ket: m.querySelector('#fuKet').value }));
      p.fotoUjian = r.fotoUjian; p.fotoUjianKet = r.fotoUjianKet;
      (state.me.sebaran || []).forEach(x => { if (x.saya) { x.fotoUjian = r.fotoUjian; x.fotoUjianKet = r.fotoUjianKet; } });
      cacheMe(); m._close(); safeRerenderMhs();
      if (data) { snd('done'); toast('🎓 Foto ujian dibagikan. Teman-teman bisa melihatnya di menu Sebaran.', 'ok', { label: 'Lihat', fn: () => { ui.mtab = 'seb'; S.set('mtab', 'seb'); renderMhs(); window.scrollTo(0, 0); } }); }
      else toast('Foto ujian dihapus.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  };
  const inp = m.querySelector('#fuIn');
  m.querySelector('#fuPick').addEventListener('click', e => { e.stopPropagation(); inp.click(); });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('Pilih file gambar.', 'err');
    try { await save(await resizeJpeg(f, 1280), m.querySelector('#fuPick')); } catch (e) { toast('Foto tidak dapat dibaca.', 'err'); }
  });
  const del = m.querySelector('#fuDel');
  if (del) del.addEventListener('click', e => { e.stopPropagation(); if (confirm('Hapus foto ujian?')) save('', del); });
}

/* ================= NOTIFIKASI MAHASISWA ================= */
const seenKey = () => 'seen_' + (sesi && sesi.nim);
// Catatan dari dosen (revisi) vs catatan revisi yang ditulis mahasiswa sendiri (oleh: 'mhs').
const byDsn = c => c.oleh !== 'mhs', byMhs = c => c.oleh === 'mhs';
const openRevisi = () => ((state.me && state.me.catatan) || []).filter(c => byDsn(c) && c.status !== 'selesai');
const unreadRevisi = () => { const seen = new Set(S.get(seenKey(), [])); return openRevisi().filter(c => !seen.has(c.id)); };

function updateBell() {
  const n = unreadRevisi().length + unreadInfo().length;
  const b = $('#bellN');
  if (b) { b.textContent = n; b.hidden = !n; }
  try { if (navigator.setAppBadge) { n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch (e) { }
}

// Dipanggil setiap data mahasiswa diperbarui: beri tahu jika ada revisi baru dari dosen.
function checkNewRevisi(first) {
  const key = 'notified_' + sesi.nim;
  const done = new Set(S.get(key, []));
  const baru = unreadRevisi().filter(c => !done.has(c.id));
  updateBell();
  // pengumuman/unduhan baru dari dosen
  const kI = 'notifiedInfo_' + sesi.nim, dI = new Set(S.get(kI, []));
  const infoBaru = unreadInfo().filter(x => !dI.has(x.id));
  if (infoBaru.length) {
    infoBaru.forEach(x => dI.add(x.id)); S.set(kI, [...dI]);
    if (!first || !baru.length) {
      snd('notif');
      toast('📢 ' + (infoBaru.length > 1 ? infoBaru.length + ' pengumuman/unduhan baru dari dosen' : infoBaru[0].jenis + ' baru: ' + infoBaru[0].judul), 'warn',
        { label: 'Lihat', fn: () => { ui.mtab = 'info'; S.set('mtab', 'info'); renderMhs(); window.scrollTo(0, 0); } });
    }
  }
  if (!baru.length) return;
  baru.forEach(c => done.add(c.id));
  S.set(key, [...done]);
  snd('notif');
  const c0 = baru[0];
  const where = c0.tahap ? ' · ' + tahapNama(c0.tahap) : '';
  toast('🔔 ' + (baru.length > 1 ? baru.length + ' revisi baru dari dosen' : 'Revisi baru dari dosen' + where), 'warn',
    { label: baru.length > 1 ? 'Lihat' : 'Buka tahap', fn: () => baru.length > 1 ? openNotif() : goToStage(c0.tahap || '') });
  // Notifikasi sistem (HP/laptop) jika diizinkan & aplikasi sedang tidak dilihat.
  if (!first && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    const body = baru.map(c => (c.tahap ? tahapNama(c.tahap) + ': ' : '') + c.teks).join('\n').slice(0, 180);
    const opt = { body, icon: ICON, badge: ICON, tag: 'revisi', data: { tahap: c0.tahap } };
    (navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => r.showNotification('Revisi dari ' + dsk(), opt)) : Promise.reject())
      .catch(() => { try { new Notification('Revisi dari ' + dsk(), opt); } catch (e) { } });
  }
}

function openNotif() {
  const p = state.me.profil;
  const nx = STAGES.findIndex(s => !(p.progres[s.c] || {}).ok);
  const seen = new Set(S.get(seenKey(), []));
  const list = openRevisi().sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  const canAsk = 'Notification' in window && Notification.permission === 'default' && !DEMO;
  const m = modal(`<header class="m-h"><h3>🔔 Notifikasi</h3><button class="x" data-close>✕</button></header>
    <div class="m-b" style="gap:10px">
      ${nx >= 0 ? `<button type="button" class="nf next" data-go="${STAGES[nx].c}"><span class="nf-ic">➡️</span><span><b>Lanjutkan ke tahap berikutnya</b><small>${nx + 1}. ${esc(STAGES[nx].n)}</small></span><span class="go">Buka</span></button>`
        : '<div class="nf next"><span class="nf-ic">🎉</span><span><b>Semua tahap selesai</b></span></div>'}
      ${(state.me.info || []).length ? `<h4>Pengumuman &amp; unduhan</h4>${(state.me.info || []).slice(0, 5).map(x => `<button type="button" class="nf ${unreadInfo().some(u => u.id === x.id) ? 'new' : ''}" data-info="${esc(x.id)}"><span class="nf-ic">📢</span><span><b>${esc(x.jenis)} ${unreadInfo().some(u => u.id === x.id) ? '<span class="newb">BARU</span>' : ''}</b><small>${esc(x.judul)}</small><small class="muted">${esc(fmtTgl(x.tanggal))}</small></span><span class="go">Lihat</span></button>`).join('')}` : ''}
      <h4>Revisi dari dosen ${list.length ? `<span class="cnt0">${list.length}</span>` : ''}</h4>
      ${list.length ? list.map(c => `<button type="button" class="nf ${seen.has(c.id) ? '' : 'new'}" data-go="${esc(c.tahap || '')}">
          <span class="nf-ic">📝</span><span><b>${esc(tahapNama(c.tahap))} ${seen.has(c.id) ? '' : '<span class="newb">BARU</span>'}</b><small>${esc(c.teks)}</small><small class="muted">${esc(fmtTgl(c.tanggal))}</small></span><span class="go">Lihat</span></button>`).join('')
        : '<p class="hint">Tidak ada revisi yang tertunda. 👍</p>'}
      ${canAsk ? '<button type="button" class="btn ghost sm" id="askNotif" style="justify-self:start">🔔 Izinkan notifikasi di perangkat ini</button>' : ''}
    </div>`);
  S.set(seenKey(), [...new Set([...seen, ...list.map(c => c.id)])]);
  markInfoSeen((state.me.info || []).map(x => x.id));
  m.querySelectorAll('[data-info]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); m._close(); ui.mtab = 'info'; S.set('mtab', 'info'); renderMhs(); const el = document.getElementById('info-' + b.dataset.info); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2200); } }));
  m.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); m._close(); goToStage(b.dataset.go); }));
  const ask = m.querySelector('#askNotif');
  if (ask) ask.addEventListener('click', e => {
    e.stopPropagation();
    Notification.requestPermission().then(r => { toast(r === 'granted' ? 'Notifikasi diaktifkan.' : 'Notifikasi tidak diizinkan.', r === 'granted' ? 'ok' : ''); ask.remove(); });
  });
}

// Periksa data terbaru secara berkala selama aplikasi mahasiswa terbuka.
async function refreshMe(silent) {
  try {
    const r = await Api.call('me', { token: sesi.token });
    const fresh = applyQueue(r.data);
    const changed = JSON.stringify(fresh) !== JSON.stringify(state.me);
    state.me = fresh; setMeta(fresh.meta); cacheMe();
    if (changed) safeRerenderMhs();
    checkNewRevisi(false);
  } catch (e) {
    if (e.sesi) return logout(e.message);
    if (!silent) throw e;
  }
}
setInterval(() => { if (sesi && sesi.role === 'mhs' && state.me && !document.hidden && navigator.onLine) refreshMe(true); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && sesi && sesi.role === 'mhs' && state.me) refreshMe(true); });

/* ================= MAHASISWA ================= */
function cacheMe() { if (sesi && state.me) S.set('me_' + sesi.nim, state.me); }

function applyQueue(data) {
  Q.list().forEach(it => {
    if (it.action === 'saveStage' && data.profil.progres) {
      const d = it.data;
      data.profil.progres[d.code] = { ok: d.ok, tgl: d.tgl, cat: d.cat, x: d.x };
    }
    if (it.action === 'setCatatan' && data.catatan) {
      const c = data.catatan.find(x => x.id === it.data.id);
      if (c) { c.status = it.data.selesai ? 'selesai' : 'baru'; c.tglSelesai = it.data.selesai ? today() : ''; }
    }
  });
  return data;
}

async function openMhs() {
  const cached = S.get('me_' + sesi.nim);
  if (cached) { state.me = cached; setMeta(cached.meta); renderMhs(); }
  else app.innerHTML = '<div class="boot"><span class="spin lg"></span></div>';
  Q.flush();
  if (cached) checkNewRevisi(true);
  try {
    await refreshMe(false);
  } catch (e) {
    if (e.sesi) return logout(e.message);
    if (!cached) app.innerHTML = `<div class="auth"><div class="card"><p>${esc(e.message)}</p><button class="btn primary" style="margin-top:12px" data-act="reload">Coba lagi</button></div></div>`;
    else if (e.net) toast('Mode offline — menampilkan data terakhir.', '');
  }
}

function safeRerenderMhs() {
  const a = document.activeElement;
  if (a && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName) && app.contains(a)) {
    a.addEventListener('blur', () => setTimeout(safeRerenderMhs, 50), { once: true });
    return;
  }
  const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
}

function faseRuns() {
  const runs = [];
  STAGES.forEach(s => { const l = runs[runs.length - 1]; if (l && l.f === s.f) l.n++; else runs.push({ f: s.f, n: 1 }); });
  return runs;
}

function matrixHtml(rows, click) {
  const body = rows.map(r => `<tr ${click ? `data-act="detail" data-nim="${esc(r.nim)}"` : ''} class="${r.saya ? 'me' : ''}">
    <td class="mx-n"><div class="mx-who">${avatar(r.nama, r.foto, 30)}<div><b class="${r.macet ? 'red' : ''}">${esc(r.nama)}${r.saya ? ' <span class="you">Anda</span>' : ''}</b><small>${r.sub}</small></div></div></td>
    ${STAGES.map((st, i) => {
      const ok = r.done[i], nx = r.next === i;
      const tip = (i + 1) + '. ' + st.n + (r.tgl ? ' — ' + (ok ? fmtTgl(r.tgl[i]) : (nx ? 'tahap berikutnya' : 'belum')) : (ok ? ' — selesai' : (nx ? ' — tahap berikutnya' : '')));
      return `<td><span class="cell ${ok ? 'on f' + st.f : ''} ${nx ? 'nx' : ''}" title="${esc(tip)}"></span></td>`;
    }).join('')}
    <td class="mx-p"><b>${r.pct}%</b></td></tr>`).join('');
  return `<div class="mx-legend"><span><i class="cell on fA"></i>Proposal</span><span><i class="cell on fB"></i>Penelitian</span><span><i class="cell on fC"></i>Ujian</span>${STAGES.some(s => s.f === 'D') ? '<span><i class="cell on fD"></i>Penyelesaian</span>' : ''}<span><i class="cell nx"></i>Tahap berikutnya</span><span><i class="cell"></i>Belum</span>${click ? '<span class="red">Nama merah = macet</span>' : ''}</div>
    <div class="mx-wrap"><table class="mx ${click ? 'clickable' : ''}"><thead>
      <tr class="grp"><th class="mx-n"></th>${faseRuns().map(r => `<th colspan="${r.n}" class="g${r.f}">${FASE_SHORT[r.f]}</th>`).join('')}<th></th></tr>
      <tr><th class="mx-n">Mahasiswa</th>${STAGES.map((st, i) => `<th title="${esc(st.n)}">${i + 1}</th>`).join('')}<th>%</th></tr>
    </thead><tbody>${body}</tbody></table></div>
    <p class="hint mx-key">${STAGES.map((st, i) => '<b>' + (i + 1) + '</b> ' + esc(st.n)).join(' · ')}</p>`;
}

function mhsTabs(t, d) {
  const rev = (d.catatan || []).filter(c => byDsn(c) && c.status !== 'selesai').length;
  const tab = (k, l, n) => `<button type="button" data-act="mtab" data-v="${k}" class="${t === k ? 'on' : ''}">${l}${n ? `<span class="bub">${n}</span>` : ''}</button>`;
  return `<nav class="mtabs">${tab('log', '📋 Logbook', rev)}${tab('lamp', '📎 Lampiran', (d.lampiran || []).length)}${tab('seb', '📊 Sebaran')}</nav>`;
}

function mhsHero(d) {
  const p = d.profil;
  const dv = derive(p, (d.meta || {}).batasMacet);
  const lain = p.peran === 'Pembimbing 1' ? 'Pembimbing 2' : 'Pembimbing 1';
  const rev = openRevisi().length;
  const nxi = dv.next ? STAGES.indexOf(dv.next) : -1;
  const faseNow = dv.next ? FASE_SHORT[dv.next.f] : 'Selesai';
  return `<section class="mhero">
    <div class="card idc">
      <div class="idc-txt">
        <p class="eyebrow-soft">Logbook bimbingan skripsi</p>
        <h1 class="disp">${esc(titleCase(p.nama))}</h1>
        <p class="muted">${esc(p.nim)} · Angkatan ${esc(p.angkatan)}${p.konsentrasi ? ' · ' + esc(titleCase(p.konsentrasi)) : ''}</p>
        <p class="live"><i class="sd ${dv.next ? 's-akt' : 's-done'}"></i>${dv.next ? 'Tahap sekarang: <b>' + esc(dv.next.n) + '</b>' : 'Semua tahap selesai'}</p>
        <p class="judul">${esc(p.judul || 'Judul belum diisi')}</p>
        <div class="chips">${dosenChip(p.peran)}${p.pembimbingLain ? `<span class="chip">${lain}: ${esc(p.pembimbingLain)}</span>` : ''}</div>
        <div class="idc-act">
          ${dv.next ? `<button type="button" class="btn primary pill" data-act="gonext">${ic('spark', 18)} Lanjutkan tahap ${nxi + 1}</button>` : ''}
          <button type="button" class="btn ghost pill" data-act="profil">${ic('edit', 17)} Ubah profil</button>
        </div>
      </div>
      <button type="button" class="idc-photo av-btn" data-act="foto" title="Ubah foto profil">${avatar(p.nama, p.foto, 168)}<span class="cam">📷</span></button>
    </div>
    <div class="card gcard">
      <div class="gh"><span class="kic sm">${ic('cap', 18)}</span><b>Perjalanan menuju wisuda</b></div>
      ${gauge(dv.pct, dv.pct + '<small>%</small>', 'Tahap ' + dv.n + ' dari ' + TOTAL, `<span>0</span><span class="gf">Fase: ${esc(faseNow)}</span><span>${TOTAL}</span>`)}
    </div>
  </section>
  <section class="kpis">
    ${statCard('check', dv.n + '<small>/' + TOTAL + '</small>', 'Tahap selesai', dv.lastTgl ? 'terakhir ' + fmtTgl(dv.lastTgl) : 'belum ada', 'blue')}
    ${statCard('note', rev, 'Revisi menunggu', rev ? 'ketuk untuk melihat' : 'tidak ada', rev ? 'amber' : 'green', 'data-act="notif"')}
    ${statCard('clip', (d.lampiran || []).length, 'Lampiran terkirim', 'dokumen & link', 'violet', 'data-act="nav" data-v="lamp"')}
    ${statCard('clock', dv.pernah ? (dv.d === 0 ? 'Hari ini' : dv.d + ' hr') : '—', 'Update terakhir', dv.macet ? 'sudah lama, ayo lanjut' : 'aktivitas logbook', dv.macet ? 'red' : 'teal')}
  </section>
  ${rev ? `<a class="rev-alert" href="#catRevisi">${ic('bell', 18)} Ada <b>${rev}</b> catatan revisi dari dosen yang belum diselesaikan</a>` : ''}`;
}

function renderMhs() {
  const d = state.me, p = d.profil;
  const dv = derive(p, (d.meta || {}).batasMacet);
  const lain = p.peran === 'Pembimbing 1' ? 'Pembimbing 2' : 'Pembimbing 1';
  const t = ui.mtab || 'log';
  let body = '';
  if (t === 'log') {
    body = `${installCard('app')}${p.menunggu ? pendingBox() : ''}${mhsHero(d)}
    ${infoStrip(d)}
    ${(p.progres.T17 || {}).ok && !p.fotoUjian ? `<button type="button" class="info-strip fu-strip" data-act="fotoujian"><span class="kic sm">🎓</span><span class="is-t"><b>Selamat, ujian skripsi selesai!</b><small>Unggah foto ujian Anda agar teman-teman termotivasi.</small></span><span class="go">Unggah</span></button>` : ''}
    ${catatanSection(d)}
    ${!p.konsentrasi ? `<section class="card alert"><h3>Lengkapi konsentrasi</h3>
      <div class="srow"><select id="selKons" style="flex:1;min-width:200px">${konsOptions('')}</select><button class="btn primary sm" data-act="savekons">Simpan</button></div></section>` : ''}
    ${['A', 'B', 'C', 'D'].map(f => faseSection(f, p, d.catatan || [])).join('')}`;
  } else if (t === 'info') {
    body = infoPage(d);
  } else if (t === 'lamp') {
    body = lampiranSection(d);
  } else {
    body = sebaranMhs(d);
  }
  app.innerHTML = `${topbar('mhs')}<main class="wrap ${t === 'seb' ? 'wide' : 'mid'}">${body}</main>`;
  updateSync(); updateBell();
  if (t === 'info' && unreadInfo().length) { markInfoSeen(unreadInfo().map(x => x.id)); const nb = $('.rail [data-v=info] .nb'); if (nb) nb.remove(); }
}

// Sebaran progres teman bimbingan (versi mahasiswa): hanya tahap, tanpa detail & tidak bisa diklik.
function sebaranMhs(d) {
  if (d.profil && d.profil.menunggu) return pendingBox();
  const all = d.sebaran || [];
  const me = all.find(x => x.saya);
  const angks = [...new Set(all.map(x => x.angkatan))].sort();
  const ang = ui.sang != null ? ui.sang : (me ? me.angkatan : '');
  const rows = all.filter(x => !ang || x.angkatan === ang).map(x => {
    const done = String(x.done || '').split('').map(c => c === '1');
    const n = done.filter(Boolean).length;
    const nx = done.indexOf(false);
    return { nama: x.nama, foto: x.foto, saya: x.saya, done, next: nx, pct: Math.round(n / TOTAL * 100), n, sub: 'Angkatan ' + esc(x.angkatan) + ' · ' + n + '/' + TOTAL + ' tahap' };
  }).sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama, 'id'));
  const avg = rows.length ? Math.round(rows.reduce((t, r) => t + r.pct, 0) / rows.length) : 0;
  const fase = k => rows.filter(r => k === 'S' ? r.next < 0 : (r.next >= 0 && STAGES[r.next].f === k && r.n > 0)).length;
  const gal = all.filter(x => x.fotoUjian).map(x => ({ nama: x.nama, angkatan: x.angkatan, foto: x.foto, fotoUjian: x.fotoUjian, ket: x.fotoUjianKet, tgl: x.tglUjian, saya: x.saya }))
    .sort((a, b) => (b.tgl || '').localeCompare(a.tgl || ''));
  if (ui.gp) return galeriHtml(gal, false);
  return `${ujianStrip(gal, false, me && me.angkatan)}<section class="card">
      <div class="sec-h"><h3>📊 Sebaran progres mahasiswa bimbingan</h3>
        <select id="sAng" style="width:auto;min-height:36px;padding:6px 10px">${'<option value="">Semua angkatan</option>' + angks.map(a => `<option value="${esc(a)}" ${a === ang ? 'selected' : ''}>Angkatan ${esc(a)} (20${esc(a)})</option>`).join('')}</select></div>
      <p class="hint">Progres tahapan teman satu dosen pembimbing (${esc(dsk())}). Hanya menampilkan tahap yang sudah dilalui; detail tiap mahasiswa tidak ditampilkan.</p>
      <div class="mini-stats"><span><b>${rows.length}</b> mahasiswa</span><span>rata-rata <b>${avg}%</b></span><span><b>${fase('A')}</b> proposal</span><span><b>${fase('B')}</b> penelitian</span><span><b>${fase('C')}</b> ujian</span>${STAGES.some(s => s.f === 'D') ? `<span><b>${fase('D')}</b> penyelesaian</span>` : ''}<span><b>${fase('S')}</b> selesai</span></div>
    </section>
    <section class="card tbl-wrap">${rows.length ? matrixHtml(rows, false) : '<div class="none">Belum ada data.</div>'}</section>`;
}

function catatanSection(d) {
  const cats = (d.catatan || []).filter(byDsn);
  if (!cats.length) return '';
  const open = cats.filter(c => c.status !== 'selesai').sort((a, b) => b.tanggal > a.tanggal ? 1 : -1);
  const done = cats.filter(c => c.status === 'selesai');
  const item = c => `<li class="${c.status === 'selesai' ? 'done' : ''}">
    <div class="cat-h"><span class="cat-t">${esc(tahapNama(c.tahap))}</span><small>${esc(fmtTgl(c.tanggal))}</small></div>
    <p>${esc(c.teks)}</p>
    <label class="cat-ok"><input type="checkbox" data-catid="${esc(c.id)}" ${c.status === 'selesai' ? 'checked' : ''}> Sudah saya revisi${c.status === 'selesai' && c.tglSelesai ? ' (' + esc(fmtTgl(c.tglSelesai)) + ')' : ''}</label>
  </li>`;
  return `<section class="card catbox" id="catRevisi">
    <div class="sec-h"><h3>📝 Catatan Revisi dari Dosen</h3>${open.length ? `<span class="rev">${open.length} belum</span>` : '<span class="okb">✓ semua selesai</span>'}</div>
    <ul class="cat-list">${open.map(item).join('') || '<li class="empty">Tidak ada revisi yang tertunda. 👍</li>'}</ul>
    ${done.length ? `<details class="cat-done"><summary>Riwayat revisi selesai (${done.length})</summary><ul class="cat-list">${done.map(item).join('')}</ul></details>` : ''}
  </section>`;
}

function faseSection(f, p, cats) {
  const list = STAGES.filter(s => s.f === f);
  if (!list.length) return '';
  const done = list.filter(s => p.progres[s.c] && p.progres[s.c].ok).length;
  const nextIdx = STAGES.findIndex(s => !(p.progres[s.c] && p.progres[s.c].ok));
  return `<section class="card fase f${f}"><header><h3>${FASE[f]}</h3><span class="cnt">${done}/${list.length}</span></header>
    <ol class="stages">${list.map(s => {
      const i = STAGES.indexOf(s), v = p.progres[s.c] || {};
      const st = v.ok ? 'done' : (i === nextIdx ? 'next' : 'locked');
      return stageItem(s, v, (cats || []).filter(c => c.tahap === s.c), st);
    }).join('')}</ol></section>`;
}

// Tahap: done (selesai) | next (tahap sekarang) | locked (terkunci, belum memenuhi urutan)
function stageItem(s, v, cs, st) {
  const idx = STAGES.indexOf(s) + 1;
  const dc = (cs || []).filter(c => byDsn(c) && c.status !== 'selesai');
  const mn = (cs || []).filter(byMhs).sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''));
  let extra = '';
  if (s.x === 'link' && st !== 'locked') {
    // Link diatur dosen: mahasiswa hanya bisa membuka, tidak bisa mengubah.
    const url = safeUrl(((state.meta || {}).links || {})[s.c]);
    extra = url ? `<a class="form-link" href="${esc(url)}" target="_blank" rel="noopener"><span>🔗</span><span><b>${esc(s.xl)}</b><small>${esc(url)}</small></span><span class="go">Buka ↗</span></a>`
      : `<p class="form-link none-link">🔗 Link pendaftaran belum ditambahkan oleh dosen.</p>`;
  }
  if (s.x === 'persen' && st !== 'locked') extra = `<input data-k="x" type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="${esc(s.xl)}" value="${esc(v.x || '')}">`;
  return `<li class="stage ${st}" data-c="${s.c}" id="st-${s.c}">
    <label class="chk" title="${st === 'locked' ? 'Terkunci — selesaikan tahap sebelumnya' : esc(s.n)}"><input type="checkbox" data-k="ok" ${v.ok ? 'checked' : ''} aria-label="${esc(s.n)}"><span class="box"></span></label>
    <div class="sbody">
      <div class="stitle"><span class="no">${idx}</span><span>${esc(s.n)}</span>${st === 'next' ? '<span class="now">Tahap sekarang</span>' : ''}${st === 'locked' ? '<span class="lockt">🔒</span>' : ''}</div>
      ${st !== 'locked' ? `<div class="srow"><input type="date" data-k="tgl" value="${esc(v.tgl || '')}" aria-label="Tanggal ${esc(s.n)}">${v.ok ? '<span class="okt">✓ Selesai</span>' : ''}</div>` : ''}
      ${extra}
      ${s.c === 'T17' && st === 'done' ? (state.me.profil.fotoUjian
        ? `<div class="fu-box"><button type="button" class="fu-thumb" data-act="fotoujian">${ujianImg(state.me.profil.fotoUjian, 400)}</button><div><b>📸 Foto ujian sudah dibagikan</b><small>${state.me.profil.fotoUjianHide ? 'Foto ini sedang disembunyikan oleh dosen dan tidak tampil ke teman-teman.' : 'Terlihat oleh teman-teman di menu Sebaran.'}</small><button type="button" class="link-btn" data-act="fotoujian">Ganti / hapus foto</button></div></div>`
        : `<button type="button" class="fu-cta" data-act="fotoujian"><span>📸</span><span><b>Unggah foto ujian skripsi</b><small>Bagikan foto kegiatan atau bukti selesai ujian untuk menyemangati teman-teman.</small></span></button>`) : ''}
      ${s.ct ? `<div class="ctnote"><b>📌 Catatan dosen untuk tahap ini</b>${esc(s.ct)}</div>` : ''}
      ${dc && dc.length ? dc.map(c => `<div class="dnote"><b>📝 Revisi untuk Anda · ${esc(fmtTgl(c.tanggal))}</b>${esc(c.teks)}</div>`).join('') : ''}
      ${st !== 'locked' ? `<div class="mnotes">${mn.map(c => `<div class="mnote"><div class="mnote-h"><b>✍️ Catatan revisi saya · ${esc(fmtTgl(c.tanggal))}</b><button type="button" class="link-btn" data-act="mnotedel" data-id="${esc(c.id)}">Hapus</button></div><p>${esc(c.teks)}</p></div>`).join('')}
        <button type="button" class="mnote-add" data-act="mnote" data-c="${s.c}">+ Tambah catatan revisi</button></div>` : ''}
    </div></li>`;
}

function prog(c) {
  const pr = state.me.profil.progres;
  if (!pr[c]) pr[c] = { ok: false, tgl: '', cat: '', x: '' };
  return pr[c];
}

const timers = {};
function queueStage(c) {
  clearTimeout(timers[c]);
  const p = prog(c);
  state.me.profil.diperbarui = new Date().toISOString();
  cacheMe();
  Q.add({ key: 'st_' + c, ts: Date.now(), action: 'saveStage', data: { code: c, ok: !!p.ok, tgl: p.tgl || '', x: p.x || '' } });
}

/* ---------- efek suara (Web Audio, tanpa file) ---------- */
let AC = null;
function snd(type) {
  if (S.get('mute', false)) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const t = AC.currentTime;
    const P = {
      ok: [[659, 0, 'sine', .2], [988, .09, 'sine', .2], [1319, .18, 'sine', .12]],
      off: [[523, 0, 'sine', .14], [392, .08, 'sine', .12]],
      lock: [[196, 0, 'square', .05], [147, .11, 'square', .05]],
      notif: [[880, 0, 'triangle', .16], [1175, .12, 'triangle', .16]],
      done: [[523, 0, 'sine', .16], [659, .1, 'sine', .16], [784, .2, 'sine', .16], [1047, .3, 'sine', .18]]
    }[type] || [];
    P.forEach(([f, d, w, vol]) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = w; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(vol, t + d + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + (type === 'lock' ? 0.14 : 0.32));
      o.connect(g); g.connect(AC.destination);
      o.start(t + d); o.stop(t + d + 0.36);
    });
  } catch (e) { }
}

function goToStage(c) {
  if ((ui.mtab || 'log') !== 'log') { ui.mtab = 'log'; S.set('mtab', 'log'); renderMhs(); }
  const el = document.getElementById('st-' + c) || document.getElementById('catRevisi');
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 2200);
}

function onStageChange(c, el) {
  const p = prog(c), k = el.dataset.k;
  const i = STAGES.findIndex(s => s.c === c);
  const okAt = j => { const q = state.me.profil.progres[STAGES[j].c]; return !!(q && q.ok); };
  if (k === 'x') { p.x = el.value; queueStage(c); return; }
  const mauCentang = (k === 'ok' && el.checked) || (k === 'tgl' && !p.ok && !!el.value);
  if (k === 'ok' && !el.checked) {
    // batalkan: hanya jika tahap sesudahnya belum dicentang
    const j = STAGES.findIndex((s, n) => n > i && okAt(n));
    if (j >= 0) {
      el.checked = true; snd('lock');
      toast('🔒 Batalkan dulu tahap ' + (j + 1) + '. ' + STAGES[j].n + ' sebelum membatalkan tahap ini.', 'warn', { label: 'Lihat', fn: () => goToStage(STAGES[j].c) });
      return;
    }
    p.ok = false; snd('off'); queueStage(c);
    const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
    return;
  }
  if (mauCentang) {
    // checklist berurutan
    const j = STAGES.findIndex((s, n) => n < i && !okAt(n));
    if (j >= 0) {
      if (k === 'ok') el.checked = false;
      snd('lock');
      toast('🔒 Tahap ini masih terkunci. Selesaikan dulu tahap ' + (j + 1) + '. ' + STAGES[j].n + '.', 'warn', { label: 'Ke tahap ' + (j + 1), fn: () => goToStage(STAGES[j].c) });
      return;
    }
    p.ok = true; p.tgl = (k === 'tgl' ? el.value : p.tgl) || today();
    queueStage(c);
    const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
    const nx = STAGES.findIndex(s => !(state.me.profil.progres[s.c] || {}).ok);
    if (nx < 0) { snd('done'); toast('🎉 Selamat! Semua tahapan bimbingan telah selesai.', 'ok'); }
    else {
      snd('ok');
      toast('✅ Tahap ' + (i + 1) + ' selesai! Berikutnya: ' + (nx + 1) + '. ' + STAGES[nx].n, 'ok', { label: 'Lanjut', fn: () => goToStage(STAGES[nx].c) });
    }
    return;
  }
  if (k === 'tgl' && p.ok) { p.tgl = el.value || p.tgl; queueStage(c); }
}

function onStageInput(c, el) {
  const p = prog(c);
  p[el.dataset.k] = el.value;
  clearTimeout(timers[c]);
  timers[c] = setTimeout(() => queueStage(c), 900);
}

function lampiranSection(d) {
  const list = d.lampiran || [];
  return `<section class="card">
    <div class="sec-h"><h3>Lampiran Dokumen</h3></div>
    <p class="hint">Bisa diisi kapan saja. 🔒 Dokumen hanya dapat dibuka oleh dosen pembimbing.</p>
    <form id="fLamp" class="lamp-form">
      <label>Jenis dokumen<select name="jenis" required><option value="">— pilih —</option>${jenisL().map(j => `<option>${esc(j)}</option>`).join('')}</select></label>
      <div class="seg sm"><label><input type="radio" name="mode" value="file" checked> Unggah file</label><label><input type="radio" name="mode" value="link"> Tempel link</label></div>
      <div class="m-file"><input type="file" name="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip,.rar">
        <small class="muted">Maks. 10 MB. Foto dikompres otomatis. File besar (skripsi lengkap, aplikasi) gunakan link Google Drive.</small></div>
      <div class="m-link" hidden><input type="url" name="link" inputmode="url" placeholder="https://drive.google.com/…"></div>
      <button class="btn primary" type="submit">Kirim lampiran</button>
    </form>
    <ul class="lamp-list">${list.length ? list.map(l => `<li>
      <span class="ic">${l.sumber === 'link' ? '🔗' : '📄'}</span>
      <div><b>${esc(l.jenis)}</b><small>${esc(l.nama)} · ${esc(fmtTgl(l.tanggal))}</small></div>
      <span class="okb">✓ Terkirim</span>
      <button class="x" title="Hapus" data-act="dellamp" data-id="${esc(l.id)}">✕</button></li>`).join('') : '<li class="empty">Belum ada lampiran.</li>'}
    </ul></section>`;
}

function setLampMode(form, mode) {
  form.querySelector('.m-file').hidden = mode !== 'file';
  form.querySelector('.m-link').hidden = mode !== 'link';
  form.querySelector(`input[name=mode][value=${mode}]`).checked = true;
}

function readB64(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

async function compressImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return file; }
}

async function onLamp(form, btn) {
  const jenis = form.jenis.value;
  if (!jenis) return toast('Pilih jenis dokumen.', 'err');
  const mode = form.mode.value;
  const payload = { token: sesi.token, jenis };
  if (mode === 'link') {
    const link = form.link.value.trim();
    if (!/^https?:\/\/\S+$/i.test(link)) return toast('Link harus diawali https://', 'err');
    payload.link = link;
  } else {
    let file = form.file.files[0];
    if (!file) return toast('Pilih file terlebih dahulu.', 'err');
    file = await compressImage(file);
    if (file.size > MAX_UPLOAD) return toast('File lebih dari 10 MB. Unggah ke Google Drive lalu tempel link-nya.', 'err');
    payload.fileName = file.name; payload.mime = file.type || 'application/octet-stream';
    payload.data = await readB64(file);
  }
  const r = await busy(btn, () => Api.call('addLampiran', payload));
  state.me.lampiran = (state.me.lampiran || []).concat([r.item]);
  cacheMe();
  const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
  toast('Lampiran terkirim.', 'ok');
}

function pbKunci(peran) {
  return `<label>Nama ${peran} <span class="muted" style="font-weight:400">🔒 terkunci</span><input type="text" value="${esc(dnm() || dsk())}" disabled></label>`;
}

/* ================= PENGATURAN DOSEN ================= */
async function loadXLSX() {
  if (window.XLSX) return window.XLSX;
  try { await loadScript('vendor/xlsx.full.min.js'); }
  catch (e) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); }
  return window.XLSX;
}

// Pengaturan tahapan: nama, fase, urutan, catatan tetap (berlaku untuk semua mahasiswa), tambah/hapus tahapan.
function tahapPane() {
  return `<div class="m-b pane" data-pane="tahap">
    <div class="info">📌 <b>Catatan tetap</b> berlaku untuk <b>semua mahasiswa</b> dan tampil di setiap tahap (hanya bisa dibaca). Revisi khusus per mahasiswa diberikan lewat detail mahasiswa → tab <i>Catatan revisi</i>. Tahapan bawaan bisa diganti namanya tetapi tidak bisa dihapus; tahapan tambahan (mis. Yudisium, Wisuda) bisa dihapus.</div>
    <ol class="tp-list" id="tpList"></ol>
    <div class="m-actions"><button type="button" class="btn ghost" id="tpAdd">＋ Tambah tahapan</button></div>
    <button type="button" class="btn primary block" id="tpSave">Simpan tahapan</button>
  </div>`;
}

function bindTahap(m) {
  let rows = STAGES.map(s => ({ code: s.c, nama: s.n, fase: s.f, ct: s.ct || '', b: !!s.b }));
  const box = m.querySelector('#tpList');
  const draw = () => {
    box.innerHTML = rows.map((t, i) => `<li data-i="${i}" class="f${t.fase}">
      <div class="tp-row"><span class="no">${i + 1}</span>
        <input class="tp-n" value="${esc(t.nama)}" placeholder="Nama tahapan">
        <select class="tp-f">${['A', 'B', 'C', 'D'].map(f => `<option value="${f}" ${t.fase === f ? 'selected' : ''}>${f} · ${FASE_SHORT[f]}</option>`).join('')}</select>
        <button type="button" class="ib sm" data-mv="-1" title="Naik" ${i ? '' : 'disabled'}>↑</button>
        <button type="button" class="ib sm" data-mv="1" title="Turun" ${i < rows.length - 1 ? '' : 'disabled'}>↓</button>
        ${t.b ? '<span class="ib sm ghostb" title="Tahapan bawaan">🔒</span>' : '<button type="button" class="ib sm del" data-del title="Hapus tahapan">🗑</button>'}
      </div>
      <div class="tp-ct"><textarea class="tp-c" rows="${t.ct ? 2 : 1}" placeholder="📌 Catatan tetap untuk semua mahasiswa (opsional)">${esc(t.ct)}</textarea>
        ${t.ct ? '<button type="button" class="link-btn" data-clr style="color:var(--red)">Hapus catatan</button>' : ''}</div>
    </li>`).join('');
  };
  const sync = () => box.querySelectorAll('li').forEach(li => {
    const t = rows[+li.dataset.i];
    t.nama = li.querySelector('.tp-n').value; t.fase = li.querySelector('.tp-f').value; t.ct = li.querySelector('.tp-c').value;
  });
  draw();
  box.addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return;
    const i = +li.dataset.i, b = e.target.closest('button'); if (!b) return;
    e.stopPropagation(); sync();
    if (b.dataset.mv) { const j = i + Number(b.dataset.mv); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    else if (b.hasAttribute('data-del')) { if (!confirm('Hapus tahapan "' + rows[i].nama + '"?')) return; rows.splice(i, 1); }
    else if (b.hasAttribute('data-clr')) { rows[i].ct = ''; }
    draw();
  });
  box.addEventListener('change', e => { if (e.target.classList.contains('tp-f')) { sync(); draw(); } });
  m.querySelector('#tpAdd').addEventListener('click', e => {
    e.stopPropagation(); sync();
    rows.push({ code: '', nama: '', fase: 'D', ct: '', b: false });
    draw();
    const ins = box.querySelectorAll('.tp-n'); ins[ins.length - 1].focus();
  });
  m.querySelector('#tpSave').addEventListener('click', async e => {
    e.stopPropagation(); sync();
    if (rows.some(t => t.nama.trim().length < 2)) return toast('Nama tahapan tidak boleh kosong.', 'err');
    try {
      const r = await busy(e.currentTarget, () => Api.call('saveTahapan', { token: sesi.token, tahapan: rows.map(t => ({ code: t.code, nama: t.nama.trim(), fase: t.fase, ct: t.ct.trim() })) }));
      state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
      rows = STAGES.map(s => ({ code: s.c, nama: s.n, fase: s.f, ct: s.ct || '', b: !!s.b }));
      draw(); renderDosen();
      toast('Tahapan disimpan. Langsung berlaku di aplikasi mahasiswa.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

function openSettings(tab) {
  const m0 = M(), L = m0.links || {};
  const m = modal(`<header class="m-h"><h3>⚙ Pengaturan</h3><button class="x" data-close>✕</button></header>
    <div class="tabs">
      <button type="button" data-pane="profil">👤 Profil Dosen</button>
      <button type="button" data-pane="link">🔗 Link Pendaftaran</button>
      <button type="button" data-pane="tahap">🧩 Tahapan & Catatan Tetap</button>
      <button type="button" data-pane="impor">📥 Impor Mahasiswa</button>
      <button type="button" data-pane="server">🔗 Bagikan ke Mahasiswa</button>
    </div>
    <form id="fSet" class="m-b form">
      <div class="pane" data-pane="profil">
        <div class="dsn-foto">${avatar(dsk(), fotoDsn(), 64)}<div><b>Foto dosen</b><small>Tampil kecil di samping nama Anda pada aplikasi mahasiswa.</small></div><button type="button" class="btn ghost sm" data-act="fotodsn">📷 ${fotoDsn() ? 'Ganti' : 'Unggah'} foto</button></div>
        <div class="info">Aplikasi ini bisa dipakai <b>dosen lain</b>. Ubah identitas di bawah ini, maka nama dosen pada aplikasi mahasiswa, label peran, dan halaman login ikut berubah. Agar beberapa dosen bisa memakai aplikasi bersamaan dengan data terpisah, setiap dosen memakai salinan database sendiri (lihat panduan).</div>
        <label>Nama lengkap & gelar dosen<input name="namaDosen" type="text" value="${esc(m0.namaDosen || '')}" placeholder="contoh: Safwan Kasma, S.Kom., M.Pd." required></label>
        <div class="row2">
          <label>Nama singkat <span class="muted" style="font-weight:400">(label peran)</span><input name="namaSingkat" type="text" value="${esc(m0.namaSingkat || '')}" placeholder="contoh: Safwan Kasma"></label>
          <label>Instansi / Prodi<input name="instansi" type="text" value="${esc(m0.instansi || '')}" placeholder="Prodi, Fakultas, Universitas"></label>
        </div>
        <label>Nama aplikasi<input name="namaAplikasi" type="text" value="${esc(m0.namaAplikasi || appName())}"></label>
        <label>Daftar konsentrasi <span class="muted" style="font-weight:400">(satu per baris)</span><textarea name="konsentrasi" rows="5">${esc((m0.konsentrasi || []).join('\n'))}</textarea></label>
        <label>Jenis lampiran dokumen <span class="muted" style="font-weight:400">(satu per baris, tampil sebagai pilihan di menu Lampiran mahasiswa)</span><textarea name="jenisLampiran" rows="6">${esc(jenisL().join('\n'))}</textarea></label>
        <label>Batas "macet" (hari tanpa update)<input name="batasMacet" type="number" min="1" max="365" value="${esc(m0.batasMacet || 30)}"></label>
        <div class="row2">
          <label>PIN dosen baru <span class="muted" style="font-weight:400">(kosongkan jika tetap)</span><input name="pinBaru" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label>
          <label>Ulangi PIN baru<input name="pinBaru2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label>
        </div>
      </div>
      <div class="pane" data-pane="link">
        <p class="hint">Link ini tampil pada ceklis semua mahasiswa dan <b>hanya bisa diklik</b>. Mahasiswa tidak bisa mengubahnya. Kosongkan jika belum tersedia.</p>
        <label>6. Mendaftar Seminar Proposal di Prodi<input name="T06" type="url" inputmode="url" placeholder="https://docs.google.com/forms/…" value="${esc(L.T06 || '')}"></label>
        <label>16. Mendaftar Ujian Skripsi di Prodi<input name="T16" type="url" inputmode="url" placeholder="https://docs.google.com/forms/…" value="${esc(L.T16 || '')}"></label>
      </div>
      <button class="btn primary block save-set" type="submit">Simpan pengaturan</button>
    </form>
    ${tahapPane()}
    ${serverPane()}
    <div class="m-b pane" data-pane="impor">
      <div class="steps">
        <div class="step"><b>1</b><div><p>Unduh template, isi data mahasiswa (satu baris = satu mahasiswa).</p>
          <button type="button" class="btn ghost sm" data-act="tpl">⬇ Download template Excel</button></div></div>
        <div class="step"><b>2</b><div><p>Pilih file Excel yang sudah diisi (.xlsx / .xls / .csv). Format daftar bimbingan lama (No, Nama, NIM, Judul, Pembimbing 1/2, nama pembimbing) juga bisa dibaca.</p>
          <input type="file" id="impFile" accept=".xlsx,.xls,.csv"></div></div>
      </div>
      <div id="impPrev"></div>
    </div>`);
  m.classList.add('settings');
  const show = t => {
    m.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.pane === t));
    m.querySelectorAll('.pane').forEach(p => { p.hidden = p.dataset.pane !== t; });
    m.querySelector('#fSet').hidden = t === 'impor' || t === 'tahap' || t === 'server';
  };
  m.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.pane)));
  show(tab || 'profil');

  const f = m.querySelector('#fSet');
  f.addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    if (f.pinBaru.value && !/^\d{4,8}$/.test(f.pinBaru.value)) return toast('PIN dosen harus 4–8 digit angka.', 'err');
    if (f.pinBaru.value !== f.pinBaru2.value) return toast('Ulangan PIN tidak sama.', 'err');
    try {
      const r = await busy(f.querySelector('[type=submit]'), () => Api.call('saveSettings', {
        token: sesi.token, namaDosen: f.namaDosen.value, namaSingkat: f.namaSingkat.value, instansi: f.instansi.value,
        namaAplikasi: f.namaAplikasi.value, konsentrasi: f.konsentrasi.value, jenisLampiran: f.jenisLampiran.value, batasMacet: f.batasMacet.value,
        pinBaru: f.pinBaru.value, T06: f.T06.value, T16: f.T16.value
      }));
      sesi.token = r.token; S.set('sesi', sesi);
      state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
      m._close(); renderDosen();
      toast('Pengaturan disimpan.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });

  bindTahap(m);
  bindServerPane(m);
  m.querySelector('[data-act=tpl]').addEventListener('click', e => { e.stopPropagation(); downloadTemplate(e.currentTarget); });
  m.querySelector('#impFile').addEventListener('change', e => readImport(e.target.files[0], m.querySelector('#impPrev')));
}

const TPL_HEAD = ['NIM', 'Nama', 'Judul Skripsi', 'Peran (Pembimbing 1 / Pembimbing 2)', 'Pembimbing Lain', 'Konsentrasi', 'No HP'];

async function downloadTemplate(btn) {
  try {
    await busy(btn, async () => {
      const X = await loadXLSX();
      const k = M().konsentrasi || [];
      const aoa = [TPL_HEAD,
        ['2304411001', 'Nama Mahasiswa Contoh', 'Rancang Bangun Aplikasi … (judul skripsi)', 'Pembimbing 1', 'Nama Pembimbing 2, S.Kom., M.Kom.', k[0] || '', '081234567890'],
        ['2404411002', 'Nama Mahasiswa Kedua', 'Judul skripsi mahasiswa kedua', 'Pembimbing 2', 'Nama Pembimbing 1, S.Pd., M.Pd.', k[1] || '', '']];
      const ws = X.utils.aoa_to_sheet(aoa);
      for (let r = 1; r < aoa.length; r++) { ['A', 'G'].forEach(c => { const cell = ws[c + (r + 1)]; if (cell) { cell.t = 's'; cell.z = '@'; } }); }
      ws['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 60 }, { wch: 30 }, { wch: 36 }, { wch: 28 }, { wch: 16 }];
      const info = [['PETUNJUK PENGISIAN'], [''],
        ['1. Isi mulai baris ke-2 pada sheet "Data Mahasiswa". Hapus 2 baris contoh.'],
        ['2. NIM wajib (angka). Angkatan diambil otomatis dari 2 digit awal NIM.'],
        ['3. Nama wajib. Kolom lain boleh dikosongkan dan dilengkapi mahasiswa saat login.'],
        ['4. Peran diisi "Pembimbing 1" atau "Pembimbing 2" (peran ' + dsk() + ' bagi mahasiswa tsb).'],
        ['5. Konsentrasi harus sama persis dengan salah satu pilihan di bawah.'],
        ['6. NIM yang sudah terdaftar akan dilewati, kecuali dicentang "perbarui" saat impor.'],
        [''], ['PILIHAN KONSENTRASI:']].concat(k.map(x => [x]));
      const ws2 = X.utils.aoa_to_sheet(info); ws2['!cols'] = [{ wch: 90 }];
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, 'Data Mahasiswa');
      X.utils.book_append_sheet(wb, ws2, 'Petunjuk');
      X.writeFile(wb, 'Template_Impor_Mahasiswa_Bimbingan.xlsx');
    });
  } catch (e) { toast('Gagal membuat template: ' + e.message, 'err'); }
}

function normPeran(v) {
  v = String(v || '').toLowerCase();
  if (/2|dua|ii\b/.test(v)) return 'Pembimbing 2';
  if (/1|satu|\bi\b/.test(v)) return 'Pembimbing 1';
  return '';
}

function parseRows(aoa) {
  const hi = aoa.findIndex(r => r.some(c => /^\s*nim\s*$/i.test(String(c))));
  if (hi < 0) throw new Error('Kolom "NIM" tidak ditemukan pada file.');
  const H = aoa[hi].map(c => String(c).trim());
  const find = re => H.findIndex(h => re.test(h));
  const col = {
    nim: find(/^nim$/i),
    nama: H.findIndex(h => /^nama/i.test(h) && !/pembimbing|dosen/i.test(h)),
    judul: find(/judul/i),
    peran: find(/peran|sebagai/i),
    lain: find(/pembimbing\s*(lain|pendamping)|pembimbing_lain/i),
    kons: find(/konsentrasi|peminatan/i),
    hp: find(/\bhp\b|whatsapp|\bwa\b|telepon|no_hp/i)
  };
  const data = aoa.slice(hi + 1).filter(r => r.some(c => String(c).trim()));
  // Format daftar lama: kolom peran tanpa judul -> cari kolom berisi "Pembimbing 1/2".
  if (col.peran < 0) {
    const w = Math.max(...data.map(r => r.length), H.length);
    for (let c = 0; c < w && col.peran < 0; c++) {
      if (Object.values(col).includes(c)) continue;
      if (data.slice(0, 10).filter(r => /^\s*(pembimbing\s*)?[12]\s*$|^\s*p[12]\s*$/i.test(String(r[c] || ''))).length >= Math.min(3, data.length)) col.peran = c;
    }
  }
  const me = dsk().toLowerCase();
  const kl = M().konsentrasi || [];
  return data.map(r => {
    const g = i => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
    let lain = g(col.lain);
    if (!lain) {
      // ambil nama dosen lain dari kolom tanpa judul (bukan nama dosen ini)
      const used = Object.values(col);
      lain = r.map((c, i) => used.includes(i) ? '' : String(c || '').trim())
        .find(c => c.length > 5 && /[.,]/.test(c) && !c.toLowerCase().includes(me) && !/^pembimbing/i.test(c)) || '';
    }
    const kRaw = g(col.kons);
    const kons = kl.find(k => k.toLowerCase() === kRaw.toLowerCase()) || '';
    return {
      nim: g(col.nim).replace(/\D/g, ''), nama: g(col.nama), judul: g(col.judul).replace(/[”“"]+$/, '').trim(),
      peran: normPeran(g(col.peran)), pembimbingLain: lain, konsentrasi: kons, kRaw, hp: g(col.hp)
    };
  });
}

async function readImport(file, box) {
  if (!file) return;
  box.innerHTML = '<p class="hint"><span class="spin"></span> Membaca file…</p>';
  try {
    const X = await loadXLSX();
    const wb = X.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = parseRows(X.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }));
    const ada = new Set(state.dash.students.map(s => s.nim));
    const seen = new Set();
    rows.forEach(x => {
      x.warn = [];
      if (x.nim.length < 8 || x.nim.length > 15) x.st = 'error', x.warn.push('NIM tidak valid');
      else if (!x.nama) x.st = 'error', x.warn.push('Nama kosong');
      else if (seen.has(x.nim)) x.st = 'ganda', x.warn.push('NIM ganda di file');
      else x.st = ada.has(x.nim) ? 'ada' : 'baru';
      seen.add(x.nim);
      if (!x.peran) { x.peran = 'Pembimbing 1'; if (x.st !== 'error') x.warn.push('Peran kosong → Pembimbing 1'); }
      if (x.kRaw && !x.konsentrasi) x.warn.push('Konsentrasi "' + x.kRaw + '" tidak dikenal');
    });
    renderImport(rows, box);
  } catch (e) {
    box.innerHTML = `<p class="imp-err">⚠ ${esc(e.message)}</p>`;
  }
}

function renderImport(rows, box) {
  const n = k => rows.filter(x => x.st === k).length;
  const LBL = { baru: 'Baru', ada: 'Sudah ada', error: 'Error', ganda: 'Ganda' };
  box.innerHTML = `<div class="imp-sum">
      <span class="pill-s baru">${n('baru')} baru</span><span class="pill-s ada">${n('ada')} sudah terdaftar</span>
      ${n('error') + n('ganda') ? `<span class="pill-s error">${n('error') + n('ganda')} dilewati</span>` : ''}
    </div>
    <div class="imp-tbl"><table><thead><tr><th>Status</th><th>NIM</th><th>Nama</th><th>Peran</th><th>Pembimbing lain</th><th>Konsentrasi</th><th>Judul</th></tr></thead><tbody>
    ${rows.map(x => `<tr class="${x.st}"><td><span class="pill-s ${x.st}">${LBL[x.st]}</span>${x.warn.length ? `<small class="w">${esc(x.warn.join('; '))}</small>` : ''}</td>
      <td class="mono">${esc(x.nim)}</td><td>${esc(x.nama)}</td><td>${x.peran === 'Pembimbing 2' ? 'P2' : 'P1'}</td><td>${esc(x.pembimbingLain)}</td><td>${esc(x.konsentrasi || '—')}</td><td class="jt">${esc(x.judul)}</td></tr>`).join('')}
    </tbody></table></div>
    <label class="tog" style="margin:10px 0"><input type="checkbox" id="impUpd"> Perbarui data mahasiswa yang NIM-nya sudah terdaftar</label>
    <button type="button" class="btn primary block" id="impGo">Impor ${n('baru')} mahasiswa baru</button>`;
  const upd = box.querySelector('#impUpd'), go = box.querySelector('#impGo');
  upd.addEventListener('change', () => { go.textContent = 'Impor ' + n('baru') + ' baru' + (upd.checked ? ' + perbarui ' + n('ada') : ''); });
  go.addEventListener('click', async e => {
    e.stopPropagation();
    const send = rows.filter(x => x.st === 'baru' || (upd.checked && x.st === 'ada'))
      .map(x => ({ nim: x.nim, nama: x.nama, judul: x.judul, peran: x.peran, pembimbingLain: x.pembimbingLain, konsentrasi: x.konsentrasi, hp: x.hp }));
    if (!send.length) return toast('Tidak ada data baru untuk diimpor.', 'err');
    try {
      const r = await busy(go, () => Api.call('importMhs', { token: sesi.token, rows: send, perbarui: upd.checked }));
      state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
      renderDosen();
      const h = r.hasil;
      box.innerHTML = `<div class="imp-ok">✅ Impor selesai: <b>${h.baru}</b> mahasiswa baru, <b>${h.diperbarui}</b> diperbarui, ${h.dilewati} dilewati.
        ${h.gagal.length ? `<br><small>${esc(h.gagal.join('; '))}</small>` : ''}<br><small>Mahasiswa cukup login dengan NIM lalu membuat PIN sendiri.</small></div>`;
      toast('Impor selesai.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

function openProfil() {
  const p = state.me.profil;
  const m = modal(`<header class="m-h"><h3>Ubah profil</h3><button class="x" data-close>✕</button></header>
    <form id="fProfil" class="m-b form">
      <label>Judul skripsi<textarea name="judul" rows="3" required>${esc(p.judul)}</textarea></label>
      <label>Konsentrasi<select name="konsentrasi" required>${konsOptions(p.konsentrasi)}</select></label>
      ${p.peran === 'Pembimbing 1' ? pbKunci('Pembimbing 1') : ''}
      <label>Nama ${p.peran === 'Pembimbing 1' ? 'Pembimbing 2' : 'Pembimbing 1'}<input name="pembimbingLain" type="text" value="${esc(p.pembimbingLain)}"></label>
      ${p.peran === 'Pembimbing 2' ? pbKunci('Pembimbing 2') : ''}
      <label>No. HP/WhatsApp<input name="hp" type="tel" inputmode="tel" value="${esc(p.hp)}"></label>
      <p class="hint">🔒 Nama dan peran ${esc(dsk())} sebagai ${esc(p.peran)} hanya dapat diubah oleh dosen.</p>
      <button class="btn primary block" type="submit">Simpan profil</button>
    </form>`);
  m.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
      const r = await busy(f.querySelector('[type=submit]'), () => Api.call('saveProfile', {
        token: sesi.token, judul: f.judul.value, konsentrasi: f.konsentrasi.value, pembimbingLain: f.pembimbingLain.value, hp: f.hp.value
      }));
      state.me = applyQueue(r.data); setMeta(r.data.meta); cacheMe();
      m._close(); safeRerenderMhs(); toast('Profil disimpan.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

/* ================= DOSEN ================= */
async function openDosen() {
  state.dash = S.get('dash');
  if (state.dash) { setMeta(state.dash.meta); renderDosen(); }
  else app.innerHTML = '<div class="boot"><span class="spin lg"></span></div>';
  await refreshDash();
}

async function refreshDash(btn) {
  try {
    const r = await busy(btn, () => Api.call('dashboard', { token: sesi.token }));
    const changed = ['students', 'lampiran', 'catatan'].some(k => JSON.stringify(r.data[k]) !== JSON.stringify(state.dash && state.dash[k]));
    state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
    if (!$('#dashBody')) renderDosen();
    else { $('#dashTime').textContent = 'Data per ' + fmtWaktu(r.data.t); if (changed) renderDosenBody(); }
    if (btn) toast('Data diperbarui.', 'ok');
  } catch (e) {
    if (e.sesi) return logout(e.message);
    if (!state.dash) app.innerHTML = `<div class="auth"><div class="card"><p>${esc(e.message)}</p><button class="btn primary" style="margin-top:12px" data-act="reload">Coba lagi</button></div></div>`;
    else toast(e.net ? 'Offline — menampilkan data terakhir.' : e.message, e.net ? '' : 'err');
  }
}

const VIEW_T = { info: 'Pengumuman & Unduhan', home: 'Beranda', daftar: 'Mahasiswa bimbingan', sebaran: 'Sebaran per mahasiswa', lampiran: 'Lampiran terkumpul' };
function renderDosen() {
  const d = state.dash;
  const view = ui.view || 'home';
  const angks = [...new Set(d.students.map(s => s.angkatan))].sort();
  const f = ui.f;
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  app.innerHTML = `${topbar('dosen')}
  <main class="wrap wide">
    <div class="dash-head">
      <div><h2 class="disp2">${VIEW_T[view] || 'Beranda'}</h2><p class="muted" id="dashTime">Data per ${esc(fmtWaktu(d.t))}</p></div>
      <div class="actions">
        <button class="btn primary sm pill" data-act="addmhs">${ic('plus', 17)} Tambah mahasiswa</button>
        <button class="btn ghost sm pill" data-act="refresh" title="Muat ulang">${ic('sync', 17)}<span class="hide-s">Muat ulang</span></button>
        <button class="btn ghost sm pill" data-act="export" title="Unduh Excel">${ic('dl', 17)}<span class="hide-s">Excel</span></button>
        <button class="btn ghost sm pill" data-act="print" title="Cetak">${ic('print', 17)}<span class="hide-s">Cetak</span></button>
      </div>
    </div>
    ${view === 'home' || view === 'info' ? '' : `<section class="card filters">
      <input id="q" type="search" placeholder="Cari nama, NIM, judul…" value="${esc(f.q)}">
      <select data-f="ang">${opt('', 'Semua angkatan', f.ang)}${angks.map(a => opt(a, 'Angkatan ' + a + ' (20' + a + ')', f.ang)).join('')}</select>
      <select data-f="peran">${opt('', 'Semua peran', f.peran)}${opt('Pembimbing 1', 'Pembimbing 1', f.peran)}${opt('Pembimbing 2', 'Pembimbing 2', f.peran)}</select>
      <select data-f="kons">${opt('', 'Semua konsentrasi', f.kons)}${kons().map(k => opt(k, k, f.kons)).join('')}${opt('-', 'Belum diisi', f.kons)}</select>
      <select data-f="fase">${opt('', 'Semua fase', f.fase)}${Object.keys(FASE_LABEL).map(k => opt(k, FASE_LABEL[k], f.fase)).join('')}</select>
      <select data-f="sort">${opt('no', 'Urut: No', f.sort)}${opt('pd', 'Progres tertinggi', f.sort)}${opt('pa', 'Progres terendah', f.sort)}${opt('upd', 'Paling lama tidak update', f.sort)}${opt('nama', 'Nama A–Z', f.sort)}</select>
      <label class="tog"><input type="checkbox" data-f="macet" ${f.macet ? 'checked' : ''}> Hanya macet</label>
      ${f.rev ? '<button type="button" class="chipx" data-act="clrrev">Ada revisi ✕</button>' : ''}
    </section>`}
    <div id="dashBody" class="dbody"></div>
  </main>`;
  renderDosenBody();
}

const relHari = t => { const d = daysSince(t); return d == null ? '' : d === 0 ? 'hari ini' : d === 1 ? 'kemarin' : d + ' hari lalu'; };

function lineChart(days) {
  const W = 640, H = 230, L = 34, R = 16, T = 26, B = 30;
  const max = Math.max(4, ...days.map(x => x.n));
  const top = Math.ceil(max / 4) * 4;
  const x = i => L + i * (W - L - R) / (days.length - 1);
  const y = v => T + (H - T - B) * (1 - v / top);
  const pts = days.map((d, i) => [x(i), y(d.n)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = line + ` L${x(days.length - 1)} ${H - B} L${L} ${H - B} Z`;
  const grid = [0, .25, .5, .75, 1].map(f => { const v = Math.round(top * f); return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${v}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="lc" role="img" aria-label="Grafik tahap diselesaikan">
    <defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pri)" stop-opacity=".28"/><stop offset="1" stop-color="var(--pri)" stop-opacity="0"/></linearGradient></defs>
    ${grid}<path d="${area}" fill="url(#lcg)"/><path d="${line}" fill="none" stroke="var(--pri)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 5.5 : 4}" class="pt ${i === pts.length - 1 ? 'last' : ''}"/>${days[i].n ? `<text x="${p[0]}" y="${p[1] - 11}" text-anchor="middle" class="vl">${days[i].n}</text>` : ''}`).join('')}
    ${days.map((d, i) => i % 2 === (days.length - 1) % 2 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ax">${d.l}</text>` : '').join('')}
  </svg>`;
}

// Hapus mahasiswa: konfirmasi dengan mengetik NIM. Data dipindah ke sheet Arsip (tidak hilang permanen).
function openHapusMhs(nim) {
  const s = state.dash.students.find(x => x.nim === nim); if (!s) return;
  const nL = ((state.dash.lampiran || []).filter(l => l.nim === nim)).length, nC = ((state.dash.catatan || []).filter(c => c.nim === nim)).length;
  const m = modal(`<header class="m-h"><h3>🗑 Hapus mahasiswa?</h3><button class="x" data-close>✕</button></header>
    <form class="m-b form" id="fHapus">
      <div class="prof" style="gap:12px">${avatar(s.nama, s.foto, 48)}<div><b>${esc(titleCase(s.nama))}</b><p class="muted" style="margin:0">${esc(s.nim)} · Angkatan ${esc(s.angkatan)}</p></div></div>
      <ul class="del-ul">
        <li>Mahasiswa ini hilang dari daftar bimbingan, sebaran, dan galeri, serta <b>tidak bisa masuk lagi</b> dengan PIN-nya.</li>
        <li>Data logbook dipindahkan ke sheet <b>Arsip</b> di Google Spreadsheet. ${nC} catatan dan ${nL} lampiran tetap tersimpan, jadi data bisa dipulihkan.</li>
        <li>Jika NIM ini mendaftar lagi, ia akan muncul sebagai pendaftar baru yang perlu dikonfirmasi.</li>
      </ul>
      <label>Ketik NIM <b class="mono">${esc(s.nim)}</b> untuk mengonfirmasi</label>
      <input name="nim" inputmode="numeric" autocomplete="off" placeholder="${esc(s.nim)}">
      <div class="m-actions"><button type="submit" class="btn danger" disabled>Hapus mahasiswa</button><button type="button" class="btn ghost" data-close>Batal</button></div>
    </form>`);
  const f = m.querySelector('#fHapus'), b = f.querySelector('[type=submit]');
  f.nim.addEventListener('input', () => { b.disabled = f.nim.value.replace(/\D/g, '') !== nim; });
  setTimeout(() => f.nim.focus(), 50);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (b.disabled) return;
    try {
      await busy(b, () => Api.call('hapusMhs', { token: sesi.token, nim, konfirmasi: f.nim.value }));
      state.dash.students = state.dash.students.filter(x => x.nim !== nim);
      state.dash.lampiran = (state.dash.lampiran || []).filter(l => l.nim !== nim);
      state.dash.catatan = (state.dash.catatan || []).filter(c => c.nim !== nim);
      S.set('dash', state.dash);
      document.querySelectorAll('.modal').forEach(x => x._close && x._close());
      renderDosenBody();
      toast(titleCase(s.nama) + ' dihapus dan dipindahkan ke Arsip.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}
// Kartu di Beranda dosen: mahasiswa yang mendaftar sendiri dan belum dikonfirmasi.
function pendingCard(list) {
  return `<section class="card pend-card">
    <div class="sec-h"><h3>🆕 ${list.length} pendaftar baru perlu dikonfirmasi</h3></div>
    <p class="hint">Mahasiswa ini mendaftar sendiri dengan NIM-nya. Terima jika benar mahasiswa bimbingan Anda; hapus jika bukan atau salah daftar. Sebelum diterima, mereka tidak dapat melihat sebaran teman dan pengumuman.</p>
    <ul class="pend-list">${list.map(s => `<li>
      ${avatar(s.nama, s.foto, 40)}
      <div class="pend-m"><b>${esc(titleCase(s.nama))}</b><small>${esc(s.nim)} · Angk. ${esc(s.angkatan)} · ${esc(s.peran || '')}${s.dibuat ? ' · daftar ' + esc(fmtTgl(s.dibuat)) : ''}</small><small class="pend-j">${esc(s.judul || '')}</small></div>
      <div class="pend-a"><button type="button" class="btn sm primary" data-act="mhsok" data-nim="${esc(s.nim)}">✓ Terima</button><button type="button" class="btn sm" data-act="detail" data-nim="${esc(s.nim)}">Lihat</button><button type="button" class="btn sm danger" data-act="mhsdel" data-nim="${esc(s.nim)}">Hapus</button></div>
    </li>`).join('')}</ul>
  </section>`;
}
function homeHtml() {
  const d = state.dash, batas = (d.meta || {}).batasMacet || 30;
  const all = d.students.map(s => ({ s, v: derive(s, batas) }));
  const cnt = k => all.filter(x => x.v.fase === k).length;
  const macet = all.filter(x => x.v.macet).length;
  const revN = all.filter(x => openCat(x.s.nim) > 0).length;
  const avg = all.length ? Math.round(all.reduce((t, x) => t + x.v.pct, 0) / all.length) : 0;
  // grafik 14 hari
  const days = [];
  for (let k = 13; k >= 0; k--) { const t = new Date(); t.setDate(t.getDate() - k); const key = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); days.push({ key, l: t.getDate() + ' ' + BULAN[t.getMonth()], n: 0 }); }
  const byKey = {}; days.forEach(x => { byKey[x.key] = x; });
  const ev = [];
  all.forEach(({ s }) => STAGES.forEach(st => { const p = s.progres[st.c]; if (p && p.ok && p.tgl) { if (byKey[p.tgl]) byKey[p.tgl].n++; ev.push({ s, st, t: p.tgl, k: 'stage' }); } }));
  (d.catatan || []).forEach(c => {
    const s = d.students.find(x => x.nim === c.nim); if (!s) return;
    if (byMhs(c)) { if (c.tanggal) ev.push({ s, t: c.tanggal, k: 'mn', c }); }
    else if (c.status === 'selesai' && c.tglSelesai) ev.push({ s, t: c.tglSelesai, k: 'rev', c });
  });
  ev.sort((a, b) => b.t.localeCompare(a.t));
  const total14 = days.reduce((t, x) => t + x.n, 0);
  const recent = ev.slice(0, 7).map(e => `<li data-act="detail" data-nim="${esc(e.s.nim)}" tabindex="0">
      ${avatar(e.s.nama, e.s.foto, 42)}
      <div><b>${esc(titleCase(e.s.nama))}</b><span>${e.k === 'stage' ? 'menyelesaikan ' + esc(e.st.n) : e.k === 'mn' ? 'menulis catatan revisi ' + esc(tahapNama(e.c.tahap)) : 'menandai revisi ' + esc(tahapNama(e.c.tahap)) + ' selesai'}</span></div>
      ${e.k === 'stage' ? `<span class="fasep ${e.st.f}">${FASE_SHORT[e.st.f]}</span>` : e.k === 'mn' ? '<span class="fasep D">Catatan</span>' : '<span class="fasep S">Revisi</span>'}
      <small>${relHari(e.t)}</small>${ic('chev', 18)}</li>`).join('');
  const perhatian = macet + revN;
  const pend = d.students.filter(s => s.menunggu);
  return `${pend.length ? pendingCard(pend) : ''}<section class="mhero">
      <div class="card idc">
        <div class="idc-txt">
          <p class="eyebrow-soft">Dosen pembimbing skripsi</p>
          <h1 class="disp">${greet()}, ${esc(firstName(dsk()))}</h1>
          <p class="lead">Anda membimbing <b>${all.length} mahasiswa</b>. ${perhatian ? `<b>${macet}</b> tidak update lebih dari ${batas} hari dan <b>${revN}</b> masih punya revisi terbuka.` : 'Semua mahasiswa aktif dan tidak ada revisi tertunda.'}</p>
          <div class="idc-act">
            ${macet ? `<button type="button" class="btn primary pill" data-act="stat" data-v="M">${ic('alert', 18)} Lihat yang macet</button>` : ''}
            ${revN ? `<button type="button" class="btn ghost pill" data-act="statrev">${ic('note', 18)} Lihat yang punya revisi</button>` : ''}
          </div>
        </div>
        <button type="button" class="idc-photo av-btn" data-act="fotodsn" title="Ganti foto dosen">${avatar(dsk(), fotoDsn(), 168)}<span class="cam">📷</span></button>
      </div>
      <div class="card gcard">
        <div class="gh"><span class="kic sm">${ic('trend', 18)}</span><b>Rata-rata progres</b></div>
        ${gauge(avg, avg + '<small>%</small>', all.length + ' mahasiswa', `<span>0%</span><span class="gf">${cnt('S')} selesai ujian</span><span>100%</span>`)}
      </div>
    </section>
    <section class="kpis k7">
      ${statCard('users', all.length, 'Total bimbingan', 'P1 ' + all.filter(x => x.s.peran === 'Pembimbing 1').length + ' · P2 ' + all.filter(x => x.s.peran === 'Pembimbing 2').length, 'blue', 'data-act="stat" data-v=""')}
      ${statCard('note', cnt('A'), 'Proposal', faseRange('A'), 'blue', 'data-act="stat" data-v="A"')}
      ${statCard('flask', cnt('B'), 'Penelitian', faseRange('B'), 'violet', 'data-act="stat" data-v="B"')}
      ${statCard('pres', cnt('C'), 'Ujian skripsi', faseRange('C'), 'green', 'data-act="stat" data-v="C"')}
      ${STAGES.some(s => s.f === 'D') ? statCard('cap', cnt('D'), 'Penyelesaian', faseRange('D'), 'orange', 'data-act="stat" data-v="D"') : statCard('cap', cnt('S'), 'Selesai', 'semua tahap', 'green', 'data-act="stat" data-v="S"')}
      ${statCard('alert', macet, 'Macet', '> ' + batas + ' hari', 'red', 'data-act="stat" data-v="M"')}
      ${statCard('bell', revN, 'Ada revisi', 'belum diselesaikan', 'amber', 'data-act="statrev"')}
    </section>
    <section class="hgrid">
      <div class="card chartc">
        <div class="ch-h"><div><h3>Tahap diselesaikan</h3><p class="muted">14 hari terakhir</p></div><div class="ch-n"><b>${total14}</b><span>tahap</span></div></div>
        ${lineChart(days)}
      </div>
      <div class="card actc">
        <div class="ch-h"><div><h3>Aktivitas terbaru</h3><p class="muted">Tahap & revisi yang diselesaikan mahasiswa</p></div><button type="button" class="link-btn" data-act="nav" data-v="daftar">Lihat semua</button></div>
        <ul class="actl">${recent || '<li class="empty">Belum ada aktivitas.</li>'}</ul>
      </div>
    </section>`;
}

function filtered() {
  const d = state.dash, f = ui.f, batas = (d.meta || {}).batasMacet || 30;
  const q = f.q.trim().toLowerCase();
  let list = d.students.map(s => ({ s, v: derive(s, batas) })).filter(({ s, v }) => {
    if (f.ang && s.angkatan !== f.ang) return false;
    if (f.peran && s.peran !== f.peran) return false;
    if (f.kons === '-' ? !!s.konsentrasi : (f.kons && s.konsentrasi !== f.kons)) return false;
    if (q && !(s.nama + ' ' + s.nim + ' ' + s.judul).toLowerCase().includes(q)) return false;
    return true;
  });
  const base = list;
  list = list.filter(({ s, v }) => (!f.fase || v.fase === f.fase) && (!f.macet || v.macet) && (!f.rev || openCat(s.nim) > 0));
  const srt = {
    no: (a, b) => a.s.no - b.s.no,
    pd: (a, b) => b.v.n - a.v.n || a.s.no - b.s.no,
    pa: (a, b) => a.v.n - b.v.n || a.s.no - b.s.no,
    upd: (a, b) => (b.v.d == null ? 1e9 : b.v.d) - (a.v.d == null ? 1e9 : a.v.d),
    nama: (a, b) => a.s.nama.localeCompare(b.s.nama, 'id')
  }[f.sort] || ((a, b) => a.s.no - b.s.no);
  list.sort(srt);
  return { base, list, batas };
}

const openCat = nim => ((state.dash && state.dash.catatan) || []).filter(c => c.nim === nim && byDsn(c) && c.status !== 'selesai').length;
const tahapNama = c => { const s = STAGES.find(x => x.c === c); return s ? (STAGES.indexOf(s) + 1) + '. ' + s.n : 'Umum'; };

function fnAll() {
  const st = state.dash.students;
  return STAGES.map(s => {
    const n = st.filter(x => x.progres[s.c] && x.progres[s.c].ok).length;
    const w = st.length ? Math.round(n / st.length * 100) : 0;
    return `<div class="fn-r f${s.f}"><span class="lbl" title="${esc(s.n)}">${STAGES.indexOf(s) + 1}. ${esc(s.n)}</span><span class="trk"><i style="width:${w}%"></i></span><b>${n}</b></div>`;
  }).join('');
}

function renderDosenBody() {
  const { base, list, batas } = filtered();
  ui.list = list;
  const f = ui.f;
  const view = ui.view || 'daftar';
  const cnt = k => base.filter(x => x.v.fase === k).length;
  const p1 = base.filter(x => x.s.peran === 'Pembimbing 1').length;
  const p2 = base.filter(x => x.s.peran === 'Pembimbing 2').length;
  const macet = base.filter(x => x.v.macet).length;
  const revisi = base.filter(x => openCat(x.s.nim) > 0).length;
  const stat = (key, val, label, sub, color) => `<button class="stat ${(key === 'M' ? f.macet : f.fase === key && key) ? 'on' : ''}" data-act="stat" data-v="${key}" style="--sc:${color}"><span>${label}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const fn = STAGES.map(s => {
    const n = list.filter(x => x.s.progres[s.c] && x.s.progres[s.c].ok).length;
    const w = list.length ? Math.round(n / list.length * 100) : 0;
    return `<div class="fn-r f${s.f}"><span class="lbl" title="${esc(s.n)}">${STAGES.indexOf(s) + 1}. ${esc(s.n)}</span><span class="trk"><i style="width:${w}%"></i></span><b>${n}</b></div>`;
  }).join('');

  // Daftar mahasiswa bergaya daftar chat (foto, nama, NIM, progres di kanan, titik status).
  const chat = list.map(({ s, v }) => {
    const rv = openCat(s.nim), st = statusOf(s, v, rv);
    const upd = !v.pernah ? 'belum mengisi' : (v.d === 0 ? 'hari ini' : v.d + ' hr lalu');
    return `<li class="ci" data-act="detail" data-nim="${esc(s.nim)}" tabindex="0">
      <span class="ci-av">${avatar(s.nama, s.foto, 52)}<i class="sd ${st.k}" title="${st.l}"></i></span>
      <div class="ci-m">
        <div class="ci-t"><b class="ci-n">${esc(s.nama)}</b><span class="ci-time ${v.macet ? 'red' : ''}">${upd}</span></div>
        <div class="ci-s"><span class="mono">${esc(s.nim)}</span><span class="dotsep">·</span>Angk. ${esc(s.angkatan)}<span class="badge ${s.peran === 'Pembimbing 2' ? 'p2' : 'p1'}">${s.peran === 'Pembimbing 2' ? 'P2' : 'P1'}</span>${s.menunggu ? '<span class="badge new">Pendaftar baru</span>' : ''}${s.konsentrasi ? `<span class="ci-k">${esc(s.konsentrasi)}</span>` : ''}</div>
        <div class="ci-x"><span class="fasep ${v.fase}">${FASE_LABEL[v.fase]}</span>${v.last ? esc(v.last.n) + ' · ' + esc(fmtTgl(v.lastTgl)) : '<span class="gray">belum ada tahap</span>'}</div>
      </div>
      <div class="ci-r">${ring(v.pct, 42)}${rv ? `<span class="bub" title="${rv} catatan revisi belum selesai">${rv}</span>` : ''}</div>
    </li>`;
  }).join('');

  const mxRows = list.map(({ s, v }) => ({
    nim: s.nim, nama: s.nama, foto: s.foto, macet: v.macet, pct: v.pct,
    done: STAGES.map(st => !!(s.progres[st.c] && s.progres[st.c].ok)),
    tgl: STAGES.map(st => (s.progres[st.c] || {}).tgl || ''),
    next: v.next ? STAGES.indexOf(v.next) : -1,
    sub: esc(s.nim) + ' · ' + (s.peran === 'Pembimbing 2' ? 'P2' : 'P1') + (openCat(s.nim) ? ' · 📝' + openCat(s.nim) : '')
  }));

  if (view === 'info') { $('#dashBody').innerHTML = infoAdminHtml(); bindInfoAdmin(); return; }
  if (view === 'sebaran' && ui.gp) { $('#dashBody').innerHTML = galeriHtml(state.dash.students.filter(s => s.fotoUjian).map(ugItem), true); return; }
  if (view === 'home') { $('#dashBody').innerHTML = installCard('app') + homeHtml() + `<details class="card funnel" ${S.get('fnOpen', true) ? 'open' : ''}><summary>Sebaran per tahap <span class="muted" style="font-weight:400">(${state.dash.students.length} mahasiswa)</span></summary><div class="fn">${fnAll()}</div></details>`; return; }
  let content;
  if (view === 'lampiran') content = lampiranView(list);
  else if (!list.length) content = '<div class="none">Tidak ada mahasiswa yang sesuai filter.</div>';
  else if (view === 'sebaran') {
    const gal = list.filter(({ s }) => s.fotoUjian).map(({ s }) => ugItem(s));
    $('#dashBody').innerHTML = ujianStrip(gal, true) + `<section class="card tbl-wrap"><div class="tbl-cap"><span>Menampilkan <b>${list.length}</b> dari ${state.dash.students.length} mahasiswa — klik untuk melihat detail</span></div>${matrixHtml(mxRows, true)}</section>`;
    return;
  }
  else content = STATUS_LEGEND + `<ul class="clist">${chat}</ul>`;

  const nLamp = state.dash.lampiran.filter(l => list.some(x => x.s.nim === l.nim)).length;
  const nMhsLamp = list.filter(x => state.dash.lampiran.some(l => l.nim === x.s.nim)).length;
  $('#dashBody').innerHTML = `
    <section class="card tbl-wrap">
      <div class="tbl-cap"><span>${view === 'lampiran' ? `<b>${nLamp}</b> dokumen terkumpul · <b>${nMhsLamp}</b> dari ${list.length} mahasiswa sudah mengunggah` : `Menampilkan <b>${list.length}</b> dari ${state.dash.students.length} mahasiswa — klik untuk melihat detail`}</span></div>
      ${content}
    </section>`;
}

// Tab khusus: semua lampiran yang sudah terkumpul (terpisah dari linimasa).
function lampiranView(list) {
  const by = {}; list.forEach(x => { by[x.s.nim] = x.s; });
  const all = state.dash.lampiran.filter(l => by[l.nim]).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  const items = all.filter(l => !ui.lj || l.jenis === ui.lj);
  // Jenis aktif + jenis lama yang masih punya lampiran (agar dokumen lama tetap bisa disaring).
  const jl = jenisL().slice(); all.forEach(l => { if (l.jenis && jl.indexOf(l.jenis) < 0) jl.push(l.jenis); });
  const chips = ['', ...jl].map(j => {
    const n = j ? all.filter(l => l.jenis === j).length : all.length;
    const m = j ? new Set(all.filter(l => l.jenis === j).map(l => l.nim)).size : new Set(all.map(l => l.nim)).size;
    return `<button type="button" class="lj ${ui.lj === j ? 'on' : ''}" data-act="lj" data-v="${esc(j)}">${j ? esc(j) : 'Semua'} <b>${n}</b>${j ? `<small>${m}/${list.length} mhs</small>` : ''}</button>`;
  }).join('');
  const ic = l => l.sumber === 'link' ? '🔗' : (/\.(pptx?|key)$/i.test(l.nama) ? '📊' : /\.(jpe?g|png)$/i.test(l.nama) ? '🖼' : '📄');
  return `<div class="lj-bar">${chips}</div>
    ${items.length ? `<ul class="lv">${items.map(l => {
      const s = by[l.nim];
      return `<li>
        <button type="button" class="lv-who" data-act="detail" data-nim="${esc(s.nim)}" data-tab="lamp">${avatar(s.nama, s.foto, 40)}<span><b>${esc(s.nama)}</b><small>${esc(s.nim)} · Angk. ${esc(s.angkatan)}</small></span></button>
        <div class="lv-doc"><span class="lv-ic">${ic(l)}</span><span><b>${esc(l.jenis)}</b><small>${esc(l.nama)}</small></span></div>
        <span class="lv-date">${esc(fmtTgl(l.tanggal))}</span>
        ${safeUrl(l.link) ? `<a class="btn sm ghost" href="${esc(l.link)}" target="_blank" rel="noopener">Buka ↗</a>` : '<span class="muted" style="font-size:12px">(demo)</span>'}
      </li>`;
    }).join('')}</ul>` : '<div class="none">Belum ada lampiran untuk filter ini.</div>'}`;
}

function detailHtml(nim) {
  const s = state.dash.students.find(x => x.nim === nim);
  if (!s) return '<div class="m-b">Data tidak ditemukan.</div>';
  const v = derive(s, (state.dash.meta || {}).batasMacet);
  const lamp = state.dash.lampiran.filter(l => l.nim === nim).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  // Urutan: revisi dosen yang terbuka, catatan mahasiswa, lalu revisi yang sudah selesai; terbaru di atas.
  const rank = c => byMhs(c) ? 1 : c.status === 'selesai' ? 2 : 0;
  const cats = (state.dash.catatan || []).filter(c => c.nim === nim).sort((a, b) => rank(a) - rank(b) || (b.tanggal > a.tanggal ? 1 : -1));
  const rv = cats.filter(c => byDsn(c) && c.status !== 'selesai').length;
  const nMn = cats.filter(byMhs).length;
  const st = statusOf(s, v, rv);
  const lain = s.peran === 'Pembimbing 1' ? 'Pembimbing 2' : 'Pembimbing 1';
  const dt = ui.dtab || 'tl';
  const tl = STAGES.map(x => {
    const p = s.progres[x.c] || {};
    const xx = p.x && x.x === 'persen' ? `<span class="pill">${esc(p.x)}%</span>` : '';
    const fu = x.c === 'T17' && s.fotoUjian ? `<div class="fu-box"><button type="button" class="fu-thumb" data-act="ujiandetail" data-nim="${esc(s.nim)}">${ujianImg(s.fotoUjian, 400)}</button><div><b>📸 Foto ujian skripsi</b><small>${esc(s.fotoUjianKet || 'Terlihat oleh semua mahasiswa di menu Sebaran.')}</small><button type="button" class="link-btn" style="color:var(--red)" data-act="ujiandel" data-nim="${esc(s.nim)}">Hapus foto</button></div></div>` : '';
    return `<li class="${p.ok ? 'ok' : ''}"><span class="dot"></span><b>${STAGES.indexOf(x) + 1}. ${esc(x.n)}</b><small>${p.ok ? esc(fmtTgl(p.tgl)) : 'belum'}</small>${xx}${p.cat ? `<p class="note"><small>Catatan mahasiswa:</small> ${esc(p.cat)}</p>` : ''}${cats.filter(c => byMhs(c) && c.tahap === x.c).map(c => `<p class="note mn"><small>✍️ Catatan mahasiswa · ${esc(fmtTgl(c.tanggal))}</small>${esc(c.teks)}</p>`).join('')}${fu}</li>`;
  }).join('');
  const tab = (k, l, n) => `<button type="button" data-act="dtab" data-v="${k}" class="${dt === k ? 'on' : ''}">${l}${n ? ` <span class="cnt0">${n}</span>` : ''}</button>`;
  return `<header class="m-h prof-h"><div class="prof">
      <button type="button" class="av-btn" data-act="dfoto" data-nim="${esc(s.nim)}" title="Ganti foto">${avatar(s.nama, s.foto, 88)}<span class="cam">📷</span></button>
      <div><h3>${esc(s.nama)}</h3><p class="muted">${esc(s.nim)} · Angkatan ${esc(s.angkatan)}</p><p class="muted">${s.konsentrasi ? esc(s.konsentrasi) : 'konsentrasi belum diisi'}</p>
      <span class="st-pill ${st.k}"><i class="sd ${st.k}"></i>${st.l}</span></div></div>
    <button class="x" data-close>✕</button></header>
  <div class="m-b">
    ${s.menunggu ? `<div class="pend-ban"><div><b>🆕 Pendaftar baru</b><span>Mendaftar sendiri${s.dibuat ? ' pada ' + esc(fmtTgl(s.dibuat)) : ''}. Pastikan ini mahasiswa bimbingan Anda.</span></div><div class="pend-a"><button type="button" class="btn sm primary" data-act="mhsok" data-nim="${esc(s.nim)}">✓ Terima</button><button type="button" class="btn sm danger" data-act="mhsdel" data-nim="${esc(s.nim)}">Hapus</button></div></div>` : ''}
    <p class="judul" style="margin:0">${esc(s.judul || '(judul belum diisi)')}</p>
    <div class="chips" style="margin:0">${dosenChip(s.peran)}${s.pembimbingLain ? `<span class="chip">${lain}: ${esc(s.pembimbingLain)}</span>` : ''}</div>
    <div class="prog" style="margin:0"><div class="bar"><i style="width:${v.pct}%"></i></div><b>${v.n}/${TOTAL}</b></div>
    <p class="muted" style="font-size:13px">${v.next ? 'Tahap berikutnya: <b style="color:var(--ink)">' + esc(v.next.n) + '</b>' : 'Semua tahap selesai'} · Update terakhir: ${v.pernah ? (v.d === 0 ? 'hari ini' : v.d + ' hari lalu') : 'belum pernah'}${v.macet ? ' <span class="red">(macet)</span>' : ''}</p>
    <div class="m-actions">
      ${s.hp ? `<a class="btn sm wa" href="https://wa.me/${waNum(s.hp)}" target="_blank" rel="noopener">WhatsApp ${esc(s.hp)}</a>` : ''}
      <button class="btn sm ghost" data-act="editmhs" data-nim="${esc(s.nim)}">✎ Ubah data</button>
      <button class="btn sm danger" data-act="resetpin" data-nim="${esc(s.nim)}">Reset PIN</button>
      <button class="btn sm danger" data-act="mhsdel" data-nim="${esc(s.nim)}">🗑 Hapus mahasiswa</button>
    </div>
    <nav class="dtabs">${tab('tl', '🕑 Linimasa')}${tab('cat', '📝 Catatan', rv + nMn)}${tab('lamp', '📎 Lampiran', lamp.length)}</nav>
    ${dt === 'tl' ? `<ol class="tl">${tl}</ol>` : ''}
    ${dt === 'cat' ? `<div class="catbox">
      <form id="fCatatan" class="form" style="gap:8px">
        <input type="hidden" name="nim" value="${esc(s.nim)}">
        <select name="tahap"><option value="">Umum (tidak terkait tahap)</option>${STAGES.map((x, i) => `<option value="${x.c}" ${v.next && v.next.c === x.c ? 'selected' : ''}>${i + 1}. ${esc(x.n)}</option>`).join('')}</select>
        <textarea name="teks" rows="3" placeholder="Tulis catatan revisi… (tampil di aplikasi mahasiswa ini)" required></textarea>
        <button class="btn primary sm" type="submit" style="justify-self:start">Kirim catatan ke mahasiswa</button>
      </form>
      <ul class="cat-list">${cats.length ? cats.map(c => byMhs(c) ? `<li class="mn">
        <div class="cat-h"><span class="cat-t">${esc(tahapNama(c.tahap))}</span><small>${esc(fmtTgl(c.tanggal))}</small><span class="cat-s mn">✍️ Catatan mahasiswa</span></div>
        <p>${esc(c.teks)}</p>
        <div class="cat-a"><button type="button" class="link-btn" style="color:var(--red)" data-act="delcat" data-id="${esc(c.id)}">Hapus</button></div>
      </li>` : `<li class="${c.status === 'selesai' ? 'done' : ''}">
        <div class="cat-h"><span class="cat-t">${esc(tahapNama(c.tahap))}</span><small>${esc(fmtTgl(c.tanggal))}</small>
          <span class="cat-s">${c.status === 'selesai' ? '✓ Sudah direvisi' + (c.tglSelesai ? ' ' + esc(fmtTgl(c.tglSelesai)) : '') : '● Belum direvisi'}</span></div>
        <p>${esc(c.teks)}</p>
        <div class="cat-a"><button type="button" class="link-btn" data-act="dcatstat" data-id="${esc(c.id)}" data-v="${c.status === 'selesai' ? '0' : '1'}">${c.status === 'selesai' ? 'Buka kembali' : 'Tandai selesai'}</button>
          <button type="button" class="link-btn" style="color:var(--red)" data-act="delcat" data-id="${esc(c.id)}">Hapus</button></div>
      </li>`).join('') : '<li class="empty">Belum ada catatan revisi.</li>'}</ul>
    </div>` : ''}
    ${dt === 'lamp' ? `<ul class="lamp-list" style="margin:0">${lamp.length ? lamp.map(l => `<li><span class="ic">${l.sumber === 'link' ? '🔗' : '📄'}</span><div><b>${esc(l.jenis)}</b><small>${esc(l.nama)} · ${esc(fmtTgl(l.tanggal))}</small></div>${safeUrl(l.link) ? `<a class="btn sm ghost" href="${esc(l.link)}" target="_blank" rel="noopener">Buka ↗</a>` : '<span class="muted" style="font-size:12px">(demo)</span>'}</li>`).join('') : '<li class="empty">Belum ada lampiran.</li>'}</ul>` : ''}
  </div>`;
}

function showDetail(nim, tab) {
  ui.dtab = tab || 'tl';
  const m = modal(detailHtml(nim));
  m.dataset.nim = nim;
  m.classList.add('detail');
}

function refreshDetail() {
  const m = document.querySelector('.modal.detail');
  if (m) { const sh = m.querySelector('.sheet'), y = sh.scrollTop; sh.innerHTML = detailHtml(m.dataset.nim); sh.scrollTop = y; }
  S.set('dash', state.dash);
  renderDosenBody();
}

function openMhsForm(nim) {
  const s = nim ? state.dash.students.find(x => x.nim === nim) : { nim: '', nama: '', judul: '', peran: 'Pembimbing 1', pembimbingLain: '', konsentrasi: '', hp: '' };
  const m = modal(`<header class="m-h"><h3>${nim ? 'Ubah data mahasiswa' : 'Tambah mahasiswa bimbingan'}</h3><button class="x" data-close>✕</button></header>
    <form id="fMhs" class="m-b form">
      <input type="hidden" name="baru" value="${nim ? '' : '1'}">
      <div class="row2">
        <label>NIM<input name="nim" type="text" inputmode="numeric" value="${esc(s.nim)}" ${nim ? 'readonly' : ''} required></label>
        <label>Angkatan<input name="ang" type="text" value="${esc(s.nim ? s.nim.slice(0, 2) : '')}" readonly tabindex="-1"></label>
      </div>
      <label>Nama lengkap<input name="nama" type="text" value="${esc(s.nama)}" required></label>
      <label>Judul skripsi<textarea name="judul" rows="3">${esc(s.judul)}</textarea></label>
      <label>${esc(dsk())} sebagai
        <div class="seg sm" style="margin-top:6px">
          <label><input type="radio" name="peran" value="Pembimbing 1" ${s.peran !== 'Pembimbing 2' ? 'checked' : ''}> Pembimbing 1</label>
          <label><input type="radio" name="peran" value="Pembimbing 2" ${s.peran === 'Pembimbing 2' ? 'checked' : ''}> Pembimbing 2</label>
        </div></label>
      <label>Nama pembimbing lainnya<input name="pembimbingLain" type="text" value="${esc(s.pembimbingLain)}" placeholder="Nama dan gelar"></label>
      <div class="row2">
        <label>Konsentrasi<select name="konsentrasi">${konsOptions(s.konsentrasi)}</select></label>
        <label>No. HP/WhatsApp<input name="hp" type="tel" inputmode="tel" value="${esc(s.hp)}"></label>
      </div>
      ${nim ? '' : '<p class="hint">Mahasiswa cukup login dengan NIM ini lalu membuat PIN sendiri.</p>'}
      <button class="btn primary block" type="submit">${nim ? 'Simpan perubahan' : 'Tambah mahasiswa'}</button>
    </form>`);
  const f = m.querySelector('form');
  f.nim.addEventListener('input', () => { f.ang.value = f.nim.value.replace(/\D/g, '').slice(0, 2); });
  f.addEventListener('submit', async e => {
    e.preventDefault(); e.stopPropagation();
    try {
      const r = await busy(f.querySelector('[type=submit]'), () => Api.call('saveMhs', {
        token: sesi.token, baru: !!f.baru.value, nim: f.nim.value, nama: f.nama.value, judul: f.judul.value, peran: f.peran.value,
        pembimbingLain: f.pembimbingLain.value, konsentrasi: f.konsentrasi.value, hp: f.hp.value
      }));
      state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
      m._close();
      renderDosen(); refreshDetail();
      toast(nim ? 'Data mahasiswa disimpan.' : 'Mahasiswa ditambahkan.', 'ok');
    } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
  });
}

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}

async function exportExcel(btn) {
  const rows = ui.list.map(({ s, v }) => {
    const o = {
      No: s.no, Angkatan: s.angkatan, NIM: s.nim, Nama: s.nama, Judul: s.judul, Peran: s.peran,
      'Pembimbing Lain': s.pembimbingLain, Konsentrasi: s.konsentrasi, 'No HP': s.hp,
      'Progres (%)': v.pct, 'Tahap Selesai': v.n + '/' + TOTAL, Fase: FASE_LABEL[v.fase],
      'Tahap Terakhir': v.last ? v.last.n : '', 'Tanggal Tahap Terakhir': v.lastTgl,
      'Tahap Berikutnya': v.next ? v.next.n : 'Selesai',
      'Update Terakhir (hari lalu)': v.pernah ? v.d : 'belum mengisi', Macet: v.macet ? 'YA' : ''
    };
    STAGES.forEach((st, i) => {
      const p = s.progres[st.c] || {};
      o[(i + 1) + '. ' + st.n] = p.ok ? (p.tgl || '✓') : '';
      if (st.x === 'persen') o[(i + 1) + '. Similarity %'] = p.x || '';
      if (p.cat) o[(i + 1) + '. Catatan'] = p.cat;
    });
    return o;
  });
  if (!rows.length) return toast('Tidak ada data untuk diekspor.', 'err');
  const name = 'Monitoring_Bimbingan_' + today();
  try {
    await busy(btn, async () => {
      if (!window.XLSX) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
      const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
      const ws = window.XLSX.utils.json_to_sheet(rows, { header: keys });
      ws['!cols'] = keys.map(k => ({ wch: /Judul|Catatan/.test(k) ? 50 : Math.min(28, Math.max(8, k.length + 2)) }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Monitoring');
      window.XLSX.writeFile(wb, name + '.xlsx');
    });
  } catch (e) {
    // cadangan: CSV
    const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '﻿' + [keys.map(q).join(',')].concat(rows.map(r => keys.map(k => q(r[k])).join(','))).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '.csv'; a.click();
    toast('Diekspor sebagai CSV (Excel tidak dapat dimuat).', '');
  }
}

/* ================= EVENT (delegasi) ================= */
document.addEventListener('click', async e => {
  const sn = e.target.closest('[data-seen]');
  if (sn && sesi && sesi.role === 'mhs') { markInfoSeen([sn.dataset.seen]); }
  const cp = e.target.closest('[data-copy]');
  if (cp) { e.stopPropagation(); return copyText(cp.dataset.copy); }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act;
  try {
    if (act === 'tab') renderLogin(a.dataset.v);
    else if (act === 'tologin') renderLogin('mhs');
    else if (act === 'fillnim') { const f = $('#fLoginMhs'); if (f) { f.nim.value = a.dataset.v; f.requestSubmit(); } }
    else if (act === 'logout') logout();
    else if (act === 'reload') location.reload();
    else if (act === 'install') doInstall();
    else if (act === 'devtap') devTap();
    else if (act === 'fotodsn') openFotoDosen();
    else if (act === 'fotoujian') openFotoUjian();
    else if (act === 'mnote') openMNote(a.dataset.c);
    else if (act === 'mnotedel') {
      if (!confirm('Hapus catatan revisi ini?')) return;
      try {
        await busy(a, () => Api.call('delCatatan', { token: sesi.token, id: a.dataset.id }));
        state.me.catatan = (state.me.catatan || []).filter(c => c.id !== a.dataset.id);
        cacheMe(); safeRerenderMhs(); toast('Catatan dihapus.', 'ok');
      } catch (er) { if (er.sesi) return logout(er.message); toast(er.message, 'err'); }
    }
    else if (act === 'ujianview') ujianView(+a.dataset.i);
    else if (act === 'ujiandetail') { const s = state.dash.students.find(x => x.nim === a.dataset.nim); if (s) { ui.gal = [ugItem(s)]; ujianView(0); } }
    else if (act === 'ujiandel') {
      if (!confirm('Hapus foto ujian mahasiswa ini? Foto tidak lagi tampil di galeri mahasiswa.')) return;
      await busy(a, () => Api.call('setFotoUjian', { token: sesi.token, nim: a.dataset.nim, data: '' }));
      const s = state.dash.students.find(x => x.nim === a.dataset.nim); if (s) { s.fotoUjian = ''; s.fotoUjianKet = ''; s.fotoUjianHide = false; }
      S.set('dash', state.dash);
      document.querySelectorAll('.modal').forEach(m => { if (!m.classList.contains('detail')) m._close && m._close(); });
      refreshDetail(); toast('Foto ujian dihapus.', 'ok');
    }
    else if (act === 'ujianhide') {
      const hide = a.dataset.v === '1';
      await busy(a, () => Api.call('hideFotoUjian', { token: sesi.token, nim: a.dataset.nim, hide }));
      const s = state.dash.students.find(x => x.nim === a.dataset.nim); if (s) s.fotoUjianHide = hide;
      S.set('dash', state.dash);
      document.querySelectorAll('.modal').forEach(m => { if (!m.classList.contains('detail')) m._close && m._close(); });
      refreshDetail(); galRender();
      toast(hide ? 'Foto disembunyikan dari mahasiswa.' : 'Foto tampil lagi di galeri mahasiswa.', 'ok');
    }
    else if (act === 'galopen') galOpen(true);
    else if (act === 'galback') galOpen(false);
    else if (act === 'galmore') { ui.gp.n += UG_PAGE; galRender(); }
    else if (act === 'ij') { ui.ij = a.dataset.v; renderMhs(); }
    else if (act === 'infodel') {
      if (!confirm('Hapus pengumuman/unduhan ini dari semua mahasiswa?')) return;
      const r = await busy(a, () => Api.call('delInfo', { token: sesi.token, id: a.dataset.id }));
      state.dash = r.data; S.set('dash', r.data); renderDosenBody(); toast('Dihapus.', 'ok');
    }
    else if (act === 'infopin') {
      const r = await busy(a, () => Api.call('pinInfo', { token: sesi.token, id: a.dataset.id, pin: a.dataset.v === '1' }));
      state.dash = r.data; S.set('dash', r.data); renderDosenBody();
    }
    else if (act === 'insthide') { S.set('instHide', Date.now()); document.querySelectorAll('.inst').forEach(el => el.remove()); toast('Tombol pasang tetap tersedia di bilah atas.'); }
    else if (act === 'note') {
      const c = a.closest('.stage').dataset.c, v = prog(c);
      const open = ui.open[c] != null ? ui.open[c] : !!v.cat;
      ui.open[c] = !open;
      const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
      if (!open) { const t = $(`.stage[data-c="${c}"] textarea`); if (t) t.focus(); }
    }
    else if (act === 'profil') openProfil();
    else if (act === 'savekons') {
      const k = $('#selKons').value;
      if (!k) return toast('Pilih konsentrasi.', 'err');
      const r = await busy(a, () => Api.call('saveProfile', { token: sesi.token, konsentrasi: k }));
      state.me = applyQueue(r.data); cacheMe(); safeRerenderMhs(); toast('Konsentrasi disimpan.', 'ok');
    }
    else if (act === 'dellamp') {
      if (!confirm('Hapus lampiran ini?')) return;
      await busy(a, () => Api.call('delLampiran', { token: sesi.token, id: a.dataset.id }));
      state.me.lampiran = state.me.lampiran.filter(l => l.id !== a.dataset.id); cacheMe();
      const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
      toast('Lampiran dihapus.', 'ok');
    }
    else if (act === 'refresh') refreshDash(a);
    else if (act === 'export') exportExcel(a);
    else if (act === 'print') window.print();
    else if (act === 'detail') showDetail(a.dataset.nim, a.dataset.tab);
    else if (act === 'dtab') { ui.dtab = a.dataset.v; refreshDetail(); }
    else if (act === 'lj') { ui.lj = a.dataset.v; renderDosenBody(); }
    else if (act === 'notif') openNotif();
    else if (act === 'mute') { const m = !S.get('mute', false); S.set('mute', m); a.innerHTML = m ? ic('mute') : ic('vol'); if (!m) snd('ok'); toast(m ? 'Efek suara dimatikan.' : 'Efek suara dinyalakan.'); }
    else if (act === 'mtab') { ui.gp = null; ui.mtab = a.dataset.v; S.set('mtab', ui.mtab); renderMhs(); window.scrollTo(0, 0); }
    else if (act === 'foto') openFoto(state.me.profil.nim, state.me.profil.nama, state.me.profil.foto);
    else if (act === 'dfoto') { const s = state.dash.students.find(x => x.nim === a.dataset.nim); if (s) openFoto(s.nim, s.nama, s.foto); }
    else if (act === 'stat') {
      const v = a.dataset.v;
      if (v === 'M') { ui.f.macet = true; ui.f.fase = ''; }
      else { ui.f.fase = v; ui.f.macet = false; }
      ui.f.rev = false; ui.view = 'daftar'; S.set('view', 'daftar');
      S.set('f', ui.f); renderDosen(); window.scrollTo(0, 0);
    }
    else if (act === 'statrev') { ui.f.rev = true; ui.f.fase = ''; ui.f.macet = false; S.set('f', ui.f); ui.view = 'daftar'; S.set('view', 'daftar'); renderDosen(); window.scrollTo(0, 0); }
    else if (act === 'clrrev') { ui.f.rev = false; S.set('f', ui.f); renderDosen(); }
    else if (act === 'theme') { S.set('theme', a.dataset.v); applyTheme(a.dataset.v); document.querySelectorAll('.themesw button').forEach(b => b.classList.toggle('on', b.dataset.v === a.dataset.v)); }
    else if (act === 'gonext') { const p = state.me.profil; const nx = STAGES.find(s => !(p.progres[s.c] || {}).ok); if (nx) goToStage(nx.c); }
    else if (act === 'nav') {
      const v = a.dataset.v;
      if (sesi && sesi.role === 'mhs') {
        if (v === 'profil') openProfil();
        else { ui.gp = null; ui.mtab = v; S.set('mtab', v); renderMhs(); window.scrollTo(0, 0); }
      } else {
        if (v === 'settings') openSettings();
        else { ui.gp = null; ui.view = v; S.set('view', v); renderDosen(); window.scrollTo(0, 0); }
      }
    }
    else if (act === 'addmhs') openMhsForm();
    else if (act === 'settings') openSettings();
    else if (act === 'editmhs') openMhsForm(a.dataset.nim);
    else if (act === 'delcat') {
      if (!confirm('Hapus catatan revisi ini?')) return;
      await busy(a, () => Api.call('delCatatan', { token: sesi.token, id: a.dataset.id }));
      state.dash.catatan = state.dash.catatan.filter(c => c.id !== a.dataset.id); refreshDetail();
    }
    else if (act === 'dcatstat') {
      const sel = a.dataset.v === '1';
      await busy(a, () => Api.call('setCatatan', { token: sesi.token, id: a.dataset.id, selesai: sel }));
      const c = state.dash.catatan.find(x => x.id === a.dataset.id);
      if (c) { c.status = sel ? 'selesai' : 'baru'; c.tglSelesai = sel ? today() : ''; }
      refreshDetail();
    }
    else if (act === 'mhsdel') openHapusMhs(a.dataset.nim);
    else if (act === 'mhsok') {
      const nim = a.dataset.nim;
      await busy(a, () => Api.call('konfirmasiMhs', { token: sesi.token, nim }));
      const s = state.dash.students.find(x => x.nim === nim); if (s) s.menunggu = false;
      S.set('dash', state.dash);
      if (document.querySelector('.modal.detail')) refreshDetail();
      renderDosenBody();
      toast((s ? titleCase(s.nama) : nim) + ' diterima sebagai mahasiswa bimbingan.', 'ok');
    }
    else if (act === 'resetpin') {
      const nim = a.dataset.nim;
      if (!confirm('Reset PIN mahasiswa ' + nim + '? Mahasiswa akan membuat PIN baru saat login berikutnya.')) return;
      await busy(a, () => Api.call('resetPin', { token: sesi.token, nim }));
      toast('PIN direset. Minta mahasiswa login ulang dan membuat PIN baru.', 'ok');
    }
  } catch (er) {
    if (er.sesi) return logout(er.message);
    toast(er.message, 'err');
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (!f.id) return;
  e.preventDefault();
  const btn = f.querySelector('[type=submit]');
  try {
    if (f.id === 'fLoginMhs') await onLoginMhs(f, btn);
    else if (f.id === 'fLoginDosen') {
      const r = await busy(btn, () => Api.call('loginDosen', { pin: f.pin.value }));
      sesi = { role: 'dosen', token: r.token }; S.set('sesi', sesi);
      state.dash = r.data; setMeta(r.data.meta); S.set('dash', r.data);
      renderDosen();
    }
    else if (f.id === 'fSetPin') {
      if (!checkPin(f)) return;
      const r = await busy(btn, () => Api.call('setPin', { nim: f.nim.value, pin: f.pin.value, konsentrasi: f.konsentrasi.value, hp: f.hp.value }));
      startMhs(r);
    }
    else if (f.id === 'fRegister') {
      if (!checkPin(f)) return;
      const r = await busy(btn, () => Api.call('register', {
        nim: f.nim.value, nama: f.nama.value, judul: f.judul.value, peran: f.peran.value,
        pembimbingLain: f.pembimbingLain.value, konsentrasi: f.konsentrasi.value, hp: f.hp.value, pin: f.pin.value
      }));
      startMhs(r);
    }
    else if (f.id === 'fLamp') await onLamp(f, btn);
    else if (f.id === 'fCatatan') {
      const r = await busy(btn, () => Api.call('addCatatan', { token: sesi.token, nim: f.nim.value, tahap: f.tahap.value, teks: f.teks.value }));
      state.dash.catatan = (state.dash.catatan || []).concat([r.item]);
      refreshDetail();
      toast('Catatan terkirim ke mahasiswa.', 'ok');
    }
  } catch (er) {
    if (er.sesi) return logout(er.message);
    toast(er.message, 'err');
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sAng') { ui.sang = t.value; renderMhs(); return; }
  if ((t.id === 'gpAng' || t.id === 'gpSort') && ui.gp) { ui.gp[t.id === 'gpAng' ? 'ang' : 'sort'] = t.value; ui.gp.n = UG_PAGE; galRender(); return; }
  if (t.dataset && t.dataset.catid && state.me) {
    const c = (state.me.catatan || []).find(x => x.id === t.dataset.catid);
    if (c) { c.status = t.checked ? 'selesai' : 'baru'; c.tglSelesai = t.checked ? today() : ''; }
    cacheMe(); S.set(seenKey(), [...new Set([...S.get(seenKey(), []), t.dataset.catid])]);
    Q.add({ key: 'cs_' + t.dataset.catid, ts: Date.now(), action: 'setCatatan', data: { id: t.dataset.catid, selesai: t.checked } });
    const y = window.scrollY; renderMhs(); window.scrollTo(0, y);
    if (t.checked) toast('Ditandai sudah direvisi. Dosen akan melihat statusnya.', 'ok');
    return;
  }
  const li = t.closest && t.closest('.stage');
  if (li && state.me && sesi && sesi.role === 'mhs') return onStageChange(li.dataset.c, t);
  if (t.name === 'mode' && t.form && t.form.id === 'fLamp') return setLampMode(t.form, t.value);
  if (t.name === 'jenis' && t.form && t.form.id === 'fLamp' && t.value === 'Link Download Aplikasi') return setLampMode(t.form, 'link');
  if (t.dataset && t.dataset.f) {
    ui.f[t.dataset.f] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.f === 'macet' && t.checked) ui.f.fase = '';
    if (t.dataset.f === 'fase' && t.value) ui.f.macet = false;
    S.set('f', ui.f);
    renderDosen();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('ci')) showDetail(e.target.dataset.nim);
});

let qTimer;
document.addEventListener('input', e => {
  const t = e.target;
  const li = t.closest && t.closest('.stage');
  if (li && (t.dataset.k === 'cat' || t.dataset.k === 'x')) return onStageInput(li.dataset.c, t);
  if (t.id === 'gpQ' && ui.gp) {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { ui.gp.q = t.value; ui.gp.n = UG_PAGE; galRender(); const i = $('#gpQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
    return;
  }
  if (t.id === 'q') {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { ui.f.q = t.value; S.set('f', ui.f); renderDosenBody(); }, 150);
  }
});

document.addEventListener('toggle', e => {
  if (e.target.classList && e.target.classList.contains('funnel')) S.set('fnOpen', e.target.open);
}, true);

/* ================= PWA ================= */

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !DEMO) {
  window.addEventListener('load', () => {
    const hadCtrl = !!navigator.serviceWorker.controller;   // kunjungan pertama: jangan tampilkan 'versi baru'
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (nw) nw.addEventListener('statechange', () => {
          if (nw.state === 'activated' && hadCtrl)
            toast('Versi baru aplikasi tersedia.', '', { label: 'Muat ulang', fn: () => location.reload() });
        });
      });
    }).catch(() => { });
  });
}

/* ================= DEMO ================= */
function addDemoBar() {
  const b = document.createElement('div');
  b.className = 'demo-bar'; document.body.classList.add('demo');
  b.innerHTML = '<span>🧪 <b>MODE DEMO</b> — data hanya tersimpan di browser ini (tanpa server).</span><button type="button" id="demoReset">Reset data demo</button>';
  document.body.appendChild(b);
  b.querySelector('#demoReset').onclick = () => {
    if (!confirm('Kembalikan data demo ke awal?')) return;
    window.MockApi.reset();
    ['sesi', 'dash', 'queue', 'f', 'tab'].forEach(k => S.del(k));
    Object.keys(localStorage).filter(k => k.indexOf('lb_me_') === 0).forEach(k => localStorage.removeItem(k));
    location.reload();
  };
}

boot();
})();
