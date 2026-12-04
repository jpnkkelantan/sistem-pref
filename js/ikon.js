/* SISTEM PRE-F 2026 - set ikon garisan (SVG). Warna mengikut warna teks (currentColor). */
(function () {
  'use strict';
  const P = {
    utama: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h4.5v-6h4v6h4.5V9"/>',
    kawasan: '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    data: '<path d="M12 21v-6.5"/><path d="M8.2 15h7.6a4.2 4.2 0 0 0 1.3-8.2 5.2 5.2 0 0 0-10.2.6A3.8 3.8 0 0 0 8.2 15z"/><path d="m12 17.5 2.5-2"/>',
    semakan: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 3h6v3H9z"/><path d="m8.8 13.2 2.4 2.4 4.2-4.6"/>',
    laporan: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 12.5h7M8.5 16.5h7M8.5 8.5h2.5"/>',
    sms: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    spesies: '<path d="M5 19.5C5 11 10.5 5 19.5 4.5 19 13.5 13 19 5 19.5z"/><path d="M5 19.5 13.5 11"/>',
    tetapan: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    alat: '<path d="M7.5 4v13M4 13.5 7.5 17l3.5-3.5M16.5 20V7M13 10.5 16.5 7l3.5 3.5"/>',
    bantuan: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 17.2h.01"/>',
    simpan: '<path d="M5.5 3.5h10.5l3.5 3.5v11.5a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"/><path d="M8 3.5v5h7v-5M8 20.5v-6h8v6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    cetak: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    jadual: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 4v16"/>',
    jana: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5V9H15"/>',
    kunci: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2H10l2 2h6.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    salin: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    padam: '<path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5a2 2 0 0 0 2 1.5h6a2 2 0 0 0 2-1.5L18 7M9 7V4.5h6V7"/>',
    importFail: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V16"/>',
    sunting: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01"/>',
    tanda: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    bukaKunci: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5"/><path d="M12 14.5v2.5"/>'
  };
  // Pulangkan tanda SVG bagi ikon. kelas tambahan pilihan.
  window.IKON = function (nama, kelas) {
    return `<svg class="ik ${kelas || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nama] || ''}</svg>`;
  };
  // Ilustrasi kecil berwarna (48x48) untuk kad langkah Aliran kerja di halaman Utama
  const W = {
    kawasan: '<path d="M5 12 17 7l14 5 12-5v29l-12 5-14-5-12 5z" fill="#efdca8"/><path d="M17 7l14 5v29l-14-5z" fill="#e2c98a"/><path d="M5 12 17 7v29L5 41z" fill="#f6e7bd"/>'
      + '<path d="M6 33c5-2 8 1 12-1s7-6 12-4 8 1 12-2" fill="none" stroke="#5aa9e6" stroke-width="2.4" stroke-linecap="round"/>'
      + '<circle cx="11" cy="20" r="3.6" fill="#4caf50"/><circle cx="14.5" cy="23" r="3" fill="#2e7d32"/><circle cx="38" cy="30.5" r="3" fill="#43a047"/>'
      + '<path d="M30 6.5c-4.6 0-8.2 3.5-8.2 8 0 5.8 8.2 13.5 8.2 13.5s8.2-7.7 8.2-13.5c0-4.5-3.6-8-8.2-8z" fill="#e5533d"/><circle cx="30" cy="14.4" r="3.1" fill="#fff"/>',
    data: '<rect x="8" y="7" width="27" height="36" rx="3.5" fill="#a0734d"/><rect x="11.5" y="11.5" width="20" height="28" rx="1.5" fill="#fff"/><rect x="16" y="4.5" width="11" height="6.5" rx="2" fill="#6b7a86"/>'
      + '<circle cx="17.5" cy="20" r="3.6" fill="#66bb6a"/><rect x="16.8" y="22" width="1.4" height="4" fill="#8d6e4f"/>'
      + '<path d="M23.5 18.5h5.5M23.5 22h5.5M14.5 29.5h14M14.5 33h10" stroke="#c7d3cc" stroke-width="1.8" stroke-linecap="round"/>'
      + '<g transform="rotate(40 36 30)"><rect x="33" y="14" width="6" height="22" rx="1" fill="#f6b93b"/><rect x="33" y="14" width="6" height="4" rx="1" fill="#f08a9b"/><rect x="33" y="17.2" width="6" height="1.6" fill="#b0bec5"/><path d="M33 36h6l-3 6z" fill="#f3d9b1"/><path d="M35 39.5h2l-1 2.5z" fill="#37474f"/></g>',
    semakan: '<rect x="6" y="5" width="25" height="33" rx="3" fill="#fff" stroke="#cdd9e5" stroke-width="1.5"/>'
      + '<circle cx="12" cy="13" r="2.8" fill="#43a047"/><path d="m10.7 13 1 1 1.8-2" stroke="#fff" stroke-width="1.2" fill="none"/>'
      + '<circle cx="12" cy="21" r="2.8" fill="#43a047"/><path d="m10.7 21 1 1 1.8-2" stroke="#fff" stroke-width="1.2" fill="none"/><circle cx="12" cy="29" r="2.8" fill="#f4b400"/>'
      + '<path d="M17.5 13h9M17.5 21h9M17.5 29h5" stroke="#c7d3cc" stroke-width="2" stroke-linecap="round"/><path d="m35.5 35.5 7 7" stroke="#24548a" stroke-width="5" stroke-linecap="round"/>'
      + '<circle cx="29.5" cy="29.5" r="9" fill="#d7ebff" fill-opacity=".85" stroke="#2f6db3" stroke-width="3.2"/><path d="M25 26.5a5.5 5.5 0 0 1 4-3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
    laporan: '<path d="M9 4h21l9 9v29a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#fff" stroke="#cfd8d3" stroke-width="1.5"/><path d="M30 4v7a2 2 0 0 0 2 2h7z" fill="#dfe9e3"/>'
      + '<rect x="12" y="9" width="12" height="3" rx="1.5" fill="#2e7d55"/><rect x="12" y="14.5" width="8" height="2" rx="1" fill="#c7d3cc"/>'
      + '<rect x="13" y="29" width="4.5" height="9" rx="1" fill="#a5d6a7"/><rect x="19.5" y="24" width="4.5" height="14" rx="1" fill="#43a047"/><rect x="26" y="19.5" width="4.5" height="18.5" rx="1" fill="#1f5f3f"/><rect x="32.5" y="26" width="4.5" height="12" rx="1" fill="#f4b400"/>'
      + '<path d="M11 38.5h28" stroke="#90a4ae" stroke-width="1.5"/>',
    rawatan: '<circle cx="36" cy="12" r="6" fill="#f6b93b"/><path d="M36 2.5v3M36 18.5v3M26.5 12h3M42.5 12h3M29.3 5.3l2.1 2.1M40.6 16.6l2.1 2.1M42.7 5.3l-2.1 2.1" stroke="#f6b93b" stroke-width="2" stroke-linecap="round"/>'
      + '<path d="M6 42c3-7 11-10 18-10s15 3 18 10z" fill="#8d6e4f"/><path d="M10 42c3-5 8-7 14-7s11 2 14 7z" fill="#a1887f"/><path d="M24 35V22" stroke="#2e7d32" stroke-width="2.6" stroke-linecap="round"/>'
      + '<path d="M24 26c-1-6-6-9-12-8 0 6 5 9.5 12 8z" fill="#66bb6a"/><path d="M24 23c1.5-6 6.5-8.5 12-7-.5 6-5.5 9-12 7z" fill="#2e7d32"/><path d="M14 30.5c-1 1.6-1 2.8 0 3.4 1 .6 2-.4 2-1.6 0-.8-1-1.8-2-1.8z" fill="#5aa9e6"/>',
    hadBatas: '<circle cx="16" cy="15" r="8" fill="#66bb6a"/><circle cx="27" cy="11" r="8.5" fill="#43a047"/><circle cx="33" cy="20" r="7.5" fill="#2e7d32"/><circle cx="21" cy="21" r="7.5" fill="#4caf50"/>'
      + '<path d="M21 26h6l1.5 17h-9z" fill="#8d6e4f"/><path d="M23 27v14" stroke="#6d4c41" stroke-width="1.2"/><path d="M18.6 33.5c3.5 1.6 7.3 1.6 10.8 0v4c-3.5 1.6-7.3 1.6-10.8 0z" fill="#f6b93b"/>'
      + '<path d="M21 35.6v1.6M23.5 36v2M26 36v1.6M28.5 35.4v1.4" stroke="#7a5200" stroke-width="1"/><path d="M29.4 35.5c3 .4 5.6 1.8 8 4.5" stroke="#f6b93b" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '<path d="M6 43h36" stroke="#8d6e4f" stroke-width="2.4" stroke-linecap="round"/>'
  };
  window.IKON_WARNA = function (nama) {
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${W[nama] || ''}</svg>`;
  };
  // Isi semua elemen bertanda data-ikon dalam HTML
  document.querySelectorAll('[data-ikon]').forEach(el => { el.innerHTML = window.IKON(el.dataset.ikon); });
})();
