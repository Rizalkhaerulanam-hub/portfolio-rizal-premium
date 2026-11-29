# Portfolio & Galeri Fotografi — Rizal Khaerul Anam

Repositori statis siap unggah ke GitHub Pages tanpa ketergantungan server database eksternal.

## Struktur Utama
- `index.html`: Halaman portofolio utama dengan gerbang masuk sesi dan navigasi admin otomatis sesuai peran.
- `fotografer.html`: Galeri fotografi berbasis folder Google Drive (`umum`, `putra`, `putri`) dan pengajuan izin.
- `admin.html`: Panel admin untuk mengatur daftar admin/pengguna dan mengekspor `data/access.json`.
- `data/access.json`: Daftar hak akses (`admins` dan `users`).
- `js/access-store.js`: Pengelola sesi, pembacaan `data/access.json`, pemetaan kategori peran, dan pengambilan foto Google Drive.
- `js/main.js`, `js/photographer.js`, `js/admin.js`: Logika antarmuka tiap halaman.

## Aturan Kategori Akses
- `PUBLIC` / Admin: Folder `umum` + `putra` + `putri`
- `MALE`: Folder `umum` + `putra`
- `FEMALE`: Folder `umum` + `putri`

## Cara Upload ke GitHub
1. Buat repositori baru di GitHub.
2. Ekstrak file ZIP ini dan unggah seluruh isinya ke root repositori.
3. Aktifkan **GitHub Pages** pada menu **Settings -> Pages** (pilih branch `main` dan folder `/ (root)`).
