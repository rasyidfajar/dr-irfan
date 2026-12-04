# Portal praktik dr. Irfan

Prototipe Next.js App Router dengan TypeScript strict, Tailwind CSS, dan shadcn/ui. Jalankan perintah berikut dari direktori `frontend/` menggunakan npm. Lingkungan pengembangan ini memakai Node.js 26 dan npm 11.

```sh
npm ci
npm run dev
```

Buka [halaman masuk](http://localhost:3000/login). Akun pasien contoh Alya Putri menggunakan email `alya@example.test` dan kata sandi `PraktikDemo123`. Tombol **Coba akun demo** membuka pilihan dua pasien, dokter, dan admin. Pilihan yang sama tersedia melalui **Akun → Ganti akun demo**.

Melalui [pendaftaran](http://localhost:3000/daftar), buat pasien dengan data contoh dan setujui kebijakan privasi serta ketentuan telekonsultasi. Pasien langsung masuk dengan riwayat kosong. Versi dan waktu kedua persetujuan dapat dilihat di **Akun**. Dari [lupa kata sandi](http://localhost:3000/lupa-password), buka tautan pada email simulasi di browser yang sama. Tautan berlaku sekali selama 15 menit. Alamat email dan kata sandi yang diperbarui dapat dipakai untuk masuk kembali.

## Mencoba verifikasi sebagai admin dan dokter

1. Dari halaman masuk, pilih **Coba akun demo** lalu **Rina Dewi**. Dashboard admin menampilkan klaim Bima Pratama, booking `K-1044`.
2. Buka **Periksa transfer**. Cocokkan tagihan Rp100.007 dengan mutasi simulasi `SIM-K-1044`, lalu pilih **Tandai lunas**. Ringkasan booking mencatat waktu dana masuk, waktu verifikasi, dan nama pemeriksa.
3. Pilih **Buka dashboard dokter** untuk berganti ke akun demo dr. Irfan dalam browser yang sama. Pada **Sesi dari verifikasi**, pilih **Buka sesi** untuk masuk ke percakapan Bima. Untuk booking terjadwal, **Lihat jadwal** menampilkan waktu mulai dalam WIB.

Untuk mengulang dengan booking baru, gunakan akun pasien dan kirim konfirmasi pembayaran. Mock menyediakan mutasi rekening untuk dibandingkan. Admin dapat meminta koreksi beserta alasannya sebelum mengesahkan pembayaran.

## Data mock

Route handler `/api/mock` menyimpan ruang simulasi terpisah untuk setiap cookie sesi. Tagihan, klaim, dan pesan tetap tersedia setelah halaman dimuat ulang. Data hilang saat proses Next.js dimulai ulang atau ruang demo tidak diakses selama 24 jam. Draf pesan berada di memori tab dan dibersihkan saat akun berganti. Berkas contoh dibaca melalui route privat.

Frontend dapat dijalankan sendiri. Autentikasi produksi, transaksi bank, tanda tangan elektronik, kurir, dan SATUSEHAT memerlukan implementasi lanjutan di Laravel. Gunakan data dan berkas sintetis.

## Deploy di Coolify

Tambahkan aplikasi dari repo `rasyidfajar/dr-irfan`, branch `main`. Pilih build pack **Dockerfile**, Base Directory `/`, Dockerfile Location `/Dockerfile`, dan Ports Exposes `3000`. Pasang domain HTTPS. Image sudah memeriksa `GET /login`, jadi biarkan opsi Healthcheck di dashboard nonaktif untuk memakai pemeriksaan bawaan. [Panduan Dockerfile Coolify](https://coolify.io/docs/applications/builds/dockerfile)

Gunakan satu replika untuk portal mock. Data demo tersimpan di memori proses dan kembali ke kondisi awal saat kontainer diganti. Mode ini dapat dijalankan tanpa environment tambahan atau volume.

## Pemeriksaan

```sh
npm run lint
npm run typecheck
npm run test:mock
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Pengujian browser memulai server lokal pada port 3100. Untuk memakai server yang sudah berjalan, isi `PLAYWRIGHT_BASE_URL`. Chrome yang sudah terpasang dapat dipilih melalui `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Linux memerlukan pustaka sistem Playwright untuk browser yang dipilih.

## Foto ilustrasi

Berkas `public/dr-irfan.webp` memuat potret fiktif yang dibuat dengan ImageGen bawaan menggunakan prompt berikut.

> Foto editorial realistis untuk beranda praktik dokter di Indonesia. Seorang dokter pria Indonesia fiktif berusia sekitar 38 tahun, rambut hitam pendek, senyum ramah dan percaya diri yang natural, mengenakan jas putih, scrub hijau tua dan stetoskop. Potret horizontal dari pinggang ke atas, menghadap kamera di bagian tengah kanan foto, dengan ruang di atas kepala. Ruang praktik modern dengan tanaman, tekstur kayu terang, cahaya jendela hangat dari kanan dan dinding hijau sage lembut. Tanpa teks, logo, watermark, atau orang lain.
