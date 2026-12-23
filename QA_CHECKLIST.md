# QA_CHECKLIST — Calistung

Daftar pemeriksaan mutu sebelum rilis produksi:

## A. Fungsional & Pedagogi
- [ ] Onboarding membuat profil baru (nama, kelas 1–6 SD, jenis kelamin) dengan 0% progres awal (tanpa data palsu).
- [ ] Asesmen awal non-diagnostik berjalan lengkap dan membuka unit rekomendasi secara tepat.
- [ ] 29 unit kurikulum (11 Membaca, 9 Menulis, 9 Berhitung) memuat contoh, demonstrasi, dan minimal 3 tipe aktivitas per unit.
- [ ] Seluruh 14 tipe aktivitas interaktif tercakup dan seluruh kunci jawaban valid (`npm test`).
- [ ] Logika adaptif: 2 salah memicu scaffold/petunjuk langkah; 3 salah menurunkan kesulitan & mengurangi pilihan; 2 benar mengurangi scaffold; 3 benar menaikkan kesulitan.
- [ ] Latihan menulis (`trace_letter`) menyediakan kanvas sentuh/pointer **dan** alternatif papan ketik, serta pernyataan jujur tanpa pengenalan tulisan tangan otomatis.
- [ ] Semua aktivitas seret/pasangkan memiliki alternatif ketuk & papan ketik.

## B. Penyimpanan Lokal & Privasi
- [ ] Reload browser mempertahankan profil, progres, dan pengaturan dari IndexedDB.
- [ ] Area Pendamping terlindungi gerbang perkalian dengan pernyataan jujur tentang batasannya.
- [ ] Ekspor JSON menghasilkan berkas valid `CALISTUNG` v1; impor memulihkan profil (termasuk cadangan lama `RUANGTUMBUH` v1) dan menolak berkas rusak/lintas profil.
- [ ] Hapus profil dan hapus semua data lokal meminta dialog konfirmasi (`ConfirmationDialog`) dan benar-benar menghapus data.
- [ ] Endpoint `/api/educator/*` menolak input yang mengandung email, nomor telepon Indonesia, atau 16 digit NIK dengan HTTP 400.
- [ ] `GEMINI_API_KEY` tidak muncul di bundle klien (`dist/`).

## C. PWA, Offline & Responsif
- [ ] `dist/manifest.webmanifest` dan `dist/sw.js` terbentuk saat `npm run build`, dan `dist/assets/aistudio` tidak ikut ter-deploy.
- [ ] Pembaruan PWA otomatis tidak memuat ulang halaman saat murid sedang berada di sesi latihan atau Studio Huruf.
- [ ] Suara baca bahasa Indonesia berjalan offline tanpa memanggil `/api/tts` atau API AI eksternal.
- [ ] Ikon `any` (`192`, `512`), `maskable` (`512`), dan `apple-touch-icon` (`180`) tersedia dan valid.
- [ ] Tidak ada *horizontal overflow* pada lebar `320px`, `360px`, `390px`, `430px`, `768px`, `1366px`, `1440px`, dan lanskap `844×390`.
- [ ] Mode kontras tinggi, ukuran teks (`normal`/`large`/`xlarge`), kurangi animasi, dan mode sederhana berfungsi.

## D. Studio Guru & Keamanan
- [ ] Templat Modul Ajar lokal (5 bagian Kurikulum Merdeka + kearifan lokal) dapat dibuat, disunting, disimpan ke IndexedDB, dan dicetak secara offline.
- [ ] 3 templat SVG Nusantara dapat dibuka, diubah visibilitas/urutan/warna lapisannya, disunting teksnya, dan diunduh `.svg` secara offline.
- [ ] SVG disanitasi oleh DOMPurify di klien dan sanitizer defensif di server.
- [ ] Ketika kunci API tidak tersedia atau ditolak, UI menampilkan pesan error jujur tanpa membuat keluaran AI palsu.
