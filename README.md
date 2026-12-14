# Rasido Food

Aplikasi web pemesanan makanan online untuk satu rumah makan dengan tampilan *mobile-first* (bingkai layar HP `390 x 844 px` di desktop dan layar penuh di HP). Aplikasi ini memiliki dua peran (**Pelanggan** dan **Pemilik Rumah Makan**) yang terhubung ke satu database lokal bersama sehingga pesanan pelanggan langsung muncul di sisi pemilik.

> **Catatan:** Aplikasi ini dibuat dengan *vibe coding* memakai **Antigravity** berdasarkan dokumen Spesifikasi Kebutuhan Perangkat Lunak (SKPL).

## Anggota Kelompok 4
- Aldo
- Marsha Oktapia
- Nur Lydya Azizah

## Daftar Fitur (9 Fitur Wajib)

### Pelanggan (6 Fitur)
1. **Cari dan telusuri menu** — lengkap dengan foto, harga, rating, dan filter kategori (`Semua`, `Makanan`, `Minuman`, `Camilan`).
2. **Pesan makanan** — pilih cara penerimaan (`Makan di tempat`, `Diambil sendiri`, atau `Diantar`).
3. **Pembayaran (simulasi)** — pilihan `QRIS`, `Transfer`, `E-Wallet`, atau `Tunai di tempat` tanpa transaksi sungguhan.
4. **Lacak status pesanan & notifikasi** — pantau progres pesanan (`Baru` → `Diproses` → `Selesai`) beserta notifikasi lonceng saat status berubah.
5. **Riwayat pesanan & pesan ulang** — melihat pesanan selesai dan memesan ulang menu yang sama dengan cepat.
6. **Ulasan dan penilaian makanan** — memberi rating bintang (1–5) dan komentar untuk menu pada pesanan yang sudah selesai.

### Pemilik Rumah Makan (3 Fitur)
7. **Terima pesanan masuk** — menerima pesanan berstatus `Baru` dengan badge jumlah pesanan baru di ikon lonceng.
8. **Perbarui status pesanan** — mengubah status pesanan (`Baru` → `Diproses` → `Selesai`).
9. **Kelola menu** — menambah menu baru, mengubah harga, dan menandai menu habis atau tersedia kembali.

## Teknologi yang Digunakan
- **Backend & Server Lokal:** Node.js (modul bawaan `http`, `fs`, `path` tanpa dependensi eksternal)
- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Database Lokal:** `db.json` (UTF-8 tanpa BOM)

## Cara Menjalankan
1. Pastikan **Node.js** sudah terpasang di komputer Anda (unduh di [nodejs.org](https://nodejs.org/) jika belum ada).
2. Buka terminal di folder proyek ini, lalu jalankan:
   ```bash
   node server.js
   ```
3. Buka di browser:
   - **Halaman Utama (Pilih Peran):** http://localhost:3000/
   - **Halaman Pelanggan:** http://localhost:3000/pelanggan
   - **Halaman Pemilik Rumah Makan:** http://localhost:3000/pemilik

## Struktur Folder
```text
Rasido Food/
├── docs/
│   └── SKPL SISTEM PEMESANAN MAKANAN ONLINE KELOMPOK 4.docx
├── public/
│   ├── images/
│   │   ├── ayam-goreng.jpg
│   │   ├── es-jeruk.jpg
│   │   ├── es-teh.jpg
│   │   ├── mie-goreng.jpg
│   │   ├── nasi-goreng.jpg
│   │   ├── soto-banjar.jpg
│   │   ├── placeholder-menu.svg
│   │   └── SUMBER-FOTO.txt
│   ├── app.js
│   ├── frame.js
│   ├── index.html
│   ├── pemilik.html
│   ├── pemilik.js
│   ├── role.html
│   └── styles.css
├── .gitignore
├── db.json
├── README.md
└── server.js
```
