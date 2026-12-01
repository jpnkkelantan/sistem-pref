/* SISTEM PRE-F 2026 - Penjana Laporan Jadual 1 - 12 */
(function () {
  'use strict';
  const E = window.PrefEngine;
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f2 = v => (+v || 0).toFixed(2);
  const fi = v => String(Math.round(+v || 0));
  const td = (v, cls) => `<td class="${cls || 'n'}">${v}</td>`;
  const tarikh = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

  const JADUAL = [
    { id: 1, nama: 'Jadual 1 - Dirian (bukan kumulatif): bilangan, isipadu, luas pangkal' },
    { id: 2, nama: 'Jadual 2 - Dirian (kumulatif)' },
    { id: 3, nama: 'Jadual 3 - Opsyen had tebangan (tanpa 15-30 cm)' },
    { id: 4, nama: 'Jadual 4 - Opsyen had tebangan (dengan 15-30 cm)' },
    { id: 5, nama: 'Jadual 5 - Pepanjat' },
    { id: 6, nama: 'Jadual 6 - Kuantiti balak' },
    { id: 7, nama: 'Jadual 7 - Kualiti balak' },
    { id: 8, nama: 'Jadual 8 - Bertam dan palma' },
    { id: 9, nama: 'Jadual 9 - Resam' },
    { id: 10, nama: 'Jadual 10 - Rotan dan buluh' },
    { id: 11, nama: 'Jadual 11 - Kesuburan pokok' },
    { id: 12, nama: 'Jadual 12 - Anak benih' }
  ];

  function kepala(ctx, opts, judul, judul2, extra) {
    const h = ctx.header;
    const f = opts.filter && opts.filter.mode !== 'semua'
      ? `<div class="meta"><b>Pilihan data:</b> Garisan ${opts.filter.gAwal || 'awal'} - ${opts.filter.gAkhir || 'akhir'}${opts.filter.mode === 'garisanPetak' ? `, Petak ${opts.filter.pAwal || 'awal'} - ${opts.filter.pAkhir || 'akhir'}` : ''}${opts.filter.mode === 'senarai' ? `, Garisan: ${esc(opts.filter.senarai)}` : ''}</div>` : '';
    const faktor = ctx.faktor !== ctx.nPlots ? `${f2(ctx.faktor)} (bilangan petak sebenar: ${ctx.nPlots})` : ctx.nPlots;
    const lg = window.PrefLogos ? window.PrefLogos() : {};
    // Kepala laporan: logo Perhutanan sahaja (di kiri)
    return `<div class="kop">${lg.jabatan ? `<img src="${esc(lg.jabatan)}" alt="Logo Perhutanan">` : ''}<div class="kop-teks">
      <div class="kepala"><span>${esc(h.jabatan)}</span><span>Diproses pada : ${tarikh()}.</span></div>
      <div style="margin:8px 0 0 14px">
        <div class="tajuk-baris">${esc(h.tajuk)}</div>
        ${h.hsk ? `<div class="tajuk-baris">${esc(h.hsk)}</div>` : ''}
        <div class="tajuk-baris">${esc(h.kompatmen)}</div>
        <div class="tajuk-baris">${esc(h.daerah)}</div>
        ${h.tambahan ? `<div class="tajuk-baris">${esc(h.tambahan)}</div>` : ''}
        <div class="tajuk-baris">---------------------------------------------------</div>
        ${h.namaFail && opts.showFile ? `<div class="tajuk-baris">NAMA FAIL DATA YANG DIPROSES: ${esc(h.namaFail)}</div>` : ''}
      </div></div></div>
      <div class="judul">${esc(judul)}</div>${judul2 ? `<div class="judul2">${esc(judul2)}</div>` : ''}
      ${extra || ''}
      <div class="meta">BIL. PETAK INVENTORI / FAKTOR : <b>${faktor}</b></div>${f}`;
  }
  const page = (id, html) => `<section class="halaman" data-jadual="${id}">${html}</section>`;

  /* ---------------- Jadual 1 & 2 ---------------- */
  function jadualDirian(ctx, stand, opts, kumulatif) {
    const S = ctx.S, K = S.kelas.length;
    const rows = E.rowsFor(opts.baris || 'kumpulan', ctx.SI, stand, opts.sembunyiKosong);
    const labels = S.kelas.map((c, i) => kumulatif ? `+${c[0]}` : (i === K - 1 ? `${c[0]}+` : `${c[0]}`));
    const ukuran = [['bil', 'BIL'], ['bilB', 'BIL. BERSIH'], ['vol', 'ISIPADU (m³)'], ['volB', 'ISIPADU BERSIH (m³)'], ['ba', 'KELUASAN PANGKAL (m²)']];
    let body = '';
    rows.forEach((r, ri) => {
      const a = stand.acc[r.idx] || { bil: [], bilB: [], vol: [], volB: [], ba: [] };
      ukuran.forEach(([key, lbl], ui) => {
        const arr = S.kelas.map((_, k) => +(a[key] && a[key][k]) || 0);
        const vals = kumulatif ? E.cumulative(arr) : arr;
        const tot = arr.reduce((x, y) => x + y, 0);
        body += `<tr class="${ui === 0 && ri > 0 ? 'pisah' : ''} ${r.isTotal || r.idx === 15 ? 'jumlah' : ''}">` +
          (ui === 0 ? `<td class="l" rowspan="5"><b>${esc(r.nama)}</b></td>` : '') +
          `<td class="l">${lbl}</td>` + vals.map(v => td(f2(v))).join('') + (kumulatif ? '' : td(f2(tot))) + '</tr>';
      });
    });
    if (!rows.length) body = `<tr><td colspan="${K + 3}" class="l">Tiada data.</td></tr>`;
    const warn = [];
    if (stand.unknown) warn.push(`${stand.unknown} pokok dengan kod spesies tidak sah TIDAK diproses.`);
    if (stand.outOfRange) warn.push(`${stand.outOfRange} pokok di luar julat kelas diameter tidak diproses.`);
    const judul = kumulatif
      ? 'JADUAL 2 : ANGGARAN KUMULATIF BILANGAN POKOK DAN ISIPADU (KASAR & BERSIH) SERTA KELUASAN PANGKAL (BASAL AREA)'
      : 'JADUAL 1 : ANGGARAN BUKAN KUMULATIF BILANGAN POKOK DAN ISIPADU (KASAR & BERSIH) SERTA KELUASAN PANGKAL (BASAL AREA)';
    const ext = `<div class="meta">KELUASAN KAWASAN/LESEN DIINVENTORI : <b>${f2(ctx.header.keluasan)} ha.</b></div>`;
    return page(kumulatif ? 2 : 1, kepala(ctx, Object.assign({ showFile: true }, opts), judul, 'SEHEKTAR MENGIKUT KELAS DIAMETER DAN KUMPULAN SPESIES.', ext) +
      `<table class="r"><thead><tr><th rowspan="2">KUMPULAN SPESIES</th><th rowspan="2">UKURAN</th><th colspan="${K}">KELAS DIAMETER (cm)</th>${kumulatif ? '' : '<th rowspan="2">JUMLAH</th>'}</tr>
       <tr>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>` +
      (warn.length ? `<div class="catatan"><b>Amaran:</b> ${warn.join(' ')}</div>` : '') +
      `<div class="catatan">Isipadu = Luas pangkal × (bil. balak × ${S.panjangBalak} m) × ${S.faktorBentuk}. Bil. bersih & isipadu bersih menggunakan faktor kelas dalam Tetapan.</div>`);
  }

  /* ---------------- Jadual 3 & 4 ---------------- */
  function jadualOpsyen(ctx, res, opts, j4) {
    const key = j4 ? 'j4' : 'j3';
    const judul = j4 ? 'JADUAL 4 : OPSYEN HAD TEBANGAN DENGAN MENGAMBILKIRA POKOK-POKOK DARI KELAS DIAMETER 15 - 30 cm.'
      : 'JADUAL 3 : OPSYEN HAD TEBANGAN TANPA MENGAMBILKIRA POKOK-POKOK DARI KELAS DIAMETER 15 - 30 cm.';
    const useForCriteria = res.jadualKriteria === key;
    let body = '';
    res.options.forEach(o => {
      const x = o[key];
      const cls = useForCriteria ? (o.cadangan ? 'cadangan' : (o.lulus ? 'lulus' : '')) : '';
      body += `<tr class="${cls}" title="${useForCriteria ? esc(o.lulus ? 'Memenuhi semua kriteria' : o.sebab.join('\n')) : ''}">` +
        td(`+ ${o.ld}`) + td(`+ ${o.lb}`) + td(f2(o.volD)) + td(f2(o.volB)) + td(f2(o.vol)) +
        td(f2(o.nD)) + td(f2(o.nB)) + td(f2(o.n)) + td(f2(o.pctD)) +
        td(f2(x.d)) + td(f2(x.b)) + td(f2(x.t)) + td(f2(x.pct)) +
        (useForCriteria ? `<td class="l" style="text-align:center">${o.cadangan ? '★ CADANGAN' : (o.lulus ? '✓' : '✗')}</td>` : '') + '</tr>';
    });
    return page(j4 ? 4 : 3, kepala(ctx, opts, judul) +
      `<table class="r"><thead>
        <tr><th colspan="2">OPSYEN HAD TEBANGAN (cm)</th><th colspan="3">ISIPADU BERSIH PENGELUARAN SEHEKTAR (m³)</th><th colspan="4">POKOK TEBANGAN SEHEKTAR (Bilangan)</th>
            <th colspan="4">BILANGAN POKOK BERSIH SEHEKTAR YANG SETARA DENGAN POKOK (+30-45)cm DALAM DIRIAN TINGGAL</th>${useForCriteria ? '<th rowspan="2">KRITERIA</th>' : ''}</tr>
        <tr><th>DAMAR</th><th>BUKAN DAMAR</th><th>DAMAR</th><th>BUKAN DAMAR</th><th>JUMLAH</th><th>DAMAR</th><th>BUKAN DAMAR</th><th>JUMLAH</th><th>% DAMAR</th>
            <th>DAMAR</th><th>BUKAN DAMAR</th><th>JUMLAH</th><th>% DAMAR</th></tr></thead><tbody>${body}</tbody></table>
       <div class="catatan"><b>NOTA :</b> Peratus KAUM DAMAR yang berdiameter +30 cm. dalam dirian asal = <b>${f2(res.pctDamarAsal)} %</b></div>
       ${useForCriteria ? `<div class="catatan">Baris berwarna hijau memenuhi kriteria SMS dalam Tetapan; ★ = cadangan (isipadu bersih tertinggi yang memenuhi kriteria). Keputusan muktamad tertakluk kepada pegawai yang bertanggungjawab.</div>` : ''}`);
  }

  /* ---------------- Jadual 5 : Pepanjat ---------------- */
  function jadual5(ctx, opts) {
    const r = E.computeClimbers(ctx); const S = ctx.S; const div = r.div;
    const lblT = S.kelasPokokPepanjat.map((c, i) => i === S.kelasPokokPepanjat.length - 1 ? `+ ${c[0]}` : `+ ${c[0]}- ${c[1]}`);
    const lblC = S.kelasPepanjat.map((c, i) => i === 0 ? `${c[0]}cm - ${c[1]}cm DIAM` : `+${c[0]}cm DIAM`);
    const rowOf = arr => { const out = []; arr.forEach(cc => { out.push(cc[0], cc[1]); }); out.push(arr.reduce((s, cc) => s + cc[0], 0), arr.reduce((s, cc) => s + cc[1], 0)); return out; };
    let body = ''; const tot = S.kelasPepanjat.map(() => [0, 0]);
    r.cnt.forEach((arr, ti) => {
      arr.forEach((cc, ci) => { tot[ci][0] += cc[0]; tot[ci][1] += cc[1]; });
      const v = rowOf(arr);
      body += `<tr class="pisah"><td class="l" rowspan="2"><b>${lblT[ti]}</b></td><td class="l">JUMLAH BILANGAN</td>${v.map(x => td(f2(x))).join('')}</tr>
               <tr><td class="l">BIL. SEHEKTAR</td>${v.map(x => td(f2(div ? x / div : 0))).join('')}</tr>`;
    });
    const v = rowOf(tot);
    body += `<tr class="pisah jumlah"><td class="l" rowspan="2">JUMLAH</td><td class="l">JUMLAH BILANGAN</td>${v.map(x => td(f2(x))).join('')}</tr>
             <tr class="jumlah"><td class="l">BIL. SEHEKTAR</td>${v.map(x => td(f2(div ? x / div : 0))).join('')}</tr>`;
    return page(5, kepala(ctx, opts, 'JADUAL 5 : BILANGAN DAN BILANGAN SEHEKTAR PEPANJAT', 'MENGIKUT KELAS DIAMETER PEPANJAT DAN KELAS DIAMETER POKOK YANG DILINGKARI.') +
      `<table class="r"><thead><tr><th rowspan="2">Kelas Diameter Pokok (cm)</th><th rowspan="2"></th>${lblC.map(l => `<th colspan="2">${l}</th>`).join('')}<th colspan="2">Jumlah Besar</th></tr>
       <tr>${[...lblC, ''].map(() => '<th>KOD 0</th><th>KOD 1</th>').join('')}</tr></thead><tbody>${body}</tbody></table>
       <div class="catatan"><b>Catatan:</b> KOD 0 = Pepanjat TIDAK MELINGKARI pokok lain. KOD 1 = Pepanjat MELINGKARI pokok lain.</div>`);
  }

  /* ---------------- Jadual 6 & 7 : Balak ---------------- */
  function jadualBalak(ctx, opts, kualiti) {
    const S = ctx.S; const codes = kualiti ? 3 : 5;
    const r = E.computeLogs(ctx, kualiti ? 'kual' : 'balak', codes);
    const lbl = S.kelasBalak.map((c, i) => i === S.kelasBalak.length - 1 ? `+${c[0]}` : `+${c[0]}- ${c[1]}`);
    let body = '';
    r.rows.forEach(row => {
      for (let c = 0; c < codes; c++) {
        const arr = r.acc[row][c]; const tot = arr.reduce((a, b) => a + b, 0);
        body += `<tr class="${c === 0 ? 'pisah' : ''} ${row === 15 ? 'jumlah' : ''}">${c === 0 ? `<td class="l" rowspan="${codes * 2}"><b>${esc(ctx.SI.names[row])}</b></td>` : ''}
          <td class="n" rowspan="2">${c + 1}</td><td class="l">${kualiti ? 'BIL. POKOK' : 'BILANGAN'}</td>${arr.map(x => td(f2(x))).join('')}${td(f2(tot))}</tr>
          <tr class="${row === 15 ? 'jumlah' : ''}"><td class="l">BIL SEHEKTAR</td>${arr.map(x => td(f2(r.div ? x / r.div : 0))).join('')}${td(f2(r.div ? tot / r.div : 0))}</tr>`;
      }
    });
    const judul = kualiti ? 'JADUAL 7 : KUALITI BALAK MENGIKUT KELAS DIAMETER DAN KUMPULAN SPESIES' : 'JADUAL 6 : KUANTITI BALAK MENGIKUT KELAS DIAMETER DAN KUMPULAN SPESIES';
    return page(kualiti ? 7 : 6, kepala(ctx, opts, judul, '(BILANGAN POKOK DAN BILANGAN POKOK SEHEKTAR)') +
      `<table class="r"><thead><tr><th>KUMPULAN SPESIES</th><th>${kualiti ? 'KOD KUAL. BALAK' : 'BIL. BALAK'}</th><th></th>${lbl.map(l => `<th>${l}</th>`).join('')}<th>JUMLAH BESAR</th></tr></thead><tbody>${body}</tbody></table>` +
      (kualiti ? '<div class="catatan"><b>Catatan:</b> KOD 1 = Balak Kupas. KOD 2 = Balak Gergaji. KOD 3 = Balak Cacat.</div>' : ''));
  }

  /* ---------------- Jadual 8 - 12 ---------------- */
  function jadualBawah(ctx, opts, which) {
    const S = ctx.S; const u = E.computeUnderstorey(ctx); const F = ctx.faktor;
    const ph = (v, a) => (F * a) ? v / (F * a) : 0;
    const k = (judul, judul2, inner, n) => page(n, kepala(ctx, opts, judul, judul2).replace('BIL. PETAK INVENTORI / FAKTOR', n === 9 ? 'BIL. PETAK INVENTORI' : 'BIL. PETAK INVENTORI / FAKTOR') + inner);
    if (which === 8) return k('JADUAL 8 : RINGKASAN BERTAM DAN PALMA', '(Bilangan Rumpun dan Bilangan Rumpun Sehektar).',
      `<table class="r" style="max-width:560px"><thead><tr><th>RINGKASAN</th><th>BERTAM</th><th>PALMA</th></tr></thead><tbody>
        <tr><td class="l">JUMLAH RUMPUN</td>${td(fi(u.bertam))}${td(fi(u.palma))}</tr>
        <tr><td class="l">RUMPUN SEHEKTAR</td>${td(f2(ph(u.bertam, S.luasBertamPalma)))}${td(f2(ph(u.palma, S.luasBertamPalma)))}</tr></tbody></table>
       <div class="catatan">Keluasan petak bertam/palma: ${S.luasBertamPalma} ha (boleh diubah dalam Tetapan).</div>`, 8);
    if (which === 9) {
      const tot = u.resam.reduce((a, b) => a + b, 0); const n = u.nPlots;
      return k('JADUAL 9 : RINGKASAN RESAM', '(Bilangan Petak serta Peratus Kawasan Yang Ditumbuhi Resam).',
        `<table class="r" style="max-width:860px"><thead><tr><th>KELAS PERATUSAN</th>${E.RESAM.map(l => `<th>${l}</th>`).join('')}<th>JUMLAH</th></tr></thead><tbody>
          <tr><td class="l">BIL. PETAK INVENTORI</td>${u.resam.map(v => td(fi(v))).join('')}${td(fi(tot))}</tr>
          <tr><td class="l">PERATUS DITUMBUHI</td>${u.resam.map(v => td(f2(n ? v / n * 100 : 0))).join('')}${td(f2(n ? tot / n * 100 : 0))}</tr></tbody></table>`, 9);
    }
    if (which === 10) {
      const tr = u.rotan.reduce((a, b) => a + b, 0), tb = u.buluh.reduce((a, b) => a + b, 0);
      const vals = [...u.rotan, tr], valsB = [...u.buluh, tb];
      return k('JADUAL 10 : RINGKASAN ROTAN DAN BULUH', '(Bilangan dan Bilangan Sehektar).',
        `<table class="r"><thead><tr><th rowspan="2">JENIS</th><th colspan="8">RINGKASAN ROTAN</th><th colspan="4">RINGKASAN BULUH</th></tr>
          <tr>${E.ROTAN.map(n => `<th>${n}</th>`).join('')}<th>JUMLAH</th>${E.BULUH.map(n => `<th>${n}</th>`).join('')}<th>JUMLAH</th></tr></thead><tbody>
          <tr><td class="l">BILANGAN</td>${vals.map(v => td(fi(v))).join('')}${valsB.map(v => td(fi(v))).join('')}</tr>
          <tr><td class="l">SEHEKTAR</td>${vals.map(v => td(f2(ph(v, S.luasRotanBuluh)))).join('')}${valsB.map(v => td(f2(ph(v, S.luasRotanBuluh)))).join('')}</tr></tbody></table>
         <div class="catatan">Keluasan petak rotan/buluh: ${S.luasRotanBuluh} ha (boleh diubah dalam Tetapan).</div>`, 10);
    }
    if (which === 11) {
      let body = ''; const tot = [0, 0, 0], totH = [0, 0, 0];
      S.kelasSubur.forEach((c, ci) => {
        const a = u.subur[ci]; const s = a.reduce((x, y) => x + y, 0);
        a.forEach((v, i) => { tot[i] += v; totH[i] += ph(v, S.luasSubur[ci]); });
        body += `<tr class="pisah"><td class="l" rowspan="2"><b>+${c[0]} - ${c[1]}</b></td><td class="l">BILANGAN</td>${a.map(v => td(fi(v))).join('')}${td(fi(s))}</tr>
                 <tr><td class="l">BIL. SEHEKTAR</td>${a.map(v => td(f2(ph(v, S.luasSubur[ci])))).join('')}${td(f2(ph(s, S.luasSubur[ci])))}</tr>`;
      });
      body += `<tr class="pisah jumlah"><td class="l" rowspan="2">JUMLAH BESAR</td><td class="l">BILANGAN</td>${tot.map(v => td(fi(v))).join('')}${td(fi(tot.reduce((a, b) => a + b, 0)))}</tr>
               <tr class="jumlah"><td class="l">BIL. SEHEKTAR</td>${totH.map(v => td(f2(v))).join('')}${td(f2(totH.reduce((a, b) => a + b, 0)))}</tr>`;
      return k('JADUAL 11 : RINGKASAN KESUBURAN POKOK', '(Bilangan dan Bilangan Sehektar).',
        `<table class="r" style="max-width:860px"><thead><tr><th>KELAS DIAM (cm)</th><th></th><th>KOD-1</th><th>KOD-2</th><th>KOD-3</th><th>JUMLAH</th></tr></thead><tbody>${body}</tbody></table>
         <div class="catatan"><b>Catatan:</b> KOD 1 = Rupa batang baik dan subur. KOD 2 = Rupa batang baik tetapi tidak subur, atau rupa batang tidak baik tetapi subur. KOD 3 = Rosak, reput atau patah.</div>`, 11);
    }
    if (which === 12) {
      return k('JADUAL 12 : RINGKASAN ANAK BENIH', 'Jumlah Bilangan dan Bilangan Sehektar.',
        `<table class="r" style="max-width:700px"><thead><tr><th>KELAS ANAK BENIH</th><th>JUMLAH BILANGAN</th><th>BIL. SEHEKTAR</th></tr></thead><tbody>
          ${E.ANAK_BENIH.map((n, i) => `<tr><td class="l">${n}</td>${td(fi(u.ab[i]))}${td(f2(ph(u.ab[i], S.luasAnakBenih[i])))}</tr>`).join('')}</tbody></table>
         <div class="catatan">Keluasan sub-petak anak benih: ${S.luasAnakBenih.join(' ha / ')} ha (boleh diubah dalam Tetapan).</div>`, 12);
    }
    return '';
  }

  /* ---------------- Carta opsyen had tebangan (SVG) ---------------- */
  function cartaOpsyen(res, S) {
    const key = res.jadualKriteria; const o = res.options; if (!o.length) return '';
    const W = 760, H = 340, L = 56, B = 40, T = 16, R = 16;
    const maxX = Math.max(10, ...o.map(x => x.vol)) * 1.08, maxY = Math.max(S.kriteria.setaraMin * 1.3, ...o.map(x => x[key].t)) * 1.08;
    const X = v => L + v / maxX * (W - L - R), Y = v => H - B - v / maxY * (H - B - T);
    let g = '';
    for (let i = 0; i <= 5; i++) {
      const vx = maxX * i / 5, vy = maxY * i / 5;
      g += `<line x1="${X(vx)}" y1="${T}" x2="${X(vx)}" y2="${H - B}" stroke="#eee"/><text x="${X(vx)}" y="${H - B + 16}" text-anchor="middle">${vx.toFixed(0)}</text>`;
      g += `<line x1="${L}" y1="${Y(vy)}" x2="${W - R}" y2="${Y(vy)}" stroke="#eee"/><text x="${L - 6}" y="${Y(vy) + 4}" text-anchor="end">${vy.toFixed(0)}</text>`;
    }
    const ym = Y(S.kriteria.setaraMin);
    g += `<line x1="${L}" y1="${ym}" x2="${W - R}" y2="${ym}" stroke="#b3261e" stroke-dasharray="5 4"/><text x="${W - R}" y="${ym - 5}" text-anchor="end" style="fill:#b3261e">Minimum ${S.kriteria.setaraMin} pokok setara/ha</text>`;
    o.forEach(x => {
      const c = x.cadangan ? '#e0a800' : (x.lulus ? '#2e7d55' : '#b9c4be');
      g += `<circle cx="${X(x.vol)}" cy="${Y(x[key].t)}" r="${x.cadangan ? 8 : 5}" fill="${c}" stroke="#fff"><title>Damar +${x.ld} / Bukan damar +${x.lb}\nIsipadu bersih: ${f2(x.vol)} m³/ha\nSetara dirian tinggal: ${f2(x[key].t)} /ha\n${x.lulus ? 'Memenuhi kriteria' : x.sebab.join('\n')}</title></circle>`;
      if (x.cadangan) g += `<text x="${X(x.vol) + 10}" y="${Y(x[key].t) - 8}" style="font-weight:700">+${x.ld}/+${x.lb}</text>`;
    });
    g += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Isipadu bersih pengeluaran (m³/ha)</text>`;
    g += `<text transform="translate(14 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">Pokok setara dirian tinggal (/ha)</text>`;
    return `<svg class="carta" viewBox="0 0 ${W} ${H}">${g}</svg>`;
  }

  function generate(project, opts) {
    const ctx = E.context(project, opts);
    const pick = opts.jadual && opts.jadual.length ? opts.jadual : JADUAL.map(j => j.id);
    const need = n => pick.indexOf(n) >= 0;
    const stand = (need(1) || need(2) || need(3) || need(4)) ? E.computeStand(ctx) : null;
    const res = (need(3) || need(4)) ? E.computeCuttingOptions(ctx, stand) : null;
    let html = '';
    if (!ctx.nPlots) return { html: '<div class="kosong">Tiada data petak untuk diproses. Masukkan data atau import fail data lama dahulu.</div>', ctx };
    if (need(1)) html += jadualDirian(ctx, stand, opts, false);
    if (need(2)) html += jadualDirian(ctx, stand, opts, true);
    if (need(3)) html += jadualOpsyen(ctx, res, opts, false);
    if (need(4)) html += jadualOpsyen(ctx, res, opts, true);
    if (need(5)) html += jadual5(ctx, opts);
    if (need(6)) html += jadualBalak(ctx, opts, false);
    if (need(7)) html += jadualBalak(ctx, opts, true);
    [8, 9, 10, 11, 12].forEach(n => { if (need(n)) html += jadualBawah(ctx, opts, n); });
    return { html, ctx, stand, res };
  }

  // Eksport: CSV daripada jadual yang dipaparkan
  function tablesToCSV(container) {
    const out = [];
    container.querySelectorAll('.halaman').forEach(pg => {
      const j = pg.querySelector('.judul'); out.push('"' + (j ? j.textContent : '') + '"');
      pg.querySelectorAll('table.r').forEach(tbl => {
        const grid = [];
        tbl.querySelectorAll('tr').forEach((tr, ri) => {
          grid[ri] = grid[ri] || []; let ci = 0;
          tr.querySelectorAll('th,td').forEach(cell => {
            while (grid[ri][ci] !== undefined) ci++;
            const rs = +cell.rowSpan || 1, cs = +cell.colSpan || 1, v = cell.textContent.trim();
            for (let r = 0; r < rs; r++) for (let c = 0; c < cs; c++) { grid[ri + r] = grid[ri + r] || []; grid[ri + r][ci + c] = (r === 0 && c === 0) ? v : (r > 0 ? v : ''); }
            ci += cs;
          });
        });
        grid.forEach(row => out.push(row.map(v => /[",;\n]/.test(v || '') ? '"' + String(v).replace(/"/g, '""') + '"' : (v || '')).join(',')));
      });
      out.push('');
    });
    return '﻿' + out.join('\r\n');
  }
  function toExcelHTML(container, title) {
    const css = 'table{border-collapse:collapse}th,td{border:1px solid #999;padding:2px 5px;font-family:Calibri;font-size:11pt}th{background:#e2efe8}td.n{mso-number-format:"0.00";text-align:right}';
    let body = '';
    container.querySelectorAll('.halaman').forEach(pg => { body += pg.innerHTML + '<br><br>'; });
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
  }

  window.PrefReports = { JADUAL, generate, cartaOpsyen, tablesToCSV, toExcelHTML, jadualOpsyen };
})();
