# LaciTab

Halaman tab baru Firefox desktop dengan pintasan tanpa batas baris, folder, dan grup. Semua data disimpan lokal di `browser.storage.local` tanpa server, CDN, analytics, atau layanan favicon pihak ketiga.

## Fitur

- Grid pintasan tanpa batas baris dengan token Material Design 3 dan tema terang/gelap.
- Menu **Tampilan**:
  - Mode: **Otomatis** (ikut sistem), **Terang**, atau **Gelap**.
  - 6 pilihan warna MD3 (masing-masing terang dan gelap): **Teal** (bawaan), **Ungu**, **Biru**, **Hijau**, **Merah muda**, dan **Oranye**.
  - Tata letak: **Melayang** (bawaan), **Penuh**, atau **Setengah** (panel `surface` sudut atas `28px`, ikon digulir di dalam panel termasuk auto-scroll saat menyeret ke tepi).
  - Latar belakang: warna polos tema atau gambar dari komputer pengguna (diperkecil ke lebar maks. `2560px`, disimpan di key storage terpisah dari pintasan), tombol **Hapus latar**, serta slider **Redup** (bawaan `30%`) dan **Blur** (bawaan `0px`). Label ikon di mode Melayang tetap terbaca di atas foto terang maupun gelap.
  - Tanpa kedip tema/tata letak saat tab baru dibuka berkat skrip sinkron lokal `js/theme-boot.js`.
- Tambah, ubah, dan hapus pintasan (dengan tombol **Urungkan** lewat snackbar).
- Urutan ikon: unggahan pengguna (diperkecil otomatis ke maks. `128px` PNG), favicon hasil impor, `<origin>/favicon.ico`, lalu huruf awal.
- Drag and drop: geser ke sela ikon untuk mengurutkan ulang, tahan di tengah ikon lain (~`300ms`) untuk membuat folder, geser ke folder untuk memasukkan, geser keluar dialog folder untuk mengembalikan ke grid, dan geser ke chip grup untuk pindah grup.
- Semua aksi bisa dijalankan lewat keyboard melalui menu pintasan/folder, chip grup, dan menu lainnya.
- Folder tidak bisa berisi folder lain dan otomatis bubar saat tinggal 1 item. Nama folder bisa diubah langsung di dialog folder.
- Kotak cari ganda: menampilkan maks. 6 pintasan yang cocok (nama atau URL) dari seluruh grup dan folder lengkap dengan lokasinya (`ArrowUp`/`ArrowDown` memilih, `Enter` membuka, `Escape` menutup). Tanpa pilihan aktif, `Enter` mencari di web memakai mesin pencari default Firefox (`browser.search`).
- Animasi bergaya iOS (tampilan tetap Material 3): folder membesar/mengecil dari posisi ubin asalnya, dialog/menu/snackbar skala `0.92` + fade dengan kurva pegas `linear(...)` saat masuk dan tanpa pantulan saat keluar (termasuk `Escape`), ikon mengecil saat ditekan, dan geser FLIP setelah urutan berubah. Otomatis nonaktif jika `prefers-reduced-motion: reduce`.
- Impor pintasan Firefox (`browser.topSites.get` dengan `limit: 100`), impor bookmark (izin opsional `bookmarks` diminta saat tombol diklik), serta ekspor dan impor cadangan JSON tervalidasi. Ekspor menyertakan pengaturan tampilan (tanpa file gambar latar); cadangan JSON lama tetap bisa diimpor.

## Menjalankan untuk pengembangan

Prasyarat: Node.js dan Firefox desktop (minimal versi 140).

```powershell
npm run dev
```

Perintah tersebut menjalankan `web-ext run` dengan profil tetap `.ff-profile` serta pref `extensions.webextensions.keepStorageOnUninstall=true` dan `extensions.webextensions.keepUuidOnUninstall=true` agar data tetap ada selama pengembangan.

Perintah lain yang tersedia:

```powershell
# Validasi manifest dan kode add-on
npm run lint

# Buat paket .zip (belum ditandatangani) di folder web-ext-artifacts/
npx web-ext build -s extension --overwrite-dest
```

## Pemasangan permanen di Firefox (Windows PowerShell)

Firefox hanya mengizinkan pemasangan permanen untuk add-on yang sudah ditandatangani Mozilla. Untuk pemakaian pribadi tanpa dipublikasikan di toko, gunakan kanal `unlisted` lewat `web-ext sign`.

### 1. Cek ID add-on di `manifest.json`

`browser_specific_settings.gecko.id` pada `extension/manifest.json` sudah diatur ke `"lacitab@7Sensei"`. Jaga ID ini tetap sama untuk rilis berikutnya agar data di `browser.storage.local` tetap terhubung. (Jika ingin membuat salinan terpisah untuk orang lain, ganti ke ID unik lain.)

### 2. Buat akun di addons.mozilla.org

1. Buka https://addons.mozilla.org/ dan klik **Register** / **Log in** untuk membuat akun Firefox (Mozilla Account).
2. Verifikasi alamat email yang didaftarkan.

### 3. Buat API key di Developer Hub

1. Buka https://addons.mozilla.org/developers/addon/api/key/ setelah masuk ke akun Anda.
2. Setujui perjanjian pengembang add-on Firefox jika diminta.
3. Klik **Generate new credentials**.
4. Salin dua nilai yang muncul: **JWT issuer** (dipakai sebagai API key) dan **JWT secret** (dipakai sebagai API secret). Mozilla hanya menampilkan secret sekali saat dibuat; jika hilang, buat kredensial baru.

Jangan pernah menempelkan, meng-commit, atau menyimpan JWT issuer maupun JWT secret di dalam repositori ini.

### 4. Tandatangani add-on dari Windows PowerShell

Buka PowerShell di folder proyek (`lacitab`), lalu isi variabel lingkungan hanya untuk sesi PowerShell saat ini:

```powershell
$env:WEB_EXT_API_KEY = "MASUKKAN_JWT_ISSUER_DI_SINI"
$env:WEB_EXT_API_SECRET = "MASUKKAN_JWT_SECRET_DI_SINI"
```

Jalankan perintah signing untuk kanal `unlisted`:

```powershell
npx web-ext sign -s extension --channel=unlisted
```

`web-ext` otomatis membaca `$env:WEB_EXT_API_KEY` dan `$env:WEB_EXT_API_SECRET` sehingga kredensial tidak perlu ditulis langsung di argumen perintah. Setelah proses selesai (biasanya beberapa menit), file `.xpi` yang sudah ditandatangani akan tersimpan di folder `web-ext-artifacts/`.

Setelah selesai, bersihkan variabel lingkungan dari sesi PowerShell jika diperlukan:

```powershell
Remove-Item Env:WEB_EXT_API_KEY
Remove-Item Env:WEB_EXT_API_SECRET
```

### 5. Pasang file `.xpi` di Firefox

1. Buka Firefox lalu ketik `about:addons` di address bar.
2. Klik ikon roda gigi di kanan atas halaman **Manage Your Extensions**.
3. Pilih **Install Add-on From File...**.
4. Pilih file `.xpi` dari folder `web-ext-artifacts/` lalu konfirmasi pemasangan.
5. Buka tab baru untuk memastikan LaciTab aktif.

### 6. Memperbarui versi

1. Naikkan nilai `"version"` di `extension/manifest.json` (misalnya dari `"0.1.0"` ke `"0.1.1"`).
2. Pastikan `"id"` di `browser_specific_settings.gecko` tetap sama seperti versi sebelumnya (`"lacitab@7Sensei"`).
3. Ulangi langkah 4 dan 5. Data pintasan, folder, grup, serta tampilan yang sudah tersimpan tetap dipertahankan.

Untuk cadangan tambahan, ekspor data terlebih dahulu lewat menu hamburger lalu pilih **Ekspor cadangan JSON**.

## Struktur proyek

```text
extension/
  manifest.json
  newtab.html
  css/
    tokens.css      # Token MD3 (6 palet terang/gelap) dan kurva gerak
    app.css         # Gaya komponen, 3 tata letak, dialog, dan latar
  js/
    theme-boot.js   # Penerapan awal tema/tata letak sebelum paint pertama
    theme.js        # Penyimpanan tampilan/latar dan resize wallpaper 2560px
    motion.js       # Animasi pegas, zoom folder, dan FLIP reorder
    main.js         # Pengendali UI, pencarian pintasan, dialog, dan menu
    store.js        # State v1, validasi URL/JSON, pencarian, penyimpanan lokal
    grid.js         # Render grid, folder mini 2x2, dan urutan ikon
    drag.js         # Drag and drop berbasis Pointer Events + auto-scroll
    folder.js       # Dialog folder dan ubah nama langsung
    import.js       # Impor topSites, bookmark, serta ekspor/impor JSON
  icons/
    lacitab.svg     # Ikon awal add-on
```

## Izin yang digunakan

- `storage`: menyimpan pintasan, folder, grup, pengaturan tampilan, dan gambar latar di komputer pengguna (`browser.storage.local`).
- `topSites`: membaca pintasan Firefox saat pengguna menekan tombol impor.
- `search`: menjalankan pencarian memakai mesin pencari default Firefox.
- `bookmarks` (opsional): diminta hanya saat pengguna menekan **Impor bookmark**.

Deklarasi `data_collection_permissions.required` diatur ke `["none"]` karena add-on ini tidak mengumpulkan atau mengirim data keluar perangkat.
