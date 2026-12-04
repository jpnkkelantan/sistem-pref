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
  // Isi semua elemen bertanda data-ikon dalam HTML
  document.querySelectorAll('[data-ikon]').forEach(el => { el.innerHTML = window.IKON(el.dataset.ikon); });
})();
