/* ==========================================================================
   SISTEM PRE-F 2026 - Enjin Pengiraan
   Pengiraan semula Jadual 1 - 12 Sistem Inventori Hutan Sebelum Tebangan
   (PREF1 - PREF5, Edisi 3.00 1995) serta program semakan CEKBAR, CEKGK,
   CEKSPC, CEKDAT dan SELDAT.
   Fail ini boleh digunakan dalam pelayar (window.PrefEngine) dan Node.js.
   ========================================================================== */
(function (root) {
  'use strict';

  const DATA = root.PREF_DATA || (typeof require !== 'undefined' ? loadNodeData() : null);
  function loadNodeData() {
    const vm = require('vm'), fs = require('fs'), path = require('path');
    const ctx = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'data_spesies.js'), 'utf8'), ctx);
    return ctx.window.PREF_DATA;
  }

  /* ---------------------------------------------------------------------
     TETAPAN LALAI (diambil daripada FPRF01, FPRF03, FPRF06, FPRF08, FPRF09)
     --------------------------------------------------------------------- */
  const DEFAULT_SETTINGS = {
    // FPRF01 baris 2: 12 kelas diameter (cm)
    kelas: [[15, 30], [30, 45], [45, 50], [50, 55], [55, 60], [60, 65], [65, 70], [70, 75], [75, 80], [80, 85], [85, 90], [90, 250]],
    // FPRF01 baris 3: keluasan petak (ha) bagi setiap kelas
    luasKelas: [0.05, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
    // FPRF01 baris 4: faktor bilangan bersih (pokok sihat)
    faktorBilBersih: [0.5, 0.6, 0.7, 0.7, 0.7, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
    // FPRF01 baris 5: faktor isipadu bersih
    faktorIsipaduBersih: [0.6, 0.6, 0.6, 0.6, 0.6, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7],
    // Pemberat setara pokok (+30-45cm) dalam dirian tinggal (FPRF01 baris 6 / faktor bersih)
    setara: [1 / 3, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    // Bilangan balak lalai jika tidak direkod (pokok 15-30 cm tiada rekod balak)
    balakLalai: [1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4],
    panjangBalak: 5.0,     // meter sebatang balak
    faktorBentuk: 0.65,    // isipadu = luas pangkal x (bil.balak x panjang) x faktor bentuk
    batasDirianTinggal: 30, // Jadual 3: kelas di bawah had ini tidak diambil kira
    bundarSerasi: true,     // bundarkan nilai sehektar (2 t.p.) sebelum Jadual 3/4 seperti program asal

    // Opsyen had tebangan (Jadual 3 & 4)
    hadDamarMaks: 90, hadDamarMin: 50, hadBukanMin: 45, bezaMin: 5, langkah: 5,
    // Kriteria cadangan SMS (boleh diubah)
    // HBT minimum kekal seperti sistem asal: damar 50 cm, bukan damar 45 cm (BAB 17 terkini: 65/55 - boleh diubah di halaman SMS).
    // Isipadu minimum kekal asal (0 = tiada had; BAB 17: 28 m³/ha boleh diisi di halaman SMS). 32 pokok setara/ha.
    kriteria: { setaraMin: 32, jadual: 3, semakPeratusDamar: true, isipaduMin: 0, isipaduMaks: 0, hbtMinDamar: 50, hbtMinBukan: 45 },

    // Jadual 5: Pepanjat (FPRF06)
    kelasPokokPepanjat: [[15, 30], [30, 45], [45, 999]],
    kelasPepanjat: [[2, 5], [5, 100]],
    luasPepanjat: 0.1,
    // Jadual 6 & 7: Kuantiti dan kualiti balak (FPRF06 baris 3)
    kelasBalak: [[30, 45], [45, 60], [60, 75], [75, 90], [90, 999]],
    luasBalak: 0.1,
    // Jadual 8 - 12 (FPRF09)
    luasBertamPalma: 0.1,
    luasRotanBuluh: 0.1,
    kelasSubur: [[5, 15], [15, 30]],
    luasSubur: [0.01, 0.05],
    luasAnakBenih: [0.0025, 0.0004],
    // Format fail data lama: digit pertama selepas diameter = bil. balak, kedua = kualiti
    turutanKodLama: 'balak-kualiti'
  };

  const ROTAN = ['Manau', 'Semambu', 'Dok', 'Sega', 'Dahan', 'Lain-lain jenis (+4cm)', 'Lain-lain jenis (-4cm)'];
  const BULUH = ['Betong', 'Lain-lain jenis (+3cm)', 'Lain-lain jenis (-3cm)'];
  const ANAK_BENIH = ['1.5m tinggi - 5cm diameter', '15cm tinggi - 1.5m tinggi'];
  const RESAM = ['0-20', '21-40', '41-60', '61-80', '81-100'];
  const KOD_KUALITI = { 1: 'Balak Kupas', 2: 'Balak Gergaji', 3: 'Balak Cacat' };
  const KOD_SUBUR = {
    1: 'Rupa batang baik dan subur',
    2: 'Rupa batang baik tetapi tidak subur, atau rupa batang tidak baik tetapi subur',
    3: 'Rosak, reput atau patah'
  };
  const KOD_PEPANJAT = { 0: 'Pepanjat TIDAK MELINGKARI pokok lain', 1: 'Pepanjat MELINGKARI pokok lain' };

  // Set baris laporan (FPRF05, FPRF05.DIP, FPRF08, FPRF05.ALL)
  const ROWSETS = {
    kumpulan: { label: 'Kumpulan Spesies 1 - 9 (FPRF05)', rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15] },
    dipterokap: { label: 'Dipterokap / Bukan Dipterokap (FPRF05.DIP)', rows: [10, 11, 15] },
    pasaran: { label: 'Kumpulan Pasaran', rows: [10, 11, 12, 13, 14, 15] },
    penuh: { label: 'Kumpulan + Pasaran (1 - 15)', rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
    semua: { label: 'Semua Spesies (FPRF05.ALL)', rows: null }
  };

  /* --------------------------------------------------------------------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const int = v => { const n = parseInt(v, 10); return isFinite(n) ? n : 0; };

  // Tetapan pengiraan menggunakan nilai lalai yang telah disahkan. Kriteria cadangan had tebangan (halaman SMS)
  // diambil daripada projek. Nilai lain hanya boleh diubah oleh admin (disimpan dalam s.nilai bagi projek itu);
  // nilai yang tidak sepadan bentuknya dengan nilai lalai diabaikan.
  const KUNCI_UBAH = Object.keys(DEFAULT_SETTINGS).filter(k => k !== 'kriteria' && k !== 'turutanKodLama');
  function bentukSama(a, b) {
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => bentukSama(x, b[i]));
    if (typeof a === 'number') return typeof b === 'number' && isFinite(b);
    return typeof a === typeof b;
  }
  function mergeSettings(s) {
    const out = clone(DEFAULT_SETTINGS);
    if (s && s.kriteria) out.kriteria = Object.assign(out.kriteria, s.kriteria);
    if (s && s.nilai) KUNCI_UBAH.forEach(k => { if (k in s.nilai && bentukSama(DEFAULT_SETTINGS[k], s.nilai[k])) out[k] = clone(s.nilai[k]); });
    return out;
  }

  /* --------------------------- SENARAI SPESIES -------------------------- */
  function buildSpeciesIndex(customSpecies, customNames) {
    const species = customSpecies || DATA.species;
    const names = customNames || DATA.names;
    const byCode = new Map();
    species.forEach(s => byCode.set(s.k, s));
    return { species, names, byCode, allOrder: DATA.allOrder };
  }
  function speciesIndexes(sp) { return [sp.g, sp.d, sp.j, sp.p, sp.n, sp.s, sp.t].filter(i => i > 0); }

  /* ---------------------------- MODEL DATA ------------------------------ */
  function emptyPlot(g, p) {
    return { g: g || 0, p: p || 0, kod: '', info: '', bertam: 0, palma: 0, resam: 0,
             rotan: [0, 0, 0, 0, 0, 0, 0], buluh: [0, 0, 0], ab: [0, 0], abKod: 0, abList: [], nota: '', pokok: [],
             bulr: 0, halia: 0, pisang: 0 }; // bulr/halia/pisang: Post-F (rumpun buluh, kelas halia & pisang)
  }
  // st/sl/un/pj: Post-F (status, silara, unggul, bilangan pepanjat)
  function emptyTree(sp, d) { return { sp: sp || 0, d: d || 0, balak: 0, kual: 0, pd: 0, pk: 0, sb: 0, slot: 0, st: 0, sl: 0, un: 0, pj: 0 }; }
  // Baris pokok yang belum diisi langsung (cth. baris baharu) - diabaikan dalam semakan, statistik & eksport
  function isEmptyTree(t) { return !t || (!t.sp && !t.d && !t.balak && !t.kual && !t.pd && !t.pk && !t.sb && !t.st && !t.sl && !t.un && !t.pj); }
  // Sub-petak B (25 m x 20 m): hanya pokok 15-30 cm yang dilingkari pepanjat (kad ruangan 88-98).
  // Tidak dikira dalam jadual dirian (Jadual 1-4), hanya dalam Jadual 5 (pepanjat) & 11 (kesuburan).
  const isSubB = t => t && t.slot === 4;
  // Senarai anak benih mengikut spesies (kad ruangan 107-114). Projek lama (jumlah sahaja) ditukar automatik.
  function abRows(pl) {
    if (Array.isArray(pl.abList)) return pl.abList;
    const ab = pl.ab || [0, 0];
    return (ab[0] || ab[1] || pl.abKod) ? [{ sp: pl.abKod || 0, a: ab[0] || 0, b: ab[1] || 0 }] : [];
  }
  function newProject() {
    return {
      format: 'PREF-2026', versi: 1,
      header: { jabatan: 'JABATAN PERHUTANAN NEGERI ', tajuk: 'INVENTORI HUTAN SEBELUM TEBANGAN (Pre-F Inventory).',
                hsk: '', kompatmen: '', daerah: '', tambahan: '', keluasan: 0, namaFail: '', tarikhInventori: '', ketuaPasukan: '' },
      settings: null, customSpecies: null, customNames: null,
      faktor: 0, plots: [], dicipta: new Date().toISOString(), dikemaskini: new Date().toISOString()
    };
  }

  /* -------------------- FAIL DATA LAMA (114 LAJUR) ---------------------
     Susun atur rekod (dinyahkod daripada FORMAT dalam PREF1-5 & CEKSPC):
       1-8   kod (8I1)            9-10 garisan (I2)     11-12 petak (I2)
       13-26 maklumat lain        27-28 bertam (I2)     29-30 palma (I2)
       31    kelas resam (I1)     32-45 rotan 7xI2      46-51 buluh 3xI2
       (disahkan dengan Kad Inventori Pre-F rasmi, Lampiran 4, ruangan bernombor 1-114)
       52-64 Slot 1 Petak utama, pokok >45cm: spesies I4, diameter F4.1, balak I1, kualiti I1, pepanjat diam I2, kod I1
       65-76 Slot 2 Petak utama, pokok 30-45cm: spesies I4, diameter F3.1, balak I1, kualiti I1, pepanjat diam I2, kod I1
       77-87 Slot 3 Sub-petak A, pokok 15-30cm: spesies I4, diameter F3.1, kesuburan I1, pepanjat diam I2, kod I1
       88-98 Slot 4 Sub-petak B, pokok 15-30cm dilingkari pepanjat sahaja: spesies I4, diameter F3.1, kesuburan I1, pepanjat I2, kod I1
       99-106 Slot 5 Petak ketiga (10x10m), pokok 5-15cm: spesies I4, diameter F3.1, kesuburan I1
       107-110 kod spesies anak benih   111-112 bil. >1.5m tinggi-5cm   113-114 bil. 15cm-1.5m tinggi
     --------------------------------------------------------------------- */
  const LEGACY_LEN = 114;
  function fF(s, dec) { // baca medan F FORTRAN (titik perpuluhan tersirat)
    const t = s.trim();
    if (!t) return 0;
    if (t.indexOf('.') >= 0) return num(t);
    return int(t.replace(/\s/g, '0')) / Math.pow(10, dec);
  }
  function fI(s) { const t = s.trim(); return t ? int(t.replace(/\s/g, '0')) : 0; }

  function parseLegacyLine(line, settings) {
    const L = line.replace(/[\r\n\x1a]/g, '').padEnd(LEGACY_LEN, ' ');
    const c = (a, b) => L.substring(a - 1, b);
    const swap = settings && settings.turutanKodLama === 'kualiti-balak';
    const rec = {
      kod: c(1, 8), g: fI(c(9, 10)), p: fI(c(11, 12)), info: c(13, 26),
      bertam: fI(c(27, 28)), palma: fI(c(29, 30)), resam: fI(c(31, 31)),
      rotan: [0, 1, 2, 3, 4, 5, 6].map(i => fI(c(32 + i * 2, 33 + i * 2))),
      buluh: [0, 1, 2].map(i => fI(c(46 + i * 2, 47 + i * 2))),
      abKod: fI(c(107, 110)), ab: [fI(c(111, 112)), fI(c(113, 114))], trees: [], len: line.replace(/[\r\n]/g, '').length
    };
    const big = (o, dw, slot) => {
      const a = fI(c(o + 4 + dw, o + 4 + dw)), b = fI(c(o + 5 + dw, o + 5 + dw));
      return { sp: fI(c(o, o + 3)), d: fF(c(o + 4, o + 3 + dw), 1), balak: swap ? b : a, kual: swap ? a : b,
               pd: fI(c(o + 6 + dw, o + 7 + dw)), pk: fI(c(o + 8 + dw, o + 8 + dw)), sb: 0, slot };
    };
    const small = (o, slot, withClimber) => ({
      sp: fI(c(o, o + 3)), d: fF(c(o + 4, o + 6), 1), balak: 0, kual: 0, sb: fI(c(o + 7, o + 7)),
      pd: withClimber ? fI(c(o + 8, o + 9)) : 0, pk: withClimber ? fI(c(o + 10, o + 10)) : 0, slot });
    const t = [big(52, 4, 1), big(65, 3, 2), small(77, 3, true), small(88, 4, true), small(99, 5, false)];
    t.forEach(x => { if (x.sp > 0 || x.d > 0) rec.trees.push(x); });
    return rec;
  }

  function parseLegacyFile(text, settings) {
    const lines = text.replace(/\x1a/g, '').split(/\r?\n/);
    const plots = []; const lineMap = []; let cur = null; let n = 0; const warnings = [];
    lines.forEach((ln, i) => {
      if (!ln.trim()) return;
      n++;
      const r = parseLegacyLine(ln, settings);
      if (r.len > LEGACY_LEN) warnings.push(`Baris ${i + 1}: panjang ${r.len} aksara (melebihi ${LEGACY_LEN}).`);
      if (!cur || cur.g !== r.g || cur.p !== r.p) {
        cur = emptyPlot(r.g, r.p); cur.kod = r.kod.trim(); cur.info = r.info.trimEnd(); cur.baris = [];
        plots.push(cur);
      }
      cur.baris.push(i + 1);
      cur.bertam += r.bertam; cur.palma += r.palma; if (r.resam > cur.resam) cur.resam = r.resam;
      r.rotan.forEach((v, k) => cur.rotan[k] += v); r.buluh.forEach((v, k) => cur.buluh[k] += v);
      cur.ab[0] += r.ab[0]; cur.ab[1] += r.ab[1]; if (r.abKod && !cur.abKod) cur.abKod = r.abKod;
      if (r.abKod || r.ab[0] || r.ab[1]) cur.abList.push({ sp: r.abKod, a: r.ab[0], b: r.ab[1] });
      r.trees.forEach(t => { t.baris = i + 1; cur.pokok.push(t); });
      lineMap.push(i + 1);
    });
    return { plots, lineCount: n, warnings };
  }

  // Header lama: baris "06 136.00 HA." kemudian 01..06 teks tajuk
  function parseLegacyHeader(text) {
    const h = { jabatan: '', tajuk: '', kompatmen: '', daerah: '', tambahan: '', keluasan: 0 };
    const lines = text.replace(/\x1a/g, '').split(/\r?\n/);
    const map = {};
    lines.forEach((l, i) => {
      if (i === 0) { const m = l.match(/([\d.]+)\s*HA/i); if (m) h.keluasan = num(m[1]); return; }
      const m = l.match(/^(\d\d)(.*)$/); if (m) map[+m[1]] = m[2].trimEnd();
    });
    h.jabatan = map[1] || ''; h.tajuk = map[2] || ''; h.kompatmen = map[3] || ''; h.daerah = map[4] || ''; h.tambahan = map[5] || '';
    return h;
  }
  function exportLegacyHeader(h) {
    return `06 ${(+h.keluasan || 0).toFixed(2)} HA.\r\n01${h.jabatan || ''}\r\n02${h.tajuk || ''}\r\n03${[namaKomp(h.kompatmen), h.hsk].filter(Boolean).join(' ')}\r\n` +
      `04${h.daerah || ''}\r\n05${h.tambahan || ''}\r\n06---------------------------------------------------\r\n`;
  }

  const padI = (v, w) => { v = Math.round(+v || 0); if (!v) return ' '.repeat(w); const s = String(v); return s.length > w ? '9'.repeat(w) : s.padStart(w, ' '); };
  const padF = (v, w) => padI(Math.round((+v || 0) * 10), w);

  // Slot kad bagi pokok: 1 (>45), 2 (30-45), 3 (15-30 sub-petak A), 4 (15-30 sub-petak B), 5 (5-15)
  function treeSlot(t) {
    if (isSubB(t)) return 4;
    // Pokok daripada kad / fail lama kekal di ruangan asalnya (seperti ditaip oleh kerani),
    // kecuali diameter tidak muat (>=100 cm hanya muat di ruangan >45 cm).
    if (t.slot >= 1 && t.slot <= 5 && !(t.slot !== 1 && t.d >= 100)) return t.slot;
    return t.d >= 45 ? 1 : t.d >= 30 ? 2 : t.d >= 15 ? 3 : 5;
  }
  const treeCategory = treeSlot;

  function exportLegacyFile(plots, settings) {
    const swap = settings && settings.turutanKodLama === 'kualiti-balak';
    const out = []; const problems = [];
    plots.forEach(pl => {
      const lines = [];
      const getLine = i => { while (lines.length <= i) lines.push({ s: [null, null, null, null, null, null] }); return lines[i]; };
      const place = (t, slots) => {
        for (let i = 0; ; i++) { const l = getLine(i); for (const s of slots) if (!l.s[s]) { l.s[s] = t; return; } }
      };
      pl.pokok.forEach(t => {
        if (isEmptyTree(t)) return;
        const slot = treeSlot(t);
        place(t, [slot]);
        if (t.d >= 1000 || (slot !== 1 && t.d >= 100)) problems.push(`Garisan ${pl.g} Petak ${pl.p}: diameter ${t.d} tidak muat format lama.`);
      });
      const ab = abRows(pl).filter(r => r.sp || r.a || r.b);
      ab.forEach((r, i) => { getLine(i); if (r.a > 99 || r.b > 99) problems.push(`Garisan ${pl.g} Petak ${pl.p}: bilangan anak benih melebihi 99.`); });
      if (!lines.length) getLine(0);
      // nilai peringkat petak (dipecah ke baris berikutnya jika > 99)
      const rem = { bertam: pl.bertam || 0, palma: pl.palma || 0, rotan: (pl.rotan || []).slice(), buluh: (pl.buluh || []).slice() };
      const take = (o, k) => { const v = Math.min(99, o[k] || 0); o[k] = (o[k] || 0) - v; return v; };
      const anyLeft = () => rem.bertam > 0 || rem.palma > 0 || rem.rotan.some(v => v > 0) || rem.buluh.some(v => v > 0);
      for (let i = 0; i < lines.length || anyLeft(); i++) {
        const l = getLine(i);
        let s = (i === 0 ? (pl.kod || '') : (pl.kod || '')).padEnd(8, ' ').substring(0, 8);
        s += padI(pl.g, 2) + padI(pl.p, 2);
        s += (i === 0 ? (pl.info || '') : '').padEnd(14, ' ').substring(0, 14);
        s += padI(take(rem, 'bertam'), 2) + padI(take(rem, 'palma'), 2) + padI(i === 0 ? pl.resam : 0, 1);
        for (let k = 0; k < 7; k++) s += padI(take(rem.rotan, k), 2);
        for (let k = 0; k < 3; k++) s += padI(take(rem.buluh, k), 2);
        const b = (t, dw) => t ? padI(t.sp, 4) + padF(t.d, dw) + padI(swap ? t.kual : t.balak, 1) + padI(swap ? t.balak : t.kual, 1) + padI(t.pd, 2) + padI(t.pk, 1) : ' '.repeat(9 + dw);
        const sm = (t, cl) => t ? padI(t.sp, 4) + padF(t.d, 3) + padI(t.sb, 1) + (cl ? padI(t.pd, 2) + padI(t.pk, 1) : '') : ' '.repeat(cl ? 11 : 8);
        s += b(l.s[1], 4) + b(l.s[2], 3) + sm(l.s[3], true) + sm(l.s[4], true) + sm(l.s[5], false);
        const r = ab[i]; s += r ? padI(r.sp, 4) + padI(Math.min(99, r.a || 0), 2) + padI(Math.min(99, r.b || 0), 2) : ' '.repeat(8);
        out.push(s);
      }
    });
    return { text: out.join('\r\n') + '\r\n', lines: out.length, problems };
  }

  /* ---------------------------- PILIH DATA (SELDAT) -------------------- */
  function filterPlots(plots, f) {
    if (!f || f.mode === 'semua') return plots;
    return plots.filter(p => {
      if (f.gAwal && p.g < f.gAwal) return false;
      if (f.gAkhir && p.g > f.gAkhir) return false;
      if (f.mode === 'garisanPetak') {
        if (f.pAwal && p.p < f.pAwal) return false;
        if (f.pAkhir && p.p > f.pAkhir) return false;
      }
      if (f.mode === 'senarai' && f.senarai) {
        const set = String(f.senarai).split(/[ ,;]+/).filter(Boolean).map(Number);
        if (set.length && set.indexOf(p.g) < 0) return false;
      }
      return true;
    });
  }

  /* ------------------------------ PENGIRAAN ---------------------------- */
  function classOf(d, classes) {
    for (let i = 0; i < classes.length; i++) if (d >= classes[i][0] && d < classes[i][1]) return i;
    return -1;
  }
  const BA = d => Math.PI * d * d / 40000; // m2

  function treeVolume(t, k, S) {
    const logs = (t.balak > 0 ? t.balak : S.balakLalai[k]) || 1;
    return BA(t.d) * logs * S.panjangBalak * S.faktorBentuk;
  }

  function context(project, opts) {
    opts = opts || {};
    const S = mergeSettings(project.settings);
    const SI = buildSpeciesIndex(project.customSpecies, project.customNames);
    const plots = filterPlots(project.plots || [], opts.filter);
    const nPlots = plots.length;
    // Faktor = bilangan petak inventori (sentiasa automatik; nilai project.faktor lama diabaikan)
    const faktor = (opts.faktor > 0 ? opts.faktor : nPlots) || 0;
    return { S, SI, plots, nPlots, faktor, header: project.header || {} };
  }

  // Jadual 1 & 2 : dirian
  function computeStand(ctx) {
    const { S, SI, plots, faktor } = ctx;
    const K = S.kelas.length;
    const acc = {}; // indeks -> {bil[], bilB[], vol[], volB[], ba[]}
    const get = i => acc[i] || (acc[i] = { bil: new Array(K).fill(0), bilB: new Array(K).fill(0), vol: new Array(K).fill(0), volB: new Array(K).fill(0), ba: new Array(K).fill(0), n: new Array(K).fill(0) });
    let unknown = 0, outOfRange = 0, used = 0;
    plots.forEach(pl => pl.pokok.forEach(t => {
      // PREF1 asal hanya membaca ruangan 52-83 (petak utama >45 & 30-45, sub-petak A).
      // Sub-petak B (88-98) dan petak ketiga 5-15 cm (99-106) tidak dikira dalam dirian.
      if (!(t.d > 0) || t.slot === 4 || t.slot === 5) return;
      const k = classOf(t.d, S.kelas);
      if (k < 0) { if (t.d >= S.kelas[0][0]) outOfRange++; return; }
      const sp = SI.byCode.get(t.sp);
      if (!sp) { unknown++; return; }
      const w = faktor > 0 ? 1 / (faktor * S.luasKelas[k]) : 0;
      const v = treeVolume(t, k, S);
      const b = BA(t.d);
      used++;
      speciesIndexes(sp).forEach(i => {
        const a = get(i);
        a.n[k] += 1;
        a.bil[k] += w; a.bilB[k] += w * S.faktorBilBersih[k];
        a.vol[k] += w * v; a.volB[k] += w * v * S.faktorIsipaduBersih[k];
        a.ba[k] += w * b;
      });
    }));
    return { acc, get, K, unknown, outOfRange, used };
  }

  function rowsFor(mode, SI, stand, hideEmpty) {
    let rows = mode === 'semua' ? SI.allOrder : (ROWSETS[mode] || ROWSETS.kumpulan).rows;
    if (hideEmpty) rows = rows.filter(r => { const a = stand.acc[r]; return a && a.n.some(x => x > 0); });
    return rows.map(r => ({ idx: r, nama: SI.names[r] || ('INDEKS ' + r), isTotal: /^JUMLAH/.test(SI.names[r] || '') }));
  }

  function cumulative(arr) { const o = arr.slice(); for (let i = o.length - 2; i >= 0; i--) o[i] += o[i + 1]; return o; }

  // Jadual 3 & 4 : opsyen had tebangan
  function computeCuttingOptions(ctx, stand) {
    const { S } = ctx;
    const K = S.kelas.length;
    // Program asal menulis nilai KUMULATIF sehektar (dari kelas terbesar ke bawah) ke fail
    // SMSTEMP/TEMP dengan 2 titik perpuluhan dan membacanya semula. Mod 'bundarSerasi'
    // meniru tingkah laku ini (disahkan sepadan 100% dengan Jadual 3 & 4 asal).
    const C = !!S.bundarSerasi;
    const r2 = x => C ? Math.round(x * 100 + 1e-7) / 100 : x;
    const cum = arr => { const o = new Array(K + 1).fill(0); let s = 0; for (let k = K - 1; k >= 0; k--) { s += arr[k]; o[k] = r2(s); } return o; };
    const prep = a => ({ cg: cum(a.bil), cn: cum(a.bilB), cv: cum(a.volB) });
    const D = prep(stand.get(10)), B = prep(stand.get(11));
    const lower = S.kelas.map(c => c[0]);
    const above30 = k => lower[k] >= S.batasDirianTinggal;
    const kOf = L => { for (let k = 0; k < K; k++) if (lower[k] >= L) return k; return K; };
    const k30 = kOf(S.batasDirianTinggal);
    const damAsal = D.cg[k30], totAsal = D.cg[k30] + B.cg[k30];
    const pctDamarAsal = totAsal > 0 ? damAsal / totAsal * 100 : 0;
    const eqv = (P, kL, all) => { let e = 0; for (let k = 0; k < kL; k++) if (all || above30(k)) e += (P.cn[k] - P.cn[k + 1]) * S.setara[k]; return e; };
    const options = [];
    for (let ld = S.hadDamarMaks; ld >= S.hadDamarMin; ld -= S.langkah) {
      for (let lb = ld - S.bezaMin; lb >= S.hadBukanMin; lb -= S.langkah) {
        const kd = kOf(ld), kb = kOf(lb);
        const o = { ld, lb, volD: D.cv[kd], volB: B.cv[kb], nD: D.cg[kd], nB: B.cg[kb] };
        o.vol = r2(o.volD + o.volB); o.n = r2(o.nD + o.nB);
        o.pctD = o.n > 0 ? o.nD / o.n * 100 : 0;
        [['j3', false], ['j4', true]].forEach(([j, all]) => {
          const d = eqv(D, kd, all), b = eqv(B, kb, all);
          o[j] = { d: r2(d), b: r2(b), t: r2(r2(d) + r2(b)), pct: d + b > 0 ? d / (d + b) * 100 : 0 };
        });
        options.push(o);
      }
    }
    // Cadangan berdasarkan kriteria SMS
    const cr = S.kriteria; const J = cr.jadual === 4 ? 'j4' : 'j3';
    options.forEach(o => {
      const r = [];
      if (cr.hbtMinDamar > 0 && o.ld < cr.hbtMinDamar) r.push(`Had damar +${o.ld} cm < minimum +${cr.hbtMinDamar} cm`);
      if (cr.hbtMinBukan > 0 && o.lb < cr.hbtMinBukan) r.push(`Had bukan damar +${o.lb} cm < minimum +${cr.hbtMinBukan} cm`);
      if (o[J].t < cr.setaraMin) r.push(`Dirian tinggal setara ${fmt(o[J].t)} < ${cr.setaraMin} pokok/ha`);
      if (cr.semakPeratusDamar && o[J].pct < pctDamarAsal) r.push(`% Damar dirian tinggal ${fmt(o[J].pct)}% < ${fmt(pctDamarAsal)}% dirian asal`);
      if (cr.isipaduMin > 0 && o.vol < cr.isipaduMin) r.push(`Isipadu ${fmt(o.vol)} < minimum ${cr.isipaduMin} m³/ha`);
      if (cr.isipaduMaks > 0 && o.vol > cr.isipaduMaks) r.push(`Isipadu ${fmt(o.vol)} > maksimum ${cr.isipaduMaks} m³/ha`);
      o.lulus = r.length === 0; o.sebab = r;
    });
    const passing = options.filter(o => o.lulus);
    let best = null;
    passing.forEach(o => { if (!best || o.vol > best.vol + 1e-9 || (Math.abs(o.vol - best.vol) < 1e-9 && o.ld > best.ld)) best = o; });
    if (best) best.cadangan = true;
    return { options, pctDamarAsal, best, jadualKriteria: J };
  }

  // Jadual 5 : pepanjat
  function computeClimbers(ctx) {
    const { S, plots, faktor } = ctx;
    const T = S.kelasPokokPepanjat.length, C = S.kelasPepanjat.length;
    const cnt = Array.from({ length: T }, () => Array.from({ length: C }, () => [0, 0]));
    plots.forEach(pl => pl.pokok.forEach(t => {
      if (!(t.pd > 0) || (t.pk !== 0 && t.pk !== 1)) return;
      const ti = classOf(t.d, S.kelasPokokPepanjat), ci = classOf(t.pd, S.kelasPepanjat);
      if (ti < 0 || ci < 0) return;
      cnt[ti][ci][t.pk]++;
    }));
    const div = faktor * S.luasPepanjat;
    return { cnt, div };
  }

  // Jadual 6 & 7 : kuantiti / kualiti balak
  function computeLogs(ctx, field, codes) {
    const { S, SI, plots, faktor } = ctx;
    const C = S.kelasBalak.length;
    const rows = [10, 11, 12, 13, 14, 15];
    const acc = {}; rows.forEach(r => acc[r] = Array.from({ length: codes }, () => new Array(C).fill(0)));
    plots.forEach(pl => pl.pokok.forEach(t => {
      const v = t[field]; if (!(v >= 1 && v <= codes)) return;
      const ci = classOf(t.d, S.kelasBalak); if (ci < 0) return;
      const sp = SI.byCode.get(t.sp); if (!sp) return;
      [sp.d, sp.p, sp.j].forEach(r => { if (acc[r]) acc[r][v - 1][ci]++; });
    }));
    return { rows, acc, div: faktor * S.luasBalak };
  }

  // Jadual 8 - 12
  function computeUnderstorey(ctx) {
    const { S, plots, faktor, nPlots } = ctx;
    const r = { bertam: 0, palma: 0, resam: [0, 0, 0, 0, 0], rotan: new Array(7).fill(0), buluh: new Array(3).fill(0), ab: [0, 0],
                subur: S.kelasSubur.map(() => [0, 0, 0]) };
    plots.forEach(pl => {
      r.bertam += +pl.bertam || 0; r.palma += +pl.palma || 0;
      if (pl.resam >= 1 && pl.resam <= 5) r.resam[pl.resam - 1]++;
      (pl.rotan || []).forEach((v, i) => r.rotan[i] += +v || 0);
      (pl.buluh || []).forEach((v, i) => r.buluh[i] += +v || 0);
      abRows(pl).forEach(x => { r.ab[0] += +x.a || 0; r.ab[1] += +x.b || 0; });
      pl.pokok.forEach(t => {
        if (!(t.sb >= 1 && t.sb <= 3)) return;
        const ci = classOf(t.d, S.kelasSubur); if (ci < 0) return;
        r.subur[ci][t.sb - 1]++;
      });
    });
    r.nPlots = nPlots; r.faktor = faktor;
    return r;
  }

  /* ------------------------------ SEMAKAN ------------------------------ */
  function validate(project) {
    const S = mergeSettings(project.settings);
    const SI = buildSpeciesIndex(project.customSpecies, project.customNames);
    const plots = project.plots || [];
    const out = [];
    const add = (level, pi, ti, jenis, msg, kosong) => out.push({ level, pi, ti, jenis, msg, kosong: !!kosong, g: plots[pi] ? plots[pi].g : '', p: plots[pi] ? plots[pi].p : '' });
    // Maklumat kawasan (kepala laporan) yang belum diisi
    const h = project.header || {};
    [['jabatan', 'Jabatan'], ['hsk', 'Hutan Simpan Kekal'], ['kompatmen', 'Kompartmen'], ['daerah', 'Daerah / Jajahan']].forEach(([k, n]) => {
      if (!String(h[k] || '').trim() || /NEGERI\s*$/.test(String(h[k] || ''))) add('amaran', -1, -1, 'Maklumat kawasan', `${n} belum diisi (dicetak pada Header laporan).`, true);
    });
    if (!(+h.keluasan > 0)) add('amaran', -1, -1, 'Maklumat kawasan', 'Keluasan kawasan (ha) belum diisi.', true);
    if (plots.length && !plots.some(pl => pl.pokok.some(t => !isEmptyTree(t)))) add('amaran', -1, -1, 'Petak', 'Belum ada pokok direkod dalam mana-mana petak.', true);
    const seen = new Map();
    plots.forEach((pl, pi) => {
      const key = pl.g + '/' + pl.p;
      if (seen.has(key)) add('ralat', pi, -1, 'Petak', `Garisan ${pl.g} Petak ${pl.p} berulang (lihat juga rekod #${seen.get(key) + 1}).`);
      else seen.set(key, pi);
      if (!(pl.g > 0)) add('ralat', pi, -1, 'Petak', 'Nombor garisan kosong / sifar.');
      if (!(pl.p > 0)) add('ralat', pi, -1, 'Petak', 'Nombor petak kosong / sifar.');
      // Semakan urutan garisan & petak (CEKGK)
      if (pi > 0) {
        const pr = plots[pi - 1];
        if (pl.g < pr.g) add('amaran', pi, -1, 'Urutan', `Garisan ${pl.g} lebih kecil daripada garisan sebelumnya (${pr.g}).`);
        else if (pl.g === pr.g && pl.p < pr.p) add('amaran', pi, -1, 'Urutan', `Garisan sama tetapi petak menurun (${pr.p} → ${pl.p}).`);
        else if (pl.g === pr.g && pl.p >= pr.p + 2) add('amaran', pi, -1, 'Urutan', `Petak melompat (${pr.p} → ${pl.p}); petak ${pr.p + 1} tiada?`);
        else if (pl.g > pr.g && pl.p !== 1) add('amaran', pi, -1, 'Urutan', `Garisan baharu (${pl.g}) tetapi petak pertama bukan 1 (${pl.p}).`);
        if (pl.g >= pr.g + 2) add('amaran', pi, -1, 'Urutan', `Garisan melompat (${pr.g} → ${pl.g}).`);
      }
      if (pl.resam && (pl.resam < 0 || pl.resam > 5)) add('ralat', pi, -1, 'Resam', `Kelas resam ${pl.resam} tidak sah (0-5).`);
      abRows(pl).forEach((r, i) => {
        if (r.sp && !SI.byCode.has(r.sp)) add('amaran', pi, -1, 'Anak benih', `Anak benih #${i + 1}: kod spesies ${r.sp} tiada dalam senarai spesies.`);
        if (!r.sp && (r.a || r.b)) add('amaran', pi, -1, 'Anak benih', `Anak benih #${i + 1}: bilangan direkod tetapi kod spesies kosong${r.nama ? ` (nama di kad: ${r.nama})` : ''}.`, true);
        if (r.sp && !r.a && !r.b) add('amaran', pi, -1, 'Anak benih', `Anak benih #${i + 1}: kod spesies ${r.sp} direkod tetapi kedua-dua bilangan kosong.`, true);
      });
      pl.pokok.forEach((t, ti) => {
        if (isEmptyTree(t)) return;
        const lbl = `Pokok #${ti + 1}`;
        if (!t.sp) add('ralat', pi, ti, 'Spesies', `${lbl}: kod spesies kosong${t.nama ? ` (nama di kad: ${t.nama})` : ''}.`, true);
        else if (!SI.byCode.has(t.sp)) add('ralat', pi, ti, 'Spesies', `${lbl}: kod spesies ${t.sp} TIADA dalam senarai spesies.`);
        if (!(t.d > 0)) add('ralat', pi, ti, 'Diameter', `${lbl}: diameter kosong.`, true);
        else if (t.d < 5) add('amaran', pi, ti, 'Diameter', `${lbl}: diameter ${t.d} cm kurang daripada 5 cm (tidak diproses).`);
        else if (t.d > S.kelas[S.kelas.length - 1][1]) add('ralat', pi, ti, 'Diameter', `${lbl}: diameter ${t.d} cm melebihi had ${S.kelas[S.kelas.length - 1][1]} cm.`);
        else if (t.d > 200) add('amaran', pi, ti, 'Diameter', `${lbl}: diameter ${t.d} cm sangat besar - sila sahkan.`);
        // ruangan kad tempat pokok direkod (fail lama / Excel kad banci) mesti sepadan dengan diameter
        // Julat mengikut tajuk kad: "> 45 cm", "> 30 cm - 45 cm", "> 15 cm - 30 cm", "> 5 cm - 15 cm"
        // (had bawah tidak termasuk, had atas termasuk; cth. 15.0 cm tergolong di petak ketiga 5-15 cm)
        const julat = { 1: [45, Infinity, 'petak utama >45 cm'], 2: [30, 45, 'petak utama >30-45 cm'], 3: [15, 30, 'sub-petak A >15-30 cm'], 4: [15, 30, 'sub-petak B >15-30 cm'], 5: [5, 15, 'petak ketiga >5-15 cm'] }[t.slot];
        if (julat && t.d > 0 && (t.d <= julat[0] || t.d > julat[1])) add('amaran', pi, ti, 'Diameter', `${lbl}: direkod di ruangan ${julat[2]} tetapi diameter ${t.d} cm.`);
        if (isSubB(t) && !(t.pd > 0)) add('amaran', pi, ti, 'Pepanjat', `${lbl}: sub-petak B hanya untuk pokok yang dilingkari pepanjat, tetapi diameter pepanjat kosong.`);
        if (t.balak < 0 || t.balak > 5) add('ralat', pi, ti, 'Balak', `${lbl}: bilangan balak ${t.balak} tidak sah (1-5).`);
        // medan wajib mengikut kelas pokok (seperti ruangan pada kad banci)
        const besar = t.slot === 1 || t.slot === 2 || (!t.slot && t.d >= 30);
        const kecil = t.slot >= 3 || (!t.slot && t.d >= 5 && t.d < 30);
        const nm = t.sp && SI.byCode.has(t.sp) ? ` (${SI.names[SI.byCode.get(t.sp).n]}, ${t.d} cm)` : (t.d ? ` (${t.d} cm)` : '');
        if (besar && !t.balak) add('amaran', pi, ti, 'Balak', `${lbl}${nm}: bilangan balak belum diisi - nilai lalai digunakan dalam pengiraan isipadu, dan pokok tidak dikira dalam Jadual 6.`, true);
        if (t.kual < 0 || t.kual > 3) add('ralat', pi, ti, 'Kualiti', `${lbl}: kod kualiti ${t.kual} tidak sah (1-3).`);
        if (besar && !t.kual) add('amaran', pi, ti, 'Kualiti', `${lbl}${nm}: kod kualiti belum diisi - pokok tidak dikira dalam Jadual 7.`, true);
        if (kecil && t.d >= 5 && !t.sb) add('amaran', pi, ti, 'Kesuburan', `${lbl}${nm}: kod kesuburan belum diisi - pokok tidak dikira dalam Jadual 11.`, true);
        if (t.pk !== 0 && t.pk !== 1) add('ralat', pi, ti, 'Pepanjat', `${lbl}: kod pepanjat ${t.pk} tidak sah (0/1).`);
        if (t.pk === 1 && !(t.pd > 0)) add('amaran', pi, ti, 'Pepanjat', `${lbl}: kod pepanjat 1 tetapi diameter pepanjat kosong.`);
        if (t.pd > 0 && t.pd < S.kelasPepanjat[0][0]) add('amaran', pi, ti, 'Pepanjat', `${lbl}: diameter pepanjat ${t.pd} cm di bawah kelas minimum.`);
        if (t.sb < 0 || t.sb > 3) add('ralat', pi, ti, 'Kesuburan', `${lbl}: kod kesuburan ${t.sb} tidak sah (1-3).`);
      });
    });
    return out;
  }

  // CEKDAT: banding dua fail data (kemasukan berganda)
  function compareFiles(a, b) {
    const A = a.replace(/\x1a/g, '').split(/\r?\n/), B = b.replace(/\x1a/g, '').split(/\r?\n/);
    while (A.length && !A[A.length - 1].trim()) A.pop();
    while (B.length && !B[B.length - 1].trim()) B.pop();
    const n = Math.max(A.length, B.length); const diffs = [];
    for (let i = 0; i < n; i++) {
      const x = (A[i] || '').padEnd(LEGACY_LEN), y = (B[i] || '').padEnd(LEGACY_LEN);
      if (x === y) continue;
      const cols = [];
      for (let c = 0; c < Math.max(x.length, y.length); c++) if (x[c] !== y[c]) cols.push(c + 1);
      diffs.push({ baris: i + 1, a: A[i] || '', b: B[i] || '', cols, medan: [...new Set(cols.map(fieldName))] });
    }
    return { linesA: A.length, linesB: B.length, diffs };
  }
  function fieldName(c) {
    const f = [[1, 8, 'Kod'], [9, 10, 'Garisan'], [11, 12, 'Petak'], [13, 26, 'Maklumat lain'], [27, 28, 'Bertam'], [29, 30, 'Palma'], [31, 31, 'Resam'],
      [32, 45, 'Rotan'], [46, 51, 'Buluh'], [52, 64, 'Pokok >45cm'], [65, 76, 'Pokok 30-45cm'], [77, 87, 'Pokok 15-30cm (sub-petak A)'], [88, 98, 'Pokok 15-30cm (sub-petak B)'],
      [99, 106, 'Pokok 5-15cm'], [107, 110, 'Kod spesies anak benih'], [111, 114, 'Anak benih']];
    for (const x of f) if (c >= x[0] && c <= x[1]) return x[2];
    return 'Lajur > 114';
  }

  /* ------------------------------ STATISTIK ---------------------------- */
  function stats(project) {
    const plots = project.plots || [];
    let trees = 0, big = 0, mid = 0, small = 0; const gar = new Set();
    plots.forEach(p => { gar.add(p.g); p.pokok.forEach(t => { if (isEmptyTree(t)) return; trees++; if (t.d >= 30) big++; else if (t.d >= 15) mid++; else if (t.d >= 5) small++; }); });
    return { plots: plots.length, garisan: gar.size, trees, big, mid, small };
  }

  function fmt(v, d) { d = d === undefined ? 2 : d; const n = +v || 0; return n.toFixed(d); }

  // Kompartmen: pengguna hanya menaip nombor (cth. "64"); perkataan KOMPARTMEN ditambah automatik
  // semasa dipaparkan / dicetak. Nilai lama yang sudah bermula dengan "KOMPARTMEN" kekal seperti asal.
  function noKomp(v) { return String(v || '').trim().replace(/^KOMPARTMEN\s*/i, ''); }
  function namaKomp(v) { const n = noKomp(v); return n ? 'KOMPARTMEN ' + n : ''; }

  const api = {
    DEFAULT_SETTINGS, ROWSETS, ROTAN, BULUH, ANAK_BENIH, RESAM, KOD_KUALITI, KOD_SUBUR, KOD_PEPANJAT, DATA,
    mergeSettings, KUNCI_UBAH, buildSpeciesIndex, speciesIndexes, emptyPlot, emptyTree, newProject,
    parseLegacyLine, parseLegacyFile, parseLegacyHeader, exportLegacyHeader, exportLegacyFile, filterPlots,
    classOf, BA, treeVolume, context, computeStand, rowsFor, cumulative, computeCuttingOptions, computeClimbers,
    computeLogs, computeUnderstorey, validate, compareFiles, fieldName, stats, fmt, noKomp, namaKomp, treeCategory, treeSlot, isSubB, abRows, isEmptyTree, LEGACY_LEN
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PrefEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
