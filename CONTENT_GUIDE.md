# CONTENT_GUIDE — Calistung

## 1. Struktur Kurikulum
Seluruh materi inti tersimpan lokal di `src/content/` dan dibundel langsung ke dalam PWA agar dapat diakses tanpa internet:
- `src/content/reading/units.ts` — **11 unit** (`read-a0` s.d. `read-a10`).
- `src/content/writing/units.ts` — **9 unit** (`write-b0` s.d. `write-b8`).
- `src/content/numeracy/units.ts` — **9 unit** (`num-c0` s.d. `num-c8`).
- `src/content/alphabet.ts` — **Studio Huruf A–Z** lengkap (26 huruf, pengelompokan tahap, latihan dengar & tulis).
- `src/content/assessment.ts` — **11 butir** asesmen awal bertingkat.
- `src/content/svgTemplates.ts` — **3 templat** media ajar SVG berlapis bertema Nusantara (offline).

## 2. Pedoman Bahasa & Gaya
- **Inklusif & Bermartabat**: hindari label seperti "lambat", "bodoh", "salah besar", atau nada meremehkan.
- **Varian Usia**: sediakan `promptTeen` / `titleTeen` / `descriptionTeen` bila konteks usia dini terlalu kekanak-kanakan bagi pembelajar 9–15 tahun.
- **Konteks Nusantara & Keseharian**: gunakan contoh nyata yang dekat dengan murid Indonesia (Rupiah, jadwal transportasi, buah lokal, pasar tradisional, permainan daerah, kuliner, batik, angklung).
- **Audio Ramah**: setiap `QuestionItem` wajib memiliki `audioText` berbahasa Indonesia yang jelas untuk dibacakan oleh Web Speech API.

## 3. Cara Menambah Unit Baru
1. Tambahkan objek `LearningUnit` sesuai tipe di `src/models/types.ts`.
2. Pastikan setiap unit memiliki:
   - `id` unik (mis. `read-a8`), `domain`, `level`, `order`, `prerequisites`.
   - `example` dan `demonstration` bertahap sebelum latihan.
   - Minimal 4–5 `questions` dengan **minimal 3 tipe aktivitas (`ActivityType`) berbeda**.
   - `hint`, `stepHint`, `explanation`, dan `positiveFeedback` pada tiap soal.
   - Kunci jawaban (`correctAnswer`) yang valid dan cocok dengan `options` (atau `__ALL_MATCHED__` untuk `match_pair`/`sort_group`/`drag_drop`/`number_matching`, atau `__TRACED_SELF_CHECK__` untuk `trace_letter`).
3. Jalankan `npm test` — pengujian otomatis akan memverifikasi ID unik, jumlah tipe aktivitas per unit, validitas prasyarat, serta kecocokan kunci jawaban.

## 4. Format Modul Ajar Kurikulum Merdeka (Studio Guru)
Modul ajar yang disusun di Studio Guru mengikuti 5 bagian baku berbasis **pembelajaran mendalam** dan wajib mengintegrasikan **kearifan lokal**:
1. Identitas Modul (Jenjang, Kelas, Materi, Alokasi Waktu)
2. Tujuan Pembelajaran
3. Pemahaman Bermakna & Pertanyaan Pemantik
4. Langkah-Langkah Pembelajaran (Pendahuluan, Inti, Penutup) terintegrasi Kearifan Lokal
5. Rencana Asesmen (Formatif & Sumatif)
