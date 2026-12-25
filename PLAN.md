# Rencana Implementasi LaciTab

Halaman tab baru Firefox desktop (Manifest V3, tanpa build step, tanpa koneksi remote/CDN/layanan favicon pihak ketiga).

## Tahapan

1. **Tahap 1 (aktif): Dasar add-on & CRUD pintasan**
   - `extension/manifest.json`: MV3, `chrome_url_overrides.newtab`, `chrome_settings_overrides.homepage`, izin `storage`, `topSites`, `search`, izin opsional `bookmarks`, `browser_specific_settings.gecko` (`strict_min_version` `140.0`, `data_collection_permissions.required: ["none"]`).
   - `extension/css/tokens.css`: token warna MD3 terang dan gelap dari seed `#006874` (mengikuti `prefers-color-scheme`), tipografi (`system-ui, Roboto, sans-serif`), bentuk, elevasi tonal, jarak kelipatan `8px`, dan gerak.
   - `extension/css/app.css`: layout terpusat maks. `1040px`, grid responsif hingga `360px`, semua komponen hanya memakai token CSS tanpa warna hex lepas.
   - `extension/newtab.html`: semantik HTML lengkap, tanpa `autofocus`, tanpa elemen mati/placebo dari tahap berikutnya.
   - `extension/js/store.js`: skema data v1 (`activeGroupId`, `groups`, `items`), validasi URL `http`/`https`, operasi tambah/ubah/hapus/urungkan, perkecil ikon unggahan ke maks. `128px`, simpan ke `browser.storage.local` setiap perubahan.
   - `extension/js/grid.js`: render grid tanpa `innerHTML`, urutan ikon (unggahan pengguna -> `<origin>/favicon.ico` -> huruf awal), status kosong/memuat/error, menu aksi per pintasan (klik kanan, tombol menu, keyboard), dialog tambah/ubah, snackbar urungkan hapus.
   - `extension/js/main.js`: inisialisasi halaman, sambungan state ke UI.
   - `extension/icons/lacitab.svg`: ikon geometris awal bertema laci 2x2 warna teal `#006874` (bisa diganti sesuai preferensi).

2. **Tahap 2: Drag and drop dan folder**
   - `extension/js/drag.js`: seret antar sela ikon untuk urutkan ulang, tahan sekitar 300ms di atas ikon lain untuk pratinjau lalu buat folder, seret ke folder, seret keluar dialog folder.
   - `extension/js/folder.js`: dialog folder (maks. kedalaman 1, tidak boleh folder di dalam folder), ubah nama folder langsung, bubar otomatis saat tersisa 1 item, aksi pindah lewat keyboard/menu.

3. **Tahap 3: Grup, impor, ekspor, dan pencarian**
   - Chip grup (tambah, ganti nama, hapus, pindah item via seret maupun menu keyboard).
   - `extension/js/import.js`: impor pintasan Firefox (`topSites.get` dengan `limit: 100`), impor bookmark (izin opsional langsung di handler klik), ekspor/impor JSON tervalidasi.
   - Kotak cari terhubung ke `browser.search`.

4. **Tahap 4: Audit dan paket rilis**
   - Jalankan audit `/material-3 audit` dan Delivery Gate antislop, perbaiki temuan.
   - Jalankan `npx web-ext build -s extension`.
   - Tulis `README.md` berisi cara pemasangan permanen (`web-ext sign --channel=unlisted`) tanpa menyimpan API key di repo.

## Arah Desain (Design Read & R-31)

Reading this as: halaman tab baru berbasis laci aplikasi untuk pengguna Firefox desktop, dengan bahasa visual Material Design 3 yang tenang dan berpusat pada ikon situs (seed teal `#006874`), dial ENERGY 1 / RHYTHM 1 / MOTION 1.

- **Warna**: seed `#006874` dari `DESIGN.md` menghasilkan skema terang dan gelap netral bernuansa teal sejuk sehingga ikon warna-warni dari berbagai situs tetap menonjol.
- **Tata letak**: grid seragam terpusat maks. `1040px` (`96px` sel, `64px` ubin) agar 100+ pintasan mudah dipindai dan digulir, tetap rapi di jendela sempit `360px`.
- **Tipografi**: `system-ui, Roboto, sans-serif` dengan skala MD3 tanpa unduhan font eksternal; label ikon `label-medium` 1 baris dengan elipsis.
- **Bentuk**: radius `16px` untuk ubin ikon, `28px` untuk dialog, `full` untuk tombol dan snackbar/kontrol aksi sesuai `DESIGN.md`.
- **Elevasi & bayangan**: permukaan tonal MD3 (`surface` vs `surface-container-*`) jadi pembeda utama; bayangan halus hanya pada dialog, menu konteks, dan snackbar yang melayang di atas grid.
- **Gerak**: hanya respons aksi pengguna (`~150-200ms`), tanpa animasi masuk saat tab baru dibuka, dan berhenti saat `prefers-reduced-motion: reduce`.
- **Ikon UI**: ikon SVG geometris inline minimal (tambah, menu tiga titik, ubah, hapus, tutup, tautan/galeri) tanpa set ikon generik atau emoji.
