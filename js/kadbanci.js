/* ==========================================================================
   SISTEM PRE-F - Import Kad Inventori Pre-F (Excel .xlsx, Lampiran 4)
   Membaca kad banci yang ditaip dalam Excel dan menukarnya kepada petak & pokok.
   Tanpa pustaka luar: fail .xlsx dibuka dengan DecompressionStream (Edge/Chrome).
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------- Pembaca ZIP ---------------------------- */
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Fail bukan format .xlsx yang sah.');
    const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + elen + clen;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = u8.subarray(start, start + csize);
      files[name] = { method, data };
    }
    const read = async name => {
      const f = files[name]; if (!f) return null;
      if (f.method === 0) return dec.decode(f.data);
      if (typeof DecompressionStream === 'undefined') throw new Error('Pelayar ini tidak menyokong pembacaan .xlsx. Gunakan Microsoft Edge atau Google Chrome terkini.');
      const ds = new DecompressionStream('deflate-raw');
      const out = await new Response(new Blob([f.data]).stream().pipeThrough(ds)).arrayBuffer();
      return dec.decode(out);
    };
    return { names: Object.keys(files), read };
  }

  /* ---------------------------- Pembaca XLSX --------------------------- */
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const kids = (el, tag) => Array.from(el.getElementsByTagNameNS('*', tag));
  function cellText(c, shared) {
    const t = c.getAttribute('t');
    if (t === 'inlineStr') return kids(c, 't').map(x => x.textContent).join('');
    const v = kids(c, 'v')[0]; if (!v) return '';
    if (t === 's') return shared[+v.textContent] || '';
    if (t === 'b') return v.textContent === '1' ? 'TRUE' : 'FALSE';
    const s = v.textContent;
    if (/^-?\d+\.\d{6,}$/.test(s)) return String(Math.round(parseFloat(s) * 1e6) / 1e6); // 0.80000000001 -> 0.8
    return s;
  }
  async function readXlsx(buf) {
    const z = await unzip(buf);
    const sst = await z.read('xl/sharedStrings.xml');
    const shared = sst ? kids(xml(sst), 'si').map(si => kids(si, 't').map(t => t.textContent).join('')) : [];
    const wb = xml(await z.read('xl/workbook.xml'));
    const rels = xml(await z.read('xl/_rels/workbook.xml.rels'));
    const target = {}; kids(rels, 'Relationship').forEach(r => target[r.getAttribute('Id')] = r.getAttribute('Target'));
    const sheets = [];
    for (const s of kids(wb, 'sheet')) {
      const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let path = (target[rid] || '').replace(/^\//, ''); if (!path.startsWith('xl/')) path = 'xl/' + path;
      const txt = await z.read(path); if (!txt) continue;
      const cells = {};
      kids(xml(txt), 'c').forEach(c => { const v = cellText(c, shared); if (v !== '') cells[c.getAttribute('r')] = v; });
      sheets.push({ name: s.getAttribute('name'), cells });
    }
    return sheets;
  }

  /* ------------------------ Tafsiran kad banci ------------------------- */
  const KOSONG = /^[\s.\-–—_]*$/; // '.', '-' dan ruang dianggap kosong (pemegang tempat dalam templat)
  const bersih = v => (v === undefined || v === null || KOSONG.test(String(v))) ? '' : String(v).trim();
  // Kumpulan digit (cth. kod spesies B,C,D,E). Jika setiap sel mengandungi nilai penuh yang sama ('01','01'), ambil sekali.
  function digit(cells, cols, row, lebar) {
    const v = cols.map(c => bersih(cells[c + row])).filter(Boolean);
    if (!v.length) return '';
    let s = (v.length > 1 && v.every(x => x === v[0]) && v[0].length > 1) ? v[0] : v.join('');
    s = s.replace(/\s+/g, '');
    if (lebar && s.length > lebar) s = s.slice(-lebar);
    return s;
  }
  const nombor = s => { const n = parseInt(String(s).replace(/\D/g, ''), 10); return isFinite(n) ? n : 0; };
  function diameter(cells, cols, row) {
    const s = cols.map(c => bersih(cells[c + row])).filter(Boolean).join('').replace(/\.+$/, '');
    if (!s) return 0;
    const n = parseFloat(s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'));
    return isFinite(n) ? Math.round(n * 10) / 10 : 0;
  }
  const teks = (cells, ref) => bersih(cells[ref]);
  const lepasKolon = s => String(s || '').replace(/^[^:]*:\s*/, '').trim();
  function cari(cells, re) { // pulangkan senarai {col,row} sel yang sepadan
    const out = [];
    for (const ref in cells) if (re.test(cells[ref])) { const m = ref.match(/^([A-Z]+)(\d+)$/); out.push({ col: m[1], row: +m[2] }); }
    return out.sort((a, b) => a.row - b.row);
  }
  function tarikhISO(s) {
    s = String(s || '').trim(); if (!s) return '';
    if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + (+s) * 864e5); return d.toISOString().slice(0, 10); }
    const m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
    if (!m) return '';
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }

  // Satu kad dalam satu lembaran (sokong beberapa kad disusun menegak dalam lembaran yang sama)
  function bacaKad(cells, namaFail, namaLembaran) {
    const kad = [];
    const anchorA = cari(cells, /^\s*\(A\)\s*MAKLUMAT\s+AM/i);
    const anchorB = cari(cells, /^\s*\(B\)\s*MAKLUMAT\s+POKOK/i);
    const anchorC = cari(cells, /SUB[\s-]*PETAK\s*B\b/i);
    anchorA.forEach((a, idx) => {
      const rA = a.row + 4;                                        // baris data maklumat am
      const bRow = (anchorB.find(b => b.row > a.row) || {}).row;  // tajuk (B)
      const cRow = (anchorC.find(c => c.row > (bRow || a.row)) || {}).row;
      const nextA = anchorA[idx + 1] ? anchorA[idx + 1].row : Infinity;
      const amaran = [];
      const sumber = `${namaFail}${namaLembaran ? ' / ' + namaLembaran : ''}${anchorA.length > 1 ? ' (kad ' + (idx + 1) + ')' : ''}`;
      const D = (cols, w) => digit(cells, cols, rA, w);
      const pl = {
        g: nombor(D(['I', 'J'], 2)), p: nombor(D(['K', 'L'], 2)),
        kod: (D(['A'], 1) + D(['B', 'C'], 2).padStart(2, '0') + D(['D', 'E'], 2).padStart(2, '0') + D(['F', 'G', 'H'], 3).padStart(3, '0')),
        info: [['M', 'N'], ['O', 'P'], ['Q', 'R'], ['S', 'T'], ['U'], ['V'], ['W', 'X'], ['Y'], ['Z']].map(c => D(c, c.length).padStart(c.length, ' ')).join(''),
        bertam: nombor(D(['AA', 'AB'], 2)), palma: nombor(D(['AC', 'AD'], 2)), resam: nombor(D(['AE'], 1)),
        rotan: [['AF', 'AG'], ['AH', 'AI'], ['AJ', 'AK'], ['AL', 'AM'], ['AN', 'AO'], ['AP', 'AQ'], ['AR', 'AS']].map(c => nombor(D(c, 2))),
        buluh: [['AT', 'AU'], ['AV', 'AW'], ['AX', 'AY']].map(c => nombor(D(c, 2))),
        abList: [], pokok: [], nota: '', sumber
      };
      if (!pl.g || !pl.p) amaran.push(`${sumber}: nombor garisan/petak tidak lengkap (garisan ${pl.g || '-'}, petak ${pl.p || '-'}).`);
      const komp = nombor(D(['F', 'G', 'H'], 3));
      const pokok = (slot, row, def) => {
        const sp = nombor(digit(cells, def.kod, row, 4)), d = diameter(cells, def.d, row), nama = teks(cells, def.nama + row);
        const t = { sp, d, balak: def.balak ? nombor(teks(cells, def.balak + row)) : 0, kual: def.kual ? nombor(teks(cells, def.kual + row)) : 0,
          pd: def.pd ? nombor(digit(cells, def.pd, row, 2)) : 0, pk: def.pk ? nombor(teks(cells, def.pk + row)) : 0,
          sb: def.sb ? nombor(teks(cells, def.sb + row)) : 0, slot };
        if (!sp && !d && !t.balak && !t.kual && !t.pd && !t.sb) { if (nama) amaran.push(`${sumber} baris ${row}: nama "${nama}" tanpa kod & diameter - diabaikan.`); return; }
        if (!sp) amaran.push(`${sumber} baris ${row}: kod spesies kosong${nama ? ` (nama: ${nama})` : ''}.`);
        if (nama) t.nama = nama;
        pl.pokok.push(t);
      };
      const huruf = r => /^[A-Z]$/.test(teks(cells, 'A' + r));
      // Bahagian (B): petak utama >45, 30-45, sub-petak A 15-30
      if (bRow) for (let r = bRow + 4; r < (cRow || nextA) && huruf(r); r++) {
        pokok(1, r, { kod: ['B', 'C', 'D', 'E'], nama: 'F', d: ['J', 'K', 'L', 'M'], balak: 'N', kual: 'O', pd: ['P', 'Q'], pk: 'R' });
        pokok(2, r, { kod: ['S', 'T', 'U', 'V'], nama: 'W', d: ['AB', 'AC', 'AD'], balak: 'AE', kual: 'AF', pd: ['AG', 'AH'], pk: 'AI' });
        pokok(3, r, { kod: ['AJ', 'AK', 'AL', 'AM'], nama: 'AN', d: ['AS', 'AT', 'AU'], sb: 'AV', pd: ['AW', 'AX'], pk: 'AY' });
      }
      // Bahagian kedua: sub-petak B, petak ketiga 5-15, anak benih
      if (cRow) for (let r = cRow + 3; r < nextA && huruf(r); r++) {
        pokok(4, r, { kod: ['B', 'C', 'D', 'E'], nama: 'F', d: ['L', 'M', 'N'], sb: 'O', pd: ['P', 'Q'], pk: 'R' });
        pokok(5, r, { kod: ['S', 'T', 'U', 'V'], nama: 'W', d: ['AF', 'AG', 'AH'], sb: 'AI' });
        const sp = nombor(digit(cells, ['AJ', 'AK', 'AL', 'AM'], r, 4)), a = nombor(digit(cells, ['AV', 'AW'], r, 2)), b = nombor(digit(cells, ['AX', 'AY'], r, 2));
        const nama = teks(cells, 'AN' + r);
        if (sp || a || b) { pl.abList.push(nama ? { sp, a, b, nama } : { sp, a, b }); if (!sp) amaran.push(`${sumber} baris ${r}: anak benih tanpa kod spesies${nama ? ` (nama: ${nama})` : ''}.`); }
      }
      // Maklumat pengisi kad (di atas bahagian A)
      const ketua = cari(cells, /KETUA\s+PASUKAN/i).filter(x => x.row < a.row && x.row > a.row - 6)[0];
      const tarikh = cari(cells, /^\s*TARIKH/i).filter(x => x.row < a.row && x.row > a.row - 6)[0];
      kad.push({ plot: pl, amaran, komp, ketuaPasukan: ketua ? lepasKolon(cells[ketua.col + ketua.row]) : '',
        tarikh: tarikh ? tarikhISO(lepasKolon(cells[tarikh.col + tarikh.row])) : '' });
    });
    return kad;
  }

  /* ------------- Kad Inventori Hutan Selepas Tebangan (Post-F) ------------- */
  // Susun atur templat templat/Kad_Inventori_Post-F.xlsx (dijana oleh skrip gen_kad_postf.js):
  // kotak maklumat petak n (1-26) berada di lajur ke-2n pada baris (TAHUN + 2); pokok bermula 7 baris
  // selepas TAHUN (13 baris A-M), petak ketiga/anak benih 23 baris selepas TAHUN.
  const kolum = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const jl = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => kolum(a + i)); // julat lajur (nombor) -> nama lajur
  // Diameter dalam beberapa kotak: kotak terakhir ialah perpuluhan (0-4-5-6 = 45.6). Nilai penuh dalam satu kotak dibaca terus.
  function diameterPF(cells, cols, row) {
    const v = cols.map(c => bersih(cells[c + row]));
    const isi = v.filter(Boolean);
    if (!isi.length) return 0;
    let n;
    if (isi.length === 1) n = parseFloat(isi[0].replace(/,/g, '.').replace(/[^\d.]/g, ''));
    else { const ent = v.slice(0, -1).join('').replace(/\D/g, ''), dec = v[v.length - 1].replace(/\D/g, '').slice(0, 1); n = parseFloat((ent || '0') + '.' + (dec || '0')); }
    return isFinite(n) ? Math.round(n * 10) / 10 : 0;
  }
  const PF_SEKSYEN = [
    { kod: jl(2, 5), nama: 'F', d: jl(10, 13), lain: jl(14, 19), min: 45, max: Infinity, label: '>45 cm (ruangan 27-40)' },
    { kod: jl(20, 23), nama: 'X', d: jl(28, 30), lain: jl(31, 36), min: 30, max: 45, label: '>30-45 cm (ruangan 41-53)' },
    { kod: jl(37, 40), nama: 'AO', d: jl(45, 47), lain: jl(48, 53), min: 15, max: 30, label: '>15-30 cm (ruangan 54-66)' }];
  function bacaKadPF(cells, namaFail, namaLembaran) {
    const kad = [];
    const anchor = cari(cells, /^\s*TAHUN\s*$/i).filter(x => x.col === 'B');
    anchor.forEach((a, idx) => {
      const rH = a.row + 2, nextA = anchor[idx + 1] ? anchor[idx + 1].row : Infinity, amaran = [];
      const sumber = `${namaFail}${namaLembaran ? ' / ' + namaLembaran : ''}${anchor.length > 1 ? ' (kad ' + (idx + 1) + ')' : ''}`;
      const K = (...kotak) => digit(cells, kotak.map(n => kolum(2 * n)), rH, kotak.length); // kotak 1-26
      const pl = {
        g: nombor(K(9, 10)), p: nombor(K(11, 12)),
        kod: K(1) + K(2, 3).padStart(2, '0') + K(4, 5).padStart(2, '0') + K(6, 7, 8).padStart(3, '0'),
        info: [[13, 14], [15], [16], [17, 18], [19], [20]].map(k => K(...k).padStart(k.length, ' ')).join(''),
        bertam: nombor(K(21)), bulr: nombor(K(22)), palma: nombor(K(23)), resam: nombor(K(24)), halia: nombor(K(25)), pisang: nombor(K(26)),
        abList: [], pokok: [], nota: '', sumber
      };
      if (!pl.g || !pl.p) amaran.push(`${sumber}: nombor garisan/petak tidak lengkap (garisan ${pl.g || '-'}, petak ${pl.p || '-'}).`);
      const komp = nombor(K(6, 7, 8));
      const huruf = r => /^[A-Z]$/.test(teks(cells, 'A' + r));
      const semakKelas = (d, min, max, label, r) => { if (d && !(d > min && d <= max)) amaran.push(`${sumber} baris ${r}: diameter ${d} cm tidak dalam kelas ${label}.`); };
      // Pokok >45, >30-45, >15-30 cm
      for (let r = a.row + 7; r < Math.min(a.row + 20, nextA) && huruf(r); r++) {
        PF_SEKSYEN.forEach(s => {
          const sp = nombor(digit(cells, s.kod, r, 4)), d = diameterPF(cells, s.d, r), nama = teks(cells, s.nama + r);
          const [balak, kual, st, sl, un, pj] = s.lain.map(c => nombor(teks(cells, c + r)));
          if (!sp && !d && !balak && !kual && !st && !sl && !un && !pj) { if (nama) amaran.push(`${sumber} baris ${r}: nama "${nama}" tanpa kod & diameter - diabaikan.`); return; }
          if (!sp) amaran.push(`${sumber} baris ${r}: kod spesies kosong${nama ? ` (nama: ${nama})` : ''}.`);
          semakKelas(d, s.min, s.max, s.label, r);
          const t = { sp, d, balak, kual, st, sl, un, pj, sb: 0 }; if (nama) t.nama = nama;
          pl.pokok.push(t);
        });
      }
      // Petak ketiga >5-15 cm dan anak pokok / anak benih
      for (let r = a.row + 23; r < Math.min(a.row + 36, nextA) && huruf(r); r++) {
        const sp = nombor(digit(cells, jl(2, 5), r, 4)), d = diameterPF(cells, jl(15, 17), r), sb = nombor(teks(cells, 'R' + r)), nama = teks(cells, 'F' + r);
        if (sp || d || sb) {
          if (!sp) amaran.push(`${sumber} baris ${r}: kod spesies kosong${nama ? ` (nama: ${nama})` : ''}.`);
          semakKelas(d, 5, 15, '>5-15 cm (ruangan 67-74)', r);
          const t = { sp, d, balak: 0, kual: 0, st: 0, sl: 0, un: 0, pj: 0, sb }; if (nama) t.nama = nama;
          pl.pokok.push(t);
        } else if (nama) amaran.push(`${sumber} baris ${r}: nama "${nama}" tanpa kod & diameter - diabaikan.`);
        const spA = nombor(digit(cells, jl(19, 22), r, 4)), nA = nombor(digit(cells, ['AF', 'AG'], r, 2)), nB = nombor(digit(cells, ['AH', 'AI'], r, 2)), namaA = teks(cells, 'W' + r);
        if (spA || nA || nB) { pl.abList.push(namaA ? { sp: spA, a: nA, b: nB, nama: namaA } : { sp: spA, a: nA, b: nB }); if (!spA) amaran.push(`${sumber} baris ${r}: anak pokok/benih tanpa kod spesies${namaA ? ` (nama: ${namaA})` : ''}.`); }
      }
      const isian = n => lepasKolon(teks(cells, kolum(n) + (a.row - 4)) || '');
      kad.push({ plot: pl, amaran, komp, ketuaPasukan: teks(cells, kolum(32) + (a.row - 4)), tarikh: tarikhISO(isian(44)), postf: true });
    });
    return kad;
  }

  async function bacaFail(file, jenis) {
    const sheets = await readXlsx(await file.arrayBuffer());
    const kad = [], baca = jenis === 'postf' ? bacaKadPF : bacaKad;
    sheets.forEach(s => baca(s.cells, file.name, sheets.length > 1 ? s.name : '').forEach(k => kad.push(k)));
    return kad;
  }

  // Gabung kad: kad dengan garisan & petak yang sama (cth. kad sambungan) digabungkan ke petak yang sama
  function gabung(senaraiKad) {
    const peta = new Map(), plots = [], amaran = [];
    senaraiKad.forEach(k => {
      amaran.push(...k.amaran);
      const key = k.plot.g + '/' + k.plot.p;
      if (!peta.has(key)) { peta.set(key, k.plot); plots.push(k.plot); return; }
      const p = peta.get(key);
      p.pokok.push(...k.plot.pokok); p.abList.push(...k.plot.abList);
      // Post-F: kad sambungan mengulang maklumat petak, jadi ambil nilai terbesar (bukan dijumlah)
      if (k.postf) { ['bertam', 'bulr', 'palma', 'resam', 'halia', 'pisang'].forEach(f => p[f] = Math.max(p[f] || 0, k.plot[f] || 0)); return; }
      p.bertam += k.plot.bertam; p.palma += k.plot.palma; p.resam = Math.max(p.resam, k.plot.resam);
      k.plot.rotan.forEach((v, i) => p.rotan[i] += v); k.plot.buluh.forEach((v, i) => p.buluh[i] += v);
    });
    plots.sort((a, b) => a.g - b.g || a.p - b.p);
    plots.forEach(p => { delete p.sumber; });
    const k0 = senaraiKad[0] || {};
    return { plots, amaran, kad: senaraiKad.length, ketuaPasukan: k0.ketuaPasukan || '', tarikh: k0.tarikh || '', komp: k0.komp || 0 };
  }

  window.PrefKadBanci = { readXlsx, bacaKad, bacaFail, gabung };
})();
