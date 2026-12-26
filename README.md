<p align="center">
  <img src="extension/icons/lacitab.svg" alt="Ikon LaciTab" width="76" height="76">
</p>

<h1 align="center">LaciTab</h1>

<p align="center">
  Halaman tab baru Firefox desktop dengan pintasan tanpa batas baris, folder, dan grup.<br>
  Semua data disimpan lokal di browser tanpa server, CDN, analytics, atau layanan favicon pihak ketiga.
</p>

<p align="center">
  <a href="#fitur">Fitur</a> ·
  <a href="#tampilan">Tampilan</a> ·
  <a href="#navigasi-keyboard">Keyboard</a> ·
  <a href="#menjalankan-untuk-pengembangan">Pengembangan</a> ·
  <a href="#pemasangan-permanen-di-firefox">Pemasangan</a> ·
  <a href="#izin-yang-digunakan">Izin</a>
</p>

---

## Fitur

| Bagian | Kemampuan |
| --- | --- |
| **Grid pintasan** | Tanpa batas baris, responsif dari jendela desktop (`1040px`) sampai jendela sempit (`360px`). |
| **Urutan ikon** | Ikon unggahan pengguna (diperkecil otomatis ke maks. `128px` PNG), favicon hasil impor, `<origin>/favicon.ico`, lalu huruf awal. |
| **Folder** | Tahan ikon di atas ikon lain (~`300ms`) untuk membentuk folder berisi ikon mini 2x2. Folder tidak bisa berisi folder lain, nama bisa diubah langsung di dialog, dan otomatis bubar saat tersisa 1 item. |
| **Grup** | Kelola beberapa grup lewat bar chip. Seret pintasan atau folder ke chip grup untuk memindahkannya. |
| **Drag and drop** | Urutkan ulang antar sela ikon, tumpuk jadi folder, masukkan ke folder, keluarkan dari dialog folder, atau pindah ke grup lain. Mendukung auto-scroll di tepi panel. |
| **Pencarian ganda** | Ketik di kotak cari untuk menampilkan maks. `6` pintasan (nama atau URL) dari seluruh grup dan folder beserta lokasinya. Tanpa pilihan aktif, `Enter` mencari di web lewat mesin pencari default Firefox (`browser.search`). |
| **Gerak** | Folder membesar/mengecil dari posisi ubin asalnya. Dialog, menu, dan snackbar memakai kurva pegas `linear(...)` saat masuk (`350-450ms`) dan keluar tanpa pantulan (`200-250ms`), ikon mengecil saat ditekan, dan geser FLIP setelah urutan berubah. Otomatis berhenti saat `prefers-reduced-motion: reduce`. |
| **Urungkan** | Menghapus pintasan, folder, atau grup selalu bisa diurungkan lewat snackbar. |
| **Impor & cadangan** | Impor pintasan Firefox (`topSites.get` dengan `limit: 100`), impor bookmark (izin opsional saat tombol diklik), serta ekspor/impor JSON tervalidasi. Ekspor menyertakan pengaturan tampilan (tanpa file gambar latar) dan tetap menerima cadangan JSON lama. |

## Tampilan

Seluruh opsi ada di menu hamburger lalu pilih **Tampilan**. Perubahan langsung aktif dan diterapkan sebelum render pertama lewat `js/theme-boot.js` agar halaman tidak berkedip saat tab baru dibuka.

| Opsi | Pilihan | Catatan |
| --- | --- | --- |
| **Mode** | Otomatis (ikut sistem), Terang, Gelap | Mengikuti `prefers-color-scheme` pada mode Otomatis. |
| **Warna** | Teal `#006874` (bawaan), Ungu `#6750A4`, Biru `#0061A4`, Hijau `#2E6B38`, Merah muda `#9E3A63`, Oranye `#9A4600` | Masing-masing memakai token Material Design 3 terang dan gelap di `extension/css/tokens.css`. |
| **Tata letak** | Melayang (bawaan), Penuh, Setengah | Pada **Penuh** dan **Setengah**, chip grup dan grid berada di panel polos `surface` (sudut atas `28px`) yang menggulir di dalam panel. Pada jendela pendek, minimal sekitar 2 baris tetap terlihat. |
| **Latar belakang** | Warna polos tema atau gambar lokal | Gambar diperkecil ke lebar maks. `2560px` dan disimpan di key `browser.storage.local` terpisah dari data pintasan. Tersedia tombol **Hapus latar**. |
| **Redup & Blur** | Redup `0-85%` (bawaan `30%`), Blur `0-24px` (bawaan `0px`) | Blur hanya berlaku pada lapisan gambar latar. Pada mode Melayang dengan foto latar, label ikon memakai kapsul gelap berkontras tinggi agar tetap terbaca di atas foto terang maupun gelap. |

## Navigasi keyboard

Seluruh aksi seret memiliki padanan lewat keyboard.

| Konteks | Tombol | Aksi |
| --- | --- | --- |
| Kotak cari | `ArrowDown` / `ArrowUp` | Memilih hasil pintasan |
| Kotak cari | `Enter` | Membuka pintasan terpilih, atau mencari di web jika tidak ada pilihan |
| Kotak cari | `Escape` | Menutup daftar hasil |
| Menu pintasan / folder / grup / utama | `ArrowDown` / `ArrowUp` / `Home` / `End` | Berpindah antar opsi menu |
| Menu pintasan / folder | `Enter` / `Space` | Ubah, geser kiri/kanan, buat folder dengan, masukkan ke folder, keluarkan dari folder, pindah ke grup, bubarkan, atau hapus |
| Dialog & menu | `Escape` | Menutup dengan animasi keluar dan mengembalikan fokus ke pemicu |
| Drag and drop | `Escape` | Membatalkan proses seret |

## Menjalankan untuk pengembangan

Prasyarat: **Node.js** dan **Firefox desktop** (minimal versi `140`).

```powershell
npm run dev
```

Perintah di atas menjalankan `web-ext run` dengan profil tetap `.ff-profile` serta pref `extensions.webextensions.keepStorageOnUninstall=true` dan `extensions.webextensions.keepUuidOnUninstall=true` agar data tetap tersimpan selama pengembangan.

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan add-on di Firefox dengan profil lokal tetap |
| `npm run lint` | Memvalidasi manifest dan kode dengan `web-ext lint` |
| `npx web-ext build -s extension --overwrite-dest` | Membuat paket `.zip` (belum ditandatangani) di `web-ext-artifacts/` |

## Pemasangan permanen di Firefox

Firefox hanya mengizinkan pemasangan permanen untuk add-on yang ditandatangani Mozilla. Untuk pemakaian pribadi tanpa dipublikasikan di toko, gunakan kanal `unlisted` lewat `web-ext sign` dari Windows PowerShell.

### 1. Cek ID add-on

`browser_specific_settings.gecko.id` di [`extension/manifest.json`](extension/manifest.json) sudah diatur ke `"lacitab@7Sensei"`. Jaga ID ini tetap sama untuk rilis berikutnya agar data `browser.storage.local` tetap terhubung. Jika membuat salinan terpisah untuk orang lain, ganti ke ID unik lain.

### 2. Buat akun dan API key di addons.mozilla.org

1. Buka [addons.mozilla.org](https://addons.mozilla.org/) lalu buat akun Firefox (Mozilla Account) dan verifikasi email Anda.
2. Buka [Developer Hub API Key](https://addons.mozilla.org/developers/addon/api/key/) setelah masuk.
3. Setujui perjanjian pengembang add-on Firefox jika diminta.
4. Klik **Generate new credentials**, lalu salin **JWT issuer** (API key) dan **JWT secret** (API secret). Secret hanya ditampilkan sekali saat dibuat.

> [!CAUTION]
> Jangan pernah menempelkan, meng-commit, atau menyimpan JWT issuer maupun JWT secret di dalam repositori ini.

### 3. Tandatangani add-on (Windows PowerShell)

Buka PowerShell di folder proyek `lacitab`, lalu simpan kredensial sebagai variabel lingkungan sementara hanya untuk sesi ini:

```powershell
$env:WEB_EXT_API_KEY = "MASUKKAN_JWT_ISSUER_DI_SINI"
$env:WEB_EXT_API_SECRET = "MASUKKAN_JWT_SECRET_DI_SINI"

npx web-ext sign -s extension --channel=unlisted
```

Setelah proses selesai, file `.xpi` yang sudah ditandatangani tersimpan di folder `web-ext-artifacts/`. Bersihkan variabel lingkungan setelah selesai:

```powershell
Remove-Item Env:WEB_EXT_API_KEY
Remove-Item Env:WEB_EXT_API_SECRET
```

### 4. Pasang file `.xpi` di Firefox

1. Buka `about:addons` di Firefox.
2. Klik ikon roda gigi di kanan atas **Manage Your Extensions**.
3. Pilih **Install Add-on From File...** lalu pilih file `.xpi` dari `web-ext-artifacts/`.
4. Konfirmasi pemasangan, lalu buka tab baru untuk memastikan LaciTab aktif.

<details>
<summary><strong>Memperbarui versi berikutnya</strong></summary>

1. Naikkan nilai `"version"` di [`extension/manifest.json`](extension/manifest.json) (misalnya `"0.1.0"` ke `"0.1.1"`).
2. Pastikan `"id"` di `browser_specific_settings.gecko` tetap `"lacitab@7Sensei"`.
3. Ulangi langkah 3 dan 4. Data pintasan, folder, grup, dan pengaturan tampilan tetap dipertahankan.
4. Untuk cadangan tambahan, ekspor data terlebih dahulu lewat menu hamburger lalu **Ekspor cadangan JSON**.

</details>

## Struktur proyek

```text
extension/
  manifest.json       # Konfigurasi MV3, override tab baru & homepage, izin
  newtab.html         # Dokumen utama halaman tab baru
  css/
    tokens.css        # Token MD3 (6 palet terang/gelap) dan kurva gerak
    app.css           # Gaya komponen, 3 tata letak, dialog, dan latar
  js/
    theme-boot.js     # Penerapan awal tema/tata letak sebelum paint pertama
    theme.js          # Penyimpanan tampilan/latar dan resize gambar 2560px
    motion.js         # Animasi pegas, zoom folder, dan FLIP reorder
    main.js           # Pengendali UI, pencarian pintasan, dialog, dan menu
    store.js          # Skema data v1, validasi URL/JSON, pencarian, penyimpanan
    grid.js           # Render grid, folder mini 2x2, dan urutan ikon
    drag.js           # Drag and drop berbasis Pointer Events + auto-scroll
    folder.js         # Dialog folder dan ubah nama langsung
    import.js         # Impor topSites, bookmark, serta ekspor/impor JSON
  icons/
    lacitab.svg       # Ikon add-on
```

## Izin yang digunakan

| Izin | Status | Alasan |
| --- | --- | --- |
| `storage` | Wajib | Menyimpan pintasan, folder, grup, pengaturan tampilan, dan gambar latar di perangkat pengguna (`browser.storage.local`). |
| `topSites` | Wajib | Membaca pintasan Firefox saat pengguna menekan tombol impor. |
| `search` | Wajib | Menjalankan pencarian web memakai mesin pencari default Firefox. |
| `bookmarks` | Opsional | Diminta hanya saat pengguna menekan **Impor bookmark**. |

`data_collection_permissions.required` diatur ke `["none"]` karena add-on ini tidak mengumpulkan atau mengirim data keluar perangkat.

## Di luar versi 1

Widget, sinkronisasi cloud, akun, dan versi Android.
