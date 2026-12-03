/* ==========================================================================
   SISTEM PRE-F 2026 - Aplikasi
   ========================================================================== */
(function () {
  'use strict';
  const E = window.PrefEngine, R = window.PrefReports, IKON = window.IKON;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f2 = v => (+v || 0).toFixed(2);
  const numv = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const intv = v => { const n = parseInt(v, 10); return isFinite(n) ? n : 0; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const VIEW = $('#view');

  /* ------------------------------ STORAN ------------------------------- */
  const LS_INDEX = 'pref2026.index', LS_LAST = 'pref2026.last', LSP = id => 'pref2026.p.' + id;
  let proj = null, projId = null, view = 'utama', saveTimer = null, SI = null, validasi = null;
  const st = {
    plotIdx: 0, fokusPokok: -1, cariPetak: '',
    lap: { jadual: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], baris: 'kumpulan', sembunyiKosong: false, filter: { mode: 'semua' }, faktor: 0 },
    semak: 'semua', spCari: '', spKump: '', smsPilih: null, smsJadual: 0
  };

  const listProjects = () => { try { return JSON.parse(localStorage.getItem(LS_INDEX)) || []; } catch (e) { return []; } };
  function writeIndex(list) { localStorage.setItem(LS_INDEX, JSON.stringify(list)); }
  function projName(p) { const h = p.header || {}; return (h.kompatmen || '').trim() || (h.namaFail || '').trim() || 'Projek tanpa nama'; }
  function saveNow() {
    if (!proj) return;
    proj.dikemaskini = new Date().toISOString();
    try {
      localStorage.setItem(LSP(projId), JSON.stringify(proj));
      const list = listProjects().filter(x => x.id !== projId);
      list.unshift({ id: projId, nama: projName(proj), kemaskini: proj.dikemaskini, petak: proj.plots.length, pokok: proj.plots.reduce((s, p) => s + p.pokok.length, 0) });
      writeIndex(list);
      localStorage.setItem(LS_LAST, projId);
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
    saveTimer = setTimeout(() => { saveTimer = null; saveNow(); updateBadge(); $('#namaProjek').textContent = projName(proj); }, 500);
    if (rerenderBadge) updateBadge();
  }
  // Simpan segera perubahan yang masih menunggu (sebelum tukar projek / aplikasi ditutup)
  function flushSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; saveNow(); } }
  function openProject(id) {
    flushSave();
    const raw = localStorage.getItem(LSP(id));
    if (!raw) { toast('Projek tidak dijumpai.', true); return false; }
    proj = normalise(JSON.parse(raw)); projId = id; st.plotIdx = 0; validasi = null; rebuildSI();
    localStorage.setItem(LS_LAST, id);
    $('#namaProjek').textContent = projName(proj);
    updateBadge();
    return true;
  }
  function setProject(p, name) {
    flushSave();
    proj = normalise(p); projId = uid(); st.plotIdx = 0; validasi = null; rebuildSI();
    if (name && !proj.header.kompatmen) proj.header.kompatmen = name;
    saveNow(); $('#namaProjek').textContent = projName(proj); updateBadge();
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
  function getValidasi() { if (!validasi) validasi = E.validate(proj); return validasi; }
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
  function saveProjectFile() {
    if (!proj) return;
    saveNow();
    download(safeName(projName(proj)) + '.prefjson', JSON.stringify(proj, null, 1), 'application/json');
  }

  /* ------------------------------ NAVIGASI ----------------------------- */
  const VIEWS = {};
  function go(v, opts) {
    if (!proj && v !== 'utama' && v !== 'bantuan') { toast('Sila buka atau cipta projek dahulu.'); v = 'utama'; }
    if (view === 'data' && proj) cleanEmptyTrees(st.plotIdx);
    view = v; Object.assign(st, opts || {});
    $$('#sidebar a').forEach(a => a.classList.toggle('aktif', a.dataset.v === v));
    menu(false);
    VIEW.scrollTop = 0; window.scrollTo(0, 0);
    VIEWS[v]();
  }
  // Menu (butang menu) untuk skrin kecil (telefon / tablet)
  function menu(buka) { document.body.classList.toggle('menu-buka', buka === undefined ? !document.body.classList.contains('menu-buka') : buka); }
  $('#btnMenu').addEventListener('click', () => menu());
  $('#latarMenu').addEventListener('click', () => menu(false));
  $('#sidebar').addEventListener('click', e => { const a = e.target.closest('a[data-v]'); if (a) go(a.dataset.v); });
  $('#btnSimpanFail').addEventListener('click', () => { if (!proj) { toast('Tiada projek dibuka.'); return; } saveProjectFile(); });
  // Buang baris pokok yang langsung tidak diisi
  function cleanEmptyTrees(pi) {
    const p = proj && proj.plots[pi]; if (!p) return;
    const before = p.pokok.length; p.pokok = p.pokok.filter(t => !E.isEmptyTree(t));
    if (p.pokok.length !== before) touch();
  }
  const nPokok = p => p.pokok.filter(t => !E.isEmptyTree(t)).length;
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveProjectFile(); }
    if (e.ctrlKey && e.key === 'p' && view === 'laporan') { /* biar pelayar cetak */ }
  });

  /* ================================ UTAMA ============================== */
  VIEWS.utama = function () {
    const list = listProjects();
    const s = proj ? E.stats(proj) : null;
    const v = proj ? getValidasi() : [];
    const ral = v.filter(x => x.level === 'ralat').length;
    VIEW.innerHTML = `
      <h1 style="margin-bottom:18px">Sistem Inventori Hutan Sebelum Tebangan (Pre-F)</h1>
      ${proj ? `
      <div class="kad"><div class="baris-btn"><div><h2 style="margin:0">${esc(projName(proj))}</h2>
        <div class="nota">${esc(proj.header.jabatan)} · ${proj.header.hsk ? esc(proj.header.hsk) + ' · ' : ''}${esc(proj.header.daerah)} · ${f2(proj.header.keluasan)} ha · dikemaskini ${new Date(proj.dikemaskini).toLocaleString('ms-MY')}</div></div>
        <div class="ruang"></div><button class="btn" data-go="kawasan">Edit maklumat kawasan</button></div></div>
      <div class="grid g5" style="margin-bottom:16px">
        <div class="stat"><div class="n">${s.plots}</div><div class="l">Petak inventori</div></div>
        <div class="stat"><div class="n">${s.garisan}</div><div class="l">Garisan</div></div>
        <div class="stat"><div class="n">${s.big}</div><div class="l">Pokok ≥ 30 cm</div></div>
        <div class="stat"><div class="n">${s.mid}</div><div class="l">Pokok 15 - 30 cm</div></div>
        <div class="stat"><div class="n">${s.small}</div><div class="l">Pokok 5 - 15 cm</div></div>
      </div>
      ${v.length ? `<div class="makluman ${ral ? 'ralat' : 'amaran'}">Semakan data: <b>${ral}</b> ralat dan <b>${v.length - ral}</b> amaran. <a href="#" data-go="semakan">Lihat semakan →</a></div>` : (s.plots ? '<div class="makluman ok">Semakan data: tiada ralat dikesan.</div>' : '')}
      <div class="grid g4" style="margin-bottom:16px">
        <button class="btn" data-go="data">${IKON('data')} Masukkan / edit data</button>
        <button class="btn" data-go="semakan">${IKON('semakan')} Semak data</button>
        <button class="btn utama" data-go="laporan">${IKON('laporan')} Jana laporan</button>
        <button class="btn" data-go="sms">${IKON('sms')} Tentukan had tebangan</button>
      </div>` : `<div class="makluman info">Tiada projek dibuka. Cipta projek baharu, import fail data PRE-F lama, atau buka fail projek.</div>`}
      <div class="kad"><div class="baris-btn" style="margin-bottom:10px"><h2 style="margin:0">Projek</h2><div class="ruang"></div>
        <button class="btn utama" id="bBaru">+ Projek baharu</button><button class="btn" id="bImportKad">${IKON('jadual')} Import kad banci (Excel)</button><button class="btn" id="bImportLama">Import fail data lama</button>
        <button class="btn" id="bBukaFail">Buka fail projek (.prefjson)</button><button class="btn" id="bContoh">Muat data contoh</button></div>
        ${list.length ? `<div class="lebar"><table class="t"><thead><tr><th>Nama projek</th><th class="n">Petak</th><th class="n">Pokok</th><th>Dikemaskini</th><th></th></tr></thead><tbody>
          ${list.map(p => `<tr class="${p.id === projId ? 'aktif' : ''}"><td>${p.id === projId ? '<span class="tag ok">dibuka</span> ' : ''}<b>${esc(p.nama)}</b></td><td class="n">${p.petak || 0}</td><td class="n">${p.pokok || 0}</td>
            <td>${new Date(p.kemaskini).toLocaleString('ms-MY')}</td><td style="text-align:right;white-space:nowrap">
            <button class="btn kecil" data-buka="${p.id}">Buka</button> <button class="btn kecil" data-salin="${p.id}">Salin</button> <button class="btn kecil bahaya" data-padam="${p.id}">Padam</button></td></tr>`).join('')}
          </tbody></table></div>` : '<div class="kosong">Belum ada projek.</div>'}
        <p class="nota" style="margin-top:10px">Projek disimpan automatik dalam storan pelayar pada peranti ini. Gunakan <b>Simpan Fail</b> (Ctrl+S) untuk menyimpan salinan fail sebagai sandaran atau untuk dipindahkan ke peranti lain.</p>
      </div>
      <div class="kad"><h2>Aliran kerja</h2>
        <ol style="margin:0;padding-left:20px;line-height:1.9">
          <li><b>Maklumat Kawasan</b> - isi tajuk laporan (Jabatan, Kompartmen, Hutan Simpan, Daerah) dan keluasan.</li>
          <li><b>Kemasukan Data</b> - masukkan data borang lapangan mengikut garisan & petak, atau import fail data PRE-F lama.</li>
          <li><b>Semakan Data</b> - betulkan ralat kod spesies, diameter, kod kualiti, urutan garisan/petak.</li>
          <li><b>Laporan</b> - jana Jadual 1 - 12, cetak / simpan PDF, atau eksport ke Excel.</li>
          <li><b>Had Tebangan (SMS)</b> - bandingkan opsyen had tebangan dan lihat cadangan berdasarkan kriteria.</li>
        </ol></div>`;
    $$('[data-go]', VIEW).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(b.dataset.go); }));
    $('#bBaru').onclick = newProjectDialog;
    $('#bImportLama').onclick = () => importLegacyFlow('baru');
    $('#bImportKad').onclick = () => importKadFlow(proj ? 'kemaskini' : 'baru');
    $('#bBukaFail').onclick = openProjectFile;
    $('#bContoh').onclick = loadSample;
    $$('[data-buka]', VIEW).forEach(b => b.onclick = () => { if (openProject(b.dataset.buka)) { toast('Projek dibuka.'); go('utama'); } });
    $$('[data-salin]', VIEW).forEach(b => b.onclick = () => {
      const raw = localStorage.getItem(LSP(b.dataset.salin)); if (!raw) return;
      const p = JSON.parse(raw); p.header.kompatmen = (p.header.kompatmen || 'Projek') + ' (salinan)'; setProject(p); toast('Salinan projek dicipta.'); go('utama');
    });
    $$('[data-padam]', VIEW).forEach(b => b.onclick = async () => {
      const it = listProjects().find(x => x.id === b.dataset.padam);
      if (!await confirmBox('Padam projek', `Padam projek <b>${esc(it ? it.nama : '')}</b> daripada komputer ini? Tindakan ini tidak boleh dibatalkan. Pastikan anda telah menyimpan fail sandaran jika perlu.`, 'Padam')) return;
      if (projId === b.dataset.padam) { clearTimeout(saveTimer); saveTimer = null; } else flushSave();
      localStorage.removeItem(LSP(b.dataset.padam)); writeIndex(listProjects().filter(x => x.id !== b.dataset.padam));
      if (projId === b.dataset.padam) { proj = null; projId = null; $('#namaProjek').textContent = '-'; $('#statusSimpan').textContent = ''; updateBadge(); }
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

  async function newProjectDialog() {
    const F = hskFieldsHTML({ hsk: '', daerah: '' }, 'Hutan Simpan Kekal', 'Daerah / Jajahan');
    const pr = modal('Projek baharu', `
      <div class="medan"><label class="f">Jabatan</label><input type="text" name="jabatan" value="JABATAN PERHUTANAN NEGERI KELANTAN"></div>
      <div class="medan">${F.daerah}</div>
      <div class="medan">${F.hsk}</div>
      <div class="medan"><label class="f">Kompartmen</label><input type="text" name="kompatmen" placeholder="cth. KOMPARTMEN 64"></div>
      <div class="medan"><label class="f">Keluasan (ha)</label><input type="number" step="0.01" name="keluasan"></div>
      <div class="medan"><label class="f">Kad banci Excel (pilihan) - garisan, petak & pokok diisi automatik</label>
        <input type="file" id="kadBaru" accept=".xlsx" multiple><div class="nota">Boleh pilih beberapa fail .xlsx sekali gus (Kad Inventori Pre-F, Lampiran 4).</div></div>`,
      [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Cipta', cls: 'utama' }]);
    bindHskDaerah($('.modal'), () => {});
    let failKad = [];
    $('#kadBaru').addEventListener('change', e => { failKad = Array.from(e.target.files || []); });
    const r = await pr;
    if (r.id !== 'ok') return;
    const p = E.newProject();
    p.header.jabatan = r.data.jabatan.toUpperCase(); p.header.kompatmen = r.data.kompatmen.toUpperCase(); p.header.hsk = r.data.hsk.toUpperCase(); p.header.daerah = r.data.daerah.toUpperCase();
    if (!p.header.daerah && hskJajahan(p.header.hsk).length === 1) p.header.daerah = hskJajahan(p.header.hsk)[0]; p.header.keluasan = numv(r.data.keluasan);
    setProject(p); toast('Projek baharu dicipta.');
    if (failKad.length) { await importKadFlow('tambah', failKad, true); return; }
    go('data');
  }
  async function openProjectFile() {
    // tiada penapis jenis fail: telefon Android tidak mengenali sambungan .prefjson
    const f = await pickFile(''); if (!f) return;
    try {
      const p = JSON.parse(f.text);
      if (Array.isArray(p.projek)) { // fail sandaran penuh
        p.projek.forEach(x => setProject(x)); toast(`${p.projek.length} projek dipulihkan.`); go('utama'); return;
      }
      if (!p.plots) throw new Error('format');
      setProject(p); toast('Fail projek dibuka: ' + f.name); go('utama');
    } catch (e) { toast('Fail bukan fail projek PRE-F yang sah.', true); }
  }

  /* ------------------------- IMPORT KAD BANCI (EXCEL) ------------------------ */
  async function importKadFlow(mode, files, senyap) {
    files = files || await pickFiles('.xlsx', true);
    if (!files || !files.length) return;
    const semua = [], gagal = [];
    for (const f of files) {
      try { (await window.PrefKadBanci.bacaFail(f)).forEach(k => semua.push(k)); }
      catch (e) { gagal.push(`${f.name}: ${e.message || e}`); }
    }
    if (!semua.length) { toast(gagal[0] || 'Tiada kad Pre-F dijumpai dalam fail ini.', true); return; }
    const res = window.PrefKadBanci.gabung(semua);
    const nPokok = res.plots.reduce((s, p) => s + p.pokok.length, 0), nAb = res.plots.reduce((s, p) => s + p.abList.length, 0);
    const amaran = gagal.concat(res.amaran);
    // petak dalam kad yang sudah wujud dalam projek semasa (garisan & petak sama)
    const sudahAda = proj ? res.plots.filter(n => proj.plots.some(x => x.g === n.g && x.p === n.p)) : [];
    if (mode === 'tambah' && sudahAda.length) mode = 'kemaskini';
    if (!senyap) {
      const ok = await modal('Import kad banci (Excel)', `
        <p><b>${files.length}</b> fail, <b>${res.kad}</b> kad: <b>${res.plots.length}</b> petak, <b>${nPokok}</b> pokok, <b>${nAb}</b> rekod anak benih.</p>
        <div class="nota" style="margin-bottom:8px">${res.plots.map(p => `Garisan ${p.g} Petak ${p.p} (${p.pokok.length} pokok)`).slice(0, 8).join(' · ')}${res.plots.length > 8 ? ' …' : ''}</div>
        ${amaran.length ? `<div class="makluman amaran">${amaran.slice(0, 6).map(esc).join('<br>')}${amaran.length > 6 ? `<br>… dan ${amaran.length - 6} lagi` : ''}</div>` : ''}
        <div class="medan"><label class="f">Tindakan</label><select name="mode">
          <option value="baru" ${mode === 'baru' ? 'selected' : ''}>Cipta projek baharu</option>
          ${proj ? `<option value="kemaskini" ${mode === 'kemaskini' ? 'selected' : ''}>Kemas kini petak dalam projek semasa (ganti petak yang sama, tambah petak baharu)</option>
          <option value="tambah" ${mode === 'tambah' ? 'selected' : ''}>Gabung ke petak sedia ada (pokok ditambah, bukan diganti)</option>
          <option value="ganti">Ganti SEMUA data projek semasa</option>` : ''}
        </select></div>
        ${sudahAda.length ? `<div class="makluman info"><b>${sudahAda.length} petak</b> dalam kad ini sudah ada dalam projek (${sudahAda.slice(0, 5).map(p => `G${p.g}/P${p.p}`).join(', ')}${sudahAda.length > 5 ? ' …' : ''}). Pilih <b>Kemas kini petak</b> jika kad telah dibetulkan, supaya data lama diganti dan pokok tidak berganda.</div>` : ''}
        <p class="nota">Kad dengan garisan & petak yang sama dalam fail yang dipilih digabungkan ke petak yang sama.</p>`,
        [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Import', cls: 'utama' }]);
      if (ok.id !== 'ok') return;
      mode = ok.data.mode;
    }
    const baru = res.plots.map(pl => Object.assign(E.emptyPlot(), pl, { pokok: pl.pokok.map(t => Object.assign(E.emptyTree(), t)) }));
    if (mode === 'baru' || !proj) {
      const p = E.newProject(); p.header.jabatan = 'JABATAN PERHUTANAN NEGERI KELANTAN'; p.plots = baru; setProject(p);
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
        ada.bertam += n.bertam; ada.palma += n.palma; ada.resam = Math.max(ada.resam, n.resam);
        n.rotan.forEach((v, i) => ada.rotan[i] += v); n.buluh.forEach((v, i) => ada.buluh[i] += v);
      });
      proj.plots.sort((a, b) => a.g - b.g || a.p - b.p);
    }
    const h = proj.header;
    if (!h.ketuaPasukan && res.ketuaPasukan) h.ketuaPasukan = res.ketuaPasukan.toUpperCase();
    if (!h.tarikhInventori && res.tarikh) h.tarikhInventori = res.tarikh;
    if (!h.kompatmen && res.komp) h.kompatmen = 'KOMPARTMEN ' + res.komp;
    st.plotIdx = 0; validasi = null; saveNow(); updateBadge(); $('#namaProjek').textContent = projName(proj);
    toast(`Import kad banci selesai: ${res.plots.length} petak, ${nPokok} pokok.`);
    if (senyap && amaran.length) toast(amaran.length + ' amaran semasa import - lihat Semakan Data.', true);
    go('semakan');
  }

  /* ----------------------------- IMPORT LAMA --------------------------- */
  async function importLegacyFlow(mode) {
    const f = await pickFile('', 'windows-1252'); if (!f) return;
    const sett = proj && mode !== 'baru' ? S() : E.DEFAULT_SETTINGS;
    const res = E.parseLegacyFile(f.text, sett);
    if (!res.plots.length) { toast('Tiada rekod data dijumpai dalam fail ini.', true); return; }
    const trees = res.plots.reduce((s, p) => s + p.pokok.length, 0);
    const ok = await modal('Import fail data lama', `
      <p>Fail <b>${esc(f.name)}</b>: <b>${res.lineCount}</b> baris data, <b>${res.plots.length}</b> petak, <b>${trees}</b> pokok.</p>
      ${res.warnings.length ? `<div class="makluman amaran">${res.warnings.slice(0, 5).map(esc).join('<br>')}${res.warnings.length > 5 ? `<br>… dan ${res.warnings.length - 5} lagi` : ''}</div>` : ''}
      <div class="medan"><label class="f">Tindakan</label><select name="mode">
        <option value="baru" ${mode === 'baru' ? 'selected' : ''}>Cipta projek baharu</option>
        ${proj ? `<option value="tambah" ${mode === 'tambah' ? 'selected' : ''}>Tambah ke projek semasa</option><option value="ganti" ${mode === 'ganti' ? 'selected' : ''}>Ganti data projek semasa</option>` : ''}
      </select></div>
      <label><input type="checkbox" name="header" checked> Pilih fail HEADER (tajuk laporan) selepas ini</label>`,
      [{ id: 'batal', label: 'Batal' }, { id: 'ok', label: 'Import', cls: 'utama' }]);
    if (ok.id !== 'ok') return;
    const base = f.name.replace(/\.[^.]*$/, '');
    if (ok.data.mode === 'baru' || !proj) {
      const p = E.newProject(); p.plots = res.plots; p.header.namaFail = base; p.header.kompatmen = '';
      setProject(p); if (!proj.header.kompatmen) proj.header.kompatmen = base.toUpperCase();
    } else if (ok.data.mode === 'ganti') { proj.plots = res.plots; proj.header.namaFail = base; }
    else { proj.plots = proj.plots.concat(res.plots); }
    if (ok.data.header) {
      const hf = await pickFile('', 'windows-1252');
      if (hf) { Object.assign(proj.header, E.parseLegacyHeader(hf.text)); toast('Fail HEADER dibaca.'); }
    }
    saveNow(); validasi = null; updateBadge(); $('#namaProjek').textContent = projName(proj);
    toast(`Import selesai: ${res.plots.length} petak, ${trees} pokok.`);
    go('semakan');
  }

  /* ---------------------------- DATA CONTOH ---------------------------- */
  function loadSample() {
    let seed = 20261126; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const dip = E.DATA.species.filter(s => s.d === 10).map(s => s.k), nd = E.DATA.species.filter(s => s.d === 11).map(s => s.k);
    const p = E.newProject();
    Object.assign(p.header, { jabatan: 'JABATAN PERHUTANAN NEGERI KELANTAN', hsk: 'HSK CONTOH', kompatmen: 'KOMPARTMEN 99 (DATA CONTOH)', daerah: 'JAJAHAN KELANTAN TIMUR', tambahan: 'DATA REKAAN UNTUK LATIHAN SAHAJA', keluasan: 120, namaFail: 'CONTOH' });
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
    const fld = (k, lbl, ph, type) => `<div class="medan"><label class="f">${lbl}</label><input type="${type || 'text'}" ${type === 'number' ? 'step="0.01"' : ''} data-h="${k}" value="${esc(h[k])}" placeholder="${esc(ph || '')}"></div>`;
    const F = hskFieldsHTML(h, 'Baris 3 - Hutan Simpan Kekal', 'Baris 5 - Daerah / Jajahan');
    VIEW.innerHTML = `<h1>Maklumat Kawasan</h1><p class="sub">Maklumat ini dicetak pada kepala setiap jadual laporan.</p>
      <div class="grid g2"><div class="kad" id="kadTajuk"><h2>Tajuk laporan</h2>
        ${fld('jabatan', 'Baris 1 - Jabatan', 'JABATAN PERHUTANAN NEGERI ...')}
        ${fld('tajuk', 'Baris 2 - Tajuk', 'INVENTORI HUTAN SEBELUM TEBANGAN (Pre-F Inventory).')}
        <div class="medan">${F.hsk}</div>
        ${fld('kompatmen', 'Baris 4 - Kompartmen', 'cth. KOMPARTMEN 64')}
        <div class="medan">${F.daerah}</div>
        ${fld('tambahan', 'Baris 6 - Tambahan (pilihan)', 'cth. SYARIKAT ...')}
      </div><div class="kad"><h2>Maklumat lain</h2>
        ${fld('keluasan', 'Keluasan kawasan (ha)', '', 'number')}
        ${fld('namaFail', 'Nama fail data', '')}
        ${fld('tarikhInventori', 'Tarikh inventori', '', 'date')}
        ${fld('ketuaPasukan', 'Ketua pasukan / pegawai', '')}
        <div class="medan"><label class="f">Faktor (kosongkan = bilangan petak inventori)</label><input type="number" step="0.01" id="faktor" value="${proj.faktor || ''}" placeholder="${proj.plots.length} (bilangan petak)">
        <div class="nota">"KIRAAN SEHEKTAR=1; FAKTOR LAIN=2". Nilai sehektar = jumlah ÷ (faktor × keluasan petak).</div></div>
      </div></div>`;
    $$('[data-h]', VIEW).forEach(i => i.addEventListener('input', () => {
      proj.header[i.dataset.h] = i.type === 'number' ? numv(i.value) : (i.type === 'date' ? i.value : i.value.toUpperCase());
      if (i.type === 'text') { const p = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(p, p); }
      touch();
    }));
    bindHskDaerah($('#kadTajuk'), (hsk, daerah) => { proj.header.hsk = hsk; proj.header.daerah = daerah; touch(); });
    $('#faktor').addEventListener('input', e => { proj.faktor = numv(e.target.value); touch(); });
  };

  /* =========================== KEMASUKAN DATA ========================== */
  const KAT = d => d >= 30 ? ['B', '≥30'] : d >= 15 ? ['S', '15-30'] : d >= 5 ? ['K', '5-15'] : ['X', '-'];
  const spName = code => { const s = SI.byCode.get(+code); return s ? SI.names[s.n] : null; };
  const TCOLS = ['sp', 'd', 'balak', 'kual', 'pd', 'pk', 'sb'];

  VIEWS.data = function () {
    if (st.plotIdx >= proj.plots.length) st.plotIdx = Math.max(0, proj.plots.length - 1);
    const errPlots = new Set(getValidasi().filter(x => x.level === 'ralat').map(x => x.pi));
    VIEW.innerHTML = `<div class="baris-btn" style="margin-bottom:12px"><div><h1>Kemasukan Data</h1><div class="nota">Satu rekod = satu petak (garisan/petak). Tiada had bilangan pokok setiap petak.</div></div><div class="ruang"></div>
        <span class="nota"><kbd>Enter</kbd> medan seterusnya · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> tambah pokok · <kbd>PgUp</kbd>/<kbd>PgDn</kbd> petak sebelum/seterusnya</span></div>
      <div class="editor"><div class="senarai-petak"><div class="atas">
          <input type="text" id="cariPetak" placeholder="Cari garisan (cth. 3)…" value="${esc(st.cariPetak)}">
          <div class="baris-btn"><button class="btn kecil utama" id="bTambahPetak">+ Petak</button><button class="btn kecil" id="bTambahGarisan">+ Garisan baharu</button><button class="btn kecil" id="bSusun" title="Susun mengikut garisan & petak">⇅ Susun</button><button class="btn kecil" id="bImportKadData" title="Import kad banci Excel (.xlsx)">${IKON('jadual')} Import Excel</button></div>
        </div><div class="isi" id="senaraiPetak">${listHTML(errPlots)}</div></div>
        <div id="editorPetak">${proj.plots.length ? '' : '<div class="kad kosong">Belum ada petak. Klik <b>+ Petak</b> untuk mula, atau import fail data lama di menu Import / Eksport.</div>'}</div></div>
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
    $('#bImportKadData').onclick = () => importKadFlow('kemaskini');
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
    const inp = (c, v, cls, extra) => `<input type="text" inputmode="decimal" class="${cls} ${tk[c] || ''}" data-c="${c}" data-ti="${i}" value="${v ? esc(v) : ''}" ${extra || ''} ${tk[c] ? 'title="Medan ini belum diisi"' : ''}>`;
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
    const cnt = { B: 0, S: 0, K: 0 }; p.pokok.forEach(t => { const k = KAT(t.d)[0]; if (cnt[k] !== undefined) cnt[k]++; });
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
        <span class="kat B">≥30 cm: ${cnt.B}</span><span class="kat S">15-30 cm: ${cnt.S}</span><span class="kat K">5-15 cm: ${cnt.K}</span><div class="ruang"></div>
        <button class="btn kecil utama" id="bTambahPokok">+ Tambah pokok</button></div>
        <div style="overflow-x:auto"><table class="pokok"><thead><tr><th>#</th><th>Kelas</th><th>Kod spesies</th><th>Nama spesies</th><th>Diameter (cm)</th><th>Bil. balak (1-5)</th><th>Kualiti (1-3)</th><th>Diam. pepanjat (cm)</th><th>Kod pepanjat (0/1)</th><th>Kesuburan (1-3)</th><th></th></tr></thead>
        <tbody id="tbPokok">${p.pokok.map(treeRowHTML).join('')}</tbody></table></div>
        <div class="nota" style="margin-top:6px">Kelas ditentukan automatik oleh diameter. Bil. balak & kualiti untuk pokok ≥30 cm; kesuburan untuk pokok 5-30 cm. Kualiti: 1 = Kupas, 2 = Gergaji, 3 = Cacat. Kesuburan: 1 = baik & subur, 2 = baik tidak subur / tidak baik subur, 3 = rosak/reput/patah. Pepanjat: 0 = tidak melingkari, 1 = melingkari.</div>
      </div>
      <div class="kad"><h2>Tumbuhan bawah, rotan, buluh & anak benih</h2>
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
      </div>`;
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
        if (el.dataset.ab === 'sp') { const nm = r.sp ? spName(r.sp) : ''; el.closest('tr').querySelector('.ab-nama').textContent = r.sp ? (nm || '✗ Kod tiada dalam senarai') : ''; }
        $('#abJum0').textContent = p.abList.reduce((s, x) => s + (+x.a || 0), 0); $('#abJum1').textContent = p.abList.reduce((s, x) => s + (+x.b || 0), 0);
      } else if (el.dataset.arr) {
        p[el.dataset.arr][+el.dataset.i] = intv(el.value); touch();
      } else if (el.dataset.c) {
        const ti = +el.dataset.ti, t = p.pokok[ti], c = el.dataset.c;
        t[c] = c === 'd' ? numv(el.value) : intv(el.value);
        if (c === 'd' && !(t.slot === 4 && t.d >= 15 && t.d < 30)) t.slot = 0;
        touch(); updateTreeRow(el.closest('tr'), t);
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
      const ti = +el.dataset.ti, ci = TCOLS.indexOf(el.dataset.c);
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
        const nx = $(`#tbPokok input[data-ti="${nti}"][data-c="${TCOLS[ci]}"]`); if (nx) { e.preventDefault(); nx.focus(); nx.select(); }
      }
    });
  }
  function abRowHTML(r, i) {
    const nm = r.sp ? spName(r.sp) : '';
    const inp = (k, v, w) => `<input type="text" inputmode="numeric" data-ab="${k}" data-ai="${i}" value="${v || ''}" style="width:${w}" ${k === 'sp' ? 'list="dlSpesies" autocomplete="off"' : ''}>`;
    return `<tr><td>${inp('sp', r.sp, '84px')}</td><td class="nota ab-nama">${r.sp ? (nm ? esc(nm) : '✗ Kod tiada dalam senarai') : (r.nama ? `<span style="color:var(--merah)">Kad: ${esc(r.nama)} - isi kod</span>` : '')}</td>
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
    const tb = $('#tbPokok'); tb.insertAdjacentHTML('beforeend', treeRowHTML(p.pokok[p.pokok.length - 1], p.pokok.length - 1));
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
      ${ral} ralat dan ${v.length - ral} amaran${kos ? `, termasuk <b>${kos} medan belum diisi</b>` : ''}. Keputusan jadual mungkin tidak tepat sehingga data dilengkapkan.
      <a href="#" data-kesemakan>Lihat semakan →</a></div>`;
  }
  function ikatSepanduk() { $$('[data-kesemakan]', VIEW).forEach(a => a.onclick = e => { e.preventDefault(); go('semakan'); }); }
  // Pengesahan sebelum cetak / eksport jika masih ada ralat
  async function sahkanSebelumKeluar(tindakan) {
    const v = getValidasi(), ral = v.filter(x => x.level === 'ralat').length, kos = v.filter(x => x.kosong).length;
    if (!ral && !kos) return true;
    return confirmBox('Data belum lengkap', `Data projek ini masih mempunyai <b>${ral} ralat</b>${kos ? ` dan <b>${kos} medan belum diisi</b>` : ''}. Laporan yang ${tindakan} mungkin tidak tepat.<br><br>Teruskan juga?`, 'Teruskan');
  }

  /* ============================== SEMAKAN ============================== */
  VIEWS.semakan = function () {
    validasi = null; const v = getValidasi(); updateBadge();
    const ral = v.filter(x => x.level === 'ralat').length, am = v.length - ral, kos = v.filter(x => x.kosong).length;
    const jenis = [...new Set(v.map(x => x.jenis))];
    const f = st.semak;
    const rows = v.filter(x => f === 'semua' || x.level === f || x.jenis === f || (f === 'kosong' && x.kosong));
    const s = E.stats(proj);
    VIEW.innerHTML = `<h1 style="margin-bottom:18px">Semakan Data</h1>
      <div class="grid g4" style="margin-bottom:16px">
        <div class="stat"><div class="n" style="color:${ral ? 'var(--merah)' : 'var(--hijau)'}">${ral}</div><div class="l">Ralat (mesti dibetulkan)</div></div>
        <div class="stat"><div class="n" style="color:${am ? 'var(--kuning)' : 'var(--hijau)'}">${am}</div><div class="l">Amaran (sila sahkan)</div></div>
        <div class="stat"><div class="n" style="color:${kos ? 'var(--kuning)' : 'var(--hijau)'}">${kos}</div><div class="l">Medan belum diisi</div></div>
        <div class="stat"><div class="n">${s.trees}</div><div class="l">Pokok direkod (${s.plots} petak)</div></div></div>
      ${kos ? `<div class="makluman amaran"><b>Kemasukan data belum lengkap.</b> ${kos} medan wajib masih kosong (cth. kod spesies, bil. balak, kualiti, kesuburan, maklumat kawasan). Medan ini ditanda <span style="background:var(--merah-muda);border:1px solid var(--merah);padding:0 6px;border-radius:4px">merah</span> atau <span style="background:var(--kuning-muda);border:1px solid #d8a200;padding:0 6px;border-radius:4px">kuning</span> di skrin Kemasukan Data.</div>` : ''}
      ${!v.length ? '<div class="makluman ok"><b>Tiada kesalahan dalam data ini.</b></div>' : ''}
      <div class="kad"><div class="baris-btn" style="margin-bottom:10px">
        <button class="btn kecil ${f === 'semua' ? 'utama' : ''}" data-f="semua">Semua (${v.length})</button>
        <button class="btn kecil ${f === 'ralat' ? 'utama' : ''}" data-f="ralat">Ralat (${ral})</button>
        <button class="btn kecil ${f === 'amaran' ? 'utama' : ''}" data-f="amaran">Amaran (${am})</button>
        ${kos ? `<button class="btn kecil ${f === 'kosong' ? 'utama' : ''}" data-f="kosong">Belum diisi (${kos})</button>` : ''}
        ${jenis.map(j => `<button class="btn kecil ${f === j ? 'utama' : ''}" data-f="${esc(j)}">${esc(j)} (${v.filter(x => x.jenis === j).length})</button>`).join('')}
        <div class="ruang"></div><button class="btn kecil" id="bSemakCSV">Eksport senarai</button></div>
        ${rows.length ? `<div class="skrol"><table class="t"><thead><tr><th>Tahap</th><th class="n">Garisan</th><th class="n">Petak</th><th>Jenis</th><th>Keterangan</th><th></th></tr></thead><tbody>
          ${rows.slice(0, 2000).map(x => `<tr class="klik" data-pi="${x.pi}" data-ti="${x.ti}"><td><span class="tag ${x.level}">${x.level}</span>${x.kosong ? ' <span class="tag">belum diisi</span>' : ''}</td><td class="n">${x.g}</td><td class="n">${x.p}</td><td>${esc(x.jenis)}</td><td>${esc(x.msg)}</td><td><span class="nota">Betulkan →</span></td></tr>`).join('')}
          </tbody></table></div>${rows.length > 2000 ? `<div class="nota">Memaparkan 2000 daripada ${rows.length}.</div>` : ''}` : '<div class="kosong">Tiada item.</div>'}
      </div>`;
    $$('[data-f]', VIEW).forEach(b => b.onclick = () => { st.semak = b.dataset.f; VIEWS.semakan(); });
    $$('tr[data-pi]', VIEW).forEach(tr => tr.onclick = () => +tr.dataset.pi < 0 ? go(proj.plots.length ? 'kawasan' : 'data') : go('data', { plotIdx: +tr.dataset.pi, fokusPokok: +tr.dataset.ti }));
    $('#bSemakCSV').onclick = () => download('semakan_' + safeName(projName(proj)) + '.csv', '﻿Tahap,Garisan,Petak,Jenis,Keterangan\r\n' + v.map(x => [x.level, x.g, x.p, x.jenis, '"' + x.msg.replace(/"/g, '""') + '"'].join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };

  /* ============================== LAPORAN ============================== */
  function filterControls(prefix) {
    const f = st.lap.filter;
    return `<div><label class="f">Pilih data (SELDAT)</label><select id="${prefix}Mode">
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
    VIEW.innerHTML = `${sepandukData()}<div class="tiada-cetak"><h1>Laporan Jadual 1 - 12</h1><p class="sub">Menggantikan PREF1 - PREF5. Laporan boleh dicetak terus, disimpan sebagai PDF (pilih "Microsoft Print to PDF" / "Save as PDF") atau dieksport ke Excel.</p>
      <div class="kad"><div class="baris-btn" style="margin-bottom:8px"><b>Jadual:</b>
        ${R.JADUAL.map(j => `<label title="${esc(j.nama)}"><input type="checkbox" class="cbJ" value="${j.id}" ${L.jadual.indexOf(j.id) >= 0 ? 'checked' : ''}> ${j.id}</label>`).join(' ')}
        <button class="btn kecil" id="bJSemua">Semua</button><button class="btn kecil" id="bJ14">1-4</button><button class="btn kecil" id="bJ512">5-12</button></div>
        <div class="laporan-kawalan">
          <div><label class="f">Baris Jadual 1 & 2</label><select id="lapBaris">${Object.entries(E.ROWSETS).map(([k, v]) => `<option value="${k}" ${L.baris === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div>
          <div><label class="f">&nbsp;</label><label><input type="checkbox" id="lapKosong" ${L.sembunyiKosong ? 'checked' : ''}> Sembunyi baris tanpa pokok</label></div>
          ${filterControls('lf')}
          <div><label class="f">Faktor (kosong = bil. petak)</label><input type="number" step="0.01" id="lapFaktor" value="${L.faktor || ''}" placeholder="${proj.faktor || proj.plots.length}"></div>
        </div>
        <div class="baris-btn" style="margin-top:12px"><button class="btn utama" id="bJana">${IKON('jana')} Jana laporan</button><button class="btn" id="bCetak">${IKON('cetak')} Cetak / Simpan PDF</button>
          <button class="btn" id="bExcel">${IKON('jadual')} Eksport Excel</button><button class="btn" id="bCSV">Eksport CSV</button></div>
      </div></div>
      <div id="output"></div>`;
    const regen = () => {
      L.jadual = $$('.cbJ', VIEW).filter(c => c.checked).map(c => +c.value);
      L.baris = $('#lapBaris').value; L.sembunyiKosong = $('#lapKosong').checked; L.faktor = numv($('#lapFaktor').value);
      readFilter('lf');
      const out = R.generate(proj, { jadual: L.jadual, baris: L.baris, sembunyiKosong: L.sembunyiKosong || L.baris === 'semua', filter: L.filter, faktor: L.faktor });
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

  /* ======================== HAD TEBANGAN (SMS) ========================= */
  VIEWS.sms = function () {
    const sett = S(); const cr = sett.kriteria;
    const ctx = E.context(proj, { filter: st.lap.filter, faktor: st.lap.faktor });
    if (!ctx.nPlots) { VIEW.innerHTML = '<h1>Had Tebangan (SMS)</h1><div class="kad kosong">Tiada data untuk diproses.</div>'; return; }
    const stand = E.computeStand(ctx); const res = E.computeCuttingOptions(ctx, stand); const key = res.jadualKriteria;
    if (!res.options.length) { VIEW.innerHTML = '<h1>Had Tebangan (SMS)</h1><div class="makluman amaran">Tiada opsyen had tebangan dijana. Semak had damar / bukan damar dalam Tetapan Pengiraan.</div>'; return; }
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
    VIEW.innerHTML = `${sepandukData()}<h1>Penentuan Had Tebangan (SMS)</h1><p class="sub">Analisis opsyen had tebangan berdasarkan Jadual 3 & 4. Klik mana-mana baris jadual untuk melihat butiran opsyen tersebut.</p>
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
          <p class="nota">Opsyen dijana: damar +${sett.hadDamarMaks} hingga +${sett.hadDamarMin} cm, bukan damar sekurang-kurangnya ${sett.bezaMin} cm lebih rendah dan tidak kurang daripada +${sett.hadBukanMin} cm (ubah di Tetapan). <b>${pass}</b> daripada ${res.options.length} opsyen memenuhi kriteria.</p>
        </div>
        <div class="kad" style="${b ? 'border-color:#e0a800' : ''}"><h2>${sel === b && b ? '★ Cadangan had tebangan' : (sel ? 'Opsyen dipilih' : 'Cadangan')}</h2>
          ${sel ? detail(sel) : `<div class="makluman amaran">Tiada opsyen memenuhi semua kriteria. Semak semula data atau kriteria. Opsyen dengan dirian tinggal tertinggi: Damar +${res.options.slice().sort((x, y) => y[key].t - x[key].t)[0].ld} / Bukan damar +${res.options.slice().sort((x, y) => y[key].t - x[key].t)[0].lb}.</div>`}
          ${sel && b && sel !== b ? `<p><button class="btn kecil" id="bBalikCadangan">Kembali ke cadangan (Damar +${b.ld} / Bukan +${b.lb})</button></p>` : ''}
          <p class="nota">Cadangan ini alat bantu sahaja; keputusan had tebangan tertakluk kepada garis panduan semasa dan kelulusan pihak berkuasa.</p>
        </div></div>
      <div class="kad"><h2>Isipadu lawan dirian tinggal bagi setiap opsyen</h2>${R.cartaOpsyen(res, sett)}
        <div class="nota">● hijau = memenuhi kriteria · ● kuning = cadangan · ● kelabu = tidak memenuhi. Halakan tetikus pada titik untuk butiran.</div></div>
      <div id="smsJadual">${R.jadualOpsyen(ctx, res, { filter: st.lap.filter }, key === 'j4')}${R.jadualOpsyen(ctx, res, { filter: st.lap.filter }, key !== 'j4')}</div>`;
    const saveCr = () => {
      const s = proj.settings ? proj.settings : (proj.settings = {});
      s.kriteria = { setaraMin: numv($('#kSetara').value), jadual: +$('#kJadual').value, isipaduMin: numv($('#kVolMin').value), isipaduMaks: numv($('#kVolMaks').value), semakPeratusDamar: $('#kDamar').checked, hbtMinDamar: numv($('#kMinD').value), hbtMinBukan: numv($('#kMinB').value) };
      st.smsPilih = null; touch(); VIEWS.sms();
    };
    ['#kSetara', '#kJadual', '#kVolMin', '#kVolMaks', '#kDamar', '#kMinD', '#kMinB'].forEach(id => $(id).onchange = saveCr);
    $$('#smsJadual tbody tr', VIEW).forEach(tr => { tr.style.cursor = 'pointer'; tr.onclick = () => { const c = tr.children; st.smsPilih = [intv(c[0].textContent.replace('+', '')), intv(c[1].textContent.replace('+', ''))]; VIEWS.sms(); window.scrollTo(0, 0); VIEW.scrollTop = 0; }; });
    ikatSepanduk();
    const bb = $('#bBalikCadangan'); if (bb) bb.onclick = () => { st.smsPilih = null; VIEWS.sms(); };
  };

  /* ============================== SPESIES ============================== */
  VIEWS.spesies = function () {
    const used = new Map(); proj.plots.forEach(p => p.pokok.forEach(t => used.set(t.sp, (used.get(t.sp) || 0) + 1)));
    const q = st.spCari.trim().toLowerCase(), kq = st.spKump;
    const rows = SI.species.filter(s => (!q || String(s.k).startsWith(q) || (SI.names[s.n] || '').toLowerCase().indexOf(q) >= 0) && (!kq || (kq === 'guna' ? used.has(s.k) : String(s.g) === kq)));
    const pas = { 12: 'Berpasaran penuh', 13: 'Separuh berpasaran', 14: 'Pelbagai' };
    VIEW.innerHTML = `<h1>Senarai Spesies</h1><p class="sub">${SI.species.length} spesies (FPRF02 / FPRF04). ${proj.customSpecies ? '<span class="tag amaran">Senarai telah diubah suai untuk projek ini</span>' : '<span class="tag ok">Senarai asal JPSM</span>'}</p>
      <div class="kad"><div class="baris-btn" style="margin-bottom:10px">
        <input type="text" id="spCari" placeholder="Cari kod atau nama…" value="${esc(st.spCari)}" style="max-width:260px">
        <select id="spKump" style="max-width:220px"><option value="">Semua kumpulan</option><option value="guna" ${kq === 'guna' ? 'selected' : ''}>Digunakan dalam data</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => `<option value="${g}" ${kq === String(g) ? 'selected' : ''}>Kumpulan ${g}</option>`).join('')}</select>
        <span class="nota">${rows.length} dipaparkan</span><div class="ruang"></div>
        <button class="btn kecil utama" id="bSpBaru">+ Spesies baharu</button><button class="btn kecil" id="bSpExp">Eksport FPRF02/FPRF04</button>
        ${proj.customSpecies ? '<button class="btn kecil bahaya" id="bSpReset">Pulih senarai asal</button>' : ''}</div>
        <div class="skrol"><table class="t"><thead><tr><th class="n">Kod</th><th>Nama</th><th class="n">Kumpulan</th><th>Kaum</th><th>Pasaran</th><th>Sub-kumpulan</th><th class="n">Dalam data</th><th></th></tr></thead><tbody>
        ${rows.map(s => `<tr><td class="n"><b>${s.k}</b></td><td>${esc(SI.names[s.n])}</td><td class="n">${s.g}</td><td>${s.d === 10 ? '<span class="tag ok">Dipterokap</span>' : '<span class="tag">Bukan dipterokap</span>'}</td>
          <td>${pas[s.p] || s.p}</td><td class="nota">${esc(SI.names[s.s] || '')}</td><td class="n">${used.get(s.k) || ''}</td><td><button class="btn kecil" data-sp="${s.k}">Edit</button></td></tr>`).join('')}
        </tbody></table></div></div>`;
    $('#spCari').addEventListener('input', e => { st.spCari = e.target.value; const pos = e.target.selectionStart; VIEWS.spesies(); const i = $('#spCari'); i.focus(); i.setSelectionRange(pos, pos); });
    $('#spKump').onchange = e => { st.spKump = e.target.value; VIEWS.spesies(); };
    $$('[data-sp]', VIEW).forEach(b => b.onclick = () => editSpecies(+b.dataset.sp));
    $('#bSpBaru').onclick = () => editSpecies(null);
    $('#bSpExp').onclick = () => {
      download('FPRF02', SI.species.map(s => [s.k, s.g, s.d, s.j, s.p, s.n, s.s, s.t].map(v => String(v).padStart(4)).join('')).join('\r\n') + '\r\n');
      setTimeout(() => download('FPRF04', Object.keys(SI.names).map(Number).sort((a, b) => a - b).map(k => String(k).padStart(4) + ' ' + String(SI.names[k]).padEnd(30)).join('\r\n') + '\r\n'), 400);
    };
    const rs = $('#bSpReset'); if (rs) rs.onclick = async () => { if (await confirmBox('Pulih senarai asal', 'Buang semua perubahan senarai spesies untuk projek ini?')) { proj.customSpecies = null; proj.customNames = null; rebuildSI(); touch(true); VIEWS.spesies(); } };
  };
  async function editSpecies(code) {
    const s = code ? SI.byCode.get(code) : { k: '', g: 5, d: 11, j: 15, p: 12, n: 0, s: 0, t: 0 };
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
    const s = S(); const D = E.DEFAULT_SETTINGS;
    const n = (k, lbl, step, note) => `<div class="medan"><label class="f">${lbl}</label><input type="number" step="${step || 'any'}" data-s="${k}" value="${s[k]}">${note ? `<div class="nota">${note}</div>` : ''}</div>`;
    const arr = (k, lbl, note) => `<div class="medan"><label class="f">${lbl}</label><input type="text" data-sa="${k}" value="${esc(JSON.stringify(s[k]))}">${note ? `<div class="nota">${note}</div>` : ''}</div>`;
    VIEW.innerHTML = `<h1>Tetapan Pengiraan</h1><p class="sub">Parameter daripada fail sokongan FPRF01, FPRF06 & FPRF09 program asal. Tetapan disimpan bersama projek ini.</p>
      <div class="makluman info">Nilai lalai diambil terus daripada fail sokongan program PRE-F asal. Item bertanda <span class="tag amaran">sahkan</span> tidak dapat ditentukan daripada fail asal - sila sahkan dengan manual Pre-F atau output lama sebelum digunakan secara rasmi.</div>
      <div class="kad"><h2>Kelas diameter (Jadual 1 - 4)</h2>
        <div style="overflow-x:auto"><table class="t" id="tbKelas"><thead><tr><th>#</th><th>Had bawah (cm)</th><th>Had atas (cm)</th><th>Luas petak (ha)</th><th>Faktor bil. bersih</th><th>Faktor isipadu bersih</th><th>Pemberat setara</th><th>Bil. balak lalai</th></tr></thead><tbody>
        ${s.kelas.map((c, i) => `<tr><td>${i + 1}</td>${[c[0], c[1], s.luasKelas[i], s.faktorBilBersih[i], s.faktorIsipaduBersih[i], +s.setara[i].toFixed(4), s.balakLalai[i]].map((v, j) => `<td><input type="number" step="any" data-k="${i}" data-j="${j}" value="${v}" style="width:90px"></td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        <div class="baris-btn" style="margin-top:8px"><button class="btn kecil" id="bKelasTambah">+ Kelas</button><button class="btn kecil" id="bKelasBuang">− Buang kelas terakhir</button></div>
        <p class="nota">Pemberat setara: bilangan pokok bersih dalam kelas didarab pemberat untuk mendapat "pokok setara +30-45 cm" dalam dirian tinggal (15-30 cm = 1/3, 30-45 cm = 1, ≥45 cm = 2; disahkan dengan output asal). Bil. balak lalai digunakan apabila bilangan balak tidak direkod.</p></div>
      <div class="grid g2">
        <div class="kad"><h2>Isipadu & opsyen had tebangan</h2>
          ${n('panjangBalak', 'Panjang sebatang balak (m)', 0.1, 'Isipadu = luas pangkal × bil. balak × panjang × faktor bentuk. Gandaan panjang × faktor bentuk = 3.25 m disahkan sepadan dengan output asal.')}
          ${n('faktorBentuk', 'Faktor bentuk', 0.01)}
          ${n('batasDirianTinggal', 'Diameter minimum dirian tinggal Jadual 3 (cm)', 1)}
          <div class="grid g2" style="gap:10px">${n('hadDamarMaks', 'Had damar tertinggi (cm)', 5)}${n('hadDamarMin', 'Had damar terendah (cm)', 5)}${n('hadBukanMin', 'Had bukan damar terendah (cm)', 5)}${n('bezaMin', 'Beza minimum damar - bukan damar (cm)', 5)}</div>
          ${n('langkah', 'Langkah opsyen (cm)', 1)}
          <label><input type="checkbox" id="sBundar" ${s.bundarSerasi ? 'checked' : ''}> Pembundaran serasi program asal (nilai kumulatif dibundarkan 2 t.p. sebelum Jadual 3 & 4)</label>
        </div>
        <div class="kad"><h2>Jadual 5 - 12</h2>
          ${arr('kelasPokokPepanjat', 'Kelas diameter pokok - pepanjat [[bawah,atas],…]')}
          ${arr('kelasPepanjat', 'Kelas diameter pepanjat [[bawah,atas],…]')}
          ${n('luasPepanjat', 'Luas petak pepanjat (ha)', 0.01, 'Disahkan 0.1 ha dengan output asal (FILE12).')}
          ${arr('kelasBalak', 'Kelas diameter Jadual 6 & 7')}
          ${n('luasBalak', 'Luas petak Jadual 6 & 7 (ha)', 0.01, 'Disahkan 0.1 ha dengan output asal (FILE13/FILE14).')}
          ${n('luasBertamPalma', 'Luas petak bertam & palma (ha) <span class="tag amaran">sahkan</span>', 0.0001)}
          ${n('luasRotanBuluh', 'Luas petak rotan & buluh (ha) <span class="tag amaran">sahkan</span>', 0.0001)}
          ${arr('kelasSubur', 'Kelas diameter kesuburan (FPRF09)')}
          ${arr('luasSubur', 'Luas petak kesuburan (ha) bagi setiap kelas (FPRF09)')}
          ${arr('luasAnakBenih', 'Luas sub-petak anak benih (ha) [1.5m-5cm, 15cm-1.5m] <span class="tag amaran">sahkan</span>')}
          <div class="medan"><label class="f">Turutan kod selepas diameter dalam fail data lama (pokok ≥30 cm) <span class="tag amaran">sahkan</span></label><select id="sTurutan">
            <option value="balak-kualiti" ${s.turutanKodLama === 'balak-kualiti' ? 'selected' : ''}>Bil. balak dahulu, kemudian kualiti</option>
            <option value="kualiti-balak" ${s.turutanKodLama === 'kualiti-balak' ? 'selected' : ''}>Kualiti dahulu, kemudian bil. balak</option></select></div>
        </div></div>
      <div class="baris-btn"><button class="btn utama" id="bSimpanTetapan">Simpan tetapan</button><button class="btn bahaya" id="bResetTetapan">Set semula ke nilai lalai</button></div>`;
    $('#bKelasTambah').onclick = () => { const x = collect(); const last = x.kelas[x.kelas.length - 1]; x.kelas.push([last[1], last[1] + 5]); ['luasKelas', 'faktorBilBersih', 'faktorIsipaduBersih', 'setara', 'balakLalai'].forEach(k => x[k].push(x[k][x[k].length - 1])); proj.settings = x; touch(); VIEWS.tetapan(); };
    $('#bKelasBuang').onclick = () => { const x = collect(); if (x.kelas.length < 3) return; ['kelas', 'luasKelas', 'faktorBilBersih', 'faktorIsipaduBersih', 'setara', 'balakLalai'].forEach(k => x[k].pop()); proj.settings = x; touch(); VIEWS.tetapan(); };
    function collect() {
      const x = S();
      $$('[data-s]', VIEW).forEach(i => x[i.dataset.s] = numv(i.value));
      $$('[data-sa]', VIEW).forEach(i => { try { x[i.dataset.sa] = JSON.parse(i.value); } catch (e) { throw new Error('Format tidak sah: ' + i.dataset.sa); } });
      const rows = {}; $$('#tbKelas input', VIEW).forEach(i => { (rows[i.dataset.k] = rows[i.dataset.k] || [])[+i.dataset.j] = numv(i.value); });
      const R2 = Object.keys(rows).sort((a, b) => a - b).map(k => rows[k]);
      x.kelas = R2.map(r => [r[0], r[1]]); x.luasKelas = R2.map(r => r[2]); x.faktorBilBersih = R2.map(r => r[3]); x.faktorIsipaduBersih = R2.map(r => r[4]);
      x.setara = R2.map(r => Math.abs(r[5] - 0.3333) < 0.001 ? 1 / 3 : r[5]); x.balakLalai = R2.map(r => r[6]);
      x.bundarSerasi = $('#sBundar').checked; x.turutanKodLama = $('#sTurutan').value;
      return x;
    }
    $('#bSimpanTetapan').onclick = () => { try { proj.settings = collect(); touch(true); toast('Tetapan disimpan.'); } catch (e) { toast(e.message, true); } };
    $('#bResetTetapan').onclick = async () => { if (await confirmBox('Set semula tetapan', 'Kembalikan semua tetapan pengiraan ke nilai lalai program asal?')) { proj.settings = null; touch(true); VIEWS.tetapan(); toast('Tetapan lalai dipulihkan.'); } };
    void D;
  };

  /* ================================ ALAT ================================ */
  VIEWS.alat = function () {
    VIEW.innerHTML = `<h1>Import / Eksport / Alat</h1><p class="sub">Keserasian dengan fail data program PRE-F lama (format 114 lajur) dan alat semakan.</p>
      <div class="grid g2">
        <div class="kad"><h2>Import kad banci (Excel)</h2><p class="nota">Kad Inventori Hutan Sebelum Tebangan (Pre-F), Lampiran 4, yang ditaip dalam Excel (.xlsx). Garisan, petak, pokok, pepanjat, tumbuhan bawah dan anak benih diisi automatik. Boleh pilih beberapa fail sekali gus; setiap lembaran / kad dibaca.</p>
          <div class="baris-btn"><button class="btn utama" id="aKadBaru">Import sebagai projek baharu</button><button class="btn" id="aKadTambah">Kemas kini / tambah ke projek semasa</button></div></div>
        <div class="kad"><h2>Import fail data PRE-F lama</h2><p class="nota">Fail teks berformat tetap 114 lajur (seperti yang diproses oleh PREF1.EXE). Baris berturutan dengan garisan & petak yang sama digabungkan menjadi satu petak.</p>
          <div class="baris-btn"><button class="btn utama" id="aImpBaru">Import sebagai projek baharu</button><button class="btn" id="aImpTambah">Tambah ke projek semasa</button><button class="btn" id="aImpGanti">Ganti data projek semasa</button></div></div>
        <div class="kad"><h2>Eksport ke format lama</h2><p class="nota">Menjana fail data 114 lajur yang boleh dibaca oleh program PRE-F lama. Gunakan "Pilih data" untuk menjana fail BELOK (SELDAT).</p>
          <div class="laporan-kawalan">${filterControls('xf')}<div><label class="f">Nama fail output</label><input type="text" id="xNama" value="${esc(proj.header.namaFail || 'DATA')}"></div></div>
          <div class="baris-btn" style="margin-top:10px"><button class="btn utama" id="aExpLama">Eksport fail data</button><button class="btn" id="aExpHdr">Eksport HEADER</button></div></div>
        <div class="kad"><h2>Banding dua fail data (CEKDAT)</h2><p class="nota">Untuk kemasukan data berganda: bandingkan dua fail yang ditaip oleh dua orang berbeza dan senaraikan baris & lajur yang berbeza.</p>
          <div class="baris-btn"><button class="btn" id="aCek1">Pilih DATA 1</button><span id="aCek1n" class="nota">-</span><button class="btn" id="aCek2">Pilih DATA 2</button><span id="aCek2n" class="nota">-</span><button class="btn utama" id="aCekGo" disabled>Banding</button></div>
          <div id="aCekOut" style="margin-top:10px"></div></div>
        <div class="kad"><h2>Sandaran & fail projek</h2>
          <div class="baris-btn"><button class="btn utama" id="aSimpan">${IKON('simpan')} Simpan fail projek</button><button class="btn" id="aBuka">Buka fail projek</button></div>
          <div class="baris-btn" style="margin-top:8px"><button class="btn" id="aSandar">Sandaran SEMUA projek</button><button class="btn" id="aPulih">Pulih daripada sandaran</button></div>
          <p class="nota">Fail .prefjson mengandungi semua data, tajuk, tetapan dan senarai spesies projek. Simpan salinan secara berkala.</p></div>
      </div>`;
    $('#aKadBaru').onclick = () => importKadFlow('baru'); $('#aKadTambah').onclick = () => importKadFlow('kemaskini');
    $('#aImpBaru').onclick = () => importLegacyFlow('baru'); $('#aImpTambah').onclick = () => importLegacyFlow('tambah'); $('#aImpGanti').onclick = () => importLegacyFlow('ganti');
    $('#xfMode').onchange = () => { readFilter('xf'); VIEWS.alat(); };
    $('#aExpLama').onclick = () => {
      readFilter('xf');
      const plots = E.filterPlots(proj.plots, st.lap.filter);
      const r = E.exportLegacyFile(plots, S());
      download(safeName($('#xNama').value || 'DATA').toUpperCase(), r.text);
      if (r.problems.length) toast(r.problems.length + ' amaran: ' + r.problems[0], true);
      else toast(`${plots.length} petak → ${r.lines} baris data.`);
    };
    $('#aExpHdr').onclick = () => download('HEADER', E.exportLegacyHeader(proj.header));
    let c1 = null, c2 = null;
    const ready = () => { $('#aCekGo').disabled = !(c1 && c2); };
    $('#aCek1').onclick = async () => { c1 = await pickFile('', 'windows-1252'); $('#aCek1n').textContent = c1 ? c1.name : '-'; ready(); };
    $('#aCek2').onclick = async () => { c2 = await pickFile('', 'windows-1252'); $('#aCek2n').textContent = c2 ? c2.name : '-'; ready(); };
    $('#aCekGo').onclick = () => {
      const r = E.compareFiles(c1.text, c2.text);
      const mark = (s, cols) => esc(s.padEnd(E.LEGACY_LEN)).split('').map((ch, i) => cols.indexOf(i + 1) >= 0 ? `<b>${ch === ' ' ? '·' : ch}</b>` : ch).join('');
      $('#aCekOut').innerHTML = `<p>DATA 1: <b>${r.linesA}</b> baris · DATA 2: <b>${r.linesB}</b> baris · <b>${r.diffs.length ? `${r.diffs.length} baris berbeza` : 'Tiada kesalahan dalam data-data ini!'}</b></p>
        ${r.diffs.length ? `<div class="skrol"><table class="t"><thead><tr><th class="n">Baris</th><th>Lajur / medan berbeza</th><th>Data</th></tr></thead><tbody>${r.diffs.slice(0, 500).map(d => `<tr><td class="n">${d.baris}</td><td>${d.cols.slice(0, 12).join(', ')}${d.cols.length > 12 ? '…' : ''}<div class="nota">${esc(d.medan.join(', '))}</div></td>
          <td><div class="diff">1: ${mark(d.a, d.cols)}</div><div class="diff">2: ${mark(d.b, d.cols)}</div></td></tr>`).join('')}</tbody></table></div>` : ''}`;
    };
    $('#aSimpan').onclick = saveProjectFile; $('#aBuka').onclick = openProjectFile; $('#aPulih').onclick = openProjectFile;
    $('#aSandar').onclick = () => {
      saveNow();
      const all = listProjects().map(x => { try { return JSON.parse(localStorage.getItem(LSP(x.id))); } catch (e) { return null; } }).filter(Boolean);
      const d = new Date(); download(`PREF_sandaran_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.prefjson`, JSON.stringify({ format: 'PREF-2026-SANDARAN', projek: all }), 'application/json');
    };
  };

  /* =============================== BANTUAN ============================= */
  VIEWS.bantuan = function () {
    VIEW.innerHTML = `<div class="kad bantuan" style="max-width:980px">
      <h1>Panduan Pengguna Sistem PRE-F</h1>
      <h2>1. Kemasukan data</h2>
      <p>Setiap petak dikenal pasti dengan <b>Garisan</b> dan <b>Petak</b>. Masukkan semua pokok dalam petak tanpa had bilangan. Kelas pokok ditentukan oleh diameter:</p>
      <table class="t" style="max-width:720px"><thead><tr><th>Kelas</th><th>Diameter</th><th>Medan yang direkod</th><th>Keluasan petak lalai</th></tr></thead><tbody>
        <tr><td><span class="kat B">≥30</span></td><td>30 cm ke atas</td><td>Spesies, diameter, bil. balak (1-5), kualiti (1-3), pepanjat</td><td>0.1 ha (50 m × 20 m)</td></tr>
        <tr><td><span class="kat S">15-30</span></td><td>15 - 29.9 cm</td><td>Spesies, diameter, kesuburan (1-3), pepanjat</td><td>0.05 ha</td></tr>
        <tr><td><span class="kat K">5-15</span></td><td>5 - 14.9 cm</td><td>Spesies, diameter, kesuburan (1-3)</td><td>0.01 ha (kesuburan)</td></tr></tbody></table>
      <p>Kekunci pantas: <kbd>Enter</kbd> ke medan seterusnya (pokok baharu ditambah automatik di hujung baris terakhir), <kbd>Ctrl</kbd>+<kbd>Enter</kbd> tambah pokok, <kbd>↑</kbd>/<kbd>↓</kbd> pindah baris, <kbd>PgUp</kbd>/<kbd>PgDn</kbd> petak sebelum/seterusnya. Taip kod spesies atau pilih daripada senarai cadangan.</p>
      <h2>2. Kod</h2>
      <ul><li><b>Kualiti balak:</b> 1 = Balak kupas, 2 = Balak gergaji, 3 = Balak cacat.</li>
        <li><b>Kesuburan:</b> 1 = Rupa batang baik dan subur; 2 = Rupa batang baik tetapi tidak subur, atau tidak baik tetapi subur; 3 = Rosak, reput atau patah.</li>
        <li><b>Pepanjat:</b> diameter pepanjat (cm) dan kod 0 = tidak melingkari pokok lain, 1 = melingkari pokok lain.</li>
        <li><b>Resam:</b> kelas peratus kawasan petak ditumbuhi resam: 1 = 0-20%, 2 = 21-40%, 3 = 41-60%, 4 = 61-80%, 5 = 81-100%.</li></ul>
      <h2>3. Laporan yang dijana</h2>
      <ul>${R.JADUAL.map(j => `<li>${esc(j.nama)}</li>`).join('')}</ul>
      <p>Baris Jadual 1 & 2 boleh dipilih: Kumpulan 1-9 (FPRF05), Dipterokap sahaja (FPRF05.DIP), kumpulan pasaran, atau setiap spesies (FPRF05.ALL).</p>
      <h2>4. Formula pengiraan</h2>
      <ul><li>Luas pangkal (m²) = π × D² / 40 000 (D dalam cm).</li>
        <li>Isipadu (m³) = luas pangkal × (bil. balak × panjang balak) × faktor bentuk; lalai 5.0 m × 0.65.</li>
        <li>Nilai sehektar = jumlah dalam kelas ÷ (faktor × luas petak kelas). Faktor = bilangan petak inventori kecuali ditetapkan lain.</li>
        <li>Bil. bersih & isipadu bersih = nilai kasar × faktor bersih kelas (FPRF01).</li>
        <li>Pokok setara (+30-45 cm) dalam dirian tinggal = Σ bil. bersih kelas × pemberat (15-30 cm: 1/3; 30-45 cm: 1; ≥45 cm: 2).</li>
        <li>Opsyen had tebangan: setiap gabungan had damar (+90 hingga +50) dan bukan damar (sekurang-kurangnya 5 cm lebih rendah, minimum +45).</li></ul>
      <p>Jadual 3 & 4 telah diuji terhadap output asal program (FILE11) - kesemua 720 nilai pokok tebangan, pokok setara dan peratus damar sepadan tepat.</p>
      <h2>5. Format fail data lama (114 lajur)</h2>
      <pre>Lajur   1-8   Tahun, negeri, H.Simpan, kompartmen    Lajur  52-64  Petak utama >45 cm: spesies(4) diameter(4) balak(1) kualiti(1) pepanjat(2) melingkari(1)
Lajur   9-10  Garisan                                Lajur  65-76  Petak utama 30-45 cm: spesies(4) diameter(3) balak(1) kualiti(1) pepanjat(2) melingkari(1)
Lajur  11-12  Petak                                  Lajur  77-87  Sub-petak A 15-30 cm: spesies(4) diameter(3) kesuburan(1) pepanjat(2) melingkari(1)
Lajur  13-26  Jenis hutan, tanah, geologi, cerun...  Lajur  88-98  Sub-petak B 15-30 cm (dilingkari pepanjat sahaja): spesies(4) diameter(3) kesuburan(1) pepanjat(2) melingkari(1)
Lajur  27-30  Bertam(2) Palma(2)                     Lajur  99-106 Petak ketiga 5-15 cm: spesies(4) diameter(3) kesuburan(1)
Lajur  31     Kelas resam                            Lajur 107-110 Spesies anak benih;  111-112 bil. >1.5m tinggi-5cm;  113-114 bil. 15cm-1.5m
Lajur  32-51  Rotan 7×2, Buluh 3×2</pre>
      <p>Susun atur ini sama dengan nombor ruangan pada <b>Kad Inventori Pre-F (Lampiran 4)</b>. Kad yang ditaip dalam Excel boleh diimport terus melalui <b>Import kad banci (Excel)</b>. Pokok sub-petak B tidak dikira dalam Jadual 1 - 4.</p>
      <p>Diameter tanpa titik perpuluhan dibaca dengan satu tempat perpuluhan tersirat (cth. <code>452</code> = 45.2 cm), sama seperti format FORTRAN asal.</p>
      <h2>6. Perkara yang perlu disahkan</h2>
      <p>Sebahagian parameter tidak tersimpan dalam fail sokongan asal (ditulis terus dalam kod program) dan telah ditetapkan berdasarkan analisis output lama. Sebelum penggunaan rasmi, proses satu fail data lama yang sudah ada output PREF1-PREF5 dan bandingkan. Item yang perlu disahkan ditandakan <span class="tag amaran">sahkan</span> dalam Tetapan: keluasan petak bertam/palma/rotan/buluh/anak benih, dan turutan kod bil. balak / kualiti dalam fail lama.</p>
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
  const last = localStorage.getItem(LS_LAST);
  if (last && localStorage.getItem(LSP(last))) openProject(last);
  // Logo dipaparkan terus daripada HTML; applyLogos hanya selepas semakan fail selesai
  probeLogoFiles(() => { applyLogos(); if (view === 'kawasan' || view === 'laporan') VIEWS[view](); });
  go('utama');
  // Komputer: beforeunload. Telefon: pagehide / visibilitychange (apabila aplikasi ditukar atau skrin dikunci)
  window.addEventListener('beforeunload', flushSave);
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
})();
