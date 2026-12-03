# DOKUMENTASI LENGKAP KODE SUMBER — MAGNUM CRM & ONLINE STORE
**PT Mangun Magnum Indonesia**

## 1. Arsitektur & Struktur Proyek
Proyek ini dibangun menggunakan:
- **Android Native (Kotlin & Jetpack Compose)** dengan arsitektur MVVM (Model-View-ViewModel) dan Clean Architecture.
- **Database Lokal (Room Database)** & **Supabase / PostgreSQL Cloud** untuk sinkronisasi data real-time, autentikasi aman, dan manajemen inventaris.
- **Web Portal Terintegrasi (`/public/index.html` & `SimpleCRM_CustomerPortal.html`)** yang disinkronkan secara konsisten dengan tema warna Gelap, Putih, dan Emas (`#0a0a0a`, `#ffffff`, `#c89d3c`).

---

## 2. Modul Utama & Fitur

### A. Magnum Online Storefront (Halaman Publik)
- **Home**: Banner utama Magnum dengan produk Belgian Chocolate, informasi promo aktif, produk unggulan, kategori, tombol *Add to Cart* (disertai mini toast), dan *Buy Now*.
- **Products Catalog**: Katalog lengkap dengan fitur pencarian, filter kategori/varian, dan pengurutan harga.
- **Product Detail**: Informasi detail produk, varian rasa, deskripsi, ukuran, stok, tombol kuantitas, serta status *Sold Out* otomatis jika stok habis.
- **Shopping Cart & Checkout**: Keranjang belanja persisten, validasi stok/harga dari backend, formulir informasi pelanggan & alamat pengiriman, serta gateway pembayaran terverifikasi.
- **Order Tracking**: Lacak status pesanan pelanggan menggunakan Nomor Pesanan dan Email/Telepon.

### B. Internal CRM (11 Modul Operasional - Akses Khusus `@admin` & `#internal`)
1. **Dashboard**: Ringkasan data real-time (Total Pelanggan, Total Perusahaan, Total Pesanan, Total Produk, Stok, Total Penjualan, Progres Berjalan, Aktivitas Terbaru, dan Peringatan Stok Menipis < 10 unit).
2. **Orders**: Pembuatan pesanan B2B manual, pemotongan stok otomatis, salin ringkasan PO (*Copy PO*) sekali klik, serta manajemen status pesanan (*Pending, Processing, Shipped, Delivered, Cancelled*) dan pembayaran (*Unpaid, Partial, Paid*).
3. **Customers (B2B & B2C)**: Manajemen terpisah untuk B2B (Prospect & Client, In Progress & Completed) dan B2C (cegah duplikat email).
4. **Companies**: Profil perusahaan, edit informasi, riwayat aktivitas, serta tombol aksi cepat WhatsApp PIC (`wa.me`).
5. **Contacts**: Manajemen kontak PIC perusahaan terkait.
6. **Deals**: Pipeline penjualan B2B (*New Lead, Contacted, Negotiation, Won, Lost*) dengan estimasi nilai transaksi dan tombol konversi *Won* menjadi pesanan B2B.
7. **Tasks & Activities**: Pengingat tugas follow-up dan Activity Timeline tersimpan permanen per perusahaan.
8. **Products**: Manajemen katalog produk, harga, deskripsi, gambar, dan status ketersediaan.
9. **Inventory**: Pencatatan mutasi stok masuk/keluar dengan validasi ketat agar stok tidak negatif (`crm_inventory_logs`).
10. **Sales**: Laporan dan tabel riwayat penjualan bersih dari pesanan dibatalkan.
11. **Staff / Settings**: Pengaturan akun Admin/Staff serta informasi dasar perusahaan PT Mangun Magnum Indonesia.

---

## 3. Keamanan & Kepatuhan
- **Autentikasi & Otorisasi**: Proteksi halaman internal berbasis peran (*Role-Based Access Control* - Admin dan Staff).
- **Deteksi Perangkat Otomatis**: Fitur *Auto-Recognize Device* (`localStorage` key `magnum_crm_registered_device_v1`) untuk mempermudah login staff terdaftar tanpa menyimpan password.
- **Anti-Duplikasi & Integritas Data**: Validasi ketat pada email pelanggan B2C dan nama perusahaan B2B.

---

## 4. Cara Menyalin & Mengunduh Kode Langsung ke HP
1. **Melalui Website (Browser HP)**:
   - Klik tombol **"📋 Kode HP"** di header atas atau tombol mengambang emas **"📋 Salin Kode ke HP"** di kiri bawah layar.
   - Pilih **"Salin Semua Kode ke HP"** untuk langsung menyalin seluruh baris kode (1.1 MB) ke clipboard HP Anda, atau klik **"Unduh File .txt"** untuk menyimpannya ke folder Unduhan HP.
2. **Melalui Aplikasi Android**:
   - Klik ikon **Code (`</>`)** di header atas toko.
   - Dialog akan muncul dengan opsi **"Salin Kode ke HP"** dan **"Simpan File .txt"** yang terhubung langsung dengan fitur Share bawaan HP (WhatsApp, Drive, Catatan, Gmail).
3. **Ekspor Seluruh Proyek (.ZIP)**:
   - Buka menu Settings (ikon roda gigi) di pojok kanan atas panel AI Studio lalu klik **"Download Project"** / **"Export as ZIP"**.
