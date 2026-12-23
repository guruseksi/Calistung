# ARCHITECTURE — Calistung

## 1. Gambaran Umum
Calistung menggunakan arsitektur **local-first PWA** untuk seluruh pengalaman murid dan pendampingan inti, dipadukan dengan endpoint server tipis opsional khusus Studio Guru.

```text
Browser / PWA (React 19 + Vite 8 + Tailwind CSS v4)
├── App Shell & Mobile-First Roadmap (data-age-mode="early" | "teen")
├── Adaptive Learning Engine (src/features/adaptive-learning/engine.ts) — murni/deterministik
├── Offline Indonesian TTS (src/services/indonesianSpeech.ts + audio.ts) — Web Speech API (id-ID, tanpa API AI)
├── PWA Auto-Update Manager (src/services/pwaUpdate.ts) — virtual:pwa-register + tunda reload saat latihan
├── Curriculum Content (src/content/{reading,writing,numeracy,alphabet,assessment,svgTemplates}) — bundled lokal
├── Local Persistence (src/storage/db.ts + backup.ts) — IndexedDB (calistung_local_db v2)
├── Service Worker & Manifest (vite-plugin-pwa) — precache aset inti, NetworkOnly /api/*
└── Optional Educator Studio ──POST /api/educator/*──▶ Server Proxy
                                                        ├── Lokal/Container: server.ts (Express, port 3000)
                                                        ├── Cloudflare Pages: functions/api/**/*.ts
                                                        └── Shared Core: server/educatorCore.ts (@google/genai)
```

## 2. Penyimpanan Lokal (IndexedDB)
Database: `calistung_local_db` (`DB_VERSION = 2`), tanpa pustaka eksternal. Saat pertama kali dibuka pada perangkat lama yang masih menyimpan `ruangtumbuh_local_db`, data otomatis dimigrasikan satu kali secara atomik ke `calistung_local_db` tanpa menghapus progres pengguna.
- `profiles` — profil murid (nama panggilan, kelas, jenis kelamin, mode usia, avatar, preferensi aksesibilitas, aturan mastery, hasil asesmen awal, daftar unit terbuka manual).
- `progress` — status penguasaan per `profileId::unitId`, akurasi terbaik/terakhir, tahap *spaced practice*, tanggal ulang berikutnya.
- `attempts` — ringkasan tiap sesi latihan yang selesai.
- `answers` — detail jawaban per butir (terhubung atomik melalui `saveAttemptWithAnswers`).
- `notes` — catatan pendamping (observasi, dukungan, target).
- `modules` — draf Modul Ajar Kurikulum Merdeka milik guru.
- `meta` — metadata aplikasi (mis. `active_profile_id`, `migrated_from_legacy_db`).
- `reportArchives` — arsip laporan belajar lokal (retensi 30 hari, siap unduh `.xls`).

Penghapusan profil menggunakan `deleteProfileCascade` yang membersihkan seluruh data terkait profil tersebut secara konsisten. Ekspor/impor memakai format JSON per profil dengan validasi ketat di `src/storage/backup.ts` (batas 5 MB, mengekspor `app: 'CALISTUNG'`, tetap menerima impor cadangan lama `app: 'RUANGTUMBUH'` dan `schemaVersion === 1`, sanitasi karakter kontrol, pencegahan injeksi lintas profil).

## 3. Strategi PWA, Auto-Update & Offline
Dikonfigurasi di `vite.config.ts` (`vite-plugin-pwa`) dan dikelola oleh `src/services/pwaUpdate.ts`:
- `registerType: 'autoUpdate'`, `injectRegister: null` (registrasi eksplisit melalui `virtual:pwa-register`).
- `display: 'standalone'`, `short_name: 'Calistung'`, `id: '/'` (dipertahankan agar PWA yang sudah terinstal menerima pembaruan secara mulus).
- Ikon `any` (`192x192`, `512x512`) dan `maskable` (`512x512`, *safe zone* 68%) terpisah, plus `apple-touch-icon.png` (`180x180`).
- Pemeriksaan pembaruan otomatis saat aplikasi dibuka kembali (`visibilitychange`, jeda minimal 5 menit), saat tersambung internet (`online`), dan tiap 60 menit.
- Saat Service Worker baru aktif (`controllerchange`), reload otomatis ditunda jika murid sedang berada di sesi latihan atau Studio Huruf, serta dilindungi *cooldown* 15 detik (`sessionStorage`) agar tidak terjadi loop reload.
- `dist/assets/aistudio` dihapus otomatis saat build dan `globIgnores: ['**/assets/aistudio/**']` agar lampiran besar tidak ikut di-deploy atau di-precache.
- Rute `/api/.*` menggunakan strategi `NetworkOnly` agar tidak pernah di-cache oleh Service Worker.
- Halaman fallback offline: `/public/offline.html`.

## 4. Server Proxy Opsional (Studio Guru)
Seluruh logika validasi PII, sanitasi SVG, pemetaan error, dan pemanggilan `@google/genai` (`^3.10.0`) berada di `server/educatorCore.ts` dan dibagikan oleh:
- `server.ts` — Express server (port `3000`, `0.0.0.0`, kompatibel dengan `node server.ts` pada Node 22 *type-stripping*, *rate limit* per IP 20 req/menit, batas body `256kb`, `Cache-Control: no-store` pada `/api/*`).
- `functions/api/` — Cloudflare Pages Functions (`health.ts`, `educator/status.ts`, `educator/modul-ajar.ts`, `educator/evaluate.ts`, `educator/layered-svg.ts`).

Endpoint:
- `GET /api/health` — status server & penanda `offlineCore: true`.
- `GET /api/educator/status` — mengembalikan `{ configured: boolean }` tanpa pernah membocorkan kunci API.
- `POST /api/educator/modul-ajar` — `gemini-4-carbon` via `ai.interactions.create` (`thinking_level: 'high'`, `store: false`, `response_format` JSON 5 bagian Kurikulum Merdeka).
- `POST /api/educator/evaluate` — `gemini-decision-1` via `decisionsAi.decisions.create` (`apiVersion: 'v1beta'`, pertanyaan `noul`, `choice`, dan `score` terkalibrasi).
- `POST /api/educator/layered-svg` — `gemini-nano-banana-3` via `imageBetaAi.interactions.create` (`apiVersion: 'v1beta'`, `timeout: 300_000`, `image_config: { task: 'svg_layering' }`, `thinking_level: 'medium'`, `store: false`). Output SVG disanitasi di server dan disanitasi ulang dengan DOMPurify di klien.

## 5. Deployment ke Cloudflare Pages
Konfigurasi siap pakai:
- `wrangler.jsonc` (`name: "calistung"`, `pages_build_output_dir: "./dist"`, `compatibility_flags: ["nodejs_compat"]`).
- `.node-version` (`22`) untuk mengunci versi Node.js saat build.
- `public/_headers` (header keamanan, `no-cache, no-store, must-revalidate` untuk `/`, `/index.html`, `/sw.js`, `/registerSW.js`, `no-cache` untuk `/manifest.webmanifest`, `no-store` untuk `/api/*`, `immutable` untuk `/assets/*`).
- `public/_redirects` (`/* /index.html 200` untuk SPA routing).
- `functions/api/**/*.ts` otomatis dikenali oleh Cloudflare Pages Functions.

Lihat panduan deployment lengkap langkah demi langkah di [README.md](./README.md).
