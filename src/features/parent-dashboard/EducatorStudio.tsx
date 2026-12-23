import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Printer,
  Scale,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { EducatorModuleDraft } from '../../models/types';
import { useApp } from '../../app/AppContext';
import { createId } from '../../storage/db';
import { detectSensitivePii } from '../../services/privacy';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { ConfirmationDialog, EmptyState, ErrorState, ProgressIndicator } from '../../components/CommonUI';
import { LayeredSvgStudio } from './LayeredSvgStudio';

type StudioTab = 'modul' | 'evaluasi' | 'svg';

interface DecisionNoulResult {
  key: string;
  label: string;
  noul: number;
  confidence: number;
}

interface DecisionChoiceResult {
  key: string;
  label: string;
  choice: string;
  choiceLabel: string;
  confidence: number;
  probabilities: Array<{ id: string; label: string; probability: number }>;
}

interface DecisionScoreResult {
  key: string;
  label: string;
  score: number;
  maxIndex: number;
  confidence: number;
  topLevelLabel: string;
  legend: Array<{ index: number; label: string; probability: number }>;
}

interface EvaluationResponse {
  model: string;
  totalOutputTokens: number;
  noul: DecisionNoulResult[];
  choice: DecisionChoiceResult[];
  score: DecisionScoreResult[];
  error?: string;
}

const JENJANG_OPTIONS = [
  'PAUD / TK (Fondasi)',
  'SD / MI — Fase A (Kelas 1–2)',
  'SD / MI — Fase B (Kelas 3–4)',
  'SD / MI — Fase C (Kelas 5–6)',
  'SMP / MTs — Fase D (Kelas 7–9)',
  'Pendidikan Kesetaraan (Paket A / B)',
];

function buildOfflineManualDraft(meta: {
  jenjang: string;
  kelas: string;
  materi: string;
  alokasiWaktu: string;
  kearifanLokal: string;
}): EducatorModuleDraft {
  const now = new Date().toISOString();
  const materi = meta.materi.trim() || 'Membaca dan Memahami Informasi Sehari-hari';
  const kearifan = meta.kearifanLokal.trim() || 'Budaya dan aktivitas keseharian masyarakat setempat';
  const jenjang = meta.jenjang.trim() || JENJANG_OPTIONS[1];
  const kelas = meta.kelas.trim() || 'Sesuai kesiapan belajar';
  const alokasi = meta.alokasiWaktu.trim() || '2 × 35 menit';

  return {
    id: createId('mod'),
    title: `Modul Ajar: ${materi}`,
    jenjang,
    kelas,
    materi,
    alokasiWaktu: alokasi,
    kearifanLokal: kearifan,
    identitas: `Jenjang: ${jenjang}\nKelas / Kelompok: ${kelas}\nMateri Pokok: ${materi}\nAlokasi Waktu: ${alokasi}\nKonteks Kearifan Lokal: ${kearifan}\nPendekatan: Pembelajaran Mendalam (berkesadaran, bermakna, menggembirakan)`,
    tujuanPembelajaran: `1. Peserta didik mampu memahami konsep inti "${materi}" secara bertahap dan percaya diri.\n2. Peserta didik mampu menerapkan keterampilan "${materi}" dalam contoh nyata yang berkaitan dengan ${kearifan}.\n3. Peserta didik mampu merefleksikan cara belajar yang paling membantu dirinya.`,
    pemahamanBermakna: `Memahami "${materi}" membantu peserta didik berkomunikasi, mengambil keputusan sehari-hari, serta lebih menghargai kekayaan ${kearifan} di lingkungan sekitarnya.`,
    pertanyaanPemantik: `1. Pernahkah kamu melihat atau mengalami hal yang berkaitan dengan ${kearifan} di sekitar rumahmu?\n2. Bagian mana dari "${materi}" yang paling ingin kamu kuasai hari ini?\n3. Bagaimana cara sederhana kita menghubungkan "${materi}" dengan kehidupan sehari-hari?`,
    pendahuluan: `1. (Berkesadaran) Sapa peserta didik dengan hangat, pastikan kesiapan fisik/emosi, dan sepakati suasana belajar yang aman tanpa tekanan waktu.\n2. (Apersepsi Lokal) Tampilkan benda nyata, gambar, atau cerita singkat tentang ${kearifan} yang dekat dengan keseharian murid.\n3. Ajukan pertanyaan pemantik dan sampaikan tujuan belajar dengan bahasa singkat serta contoh visual.`,
    inti: `1. (Memahami — Eksplorasi Konkret) Kenalkan "${materi}" melalui contoh bertahap dari konteks ${kearifan} (konkret → visual → simbol). Guru memberi demonstrasi perlahan.\n2. (Mengaplikasi — Latihan Terbimbing & Mandiri) Peserta didik mencoba latihan singkat yang disesuaikan tingkat kesiapannya:\n   - Dukungan ekstra: pecah langkah menjadi bagian kecil, gunakan bantuan visual/audio dan pilihan terbatas.\n   - Pengayaan: minta murid membuat contoh baru berbasis ${kearifan}.\n3. (Menggembirakan — Berbagi) Ajak peserta didik menjelaskan hasil kerjanya secara lisan, tertulis, atau visual tanpa membandingkan dengan teman lain.`,
    penutup: `1. (Merefleksi) Ajak peserta didik menyebutkan satu hal yang sudah dipahami hari ini dan satu hal yang ingin dilatih lagi.\n2. Berikan umpan balik positif yang spesifik pada usaha dan strategi belajar murid.\n3. Kaitkan kembali pembelajaran dengan aktivitas sederhana bersama keluarga terkait ${kearifan} di rumah.`,
    asesmenFormatif: `- Observasi proses selama latihan terbimbing (kemandirian, kebutuhan petunjuk, kepercayaan diri).\n- Pertanyaan lisan singkat dan cek pemahaman di tengah kegiatan (bukan ujian berbatas waktu).\n- Refleksi diri murid di akhir sesi (mis. "Sudah paham", "Perlu latihan lagi").`,
    asesmenSumatif: `- Tugas unjuk kerja sederhana di akhir rangkaian pertemuan: menyelesaikan 3–5 soal/tugas "${materi}" dengan konteks ${kearifan}.\n- Rubrik deskriptif 3 tingkat: Mulai Berkembang (memerlukan panduan langkah), Berkembang (mandiri pada contoh dasar), Cakap (konsisten dan mampu menjelaskan kembali).\n- Catatan: Hasil asesmen digunakan untuk menata pendampingan belajar, bukan memberi label permanen.`,
    source: 'manual_template',
    createdAt: now,
    updatedAt: now,
  };
}

function formatDraftAsText(d: EducatorModuleDraft): string {
  return [
    `MODUL AJAR KURIKULUM MERDEKA — CALISTUNG`,
    `Sumber: ${d.source === 'ai_generated' ? 'Disusun dengan Gemini 4 Carbon (High Thinking) & ditinjau guru' : 'Templat Lokal / Editor Manual'}`,
    `============================================================`,
    ``,
    `1. IDENTITAS MODUL`,
    d.identitas,
    ``,
    `2. TUJUAN PEMBELAJARAN`,
    d.tujuanPembelajaran,
    ``,
    `3. PEMAHAMAN BERMAKNA`,
    d.pemahamanBermakna,
    ``,
    `   PERTANYAAN PEMANTIK`,
    d.pertanyaanPemantik,
    ``,
    `4. LANGKAH-LANGKAH PEMBELAJARAN (TERINTEGRASI KEARIFAN LOKAL)`,
    `   [A] Pendahuluan`,
    d.pendahuluan,
    ``,
    `   [B] Inti`,
    d.inti,
    ``,
    `   [C] Penutup`,
    d.penutup,
    ``,
    `5. RENCANA ASESMEN`,
    `   [A] Asesmen Formatif`,
    d.asesmenFormatif,
    ``,
    `   [B] Asesmen Sumatif`,
    d.asesmenSumatif,
  ].join('\n');
}

function parseMarkdownModuleFallback(raw: string): Partial<EducatorModuleDraft> {
  const grab = (start: RegExp, end: RegExp) => {
    const m = raw.match(start);
    if (!m || m.index === undefined) return '';
    const slice = raw.slice(m.index + m[0].length);
    const e = slice.search(end);
    return (e >= 0 ? slice.slice(0, e) : slice).trim();
  };
  return {
    identitas: grab(/identitas modul[:\s*-]*/i, /tujuan pembelajaran/i) || undefined,
    tujuanPembelajaran: grab(/tujuan pembelajaran[:\s*-]*/i, /pemahaman bermakna/i) || undefined,
    pemahamanBermakna: grab(/pemahaman bermakna[:\s*-]*/i, /pertanyaan pemantik/i) || undefined,
    pertanyaanPemantik: grab(/pertanyaan pemantik[:\s*-]*/i, /langkah[- ]langkah pembelajaran/i) || undefined,
    pendahuluan: grab(/pendahuluan[:\s*-]*/i, /\binti\b|kegiatan inti/i) || undefined,
    inti: grab(/(?:kegiatan )?inti[:\s*-]*/i, /penutup/i) || undefined,
    penutup: grab(/penutup[:\s*-]*/i, /rencana asesmen|asesmen formatif/i) || undefined,
    asesmenFormatif: grab(/asesmen formatif[:\s*-]*/i, /asesmen sumatif/i) || undefined,
    asesmenSumatif: grab(/asesmen sumatif[:\s*-]*/i, /$/i) || undefined,
  };
}

export const EducatorStudio: React.FC = () => {
  const { moduleDrafts, upsertModuleDraft, removeModuleDraft } = useApp();
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<StudioTab>('modul');
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  // Modul Ajar form state
  const [jenjang, setJenjang] = useState(JENJANG_OPTIONS[2]);
  const [kelas, setKelas] = useState('Kelas 4');
  const [materi, setMateri] = useState('Menentukan ide pokok dan informasi penting dari teks bacaan');
  const [alokasiWaktu, setAlokasiWaktu] = useState('2 × 35 menit');
  const [kearifanLokal, setKearifanLokal] = useState('Pasar tradisional & kuliner daerah setempat');
  const [draft, setDraft] = useState<EducatorModuleDraft | null>(() => moduleDrafts[0] ?? null);
  const [modulLoading, setModulLoading] = useState(false);
  const [modulError, setModulError] = useState<string | null>(null);
  const [modulNotice, setModulNotice] = useState<string | null>(null);
  const [deleteDraftId, setDeleteDraftId] = useState<string | null>(null);

  // Decisions API state
  const [evalText, setEvalText] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<EvaluationResponse | null>(null);

  useEffect(() => {
    if (!isOnline) {
      setServerConfigured(null);
      return;
    }
    let cancelled = false;
    fetch('/api/educator/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (!cancelled && data && typeof data.configured === 'boolean') {
          setServerConfigured(data.configured);
        }
      })
      .catch(() => {
        if (!cancelled) setServerConfigured(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const handleCreateOfflineDraft = () => {
    setModulError(null);
    const created = buildOfflineManualDraft({ jenjang, kelas, materi, alokasiWaktu, kearifanLokal });
    setDraft(created);
    setModulNotice('Draf dibuat dari templat lokal offline. Silakan sunting sesuai kebutuhan kelas lalu simpan.');
  };

  const handleGenerateModuleAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setModulError(null);
    setModulNotice(null);

    const combined = `${jenjang} ${kelas} ${materi} ${alokasiWaktu} ${kearifanLokal}`;
    const pii = detectSensitivePii(combined);
    if (pii) {
      setModulError(pii);
      return;
    }
    if (!materi.trim() || !kearifanLokal.trim()) {
      setModulError('Isi materi dan konteks kearifan lokal terlebih dahulu.');
      return;
    }
    if (!isOnline) {
      setModulError('Pembuatan modul dengan Gemini memerlukan koneksi internet. Gunakan tombol Templat Lokal (Offline) untuk menyusun modul tanpa internet.');
      return;
    }

    setModulLoading(true);
    try {
      const res = await fetch('/api/educator/modul-ajar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jenjang: jenjang.trim(),
          kelas: kelas.trim(),
          materi: materi.trim(),
          alokasiWaktu: alokasiWaktu.trim(),
          kearifanLokal: kearifanLokal.trim(),
        }),
      });
      const data = (await res.json()) as {
        module?: Partial<EducatorModuleDraft>;
        rawText?: string;
        error?: string;
      };
      if (!res.ok || (!data.module && !data.rawText)) {
        setModulError(data.error ?? `Permintaan gagal (status ${res.status}).`);
        return;
      }

      const now = new Date().toISOString();
      const base = buildOfflineManualDraft({ jenjang, kelas, materi, alokasiWaktu, kearifanLokal });
      const parsed = data.module ?? (data.rawText ? parseMarkdownModuleFallback(data.rawText) : {});
      const built: EducatorModuleDraft = {
        ...base,
        ...parsed,
        id: createId('mod'),
        title: parsed.title?.trim() || `Modul Ajar: ${materi.trim()}`,
        identitas: parsed.identitas?.trim() || (data.rawText ? data.rawText : base.identitas),
        source: 'ai_generated',
        createdAt: now,
        updatedAt: now,
      };
      setDraft(built);
      setModulNotice('Modul ajar berhasil disusun oleh Gemini 4 Carbon (High Thinking). Tinjau kembali lalu simpan ke perangkat.');
    } catch (err) {
      setModulError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setModulLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    const stamped: EducatorModuleDraft = { ...draft, updatedAt: new Date().toISOString() };
    await upsertModuleDraft(stamped);
    setDraft(stamped);
    setModulNotice('Draf modul ajar tersimpan di perangkat ini (IndexedDB).');
  };

  const handleDownloadDraftTxt = () => {
    if (!draft) return;
    const blob = new Blob([formatDraftAsText(draft)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `modul-ajar-${draft.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const updateDraftField = (key: keyof EducatorModuleDraft, value: string) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleEvaluateText = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvalError(null);
    setEvalResult(null);
    const trimmed = evalText.trim();
    if (trimmed.length < 20) {
      setEvalError('Masukkan minimal 20 karakter teks bacaan, instruksi, atau modul ajar yang ingin dievaluasi.');
      return;
    }
    const pii = detectSensitivePii(trimmed);
    if (pii) {
      setEvalError(pii);
      return;
    }
    if (!isOnline) {
      setEvalError('Evaluasi rubrik dengan Gemini Decisions API memerlukan koneksi internet.');
      return;
    }

    setEvalLoading(true);
    try {
      const res = await fetch('/api/educator/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });
      const data = (await res.json()) as EvaluationResponse;
      if (!res.ok || data.error) {
        setEvalError(data.error ?? `Evaluasi gagal (status ${res.status}).`);
        return;
      }
      setEvalResult(data);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setEvalLoading(false);
    }
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'modul', label: 'Modul Ajar', icon: FileText },
    { id: 'evaluasi', label: 'Kalibrasi & Rubrik', icon: Scale },
    { id: 'svg', label: 'Media SVG Berlapis', icon: Layers },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print space-y-2">
        <h1 className="text-2xl font-bold text-ink">Studio Guru &amp; Pendamping</h1>
        <p className="text-sm text-ink-muted max-w-3xl">
          Ruang bantu opsional untuk menyiapkan Modul Ajar Kurikulum Merdeka berbasis kearifan lokal, memeriksa rubrik keterbacaan, dan menyunting media ajar SVG berlapis. Alat inti murid tetap berjalan 100% lokal dan offline.
        </p>
      </div>

      <div className="no-print rt-subtle-panel p-4 flex items-start gap-3 text-xs sm:text-sm text-ink-muted">
        <ShieldAlert className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p>
            <strong className="text-ink">Batas Privasi Ketat:</strong> Nama panggilan, profil, jawaban, dan progres murid tidak pernah dikirim ke server. Saat memakai fitur online opsional, jangan masukkan nama lengkap anak, nomor telepon, email, atau NIK.
          </p>
          {serverConfigured === false && (
            <p className="text-warm">
              Kunci API Gemini belum terpasang di server. Alat offline (Templat Modul Ajar Lokal &amp; 3 Templat SVG Nusantara) tetap siap dipakai langsung. Untuk mengaktifkan fitur AI opsional, atur <code className="font-mono">GEMINI_API_KEY</code> pada <strong>Settings &gt; Secrets</strong> atau Cloudflare Pages Secrets.
            </p>
          )}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Alat Studio Guru"
        className="no-print flex flex-wrap gap-1 border-b border-border"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                active
                  ? 'border-accent text-accent font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'modul' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleGenerateModuleAi(e)} className="no-print rt-card-flat p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">Susun Modul Ajar Kurikulum Merdeka</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Menggunakan prinsip pembelajaran mendalam (berkesadaran, bermakna, menggembirakan) dengan format baku 5 bagian terintegrasi kearifan lokal.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mod-jenjang" className="block text-xs font-semibold text-ink mb-1">
                  Jenjang / Fase
                </label>
                <select
                  id="mod-jenjang"
                  value={jenjang}
                  onChange={(e) => setJenjang(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                >
                  {JENJANG_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mod-kelas" className="block text-xs font-semibold text-ink mb-1">
                  Kelas / Kelompok Belajar
                </label>
                <input
                  id="mod-kelas"
                  type="text"
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  maxLength={80}
                  placeholder="Contoh: Kelas 1 atau Kelas 7 (penguatan literasi)"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="mod-materi" className="block text-xs font-semibold text-ink mb-1">
                  Materi Pokok
                </label>
                <input
                  id="mod-materi"
                  type="text"
                  value={materi}
                  onChange={(e) => setMateri(e.target.value)}
                  maxLength={180}
                  placeholder="Contoh: Penjumlahan sederhana atau membaca jadwal"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="mod-waktu" className="block text-xs font-semibold text-ink mb-1">
                  Alokasi Waktu
                </label>
                <input
                  id="mod-waktu"
                  type="text"
                  value={alokasiWaktu}
                  onChange={(e) => setAlokasiWaktu(e.target.value)}
                  maxLength={80}
                  placeholder="Contoh: 2 × 35 menit"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="mod-lokal" className="block text-xs font-semibold text-ink mb-1">
                  Kearifan Lokal Daerah (budaya, sejarah, seni, kuliner, atau ekonomi)
                </label>
                <input
                  id="mod-lokal"
                  type="text"
                  value={kearifanLokal}
                  onChange={(e) => setKearifanLokal(e.target.value)}
                  maxLength={220}
                  placeholder="Contoh: Permainan congklak, tenun ikat, subak Bali, atau kuliner pempek"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCreateOfflineDraft}
                className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm font-semibold inline-flex items-center gap-2"
              >
                <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Buat dari Templat Lokal (Offline)</span>
              </button>
              <button
                type="submit"
                disabled={modulLoading}
                className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {modulLoading
                    ? 'Menyusun dengan Gemini 4 Carbon...'
                    : 'Susun dengan Gemini 4 Carbon (High Thinking · Online)'}
                </span>
              </button>
            </div>
            <p className="text-xs text-ink-muted">
              Tombol Gemini 4 Carbon bersifat opsional dan memerlukan kunci API berbayar yang dikonfigurasi di server.
            </p>

            {modulError && <ErrorState message={modulError} />}
            {modulNotice && (
              <div role="status" className="flex items-center gap-2 text-xs sm:text-sm text-success">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{modulNotice}</span>
              </div>
            )}
          </form>

          {draft && (
            <section className="rt-card-flat p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border pb-4">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-ink-muted">
                    {draft.source === 'ai_generated'
                      ? 'Sumber: Gemini 4 Carbon (High Thinking) · Silakan tinjau guru'
                      : 'Sumber: Templat Lokal / Editor Manual'}
                  </p>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateDraftField('title', e.target.value)}
                    aria-label="Judul modul ajar"
                    className="mt-1 text-lg sm:text-xl font-display font-bold text-ink bg-transparent border-b border-transparent focus:border-accent w-full"
                  />
                </div>
                <div className="no-print flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleSaveDraft()}
                    className="rt-btn-primary px-3.5 py-2 min-h-[44px] text-xs sm:text-sm"
                  >
                    Simpan Draf Lokal
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDraftTxt}
                    className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Unduh .TXT</span>
                  </button>
                </div>
              </div>

              {(
                [
                  ['identitas', '1. Identitas Modul (Jenjang, Kelas, Materi, Alokasi Waktu)', 4],
                  ['tujuanPembelajaran', '2. Tujuan Pembelajaran', 4],
                  ['pemahamanBermakna', '3a. Pemahaman Bermakna', 3],
                  ['pertanyaanPemantik', '3b. Pertanyaan Pemantik', 4],
                  ['pendahuluan', '4a. Langkah Pembelajaran — Pendahuluan (Terintegrasi Kearifan Lokal)', 5],
                  ['inti', '4b. Langkah Pembelajaran — Inti (Pembelajaran Mendalam)', 6],
                  ['penutup', '4c. Langkah Pembelajaran — Penutup & Refleksi', 4],
                  ['asesmenFormatif', '5a. Rencana Asesmen — Formatif', 4],
                  ['asesmenSumatif', '5b. Rencana Asesmen — Sumatif', 4],
                ] as const
              ).map(([field, label, rows]) => (
                <div key={field}>
                  <label htmlFor={`draft-${field}`} className="block text-sm font-semibold text-ink mb-1.5">
                    {label}
                  </label>
                  <textarea
                    id={`draft-${field}`}
                    rows={rows}
                    value={String(draft[field])}
                    onChange={(e) => updateDraftField(field, e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border-strong bg-surface text-sm text-ink leading-relaxed"
                  />
                </div>
              ))}
            </section>
          )}

          <section className="no-print space-y-3">
            <h2 className="text-base font-bold text-ink">Draf Modul Tersimpan di Perangkat ({moduleDrafts.length})</h2>
            {moduleDrafts.length === 0 ? (
              <EmptyState
                title="Belum ada draf modul tersimpan"
                description="Buat draf dari templat lokal offline atau susun secara online, lalu tekan Simpan Draf Lokal."
              />
            ) : (
              <ul className="divide-y divide-border rt-card-flat">
                {moduleDrafts.map((item) => (
                  <li key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{item.title}</p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {item.jenjang} · {item.kearifanLokal} ·{' '}
                        {item.source === 'ai_generated' ? 'Gemini 4 Carbon' : 'Templat Lokal'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(item);
                          setModulNotice(null);
                          setModulError(null);
                        }}
                        className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs font-semibold"
                      >
                        Buka
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteDraftId(item.id)}
                        aria-label={`Hapus draf ${item.title}`}
                        className="rt-btn-secondary px-3 py-2 min-h-[44px] text-xs text-[#991B1B] inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'evaluasi' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleEvaluateText(e)} className="rt-card-flat p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">Kalibrasi &amp; Skor Rubrik (Decisions API · Online)</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Menilai teks bacaan, instruksi, atau draf modul ajar menggunakan <code className="font-mono">gemini-decision-1</code> (probabilitas terkalibrasi tanpa token keluaran).
                </p>
              </div>
              {moduleDrafts.length > 0 && (
                <select
                  aria-label="Muat teks dari draf modul tersimpan"
                  defaultValue=""
                  onChange={(e) => {
                    const found = moduleDrafts.find((d) => d.id === e.target.value);
                    if (found) setEvalText(formatDraftAsText(found));
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-xs text-ink"
                >
                  <option value="">Muat dari draf modul...</option>
                  {moduleDrafts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="eval-input" className="block text-xs font-semibold text-ink mb-1">
                Teks bacaan, instruksi, atau modul ajar (tanpa data pribadi anak)
              </label>
              <textarea
                id="eval-input"
                rows={6}
                value={evalText}
                onChange={(e) => setEvalText(e.target.value)}
                maxLength={8000}
                placeholder="Tempelkan paragraf bacaan atau cuplikan modul ajar di sini untuk dinilai keterbacaan, kesopanan bahasa, kesesuaian usia, dan integrasi kearifan lokalnya."
                className="w-full px-3.5 py-2.5 rounded-lg border border-border-strong bg-surface text-sm text-ink leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={evalLoading}
              className="rt-btn-primary px-5 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2"
            >
              <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{evalLoading ? 'Mengevaluasi...' : 'Evaluasi dengan Decisions API'}</span>
            </button>

            {evalError && <ErrorState message={evalError} />}
          </form>

          {evalResult && (
            <div className="space-y-5">
              <p className="text-xs text-ink-muted">
                Model: <code className="font-mono text-ink">{evalResult.model}</code> · Token keluaran:{' '}
                <span className="font-mono text-ink tabular-nums">{evalResult.totalOutputTokens}</span>
              </p>

              <section className="rt-card-flat p-5 space-y-4">
                <h3 className="text-base font-bold text-ink">Pemeriksaan Ya / Tidak (noul)</h3>
                <div className="space-y-4">
                  {evalResult.noul.map((item) => {
                    const pct = Math.round(item.noul * 100);
                    const conf = Math.round(item.confidence * 100);
                    return (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-medium text-ink">{item.label}</span>
                          <span className="text-xs text-ink-muted font-mono tabular-nums">
                            P(ya) {pct}% · keyakinan {conf}%
                          </span>
                        </div>
                        <ProgressIndicator
                          value={pct}
                          max={100}
                          showPercent={false}
                          tone={pct >= 70 ? 'success' : 'accent'}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {evalResult.choice.map((c) => (
                  <div key={c.key} className="rt-card-flat p-5 space-y-3">
                    <div>
                      <p className="text-xs text-ink-muted">{c.label}</p>
                      <p className="text-lg font-bold text-ink mt-0.5">{c.choiceLabel}</p>
                      <p className="text-xs text-ink-muted font-mono tabular-nums">
                        Keyakinan {Math.round(c.confidence * 100)}%
                      </p>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {c.probabilities.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2">
                          <span className="text-ink-muted">{p.label}</span>
                          <span className="font-mono tabular-nums text-ink">{Math.round(p.probability * 100)}%</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {evalResult.score.map((s) => {
                  const pct = s.maxIndex > 0 ? Math.round((s.score / s.maxIndex) * 100) : 0;
                  return (
                    <div key={s.key} className="rt-card-flat p-5 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-bold text-ink">{s.label}</h3>
                        <span className="text-base font-mono font-bold text-accent tabular-nums">
                          {s.score.toFixed(2)} / {s.maxIndex}
                        </span>
                      </div>
                      <ProgressIndicator value={pct} max={100} showPercent={false} tone="accent" />
                      <p className="text-xs text-ink">{s.topLevelLabel}</p>
                      <p className="text-xs text-ink-muted font-mono tabular-nums">
                        Keyakinan {Math.round(s.confidence * 100)}%
                      </p>
                    </div>
                  );
                })}
              </section>
            </div>
          )}
        </div>
      )}

      {tab === 'svg' && <LayeredSvgStudio />}

      <ConfirmationDialog
        open={deleteDraftId !== null}
        title="Hapus draf modul ajar?"
        message="Draf ini akan dihapus permanen dari penyimpanan lokal perangkat."
        confirmLabel="Hapus Draf"
        destructive
        onCancel={() => setDeleteDraftId(null)}
        onConfirm={() => {
          if (deleteDraftId) {
            void removeModuleDraft(deleteDraftId);
            if (draft?.id === deleteDraftId) setDraft(null);
          }
          setDeleteDraftId(null);
        }}
      />
    </div>
  );
};
