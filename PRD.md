# PRD — Calistung

> *"Setiap Anak Punya Cara dan Waktu untuk Bisa."*

## 1. Tujuan Produk
Calistung adalah Progressive Web App (PWA) pembelajaran membaca, menulis, dan berhitung dasar berbahasa Indonesia yang bersifat **mobile-first**, **offline-first**, **adaptif**, dan **inklusif**. Aplikasi ini dirancang untuk membantu siswa Kelas 1–6 SD (maupun pembelajar yang belum lancar) belajar dari dasar sampai mahir secara bertahap tanpa rasa malu, tanpa tekanan waktu, dan tanpa ketergantungan pada akun daring.

## 2. Pengguna Sasaran
1. **Usia Dini (4–6 tahun)** — antarmuka hangat (`data-age-mode="early"`), target sentuh besar, dukungan audio Web Speech API bahasa Indonesia, visual konkret, instruksi sangat singkat.
2. **Remaja & Pembelajar Lebih Besar (9–15 tahun)** — antarmuka rapi, modern, dan tidak kekanak-kanakan (`data-age-mode="teen"`), menggunakan konteks nyata (uang Rupiah, jadwal, transportasi, olahraga, budaya Nusantara), namun tetap memungkinkan memulai dari huruf atau angka dasar.
3. **Orang Tua & Guru (Area Pendamping)** — terlindungi gerbang pendamping lokal (soal perkalian), menyediakan pemantauan perkembangan, peta kompetensi, laporan siap cetak, pengaturan aturan penguasaan, ekspor/impor cadangan, serta Studio Guru opsional.

## 3. Prinsip Pedagogi & Adaptif
- **Tanpa Hukuman**: tidak ada hitung mundur stres, tidak ada pesan "Salah!" yang keras, dan tidak ada peringkat pembanding antar murid.
- **Konkret → Visual → Simbol**: tiap unit memuat contoh, demonstrasi bertahap, dan latihan interaktif beragam.
- **Scaffolding Adaptif Deterministik** (`src/features/adaptive-learning/engine.ts`):
  - 2 salah berturut-turut → tampilkan petunjuk & pemecahan langkah (*scaffold*).
  - 3 salah berturut-turut → turunkan tingkat kesulitan & perkecil jumlah pilihan jawaban.
  - 2 benar berturut-turut → kurangi bantuan (*fading*).
  - 3 benar berturut-turut → naikkan tingkat kesulitan (maks. tier 3).
- **Aturan Penguasaan (Heuristik Awal Produk)**: bawaan **80% akurasi × 2 sesi konsisten** (dapat diubah pendamping: 50–100% dan 1–5 sesi). Ini adalah heuristik awal produk, bukan standar ilmiah universal.
- **Pengulangan Berjarak (*Spaced Practice*)**: interval `[1, 3, 7, 14]` hari setelah sesi lulus.
- **Asesmen Awal Non-Diagnostik**: 11 butir bertingkat (4 membaca, 3 menulis, 4 berhitung) untuk menyarankan titik awal belajar; bukan diagnosis medis atau psikologis.

## 4. Cakupan Kurikulum & Aktivitas (29 Unit · 240 Soal + Studio Huruf A–Z)
- **Membaca (`read-a0` s.d. `read-a10`, 11 unit)**: kesadaran bunyi, huruf & vokal, suku kata, kata sederhana, kalimat pendek, pemahaman bacaan, informasi fungsional, dan teks keseharian/Nusantara.
- **Menulis (`write-b0` s.d. `write-b8`, 9 unit)**: pramenulis & arah goresan (kanvas sentuh + alternatif papan ketik), huruf, suku kata & kata, kalimat sederhana, dan tulisan fungsional.
- **Berhitung (`num-c0` s.d. `num-c8`, 9 unit)**: kepekaan bilangan, simbol angka, nilai tempat, penjumlahan, pengurangan, waktu/uang/pecahan, dan matematika sehari-hari.
- **14 Tipe Aktivitas Interaktif**: `tap_select`, `drag_drop`, `match_pair`, `arrange_letters`, `build_word`, `complete_sentence`, `trace_letter`, `listen_choose`, `count_objects`, `number_matching`, `number_line`, `sort_group`, `add_subtract`, `everyday_math`. Seluruh aktivitas drag/trace menyediakan alternatif ketuk/papan ketik.

## 5. Area Pendamping (9 Bagian)
1. Ringkasan (KPI, progres per bidang, riwayat sesi, catatan pendamping)
2. Profil Murid (multi-profil lokal, ubah nama panggilan/mode/avatar/bidang, hapus)
3. Asesmen Awal (lihat hasil & ulangi asesmen)
4. Peta Kompetensi (matriks 29 unit + buka/kunci manual)
5. Laporan Belajar (beridentitas minimal, cetak & unduh `.txt`, tanpa kirim otomatis)
6. Rekomendasi Belajar (unit berikutnya + jadwal ulang berjarak + panduan praktis)
7. Studio Guru (opsional, terpisah dari murid):
   - Modul Ajar Kurikulum Merdeka (templat lokal offline + opsional `gemini-4-carbon` *high thinking*)
   - Kalibrasi & Skor Rubrik (opsional `gemini-decision-1` Decisions API)
   - Media Ajar SVG Berlapis (3 templat lokal offline + opsional `gemini-nano-banana-3` `svg_layering`)
8. Pengaturan (aturan mastery, aksesibilitas, instalasi PWA, ringkasan privasi)
9. Cadangan & Data (ekspor/impor JSON per profil, hapus profil, hapus semua data lokal)

## 6. Batasan yang Disampaikan Secara Jujur
- Latihan menulis pada kanvas (`trace_letter`) memakai konfirmasi mandiri/pendamping dan **tidak** melakukan pengenalan tulisan tangan (OCR/HWR) otomatis.
- Text-to-Speech berjalan 100% offline tanpa API AI melalui Web Speech API dengan normalisasi ejaan abjad dan intonasi bahasa Indonesia (`id-ID`); kualitas suara terbaik diperoleh saat paket suara *Bahasa Indonesia* aktif di perangkat pengguna.
- Fitur AI pada Studio Guru bersifat opsional dan memerlukan koneksi internet serta `GEMINI_API_KEY` di server (`gemini-4-carbon` dan `gemini-nano-banana-3` memerlukan kunci API dengan penagihan aktif).
