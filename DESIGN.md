# DESIGN.md: LaciTab

## Gagasan
Laci aplikasi HP Android di halaman tab baru Firefox. Dibuka puluhan kali sehari,
jadi harus cepat, tenang, dan mudah dipindai. Ikon situs adalah bintangnya,
antarmuka di sekitarnya diam.

Satu momen yang boleh terasa istimewa: ikon ditumpuk ke ikon lain lalu menjadi folder.

## Warna
- Material Design 3 dengan 6 pilihan warna seed, masing-masing punya skema terang dan gelap di `css/tokens.css`:
  - Teal (bawaan): `#006874`
  - Ungu: `#6750A4`
  - Biru: `#0061A4`
  - Hijau: `#2E6B38`
  - Merah muda: `#9E3A63`
  - Oranye: `#9A4600`
- Mode tampilan: `Otomatis` (mengikuti `prefers-color-scheme`), `Terang`, atau `Gelap`.
- Komponen hanya memakai token, tanpa hex lepas.
- Agar tema tidak berkedip saat tab baru dibuka, skrip lokal sinkron `js/theme-boot.js` di `<head>` menerapkan `data-theme` dan `data-accent` ke `<html>` sebelum CSS utama merender halaman.

## Latar belakang
- Pilihan di dialog **Tampilan** (dari menu utama): warna polos tema atau gambar dari komputer pengguna (diperkecil ke lebar maks. `2560px`), dilengkapi tombol **Hapus latar**.
- Gambar latar disimpan di key `browser.storage.local` terpisah dari data pintasan. Ekspor JSON menyertakan pengaturan tampilan (mode, warna, redup, blur) tanpa file gambarnya; cadangan lama tanpa pengaturan tampilan tetap dapat diimpor.
- Kontrol gambar: slider **Redup** (bawaan `30%`, rentang `0-85%`) dan slider **Blur** (bawaan `0px`, rentang `0-24px`). Blur hanya diterapkan pada lapisan gambar latar, bukan pada komponen UI.
- Keterbacaan di atas foto terang maupun gelap:
  - Lapisan redup gelap (`--lacitab-wallpaper-scrim`) melapisi gambar latar sesuai nilai slider.
  - Label ikon memakai latar kapsul gelap pekat semi-transparan dengan teks terang (`>= 4.5:1` bahkan di atas piksel putih murni).
  - Chip grup dan tombol ikon di atas foto memakai permukaan tonal tema agar kontras tetap tinggi tanpa glassmorphism pada kartu atau kontrol.

## Tipografi
- `system-ui, Roboto, sans-serif`. Tidak ada font dari internet.
- Type scale MD3. Label ikon: label-medium, maksimal 1 baris dengan elipsis.

## Bentuk dan ukuran
- Ubin ikon 64px, radius 16px. Sel grid 96px, jarak kelipatan 8px.
- Folder: ubin `surface-container-high` berisi 4 ikon mini (2x2).
- Dialog folder dan form: radius 28px.
- Tombol dan kotak cari: bentuk pill.

## Tata letak (desktop, lebar konten maks. 1040px, di tengah)

    [            Cari di web            ]
    (Utama) (Kerja) (Belajar) (+)            [menu]
    [ic] [ic] [fd] [ic] [ic] [ic] [ic] [ic]
    [ic] [ic] [ic] [fd] [ic] [+ ]

Pilihan **Tata letak** di dialog **Tampilan** (disimpan di `lacitab_appearance`, diterapkan lewat `js/theme-boot.js` agar tidak berkedip; bawaan `Melayang` agar data dan cadangan lama tetap kompatibel):
- **Melayang** (bawaan): kotak cari, chip grup, dan grid melayang langsung di atas latar.
- **Penuh**: kotak cari berada di atas, sedangkan chip grup dan grid duduk di panel polos `surface` (sudut atas `28px`) yang menutupi latar di area konten hingga bawah layar.
- **Setengah**: kotak cari di atas, latar terlihat di separuh atas layar, lalu panel polos `surface` (sudut atas `28px`) muncul dari sekitar tengah layar sampai bawah.

Pada tata letak `Penuh` dan `Setengah`, daftar ikon banyak digulir di dalam panel (termasuk auto-scroll saat menyeret pintasan ke tepi atas/bawah panel). Di jendela pendek, panel menjaga ruang minimal agar sekitar 2 baris pintasan tetap terlihat. Grid menyesuaikan jumlah kolom sendiri; di jendela sempit (`360px`) tetap bisa dipakai.

## Pencarian pintasan
- Mengetik di kotak cari menampilkan maks. `6` pintasan yang cocok berdasarkan nama atau alamat URL dari seluruh grup dan folder, beserta label lokasinya (contoh: `Utama`, `Utama / Kerja`).
- Navigasi keyboard: `ArrowDown` dan `ArrowUp` memilih hasil, `Enter` membuka hasil yang dipilih (jika tidak ada hasil dipilih, `Enter` tetap mencari di web lewat mesin pencari default), `Escape` menutup daftar hasil.

## Gerak
- Bahasa visual tetap Material Design 3, tetapi rasa gerak mengikuti fisika pegas halus bergaya iOS:
  - Masuk: `350-450ms` memakai kurva pegas CSS `linear(...)` dengan sedikit pantulan halus.
  - Keluar: `200-250ms` tanpa pantulan (`cubic-bezier(0.3, 0, 0.8, 0.15)`).
- Folder membesar dari posisi dan ukuran ubin asalnya (termasuk saat panel digulir di ketiga tata letak) lalu mengecil kembali ke ubin tersebut saat ditutup; backdrop meredup dan sedikit buram (`backdrop-filter: blur(6px)` hanya pada backdrop dialog folder).
- Dialog, menu, dan snackbar muncul dari skala `0.92` sambil memudar masuk, lalu memudar keluar sebelum benar-benar tertutup (termasuk `<dialog>` saat menekan `Escape`).
- Ubin ikon mengecil halus saat ditekan (`scale(0.92)`) dan memantul halus saat dilepas. Setelah urutan berubah (bukan selagi diseret), ikon lain bergeser halus ke posisi baru lewat FLIP (`transform`).
- Utamakan `transform` dan `opacity`. Tidak ada animasi masuk saat tab baru dibuka. Matikan seluruh gerak non-esensial saat `prefers-reduced-motion: reduce`.

## Tulisan antarmuka
Bahasa Indonesia santai dan jelas: "Tambah pintasan", "Hapus", "Urungkan".
Kondisi kosong memberi jalan: "Belum ada pintasan. Impor dari Firefox atau tambah sendiri."

## Jangan
Gradien hiasan, glassmorphism, emoji sebagai ikon, slogan, widget,
animasi masuk saat halaman dibuka.
