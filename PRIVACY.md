# PRIVACY — Calistung

## 1. Landasan Desain
Calistung dirancang dengan pendekatan **minimisasi data** dan **local-first** yang selaras dengan prinsip pelindungan data dan anak di ruang digital:
- **UU No. 27 Tahun 2022** tentang Pelindungan Data Pribadi (UU PDP)
- **PP No. 17 Tahun 2025** tentang Tata Kelola Penyelenggaraan Sistem Elektronik dalam Pelindungan Anak
- **Permenkomdigi No. 9 Tahun 2026** tentang ketentuan pelindungan anak pada layanan digital

## 2. Data yang Disimpan Secara Lokal
Seluruh data murid disimpan **hanya di browser perangkat pengguna** melalui IndexedDB (`calistung_local_db`):
- Nama panggilan (tidak meminta nama lengkap, NISN, alamat, tanggal lahir, email, atau nomor telepon).
- Mode usia (`early` atau `teen`), avatar, bidang fokus, preferensi aksesibilitas, dan aturan penguasaan.
- Hasil asesmen awal, progres unit, riwayat sesi, jawaban latihan, dan catatan pendamping.
- Draf Modul Ajar milik guru (jika dibuat).

Aplikasi ini **tidak** menggunakan iklan, pelacak analitik pihak ketiga, *fingerprinting*, profil perilaku komersial, atau sinkronisasi awan otomatis.

## 3. Batas Privasi Fitur Studio Guru (Opsional · Online)
Fitur AI pada Studio Guru (Modul Ajar, Kalibrasi Rubrik, dan SVG Berlapis) **hanya** berada di dalam Area Pendamping yang terpisah dari Area Murid dan **hanya** berjalan ketika pendamping menekan tombol kirim secara sadar.
- Tidak ada profil, nama panggilan, jawaban, catatan, atau progres murid yang pernah dikirim ke endpoint `/api/educator/*`.
- Baik klien maupun server memeriksa pola data sensitif (alamat email, nomor telepon Indonesia, dan deretan 16 digit menyerupai NIK) dan menolak pengiriman jika terdeteksi.
- Panggilan Gemini menggunakan `store: false` agar prompt tidak disimpan di sisi server model untuk pembuatan ulang sesi.
- `GEMINI_API_KEY` hanya disimpan di sisi server (Secrets) dan tidak pernah dikirim ke browser.

### 3.1. Suara Baca Indonesia (100% Offline · Tanpa API AI)
Seluruh fitur suara baca pada tombol **Dengar** dan Studio Huruf dijalankan langsung di perangkat pengguna menggunakan **Web Speech API** (`id-ID`) dengan modul normalisasi ejaan abjad dan intonasi bahasa Indonesia (`src/services/indonesianSpeech.ts`).
- **Tidak ada** teks materi, sapaan, nama panggilan, atau jawaban anak yang dikirim ke server atau API AI mana pun untuk menghasilkan suara.
- Fitur suara tetap berjalan penuh saat offline dan tanpa `GEMINI_API_KEY`.

## 4. Batasan Teknis yang Perlu Dipahami Pendamping
- **Penyimpanan Lokal**: menghapus data situs/cache browser atau mengganti perangkat akan menghapus progres belajar kecuali pendamping sudah mengekspor berkas cadangan JSON terlebih dahulu.
- **Gerbang Pendamping**: tantangan perkalian pada gerbang pendamping hanyalah pembatas penggunaan harian agar anak tidak masuk secara tidak sengaja, **bukan** autentikasi kriptografis atau perlindungan terhadap pengguna dengan akses teknis ke perangkat.
- **Laporan & Cadangan**: ekspor cadangan JSON dan unduhan laporan bersifat manual dan tidak dienkripsi oleh aplikasi; simpan berkas di lokasi yang aman.

## 5. Hak Kontrol & Penghapusan
Pendamping dapat kapan saja melalui **Area Pendamping → Cadangan & Data**:
- Mengekspor satu profil dalam format JSON.
- Mengimpor kembali profil dari berkas JSON yang valid.
- Menghapus satu profil beserta seluruh progres, jawaban, dan catatannya secara permanen.
- Menghapus seluruh data lokal aplikasi dari perangkat.
