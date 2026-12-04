/* ==========================================================================
   SISTEM PENGURUSAN HUTAN - Modul Post-F (Inventori Hutan Selepas Tebangan)
   Rujukan: Manual Perhutanan BAB 18 (Silvikultur Hutan Asli), para 4.1:
     Jadual 18.1  saiz petak & kelas kebesaran     Lampiran 18.3  panduan kad
     Jadual 18.4  piawai kecukupan stok             Lampiran 18.11-18.14  Format 1-4
     Lampiran 18.15 carta aliran interpretasi       Lampiran 18.16 Jadual A, B, C (jenis rawatan)
   Senarai RS = Daftar Membanci Pemulihan 1982 (BAB 17, Lampiran 17.12).
   ========================================================================== */
(function () {
  'use strict';
  const E = window.PrefEngine;
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f2 = v => (+v || 0).toFixed(2);

  /* ------------------------------ RUJUKAN ------------------------------ */
  // Kod spesies jenis RS (Lampiran 17.12: jenis dikehendaki & jenis diterima), dipadankan dengan senarai spesies sistem.
  const RS_KOD = new Set([101, 102, 103, 104, 105, 106, 107, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311,
    401, 402, 403, 404, 405, 406, 407, 408, 409, 410, 411, 501, 502, 503, 504, 505, 506, 507, 601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 615, 616, 617, 618, 619, 620,
    701, 702, 703, 704, 801, 802, 803, 804, 805, 806, 807, 808, 809, 810, 901, 902, 903, 904, 905, 906, 907, 908, 909, 910, 911, 912, 913, 914, 915, 916, 917, 918, 919, 920, 921, 922, 923,
    1001, 1002, 1101, 1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1112, 1113, 1114, 1115, 1116, 1117, 1118, 1201, 1301, 1302, 1303, 1304, 1305, 1306, 1307, 1308, 1309, 1310,
    1401, 1402, 1403, 1404, 1405, 1406, 1407, 1408, 1409, 1410, 1411, 1412, 1413, 1414, 1415, 1416, 1417, 1418, 1419, 1420, 1421, 1422, 1423, 1601, 1602, 1603,
    1901, 1902, 1903, 1904, 1905, 1906, 1907, 1908, 1909, 1910, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918, 1919, 2101, 2201, 2301, 2302, 2303, 2304, 2305, 2306, 2307, 2308, 2309, 2310, 2311, 2312,
    2501, 2502, 2503, 2504, 2505, 2701, 2702, 2703, 2704, 2705, 2801, 3001, 3002, 3003, 3004, 3201, 3202, 3203, 3204, 3205, 3206, 3207, 3208, 3209, 3210, 3211, 3212, 3213, 3214, 3215, 3216, 3217,
    3301, 3601, 3602, 3603, 3604, 3605, 3606, 3607, 3608, 3609, 3612, 3801, 3802, 3803, 3901, 3902, 4001, 4002, 4003, 4004, 4005, 4006, 4007, 4008, 4701, 4901, 4902, 4903, 5201, 5202, 5203, 5204, 5501,
    5601, 5602, 5603, 5604, 5801, 5802, 5803, 5804, 5805, 5806, 5807, 5808, 5809, 5810, 5811, 5812, 5813, 5814, 5815, 5816, 5817, 5818, 5819, 5820, 6001, 6002, 6003, 6601, 6701, 6702, 6703, 6704,
    6901, 6902, 6903, 6904, 6905, 6906, 7001, 7002, 7003, 7004, 7005, 7101, 7401, 7402, 7403, 7404, 7405, 7406, 7901, 7902, 7903, 7904, 7905, 7906, 8001, 8101, 8102, 8103, 8104, 8105, 8106, 8107,
    8108, 8109, 8201, 8202, 8203, 8204, 8401, 8402, 8403, 8501, 8502, 8503, 8504]);
  // Projek boleh menanda/menyahtanda spesies RS sendiri (proj.rsKod = senarai kod); jika tiada, senarai Lampiran 17.12 digunakan.
  const rsSet = proj => proj && Array.isArray(proj.rsKod) ? new Set(proj.rsKod) : RS_KOD;

  // Jadual 18.1: keluasan petak (ha)
  const LUAS = { utama: 0.1, kedua: 0.05, ketiga: 0.01, keempat: 0.0025, kelima: 0.0004 };
  // Jadual 18.4: piawai kecukupan stok & faktor perubahan (setara kelas di atasnya)
  const PIAWAI = { p45: 25, p30: 32, p15: 100, p5: 400, anakPokok: 50, anakBenih: 30, setara30: 2, setara15: 3, setara5: 4,
    bbJadualB: 50, bbJadualC: 10, rhpJadualC: 10, rhpKelas: 3, status3: 32 };

  const KOD = {
    status: { 1: 'CT - Pokok Tebangan Akhir (jenis RS, balak 5 m kualiti 1-2)', 2: 'PCT - Pokok Tebangan Akhir Berpotensi (bukan RS, balak 5 m kualiti 1-2)', 3: 'NCT - Bukan Pokok Tebangan Akhir' },
    silara: { 1: 'Berbentuk baik dan sempurna', 2: 'Dahan di satu bahagian sahaja sempurna', 3: 'Tidak berbentuk baik dan kecil', 4: 'Dahan besar silara patah atau rosak' },
    unggul: { 1: 'D - silara bebas dan unggul', 2: 'C1 - seunggul dengan pokok berbatang baik', 3: 'C2 - seunggul dengan pokok berbatang buruk/cacat', 4: 'S1 - dinaungi pokok berbatang baik', 5: 'S2 - dinaungi pokok berbatang buruk/cacat' },
    kesuburan: { 1: 'Rupa batang baik dan subur', 2: 'Rupa batang baik tetapi tidak subur', 3: 'Rosak, reput, patah' },
    kualiti: { 1: 'Balak kupas (terbaik)', 2: 'Balak gergaji (baik)', 3: 'Bengkok, cacat/rosak (tidak baik)' }
  };
  const UNGGUL = ['D', 'C1', 'C2', 'S1', 'S2'];
  const KELAS5 = ['0 - 20%', '21 - 40%', '41 - 60%', '61 - 80%', '81 - 100%'];

  // Kelas kebesaran mengikut tajuk kad (had bawah tidak termasuk, had atas termasuk): >45, >30-45, >15-30, >5-15 cm
  function kelas(d) {
    if (!(d > 0)) return '';
    if (d > 45) return 'P45'; if (d > 30) return 'P30'; if (d > 15) return 'P15'; if (d > 5) return 'P5';
    return 'X';
  }
  const LABEL_KELAS = { P45: '>45', P30: '>30-45', P15: '>15-30', P5: '>5-15', X: '≤5' };
  const KELAS_1A = ['>15-30', '>30-45', '>45-60', '>60-75', '>75-90', '>90'];
  function kelas1A(d) { return d > 90 ? 5 : d > 75 ? 4 : d > 60 ? 3 : d > 45 ? 2 : d > 30 ? 1 : d > 15 ? 0 : -1; }
  const BA = d => Math.PI * d * d / 40000;

  /* ------------------------------ SEMAKAN ------------------------------ */
  function validate(project) {
    const SI = E.buildSpeciesIndex(project.customSpecies, project.customNames);
    const RS = rsSet(project);
    const plots = project.plots || [];
    const out = [];
    const add = (level, pi, ti, jenis, msg, kosong) => out.push({ level, pi, ti, jenis, msg, kosong: !!kosong, g: plots[pi] ? plots[pi].g : '', p: plots[pi] ? plots[pi].p : '' });
    const h = project.header || {};
    [['jabatan', 'Jabatan'], ['hsk', 'Hutan Simpan Kekal'], ['kompatmen', 'Kompartmen'], ['daerah', 'Daerah / Jajahan']].forEach(([k, n]) => {
      if (!String(h[k] || '').trim() || /NEGERI\s*$/.test(String(h[k] || ''))) add('amaran', -1, -1, 'Maklumat kawasan', `${n} belum diisi (dicetak pada kepala laporan).`, true);
    });
    if (!(+h.keluasan > 0)) add('amaran', -1, -1, 'Maklumat kawasan', 'Keluasan kawasan (ha) belum diisi.', true);
    if (plots.length && !plots.some(pl => pl.pokok.some(t => !E.isEmptyTree(t)))) add('amaran', -1, -1, 'Petak', 'Belum ada pokok direkod dalam mana-mana petak.', true);
    const seen = new Map();
    plots.forEach((pl, pi) => {
      const key = pl.g + '/' + pl.p;
      if (seen.has(key)) add('ralat', pi, -1, 'Petak', `Garisan ${pl.g} Petak ${pl.p} berulang (lihat juga rekod #${seen.get(key) + 1}).`);
      else seen.set(key, pi);
      if (!(pl.g > 0)) add('ralat', pi, -1, 'Petak', 'Nombor garisan kosong / sifar.');
      if (!(pl.p > 0)) add('ralat', pi, -1, 'Petak', 'Nombor petak kosong / sifar.');
      if (pi > 0) {
        const pr = plots[pi - 1];
        if (pl.g < pr.g) add('amaran', pi, -1, 'Urutan', `Garisan ${pl.g} lebih kecil daripada garisan sebelumnya (${pr.g}).`);
        else if (pl.g === pr.g && pl.p < pr.p) add('amaran', pi, -1, 'Urutan', `Garisan sama tetapi petak menurun (${pr.p} → ${pl.p}).`);
        else if (pl.g === pr.g && pl.p >= pr.p + 2) add('amaran', pi, -1, 'Urutan', `Petak melompat (${pr.p} → ${pl.p}); petak ${pr.p + 1} tiada?`);
        else if (pl.g > pr.g && pl.p !== 1) add('amaran', pi, -1, 'Urutan', `Garisan baharu (${pl.g}) tetapi petak pertama bukan 1 (${pl.p}).`);
        if (pl.g >= pr.g + 2) add('amaran', pi, -1, 'Urutan', `Garisan melompat (${pr.g} → ${pl.g}).`);
      }
      [['bertam', 'Bertam'], ['bulr', 'Buluh'], ['palma', 'Palma']].forEach(([k, n]) => { if (pl[k] < 0) add('ralat', pi, -1, n, `${n}: bilangan ${pl[k]} tidak sah.`); });
      [['resam', 'Resam'], ['halia', 'Halia'], ['pisang', 'Pisang']].forEach(([k, n]) => { if (pl[k] && (pl[k] < 1 || pl[k] > 5)) add('ralat', pi, -1, n, `${n}: kelas ${pl[k]} tidak sah (1-5).`); });
      E.abRows(pl).forEach((r, i) => {
        if (r.sp && !SI.byCode.has(r.sp)) add('amaran', pi, -1, 'Anak pokok/benih', `Baris #${i + 1}: kod spesies ${r.sp} tiada dalam senarai spesies.`);
        if (!r.sp && (r.a || r.b)) add('amaran', pi, -1, 'Anak pokok/benih', `Baris #${i + 1}: bilangan direkod tetapi kod spesies kosong - tidak dapat ditentukan RS / bukan RS.`, true);
        if (r.sp && !r.a && !r.b) add('amaran', pi, -1, 'Anak pokok/benih', `Baris #${i + 1}: kod spesies ${r.sp} direkod tetapi kedua-dua bilangan kosong.`, true);
      });
      pl.pokok.forEach((t, ti) => {
        if (E.isEmptyTree(t)) return;
        const lbl = `Pokok #${ti + 1}`;
        if (!t.sp) add('ralat', pi, ti, 'Spesies', `${lbl}: kod spesies kosong${t.nama ? ` (nama di kad: ${t.nama})` : ''}.`, true);
        else if (!SI.byCode.has(t.sp)) add('ralat', pi, ti, 'Spesies', `${lbl}: kod spesies ${t.sp} TIADA dalam senarai spesies.`);
        if (!(t.d > 0)) { add('ralat', pi, ti, 'Diameter', `${lbl}: diameter kosong.`, true); return; }
        if (t.d <= 5) add('amaran', pi, ti, 'Diameter', `${lbl}: diameter ${t.d} cm tidak melebihi 5 cm (tidak diproses).`);
        else if (t.d > 200) add('amaran', pi, ti, 'Diameter', `${lbl}: diameter ${t.d} cm sangat besar - sila sahkan.`);
        const k = kelas(t.d);
        const nm = t.sp && SI.byCode.has(t.sp) ? ` (${SI.names[SI.byCode.get(t.sp).n]}, ${t.d} cm)` : ` (${t.d} cm)`;
        const julat = (v, a, b, n) => { if (v && (v < a || v > b)) add('ralat', pi, ti, n, `${lbl}: kod ${n.toLowerCase()} ${v} tidak sah (${a}-${b}).`); };
        julat(t.balak, 1, 5, 'Balak'); julat(t.kual, 1, 3, 'Kualiti'); julat(t.st, 1, 3, 'Status'); julat(t.sl, 1, 4, 'Silara'); julat(t.un, 1, 5, 'Unggul'); julat(t.sb, 1, 3, 'Kesuburan');
        if (t.pj < 0) add('ralat', pi, ti, 'Pepanjat', `${lbl}: bilangan pepanjat ${t.pj} tidak sah.`);
        if (k === 'P45' || k === 'P30' || k === 'P15') {
          if (!t.st) add('amaran', pi, ti, 'Status', `${lbl}${nm}: status belum diisi - pokok tidak dikira dalam Format 1A, 2 dan 3.`, true);
          if (!t.un) add('amaran', pi, ti, 'Unggul', `${lbl}${nm}: kelas unggul belum diisi - dikira sebagai C2/S2 (bukan D, C1, S1).`, true);
          if (t.st === 1 && t.sp && !RS.has(t.sp)) add('amaran', pi, ti, 'Status', `${lbl}${nm}: status 1 (CT) hanya untuk jenis RS - spesies ini bukan RS (status 2 = PCT?).`);
          if (t.st === 2 && t.sp && RS.has(t.sp)) add('amaran', pi, ti, 'Status', `${lbl}${nm}: spesies ini jenis RS - status 1 (CT) jika boleh menghasilkan balak 5 m kualiti 1-2.`);
          if ((t.st === 1 || t.st === 2) && t.kual === 3) add('amaran', pi, ti, 'Status', `${lbl}${nm}: status ${t.st} tetapi kualiti balak pertama 3 (sepatutnya status 3 - NCT).`);
          if (t.sb) add('amaran', pi, ti, 'Kesuburan', `${lbl}${nm}: kesuburan hanya direkod bagi pokok >5-15 cm (diabaikan).`);
        } else if (k === 'P5') {
          if (!t.sb) add('amaran', pi, ti, 'Kesuburan', `${lbl}${nm}: kesuburan belum diisi - pokok tidak dikira dalam Format 1B.`, true);
          if (t.st || t.un || t.pj) add('amaran', pi, ti, 'Status', `${lbl}${nm}: status, unggul dan pepanjat hanya bagi pokok >15 cm (diabaikan).`);
        }
      });
    });
    return out;
  }

  /* ----------------------------- PENGIRAAN ----------------------------- */
  const zeros = n => Array.from({ length: n }, () => 0);
  const sum = a => a.reduce((s, v) => s + v, 0);
  const bin9 = v => Math.max(0, Math.min(9, Math.floor(+v || 0)));

  function compute(project, opts) {
    const ctx = E.context(project, opts || {});
    const n = ctx.nPlots; if (!n) return { ctx, n: 0 };
    const RS = rsSet(project);
    const perHa = (c, area) => c / (n * area);
    // Format 1A: [status 1..3][kelas] bil & BA
    const f1a = [1, 2, 3].map(() => ({ bil: zeros(6), ba: zeros(6) }));
    // Format 1B: [kesuburan 1..3] { rs, bukan } bil & BA
    const f1b = [1, 2, 3].map(() => ({ bil: [0, 0], ba: [0, 0] }));
    // Format 2: [kat][status][unggul 0..4], Format 3: [kat][status] { pj: 0..9, u124 (pepanjat 0 & D/C1/S1) }
    const KAT = ['P45', 'P30', 'P15'];
    const f2 = {}, f3 = {};
    KAT.forEach(k => { f2[k] = [1, 2, 3].map(() => zeros(5)); f3[k] = [1, 2, 3].map(() => ({ pj: zeros(10), u124: 0 })); });
    // Format 4
    const f4a = { rs: zeros(10), bukan: zeros(10) }, f4b = { rs: zeros(10), bukan: zeros(10) };
    const f4c = { bertam: zeros(10), buluh: zeros(10), palma: zeros(10) };
    const f4d = { resam: zeros(5), halia: zeros(5), pisang: zeros(5) };
    let tanpaStatus = 0, tanpaSubur = 0, x = 0;

    ctx.plots.forEach(pl => {
      pl.pokok.forEach(t => {
        if (E.isEmptyTree(t)) return;
        const k = kelas(t.d);
        if (k === 'P45' || k === 'P30' || k === 'P15') {
          if (!(t.st >= 1 && t.st <= 3)) { tanpaStatus++; return; }
          const si = t.st - 1, ci = kelas1A(t.d);
          f1a[si].bil[ci]++; f1a[si].ba[ci] += BA(t.d);
          if (t.un >= 1 && t.un <= 5) f2[k][si][t.un - 1]++;
          const pj = bin9(t.pj); f3[k][si].pj[pj]++;
          if (pj === 0 && (t.un === 1 || t.un === 2 || t.un === 4)) f3[k][si].u124++;
        } else if (k === 'P5') {
          if (!(t.sb >= 1 && t.sb <= 3)) { tanpaSubur++; return; }
          const j = RS.has(t.sp) ? 0 : 1;
          f1b[t.sb - 1].bil[j]++; f1b[t.sb - 1].ba[j] += BA(t.d);
        } else x++;
      });
      const ab = E.abRows(pl); let aR = 0, aB = 0, bR = 0, bB = 0;
      ab.forEach(r => { if (RS.has(r.sp)) { aR += +r.a || 0; bR += +r.b || 0; } else { aB += +r.a || 0; bB += +r.b || 0; } });
      f4a.rs[bin9(aR)]++; f4a.bukan[bin9(aB)]++; f4b.rs[bin9(bR)]++; f4b.bukan[bin9(bB)]++;
      f4c.bertam[bin9(pl.bertam)]++; f4c.buluh[bin9(pl.bulr)]++; f4c.palma[bin9(pl.palma)]++;
      ['resam', 'halia', 'pisang'].forEach(kk => { f4d[kk][Math.max(1, Math.min(5, +pl[kk] || 1)) - 1]++; });
    });

    // nilai sehektar
    const ha1A = f1a.map(r => ({ bil: r.bil.map((c, i) => perHa(c, i === 0 ? LUAS.kedua : LUAS.utama)), ba: r.ba.map((c, i) => perHa(c, i === 0 ? LUAS.kedua : LUAS.utama)) }));
    const ha1B = f1b.map(r => ({ bil: r.bil.map(c => perHa(c, LUAS.ketiga)), ba: r.ba.map(c => perHa(c, LUAS.ketiga)) }));
    const luasKat = k => k === 'P15' ? LUAS.kedua : LUAS.utama;
    const ha2 = {}, ha3 = {};
    KAT.forEach(k => {
      ha2[k] = f2[k].map(r => r.map(c => perHa(c, luasKat(k))));
      ha3[k] = f3[k].map(r => ({ pj: r.pj.map(c => perHa(c, luasKat(k))), u124: perHa(r.u124, luasKat(k)) }));
    });
    return {
      ctx, n, f1a: ha1A, f1b: ha1B, f2: ha2, f3: ha3, f4a, f4b, f4c, f4d,
      // Contoh interpretasi BAB 18: setiap jenis dinilai berasingan (bertam 8.33%, buluh 0% -> kedua-duanya <10%)
      pctBertam: 100 * (n - f4c.bertam[0]) / n, pctBuluh: 100 * (n - f4c.buluh[0]) / n,
      pctResam: 100 * sum(f4d.resam.slice(PIAWAI.rhpKelas - 1)) / n, pctHalia: 100 * sum(f4d.halia.slice(PIAWAI.rhpKelas - 1)) / n, pctPisang: 100 * sum(f4d.pisang.slice(PIAWAI.rhpKelas - 1)) / n,
      pctAnakPokokRS: 100 * (n - f4a.rs[0]) / n, pctAnakBenihRS: 100 * (n - f4b.rs[0]) / n,
      tanpaStatus, tanpaSubur, bawah5: x
    };
  }

  /* --------------------- INTERPRETASI (Lampiran 18.15/18.16) -------------------- */
  function interpret(res) {
    if (!res || !res.n) return null;
    const P = PIAWAI;
    const s1 = res.f1a[0].bil, s3 = res.f1a[2].bil;
    const s45 = sum(s1.slice(2)), s30 = s1[1], s15 = s1[0];
    const st3 = s3[1] + P.setara30 * sum(s3.slice(2));
    const U = k => { const r = res.f2[k][0]; return r[0] + r[1] + r[3]; };   // status 1, kelas unggul D, C1, S1
    const Pj = k => res.f3[k][0].pj[0];                                     // status 1, tiada pepanjat
    const PU = k => res.f3[k][0].u124;                                      // status 1, tiada pepanjat & D, C1, S1
    const k1rs = res.f1b[0].bil[0];
    const bb = Math.max(res.pctBertam, res.pctBuluh), rhp = Math.max(res.pctResam, res.pctHalia, res.pctPisang);
    const bbTeks = `bertam ${f2(res.pctBertam)}%, buluh ${f2(res.pctBuluh)}%`, rhpTeks = `resam ${f2(res.pctResam)}%, halia ${f2(res.pctHalia)}%, pisang ${f2(res.pctPisang)}%`;
    const langkah = [];
    const L = (no, teks, nilai, piawai, lulus, rujuk, unit, op) => langkah.push({ no, teks, nilai, piawai, lulus, rujuk, unit: unit || 'pokok/ha', op: op || '≥' });

    function jadualA(kat, label, T, u, p, pu) {
      L(`${kat}(i)(a)`, `Pokok ${label} status 1, kelas unggul D, C1, S1 (tiada gangguan naungan)`, u, T, u >= T, 'Format 2');
      L(`${kat}(i)(b)`, `Pokok ${label} status 1, tiada gangguan pepanjat`, p, T, p >= T, 'Format 3');
      L(`${kat}(i)(c)`, `Pokok ${label} status 1, tiada gangguan pepanjat dan kelas unggul D, C1, S1`, pu, T, pu >= T, 'Format 3');
      let r;
      if (u >= T && pu >= T) r = ['Tiada rawatan', 'Terpulih'];
      else if (u < T && p >= T) r = ['Rawatan G (dalam praktik lebih baik dijalankan juga CL)', 'Belum terpulih'];
      else if (u >= T && pu < T) r = ['Rawatan CL', 'Belum terpulih'];
      else r = ['Rawatan GCL', 'Belum terpulih'];
      return { rawatan: r[0], status: r[1], jadual: 'A', kategori: label };
    }

    let keputusan;
    // LANGKAH 2: pokok besar >45 cm status 1
    L('2', 'Pokok >45 cm status 1', s45, P.p45, s45 >= P.p45, 'Format 1A');
    if (s45 >= P.p45) keputusan = jadualA('3(a)', '>45 cm', P.p45, U('P45'), Pj('P45'), PU('P45'));
    else {
      const e30 = s30 + P.setara30 * s45;
      L('3(b)', `Pokok >30-45 cm status 1 + setara pokok >45 cm (×${P.setara30})`, e30, P.p30, e30 >= P.p30, 'Format 1A');
      if (e30 >= P.p30) keputusan = jadualA('4(a)', '>30-45 cm (termasuk setara >45 cm)', P.p30,
        U('P30') + P.setara30 * U('P45'), Pj('P30') + P.setara30 * Pj('P45'), PU('P30') + P.setara30 * PU('P45'));
      else {
        const e15 = s15 + P.setara15 * s30;
        L('4(b)', `Pokok >15-30 cm status 1 + setara pokok >30-45 cm (×${P.setara15})`, e15, P.p15, e15 >= P.p15, 'Format 1A');
        if (e15 >= P.p15) keputusan = jadualA('5(a)', '>15-30 cm (termasuk setara >30-45 cm)', P.p15,
          U('P15') + P.setara15 * U('P30'), Pj('P15') + P.setara15 * Pj('P30'), PU('P15') + P.setara15 * PU('P30'));
        else {
          const e5 = k1rs + P.setara5 * s15;
          L('5(b)', `Pokok >5-15 cm kesuburan 1 jenis RS + setara pokok >15-30 cm status 1 (×${P.setara5})`, e5, P.p5, e5 >= P.p5, 'Format 1B & 1A');
          if (e5 >= P.p5) {
            // LANGKAH 6(a): Jadual B
            L('6(a)(i)', `Peratus petak diganggu bertam atau buluh (tertinggi: ${bbTeks})`, bb, P.bbJadualB, bb < P.bbJadualB, 'Format 4C', '%', '<');
            L('6(a)(ii)', `Pokok status 3 >30-45 cm + setara >45 cm (×${P.setara30})`, st3, P.status3, st3 < P.status3, 'Format 1A', '', '<');
            let r;
            if (bb >= P.bbJadualB) r = ['Rawat semua bertam, buluh dan palma + GCL', 'Belum terpulih'];
            else if (st3 < P.status3) r = ['Tiada rawatan', 'Sedang terpulih'];
            else r = ['Rawatan GCL', 'Belum terpulih'];
            keputusan = { rawatan: r[0], status: r[1], jadual: 'B', kategori: '>5-15 cm' };
          } else {
            // LANGKAH 6(b) / 7(b): anak pokok & anak benih jenis RS (Jadual C)
            const ap = res.pctAnakPokokRS, ab = res.pctAnakBenihRS;
            L('6(b)', 'Peratus petak berisi anak pokok jenis RS', ap, P.anakPokok, ap >= P.anakPokok, 'Format 4A', '%');
            let jenis = null;
            if (ap >= P.anakPokok) jenis = 'Anak pokok';
            else {
              L('7(b)', 'Peratus petak berisi anak benih jenis RS', ab, P.anakBenih, ab >= P.anakBenih, 'Format 4B', '%');
              if (ab >= P.anakBenih) jenis = 'Anak benih';
            }
            if (!jenis) keputusan = { rawatan: 'Tanaman mengaya', status: 'Isi kandungan miskin', jadual: 'C', kategori: 'Anak pokok / anak benih' };
            else {
              L('7(a)(i)', `Peratus petak diganggu bertam atau buluh (tertinggi: ${bbTeks})`, bb, P.bbJadualC, bb < P.bbJadualC, 'Format 4C', '%', '<');
              L('7(a)(i)', `Peratus petak diganggu resam, halia atau pisang meliputi >40% petak (tertinggi: ${rhpTeks})`, rhp, P.rhpJadualC, rhp < P.rhpJadualC, 'Format 4D', '%', '<');
              L('7(a)(ii)', `Pokok status 3 >30-45 cm + setara >45 cm (×${P.setara30})`, st3, P.status3, st3 < P.status3, 'Format 1A', '', '<');
              const bbOk = bb < P.bbJadualC, rhpOk = rhp < P.rhpJadualC, s3Ok = st3 < P.status3;
              let r;
              if (jenis === 'Anak pokok') {
                if (!bbOk) r = ['Rawat semua bertam, buluh dan palma + GCL', 'Isi kandungan cukup mengalami gangguan'];
                else if (s3Ok) r = ['Tiada rawatan', 'Isi kandungan cukup tanpa gangguan'];
                else r = ['Rawatan GCL', 'Isi kandungan cukup mengalami gangguan'];
              } else {
                if (!rhpOk) r = ['Tanaman mengaya', 'Isi kandungan cukup mengalami gangguan yang tidak boleh diatasi'];
                else if (!bbOk) r = ['Rawat semua bertam, buluh dan palma + GCL', 'Isi kandungan cukup mengalami gangguan'];
                else if (s3Ok) r = ['Tiada rawatan', 'Isi kandungan cukup tanpa gangguan'];
                else r = ['Rawatan GCL', 'Isi kandungan cukup mengalami gangguan'];
              }
              keputusan = { rawatan: r[0], status: r[1], jadual: 'C', kategori: jenis };
            }
          }
        }
      }
    }

    return Object.assign(keputusan, { langkah });
  }

  /* ------------------------------ LAPORAN ------------------------------ */
  const FORMAT = [
    { id: '1A', nama: 'Format 1A - Pokok >15 cm mengikut status dan kelas kebesaran' },
    { id: '1B', nama: 'Format 1B - Pokok jaras kecil (>5-15 cm) mengikut kelas kesuburan dan kumpulan jenis' },
    { id: '2A', nama: 'Format 2A - Pokok >45 cm mengikut status dan kelas keunggulan' },
    { id: '2B', nama: 'Format 2B - Pokok >30-45 cm mengikut status dan kelas keunggulan' },
    { id: '2C', nama: 'Format 2C - Pokok >15-30 cm mengikut status dan kelas keunggulan' },
    { id: '3A', nama: 'Format 3A - Pokok >45 cm mengikut status dan gangguan pepanjat' },
    { id: '3B', nama: 'Format 3B - Pokok >30-45 cm mengikut status dan gangguan pepanjat' },
    { id: '3C', nama: 'Format 3C - Pokok >15-30 cm mengikut status dan gangguan pepanjat' },
    { id: '4A', nama: 'Format 4A - Petak berisi anak pokok (>150 cm tinggi - 5 cm dpd)' },
    { id: '4B', nama: 'Format 4B - Petak berisi anak benih (>15 cm - 150 cm tinggi)' },
    { id: '4C', nama: 'Format 4C - Petak berisi bertam, buluh dan palma' },
    { id: '4D', nama: 'Format 4D - Petak berisi resam, halia dan pisang' },
    { id: 'INT', nama: 'Interpretasi keputusan dan penentuan jenis rawatan silvikultur' }
  ];
  const td = v => `<td class="n">${v}</td>`;
  const tdl = (v, extra) => `<td class="l" ${extra || ''}>${v}</td>`;

  function formatHTML(project, opts) {
    const R = window.PrefReports;
    const res = compute(project, { filter: opts.filter });
    if (!res.n) return { html: '<div class="kosong">Tiada data petak untuk diproses.</div>', res };
    const ctx = res.ctx;
    const pick = opts.format && opts.format.length ? opts.format : FORMAT.map(f => f.id);
    const need = id => pick.indexOf(id) >= 0;
    const kp = (judul, judul2, unit) => R.kepala(ctx, opts, judul, judul2, unit ? `<div class="meta">(${unit})</div>` : '');
    const amaran = [];
    if (res.tanpaStatus) amaran.push(`${res.tanpaStatus} pokok >15 cm tanpa kod status tidak dikira dalam Format 1A, 2 dan 3.`);
    if (res.tanpaSubur) amaran.push(`${res.tanpaSubur} pokok >5-15 cm tanpa kod kesuburan tidak dikira dalam Format 1B.`);
    const cat = amaran.length ? `<div class="catatan"><b>Amaran:</b> ${amaran.join(' ')}</div>` : '';
    let html = '';

    if (need('1A')) {
      let body = '';
      const tot = { bil: zeros(6), ba: zeros(6) };
      res.f1a.forEach((r, i) => {
        r.bil.forEach((v, j) => { tot.bil[j] += v; tot.ba[j] += r.ba[j]; });
        body += `<tr class="${i ? 'pisah' : ''}">${tdl(`<b>STATUS ${i + 1}</b>`, 'rowspan="2"')}${tdl('Bil')}${r.bil.map(v => td(f2(v))).join('')}${td(f2(sum(r.bil)))}</tr>
          <tr>${tdl('BA')}${r.ba.map(v => td(f2(v))).join('')}${td(f2(sum(r.ba)))}</tr>`;
      });
      body += `<tr class="pisah jumlah">${tdl('<b>JUMLAH</b>', 'rowspan="2"')}${tdl('Bil')}${tot.bil.map(v => td(f2(v))).join('')}${td(f2(sum(tot.bil)))}</tr>
        <tr class="jumlah">${tdl('BA')}${tot.ba.map(v => td(f2(v))).join('')}${td(f2(sum(tot.ba)))}</tr>`;
      html += R.page('1A', kp('FORMAT 1A : TABURAN POKOK-POKOK MELEBIHI 15 cm MENGIKUT STATUS DAN KELAS KEBESARAN', '', 'Bil. : bilangan pokok/ha; BA : m²/ha') +
        `<table class="r"><thead><tr><th rowspan="2">STATUS</th><th rowspan="2"></th><th colspan="6">KELAS KEBESARAN (cm)</th><th rowspan="2">JUMLAH</th></tr>
        <tr>${KELAS_1A.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
        <div class="catatan">Status 1 = Pokok Tebangan Akhir (CT); Status 2 = Pokok Tebangan Akhir Berpotensi (PCT); Status 3 = Bukan Pokok Tebangan Akhir (NCT). Pokok >15-30 cm dibanci dalam petak kedua (0.05 ha); pokok >30 cm dalam petak utama (0.1 ha).</div>${cat}`);
    }
    if (need('1B')) {
      let body = ''; const tot = { bil: [0, 0], ba: [0, 0] };
      res.f1b.forEach((r, i) => {
        r.bil.forEach((v, j) => { tot.bil[j] += v; tot.ba[j] += r.ba[j]; });
        body += `<tr class="${i ? 'pisah' : ''}">${tdl(`<b>KESUBURAN ${i + 1}</b>`, 'rowspan="2"')}${tdl('Bil')}${r.bil.map(v => td(f2(v))).join('')}${td(f2(sum(r.bil)))}</tr>
          <tr>${tdl('BA')}${r.ba.map(v => td(f2(v))).join('')}${td(f2(sum(r.ba)))}</tr>`;
      });
      body += `<tr class="pisah jumlah">${tdl('<b>JUMLAH</b>', 'rowspan="2"')}${tdl('Bil')}${tot.bil.map(v => td(f2(v))).join('')}${td(f2(sum(tot.bil)))}</tr>
        <tr class="jumlah">${tdl('BA')}${tot.ba.map(v => td(f2(v))).join('')}${td(f2(sum(tot.ba)))}</tr>`;
      html += R.page('1B', kp('FORMAT 1B : TABURAN POKOK JARAS KECIL (>5 - 15 cm) MENGIKUT KELAS KESUBURAN DAN KUMPULAN JENIS', '', 'Bil. : bilangan pokok/ha; BA : m²/ha') +
        `<table class="r"><thead><tr><th rowspan="2">KESUBURAN</th><th rowspan="2"></th><th colspan="2">POKOK JARAS KECIL (>5 - 15 cm)</th><th rowspan="2">JUMLAH</th></tr>
        <tr><th>SPESIES RS</th><th>SPESIES BUKAN RS</th></tr></thead><tbody>${body}</tbody></table>
        <div class="catatan">Kesuburan 1 = rupa batang baik dan subur; 2 = rupa batang baik tetapi tidak subur; 3 = rosak, reput, patah. Dibanci dalam petak ketiga (0.01 ha). RS = Daftar Membanci Pemulihan 1982.</div>${cat}`);
    }
    [['2A', 'P45', '>45'], ['2B', 'P30', '>30 - 45'], ['2C', 'P15', '>15 - 30']].forEach(([id, k, lbl]) => {
      if (!need(id)) return;
      let body = ''; const tot = zeros(5);
      res.f2[k].forEach((r, i) => { r.forEach((v, j) => tot[j] += v); body += `<tr>${tdl(`<b>STATUS ${i + 1}</b>`)}${r.map(v => td(f2(v))).join('')}${td(f2(sum(r)))}${td(f2(r[0] + r[1] + r[3]))}</tr>`; });
      body += `<tr class="pisah jumlah">${tdl('<b>JUMLAH</b>')}${tot.map(v => td(f2(v))).join('')}${td(f2(sum(tot)))}${td(f2(tot[0] + tot[1] + tot[3]))}</tr>`;
      html += R.page(id, kp(`FORMAT ${id} : TABURAN POKOK-POKOK ${lbl} cm MENGIKUT STATUS DAN KELAS KEUNGGULAN`, '', 'Bil. pokok/ha') +
        `<table class="r"><thead><tr><th rowspan="2">STATUS</th><th colspan="5">KELAS KEUNGGULAN</th><th rowspan="2">JUMLAH SEMUA</th><th rowspan="2">JUMLAH D, C1, S1</th></tr>
        <tr>${UNGGUL.map((u, i) => `<th>${i + 1} = ${u}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
        <div class="catatan">D = silara bebas dan unggul; C1 / C2 = seunggul dengan pokok berbatang baik / buruk; S1 / S2 = dinaungi pokok berbatang baik / buruk. Kelas D, C1 dan S1 dikira sebagai tiada gangguan naungan (Jadual A).</div>${cat}`);
    });
    [['3A', 'P45', '>45'], ['3B', 'P30', '>30 - 45'], ['3C', 'P15', '>15 - 30']].forEach(([id, k, lbl]) => {
      if (!need(id)) return;
      let body = ''; const tot = zeros(10); let totU = 0;
      res.f3[k].forEach((r, i) => {
        r.pj.forEach((v, j) => tot[j] += v); totU += r.u124;
        body += `<tr>${tdl(`<b>STATUS ${i + 1}</b>`)}${td(f2(r.u124))}${td(f2(r.pj[0] - r.u124))}${td(f2(r.pj[0]))}${r.pj.slice(1).map(v => td(f2(v))).join('')}${td(f2(sum(r.pj)))}</tr>`;
      });
      body += `<tr class="pisah jumlah">${tdl('<b>JUMLAH</b>')}${td(f2(totU))}${td(f2(tot[0] - totU))}${td(f2(tot[0]))}${tot.slice(1).map(v => td(f2(v))).join('')}${td(f2(sum(tot)))}</tr>`;
      html += R.page(id, kp(`FORMAT ${id} : TABURAN POKOK-POKOK ${lbl} cm MENGIKUT STATUS DAN GANGGUAN PEPANJAT`, '', 'Bil. pokok/ha') +
        `<table class="r"><thead><tr><th rowspan="3">STATUS</th><th colspan="12">GANGGUAN OLEH PEPANJAT (BILANGAN PEPANJAT PADA POKOK)</th><th rowspan="3">JUMLAH</th></tr>
        <tr><th colspan="3">0 (TIADA PEPANJAT)</th>${[1, 2, 3, 4, 5, 6, 7, 8].map(v => `<th rowspan="2">${v}</th>`).join('')}<th rowspan="2">9+</th></tr>
        <tr><th>D, C1, S1</th><th>C2, S2</th><th>JUMLAH</th></tr></thead><tbody>${body}</tbody></table>
        <div class="catatan">Lajur 0 dipecahkan mengikut kelas keunggulan: D, C1, S1 = tiada gangguan pepanjat dan tiada gangguan naungan.</div>${cat}`);
    });
    const jadualPetak = (id, judul, rows, labels, unit) => {
      let body = '';
      rows.forEach(([nm, arr], i) => {
        const t = sum(arr);
        body += `<tr class="${i ? 'pisah' : ''}">${tdl(`<b>${nm}</b>`, 'rowspan="2"')}${tdl('Bil.')}${arr.map(v => td(v)).join('')}${td(t)}</tr>
          <tr>${tdl('%')}${arr.map(v => td(f2(100 * v / res.n))).join('')}${td(f2(100))}</tr>`;
      });
      return R.page(id, kp(judul, '', `Bilangan petak inventori: ${res.n}`) +
        `<table class="r"><thead><tr><th rowspan="2"></th><th rowspan="2"></th><th colspan="${labels.length}">${unit}</th><th rowspan="2">JUMLAH</th></tr>
        <tr>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`);
    };
    const L10 = [0, 1, 2, 3, 4, 5, 6, 7, 8, '9+'];
    if (need('4A')) html += jadualPetak('4A', 'FORMAT 4A : BILANGAN DAN PERATUS PETAK DENGAN ANAK POKOK (>150 cm TINGGI - 5 cm DPD)', [['RS', res.f4a.rs], ['BUKAN RS', res.f4a.bukan]], L10, 'BILANGAN ANAK POKOK DALAM PETAK (5 m × 5 m)');
    if (need('4B')) html += jadualPetak('4B', 'FORMAT 4B : BILANGAN DAN PERATUS PETAK DENGAN ANAK BENIH (>15 cm - 150 cm TINGGI)', [['RS', res.f4b.rs], ['BUKAN RS', res.f4b.bukan]], L10, 'BILANGAN ANAK BENIH DALAM PETAK (2 m × 2 m)');
    if (need('4C')) html += jadualPetak('4C', 'FORMAT 4C : BILANGAN DAN PERATUS PETAK BERISI BERTAM, BULUH DAN PALMA', [['BERTAM', res.f4c.bertam], ['BULUH', res.f4c.buluh], ['PALMA', res.f4c.palma]], L10, 'BILANGAN RUMPUN (BERTAM, BULUH) / BATANG (PALMA)');
    if (need('4D')) html += jadualPetak('4D', 'FORMAT 4D : BILANGAN DAN PERATUS PETAK BERISI RESAM, HALIA DAN PISANG', [['RESAM', res.f4d.resam], ['HALIA', res.f4d.halia], ['PISANG', res.f4d.pisang]], KELAS5, '% KELUASAN PETAK DITUMBUHI');
    if (need('INT')) html += R.page('INT', kp('INTERPRETASI KEPUTUSAN INVENTORI HUTAN SELEPAS TEBANGAN DAN PENENTUAN JENIS RAWATAN SILVIKULTUR', '(LAMPIRAN 18.15 DAN 18.16, BAB 18)') + interpretHTML(interpret(res)));
    return { html, res };
  }

  function interpretHTML(it) {
    if (!it) return '<div class="kosong">Tiada data.</div>';
    const rows = it.langkah.map(l => `<tr class="${l.lulus ? 'lulus' : ''}">${tdl('LANGKAH ' + esc(l.no))}<td class="l" style="white-space:normal">${esc(l.teks)}<br><span class="nota">${esc(l.rujuk)}</span></td>
      ${td(f2(l.nilai) + (l.unit === '%' ? ' %' : ''))}${td(l.op + ' ' + l.piawai + (l.unit === '%' ? ' %' : ''))}<td class="l" style="text-align:center">${l.lulus ? '✓ Ya' : '✗ Tidak'}</td></tr>`).join('');
    return `<table class="r"><thead><tr><th>Langkah</th><th>Perkara</th><th>Nilai</th><th>Syarat</th><th>Memenuhi?</th></tr></thead><tbody>${rows}</tbody></table>
      <table class="r" style="margin-top:12px"><tbody>
        <tr>${tdl('<b>Jadual rujukan</b>')}${tdl('Jadual ' + it.jadual + ' (Lampiran 18.16) - kategori ' + esc(it.kategori))}</tr>
        <tr class="jumlah">${tdl('<b>KAEDAH RAWATAN</b>')}${tdl('<b>' + esc(it.rawatan) + '</b>')}</tr>
        <tr class="jumlah">${tdl('<b>STATUS KOMPARTMEN</b>')}${tdl('<b>' + esc(it.status) + '</b>')}</tr></tbody></table>
      <div class="catatan">G = menggelang pokok; CL = memotong akar/pepanjat; GCL = menggelang pokok dan memotong akar/pepanjat. Piawai (Jadual 18.4): >45 cm 25 pokok/ha; >30-45 cm 32 pokok/ha; >15-30 cm 100 pokok/ha; >5-15 cm 400 pokok/ha; anak pokok 50% petak berisi; anak benih 30% petak berisi. Petak diganggu bertam/buluh = petak dengan sekurang-kurangnya 1 rumpun; diganggu resam/halia/pisang = kelas 3 - 5 (>40% petak). Setiap jenis dinilai berasingan dan peratus tertinggi dibandingkan dengan syarat, seperti contoh interpretasi BAB 18. Keputusan ini alat bantu; keputusan muktamad tertakluk kepada penilaian pegawai.</div>`;
  }

  /* ---------------------------- DATA CONTOH ---------------------------- */
  function sampleProject() {
    let seed = 20261204; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const all = E.DATA.species.map(s => s.k).filter(k => k !== 9999);
    const rs = all.filter(k => RS_KOD.has(k)), bukan = all.filter(k => !RS_KOD.has(k));
    const p = E.newProject();
    p.jenis = 'postf';
    Object.assign(p.header, { jabatan: 'JABATAN PERHUTANAN NEGERI KELANTAN', tajuk: 'INVENTORI HUTAN SELEPAS TEBANGAN (Post-F Inventory).', hsk: 'HSK CONTOH', kompatmen: 'KOMPARTMEN 98 (DATA CONTOH POST-F)', daerah: 'JAJAHAN KELANTAN TIMUR', tambahan: 'DATA REKAAN UNTUK LATIHAN SAHAJA', keluasan: 96, namaFail: 'CONTOH POST-F' });
    const pokok = (d) => {
      const isRS = rnd() < 0.45, sp = isRS ? pick(rs) : pick(bukan);
      const t = E.emptyTree(sp, Math.round(d * 10) / 10);
      if (t.d > 15) {
        t.kual = rnd() < 0.3 ? 1 : (rnd() < 0.7 ? 2 : 3);
        t.balak = t.kual === 3 ? 1 : Math.max(1, Math.min(4, Math.round(t.d / 25 + rnd())));
        t.st = t.kual === 3 ? 3 : (isRS ? 1 : 2);
        t.sl = 1 + Math.floor(rnd() * 4);
        t.un = 1 + Math.floor(Math.pow(rnd(), 1.3) * 5);
        t.pj = rnd() < 0.55 ? 0 : 1 + Math.floor(Math.pow(rnd(), 2) * 9);
      } else t.sb = rnd() < 0.3 ? 1 : (rnd() < 0.75 ? 2 : 3);
      return t;
    };
    for (let g = 1; g <= 6; g++) for (let q = 1; q <= 8; q++) {
      const pl = E.emptyPlot(g, q);
      const nB = Math.floor(rnd() * 4); for (let i = 0; i < nB; i++) pl.pokok.push(pokok(45.1 + Math.pow(rnd(), 1.8) * 50));
      const nM = 1 + Math.floor(rnd() * 5); for (let i = 0; i < nM; i++) pl.pokok.push(pokok(30.1 + rnd() * 14.9));
      const nS = 2 + Math.floor(rnd() * 6); for (let i = 0; i < nS; i++) pl.pokok.push(pokok(15.1 + rnd() * 14.9));
      const nK = Math.floor(rnd() * 5); for (let i = 0; i < nK; i++) pl.pokok.push(pokok(5.1 + rnd() * 9.9));
      pl.bertam = rnd() < 0.15 ? 1 + Math.floor(rnd() * 9) : 0;
      pl.bulr = rnd() < 0.05 ? 1 + Math.floor(rnd() * 3) : 0;
      pl.palma = rnd() < 0.4 ? 1 + Math.floor(rnd() * 9) : 0;
      pl.resam = rnd() < 0.85 ? 1 : 2 + Math.floor(rnd() * 3); pl.halia = rnd() < 0.9 ? 1 : 2 + Math.floor(rnd() * 2); pl.pisang = 1;
      pl.abList = [{ sp: pick(rs), a: rnd() < 0.55 ? 1 + Math.floor(rnd() * 4) : 0, b: rnd() < 0.45 ? 1 + Math.floor(rnd() * 5) : 0 },
        { sp: pick(bukan), a: rnd() < 0.5 ? 1 + Math.floor(rnd() * 5) : 0, b: rnd() < 0.3 ? 1 + Math.floor(rnd() * 3) : 0 }].filter(r => r.a || r.b);
      p.plots.push(pl);
    }
    return p;
  }

  window.PostF = { RS_KOD, rsSet, LUAS, PIAWAI, KOD, UNGGUL, KELAS5, FORMAT, LABEL_KELAS, kelas, validate, compute, interpret, interpretHTML, formatHTML, sampleProject };
})();
