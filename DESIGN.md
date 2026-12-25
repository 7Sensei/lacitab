# DESIGN.md: LaciTab

## Gagasan
Laci aplikasi HP Android di halaman tab baru Firefox. Dibuka puluhan kali sehari,
jadi harus cepat, tenang, dan mudah dipindai. Ikon situs adalah bintangnya,
antarmuka di sekitarnya diam.

Satu momen yang boleh terasa istimewa: ikon ditumpuk ke ikon lain lalu menjadi folder.

## Warna
- Material Design 3, seed color `#006874` (teal).
- Buat skema terang dan gelap lewat skill material-3, simpan di `css/tokens.css`.
- Ikuti `prefers-color-scheme`. Komponen hanya memakai token, tanpa hex lepas.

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
