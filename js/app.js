/* ==========================================================================
   SISTEM PRE-F 2026 - Aplikasi
   ========================================================================== */
(function () {
  'use strict';
  const E = window.PrefEngine, R = window.PrefReports, IKON = window.IKON, PF = window.PostF;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f2 = v => (+v || 0).toFixed(2);
  const numv = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const intv = v => { const n = parseInt(v, 10); return isFinite(n) ? n : 0; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const VIEW = $('#view');

  /* ------------------------------ STORAN ------------------------------- */
  const LS_INDEX = 'pref2026.index', LSP = id => 'pref2026.p.' + id;
  // Projek terakhir dibuka bagi setiap modul
  const lsLast = m => m === 'postf' ? 'pref2026.last.postf' : 'pref2026.last';
  // modul: 'pref' (Inventori Hutan Sebelum Tebangan) / 'postf' (Selepas Tebangan) / null (laman Sistem Pengurusan Hutan)
  let proj = null, projId = null, view = 'utama', saveTimer = null, SI = null, validasi = null, modul = null;
  const jenisOf = p => p && p.jenis === 'postf' ? 'postf' : 'pref';
  const isPF = () => modul === 'postf';
  const st = {
    plotIdx: 0, fokusPokok: -1, cariPetak: '',
    lap: { jadual: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], baris: 'kumpulan', sembunyiKosong: false, filter: { mode: 'semua' }, faktor: 0 },
    semak: 'semua', spCari: '', spKump: '', smsPilih: null, smsJadual: 0,
    lapPf: { format: ['1A', '1B', '2A', '2B', '2C', '3A', '3B', '3C', '4A', '4B', '4C', '4D', 'INT'] }
  };

  const listProjects = () => { try { return JSON.parse(localStorage.getItem(LS_INDEX)) || []; } catch (e) { return []; } };
  function writeIndex(list) { localStorage.setItem(LS_INDEX, JSON.stringify(list)); }
  function projName(p) { const h = p.header || {}; return E.namaKomp(h.kompatmen) || (h.namaFail || '').trim() || 'Projek tanpa nama'; }
  function saveNow() {
    if (!proj) return;
    proj.dikemaskini = new Date().toISOString();
    try {
      localStorage.setItem(LSP(projId), JSON.stringify(proj));
      const list = listProjects().filter(x => x.id !== projId);
      list.unshift({ id: projId, nama: projName(proj), jenis: jenisOf(proj), kemaskini: proj.dikemaskini, petak: proj.plots.length, pokok: proj.plots.reduce((s, p) => s + p.pokok.length, 0) });
      writeIndex(list);
      localStorage.setItem(lsLast(jenisOf(proj)), projId);
      $('#statusSimpan').textContent = 'Disimpan automatik ' + new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      $('#statusSimpan').textContent = 'GAGAL simpan!';
      toast('Storan pelayar penuh. Sila "Simpan Fail" projek ke cakera dan padam projek lama.', true);
    }
  }
  function touch(rerenderBadge) {
    $('#statusSimpan').textContent = 'Menyimpan…';
    validasi = null;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveTimer = null; saveNow(); updateBadge(); setNama(projName(proj)); }, 500);
    if (rerenderBadge) updateBadge();
  }
  // Simpan segera perubahan yang masih menunggu (sebelum tukar projek / aplikasi ditutup)
  function flushSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; saveNow(); } }
  function openProject(id) {
    flushSave();
    const raw = localStorage.getItem(LSP(id));
    if (!raw) { toast('Projek tidak dijumpai.', true); return false; }
    proj = normalise(JSON.parse(raw)); projId = id; st.plotIdx = 0; validasi = null; rebuildSI();
    setModul(jenisOf(proj), true);
    localStorage.setItem(lsLast(jenisOf(proj)), id);
    setNama(projName(proj));
    updateBadge();
    return true;
  }
  function setProject(p, name) {
    flushSave();
    proj = normalise(p); projId = uid(); st.plotIdx = 0; validasi = null; rebuildSI();
    setModul(jenisOf(proj), true);
    if (name && !proj.header.kompatmen) proj.header.kompatmen = name;
    saveNow(); setNama(projName(proj)); updateBadge();
  }
  function normalise(p) {
    const base = E.newProject();
    p = Object.assign(base, p); p.header = Object.assign(E.newProject().header, p.header || {});
    p.plots = (p.plots || []).map(pl => {
      const q = Object.assign(E.emptyPlot(), pl);
      if (!Array.isArray(pl.abList)) q.abList = E.abRows(Object.assign({}, pl, { abList: undefined }));
      q.rotan = (q.rotan || []).concat([0, 0, 0, 0, 0, 0, 0]).slice(0, 7);
      q.buluh = (q.buluh || []).concat([0, 0, 0]).slice(0, 3);
      q.ab = (q.ab || []).concat([0, 0]).slice(0, 2);
      q.pokok = (q.pokok || []).map(t => Object.assign(E.emptyTree(), t));
      return q;
    });
    return p;
  }
  function rebuildSI() { SI = E.buildSpeciesIndex(proj && proj.customSpecies, proj && proj.customNames); }
  const S = () => E.mergeSettings(proj.settings);
  function getValidasi() { if (!validasi) validasi = jenisOf(proj) === 'postf' ? PF.validate(proj) : E.validate(proj); return validasi; }
  // Tukar modul: paparan menu & nama sistem; projek modul lain ditutup dan projek terakhir modul ini dibuka
  const NAMA_MODUL = { pref: 'Sistem PRE-F', postf: 'Sistem POST-F' };
  function setModul(m, tanpaBuka) {
    modul = m;
    document.body.classList.toggle('modul-postf', m === 'postf');
    document.body.classList.toggle('modul-tiada', !m);
    $$('[data-tab-modul]').forEach(b => b.classList.toggle('aktif', b.dataset.tabModul === m));
    $('.nama-sistem').textContent = m ? NAMA_MODUL[m] : 'Sistem Pengurusan Hutan';
    document.title = m === 'postf' ? 'Sistem POST-F - Inventori Hutan Selepas Tebangan' : (m === 'pref' ? 'Sistem PRE-F - Inventori Hutan Sebelum Tebangan' : 'Sistem Pengurusan Hutan');
    if (tanpaBuka || !m) return;
    if (proj && jenisOf(proj) === m) return;
    flushSave(); proj = null; projId = null; validasi = null; setNama('-'); $('#statusSimpan').textContent = '';
    const last = localStorage.getItem(lsLast(m));
    if (last && localStorage.getItem(LSP(last))) openProject(last);
    updateBadge();
  }
  // Projek baharu mengikut modul semasa
  function projekBaharu() {
    const p = E.newProject();
    if (isPF()) { p.jenis = 'postf'; p.header.tajuk = 'INVENTORI HUTAN SELEPAS TEBANGAN (Post-F Inventory).'; }
    return p;
  }
  function updateBadge() {
    const b = $('#lencanaSemak'); if (!proj) { b.hidden = true; return; }
    const v = getValidasi(); const r = v.filter(x => x.level === 'ralat').length, a = v.length - r;
    if (!v.length) { b.hidden = true; return; }
    b.hidden = false; b.textContent = r || a; b.className = 'lencana' + (r ? '' : ' k'); b.title = `${r} ralat, ${a} amaran`;
  }

  /* -------------------------------- LOGO -------------------------------
     Logo dibaca daripada fail img\logo-negeri.png dan img\logo-perhutanan.png.
     Untuk menukar logo, gantikan fail tersebut (format PNG). */
  const LOGO_FAIL = { negeri: 'img/logo-negeri.png', jabatan: 'img/logo-perhutanan.png' };
  const logoAda = { negeri: null, jabatan: null };
  localStorage.removeItem('pref2026.logo'); // buang logo muat naik versi terdahulu
  function logos() { return { negeri: logoAda.negeri, jabatan: logoAda.jabatan }; }
  window.PrefLogos = logos;
  function applyLogos() {
    const l = logos();
    [['negeri', '#logoAtasNegeri'], ['jabatan', '#logoAtasJabatan']].forEach(([k, id]) => { const im = $(id); if (l[k]) { im.src = l[k]; im.hidden = false; } else { im.hidden = true; im.removeAttribute('src'); } });
  }
  function probeLogoFiles(done) {
    let n = 0; const keys = Object.keys(LOGO_FAIL);
    keys.forEach(k => { const im = new Image(); im.onload = () => { logoAda[k] = LOGO_FAIL[k]; fin(); }; im.onerror = fin; im.src = LOGO_FAIL[k]; });
    function fin() { if (++n === keys.length) done(); }
  }

  /* ------------------------------ UTILITI UI --------------------------- */
  function toast(msg, err) {
    const d = document.createElement('div'); d.className = 'toast' + (err ? ' ralat' : ''); d.textContent = msg;
    $('#toast').appendChild(d); setTimeout(() => d.remove(), err ? 6000 : 3200);
  }
  function modal(title, html, buttons) {
    return new Promise(resolve => {
      const bg = document.createElement('div'); bg.className = 'modal-latar';
      bg.innerHTML = `<div class="modal"><h2>${esc(title)}</h2><div class="isi">${html}</div><div class="kaki">${(buttons || [{ id: 'ok', label: 'OK', cls: 'utama' }]).map(b => `<button class="btn ${b.cls || ''}" data-b="${b.id}">${esc(b.label)}</button>`).join('')}</div></div>`;
      document.body.appendChild(bg);
      const done = id => { const data = {}; $$('[name]', bg).forEach(i => data[i.name] = i.type === 'checkbox' ? i.checked : i.value); bg.remove(); resolve({ id, data }); };
      bg.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) done(b.dataset.b); else if (e.target === bg) done('batal'); });
      bg.addEventListener('keydown', e => { if (e.key === 'Escape') done('batal'); });
      const first = $('input,select,textarea,button.utama', bg); if (first) first.focus();
    });
  }
  const confirmBox = (title, msg, okLabel) => modal(title, `<p>${msg}</p>`, [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: okLabel || 'Ya', cls: 'utama' }]).then(r => r.id === 'ok');
  /* Kunci admin bagi suntingan Senarai Spesies. Kod sumber terbuka, jadi hanya cincangan PBKDF2 kata laluan disimpan.
     Kod baharu dijana dengan halaman "Jana kata laluan admin" (ulang, garam, hash). */
  const ADMIN = { ulang: 310000, garam: '1115ea2d33775066545e4704b221a706', hash: '92d56c2902c2dfb3149ea96225100d85d6a98a0483ca14f75673626f040c9b38' };
  const SS_ADMIN = 'pref2026.admin';
  const isAdmin = () => sessionStorage.getItem(SS_ADMIN) === ADMIN.hash;
  async function semakKataLaluan(kl) {
    const u8 = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(kl), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: u8(ADMIN.garam), iterations: ADMIN.ulang }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === ADMIN.hash;
  }
  let gagalAdmin = 0;
  async function bukaAdmin() {
    if (!(window.crypto && crypto.subtle)) { toast('Pelayar ini tidak menyokong log masuk admin.', true); return false; }
    const p = modal('Log masuk admin', '<p>Masukkan kata laluan admin untuk mengubah Senarai Spesies.</p><label class="f">Kata laluan</label><input type="password" name="kl" autocomplete="current-password">',
      [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Buka kunci', cls: 'utama' }]);
    const inp = $('.modal-latar input[name="kl"]');
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('.modal-latar [data-b="ok"]').click(); } });
    const r = await p; if (r.id !== 'ok' || !r.data.kl) return false;
    if (gagalAdmin >= 3) await new Promise(res => setTimeout(res, 2000 * (gagalAdmin - 2)));   // perlahankan cubaan berulang
    if (await semakKataLaluan(r.data.kl)) { gagalAdmin = 0; sessionStorage.setItem(SS_ADMIN, ADMIN.hash); toast('Kunci dibuka. Mod admin aktif sehingga sistem ditutup.'); return true; }
    gagalAdmin++; toast('Kata laluan salah.', true); return false;
  }
  function download(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('Fail dimuat turun: ' + name);
  }
  function pickFiles(accept, multiple) {
    return new Promise(resolve => {
      const inp = $('#pilihFail'); inp.value = ''; inp.accept = accept || ''; inp.multiple = !!multiple;
      inp.onchange = () => { const fl = Array.from(inp.files || []); inp.multiple = false; resolve(fl); };
      inp.click();
    });
  }
  function pickFile(accept, encoding) {
    return new Promise(resolve => {
      const inp = $('#pilihFail'); inp.value = ''; inp.accept = accept || ''; inp.multiple = false;
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return resolve(null);
        const rd = new FileReader(); rd.onload = () => resolve({ name: f.name, text: rd.result }); rd.onerror = () => resolve(null);
        rd.readAsText(f, encoding || 'utf-8');
      };
      inp.click();
    });
  }
  const safeName = s => (s || 'projek').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 60) || 'projek';
  // Simpan Fail ke FAIL YANG SAMA bagi setiap projek (Chrome / Edge di komputer: File System Access API).
  // Pemegang fail (file handle) disimpan dalam IndexedDB mengikut id projek; simpanan seterusnya menulis ganti fail itu.
  // Pelayar tanpa sokongan (telefon, Firefox, Safari) kekal memuat turun salinan baharu seperti sebelum ini.
  const BOLEH_TULIS = typeof window.showSaveFilePicker === 'function';
  const IDB = (() => {
    let dbP = null;
    const db = () => dbP || (dbP = new Promise((ok, gagal) => { const r = indexedDB.open('sph-fail', 1); r.onupgradeneeded = () => r.result.createObjectStore('pemegang'); r.onsuccess = () => ok(r.result); r.onerror = () => gagal(r.error); }));
    const op = (mod, fn) => db().then(d => new Promise((ok, gagal) => { const tx = d.transaction('pemegang', mod), q = fn(tx.objectStore('pemegang')); tx.oncomplete = () => ok(q && q.result); tx.onerror = () => gagal(tx.error); }));
    return { get: k => op('readonly', s => s.get(k)).catch(() => null), set: (k, v) => op('readwrite', s => s.put(v, k)).catch(() => {}), del: k => op('readwrite', s => s.delete(k)).catch(() => {}) };
  })();
  const JENIS_FAIL = [{ description: 'Fail projek Sistem Pengurusan Hutan', accept: { 'application/json': ['.prefjson'] } }];
  async function tulisPemegang(h, isi) {
    if (await h.queryPermission({ mode: 'readwrite' }) !== 'granted' && await h.requestPermission({ mode: 'readwrite' }) !== 'granted') return false;
    const w = await h.createWritable(); await w.write(isi); await w.close(); return true;
  }
  async function saveProjectFile(sebagai) {
    if (!proj) return;
    saveNow();
    const isi = JSON.stringify(proj, null, 1), nama = safeName(projName(proj)) + '.prefjson', id = projId;
    if (!BOLEH_TULIS) { download(nama, isi, 'application/json'); return; }
    try {
      let h = sebagai ? null : await IDB.get(id);
      if (h) {
        try { if (await tulisPemegang(h, isi)) { toast('Disimpan ke fail yang sama: ' + h.name); return; } }
        catch (e) { h = null; } // fail telah dipindah / dipadam: pilih lokasi semula
      }
      h = await window.showSaveFilePicker({ suggestedName: nama, types: JENIS_FAIL });
      await tulisPemegang(h, isi); await IDB.set(id, h);
      toast('Fail disimpan: ' + h.name + '. Simpanan seterusnya akan dikemas kini dalam fail ini.');
    } catch (e) {
      if (e && e.name === 'AbortError') return; // pengguna batal
      download(nama, isi, 'application/json');
    }
  }

  /* ------------------------------ NAVIGASI ----------------------------- */
  const VIEWS = {};
  // Nama projek & butang Simpan Fail hanya dipaparkan apabila ada projek dibuka
  function setNama(nama) {
    const ada = !!(proj && modul);
    $('#namaProjek').textContent = ada ? nama : '';
    $('#btnSimpanFail').hidden = !ada;
  }
  function go(v, opts) {
    if (!modul && v !== 'bantuan') v = 'kosong';
    if (!proj && v !== 'utama' && v !== 'bantuan' && v !== 'kosong') { toast('Sila buka atau cipta projek dahulu.'); v = 'utama'; }
    if (view === 'data' && proj) cleanEmptyTrees(st.plotIdx);
    view = v; Object.assign(st, opts || {});
    $$('#sidebar a').forEach(a => a.classList.toggle('aktif', a.dataset.v === v));
    menu(false);
    VIEW.scrollTop = 0; window.scrollTo(0, 0);
    VIEWS[v]();
    setNama(proj ? projName(proj) : '');
  }
  // Menu (butang menu) untuk skrin kecil (telefon / tablet)
  function menu(buka) { document.body.classList.toggle('menu-buka', buka === undefined ? !document.body.classList.contains('menu-buka') : buka); }
  $('#btnMenu').addEventListener('click', () => menu());
  $('#latarMenu').addEventListener('click', () => menu(false));
  $('#sidebar').addEventListener('click', e => {
    const t = e.target.closest('[data-tab-modul]');
    if (t) { if (t.dataset.tabModul !== modul) { setModul(t.dataset.tabModul); go('utama'); } return; }
    const a = e.target.closest('a[data-v]'); if (a) go(a.dataset.v);
  });
  $('#btnSimpanFail').addEventListener('click', () => { if (!proj) { toast('Tiada projek dibuka.'); return; } saveProjectFile(); });
  // Buang baris pokok yang langsung tidak diisi
  function cleanEmptyTrees(pi) {
    const p = proj && proj.plots[pi]; if (!p) return;
    const before = p.pokok.length; p.pokok = p.pokok.filter(t => !E.isEmptyTree(t));
    if (p.pokok.length !== before) touch();
  }
  const nPokok = p => p.pokok.filter(t => !E.isEmptyTree(t)).length;
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveProjectFile(e.shiftKey); }
    if (e.ctrlKey && e.key === 'p' && view === 'laporan') { /* biar pelayar cetak */ }
  });

  /* Tiada modul dipilih: butang pilihan Pre-F / Post-F (gaya tab menu sisi) di halaman mula.
     Selepas dipilih, tab Pre-F / Post-F dipaparkan semula di menu sisi. */
  VIEWS.kosong = function () {
    VIEW.innerHTML = `<div class="skrin-kosong"><h1>Sistem Pengurusan Hutan</h1>
      <p class="sub">JABATAN PERHUTANAN NEGERI KELANTAN</p>
      <p>Sila pilih jenis Inventori Hutan.</p>
      <div class="pilih-panel"><div class="pilih-tab">
        <button type="button" data-pilih-modul="pref"><b>Pre-F</b><small>Sebelum tebangan</small></button>
        <button type="button" data-pilih-modul="postf"><b>Post-F</b><small>Selepas tebangan</small></button>
      </div></div></div>`;
    $$('[data-pilih-modul]', VIEW).forEach(b => b.onclick = () => { setModul(b.dataset.pilihModul); go('utama'); menu(false); });
  };

  /* ================================ UTAMA ============================== */
  let semuaProjek = false;
  VIEWS.utama = function () {
    // Senarai projek: projek dibuka dahulu, kemudian ikut tarikh dikemaskini terkini; 5 terkini sahaja kecuali "Lihat semua"
    const masa = p => +new Date(p.kemaskini) || 0;
    const list = listProjects().filter(x => (x.jenis || 'pref') === modul).sort((a, b) => (b.id === projId) - (a.id === projId) || masa(b) - masa(a));
    const HAD = 5, papar = semuaProjek ? list : list.slice(0, HAD);
    const s = proj ? E.stats(proj) : null;
    const v = proj ? getValidasi() : [];
    const ral = v.filter(x => x.level === 'ralat').length;
    const amr = v.length - ral;
    const h = proj ? proj.header : {};
    // Kepala "Daftar Kompartmen": nombor kompartmen dipaparkan dalam petak sendiri
    const kompPenuh = proj ? projName(proj) : '';
    const kompNo = kompPenuh.replace(/^\s*KOMPARTMEN\s*/i, '') || kompPenuh;
    const tarikh = d => { const t = new Date(d); return isNaN(t) ? '-' : t.toLocaleDateString('ms-MY') + ' · ' + t.toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit' }); };
    const sel = (lbl, nilai) => `<div><div class="lbl">${lbl}</div><div class="nilai">${nilai || '<span class="nota">-</span>'}</div></div>`;
    const jumPokok = s ? s.big + s.mid + s.small : 0;
    const pct = n => jumPokok ? Math.round(n / jumPokok * 100) : 0;
    const lejar = !proj ? '' : `<div class="lejar">
        <div class="kira"><div class="lbl">Petak</div><div class="angka">${s.plots}</div></div>
        <div class="kira"><div class="lbl">Garisan</div><div class="angka">${s.garisan}</div></div>
        <div class="taburan"><div class="tj"><div class="lbl">Taburan pokok mengikut julat diameter</div><span>${jumPokok ? `Jumlah ${jumPokok} pokok` : 'Belum ada data pokok'}</span></div>
          <div class="palang">${jumPokok ? `<i class="p1" style="width:${s.big / jumPokok * 100}%"></i><i class="p2" style="width:${s.mid / jumPokok * 100}%"></i><i class="p3" style="width:${s.small / jumPokok * 100}%"></i>` : ''}</div>
          <div class="petunjuk"><div><i class="p1"></i>≥ 30 cm <b>${s.big}</b> <em>${pct(s.big)}%</em></div><div><i class="p2"></i>15 - 30 cm <b>${s.mid}</b> <em>${pct(s.mid)}%</em></div><div><i class="p3"></i>5 - 15 cm <b>${s.small}</b> <em>${pct(s.small)}%</em></div></div></div></div>`;
    // Aliran kerja: kad langkah boleh klik dengan status; langkah seterusnya diserlahkan
    const kawasanLengkap = proj && h.jabatan && h.kompatmen && +h.keluasan > 0;
    const seterus = !proj ? 0 : !kawasanLengkap ? 1 : !s.plots ? 2 : ral ? 3 : 4;
    const st = (cls, teks, tanda) => `<span class="st ${cls}">${tanda ? IKON('tanda') : ''}${teks}</span>`;
    const langkah = [
      { go: 'kawasan', ik: 'kawasan', t: 'Maklumat Kawasan', d: 'Tajuk laporan dan keluasan.', st: !proj ? '' : kawasanLengkap ? st('ok', 'Lengkap', 1) : st('am', 'Belum lengkap') },
      { go: 'data', ik: 'data', t: 'Kemasukan Data', d: isPF() ? 'Kad Inventori mengikut garisan & petak.' : 'Borang lapangan mengikut garisan & petak.', st: !proj ? '' : s.plots ? st('ok', s.plots + ' petak', 1) : st('bl', 'Belum ada data') },
      { go: 'semakan', ik: 'semakan', t: 'Semakan Data', d: 'Betulkan ralat kod, diameter dan urutan.', st: !proj || !s.plots ? '' : ral ? st('ra', '● ' + ral + ' ralat') : amr ? st('am', '● ' + amr + ' amaran') : st('ok', 'Tiada ralat', 1) },
      { go: isPF() ? 'laporanPf' : 'laporan', ik: 'laporan', t: isPF() ? 'Laporan Format 1 - 4' : 'Laporan Jadual 1 - 12', d: 'Jana, cetak / PDF atau eksport Excel.', st: !proj || !s.plots ? '' : ral ? st('bl', 'Betulkan ralat dahulu') : st('ok', 'Sedia dijana →') },
      isPF() ? { go: 'rawatan', ik: 'rawatan', t: 'Rawatan Silvikultur', d: 'Carta aliran dan Jadual A, B, C.', st: !proj || !s.plots ? '' : st('bl', 'Selepas laporan') }
        : { go: 'sms', ik: 'hadBatas', t: 'Had Batas Tebangan', d: 'Bandingkan opsyen dan lihat cadangan.', st: !proj || !s.plots ? '' : st('bl', 'Selepas laporan') }
    ];
    VIEW.innerHTML = `
      ${proj ? `<section class="daftar">
        <div class="kepala"><div class="kiri"><div class="organisasi">${esc(h.jabatan || 'JABATAN PERHUTANAN')}</div><div class="jenis">${isPF() ? 'Inventori Hutan Selepas Tebangan (Post-F)' : 'Inventori Hutan Sebelum Tebangan (Pre-F)'}</div></div>
          <div class="nombor"><small>KOMPARTMEN</small><div class="no${kompNo.length > 8 ? ' panjang' : ''}" title="${esc(kompPenuh)}">${esc(kompNo)}</div></div></div>
        <div class="sel">
          ${sel('Hutan Simpan', esc(h.hsk))}${sel('Jajahan / Daerah', esc(h.daerah))}${sel('Keluasan', +h.keluasan ? f2(h.keluasan) + ' ha' : '')}${sel('Dikemaskini', tarikh(proj.dikemaskini))}
          <div class="tindakan"><button class="btn" data-go="kawasan">${IKON('sunting')} Kemaskini</button></div></div>
      </section>${lejar}`
      : `<h1 style="margin-bottom:6px">${isPF() ? 'Sistem Inventori Hutan Selepas Tebangan (Post-F)' : 'Sistem Inventori Hutan Sebelum Tebangan (Pre-F)'}</h1>
        <div class="makluman info" style="margin-top:12px">Tiada projek dibuka. ${isPF() ? 'Cipta projek baharu atau import fail projek.' : 'Cipta projek baharu (fail kad banci Excel boleh dipilih terus semasa mencipta projek), atau import fail projek.'}</div>`}
      <section class="kad projek-kad">
        <div class="kp"><h2>Projek</h2><span class="kiraan">${list.length}</span><div class="ruang"></div>
          <button class="btn utama" id="bBaru">+ Projek baharu</button>
          <button class="btn" id="bBukaFail">${IKON('importFail')} Import fail</button>
          <button class="btn" id="bSandar" ${list.length ? '' : 'disabled'}>${IKON('simpan')} Sandaran semua</button>
          <button class="btn teks" id="bContoh">Muat data contoh</button></div>
        ${list.length ? `<div class="lebar"><table class="senarai-projek"><thead><tr><th>Nama projek</th><th class="n">Petak</th><th class="n">Pokok</th><th>Dikemaskini</th><th class="tdk">Tindakan</th></tr></thead><tbody>
          ${papar.map(p => `<tr class="${p.id === projId ? 'aktif' : ''}"><td><div class="nama"><b>${esc(p.nama)}</b>${p.id === projId ? '<span class="tag ok">Dibuka</span>' : ''}</div></td>
            <td class="n">${p.petak || 0}</td><td class="n">${p.pokok || 0}</td><td>${tarikh(p.kemaskini)}</td>
            <td class="tdk"><button class="ib" data-buka="${p.id}" title="Buka" aria-label="Buka">${IKON('folder')}</button><button class="ib" data-salin="${p.id}" title="Salin" aria-label="Salin">${IKON('salin')}</button><button class="ib bahaya" data-padam="${p.id}" title="Padam" aria-label="Padam">${IKON('padam')}</button></td></tr>`).join('')}
          </tbody></table></div>${list.length > HAD ? `<button class="lihat-semua" id="bSemuaProjek">${semuaProjek ? 'Tunjuk 5 terkini sahaja' : `Lihat semua projek (${list.length})`}</button>` : ''}` : '<div class="kosong">Belum ada projek.</div>'}
        <div class="kaki-nota">${IKON('info')}<div>Projek disimpan automatik dalam storan pelayar pada peranti ini. Gunakan <b>Simpan Fail</b> (Ctrl+S) untuk menyimpan salinan projek yang dibuka${BOLEH_TULIS ? ' (di komputer, simpanan seterusnya dikemas kini dalam fail yang sama; Ctrl+Shift+S untuk simpan sebagai fail lain)' : ''}, atau <b>Sandaran semua</b> untuk menyimpan semua projek dalam satu fail. Kedua-duanya boleh dibuka semula melalui <b>Import fail</b>, termasuk di peranti lain.</div></div>
      </section>
      <div class="tajuk-seksyen"><h2>Aliran kerja</h2><span class="nota">${proj ? 'Klik langkah untuk terus ke halaman berkenaan' : 'Buka atau cipta projek untuk bermula'}</span></div>
      <div class="langkah">${langkah.map((l, i) => `<button class="lk${seterus === i + 1 ? ' seterus' : ''}" data-go="${l.go}"><span class="no">${i + 1}</span><span class="ikw w-${l.ik}">${IKON_WARNA(l.ik)}</span><b>${l.t}</b><small>${l.d}</small>${l.st}</button>`).join('')}</div>`;
    $$('[data-go]', VIEW).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(b.dataset.go); }));
    const bSemua = $('#bSemuaProjek'); if (bSemua) bSemua.onclick = () => { semuaProjek = !semuaProjek; go('utama'); };
    $('#bBaru').onclick = newProjectDialog;
    $('#bBukaFail').onclick = openProjectFile;
    $('#bSandar').onclick = backupAllProjects;
    $('#bContoh').onclick = () => { if (isPF()) { setProject(PF.sampleProject()); toast('Data contoh Post-F (rekaan) dimuatkan: 48 petak.'); go('utama'); } else loadSample(); };
    $$('[data-buka]', VIEW).forEach(b => b.onclick = () => { if (openProject(b.dataset.buka)) { toast('Projek dibuka.'); go('utama'); } });
    $$('[data-salin]', VIEW).forEach(b => b.onclick = () => {
      const raw = localStorage.getItem(LSP(b.dataset.salin)); if (!raw) return;
      const p = JSON.parse(raw); p.header.kompatmen = (p.header.kompatmen || 'Projek') + ' (salinan)'; setProject(p); toast('Salinan projek dicipta.'); go('utama');
    });
    $$('[data-padam]', VIEW).forEach(b => b.onclick = async () => {
      const it = listProjects().find(x => x.id === b.dataset.padam);
      if (!await confirmBox('Padam projek', `Padam projek <b>${esc(it ? it.nama : '')}</b> daripada komputer ini? Tindakan ini tidak boleh dibatalkan. Pastikan anda telah menyimpan fail sandaran jika perlu.`, 'Padam')) return;
      if (projId === b.dataset.padam) { clearTimeout(saveTimer); saveTimer = null; } else flushSave();
      localStorage.removeItem(LSP(b.dataset.padam)); IDB.del(b.dataset.padam); writeIndex(listProjects().filter(x => x.id !== b.dataset.padam));
      if (projId === b.dataset.padam) { proj = null; projId = null; setNama('-'); $('#statusSimpan').textContent = ''; updateBadge(); }
      go('utama');
    });
  };

  /* ------------------- Senarai Hutan Simpan Kekal (data_hsk.js) ------------------- */
  function hskMap() {
    const m = new Map();
    Object.entries(window.PREF_HSK || {}).forEach(([j, arr]) => arr.forEach(n => { if (!m.has(n)) m.set(n, []); if (m.get(n).indexOf(j) < 0) m.get(n).push(j); }));
    return m;
  }
  // Senarai juntai bawah (dropdown) - sentiasa memaparkan semua pilihan.
  const up = s => String(s || '').trim().toUpperCase();
  function daerahOptions(cur) {
    const js = Object.keys(window.PREF_HSK || {}), c = up(cur);
    return `<option value="">- Pilih -</option>` + js.map(j => `<option value="${esc(j)}" ${j === c ? 'selected' : ''}>${esc(j)}</option>`).join('') +
      (c && js.indexOf(c) < 0 ? `<option value="${esc(c)}" selected>${esc(c)} (nilai sedia ada)</option>` : '');
  }
  // Pilihan HSK dikumpul mengikut jajahan; jika jajahan dipilih, hanya HSK jajahan itu dipaparkan
  function hskOptions(cur, jaj) {
    const all = window.PREF_HSK || {}, j = up(jaj), c = up(cur);
    const groups = all[j] ? [j] : Object.keys(all);
    let found = false;
    let html = '<option value="">- Pilih -</option>';
    groups.forEach(g => {
      html += `<optgroup label="${esc(g)}">` + [...new Set(all[g])].sort().map(n => {
        const sel = n === c && !found; if (sel) found = true;
        return `<option value="${esc(n)}" ${sel ? 'selected' : ''}>${esc(n)}</option>`;
      }).join('') + '</optgroup>';
    });
    // nilai lama yang tiada dalam senarai dikekalkan supaya tidak hilang
    return html + (c && !found ? `<option value="${esc(c)}" selected>${esc(c)} (nilai sedia ada)</option>` : '');
  }
  function hskJajahan(n) { return hskMap().get(up(n)) || []; }
  function hskNota(n) {
    if (!n) return `Pilih daripada senarai ${hskMap().size} HSK Kelantan.`;
    const j = hskJajahan(n);
    return j.length ? `✓ Dalam senarai HSK · ${j.join(' / ')}` : '⚠ Tiada dalam senarai HSK.';
  }
  // Ikat dropdown HSK + Daerah. el = bekas; onSet(hsk, daerah) dipanggil setiap kali nilai berubah.
  function bindHskDaerah(el, onSet) {
    const sH = $('[data-sel="hsk"]', el), sD = $('[data-sel="daerah"]', el), nota = $('[data-sel="hskNota"]', el);
    const sync = () => { if (nota) nota.textContent = hskNota(sH.value); onSet(sH.value, sD.value); };
    sH.addEventListener('change', () => {
      const j = hskJajahan(sH.value);
      if (j.length === 1 && !sD.value) { sD.innerHTML = daerahOptions(j[0]); sH.innerHTML = hskOptions(sH.value, j[0]); toast('Daerah diisi: ' + j[0]); }
      sync();
    });
    sD.addEventListener('change', () => {
      let cur = sH.value; const j = hskJajahan(cur);
      // HSK dalam senarai tetapi bukan dalam jajahan baharu -> kosongkan supaya boleh pilih semula
      if (j.length && (window.PREF_HSK || {})[sD.value] && j.indexOf(sD.value) < 0) cur = '';
      sH.innerHTML = hskOptions(cur, sD.value); sync();
    });
  }
  const hskFieldsHTML = (h, labelH, labelD) => ({
    hsk: `<label class="f">${labelH}</label><select data-sel="hsk" name="hsk">${hskOptions(h.hsk, h.daerah)}</select>`,
    daerah: `<label class="f">${labelD}</label><select data-sel="daerah" name="daerah">${daerahOptions(h.daerah)}</select>`
  });

  const TEMPLAT_PF = '<a href="templat/Kad_Inventori_Post-F.xlsx" download>Muat turun Kad Inventori Post-F</a>';
  const TEMPLAT_PREF = '<a href="templat/Kad_Inventori_Pre-F.xlsx" download>Muat turun Kad Inventori Pre-F</a>';
  async function newProjectDialog() {
    const F = hskFieldsHTML({ hsk: '', daerah: '' }, 'Hutan Simpan Kekal', 'Daerah / Jajahan');
    const pr = modal('Projek baharu', `
      <div class="medan"><label class="f">Jabatan</label><input type="text" name="jabatan" value="JABATAN PERHUTANAN NEGERI KELANTAN"></div>
      <div class="medan">${F.daerah}</div>
      <div class="medan">${F.hsk}</div>
      <div class="medan"><label class="f">No. Kompartmen</label><input type="text" name="kompatmen" placeholder="cth. 64"></div>
      <div class="medan"><label class="f">Keluasan (ha)</label><input type="number" step="0.01" name="keluasan"></div>
      <div class="medan"><label class="f">Kad banci Excel (pilihan) - garisan, petak & pokok diisi automatik</label>
        <input type="file" id="kadBaru" accept=".xlsx" multiple><div class="nota">${isPF() ? `Boleh pilih beberapa fail .xlsx sekali gus (Kad Inventori Hutan Selepas Tebangan). ${TEMPLAT_PF}` : `Boleh pilih beberapa fail .xlsx sekali gus (Kad Inventori Pre-F). ${TEMPLAT_PREF}`}</div></div>`,
      [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Cipta', cls: 'utama' }]);
    bindHskDaerah($('.modal'), () => {});
    // Huruf besar automatik semasa menaip (seperti Maklumat Kawasan)
    $$('.modal input[type="text"]').forEach(i => i.addEventListener('input', () => { const p = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(p, p); }));
    let failKad = [];
    if ($('#kadBaru')) $('#kadBaru').addEventListener('change', e => { failKad = Array.from(e.target.files || []); });
    const r = await pr;
    if (r.id !== 'ok') return;
    const cipta = () => {
      const p = projekBaharu();
      p.header.jabatan = r.data.jabatan.toUpperCase(); p.header.kompatmen = E.noKomp(r.data.kompatmen.toUpperCase()); p.header.hsk = r.data.hsk.toUpperCase(); p.header.daerah = r.data.daerah.toUpperCase();
      if (!p.header.daerah && hskJajahan(p.header.hsk).length === 1) p.header.daerah = hskJajahan(p.header.hsk)[0]; p.header.keluasan = numv(r.data.keluasan);
      setProject(p); toast('Projek baharu dicipta.');
    };
    // Dengan kad banci: ringkasan & amaran dipaparkan dahulu; projek dicipta hanya selepas disahkan
    if (failKad.length) { await importKadFlow('tambah', failKad, false, cipta); return; }
    cipta(); go('data');
  }
  // Sandaran semua projek dalam satu fail (.prefjson, format PREF-2026-SANDARAN)
  function backupAllProjects() {
    saveNow();
    const all = listProjects().map(x => { try { return JSON.parse(localStorage.getItem(LSP(x.id))); } catch (e) { return null; } }).filter(Boolean);
    if (!all.length) { toast('Tiada projek untuk disandarkan.', true); return; }
    const d = new Date(); download(`PREF_sandaran_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.prefjson`, JSON.stringify({ format: 'PREF-2026-SANDARAN', projek: all }), 'application/json');
  }

  async function openProjectFile() {
    // tiada penapis jenis fail: telefon Android tidak mengenali sambungan .prefjson
    // Komputer (Chrome/Edge): pemegang fail diingati supaya Simpan Fail seterusnya menulis ganti fail yang dibuka
    let f = null, h = null;
    if (typeof window.showOpenFilePicker === 'function') {
      try { [h] = await window.showOpenFilePicker(); const fl = await h.getFile(); f = { name: fl.name, text: await fl.text() }; }
      catch (e) { if (e && e.name === 'AbortError') return; f = null; h = null; }
    }
    if (!f) f = await pickFile(''); if (!f) return;
    try {
      const p = JSON.parse(f.text);
      if (Array.isArray(p.projek)) { // fail sandaran penuh
        p.projek.forEach(x => setProject(x)); toast(`${p.projek.length} projek dipulihkan.`); go('utama'); return;
      }
      if (!p.plots) throw new Error('format');
      // fail yang sama sudah dibuka sebelum ini: kemas kini projek itu, bukan cipta projek pendua
      const sama = h && (await Promise.all(listProjects().map(async x => { const g = await IDB.get(x.id); return g && await g.isSameEntry(h) ? x.id : null; }))).find(Boolean);
      if (sama) { flushSave(); proj = normalise(p); projId = sama; st.plotIdx = 0; validasi = null; rebuildSI(); setModul(jenisOf(proj), true); saveNow(); setNama(projName(proj)); updateBadge(); localStorage.setItem(lsLast(jenisOf(proj)), sama); }
      else setProject(p);
      if (h) IDB.set(projId, h);
      toast(`Fail projek ${jenisOf(p) === 'postf' ? 'Post-F' : 'Pre-F'} dibuka: ${f.name}`); go('utama');
    } catch (e) { toast('Fail bukan fail projek PRE-F yang sah.', true); }
  }

  /* ------------------------- IMPORT KAD BANCI (EXCEL) ------------------------ */
  async function importKadFlow(mode, files, senyap, cipta) {
    files = files || await pickFiles('.xlsx', true);
    if (!files || !files.length) return;
    const semua = [], gagal = [];
    for (const f of files) {
      try { (await window.PrefKadBanci.bacaFail(f, isPF() ? 'postf' : 'pref')).forEach(k => semua.push(k)); }
      catch (e) { gagal.push(`${f.name}: ${e.message || e}`); }
    }
    if (!semua.length) { toast(gagal[0] || (isPF() ? 'Tiada Kad Inventori Hutan Selepas Tebangan dijumpai dalam fail ini (guna templat kad Excel Post-F).' : 'Tiada kad Pre-F dijumpai dalam fail ini.'), true); return; }
    const res = window.PrefKadBanci.gabung(semua);
    const nPokok = res.plots.reduce((s, p) => s + p.pokok.length, 0), nAb = res.plots.reduce((s, p) => s + p.abList.length, 0);
    const amaran = gagal.concat(res.amaran);
    // petak dalam kad yang sudah wujud dalam projek semasa (garisan & petak sama)
    const sudahAda = proj && !cipta ? res.plots.filter(n => proj.plots.some(x => x.g === n.g && x.p === n.p)) : [];
    if (mode === 'tambah' && sudahAda.length) mode = 'kemaskini';
    if (!senyap) {
      const ok = await modal(cipta ? 'Projek baharu - semak kad banci' : 'Import Kad Banci', `
        <p><b>${files.length}</b> fail, <b>${res.kad}</b> kad: <b>${res.plots.length}</b> petak, <b>${nPokok}</b> pokok, <b>${nAb}</b> rekod anak ${isPF() ? 'pokok/benih' : 'benih'}.</p>
        <div class="nota" style="margin-bottom:8px">${res.plots.map(p => `Garisan ${p.g} Petak ${p.p} (${p.pokok.length} pokok)`).slice(0, 8).join(' · ')}${res.plots.length > 8 ? ' …' : ''}</div>
        ${amaran.length ? `<div class="makluman amaran">${amaran.slice(0, 6).map(esc).join('<br>')}${amaran.length > 6 ? `<br>… dan ${amaran.length - 6} lagi` : ''}</div>` : ''}
        ${cipta ? '' : `<div class="medan"><label class="f">Tindakan</label><select name="mode">
          ${proj ? '' : `<option value="baru" selected>Cipta projek baharu</option>`}
          ${proj ? `<option value="kemaskini" ${mode === 'kemaskini' ? 'selected' : ''}>Kemas kini petak dalam projek semasa (ganti petak yang sama, tambah petak baharu)</option>
          <option value="tambah" ${mode === 'tambah' ? 'selected' : ''}>Gabung ke petak sedia ada (pokok ditambah, bukan diganti)</option>
          <option value="ganti">Ganti SEMUA data projek semasa</option>` : ''}
        </select></div>`}
        ${sudahAda.length ? `<div class="makluman info"><b>${sudahAda.length} petak</b> dalam kad ini sudah ada dalam projek (${sudahAda.slice(0, 5).map(p => `G${p.g}/P${p.p}`).join(', ')}${sudahAda.length > 5 ? ' …' : ''}). Pilih <b>Kemas kini petak</b> jika kad telah dibetulkan, supaya data lama diganti dan pokok tidak berganda.</div>` : ''}
        <p class="nota">Kad dengan garisan & petak yang sama dalam fail yang dipilih digabungkan ke petak yang sama.</p>`,
        [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: cipta ? 'Cipta projek' : 'Import', cls: 'utama' }]);
      if (ok.id !== 'ok') return;
      if (!cipta) mode = ok.data.mode;
    }
    if (cipta) { cipta(); mode = 'tambah'; }
    const baru = res.plots.map(pl => Object.assign(E.emptyPlot(), pl, { pokok: pl.pokok.map(t => Object.assign(E.emptyTree(), t)) }));
    if (mode === 'baru' || !proj) {
      const p = projekBaharu(); p.header.jabatan = 'JABATAN PERHUTANAN NEGERI KELANTAN'; p.plots = baru; setProject(p);
    } else if (mode === 'ganti') { proj.plots = baru; }
    else if (mode === 'kemaskini') {
      // ganti petak yang sama garisan/petak dengan data kad terkini; petak lain kekal
      baru.forEach(n => {
        const i = proj.plots.findIndex(x => x.g === n.g && x.p === n.p);
        if (i < 0) { proj.plots.push(n); return; }
        n.nota = n.nota || proj.plots[i].nota; proj.plots[i] = n;
      });
      proj.plots.sort((a, b) => a.g - b.g || a.p - b.p);
    }
    else {
      baru.forEach(n => {
        const ada = proj.plots.find(x => x.g === n.g && x.p === n.p);
        if (!ada) { proj.plots.push(n); return; }
        ada.pokok = ada.pokok.filter(t => !E.isEmptyTree(t)).concat(n.pokok); ada.abList = (ada.abList || []).concat(n.abList);
        if (isPF()) { ['bertam', 'bulr', 'palma', 'resam', 'halia', 'pisang'].forEach(k => ada[k] = Math.max(ada[k] || 0, n[k] || 0)); return; }
        ada.bertam += n.bertam; ada.palma += n.palma; ada.resam = Math.max(ada.resam, n.resam);
        n.rotan.forEach((v, i) => ada.rotan[i] += v); n.buluh.forEach((v, i) => ada.buluh[i] += v);
      });
      proj.plots.sort((a, b) => a.g - b.g || a.p - b.p);
    }
    const h = proj.header;
    if (!h.ketuaPasukan && res.ketuaPasukan) h.ketuaPasukan = res.ketuaPasukan.toUpperCase();
    if (!h.tarikhInventori && res.tarikh) h.tarikhInventori = res.tarikh;
    if (!h.kompatmen && res.komp) h.kompatmen = String(res.komp);
    st.plotIdx = 0; validasi = null; saveNow(); updateBadge(); setNama(projName(proj));
    toast(`Import kad banci selesai: ${res.plots.length} petak, ${nPokok} pokok.`);
    if (senyap && amaran.length) toast(amaran.length + ' amaran semasa import - lihat Semakan Data.', true);
    go('semakan');
  }

  /* ---------------------------- DATA CONTOH ---------------------------- */
  function loadSample() {
    let seed = 20261126; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const dip = E.DATA.species.filter(s => s.d === 10).map(s => s.k), nd = E.DATA.species.filter(s => s.d === 11).map(s => s.k);
    const p = E.newProject();
    Object.assign(p.header, { jabatan: 'JABATAN PERHUTANAN NEGERI KELANTAN', hsk: 'HSK CONTOH', kompatmen: '99 (DATA CONTOH)', daerah: 'JAJAHAN KELANTAN TIMUR', tambahan: 'DATA REKAAN UNTUK LATIHAN SAHAJA', keluasan: 120, namaFail: 'CONTOH' });
    for (let g = 1; g <= 5; g++) for (let q = 1; q <= 12; q++) {
      const pl = E.emptyPlot(g, q);
      const nb = 3 + Math.floor(rnd() * 7);
      for (let i = 0; i < nb; i++) {
        const d = Math.round((30 + Math.pow(rnd(), 2.2) * 85) * 10) / 10;
        const t = E.emptyTree(rnd() < 0.42 ? pick(dip) : pick(nd), d);
        t.balak = Math.max(1, Math.min(5, Math.round(d / 22 + rnd() - 0.3))); t.kual = rnd() < 0.62 ? 1 : (rnd() < 0.85 ? 2 : 3);
        if (rnd() < 0.18) { t.pd = 2 + Math.floor(rnd() * 9); t.pk = rnd() < 0.6 ? 1 : 0; }
        pl.pokok.push(t);
      }
      const ns = Math.floor(rnd() * 5);
      for (let i = 0; i < ns; i++) { const t = E.emptyTree(rnd() < 0.3 ? pick(dip) : pick(nd), Math.round((15 + rnd() * 14.9) * 10) / 10); t.sb = 1 + Math.floor(rnd() * 3); if (rnd() < 0.1) { t.pd = 2 + Math.floor(rnd() * 4); t.pk = rnd() < 0.5 ? 1 : 0; } pl.pokok.push(t); }
      const nk = Math.floor(rnd() * 4);
      for (let i = 0; i < nk; i++) { const t = E.emptyTree(pick(nd), Math.round((5 + rnd() * 9.9) * 10) / 10); t.sb = 1 + Math.floor(rnd() * 3); pl.pokok.push(t); }
      pl.bertam = Math.floor(rnd() * 6); pl.palma = Math.floor(rnd() * 3); pl.resam = rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 5);
      pl.rotan = pl.rotan.map(() => rnd() < 0.3 ? Math.floor(rnd() * 5) : 0); pl.buluh = pl.buluh.map(() => rnd() < 0.15 ? Math.floor(rnd() * 8) : 0);
      pl.abList = [{ sp: pick(nd), a: Math.floor(rnd() * 4), b: Math.floor(rnd() * 8) }, { sp: pick(dip), a: Math.floor(rnd() * 3), b: Math.floor(rnd() * 5) }].filter(r => r.a || r.b);
      p.plots.push(pl);
    }
    setProject(p); toast('Data contoh (rekaan) dimuatkan: 60 petak.'); go('utama');
  }

  /* ========================== MAKLUMAT KAWASAN ========================= */
  VIEWS.kawasan = function () {
    const h = proj.header;
    const fld = (k, lbl, ph, type, nota) => `<div class="medan"><label class="f">${lbl}</label><input type="${type || 'text'}" ${type === 'number' ? 'step="0.01"' : ''} data-h="${k}" value="${esc(k === 'kompatmen' ? E.noKomp(h[k]) : h[k])}" placeholder="${esc(ph || '')}">${nota ? `<div class="nota" style="margin-top:3px">${nota}</div>` : ''}</div>`;
    const F = hskFieldsHTML(h, 'Baris 3 - Hutan Simpan Kekal', 'Baris 5 - Daerah / Jajahan');
    VIEW.innerHTML = `<h1>Maklumat Kawasan</h1><p class="sub">Maklumat ini dicetak pada Header setiap jadual laporan.</p>
      <div class="grid g2"><div class="kad" id="kadTajuk"><h2>Tajuk laporan</h2>
        ${fld('jabatan', 'Baris 1 - Jabatan', 'JABATAN PERHUTANAN NEGERI ...')}
        ${fld('tajuk', 'Baris 2 - Tajuk', 'INVENTORI HUTAN SEBELUM TEBANGAN (Pre-F Inventory).')}
        <div class="medan">${F.hsk}</div>
        ${fld('kompatmen', 'Baris 4 - No. Kompartmen', 'cth. 64')}
        <div class="medan">${F.daerah}</div>
        ${fld('tambahan', 'Baris 6 - Tambahan (pilihan)', '')}
      </div><div class="kad"><h2>Maklumat lain</h2>
        ${fld('keluasan', 'Keluasan kawasan (ha)', '', 'number')}
        ${fld('namaFail', 'Nama Fail / Syarikat', '')}
        ${fld('tarikhInventori', 'Tarikh inventori', '', 'date')}
        ${fld('ketuaPasukan', 'Ketua pasukan / pegawai', '')}
      </div></div>`;
    $$('[data-h]', VIEW).forEach(i => i.addEventListener('input', () => {
      proj.header[i.dataset.h] = i.type === 'number' ? numv(i.value) : (i.type === 'date' ? i.value : i.value.toUpperCase());
      if (i.dataset.h === 'kompatmen') proj.header.kompatmen = E.noKomp(proj.header.kompatmen);
      if (i.type === 'text') { const p = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(p, p); }
      touch();
    }));
    bindHskDaerah($('#kadTajuk'), (hsk, daerah) => { proj.header.hsk = hsk; proj.header.daerah = daerah; touch(); });  };

  /* =========================== KEMASUKAN DATA ========================== */
  const KAT = d => d >= 30 ? ['B', '≥30'] : d >= 15 ? ['S', '15-30'] : d >= 5 ? ['K', '5-15'] : ['X', '-'];
  const spName = code => { const s = SI.byCode.get(+code); return s ? SI.names[s.n] : null; };
  const TCOLS = ['sp', 'd', 'balak', 'kual', 'pd', 'pk', 'sb'];
  const TCOLS_PF = ['sp', 'd', 'balak', 'kual', 'st', 'sl', 'un', 'pj', 'sb'];
  const tcols = () => isPF() ? TCOLS_PF : TCOLS;
  // Post-F: kelas mengikut tajuk kad (>45, >30-45, >15-30, >5-15 cm)
  const KAT_PF = d => { const k = PF.kelas(d); return [{ P45: 'B', P30: 'B', P15: 'S', P5: 'K', X: 'X' }[k] || 'X', k ? PF.LABEL_KELAS[k] : '-']; };
  const besarPF = t => t.d > 15, kecilPF = t => t.d > 5 && t.d <= 15;
  function tandaKosongPF(t) {
    const ada = !E.isEmptyTree(t), b = ada && besarPF(t), k = ada && kecilPF(t);
    return { sp: ada && !t.sp ? 'salah' : '', d: ada && !(t.d > 0) ? 'salah' : '',
      balak: b && !t.balak ? 'amaran' : '', kual: b && !t.kual ? 'amaran' : '', st: b && !t.st ? 'amaran' : '', un: b && !t.un ? 'amaran' : '', sb: k && !t.sb ? 'amaran' : '' };
  }
  const rsTag = sp => sp && PF.rsSet(proj).has(+sp) ? ' <span class="tag ok" title="Jenis RS (Daftar Membanci Pemulihan 1982)">RS</span>' : '';
  function treeRowPF(t, i) {
    const nm = t.sp ? spName(t.sp) : ''; const tk = tandaKosongPF(t);
    const b = !(t.d > 0) || besarPF(t), k = !(t.d > 0) || kecilPF(t);
    const inp = (c, v, cls, extra) => `<input type="text" inputmode="decimal" class="${cls} ${tk[c] || ''}" data-c="${c}" data-ti="${i}" value="${v ? esc(v) : ''}" ${extra || ''} ${tk[c] ? 'title="Ruangan ini belum diisi"' : ''}>`;
    const dis = (ok, v) => !ok && !v ? 'disabled' : '';
    const [kc, kl] = KAT_PF(t.d);
    return `<tr data-ti="${i}"><td class="nota no">${i + 1}</td><td class="kls"><span class="kat ${kc}">${kl}</span></td>
      <td data-l="Kod spesies">${inp('sp', t.sp, 'w-sp' + (t.sp && !nm ? ' salah' : ''), 'list="dlSpesies" autocomplete="off"')}</td>
      <td class="nama ${t.sp && !nm ? 'x' : ''}" data-l="Nama spesies" title="${esc(nm || '')}">${t.sp ? (nm ? esc(nm) + rsTag(t.sp) : '✗ Kod tiada dalam senarai') : ''}</td>
      <td data-l="Diameter (cm)">${inp('d', t.d, 'w-d')}</td>
      <td data-l="Bil. balak">${inp('balak', t.balak, 'w-s', dis(b, t.balak))}</td>
      <td data-l="Kualiti">${inp('kual', t.kual, 'w-s', dis(b, t.kual))}</td>
      <td data-l="Status">${inp('st', t.st, 'w-s', dis(b, t.st))}</td>
      <td data-l="Silara">${inp('sl', t.sl, 'w-s', dis(b, t.sl))}</td>
      <td data-l="Unggul">${inp('un', t.un, 'w-s', dis(b, t.un))}</td>
      <td data-l="Pepanjat">${inp('pj', t.pj, 'w-s', dis(b, t.pj))}</td>
      <td data-l="Kesuburan">${inp('sb', t.sb, 'w-s', dis(k, t.sb))}</td>
      <td class="padam"><button class="btn kecil bahaya" data-del="${i}" title="Padam pokok" tabindex="-1">✕</button></td></tr>`;
  }
  function updateTreeRowPF(tr, t) {
    const [kc, kl] = KAT_PF(t.d); $('td.kls', tr).innerHTML = `<span class="kat ${kc}">${kl}</span>`;
    const nm = t.sp ? spName(t.sp) : '';
    const nc = $('td.nama', tr); nc.innerHTML = t.sp ? (nm ? esc(nm) + rsTag(t.sp) : '✗ Kod tiada dalam senarai') : ''; nc.classList.toggle('x', !!(t.sp && !nm)); nc.title = nm || '';
    const b = !(t.d > 0) || besarPF(t), k = !(t.d > 0) || kecilPF(t);
    ['balak', 'kual', 'st', 'sl', 'un', 'pj'].forEach(c => { const i = $(`input[data-c="${c}"]`, tr); i.disabled = !b && !t[c]; });
    const si = $('input[data-c="sb"]', tr); si.disabled = !k && !t.sb;
    const tk = tandaKosongPF(t);
    ['sp', 'd', 'balak', 'kual', 'st', 'un', 'sb'].forEach(c => { const i = $(`input[data-c="${c}"]`, tr); if (!i) return;
      i.classList.toggle('salah', tk[c] === 'salah' || (c === 'sp' && !!(t.sp && !nm)));
      i.classList.toggle('amaran', tk[c] === 'amaran' || (c === 'd' && (t.d > 200 || (t.d > 0 && t.d <= 5)))); });
  }

  VIEWS.data = function () {
    if (st.plotIdx >= proj.plots.length) st.plotIdx = Math.max(0, proj.plots.length - 1);
    const errPlots = new Set(getValidasi().filter(x => x.level === 'ralat').map(x => x.pi));
    VIEW.innerHTML = `<div class="baris-btn" style="margin-bottom:12px"><div><h1>Kemasukan Data</h1><div class="nota">Satu rekod = satu petak (garisan/petak). Tiada had bilangan pokok setiap petak.</div></div><div class="ruang"></div>
        <span class="nota"><kbd>Enter</kbd> ruangan seterusnya · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> tambah pokok · <kbd>PgUp</kbd>/<kbd>PgDn</kbd> petak sebelum/seterusnya</span></div>
      <div class="editor"><div class="senarai-petak"><div class="atas">
          <input type="text" id="cariPetak" placeholder="Cari garisan (cth. 3)…" value="${esc(st.cariPetak)}">
          <div class="baris-btn"><button class="btn kecil utama" id="bTambahPetak">+ Petak</button><button class="btn kecil" id="bTambahGarisan">+ Garisan baharu</button><button class="btn kecil" id="bSusun" title="Susun mengikut garisan & petak">⇅ Susun</button><button class="btn kecil" id="bImportKadData" title="Tambah atau kemas kini kad banci Excel (.xlsx) dalam projek ini">${IKON('jadual')} Import Kad Banci</button></div>
        </div><div class="isi" id="senaraiPetak">${listHTML(errPlots)}</div></div>
        <div id="editorPetak">${proj.plots.length ? '' : `<div class="kad kosong">Belum ada petak. Klik <b>+ Petak</b> untuk mula${isPF() ? '.' : ', atau klik <b>Import Kad Banci</b>.'}</div>`}</div></div>
      <datalist id="dlSpesies">${SI.species.map(s => `<option value="${s.k}" label="${esc(SI.names[s.n] || '')}">`).join('')}</datalist>`;
    $('#cariPetak').addEventListener('input', e => { st.cariPetak = e.target.value; $('#senaraiPetak').innerHTML = listHTML(errPlots); });
    $('#senaraiPetak').addEventListener('click', e => {
      const it = e.target.closest('[data-pi]'); if (!it) return;
      cleanEmptyTrees(st.plotIdx); refreshListItem();
      st.plotIdx = +it.dataset.pi; st.fokusPokok = -1; renderEditor(); markList();
      if (window.matchMedia('(max-width: 900px)').matches) $('#editorPetak').scrollIntoView({ block: 'start' });
    });
    $('#bTambahPetak').onclick = () => addPlot(false);
    $('#bTambahGarisan').onclick = () => addPlot(true);
    if ($('#bImportKadData')) $('#bImportKadData').onclick = () => importKadFlow('kemaskini');
    $('#bSusun').onclick = () => { const cur = proj.plots[st.plotIdx]; proj.plots.sort((a, b) => a.g - b.g || a.p - b.p); st.plotIdx = Math.max(0, proj.plots.indexOf(cur)); touch(true); VIEWS.data(); toast('Petak disusun.'); };
    bindEditor($('#editorPetak'));
    if (proj.plots.length) renderEditor();
  };
  function listHTML(errPlots) {
    const q = st.cariPetak.trim(); let lastG = null; let html = '';
    proj.plots.forEach((p, i) => {
      if (q && String(p.g) !== q && !(`${p.g}/${p.p}`).startsWith(q)) return;
      if (p.g !== lastG) { html += `<div class="garisan-hdr">GARISAN ${p.g}</div>`; lastG = p.g; }
      html += `<div class="item ${i === st.plotIdx ? 'aktif' : ''} ${errPlots && errPlots.has(i) ? 'ada-ralat' : ''}" data-pi="${i}"><span>Petak ${p.p}</span><span class="c">${nPokok(p)} pokok</span></div>`;
    });
    return html || '<div class="kosong">Tiada petak.</div>';
  }
  function markList() {
    $$('#senaraiPetak .item').forEach(el => el.classList.toggle('aktif', +el.dataset.pi === st.plotIdx));
    const a = $('#senaraiPetak .item.aktif'); if (a) a.scrollIntoView({ block: 'nearest' });
  }
  function refreshListItem() {
    const p = proj.plots[st.plotIdx]; const el = $(`#senaraiPetak .item[data-pi="${st.plotIdx}"]`);
    if (el && p) el.innerHTML = `<span>Petak ${p.p}</span><span class="c">${nPokok(p)} pokok</span>`;
  }
  function addPlot(newLine) {
    const last = proj.plots[proj.plots.length - 1];
    const g = last ? (newLine ? last.g + 1 : last.g) : 1, p = last && !newLine ? last.p + 1 : 1;
    const pl = E.emptyPlot(g, p); pl.kod = last ? last.kod : '';
    proj.plots.push(pl); st.plotIdx = proj.plots.length - 1; st.fokusPokok = 0;
    if (!pl.pokok.length) pl.pokok.push(E.emptyTree());
    touch(true); VIEWS.data();
    setTimeout(() => { const i = $('#editorPetak input[data-c="sp"]'); if (i) i.focus(); }, 30);
  }

  // Lajur kelas: pokok 15-30 cm boleh ditanda sub-petak A (biasa) atau B (hanya pokok dilingkari pepanjat)
  function kelasHTML(t, i) {
    if (t.slot === 5) return `<span class="kat K" title="Direkod di ruangan petak ketiga (5-15 cm) pada kad">5-15</span>`;
    const [kc, kl] = KAT(t.d);
    if (kc !== 'S') return `<span class="kat ${kc}">${kl}</span>`;
    return `<span class="kat S">15-30</span><select class="subpetak" data-sub="${i}" title="Sub-petak A: semua pokok 15-30 cm. Sub-petak B: hanya pokok 15-30 cm yang dilingkari pepanjat (tidak dikira dalam Jadual 1-4).">
      <option value="A">Sub-petak A</option><option value="B" ${t.slot === 4 ? 'selected' : ''}>Sub-petak B</option></select>`;
  }
  // Kelas tanda medan kosong bagi satu pokok
  function tandaKosong(t) {
    const ada = !E.isEmptyTree(t), besar = t.slot === 1 || t.slot === 2 || (!t.slot && t.d >= 30), kecil = t.slot >= 3 || (!t.slot && t.d >= 5 && t.d < 30);
    return { sp: ada && !t.sp ? 'salah' : '', d: ada && !(t.d > 0) ? 'salah' : '',
      balak: ada && besar && !t.balak ? 'amaran' : '', kual: ada && besar && !t.kual ? 'amaran' : '', sb: ada && kecil && t.d >= 5 && !t.sb ? 'amaran' : '' };
  }
  function treeRowHTML(t, i) {
    const [kc, kl] = KAT(t.d); const nm = t.sp ? spName(t.sp) : '';
    const dis = (cond, v) => cond && !v ? 'disabled' : '';
    const tk = tandaKosong(t);
    const inp = (c, v, cls, extra) => `<input type="text" inputmode="decimal" class="${cls} ${tk[c] || ''}" data-c="${c}" data-ti="${i}" value="${v ? esc(v) : ''}" ${extra || ''} ${tk[c] ? 'title="Ruangan ini belum diisi"' : ''}>`;
    return `<tr data-ti="${i}"><td class="nota no">${i + 1}</td><td class="kls">${kelasHTML(t, i)}</td>
      <td data-l="Kod spesies">${inp('sp', t.sp, 'w-sp' + (t.sp && !nm ? ' salah' : ''), 'list="dlSpesies" autocomplete="off"')}</td>
      <td class="nama ${t.sp && !nm ? 'x' : ''}" data-l="Nama spesies" title="${esc(nm || '')}">${t.sp ? (nm ? esc(nm) : '✗ Kod tiada dalam senarai') : (t.nama ? `<span class="x">Kad: ${esc(t.nama)} - isi kod</span>` : '')}</td>
      <td data-l="Diameter (cm)">${inp('d', t.d, 'w-d')}</td>
      <td data-l="Bil. balak">${inp('balak', t.balak, 'w-s', dis(t.d > 0 && t.d < 30, t.balak))}</td>
      <td data-l="Kualiti">${inp('kual', t.kual, 'w-s', dis(t.d > 0 && t.d < 30, t.kual))}</td>
      <td data-l="Diam. pepanjat">${inp('pd', t.pd, 'w-s')}</td><td data-l="Kod pepanjat">${inp('pk', t.pd ? String(t.pk) : '', 'w-s')}</td>
      <td data-l="Kesuburan">${inp('sb', t.sb, 'w-s', dis(t.d >= 30, t.sb))}</td>
      <td class="padam"><button class="btn kecil bahaya" data-del="${i}" title="Padam pokok" tabindex="-1">✕</button></td></tr>`;
  }
  function renderEditor() {
    const p = proj.plots[st.plotIdx]; if (!p) return;
    const ed = $('#editorPetak');
    const n = (k, v, lbl) => `<div><label class="f">${lbl}</label><input type="text" inputmode="numeric" data-p="${k}" value="${v || ''}"></div>`;
    const errs = getValidasi().filter(x => x.pi === st.plotIdx);
    const cnt = { B: 0, S: 0, K: 0, P45: 0, P30: 0, P15: 0, P5: 0 }; p.pokok.forEach(t => { const k = isPF() ? PF.kelas(t.d) : KAT(t.d)[0]; if (cnt[k] !== undefined) cnt[k]++; });
    ed.innerHTML = `
      <div class="kad"><div class="baris-btn">
        <div style="width:90px"><label class="f">Garisan</label><input type="text" inputmode="numeric" data-p="g" value="${p.g || ''}"></div>
        <div style="width:90px"><label class="f">Petak</label><input type="text" inputmode="numeric" data-p="p" value="${p.p || ''}"></div>
        <div style="width:130px"><label class="f">Kod (lajur 1-8)</label><input type="text" maxlength="8" data-p="kod" value="${esc(p.kod)}"></div>
        <div style="flex:1;min-width:160px"><label class="f">Nota petak</label><input type="text" data-p="nota" value="${esc(p.nota)}"></div>
        <div class="baris-btn" style="align-self:flex-end"><button class="btn" id="bPrev" ${st.plotIdx === 0 ? 'disabled' : ''}>◀</button>
          <span class="nota">${st.plotIdx + 1} / ${proj.plots.length}</span><button class="btn" id="bNext" ${st.plotIdx >= proj.plots.length - 1 ? 'disabled' : ''}>▶</button>
          <button class="btn bahaya" id="bPadamPetak">Padam petak</button></div></div>
        ${errs.length ? `<div class="makluman ${errs.some(e => e.level === 'ralat') ? 'ralat' : 'amaran'}" style="margin:12px 0 0">${errs.slice(0, 6).map(e => esc(e.msg)).join('<br>')}${errs.length > 6 ? `<br>… ${errs.length - 6} lagi` : ''}</div>` : ''}
      </div>
      <div class="kad"><div class="baris-btn" style="margin-bottom:8px"><h2 style="margin:0">Pokok</h2>
        ${isPF() ? `<span class="kat B">>45 cm: ${cnt.P45}</span><span class="kat B">>30-45 cm: ${cnt.P30}</span><span class="kat S">>15-30 cm: ${cnt.P15}</span><span class="kat K">>5-15 cm: ${cnt.P5}</span>`
          : `<span class="kat B">≥30 cm: ${cnt.B}</span><span class="kat S">15-30 cm: ${cnt.S}</span><span class="kat K">5-15 cm: ${cnt.K}</span>`}<div class="ruang"></div>
        <button class="btn kecil utama" id="bTambahPokok">+ Tambah pokok</button></div>
        ${isPF() ? `<div style="overflow-x:auto"><table class="pokok"><thead><tr><th>#</th><th>Kelas (cm)</th><th>Kod spesies</th><th>Nama spesies</th><th>Diameter (cm)</th><th>Bil. balak</th><th>Kualiti (1-3)</th><th>Status (1-3)</th><th>Silara (1-4)</th><th>Unggul (1-5)</th><th>Pepanjat (0-9)</th><th>Kesuburan (1-3)</th><th></th></tr></thead>
        <tbody id="tbPokok">${p.pokok.map(treeRowPF).join('')}</tbody></table></div>
        <div class="nota" style="margin-top:6px">Kelas ditentukan oleh diameter mengikut kad: >45 dan >30-45 cm (petak utama 50 m × 20 m), >15-30 cm (petak kedua 25 m × 20 m), >5-15 cm (petak ketiga 10 m × 10 m).
          Pokok >15 cm: bil. balak 5 m, kualiti balak pertama (1 = kupas, 2 = gergaji, 3 = tidak baik), <b>status</b> (1 = CT jenis RS, 2 = PCT bukan RS, 3 = NCT), silara (1-4), <b>unggul</b> (1 = D, 2 = C1, 3 = C2, 4 = S1, 5 = S2) dan bilangan <b>pepanjat</b> (0 = tiada, 9 = 9 atau lebih). Pokok >5-15 cm: <b>kesuburan</b> (1 = baik & subur, 2 = baik tidak subur, 3 = rosak/reput/patah).</div>`
        : `<div style="overflow-x:auto"><table class="pokok"><thead><tr><th>#</th><th>Kelas</th><th>Kod spesies</th><th>Nama spesies</th><th>Diameter (cm)</th><th>Bil. balak (1-5)</th><th>Kualiti (1-3)</th><th>Diam. pepanjat (cm)</th><th>Kod pepanjat (0/1)</th><th>Kesuburan (1-3)</th><th></th></tr></thead>
        <tbody id="tbPokok">${p.pokok.map(treeRowHTML).join('')}</tbody></table></div>
        <div class="nota" style="margin-top:6px">Kelas ditentukan automatik oleh diameter. Bil. balak & kualiti untuk pokok ≥30 cm; kesuburan untuk pokok 5-30 cm. Kualiti: 1 = Kupas, 2 = Gergaji, 3 = Cacat. Kesuburan: 1 = baik & subur, 2 = baik tidak subur / tidak baik subur, 3 = rosak/reput/patah. Pepanjat: 0 = tidak melingkari, 1 = melingkari.</div>`}
      </div>
      ${isPF() ? panelBawahPF(p) : `<div class="kad"><h2>Tumbuhan bawah, rotan, buluh & anak benih</h2>
        <div class="mini-grid">
          ${n('bertam', p.bertam, 'Bertam (rumpun)')}${n('palma', p.palma, 'Palma (rumpun)')}
          <div><label class="f">Resam (% kawasan)</label><select data-p="resam"><option value="0">Tiada</option>${E.RESAM.map((r, i) => `<option value="${i + 1}" ${p.resam === i + 1 ? 'selected' : ''}>${i + 1}: ${r}%</option>`).join('')}</select></div>
        </div>
        <h3>Rotan (bilangan)</h3><div class="mini-grid">${E.ROTAN.map((r, i) => `<div><label class="f">${r}</label><input type="text" inputmode="numeric" data-arr="rotan" data-i="${i}" value="${p.rotan[i] || ''}"></div>`).join('')}</div>
        <h3>Buluh (bilangan)</h3><div class="mini-grid">${E.BULUH.map((r, i) => `<div><label class="f">${r}</label><input type="text" inputmode="numeric" data-arr="buluh" data-i="${i}" value="${p.buluh[i] || ''}"></div>`).join('')}</div>
        <h3>Anak benih (petak keempat/kelima)</h3>
        <div style="overflow-x:auto"><table class="t ab"><thead><tr><th>Kod spesies</th><th>Nama spesies</th><th class="n">Bil. &gt;1.5 m tinggi - 5 cm diam.</th><th class="n">Bil. 15 cm - 1.5 m tinggi</th><th></th></tr></thead>
          <tbody id="tbAb">${p.abList.map(abRowHTML).join('')}</tbody>
          <tfoot><tr><td colspan="2" class="nota">Jumlah</td><td class="n" id="abJum0">${p.abList.reduce((s, r) => s + (+r.a || 0), 0)}</td><td class="n" id="abJum1">${p.abList.reduce((s, r) => s + (+r.b || 0), 0)}</td><td></td></tr></tfoot></table></div>
        <button class="btn kecil" id="bTambahAb" style="margin-top:6px">+ Tambah anak benih</button>
      </div>`}`;
    $('#bTambahPokok').onclick = addTree;
    $('#bTambahAb').onclick = () => { p.abList.push({ sp: 0, a: 0, b: 0 }); touch(); renderEditor(); const i = $(`#tbAb input[data-ai="${p.abList.length - 1}"][data-ab="sp"]`); if (i) i.focus(); };
    $('#bPrev').onclick = () => navPlot(-1); $('#bNext').onclick = () => navPlot(1);
    $('#bPadamPetak').onclick = async () => {
      if (!await confirmBox('Padam petak', `Padam Garisan ${p.g} Petak ${p.p} (${p.pokok.length} pokok)?`, 'Padam')) return;
      proj.plots.splice(st.plotIdx, 1); st.plotIdx = Math.max(0, st.plotIdx - 1); touch(true); VIEWS.data();
    };
    if (st.fokusPokok >= 0) {
      const row = $(`#tbPokok tr[data-ti="${st.fokusPokok}"]`);
      if (row) { row.style.outline = '2px solid #e0a800'; row.scrollIntoView({ block: 'center' }); const i = $('input', row); if (i) i.focus(); }
      st.fokusPokok = -1;
    }
  }
  function bindEditor(ed) {
    const cur = () => proj.plots[st.plotIdx];
    ed.addEventListener('input', e => {
      const el = e.target; const p = cur(); if (!p) return;
      if (el.dataset.p) {
        const k = el.dataset.p;
        p[k] = (k === 'kod' || k === 'nota') ? el.value : intv(el.value);
        touch(); if (k === 'g' || k === 'p') refreshListItem();
      } else if (el.dataset.ab) {
        const r = p.abList[+el.dataset.ai]; r[el.dataset.ab] = intv(el.value); touch();
        if (el.dataset.ab === 'sp') { const nm = r.sp ? spName(r.sp) : ''; el.closest('tr').querySelector('.ab-nama').innerHTML = r.sp ? (nm ? esc(nm) + (isPF() ? rsTag(r.sp) : '') : '✗ Kod tiada dalam senarai') : ''; }
        $('#abJum0').textContent = p.abList.reduce((s, x) => s + (+x.a || 0), 0); $('#abJum1').textContent = p.abList.reduce((s, x) => s + (+x.b || 0), 0);
      } else if (el.dataset.arr) {
        p[el.dataset.arr][+el.dataset.i] = intv(el.value); touch();
      } else if (el.dataset.c) {
        const ti = +el.dataset.ti, t = p.pokok[ti], c = el.dataset.c;
        t[c] = c === 'd' ? numv(el.value) : intv(el.value);
        if (c === 'd' && !(t.slot === 4 && t.d >= 15 && t.d < 30)) t.slot = 0;
        touch(); (isPF() ? updateTreeRowPF : updateTreeRow)(el.closest('tr'), t);
      }
    });
    ed.addEventListener('change', e => {
      const p = cur(); if (!p) return; const k = e.target.dataset.p;
      if (e.target.tagName === 'SELECT' && k) { p[k] = intv(e.target.value); touch(); }
      if (e.target.dataset.sub !== undefined) { const t = p.pokok[+e.target.dataset.sub]; t.slot = e.target.value === 'B' ? 4 : 0; touch(true); }
      if (k === 'g' || k === 'p') { $('#senaraiPetak').innerHTML = listHTML(new Set(getValidasi().filter(x => x.level === 'ralat').map(x => x.pi))); markList(); }
    });
    ed.addEventListener('click', e => {
      const ad = e.target.closest('[data-abdel]'); if (ad && cur()) { cur().abList.splice(+ad.dataset.abdel, 1); touch(); renderEditor(); return; }
      const d = e.target.closest('[data-del]'); const p = cur();
      if (d && p) { p.pokok.splice(+d.dataset.del, 1); touch(true); renderEditor(); refreshListItem(); }
    });
    ed.addEventListener('keydown', e => {
      const el = e.target; const p = cur(); if (!p) return;
      if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); navPlot(e.key === 'PageDown' ? 1 : -1); return; }
      if (!el.dataset.c) return;
      const ti = +el.dataset.ti, ci = tcols().indexOf(el.dataset.c);
      if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); addTree(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const row = el.closest('tr'); const ins = $$('input:not(:disabled)', row); const pos = ins.indexOf(el);
        if (pos < ins.length - 1) ins[pos + 1].focus();
        else if (ti < p.pokok.length - 1) { const nx = $(`#tbPokok input[data-ti="${ti + 1}"][data-c="sp"]`); if (nx) nx.focus(); }
        else addTree();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (el.list && el.value && e.key === 'ArrowDown' && !e.ctrlKey) return; // benarkan pilihan senarai
        const nti = ti + (e.key === 'ArrowDown' ? 1 : -1);
        const nx = $(`#tbPokok input[data-ti="${nti}"][data-c="${tcols()[ci]}"]`); if (nx) { e.preventDefault(); nx.focus(); nx.select(); }
      }
    });
  }
  // Post-F: bertam, buluh, palma (bilangan 0-9), resam, halia, pisang (kelas 1-5), anak pokok & anak benih (ruangan 21-26, 75-82)
  function panelBawahPF(p) {
    const n = (k, v, lbl) => `<div><label class="f">${lbl}</label><input type="text" inputmode="numeric" data-p="${k}" value="${v || ''}"></div>`;
    const kls = (k, lbl) => `<div><label class="f">${lbl}</label><select data-p="${k}"><option value="0">-</option>${PF.KELAS5.map((r, i) => `<option value="${i + 1}" ${p[k] === i + 1 ? 'selected' : ''}>${i + 1}: ${r}</option>`).join('')}</select></div>`;
    return `<div class="kad"><h2>Bertam, buluh, palma, resam, halia, pisang & anak pokok</h2>
      <div class="mini-grid">${n('bertam', p.bertam, 'Bertam (rumpun, 0-9)')}${n('bulr', p.bulr, 'Buluh (rumpun, 0-9)')}${n('palma', p.palma, 'Palma >2 m (batang, 0-9)')}
        ${kls('resam', 'Resam (% petak)')}${kls('halia', 'Halia (% petak)')}${kls('pisang', 'Pisang (% petak)')}</div>
      <div class="nota">Petak utama 50 m × 20 m. Bertam & buluh: rumpun berdiameter pangkal 50 cm ke atas. Kod 9 = 9 atau lebih. Kelas resam/halia/pisang: 1 = 0-20% ... 5 = 81-100%.</div>
      <h3>Anak pokok & anak benih (petak keempat 5 m × 5 m / kelima 2 m × 2 m)</h3>
      <div style="overflow-x:auto"><table class="t ab"><thead><tr><th>Kod spesies</th><th>Nama spesies</th><th class="n">Anak pokok (>1.5 m tinggi - 5 cm)</th><th class="n">Anak benih (15 cm - 1.5 m tinggi)</th><th></th></tr></thead>
        <tbody id="tbAb">${p.abList.map(abRowHTML).join('')}</tbody>
        <tfoot><tr><td colspan="2" class="nota">Jumlah</td><td class="n" id="abJum0">${p.abList.reduce((s, r) => s + (+r.a || 0), 0)}</td><td class="n" id="abJum1">${p.abList.reduce((s, r) => s + (+r.b || 0), 0)}</td><td></td></tr></tfoot></table></div>
      <button class="btn kecil" id="bTambahAb" style="margin-top:6px">+ Tambah spesies</button>
      <div class="nota">Rekod setiap spesies dalam baris berasingan supaya anak pokok/benih jenis RS dapat dikenal pasti (Format 4A & 4B).</div></div>`;
  }
  function abRowHTML(r, i) {
    const nm = r.sp ? spName(r.sp) : '';
    const inp = (k, v, w) => `<input type="text" inputmode="numeric" data-ab="${k}" data-ai="${i}" value="${v || ''}" style="width:${w}" ${k === 'sp' ? 'list="dlSpesies" autocomplete="off"' : ''}>`;
    return `<tr><td>${inp('sp', r.sp, '84px')}</td><td class="nota ab-nama">${r.sp ? (nm ? esc(nm) + (isPF() ? rsTag(r.sp) : '') : '✗ Kod tiada dalam senarai') : (r.nama ? `<span style="color:var(--merah)">Kad: ${esc(r.nama)} - isi kod</span>` : '')}</td>
      <td class="n">${inp('a', r.a, '70px')}</td><td class="n">${inp('b', r.b, '70px')}</td><td><button class="btn kecil bahaya" data-abdel="${i}" tabindex="-1">✕</button></td></tr>`;
  }
  function updateTreeRow(tr, t) {
    const kls = $('td.kls', tr), adaPilih = !!$('select', kls);
    if (adaPilih !== (KAT(t.d)[0] === 'S') || !adaPilih) kls.innerHTML = kelasHTML(t, +tr.dataset.ti);
    const nm = t.sp ? spName(t.sp) : '';
    const nc = $('td.nama', tr); nc.textContent = t.sp ? (nm || '✗ Kod tiada dalam senarai') : ''; nc.classList.toggle('x', !!(t.sp && !nm)); nc.title = nm || '';
    $('input[data-c="sp"]', tr).classList.toggle('salah', !!(t.sp && !nm));
    const setDis = (c, cond) => { const i = $(`input[data-c="${c}"]`, tr); i.disabled = cond && !t[c]; };
    setDis('balak', t.d > 0 && t.d < 30); setDis('kual', t.d > 0 && t.d < 30); setDis('sb', t.d >= 30);
    const tk = tandaKosong(t);
    ['sp', 'd', 'balak', 'kual', 'sb'].forEach(c => { const i = $(`input[data-c="${c}"]`, tr); if (!i) return;
      i.classList.toggle('salah', tk[c] === 'salah' || (c === 'sp' && !!(t.sp && !nm)));
      i.classList.toggle('amaran', tk[c] === 'amaran' || (c === 'd' && (t.d > 200 || (t.d > 0 && t.d < 5)))); });
  }
  function addTree() {
    const p = proj.plots[st.plotIdx]; p.pokok.push(E.emptyTree()); touch();
    const tb = $('#tbPokok'); tb.insertAdjacentHTML('beforeend', (isPF() ? treeRowPF : treeRowHTML)(p.pokok[p.pokok.length - 1], p.pokok.length - 1));
    refreshListItem(); const i = $(`#tbPokok input[data-ti="${p.pokok.length - 1}"][data-c="sp"]`); if (i) i.focus();
  }
  function navPlot(d) {
    const ni = st.plotIdx + d; if (ni < 0 || ni >= proj.plots.length) return;
    cleanEmptyTrees(st.plotIdx); refreshListItem();
    st.plotIdx = ni; renderEditor(); markList(); refreshListItem();
    const i = $('#editorPetak input[data-c="sp"]'); if (i) i.focus();
  }

  // Sepanduk ringkas status data; kosong jika tiada isu
  function sepandukData() {
    const v = getValidasi(); if (!v.length) return '';
    const ral = v.filter(x => x.level === 'ralat').length, kos = v.filter(x => x.kosong).length;
    return `<div class="makluman ${ral ? 'ralat' : 'amaran'} tiada-cetak"><b>${ral ? 'Data mengandungi ralat' : 'Data belum lengkap'}:</b>
      ${ral} ralat dan ${v.length - ral} amaran${kos ? `, termasuk <b>${kos} ruangan belum diisi</b>` : ''}. Keputusan jadual mungkin tidak tepat sehingga data dilengkapkan.
      <a href="#" data-kesemakan>Lihat semakan →</a></div>`;
  }
  function ikatSepanduk() { $$('[data-kesemakan]', VIEW).forEach(a => a.onclick = e => { e.preventDefault(); go('semakan'); }); }
  // Pengesahan sebelum cetak / eksport jika masih ada ralat
  async function sahkanSebelumKeluar(tindakan) {
    const v = getValidasi(), ral = v.filter(x => x.level === 'ralat').length, kos = v.filter(x => x.kosong).length;
    if (!ral && !kos) return true;
    return confirmBox('Data belum lengkap', `Data projek ini masih mempunyai <b>${ral} ralat</b>${kos ? ` dan <b>${kos} ruangan belum diisi</b>` : ''}. Laporan yang ${tindakan} mungkin tidak tepat.<br><br>Teruskan juga?`, 'Teruskan');
  }

  /* ============================== SEMAKAN ============================== */
  VIEWS.semakan = function () {
    validasi = null; const v = getValidasi(); updateBadge();
    const ral = v.filter(x => x.level === 'ralat').length, am = v.length - ral, kos = v.filter(x => x.kosong).length;
    // Kategori senarai semak: kumpulan jenis semakan (Pre-F dan Post-F)
    const KAT = isPF() ? [
      ['Maklumat kawasan', ['Maklumat kawasan']], ['Petak & urutan', ['Petak', 'Urutan']], ['Kod spesies', ['Spesies']], ['Diameter', ['Diameter']],
      ['Status, kualiti & unggul', ['Status', 'Unggul', 'Balak', 'Kualiti', 'Silara']], ['Kesuburan', ['Kesuburan']], ['Pepanjat', ['Pepanjat']],
      ['Gangguan & anak pokok', ['Bertam', 'Buluh', 'Palma', 'Resam', 'Halia', 'Pisang', 'Anak pokok/benih']]
    ] : [
      ['Maklumat kawasan', ['Maklumat kawasan']], ['Petak & urutan', ['Petak', 'Urutan']], ['Kod spesies', ['Spesies']], ['Diameter', ['Diameter']],
      ['Balak & kualiti', ['Balak', 'Kualiti']], ['Kesuburan', ['Kesuburan']], ['Pepanjat', ['Pepanjat']], ['Resam & anak benih', ['Resam', 'Anak benih']]
    ];
    const katOf = j => { const k = KAT.find(k => k[1].indexOf(j) >= 0); return k ? k[0] : 'Lain-lain'; };
    v.forEach(x => { x.kat = katOf(x.jenis); });
    if (v.some(x => x.kat === 'Lain-lain')) KAT.push(['Lain-lain', []]);
    if (!/^(semua|ralat|amaran|kosong|kat:.+)$/.test(st.semak) || (/^kat:/.test(st.semak) && !v.some(x => 'kat:' + x.kat === st.semak))) st.semak = 'semua';
    const f = st.semak;
    const rows = v.filter(x => f === 'semua' || x.level === f || (f === 'kosong' && x.kosong) || f === 'kat:' + x.kat);
    const s = E.stats(proj), h = proj.header || {};
    const kp = ral ? 'gagal' : am ? 'sahkan' : 'lulus', kt = ral ? 'BETULKAN' : am ? 'SAHKAN' : 'LULUS';
    const kk = ral ? `${ral} ralat mesti dibetulkan sebelum laporan dijana` : am ? `${am} amaran perlu disahkan` : 'Data sedia untuk laporan';
    const kini = new Date(), masa = kini.toLocaleDateString('ms-MY') + ' · ' + kini.toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit' });
    const sel = (l, n, c) => `<div><span class="lbl">${l}</span><div class="a ${n ? c : ''}">${n}</div></div>`;
    const semak = KAT.map(([k]) => {
      const xs = v.filter(x => x.kat === k), lv = xs.some(x => x.level === 'ralat') ? 'ralat' : xs.length ? 'amaran' : 'ok';
      return `<button class="gs ${lv} ${f === 'kat:' + k ? 'on' : ''}" ${xs.length ? `data-f="kat:${esc(k)}"` : 'disabled'}><span class="x">${lv === 'ok' ? '✓' : lv === 'ralat' ? '✕' : '!'}</span><span>${esc(k)}</span>${xs.length ? `<span class="bil">${xs.length}</span>` : ''}</button>`;
    }).join('');
    // Senarai isu dikumpul mengikut garisan & petak
    let senarai = '';
    if (!v.length) senarai = `<div class="ss-bersih"><span class="x">✓</span><div><b>Tiada kesalahan dalam data ini.</b><br>Semua ${KAT.length} kategori semakan lulus. Teruskan ke <a href="#" data-go="${isPF() ? 'laporanPf' : 'laporan'}">Laporan</a>.</div></div>`;
    else if (!rows.length) senarai = '<div class="kosong">Tiada item.</div>';
    else {
      const kump = new Map();
      rows.slice(0, 2000).forEach(x => { const key = x.pi >= 0 ? `Garisan ${x.g} · Petak ${x.p}` : x.jenis === 'Maklumat kawasan' ? 'Maklumat kawasan' : 'Keseluruhan data'; if (!kump.has(key)) kump.set(key, []); kump.get(key).push(x); });
      kump.forEach((xs, key) => {
        senarai += `<div class="ss-kump">${esc(key)}</div>` + xs.map(x => `<div class="ss-baris klik" data-pi="${x.pi}" data-ti="${x.ti}" data-jenis="${esc(x.jenis)}">
          <div><span class="tag ${x.level}">${x.level}</span>${x.kosong ? ' <span class="tag">belum diisi</span>' : ''}</div><span class="lok">${esc(x.jenis)}</span><span>${esc(x.msg)}</span><span class="pergi">Kemaskini →</span></div>`).join('');
      });
      if (rows.length > 2000) senarai += `<div class="nota" style="padding:10px 16px">Memaparkan 2000 daripada ${rows.length}.</div>`;
    }
    const tab = (id, l, n) => `<button class="${f === id ? 'on' : ''}" data-f="${id}">${l}<i>${n}</i></button>`;
    VIEW.innerHTML = `<h1>Semakan Data</h1><p class="sub">Semakan automatik ke atas kad inventori dan maklumat kawasan.</p>
      <div class="ss ${ral ? 'ada-ralat' : am ? 'ada-amaran' : ''}"><div class="kepala"><div class="kiri"><div class="org">Laporan semakan data</div>
          <div class="tajuk">${esc(projName(proj))}${h.hsk ? ' · ' + esc(h.hsk) : ''}</div><div class="ket">Disemak ${masa} · ${kk}</div></div>
        <div class="keputusan ${kp}"><span class="lbl">Keputusan</span><span class="k">${kt}</span></div></div>
        <div class="sel">${sel('Ralat', ral, 'm')}${sel('Amaran', am, 'k')}${sel('Belum diisi', kos, 'k')}<div><span class="lbl">Pokok direkod</span><div class="a">${s.trees}</div></div><div><span class="lbl">Petak</span><div class="a">${s.plots}</div></div></div></div>
      <div class="ss-semak"><div class="tj"><span class="lbl">Senarai semak</span><span>${KAT.length} kategori diperiksa${v.length ? ' · klik kategori untuk tapis' : ''}</span></div><div class="grid-semak">${semak}</div></div>
      <div class="ss-isu"><div class="ss-tab">${tab('semua', 'Semua', v.length)}${tab('ralat', 'Ralat', ral)}${tab('amaran', 'Amaran', am)}${tab('kosong', 'Belum diisi', kos)}
        ${f.indexOf('kat:') === 0 ? `<button class="on" data-f="semua" title="Buang tapisan">${esc(f.slice(4))} ✕</button>` : ''}<span class="ruang"></span><button class="btn kecil" id="bSemakCSV">Eksport senarai</button></div>${senarai}</div>`;
    $$('[data-f]', VIEW).forEach(b => b.onclick = () => { st.semak = st.semak === b.dataset.f && b.dataset.f.indexOf('kat:') === 0 ? 'semua' : b.dataset.f; VIEWS.semakan(); });
    $$('[data-go]', VIEW).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(b.dataset.go); }));
    // Item tanpa petak khusus (pi < 0): maklumat kawasan -> Maklumat Kawasan; selainnya (cth. belum ada pokok) -> Kemasukan Data, petak pertama
    $$('.ss-baris[data-pi]', VIEW).forEach(tr => tr.onclick = () => +tr.dataset.pi >= 0 ? go('data', { plotIdx: +tr.dataset.pi, fokusPokok: +tr.dataset.ti })
      : tr.dataset.jenis === 'Maklumat kawasan' ? go('kawasan') : go('data', { plotIdx: 0, fokusPokok: 0 }));
    $('#bSemakCSV').onclick = () => download('semakan_' + safeName(projName(proj)) + '.csv', '﻿Tahap,Garisan,Petak,Jenis,Keterangan\r\n' + v.map(x => [x.level, x.g, x.p, x.jenis, '"' + x.msg.replace(/"/g, '""') + '"'].join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };

  /* ============================== LAPORAN ============================== */
  function filterControls(prefix) {
    const f = st.lap.filter;
    return `<div><label class="f">Pilih data</label><select id="${prefix}Mode">
        <option value="semua" ${f.mode === 'semua' ? 'selected' : ''}>Semua petak</option>
        <option value="garisan" ${f.mode === 'garisan' ? 'selected' : ''}>Julat garisan</option>
        <option value="garisanPetak" ${f.mode === 'garisanPetak' ? 'selected' : ''}>Julat garisan & petak</option>
        <option value="senarai" ${f.mode === 'senarai' ? 'selected' : ''}>Senarai garisan</option></select></div>
      <div ${f.mode === 'garisan' || f.mode === 'garisanPetak' ? '' : 'hidden'}><label class="f">Garisan awal - akhir</label><div class="baris-btn" style="flex-wrap:nowrap"><input type="number" id="${prefix}GA" value="${f.gAwal || ''}"><input type="number" id="${prefix}GB" value="${f.gAkhir || ''}"></div></div>
      <div ${f.mode === 'garisanPetak' ? '' : 'hidden'}><label class="f">Petak awal - akhir</label><div class="baris-btn" style="flex-wrap:nowrap"><input type="number" id="${prefix}PA" value="${f.pAwal || ''}"><input type="number" id="${prefix}PB" value="${f.pAkhir || ''}"></div></div>
      <div ${f.mode === 'senarai' ? '' : 'hidden'}><label class="f">Garisan (cth. 1,3,5)</label><input type="text" id="${prefix}SL" value="${esc(f.senarai || '')}"></div>`;
  }
  function readFilter(prefix) {
    const g = id => $('#' + prefix + id);
    st.lap.filter = { mode: g('Mode').value, gAwal: intv(g('GA').value), gAkhir: intv(g('GB').value), pAwal: intv(g('PA').value), pAkhir: intv(g('PB').value), senarai: g('SL').value };
  }
  VIEWS.laporan = function () {
    const L = st.lap;
    VIEW.innerHTML = `${sepandukData()}<div class="tiada-cetak"><h1>Laporan Jadual 1 - 12</h1><p class="sub">Laporan boleh dicetak terus, disimpan sebagai PDF (pilih "Microsoft Print to PDF" / "Save as PDF") atau dieksport ke Excel.</p>
      <div class="kad"><div class="baris-btn" style="margin-bottom:8px"><b>Jadual:</b>
        ${R.JADUAL.map(j => `<label title="${esc(j.nama)}"><input type="checkbox" class="cbJ" value="${j.id}" ${L.jadual.indexOf(j.id) >= 0 ? 'checked' : ''}> ${j.id}</label>`).join(' ')}
        <button class="btn kecil" id="bJSemua">Semua</button><button class="btn kecil" id="bJ14">1-4</button><button class="btn kecil" id="bJ512">5-12</button></div>
        <div class="laporan-kawalan">
          <div><label class="f">Baris Jadual 1 & 2</label><select id="lapBaris">${Object.entries(E.ROWSETS).map(([k, v]) => `<option value="${k}" ${L.baris === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div>
          <div><label class="f">&nbsp;</label><label><input type="checkbox" id="lapKosong" ${L.sembunyiKosong ? 'checked' : ''}> Sembunyi baris tanpa pokok</label></div>
          ${filterControls('lf')}        </div>
        <div class="baris-btn" style="margin-top:12px"><button class="btn utama" id="bJana">${IKON('jana')} Jana laporan</button><button class="btn" id="bCetak">${IKON('cetak')} Cetak / Simpan PDF</button>
          <button class="btn" id="bExcel">${IKON('jadual')} Eksport Excel</button><button class="btn" id="bCSV">Eksport CSV</button></div>
      </div></div>
      <div id="output"></div>`;
    const regen = () => {
      L.jadual = $$('.cbJ', VIEW).filter(c => c.checked).map(c => +c.value);
      L.baris = $('#lapBaris').value; L.sembunyiKosong = $('#lapKosong').checked;
      readFilter('lf');
      const out = R.generate(proj, { jadual: L.jadual, baris: L.baris, sembunyiKosong: L.sembunyiKosong || L.baris === 'semua', filter: L.filter });
      $('#output').innerHTML = out.html;
    };
    const setJ = arr => { $$('.cbJ', VIEW).forEach(c => c.checked = arr.indexOf(+c.value) >= 0); regen(); };
    $('#bJSemua').onclick = () => setJ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    $('#bJ14').onclick = () => setJ([1, 2, 3, 4]); $('#bJ512').onclick = () => setJ([5, 6, 7, 8, 9, 10, 11, 12]);
    $('#lfMode').onchange = () => { readFilter('lf'); VIEWS.laporan(); };
    $$('.cbJ, #lapBaris, #lapKosong', VIEW).forEach(c => c.onchange = regen);
    $('#bJana').onclick = regen;
    ikatSepanduk();
    $('#bCetak').onclick = async () => { if (!await sahkanSebelumKeluar('dicetak')) return; regen(); setTimeout(() => window.print(), 50); };
    $('#bExcel').onclick = async () => { if (!await sahkanSebelumKeluar('dieksport')) return; regen(); download('PREF_' + safeName(projName(proj)) + '.xls', R.toExcelHTML($('#output'), projName(proj)), 'application/vnd.ms-excel'); };
    $('#bCSV').onclick = async () => { if (!await sahkanSebelumKeluar('dieksport')) return; regen(); download('PREF_' + safeName(projName(proj)) + '.csv', R.tablesToCSV($('#output')), 'text/csv;charset=utf-8'); };
    regen();
  };

  /* ======================= POST-F: LAPORAN FORMAT 1-4 ===================== */
  VIEWS.laporanPf = function () {
    const L = st.lapPf;
    VIEW.innerHTML = `${sepandukData()}<div class="tiada-cetak"><h1>Laporan Format 1 - 4</h1><p class="sub">Keputusan pemprosesan data Inventori Hutan Selepas Tebangan. Boleh dicetak, disimpan sebagai PDF atau dieksport ke Excel.</p>
      <div class="kad"><div class="baris-btn" style="margin-bottom:8px"><b>Format:</b>
        ${PF.FORMAT.map(j => `<label title="${esc(j.nama)}"><input type="checkbox" class="cbF" value="${j.id}" ${L.format.indexOf(j.id) >= 0 ? 'checked' : ''}> ${j.id === 'INT' ? 'Interpretasi' : j.id}</label>`).join(' ')}
        <button class="btn kecil" id="bFSemua">Semua</button></div>
        <div class="laporan-kawalan">${filterControls('pf')}</div>
        <div class="baris-btn" style="margin-top:12px"><button class="btn utama" id="bJana">${IKON('jana')} Jana laporan</button><button class="btn" id="bCetak">${IKON('cetak')} Cetak / Simpan PDF</button>
          <button class="btn" id="bExcel">${IKON('jadual')} Eksport Excel</button><button class="btn" id="bCSV">Eksport CSV</button></div>
      </div></div>
      <div id="output"></div>`;
    const regen = () => {
      L.format = $$('.cbF', VIEW).filter(c => c.checked).map(c => c.value);
      readFilter('pf');
      $('#output').innerHTML = PF.formatHTML(proj, { format: L.format, filter: st.lap.filter }).html;
    };
    $('#bFSemua').onclick = () => { $$('.cbF', VIEW).forEach(c => c.checked = true); regen(); };
    $('#pfMode').onchange = () => { readFilter('pf'); VIEWS.laporanPf(); };
    $$('.cbF', VIEW).forEach(c => c.onchange = regen);
    $('#bJana').onclick = regen;
    ikatSepanduk();
    $('#bCetak').onclick = async () => { if (!await sahkanSebelumKeluar('dicetak')) return; regen(); setTimeout(() => window.print(), 50); };
    $('#bExcel').onclick = async () => { if (!await sahkanSebelumKeluar('dieksport')) return; regen(); download('POSTF_' + safeName(projName(proj)) + '.xls', R.toExcelHTML($('#output'), projName(proj)), 'application/vnd.ms-excel'); };
    $('#bCSV').onclick = async () => { if (!await sahkanSebelumKeluar('dieksport')) return; regen(); download('POSTF_' + safeName(projName(proj)) + '.csv', R.tablesToCSV($('#output')), 'text/csv;charset=utf-8'); };
    regen();
  };

  /* ===================== POST-F: RAWATAN SILVIKULTUR ===================== */
  VIEWS.rawatan = function () {
    const res = PF.compute(proj, { filter: st.lap.filter });
    if (!res.n) { VIEW.innerHTML = '<h1>Penentuan Rawatan Silvikultur</h1><div class="kad kosong">Tiada data untuk diproses.</div>'; return; }
    const it = PF.interpret(res);
    const warna = /^Tiada rawatan/.test(it.rawatan) ? 'ok' : (/mengaya/i.test(it.rawatan) ? 'ralat' : 'amaran');
    const pct = l => l.unit === '%' ? '%' : '';
    // Peringkat utama carta aliran (kelas kebesaran -> anak pokok -> anak benih)
    const PERINGKAT = { '2': '>45 cm', '3(b)': '>30-45 cm', '4(b)': '>15-30 cm', '5(b)': '>5-15 cm', '6(b)': 'Anak pokok RS', '7(b)': 'Anak benih RS' };
    // Borang semakan: langkah penentu = langkah carta aliran utama terakhir yang dinilai (yang memilih jadual)
    const utama = it.langkah.filter(l => PERINGKAT[l.no]), penentu = utama[utama.length - 1];
    let seksyenJadual = false;
    const langkah = it.langkah.map(l => {
      let sek = '';
      if (l.no === '6(b)') sek = '<div class="bs-seksyen">Pertumbuhan semula - anak pokok & anak benih</div>';
      if (!PERINGKAT[l.no] && !seksyenJadual) { seksyenJadual = true; sek = `<div class="bs-seksyen">Jadual ${it.jadual} - kategori ${esc(it.kategori)}</div>`; }
      const capai = l.op === '≥' && l.piawai ? `<small>${Math.round(l.nilai / l.piawai * 100)}% dicapai</small>` : '';
      return `${sek}<div class="bs-br ${l === penentu ? 'penentu' : ''}"><div class="bs-lk">${esc(l.no)}</div>
        <div class="bs-kr">${esc(l.teks)}<span>${esc(l.rujuk)}</span></div>
        <div class="bs-n"><b>${f2(l.nilai)}${pct(l)}</b><small>${l.unit === '%' ? 'petak' : 'pokok/ha'}</small></div>
        <div class="bs-n">${l.op} ${l.piawai}${pct(l)}${capai}</div>
        <div class="bs-sk"><span class="${l.lulus ? 'on' : ''}"><i>${l.lulus ? '✓' : ''}</i>Ya</span><span class="${l.lulus ? '' : 'on'}"><i>${l.lulus ? '' : '✕'}</i>Tidak</span></div></div>`;
    }).join('');
    VIEW.innerHTML = `${sepandukData()}<div class="rw-kepala"><div><h1>Penentuan Rawatan Silvikultur</h1>
        <p class="sub">Interpretasi keputusan Inventori Hutan Selepas Tebangan mengikut carta aliran dan Jadual A, B, C.</p></div>
        <div class="rw-meta"><span class="rw-cip"><b>${res.n}</b> petak inventori</span></div></div>
      <div class="kad"><h2>Langkah interpretasi</h2>
        <p class="nota" style="margin:0">Semakan mengikut carta aliran BAB 18. Langkah bertanda <b>PENENTU</b> memilih jadual rawatan.</p>
        <div class="bs"><div class="bs-kp"><div>Langkah</div><div>Kriteria</div><div class="n">Nilai</div><div class="n">Syarat</div><div class="c">Memenuhi?</div></div>${langkah}
          <div class="bs-hasil ${warna}"><div><div class="tk">Keputusan rawatan</div><div class="r">${esc(it.rawatan)}</div><div class="s">Status kompartmen: ${esc(it.status)} · kategori ${esc(it.kategori)}</div></div>
          <div class="j"><span class="tk">Jadual</span><b>${it.jadual}</b></div></div></div>
        <p class="rw-kaki">Proses bermula dengan kelas kebesaran terbesar (>45 cm). Jika stok tidak mencukupi, kelas yang lebih kecil dinilai bersama stok setara kelas di atasnya (×2, ×3, ×4) sehingga keputusan diperoleh.</p></div>
      <div class="grid g2">
        <div class="kad"><h2>Piawai kecukupan stok</h2><table class="t"><thead><tr><th>Kategori</th><th>Kelas kebesaran</th><th>Kualiti dikehendaki</th><th class="n">Kandungan minimum</th></tr></thead><tbody>
          <tr><td>Pokok besar</td><td>>45 cm</td><td>Status 1</td><td class="n">25 pokok/ha</td></tr>
          <tr><td>Pokok kecil</td><td>>30-45 cm</td><td>Status 1</td><td class="n">32 pokok/ha</td></tr>
          <tr><td>Jaras besar</td><td>>15-30 cm</td><td>Status 1</td><td class="n">100 pokok/ha</td></tr>
          <tr><td>Jaras kecil</td><td>>5-15 cm</td><td>Kesuburan 1, jenis RS</td><td class="n">400 pokok/ha</td></tr>
          <tr><td>Anak pokok</td><td>>150 cm tinggi - 5 cm</td><td>Jenis RS</td><td class="n">50% petak berisi</td></tr>
          <tr><td>Anak benih</td><td>>15 - 150 cm tinggi</td><td>Jenis RS</td><td class="n">30% petak berisi</td></tr></tbody></table></div>
        <div class="kad"><h2>Ringkasan gangguan</h2><table class="t"><tbody>
          <tr><td>Petak diganggu bertam (≥1 rumpun)</td><td class="n">${f2(res.pctBertam)}%</td></tr>
          <tr><td>Petak diganggu buluh (≥1 rumpun)</td><td class="n">${f2(res.pctBuluh)}%</td></tr>
          <tr><td>Petak resam >40%</td><td class="n">${f2(res.pctResam)}%</td></tr>
          <tr><td>Petak halia >40%</td><td class="n">${f2(res.pctHalia)}%</td></tr>
          <tr><td>Petak pisang >40%</td><td class="n">${f2(res.pctPisang)}%</td></tr>
          <tr><td>Petak berisi anak pokok RS</td><td class="n">${f2(res.pctAnakPokokRS)}%</td></tr>
          <tr><td>Petak berisi anak benih RS</td><td class="n">${f2(res.pctAnakBenihRS)}%</td></tr></tbody></table></div></div>
      <p class="nota">G = menggelang pokok; CL = memotong akar/pepanjat; GCL = kedua-duanya. Keputusan ini alat bantu; keputusan muktamad tertakluk kepada penilaian pegawai. Cetak keputusan melalui <a href="#" data-go="laporanPf">Laporan Format 1 - 4</a> (pilihan Interpretasi).</p>`;
    $$('[data-go]', VIEW).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(b.dataset.go); }));
    ikatSepanduk();
  };

  /* ======================== HAD TEBANGAN (SMS) ========================= */
  VIEWS.sms = function () {
    const sett = S(); const cr = sett.kriteria;
    const ctx = E.context(proj, { filter: st.lap.filter });
    if (!ctx.nPlots) { VIEW.innerHTML = '<h1>Had Batas Tebangan (SMS)</h1><div class="kad kosong">Tiada data untuk diproses.</div>'; return; }
    const stand = E.computeStand(ctx); const res = E.computeCuttingOptions(ctx, stand); const key = res.jadualKriteria;
    if (!res.options.length) { VIEW.innerHTML = '<h1>Had Batas Tebangan (SMS)</h1><div class="makluman amaran">Tiada opsyen had tebangan dijana.</div>'; return; }
    const b = res.best; const sel = res.options.find(o => st.smsPilih && o.ld === st.smsPilih[0] && o.lb === st.smsPilih[1]) || b;
    const pass = res.options.filter(o => o.lulus).length;
    const detail = o => o ? `<table class="t"><tbody>
        <tr><td>Had tebangan</td><td class="n"><b>Damar ≥ ${o.ld} cm · Bukan damar ≥ ${o.lb} cm</b></td></tr>
        <tr><td>Isipadu bersih pengeluaran</td><td class="n"><b>${f2(o.vol)}</b> m³/ha (damar ${f2(o.volD)}, bukan ${f2(o.volB)})</td></tr>
        <tr><td>Anggaran isipadu bersih keseluruhan</td><td class="n">${proj.header.keluasan ? `<b>${(o.vol * proj.header.keluasan).toFixed(1)}</b> m³ (${f2(proj.header.keluasan)} ha)` : '<span class="nota">isi keluasan di Maklumat Kawasan</span>'}</td></tr>
        <tr><td>Pokok ditebang</td><td class="n">${f2(o.n)} /ha (damar ${f2(o.pctD)}%)</td></tr>
        <tr><td>Dirian tinggal setara (+30-45cm) - Jadual 3</td><td class="n">${f2(o.j3.t)} /ha (damar ${f2(o.j3.pct)}%)</td></tr>
        <tr><td>Dirian tinggal setara (+30-45cm) - Jadual 4</td><td class="n">${f2(o.j4.t)} /ha (damar ${f2(o.j4.pct)}%)</td></tr>
        <tr><td>Status kriteria</td><td class="n">${o.lulus ? '<span class="tag ok">Memenuhi semua kriteria</span>' : o.sebab.map(s => `<div><span class="tag ralat">✗</span> ${esc(s)}</div>`).join('')}</td></tr></tbody></table>` : '';
    VIEW.innerHTML = `${sepandukData()}<h1>Penentuan Had Batas Tebangan (SMS)</h1><p class="sub">Analisis opsyen had batas tebangan berdasarkan Jadual 3 & 4.</p>
      <div class="grid g2">
        <div class="kad"><h2>Kriteria cadangan</h2>
          <div class="grid g2" style="gap:10px">
            <div><label class="f">Minimum pokok setara dirian tinggal (/ha)</label><input type="number" step="0.5" id="kSetara" value="${cr.setaraMin}"></div>
            <div><label class="f">Berdasarkan</label><select id="kJadual"><option value="3" ${cr.jadual !== 4 ? 'selected' : ''}>Jadual 3 (tanpa 15-30 cm)</option><option value="4" ${cr.jadual === 4 ? 'selected' : ''}>Jadual 4 (dengan 15-30 cm) - tidak digunapakai lagi</option></select></div>
            <div><label class="f">HBT minimum damar (cm, 0 = tiada)</label><input type="number" step="5" id="kMinD" value="${cr.hbtMinDamar || 0}"></div>
            <div><label class="f">HBT minimum bukan damar (cm, 0 = tiada)</label><input type="number" step="5" id="kMinB" value="${cr.hbtMinBukan || 0}"></div>
            <div><label class="f">Isipadu bersih minimum (m³/ha, 0 = tiada)</label><input type="number" step="1" id="kVolMin" value="${cr.isipaduMin || 0}"></div>
            <div><label class="f">Isipadu bersih maksimum (m³/ha, 0 = tiada)</label><input type="number" step="1" id="kVolMaks" value="${cr.isipaduMaks || 0}"></div>
          </div>
          <label style="display:block;margin-top:10px"><input type="checkbox" id="kDamar" ${cr.semakPeratusDamar ? 'checked' : ''}> % damar dalam dirian tinggal tidak kurang daripada % damar dirian asal (<b>${f2(res.pctDamarAsal)}%</b>)</label>
          <p class="nota">Opsyen dijana: damar +${sett.hadDamarMaks} hingga +${sett.hadDamarMin} cm, bukan damar sekurang-kurangnya ${sett.bezaMin} cm lebih rendah dan tidak kurang daripada +${sett.hadBukanMin} cm. <b>${pass}</b> daripada ${res.options.length} opsyen memenuhi kriteria.</p>
        </div>
        <div class="kad" style="${b ? 'border-color:#e0a800' : ''}"><h2>${sel === b && b ? '★ Cadangan had tebangan' : (sel ? 'Opsyen dipilih' : 'Cadangan')}</h2>
          ${sel ? detail(sel) : `<div class="makluman amaran">Tiada opsyen memenuhi semua kriteria. Semak semula data atau kriteria. Opsyen dengan dirian tinggal tertinggi: Damar +${res.options.slice().sort((x, y) => y[key].t - x[key].t)[0].ld} / Bukan damar +${res.options.slice().sort((x, y) => y[key].t - x[key].t)[0].lb}.</div>`}
          ${sel && b && sel !== b ? `<p><button class="btn kecil" id="bBalikCadangan">Kembali ke cadangan (Damar +${b.ld} / Bukan +${b.lb})</button></p>` : ''}
          <p class="nota">Cadangan ini alat bantu sahaja; keputusan had tebangan tertakluk kepada garis panduan semasa dan kelulusan pihak berkuasa.</p>
        </div></div>
      <div class="kad"><h2>Matriks Opsyen Had Batas Tebangan</h2>
        <p class="nota" style="margin-top:0">Setiap petak: <b>isipadu bersih pengeluaran (m³/ha)</b> dan, di bawahnya, pokok setara dirian tinggal (/ha) - ${key === 'j4' ? 'Jadual 4' : 'Jadual 3'}. Klik petak untuk melihat butiran opsyen.</p>
        ${R.matriksOpsyen(res, sett, sel)}
        <div class="matriks-petunjuk"><span class="kotak lulus"></span> Memenuhi kriteria <span class="kotak cadangan"></span> ★ Cadangan <span class="kotak gagal"></span> Tidak memenuhi (minimum ${sett.kriteria.setaraMin} pokok setara/ha dan kriteria lain) <span class="kotak dipilih"></span> Opsyen dipilih</div></div>
      <div id="smsJadual">${R.jadualOpsyen(ctx, res, { filter: st.lap.filter }, key === 'j4')}${R.jadualOpsyen(ctx, res, { filter: st.lap.filter }, key !== 'j4')}</div>`;
    const saveCr = () => {
      const s = proj.settings ? proj.settings : (proj.settings = {});
      s.kriteria = { setaraMin: numv($('#kSetara').value), jadual: +$('#kJadual').value, isipaduMin: numv($('#kVolMin').value), isipaduMaks: numv($('#kVolMaks').value), semakPeratusDamar: $('#kDamar').checked, hbtMinDamar: numv($('#kMinD').value), hbtMinBukan: numv($('#kMinB').value) };
      st.smsPilih = null; touch(); VIEWS.sms();
    };
    ['#kSetara', '#kJadual', '#kVolMin', '#kVolMaks', '#kDamar', '#kMinD', '#kMinB'].forEach(id => $(id).onchange = saveCr);
    $$('#smsJadual tbody tr', VIEW).forEach(tr => { tr.style.cursor = 'pointer'; tr.onclick = () => { const c = tr.children; st.smsPilih = [intv(c[0].textContent.replace('+', '')), intv(c[1].textContent.replace('+', ''))]; VIEWS.sms(); window.scrollTo(0, 0); VIEW.scrollTop = 0; }; });
    $$('.matriks td[data-ld]', VIEW).forEach(td => td.onclick = () => { st.smsPilih = [+td.dataset.ld, +td.dataset.lb]; VIEWS.sms(); window.scrollTo(0, 0); VIEW.scrollTop = 0; });
    ikatSepanduk();
    const bb = $('#bBalikCadangan'); if (bb) bb.onclick = () => { st.smsPilih = null; VIEWS.sms(); };
  };

  /* ============================== SPESIES ============================== */
  VIEWS.spesies = function () {
    const used = new Map(); proj.plots.forEach(p => p.pokok.forEach(t => used.set(t.sp, (used.get(t.sp) || 0) + 1)));
    const q = st.spCari.trim().toLowerCase(), kq = st.spKump;
    const rows = SI.species.filter(s => (!q || String(s.k).startsWith(q) || (SI.names[s.n] || '').toLowerCase().indexOf(q) >= 0) && (!kq || (kq === 'guna' ? used.has(s.k) : String(s.g) === kq)));
    const pas = { 12: 'Berpasaran penuh', 13: 'Separuh berpasaran', 14: 'Pelbagai' };
    const adm = isAdmin();
    VIEW.innerHTML = `<h1>Senarai Spesies</h1><p class="sub">${SI.species.length} spesies. ${proj.customSpecies ? '<span class="tag amaran">Senarai telah diubah suai untuk projek ini</span>' : '<span class="tag ok">Senarai asal JPSM</span>'}</p>
      <div class="kad"><div class="baris-btn" style="margin-bottom:10px">
        <input type="text" id="spCari" placeholder="Cari kod atau nama…" value="${esc(st.spCari)}" style="max-width:260px">
        <select id="spKump" style="max-width:220px"><option value="">Semua kumpulan</option><option value="guna" ${kq === 'guna' ? 'selected' : ''}>Digunakan dalam data</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => `<option value="${g}" ${kq === String(g) ? 'selected' : ''}>Kumpulan ${g}</option>`).join('')}</select>
        <span class="nota">${rows.length} dipaparkan</span><div class="ruang"></div>
        ${adm ? `<button class="btn kecil utama" id="bSpBaru">+ Spesies baharu</button>
        ${proj.customSpecies ? '<button class="btn kecil bahaya" id="bSpReset">Pulih senarai asal</button>' : ''}
        <button class="btn kecil" id="bAdminKunci">${IKON('bukaKunci')} Kunci semula</button>` : `<button class="btn kecil" id="bAdminBuka">${IKON('kunci')} Buka kunci (admin)</button>`}</div>
        ${adm ? '' : `<div class="makluman info" style="margin:0 0 10px">Senarai spesies dikunci. Hanya admin boleh menambah, mengubah atau memadam spesies${isPF() ? ' dan menukar jenis RS' : ''}.</div>`}
        ${isPF() ? `<p class="nota" style="margin-top:0">Lajur <b>RS</b>: jenis RS, digunakan untuk status CT/PCT, Format 1B, 4A dan 4B.${adm ? ` Klik kotak untuk menukar bagi projek ini. ${proj.rsKod ? '<button class="btn kecil bahaya" id="bRsReset">Pulih senarai RS asal</button>' : ''}` : ''}</p>` : ''}
        <div class="skrol"><table class="t"><thead><tr><th class="n">Kod</th><th>Nama</th>${isPF() ? '<th>RS</th>' : ''}<th class="n">Kumpulan</th><th>Kaum</th><th>Pasaran</th><th>Sub-kumpulan</th><th class="n">Dalam data</th>${adm ? '<th></th>' : ''}</tr></thead><tbody>
        ${rows.map(s => `<tr><td class="n"><b>${s.k}</b></td><td>${esc(SI.names[s.n])}</td>${isPF() ? `<td><input type="checkbox" data-rs="${s.k}" ${PF.rsSet(proj).has(s.k) ? 'checked' : ''} ${adm ? '' : 'disabled'}></td>` : ''}<td class="n">${s.g}</td><td>${s.d === 10 ? '<span class="tag ok">Dipterokap</span>' : '<span class="tag">Bukan dipterokap</span>'}</td>
          <td>${pas[s.p] || s.p}</td><td class="nota">${esc((SI.names[s.s] || '').replace(/^JUMLAH\s+/, ''))}</td><td class="n">${used.get(s.k) || ''}</td>${adm ? `<td><button class="btn kecil" data-sp="${s.k}">Edit</button></td>` : ''}</tr>`).join('')}
        </tbody></table></div></div>`;
    $('#spCari').addEventListener('input', e => { st.spCari = e.target.value; const pos = e.target.selectionStart; VIEWS.spesies(); const i = $('#spCari'); i.focus(); i.setSelectionRange(pos, pos); });
    $('#spKump').onchange = e => { st.spKump = e.target.value; VIEWS.spesies(); };
    const ab = $('#bAdminBuka'); if (ab) ab.onclick = async () => { if (await bukaAdmin()) VIEWS.spesies(); };
    const ak = $('#bAdminKunci'); if (ak) ak.onclick = () => { sessionStorage.removeItem(SS_ADMIN); VIEWS.spesies(); toast('Senarai spesies dikunci semula.'); };
    if (!adm) return;
    $$('[data-sp]', VIEW).forEach(b => b.onclick = () => editSpecies(+b.dataset.sp));
    $('#bSpBaru').onclick = () => editSpecies(null);
    $$('[data-rs]', VIEW).forEach(c => c.onchange = () => {
      if (!isAdmin()) { VIEWS.spesies(); return; }
      const set = new Set(PF.rsSet(proj)); const k = +c.dataset.rs;
      if (c.checked) set.add(k); else set.delete(k);
      proj.rsKod = [...set].sort((a, b) => a - b); touch(true); toast(`Kod ${k} ${c.checked ? 'ditanda' : 'tidak lagi ditanda'} sebagai jenis RS.`);
    });
    const rsr = $('#bRsReset'); if (rsr) rsr.onclick = () => { delete proj.rsKod; touch(true); VIEWS.spesies(); toast('Senarai RS asal digunakan.'); };
    const rs = $('#bSpReset'); if (rs) rs.onclick = async () => { if (await confirmBox('Pulih senarai asal', 'Buang semua perubahan senarai spesies untuk projek ini?')) { proj.customSpecies = null; proj.customNames = null; rebuildSI(); touch(true); VIEWS.spesies(); } };
  };
  async function editSpecies(code) {
    if (!isAdmin()) { VIEWS.spesies(); return; }
    const s =code ? SI.byCode.get(code) : { k: '', g: 5, d: 11, j: 15, p: 12, n: 0, s: 0, t: 0 };
    const r = await modal(code ? `Edit spesies ${code}` : 'Spesies baharu', `
      <div class="grid g2" style="gap:10px">
        <div><label class="f">Kod spesies (1-9999)</label><input type="number" name="k" value="${s.k}" ${code ? 'disabled' : ''}></div>
        <div><label class="f">Nama</label><input type="text" name="nama" value="${esc(code ? SI.names[s.n] : '')}"></div>
        <div><label class="f">Kumpulan (1-9)</label><select name="g">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => `<option ${s.g === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
        <div><label class="f">Kaum</label><select name="d"><option value="10" ${s.d === 10 ? 'selected' : ''}>Dipterokap (damar)</option><option value="11" ${s.d === 11 ? 'selected' : ''}>Bukan dipterokap</option></select></div>
        <div><label class="f">Kumpulan pasaran</label><select name="p"><option value="12" ${s.p === 12 ? 'selected' : ''}>Berpasaran penuh</option><option value="13" ${s.p === 13 ? 'selected' : ''}>Separuh berpasaran</option><option value="14" ${s.p === 14 ? 'selected' : ''}>Pelbagai kumpulan pasaran</option></select></div>
      </div>${code ? '<p class="nota">Perubahan hanya untuk projek ini.</p>' : ''}`,
      [...(code ? [{ id: 'padam', label: 'Padam', cls: 'bahaya' }] : []), { id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Simpan', cls: 'utama' }]);
    if (r.id !== 'ok' && r.id !== 'padam') return;
    if (!proj.customSpecies) { proj.customSpecies = JSON.parse(JSON.stringify(E.DATA.species)); proj.customNames = JSON.parse(JSON.stringify(E.DATA.names)); }
    const list = proj.customSpecies, names = proj.customNames;
    if (r.id === 'padam') { proj.customSpecies = list.filter(x => x.k !== code); rebuildSI(); touch(true); VIEWS.spesies(); return; }
    const d = r.data; const g = intv(d.g);
    const groupTotal = +Object.keys(names).find(k => names[k] === 'JUMLAH KUMPULAN ' + g) || 0;
    if (code) {
      const x = list.find(y => y.k === code); x.g = g; x.d = intv(d.d); x.p = intv(d.p); x.t = groupTotal || x.t; names[x.n] = d.nama.toUpperCase();
    } else {
      const k = intv(d.k); if (!(k > 0 && k < 10000)) { toast('Kod tidak sah.', true); return; }
      if (list.some(y => y.k === k)) { toast('Kod ' + k + ' sudah wujud.', true); return; }
      const ni = Math.max(...Object.keys(names).map(Number)) + 1; names[ni] = (d.nama || 'SPESIES ' + k).toUpperCase();
      list.push({ k, g, d: intv(d.d), j: 15, p: intv(d.p), n: ni, s: 0, t: groupTotal }); list.sort((a, b) => a.k - b.k);
    }
    rebuildSI(); touch(true); VIEWS.spesies(); toast('Senarai spesies dikemaskini.');
  }

  /* ============================== TETAPAN ============================== */
  VIEWS.tetapan = function () {
    if (isPF()) {
      const P = PF.PIAWAI, Lh = PF.LUAS;
      VIEW.innerHTML = `<h1>Tetapan Pengiraan</h1>
        <div class="grid g2"><div class="kad"><h2>Saiz petak inventori</h2><table class="t"><thead><tr><th>Petak</th><th>Ukuran</th><th class="n">Keluasan (ha)</th><th>Yang dibanci</th></tr></thead><tbody>
          <tr><td>Utama</td><td>50 m × 20 m</td><td class="n">${Lh.utama}</td><td>Pokok >30 cm, pepanjat, bertam, buluh, palma, resam, halia, pisang</td></tr>
          <tr><td>Kedua</td><td>25 m × 20 m</td><td class="n">${Lh.kedua}</td><td>Pokok >15-30 cm dan pepanjatnya</td></tr>
          <tr><td>Ketiga</td><td>10 m × 10 m</td><td class="n">${Lh.ketiga}</td><td>Kayu jaras kecil >5-15 cm</td></tr>
          <tr><td>Keempat</td><td>5 m × 5 m</td><td class="n">${Lh.keempat}</td><td>Anak pokok >1.5 m tinggi - 5 cm</td></tr>
          <tr><td>Kelima</td><td>2 m × 2 m</td><td class="n">${Lh.kelima}</td><td>Anak benih 15 cm - 1.5 m tinggi</td></tr></tbody></table>
          <p class="nota">Nilai sehektar = bilangan pokok ÷ (bilangan petak × keluasan petak). Luas pangkal (BA) = π × D² / 40 000.</p></div>
        <div class="kad"><h2>Piawai & faktor setara</h2><table class="t"><tbody>
          <tr><td>Pokok >45 cm status 1</td><td class="n">≥ ${P.p45} pokok/ha</td></tr>
          <tr><td>Pokok >30-45 cm status 1 (+ setara >45 cm × ${P.setara30})</td><td class="n">≥ ${P.p30} pokok/ha</td></tr>
          <tr><td>Pokok >15-30 cm status 1 (+ setara >30-45 cm × ${P.setara15})</td><td class="n">≥ ${P.p15} pokok/ha</td></tr>
          <tr><td>Pokok >5-15 cm kesuburan 1 jenis RS (+ setara >15-30 cm × ${P.setara5})</td><td class="n">≥ ${P.p5} pokok/ha</td></tr>
          <tr><td>Anak pokok jenis RS</td><td class="n">≥ ${P.anakPokok}% petak berisi</td></tr>
          <tr><td>Anak benih jenis RS</td><td class="n">≥ ${P.anakBenih}% petak berisi</td></tr>
          <tr><td>Gangguan bertam/buluh - Jadual B / Jadual C</td><td class="n">${P.bbJadualB}% / ${P.bbJadualC}% petak</td></tr>
          <tr><td>Gangguan resam/halia/pisang (kelas ≥${P.rhpKelas}, >40% petak) - Jadual C</td><td class="n">${P.rhpJadualC}% petak</td></tr>
          <tr><td>Pokok status 3 >30-45 cm + setara >45 cm</td><td class="n">${P.status3} pokok/ha</td></tr></tbody></table></div></div>`;
      return;
    }
    // Nilai dikunci untuk pengguna biasa; admin boleh mengubahnya bagi projek ini (disimpan dalam proj.settings.nilai)
    const s = S(), adm = isAdmin();
    const ubahSuai = !!(proj.settings && proj.settings.nilai && Object.keys(proj.settings.nilai).length);
    const kunciAttr = adm ? 'step="any"' : 'readonly tabindex="-1" class="kunci"';
    const n = (k, lbl, step, note) => `<div class="medan"><label class="f">${lbl}</label><input type="number" data-k="${k}" value="${s[k]}" ${kunciAttr}>${note ? `<div class="nota">${note}</div>` : ''}</div>`;
    const arr = (k, lbl, note) => `<div class="medan"><label class="f">${lbl}</label><input type="text" data-ka="${k}" value="${esc(JSON.stringify(s[k]))}" ${adm ? '' : 'readonly tabindex="-1" class="kunci"'}>${note ? `<div class="nota">${note}</div>` : ''}</div>`;
    const KT = ['kelas:0', 'kelas:1', 'luasKelas', 'faktorBilBersih', 'faktorIsipaduBersih', 'setara', 'balakLalai'];
    VIEW.innerHTML = `<h1>Tetapan Pengiraan</h1>
      <p class="sub">${ubahSuai ? '<span class="tag amaran">Tetapan telah diubah suai untuk projek ini</span>' : '<span class="tag ok">Nilai lalai</span>'}</p>
      <div class="makluman info">Nilai lalai diambil daripada fail sokongan program PRE-F dan disahkan dengan saiz petak dalam Manual Pre-F: petak utama 50 m × 20 m = 0.1 ha, petak kedua 25 m × 20 m = 0.05 ha, petak ketiga 10 m × 10 m = 0.01 ha, petak keempat 5 m × 5 m = 0.0025 ha, petak kelima 2 m × 2 m = 0.0004 ha.
        ${adm ? '<b>Mod admin: perubahan hanya untuk projek ini dan disimpan dalam fail projek.</b>' : '<b>Nilai dikunci. Hanya admin boleh mengubah tetapan pengiraan.</b>'}</div>
      <div class="baris-btn" style="margin:0 0 14px">${adm
        ? `<button class="btn utama" id="bTetSimpan">Simpan tetapan</button>${ubahSuai ? '<button class="btn bahaya" id="bTetPulih">Pulih nilai lalai</button>' : ''}<button class="btn" id="bAdminKunci">${IKON('bukaKunci')} Kunci semula</button>`
        : `<button class="btn" id="bAdminBuka">${IKON('kunci')} Buka kunci (admin)</button>`}</div>
      <div class="kad"><h2>Kelas diameter (Jadual 1 - 4)</h2>
        <div style="overflow-x:auto"><table class="t" id="tbKelas"><thead><tr><th>#</th><th>Had bawah (cm)</th><th>Had atas (cm)</th><th>Luas petak (ha)</th><th>Faktor bil. bersih</th><th>Faktor isipadu bersih</th><th>Pemberat setara</th><th>Bil. balak lalai</th></tr></thead><tbody>
        ${s.kelas.map((c, i) => `<tr><td>${i + 1}</td>${[c[0], c[1], s.luasKelas[i], s.faktorBilBersih[i], s.faktorIsipaduBersih[i], +s.setara[i].toFixed(4), s.balakLalai[i]].map((v, j) => `<td><input type="number" data-kt="${KT[j]}" data-i="${i}" value="${v}" ${kunciAttr} style="width:90px"></td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        <p class="nota">Pemberat setara: bilangan pokok bersih dalam kelas didarab pemberat untuk mendapat "pokok setara +30-45 cm" dalam dirian tinggal (15-30 cm = 1/3, 30-45 cm = 1, ≥45 cm = 2; disahkan dengan output asal). Bil. balak lalai digunakan apabila bilangan balak tidak direkod.</p></div>
      <div class="grid g2">
        <div class="kad"><h2>Isipadu & opsyen had tebangan</h2>
          ${n('panjangBalak', 'Panjang sebatang balak (m)', 0.1, 'Isipadu = luas pangkal × bil. balak × panjang × faktor bentuk. Gandaan panjang × faktor bentuk = 3.25 m disahkan sepadan dengan output asal.')}
          ${n('faktorBentuk', 'Faktor bentuk', 0.01)}
          ${n('batasDirianTinggal', 'Diameter minimum dirian tinggal Jadual 3 (cm)', 1)}
          <div class="grid g2" style="gap:10px">${n('hadDamarMaks', 'Had damar tertinggi (cm)', 5)}${n('hadDamarMin', 'Had damar terendah (cm)', 5)}${n('hadBukanMin', 'Had bukan damar terendah (cm)', 5)}${n('bezaMin', 'Beza minimum damar - bukan damar (cm)', 5)}</div>
          ${n('langkah', 'Langkah opsyen (cm)', 1)}
          <label><input type="checkbox" id="kBundar" ${s.bundarSerasi ? 'checked' : ''} ${adm ? '' : 'disabled'}> Pembundaran serasi program asal (nilai kumulatif dibundarkan 2 t.p. sebelum Jadual 3 & 4)</label>
        </div>
        <div class="kad"><h2>Jadual 5 - 12</h2>
          ${arr('kelasPokokPepanjat', 'Kelas diameter pokok - pepanjat [[bawah,atas],…]')}
          ${arr('kelasPepanjat', 'Kelas diameter pepanjat [[bawah,atas],…]')}
          ${n('luasPepanjat', 'Luas petak pepanjat (ha)', 0.01, 'Pokok ≥30 cm (petak utama) dan pokok 15-30 cm (subpetak A + B) = 0.1 ha.')}
          ${arr('kelasBalak', 'Kelas diameter Jadual 6 & 7')}
          ${n('luasBalak', 'Luas petak Jadual 6 & 7 (ha)', 0.01, 'Petak utama 50 m × 20 m.')}
          ${n('luasBertamPalma', 'Luas petak bertam & palma (ha)', 0.0001, 'Dibanci dalam petak utama 50 m × 20 m.')}
          ${n('luasRotanBuluh', 'Luas petak rotan & buluh (ha)', 0.0001, 'Dibanci dalam petak utama 50 m × 20 m.')}
          ${arr('kelasSubur', 'Kelas diameter kesuburan')}
          ${arr('luasSubur', 'Luas petak kesuburan (ha) bagi setiap kelas', '5-15 cm: petak ketiga 10 m × 10 m; 15-30 cm: petak kedua (subpetak A) 25 m × 20 m.')}
          ${arr('luasAnakBenih', 'Luas petak anak pokok / anak benih (ha) [1.5m-5cm, 15cm-1.5m]', 'Anak pokok (>1.5 m tinggi - 5 cm): petak keempat 5 m × 5 m; anak benih (15 cm - 1.5 m tinggi): petak kelima 2 m × 2 m.')}
        </div></div>`;
    const ab = $('#bAdminBuka'); if (ab) ab.onclick = async () => { if (await bukaAdmin()) VIEWS.tetapan(); };
    const ak = $('#bAdminKunci'); if (ak) ak.onclick = () => { sessionStorage.removeItem(SS_ADMIN); VIEWS.tetapan(); toast('Tetapan pengiraan dikunci semula.'); };
    if (!adm) return;
    const bp = $('#bTetPulih'); if (bp) bp.onclick = async () => {
      if (!isAdmin()) { VIEWS.tetapan(); return; }
      if (!(await confirmBox('Pulih nilai lalai', 'Buang semua perubahan tetapan pengiraan untuk projek ini dan guna semula nilai lalai?'))) return;
      delete proj.settings.nilai; touch(true); VIEWS.tetapan(); toast('Nilai lalai digunakan semula.');
    };
    $('#bTetSimpan').onclick = () => {
      if (!isAdmin()) { VIEWS.tetapan(); return; }
      const D = E.DEFAULT_SETTINGS, baru = JSON.parse(JSON.stringify(S())), salah = [];
      $$('[data-k]', VIEW).forEach(i => { const v = parseFloat(i.value); if (!isFinite(v)) salah.push(i.closest('.medan').querySelector('label').textContent); else baru[i.dataset.k] = v; });
      $$('[data-kt]', VIEW).forEach(i => {
        const v = parseFloat(i.value), r = +i.dataset.i, [k, j] = i.dataset.kt.split(':');
        if (!isFinite(v)) { salah.push(`Kelas diameter baris ${r + 1}`); return; }
        if (j !== undefined) baru[k][r][+j] = v;
        else if (k === 'setara' && Math.abs(v - (+S().setara[r].toFixed(4))) < 1e-9) { /* kekal nilai tepat (cth. 1/3) */ }
        else baru[k][r] = v;
      });
      $$('[data-ka]', VIEW).forEach(i => {
        const k = i.dataset.ka; let v = null; try { v = JSON.parse(i.value); } catch (e) { }
        if (!(Array.isArray(v) && JSON.stringify(v).replace(/[-\d.e]+/g, 0) === JSON.stringify(D[k]).replace(/[-\d.e]+/g, 0))) salah.push(i.closest('.medan').querySelector('label').textContent + ` (format mesti seperti ${JSON.stringify(D[k])})`);
        else baru[k] = v;
      });
      baru.bundarSerasi = $('#kBundar').checked;
      if (baru.kelas.some(c => !(c[0] < c[1])) || baru.kelas.some((c, i) => i && c[0] < baru.kelas[i - 1][1])) salah.push('Kelas diameter: had bawah mesti kurang daripada had atas dan kelas mesti tersusun menaik');
      if (salah.length) { modal('Tetapan tidak disimpan', `<p>Sila betulkan:</p><ul>${salah.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); return; }
      const nilai = {};
      E.KUNCI_UBAH.forEach(k => { if (JSON.stringify(baru[k]) !== JSON.stringify(D[k])) nilai[k] = baru[k]; });
      const sett = proj.settings ? proj.settings : (proj.settings = {});
      if (Object.keys(nilai).length) sett.nilai = nilai; else delete sett.nilai;
      touch(true); VIEWS.tetapan();
      toast(Object.keys(nilai).length ? `Tetapan disimpan untuk projek ini (${Object.keys(nilai).length} perkara berbeza daripada nilai lalai).` : 'Semua nilai sama dengan nilai lalai.');
    };
  };

  /* =============================== BANTUAN ============================= */
  VIEWS.bantuan = function () {
    if (isPF()) {
      VIEW.innerHTML = `<div class="kad bantuan" style="max-width:980px">
      <h1>Panduan Pengguna Sistem POST-F</h1>
      <p>Sistem Inventori Hutan Selepas Tebangan (Post-F) dijalankan 2 - 5 tahun selepas kompartmen diusahasilkan untuk menentukan rawatan silvikultur.</p>
      <h2>1. Kemasukan data (Kad Inventori Hutan Selepas Tebangan)</h2>
      <table class="t" style="max-width:860px"><thead><tr><th>Kelas</th><th>Petak</th><th>Ruangan yang direkod</th></tr></thead><tbody>
        <tr><td><span class="kat B">>45</span> <span class="kat B">>30-45</span></td><td>Utama 50 m × 20 m</td><td>Kod, diameter, bil. balak, kualiti, status, silara, unggul, pepanjat (ruangan 27-53)</td></tr>
        <tr><td><span class="kat S">>15-30</span></td><td>Kedua 25 m × 20 m</td><td>Seperti di atas (ruangan 54-66)</td></tr>
        <tr><td><span class="kat K">>5-15</span></td><td>Ketiga 10 m × 10 m</td><td>Kod, diameter, kesuburan (ruangan 67-74)</td></tr>
        <tr><td>Anak pokok / benih</td><td>Keempat 5 × 5 m / kelima 2 × 2 m</td><td>Kod, bilangan >1.5 m - 5 cm, bilangan 15 cm - 1.5 m (ruangan 75-82)</td></tr></tbody></table>
      <p>Bertam, buluh dan palma direkod sebagai bilangan (0 - 9, kod 9 = 9 atau lebih); resam, halia dan pisang sebagai kelas peratus petak (1 = 0-20% ... 5 = 81-100%).</p>
      <h2>2. Kod</h2>
      <ul><li><b>Status:</b> 1 = Pokok Tebangan Akhir (CT) - jenis RS yang boleh menghasilkan balak 5 m kualiti 1 atau 2; 2 = Pokok Tebangan Akhir Berpotensi (PCT) - bukan jenis RS, balak 5 m kualiti 1 atau 2; 3 = Bukan Pokok Tebangan Akhir (NCT).</li>
        <li><b>Silara:</b> 1 = berbentuk baik dan sempurna; 2 = dahan di satu bahagian sempurna; 3 = tidak berbentuk baik dan kecil; 4 = dahan besar patah atau rosak.</li>
        <li><b>Unggul:</b> 1 = D (bebas dan unggul); 2 = C1 (seunggul dengan pokok berbatang baik); 3 = C2 (seunggul dengan pokok berbatang buruk/cacat); 4 = S1 (dinaungi pokok berbatang baik); 5 = S2 (dinaungi pokok berbatang buruk/cacat).</li>
        <li><b>Pepanjat:</b> bilangan pepanjat pada pokok CT dan PCT >15 cm (0 = tiada, 9 = 9 atau lebih).</li>
        <li><b>Kesuburan (KSN):</b> 1 = rupa batang baik dan subur; 2 = rupa batang baik tetapi tidak subur; 3 = rosak, reput, patah.</li>
        <li><b>Jenis RS:</b> Boleh diubah oleh admin bagi setiap projek di Senarai Spesies.</li></ul>
      <h2>3. Laporan Format 1 - 4</h2>
      <ul>${PF.FORMAT.map(j => `<li>${esc(j.nama)}</li>`).join('')}</ul>
      <h2>4. Penentuan rawatan silvikultur</h2>
      <p>Mengikut carta aliran: bermula dengan pokok >45 cm status 1 (≥25 pokok/ha), kemudian >30-45 cm (≥32, termasuk setara >45 cm × 2), >15-30 cm (≥100, termasuk setara >30-45 cm × 3), >5-15 cm kesuburan 1 jenis RS (≥400, termasuk setara >15-30 cm × 4), anak pokok RS (≥50% petak berisi) dan anak benih RS (≥30% petak berisi). Jenis rawatan dan status kompartmen ditentukan oleh Jadual A, B atau C.</p>
      <h2>5. Kad banci (Excel)</h2>
      <p>Kad Inventori Hutan Selepas Tebangan yang ditaip dalam Excel boleh dipilih terus semasa mencipta <b>+ Projek baharu</b>. Untuk menambah kad yang tiba kemudian atau kad yang telah dibetulkan, klik <b>Import Kad Banci</b> di halaman Kemasukan Data. ${TEMPLAT_PF}.</p>
    </div>`;
      return;
    }
    VIEW.innerHTML = `<div class="kad bantuan" style="max-width:980px">
      <h1>Panduan Pengguna Sistem PRE-F</h1>
      <h2>1. Kemasukan data</h2>
      <p>Setiap petak dikenal pasti dengan <b>Garisan</b> dan <b>Petak</b>. Masukkan semua pokok dalam petak tanpa had bilangan. Kelas pokok ditentukan oleh diameter:</p>
      <table class="t" style="max-width:720px"><thead><tr><th>Kelas</th><th>Diameter</th><th>Ruangan yang direkod</th><th>Keluasan petak lalai</th></tr></thead><tbody>
        <tr><td><span class="kat B">≥30</span></td><td>30 cm ke atas</td><td>Spesies, diameter, bil. balak (1-5), kualiti (1-3), pepanjat</td><td>0.1 ha (50 m × 20 m)</td></tr>
        <tr><td><span class="kat S">15-30</span></td><td>15 - 29.9 cm</td><td>Spesies, diameter, kesuburan (1-3), pepanjat</td><td>0.05 ha</td></tr>
        <tr><td><span class="kat K">5-15</span></td><td>5 - 14.9 cm</td><td>Spesies, diameter, kesuburan (1-3)</td><td>0.01 ha (kesuburan)</td></tr></tbody></table>
      <p>Kekunci pantas: <kbd>Enter</kbd> ke ruangan seterusnya (pokok baharu ditambah automatik di hujung baris terakhir), <kbd>Ctrl</kbd>+<kbd>Enter</kbd> tambah pokok, <kbd>↑</kbd>/<kbd>↓</kbd> pindah baris, <kbd>PgUp</kbd>/<kbd>PgDn</kbd> petak sebelum/seterusnya. Taip kod spesies atau pilih daripada senarai cadangan.</p>
      <h2>2. Kod</h2>
      <ul><li><b>Kualiti balak:</b> 1 = Balak kupas (terbaik), 2 = Balak gergaji (baik), 3 = Balak cacat (tidak baik).</li>
        <li><b>Kesuburan:</b> 1 = Rupa batang baik dan subur; 2 = Rupa batang baik tetapi tidak subur, atau tidak baik tetapi subur; 3 = Rosak, reput atau patah.</li>
        <li><b>Pepanjat:</b> diameter pepanjat (cm) dan kod 0 = tidak melingkari pokok lain, 1 = melingkari pokok lain.</li>
        <li><b>Resam:</b> kelas peratus kawasan petak ditumbuhi resam: 1 = 0-20%, 2 = 21-40%, 3 = 41-60%, 4 = 61-80%, 5 = 81-100%.</li></ul>
      <h2>3. Laporan yang dijana</h2>
      <ul>${R.JADUAL.map(j => `<li>${esc(j.nama)}</li>`).join('')}</ul>
      <h2>4. Formula pengiraan</h2>
      <ul><li>Luas pangkal (m²) = π × D² / 40 000 (D dalam cm).</li>
        <li>Isipadu (m³) = luas pangkal × (bil. balak × panjang balak) × faktor bentuk; lalai 5.0 m × 0.65.</li>
        <li>Nilai sehektar = jumlah dalam julat diameter ÷ (faktor × luas petak julat diameter tersebut). Faktor = bilangan petak inventori (dikira automatik).</li>
        <li>Bil. bersih & isipadu bersih = nilai kasar × faktor bersih julat diameter (FPRF01).</li>
        <li>Pokok setara (+30-45 cm) dalam dirian tinggal = Σ bil. bersih setiap julat diameter × pemberat (15-30 cm: 1/3; 30-45 cm: 1; ≥45 cm: 2).</li>
        <li>Opsyen had tebangan: setiap gabungan had damar (+90 hingga +50) dan bukan damar (sekurang-kurangnya 5 cm lebih rendah, minimum +45).</li></ul>
      <h2>5. Kad banci (Excel)</h2>
      <p>Kad Inventori Pre-F yang ditaip dalam Excel boleh dipilih terus semasa mencipta <b>+ Projek baharu</b>. Untuk menambah kad yang tiba kemudian atau kad yang telah dibetulkan, klik <b>Import Kad Banci</b> di halaman Kemasukan Data. Pokok sub-petak B tidak dikira dalam Jadual 1 - 4. ${TEMPLAT_PREF}.</p>
      <h2>6. Saiz petak inventori</h2>
      <table class="t" style="max-width:720px"><thead><tr><th>Petak</th><th>Ukuran</th><th>Keluasan</th><th>Yang dibanci</th></tr></thead><tbody>
        <tr><td>Utama</td><td>50 m × 20 m</td><td>0.1 ha</td><td>Pokok ≥30 cm, pepanjat, bertam, palma, resam, rotan, buluh</td></tr>
        <tr><td>Kedua (subpetak A)</td><td>25 m × 20 m</td><td>0.05 ha</td><td>Pokok 15-30 cm dan pepanjatnya</td></tr>
        <tr><td>Kedua (subpetak B)</td><td>25 m × 20 m</td><td>0.05 ha</td><td>Pokok 15-30 cm yang dilingkari pepanjat sahaja</td></tr>
        <tr><td>Ketiga</td><td>10 m × 10 m</td><td>0.01 ha</td><td>Pokok 5-15 cm (kayu jaras kecil)</td></tr>
        <tr><td>Keempat</td><td>5 m × 5 m</td><td>0.0025 ha</td><td>Anak pokok (>1.5 m tinggi - 5 cm)</td></tr>
        <tr><td>Kelima</td><td>2 m × 2 m</td><td>0.0004 ha</td><td>Anak benih (15 cm - 1.5 m tinggi)</td></tr></tbody></table>
    </div>`;
  };

  /* ================================ MULA ================================ */
  // Tetingkap aplikasi (Edge/Chrome --app atau aplikasi dipasang): besarkan memenuhi skrin.
  // Edge mengingati saiz tetingkap terakhir dan mengabaikan --start-maximized; dalam tab biasa ini tiada kesan.
  (function penuhSkrin() {
    const tetingkapApp = !window.toolbar.visible || window.matchMedia('(display-mode: standalone)').matches;
    const telefon = window.matchMedia('(pointer: coarse)').matches;
    if (!tetingkapApp || telefon) return;
    if (window.outerWidth >= screen.availWidth - 8 && window.outerHeight >= screen.availHeight - 8) return;
    try { window.moveTo(screen.availLeft || 0, screen.availTop || 0); window.resizeTo(screen.availWidth, screen.availHeight); } catch (e) { /* diabaikan */ }
  })();
  // Kemas kini nama dalam senarai projek mengikut peraturan nama semasa (cth. "65" -> "KOMPARTMEN 65").
  // Hanya nama paparan dalam indeks yang berubah; data projek tidak disentuh.
  (function segarNamaIndeks() {
    const list = listProjects(); let ubah = false;
    list.forEach(x => {
      try { const raw = localStorage.getItem(LSP(x.id)); if (!raw) return; const n = projName(JSON.parse(raw)); if (n !== x.nama) { x.nama = n; ubah = true; } } catch (e) { /* diabaikan */ }
    });
    if (ubah) writeIndex(list);
  })();
  // Suis tutup sementara: fail status.json di pelayan ({"tutup": true/false, "mesej": "..."}).
  // Status terakhir diingati dalam peranti supaya penutupan kekal berkuat kuasa semasa luar talian.
  // Data projek tidak disentuh.
  (function suisStatus() {
    const KUNCI = 'sph.status';
    const papar = s => {
      let o = document.getElementById('notisTutup');
      if (!s || !s.tutup) { if (o) o.remove(); return; }
      if (!o) { o = document.createElement('div'); o.id = 'notisTutup'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true'); document.body.appendChild(o); }
      o.innerHTML = `<div class="nt-kad"><div class="nt-logo"><img src="img/logo-negeri.png" alt="" onerror="this.hidden=true"><img src="img/logo-perhutanan.png" alt="" onerror="this.hidden=true"></div>
        <div class="nt-org">Jabatan Perhutanan Negeri Kelantan</div><h2>Sistem ditutup sementara</h2>
        <p>${esc(s.mesej || 'Sistem ditutup sementara untuk penyelenggaraan.')}</p>
        <p class="nt-nota">Data projek anda kekal selamat dalam peranti ini dan akan tersedia semula apabila sistem dibuka.</p>
        <button class="btn" id="ntSemak">Semak semula</button></div>`;
      $('#ntSemak', o).onclick = semak;
    };
    const ingat = () => { try { return JSON.parse(localStorage.getItem(KUNCI)); } catch (e) { return null; } };
    function semak() {
      fetch('status.json?t=' + Date.now(), { cache: 'no-store' })
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(s => { s = { tutup: s.tutup === true, mesej: String(s.mesej || '') }; localStorage.setItem(KUNCI, JSON.stringify(s)); papar(s); })
        .catch(() => papar(ingat()));   // luar talian / fail tiada: guna status terakhir yang diketahui
    }
    papar(ingat()); semak();
    window.addEventListener('online', semak);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) semak(); });
    setInterval(semak, 5 * 60 * 1000);
  })();
  // Tiada modul dibuka semasa mula; pengguna memilih Pre-F / Post-F di menu sisi
  setModul(null);
  // Logo dipaparkan terus daripada HTML; applyLogos hanya selepas semakan fail selesai
  probeLogoFiles(() => { applyLogos(); if (view === 'kawasan' || view === 'laporan') VIEWS[view](); });
  go('kosong');
  // Komputer: beforeunload. Telefon: pagehide / visibilitychange (apabila aplikasi ditukar atau skrin dikunci)
  window.addEventListener('beforeunload', flushSave);
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
})();
