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

Grid menyesuaikan jumlah kolom sendiri. Di jendela sempit (360px) tetap bisa dipakai.

## Gerak
- Hanya sebagai respons aksi pengguna, sekitar 200ms.
- Matikan jika `prefers-reduced-motion`.

## Tulisan antarmuka
Bahasa Indonesia santai dan jelas: "Tambah pintasan", "Hapus", "Urungkan".
Kondisi kosong memberi jalan: "Belum ada pintasan. Impor dari Firefox atau tambah sendiri."

## Jangan
Gradien hiasan, glassmorphism, emoji sebagai ikon, slogan, widget,
animasi masuk saat halaman dibuka.
