# Calistung

> *"Setiap Anak Punya Cara dan Waktu untuk Bisa."*

**Calistung** adalah Progressive Web App (PWA) pembelajaran **membaca, menulis, dan berhitung** berbahasa Indonesia untuk siswa **Kelas 1–6 SD** (29 unit bertahap, 240 soal latihan, 11 butir asesmen awal, serta Studio Huruf A–Z). Dirancang **mobile-first**, **offline-first**, adaptif, ringan, dan bebas akun daring.

## Fitur Inti
- **Peta Belajar Bertahap (29 Unit)**: Membaca (`read-a0`–`read-a10`), Menulis (`write-b0`–`write-b8`), dan Berhitung (`num-c0`–`num-c8`), plus Studio Huruf A–Z.
- **Suara Baca Indonesia 100% Offline (Tanpa API AI)**: memakai Web Speech API bawaan perangkat (`id-ID`) dengan normalisasi ejaan abjad (`B` → *be*, `C` → *ce*, `R` → *er*, dst.), pemenggalan suku kata berjeda, penjagaan kata ulang (`anak-anak`, `titik-titik`, `rata-ratanya`), angka desimal/pecahan/Rupiah/operator matematika, dan intonasi kalimat tanya/seru/pernyataan. **Tidak** memerlukan `GEMINI_API_KEY` dan **tidak** mengirim teks ke server mana pun.
- **Penyimpanan Lokal Aman**: tersimpan di IndexedDB (`calistung_local_db`), dilengkapi migrasi otomatis satu kali dari data lama (`ruangtumbuh_local_db`) dan kompatibilitas impor cadangan JSON lama.
- **Auto-Update PWA Aman**: setiap pembaruan yang di-deploy otomatis terdeteksi saat aplikasi dibuka ulang, kembali online, atau tiap 60 menit; pemuatan ulang ditunda bila murid sedang mengerjakan latihan atau berada di Studio Huruf.
- **Area Pendamping & Studio Guru**: laporan belajar tersimpan 30 hari siap unduh `.xls`, cadangan/pulihkan JSON, serta Studio Guru offline (templat Modul Ajar Kurikulum Merdeka & 3 templat SVG Nusantara; fitur AI tambahan bersifat **opsional**).

## Menjalankan Secara Lokal
Prasyarat: **Node.js 22** (terkunci di `.node-version`).
```bash
npm install
npm run dev
```
Aplikasi berjalan di `http://localhost:3000`.

## Pengujian, Lint & Build
```bash
npm test          # Uji unit mesin adaptif, roadmap, shuffle, arsip laporan, TTS Indonesia & PWA update
npm run lint      # Pemeriksaan TypeScript (tsc --noEmit)
npm run build     # Build produksi + PWA ke folder dist/
```

Menjalankan hasil build produksi secara lokal:
```bash
NODE_ENV=production npm start
```

---

## Panduan Deploy ke Cloudflare Pages (Auto-Deploy Git + Auto-Update PWA)

Repositori ini sudah dikonfigurasi penuh untuk Cloudflare Pages dengan nama proyek **`inkusi`**:
- `wrangler.jsonc` — `name: "inkusi"`, `pages_build_output_dir: "./dist"`, `compatibility_flags: ["nodejs_compat"]`.
- `.node-version` — mengunci versi Node.js **`22`**.
- `public/_headers` — header keamanan + `no-cache, no-store, must-revalidate` untuk `/`, `/index.html`, `/sw.js`, `/registerSW.js`, `no-cache` untuk `/manifest.webmanifest`, serta `immutable` untuk `/assets/*` ber-hash agar pembaruan langsung diterima tanpa cache basi.
- `public/_redirects` — `/* /index.html 200` untuk routing SPA.
- `functions/api/**/*.ts` — endpoint ringan Cloudflare Pages Functions (`/api/health` dan `/api/educator/*` opsional).

### Persiapan
1. Akun **GitHub** (atau GitLab) gratis.
2. Akun **Cloudflare** gratis di `https://dash.cloudflare.com`.
3. **Tidak perlu** API key atau kartu kredit untuk seluruh fitur murid, laporan, dan suara baca bahasa Indonesia.

### Langkah 1 — Unggah (Push) Kode ke GitHub
Pastikan file berikut berada langsung di **folder akar (root)** repositori (bukan di dalam subfolder tambahan):
`package.json`, `wrangler.jsonc`, `.node-version`, `vite.config.ts`, `index.html`, `public/`, `src/`, `functions/`, dan `server/`.

```bash
git init
git branch -M main
git add .
git commit -m "chore: initial calistung release"
git remote add origin https://github.com/USERNAME/calistung.git
git push -u origin main
```

### Langkah 2 — Hubungkan Repositori ke Cloudflare Pages
1. Masuk ke dashboard Cloudflare (`https://dash.cloudflare.com`).
2. Di menu kiri, pilih **Compute (Workers)** → **Workers & Pages**.
3. Klik **Create** → pilih tab **Pages** (**penting**: jangan pilih tab *Workers*!).
4. Pada bagian *Connect to Git*, klik **Import an existing Git repository**.
5. Otorisasi akun GitHub Anda, lalu pilih repositori **`guruseksi/Calistung`**, dan klik **Begin setup**.

### Langkah 3 — Isi Pengaturan Build Persis Berikut
| Kolom | Nilai yang Diisi |
| :--- | :--- |
| **Project name** | `inkusi` *(wajib sama persis dengan `wrangler.jsonc`)* |
| **Production branch** | `main` |
| **Framework preset** | `None` |
| **Build command** | `bun run build` *(atau `npm run build` bila tidak memakai Bun)* |
| **Build output directory** | `dist` |
| **Root directory** | *(biarkan kosong)* |

> **Penting (hindari error `code: 8000007`)**: pastikan **Project name** di dashboard Cloudflare Pages persis **`inkusi`** (domain bawaan Cloudflare: **`https://inkusi.pages.dev`**). Jika proyek di dashboard Anda memakai ejaan lain (misalnya `inkulsi` atau `inklusi`), samakan baris `"name"` di `wrangler.jsonc` agar 100% identik.

### Langkah 4 — Atur Environment Variables
Buka bagian **Environment variables (advanced)** lalu tambahkan untuk **Production**:
1. **Wajib**:
   - Variable name: `NODE_VERSION`
   - Value: `22`
2. **Opsional (hanya jika ingin mengaktifkan tombol AI di Studio Guru)**:
   - Variable name: `GEMINI_API_KEY`
   - Value: kunci API Gemini Anda
   - Type: pilih **Secret** (terenkripsi)
   - *Catatan: suara baca bahasa Indonesia dan seluruh aktivitas murid berjalan 100% offline **tanpa** variabel ini.*

Klik **Save and Deploy**, lalu tunggu 1–3 menit sampai status berubah menjadi **Success**.

### Langkah 5 — Pastikan Auto-Deploy Git & Auto-Update PWA Aktif
1. Buka proyek **inkusi** → **Settings** → **Builds & deployments** (atau **Builds**).
2. Pastikan **Branch control** → **Production branch** adalah `main` dan **Automatic deployments** dalam keadaan **Enabled / Aktif**.
3. Mulai sekarang, setiap kali Anda mengubah kode lalu menjalankan:
   ```bash
   git add .
   git commit -m "feat: pembaruan materi atau tampilan"
   git push origin main
   ```
   Cloudflare Pages otomatis membangun ulang dan menayangkan versi terbaru ke `https://inkusi.pages.dev`.
4. **Pembaruan pada HP/PWA yang sudah terinstal**:
   - Karena `sw.js`, `registerSW.js`, dan `index.html` disajikan tanpa cache basi, perangkat otomatis memeriksa versi baru saat pengguna membuka ulang aplikasi, saat tersambung kembali ke internet, atau tiap 60 menit.
   - Jika anak **tidak** sedang mengerjakan soal, aplikasi otomatis menyegarkan diri satu kali ke versi baru.
   - Jika anak **sedang** mengerjakan latihan atau berada di Studio Huruf, pemuatan ulang otomatis **ditunda** sampai anak keluar ke peta belajar agar progres tidak hilang.
   - Pengguna tidak perlu mencopot atau menginstal ulang aplikasi, dan progres belajar lokal tetap aman.

### Langkah 6 — Verifikasi Setelah Deploy
1. Buka URL produksi `https://inkusi.pages.dev` (atau domain kustom Anda) dan pastikan halaman depan tampil normal.
2. Buka `https://inkusi.pages.dev/api/health` — pastikan mengembalikan JSON:
   ```json
   {"status":"ok","app":"CALISTUNG","offlineCore":true}
   ```
3. Uji tombol **Dengar** pada pengaturan atau soal — pastikan suara keluar tanpa error jaringan (tidak ada permintaan ke `/api/tts`).
4. Pasang aplikasi di ponsel untuk memastikan PWA bekerja:
   - **Android (Chrome/Edge)**: buka URL HTTPS → ketuk menu titik tiga → **Instal aplikasi**.
   - **iPhone/iPad (Safari)**: buka URL HTTPS → ketuk **Bagikan (Share)** → **Tambahkan ke Layar Utama**.
5. Lakukan satu commit kecil dan `git push origin main`, lalu cek tab **Deployments** di Cloudflare Pages untuk memastikan build baru terpicu otomatis.

### Alternatif Deploy Tanpa GitHub
- **Via Wrangler CLI** (mendukung `functions/api/*`, `_headers`, dan `_redirects`):
  ```bash
  bun run build
  npx wrangler pages deploy dist --project-name=inkusi
  ```
- **Via Direct Upload** (unggah folder `dist/` di dashboard): hanya menayangkan berkas statis (fitur murid, TTS offline, laporan, dan Studio Guru templat offline tetap bekerja penuh), **namun** `functions/api/*` (`/api/health` & `/api/educator/*`) **tidak** ikut ter-deploy. Untuk auto-deploy dan fungsi penuh, tetap gunakan koneksi GitHub.

### Memasang Domain Sendiri (Opsional)
Buka proyek **inkusi** → **Custom domains** → **Set up a custom domain** → masukkan domain Anda (mis. `calistung.sekolah.sch.id`) → ikuti petunjuk penambahan data DNS `CNAME` hingga sertifikat SSL/HTTPS aktif.

### Pemecahan Masalah (Troubleshooting)
- **Error `code: 8000007` (Project not found)**: pastikan **Project name** di dashboard Cloudflare Pages persis **`inkusi`** (huruf kecil semua), sama dengan field `"name"` di `wrangler.jsonc`.
- **Error versi Node saat build**: pastikan `NODE_VERSION` = `22` terpasang di *Settings → Environment variables* (Production) dan file `.node-version` ikut ter-push ke GitHub.
- **Error `bun.lock` saat install dependensi**: jika Cloudflare mencoba memasang dependensi dengan Bun lalu gagal, hapus file `bun.lock` di repositori GitHub Anda dan push ulang agar Cloudflare memakai `npm`.
- **PWA di HP lama belum langsung berubah setelah push**: pastikan deploy di Cloudflare sudah berstatus **Success**, lalu tutup penuh aplikasi (swipe away) dan buka kembali saat HP terhubung internet (tunggu beberapa detik agar Service Worker selesai mengunduh versi baru).
- **Suara bahasa Indonesia terdengar kaku atau memakai aksen Inggris**: unduh/aktifkan paket suara **Bahasa Indonesia (id-ID)** pada pengaturan *Text-to-Speech* perangkat (Android: *Setelan → Aksesibilitas → Output text-to-speech → Bahasa Indonesia*; Windows/macOS: *Pengaturan Bahasa & Ucapan → tambahkan suara Indonesian*).

---

## Dokumentasi Lainnya
- [PRD.md](./PRD.md) — Tujuan produk, pedagogi, dan batasan.
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Arsitektur, skema IndexedDB, dan strategi PWA.
- [CONTENT_GUIDE.md](./CONTENT_GUIDE.md) — Panduan kurikulum dan cara menambah unit.
- [PRIVACY.md](./PRIVACY.md) — Kebijakan privasi dan pelindungan data anak.
- [QA_CHECKLIST.md](./QA_CHECKLIST.md) — Daftar pemeriksaan mutu.
