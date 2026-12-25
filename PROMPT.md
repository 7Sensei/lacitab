# Tugas: buat add-on Firefox "LaciTab"

Halaman tab baru berisi pintasan yang bisa digrupkan dan dimasukkan ke folder
seperti di Android (referensi perilaku: iTab, jangan tiru aset atau kodenya).
Bawaan Firefox hanya menampilkan 4 baris pintasan. Add-on ini tanpa batas.

## Sebelum menulis kode
1. Baca `DESIGN.md`.
2. Pakai skill antislop, antislop-ui, antislop-human, antislop-copywriting,
   antislop-code (mode: during) dan material-3.
3. Skill material-3 mengutamakan Compose. Di proyek ini ambil token dan aturannya
   saja, terapkan dengan CSS custom properties. Jangan pakai @material/web.
4. Tulis rencana singkat di `PLAN.md`.

## Batasan teknis
- Firefox desktop, Manifest V3, HTML + CSS + JavaScript (ES modules) tanpa build step.
- Tanpa CDN, kode remote, analytics, server, login, atau layanan favicon pihak ketiga.
- Data pengguna tidak boleh masuk `innerHTML`. URL hanya http dan https.
- Pakai namespace `browser.*`. Cek API di MDN, jangan menebak dari dokumentasi Chrome.
- Jangan mengandalkan autofocus: di tab baru, fokus ada di address bar.

## Manifest
- `chrome_url_overrides.newtab`: `newtab.html`.
- Jika didukung Firefox, pasang juga sebagai homepage lewat `chrome_settings_overrides`.
- `permissions`: `storage`, `topSites`, `search`.
- `optional_permissions`: `bookmarks`.
- `browser_specific_settings.gecko`: `id` "lacitab@ganti-nama.local",
  `strict_min_version` "140.0",
  `data_collection_permissions: { "required": ["none"] }`.

## Struktur
    extension/
      manifest.json
      newtab.html
      css/    tokens.css, app.css
      js/     main.js, store.js, grid.js, drag.js, folder.js, import.js
      icons/

## Data (`browser.storage.local`)
    { version: 1, activeGroupId, groups: [ { id, name, items: [] } ] }
    link:   { type: "link", id, title, url, icon? }
    folder: { type: "folder", id, title, items: [link] }
Folder tidak boleh berisi folder. Simpan setelah setiap perubahan.

## Perilaku
- Seret ke sela ikon: urutkan ulang.
- Seret ke tengah ikon lain dan tahan sekitar 300ms: tampilkan pratinjau, lepas menjadi folder.
- Seret ke folder: masuk folder. Seret keluar dialog folder: kembali ke grid.
- Folder tinggal 1 item: otomatis bubar. Nama folder bisa diubah langsung.
- Seret ke chip grup: pindah grup. Grup bisa ditambah, diganti nama, dihapus.
- Klik kanan atau tombol menu: ubah, hapus, pindahkan ke folder atau grup
  (semua aksi seret harus punya jalan lewat keyboard).
- Hapus selalu bisa diurungkan lewat snackbar.
- Kotak cari memakai `browser.search` (mesin pencari default pengguna).

## Ikon
Urutan: ikon unggahan pengguna (perkecil ke 128px), favicon dari impor,
`<origin>/favicon.ico`, lalu huruf awal.

## Impor dan cadangan
- Impor pintasan Firefox:
  `browser.topSites.get({ newtab: true, includeFavicon: true, limit: 100 })`.
  `limit` wajib diisi karena bawaannya hanya 12. Beri pesan jelas jika hasil kosong.
- Impor bookmark: minta izin `bookmarks` langsung di handler klik.
- Ekspor dan impor JSON, divalidasi dulu sebelum menimpa data.

## Tahapan
Kerjakan satu tahap, jalankan `npx web-ext lint -s extension`, perbaiki, lalu
BERHENTI dan beri tahu saya cara mengetesnya (`npx web-ext run -s extension`).

1. Manifest, grid, tambah/ubah/hapus, penyimpanan, tema terang dan gelap.
2. Drag and drop dan folder.
3. Grup, impor, ekspor, pencarian.
4. Jalankan `/material-3 audit` dan Delivery Gate antislop, perbaiki temuan,
   `npx web-ext build -s extension`, dan tulis README berisi cara memasang permanen
   (`web-ext sign --channel=unlisted`). Jangan simpan API key di repo.

## Selesai jika
- [ ] 100 pintasan tampil rapi dan bisa digulir.
- [ ] Folder bisa dibuat, diisi, dikosongkan, dan tetap ada setelah Firefox dibuka ulang.
- [ ] Semua aksi bisa dilakukan tanpa mouse.
- [ ] Ekspor, hapus data, lalu impor mengembalikan susunan yang sama.
- [ ] `web-ext lint` tanpa error.

Jangan menulis "sudah dites" untuk hal yang belum benar-benar dijalankan.

## Di luar versi 1
Widget, wallpaper, sinkronisasi, akun, versi Android.
