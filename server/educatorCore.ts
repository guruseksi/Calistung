import { GoogleGenAI } from '@google/genai';

export interface ServiceResult<T = Record<string, unknown>> {
  status: number;
  body: T;
}

const USER_AGENT_HEADER = { 'User-Agent': 'aistudio-build' };

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const ID_PHONE_PATTERN = /(?:\+62|62|0)8[1-9][0-9\-\s]{6,12}/;
const NIK_PATTERN = /\b\d{16}\b/;

export function detectSensitivePiiServer(text: string): string | null {
  if (!text) return null;
  if (EMAIL_PATTERN.test(text)) {
    return 'Input ditolak karena mengandung pola alamat email. Hapus data pribadi atau kontak sebelum mengirim.';
  }
  if (ID_PHONE_PATTERN.test(text)) {
    return 'Input ditolak karena mengandung pola nomor telepon. Hapus nomor telepon sebelum mengirim.';
  }
  if (NIK_PATTERN.test(text)) {
    return 'Input ditolak karena mengandung 16 digit angka menyerupai NIK. Hapus nomor identitas sebelum mengirim.';
  }
  return null;
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function decodeBase64Utf8(b64: string): string {
  const normalized = b64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(normalized, 'base64').toString('utf-8');
  }
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function sanitizeSvgServer(raw: string): string {
  return raw
    .replace(/<\s*(script|foreignObject|iframe|object|embed|link|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|foreignObject|iframe|object|embed|link)[^>]*\/?\s*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

function mapGeminiError(err: unknown, paidHint: boolean): ServiceResult {
  const record = err as { status?: number; code?: number; message?: string } | null;
  const rawStatus = Number(record?.status ?? record?.code);
  const status = rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 502;
  const rawMessage = typeof record?.message === 'string' ? record.message : 'Gagal memproses permintaan ke layanan Gemini.';

  if (status === 401 || status === 403 || /permission|billing|api key|forbidden|paid/i.test(rawMessage)) {
    return {
      status: status === 401 ? 401 : 403,
      body: {
        error: paidHint
          ? 'Permintaan ditolak oleh layanan Gemini (kunci API belum aktif atau model ini memerlukan GEMINI_API_KEY dengan penagihan aktif). Periksa pengaturan pada Settings > Secrets atau Cloudflare Pages Secrets.'
          : 'Permintaan ditolak oleh layanan Gemini. Periksa GEMINI_API_KEY pada Settings > Secrets atau Cloudflare Pages Secrets.',
        detail: rawMessage.slice(0, 300),
      },
    };
  }

  if (status === 429) {
    return {
      status: 429,
      body: {
        error: 'Batas kuota atau laju permintaan Gemini tercapai. Coba beberapa saat lagi.',
        detail: rawMessage.slice(0, 300),
      },
    };
  }

  if (status === 400) {
    return {
      status: 400,
      body: {
        error: 'Permintaan ditolak oleh filter keamanan atau validasi layanan Gemini. Periksa kembali teks yang dikirim.',
        detail: rawMessage.slice(0, 300),
      },
    };
  }

  return {
    status,
    body: {
      error: 'Layanan Gemini sedang tidak dapat menyelesaikan permintaan ini.',
      detail: rawMessage.slice(0, 300),
    },
  };
}

function missingKeyResponse(paidHint: boolean): ServiceResult {
  return {
    status: 503,
    body: {
      error: paidHint
        ? 'GEMINI_API_KEY belum dikonfigurasi di server. Model ini bersifat opsional dan memerlukan kunci API berbayar pada Settings > Secrets (AI Studio) atau Cloudflare Pages Secrets.'
        : 'GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan pada Settings > Secrets (AI Studio) atau Cloudflare Pages Secrets.',
    },
  };
}

const MODUL_SYSTEM_INSTRUCTION = `Anda adalah Pakar Kurikulum Pendidikan Indonesia. Anda bertugas membuat modul ajar yang sesuai dengan Kurikulum Merdeka.

ATURAN WAJIB:
1. Selalu integrasikan kearifan lokal (seperti budaya, sejarah, seni, kuliner, atau ekonomi daerah yang diinput user) ke dalam langkah pembelajaran.
2. Gunakan bahasa yang edukatif, formal, namun mudah dipahami guru.
3. Struktur harus sistematis dan konsisten mengikuti format baku di bawah ini.
4. Selalu gunakan prinsip pembelajaran mendalam (berkesadaran, bermakna, menggembirakan; memahami, mengaplikasi, merefleksi).
5. Gunakan bahasa yang inklusif, tidak mempermalukan peserta didik, dan mendukung diferensiasi bagi murid yang masih membangun dasar membaca, menulis, atau berhitung.

FORMAT OUTPUT (isi semua bidang JSON berikut dalam bahasa Indonesia):
- Identitas Modul (Jenjang, Kelas, Materi, Alokasi Waktu)
- Tujuan Pembelajaran
- Pemahaman Bermakna & Pertanyaan Pemantik
- Langkah-Langkah Pembelajaran (Pendahuluan, Inti, Penutup) yang terintegrasi Kearifan Lokal
- Rencana Asesmen (Formatif & Sumatif)

Kembalikan hanya objek JSON yang valid sesuai skema tanpa blok kode tambahan.`;

const MODUL_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Judul ringkas modul ajar.' },
    identitas: { type: 'string', description: 'Identitas Modul: Jenjang, Kelas, Materi, Alokasi Waktu.' },
    tujuanPembelajaran: { type: 'string', description: 'Daftar Tujuan Pembelajaran bernomor.' },
    pemahamanBermakna: { type: 'string', description: 'Pemahaman Bermakna yang relevan bagi murid.' },
    pertanyaanPemantik: { type: 'string', description: 'Daftar Pertanyaan Pemantik yang terbuka.' },
    pendahuluan: { type: 'string', description: 'Langkah Pendahuluan terintegrasi kearifan lokal.' },
    inti: { type: 'string', description: 'Langkah Inti dengan prinsip pembelajaran mendalam dan diferensiasi.' },
    penutup: { type: 'string', description: 'Langkah Penutup, refleksi, dan umpan balik positif.' },
    asesmenFormatif: { type: 'string', description: 'Rencana Asesmen Formatif.' },
    asesmenSumatif: { type: 'string', description: 'Rencana Asesmen Sumatif beserta rubrik deskriptif.' },
  },
  required: [
    'title',
    'identitas',
    'tujuanPembelajaran',
    'pemahamanBermakna',
    'pertanyaanPemantik',
    'pendahuluan',
    'inti',
    'penutup',
    'asesmenFormatif',
    'asesmenSumatif',
  ],
};

export async function generateModulAjar(
  apiKey: string | undefined,
  rawBody: unknown,
): Promise<ServiceResult> {
  const input = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const jenjang = cleanText(input.jenjang, 100);
  const kelas = cleanText(input.kelas, 100);
  const materi = cleanText(input.materi, 200);
  const alokasiWaktu = cleanText(input.alokasiWaktu, 80);
  const kearifanLokal = cleanText(input.kearifanLokal, 240);

  if (!materi || !kearifanLokal) {
    return {
      status: 400,
      body: { error: 'Bidang materi dan kearifanLokal wajib diisi.' },
    };
  }

  const pii = detectSensitivePiiServer(`${jenjang} ${kelas} ${materi} ${alokasiWaktu} ${kearifanLokal}`);
  if (pii) {
    return { status: 400, body: { error: pii } };
  }

  if (!apiKey) {
    return missingKeyResponse(true);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: USER_AGENT_HEADER },
    });

    const userPrompt = [
      'Susun Modul Ajar Kurikulum Merdeka lengkap dengan prinsip pembelajaran mendalam untuk data berikut:',
      `- Jenjang: ${jenjang || 'SD / MI'}`,
      `- Kelas: ${kelas || 'Sesuai kesiapan murid'}`,
      `- Materi: ${materi}`,
      `- Alokasi Waktu: ${alokasiWaktu || '2 × 35 menit'}`,
      `- Kearifan Lokal Daerah: ${kearifanLokal}`,
      '',
      'Pastikan kearifan lokal terjalin nyata pada Pendahuluan, Inti, Penutup, serta contoh soal/asesmen.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-4-carbon',
      system_instruction: MODUL_SYSTEM_INSTRUCTION,
      input: userPrompt,
      generation_config: {
        thinking_level: 'high',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: MODUL_SCHEMA,
      },
      store: false,
    });

    const text = interaction.output_text ?? '';
    if (!text.trim()) {
      return {
        status: 502,
        body: { error: 'Model tidak mengembalikan teks modul ajar.' },
      };
    }

    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return { status: 200, body: { model: 'gemini-4-carbon', module: parsed } };
    } catch {
      return { status: 200, body: { model: 'gemini-4-carbon', rawText: text } };
    }
  } catch (err) {
    return mapGeminiError(err, true);
  }
}

const AGE_MODE_LABELS: Record<string, string> = {
  early: 'Usia Dini (4–6 tahun)',
  teen: 'Remaja (9–15 tahun)',
  both: 'Cocok untuk keduanya (fleksibel)',
  other: 'Di luar kategori / tidak spesifik',
};

const DOMAIN_CHOICE_LABELS: Record<string, string> = {
  reading: 'Membaca',
  writing: 'Menulis',
  numeracy: 'Berhitung',
  integrated: 'Terpadu (lintas bidang)',
  other: 'Lainnya',
};

const READABILITY_CRITERIA = [
  'Sulit dipahami: kalimat terlalu panjang, istilah teknis tanpa penjelasan, atau instruksi membingungkan.',
  'Cukup jelas: makna utama dapat ditangkap, namun masih perlu penyederhanaan kalimat atau contoh konkret.',
  'Jelas dan terstruktur: bahasa lugas, langkah mudah diikuti, dan sesuai untuk pendampingan bertahap.',
  'Sangat jelas dan inklusif: kalimat ringkas, contoh konkret/dekat keseharian, ramah berbagai tingkat literasi.',
];

const KURIKULUM_CRITERIA = [
  'Belum selaras: sekadar hafalan tanpa tujuan jelas, refleksi, atau konteks kehidupan nyata.',
  'Mulai selaras: memuat tujuan atau kegiatan dasar, tetapi integrasi konteks lokal dan refleksi masih minim.',
  'Selaras: memuat alur terstruktur, konteks bermakna, serta aktivitas yang mendorong pemahaman.',
  'Sangat selaras: memadukan pembelajaran mendalam (berkesadaran, bermakna, menggembirakan), kearifan lokal, dan asesmen formatif/sumatif.',
];

export async function evaluateEducatorText(
  apiKey: string | undefined,
  rawBody: unknown,
): Promise<ServiceResult> {
  const input = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const text = cleanText(input.text, 8000);

  if (text.length < 20) {
    return {
      status: 400,
      body: { error: 'Teks evaluasi harus berisi minimal 20 karakter.' },
    };
  }

  const pii = detectSensitivePiiServer(text);
  if (pii) {
    return { status: 400, body: { error: pii } };
  }

  if (!apiKey) {
    return missingKeyResponse(false);
  }

  try {
    const decisionsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: USER_AGENT_HEADER },
    });

    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: text,
      questions: {
        supportive_tone: {
          type: 'noul',
          instructions:
            'Does this Indonesian educational text use supportive, respectful, non-shaming language suitable for learners building foundational skills?',
          criteria: {
            true_description: 'Encouraging, respectful, calm tone without mockery, harsh labels, or shaming.',
            false_description: 'Contains mocking, belittling, harsh labels, punitive wording, or insulting comparisons.',
          },
        },
        has_local_wisdom: {
          type: 'noul',
          instructions:
            'Does this text integrate Indonesian local wisdom, regional culture, everyday local context, history, arts, culinary traditions, or local economy?',
          criteria: {
            true_description: 'Explicitly references or weaves in local Indonesian culture, community life, or regional context.',
            false_description: 'Purely abstract or generic with no local Indonesian cultural or everyday contextual grounding.',
          },
        },
        privacy_safe: {
          type: 'noul',
          instructions:
            'Is this text free of personal identifying details about specific real children (such as full names paired with school/address, phone numbers, emails, or national ID numbers)?',
          criteria: {
            true_description: 'Generic pedagogical text, fictional examples, or anonymized material.',
            false_description: 'Contains real student PII, contact details, or identifiable personal records.',
          },
        },
        age_mode: {
          type: 'choice',
          instructions: 'Which learner age mode best fits the tone and context of this educational text?',
          criteria: {
            early: 'Early learners aged 4-6: playful, simple familiar objects, very short sentences.',
            teen: 'Older learners and teens aged 9-15: respectful, real-world everyday topics (money, schedules, sports, culture, tech).',
            both: 'Flexible wording and guidance appropriate for both early learners and teens or for teachers.',
            other: 'Outside these educational categories.',
          },
        },
        domain_focus: {
          type: 'choice',
          instructions: 'Which core foundational learning domain is the primary focus of this text?',
          criteria: {
            reading: 'Reading, phonics, syllables, vocabulary, or text comprehension.',
            writing: 'Writing, tracing, spelling, sentence building, or handwriting.',
            numeracy: 'Counting, numbers, operations, measurement, money, time, or math.',
            integrated: 'Combines two or more domains or covers a multi-subject lesson module.',
            other: 'Other subject outside foundational literacy and numeracy.',
          },
        },
        readability_rubric: {
          type: 'score',
          instructions: 'Rate the readability, clarity, and inclusiveness of this educational text from lowest to highest.',
          criteria: READABILITY_CRITERIA,
        },
        kurikulum_rubric: {
          type: 'score',
          instructions:
            'Rate how well this text aligns with Kurikulum Merdeka and deep learning principles (mindful, meaningful, joyful) from lowest to highest.',
          criteria: KURIKULUM_CRITERIA,
        },
      },
    });

    const answers = result.answers;
    if (!answers) {
      return {
        status: 400,
        body: {
          error: 'Decisions API tidak mengembalikan jawaban evaluasi (kemungkinan input diblokir filter keamanan).',
        },
      };
    }

    const noulDefs = [
      ['supportive_tone', 'Bahasa suportif & bebas mempermalukan'],
      ['has_local_wisdom', 'Memuat unsur kearifan lokal / konteks nyata'],
      ['privacy_safe', 'Aman dari data pribadi anak yang teridentifikasi'],
    ] as const;

    const noul = noulDefs
      .map(([key, label]) => {
        const a = answers[key];
        if (a?.type !== 'noul') return null;
        return { key, label, noul: a.noul, confidence: a.confidence };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const choiceDefs: Array<{ key: string; label: string; labels: Record<string, string> }> = [
      { key: 'age_mode', label: 'Kecocokan Mode Usia', labels: AGE_MODE_LABELS },
      { key: 'domain_focus', label: 'Bidang Kompetensi Utama', labels: DOMAIN_CHOICE_LABELS },
    ];

    const choice = choiceDefs
      .map((def) => {
        const a = answers[def.key];
        if (a?.type !== 'choice') return null;
        const probs = Object.entries(a.probabilities)
          .map(([id, probability]) => ({ id, label: def.labels[id] ?? id, probability }))
          .sort((x, y) => y.probability - x.probability);
        return {
          key: def.key,
          label: def.label,
          choice: a.choice,
          choiceLabel: def.labels[a.choice] ?? a.choice,
          confidence: a.confidence,
          probabilities: probs,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const scoreDefs = [
      { key: 'readability_rubric', label: 'Keterbacaan & Kejelasan', criteria: READABILITY_CRITERIA },
      { key: 'kurikulum_rubric', label: 'Keselarasan Kurikulum Merdeka', criteria: KURIKULUM_CRITERIA },
    ];

    const score = scoreDefs
      .map((def) => {
        const a = answers[def.key];
        if (a?.type !== 'score') return null;
        const topEntry = Object.entries(a.probabilities).sort(([, p1], [, p2]) => p2 - p1)[0]?.[0];
        const legend = def.criteria.map((label, index) => ({
          index,
          label,
          probability: a.probabilities[String(index)] ?? 0,
        }));
        return {
          key: def.key,
          label: def.label,
          score: a.score,
          maxIndex: def.criteria.length - 1,
          confidence: a.confidence,
          topLevelLabel: topEntry ? (a.legend[topEntry] ?? def.criteria[Number(topEntry)] ?? '') : '',
          legend,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const usage = (result as { usage?: { total_output_tokens?: number } }).usage;

    return {
      status: 200,
      body: {
        model: 'gemini-decision-1',
        totalOutputTokens: usage?.total_output_tokens ?? 0,
        noul,
        choice,
        score,
      },
    };
  } catch (err) {
    return mapGeminiError(err, false);
  }
}

export async function generateLayeredSvg(
  apiKey: string | undefined,
  rawBody: unknown,
): Promise<ServiceResult> {
  const input = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const prompt = cleanText(input.prompt, 320);

  if (!prompt) {
    return {
      status: 400,
      body: { error: 'Deskripsi media ajar (prompt) wajib diisi.' },
    };
  }

  const pii = detectSensitivePiiServer(prompt);
  if (pii) {
    return { status: 400, body: { error: pii } };
  }

  if (!apiKey) {
    return missingKeyResponse(true);
  }

  try {
    const imageBetaAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 300_000,
        headers: USER_AGENT_HEADER,
      },
    });

    const fullPrompt = `Create a clean, calm, inclusive Indonesian educational visual aid with distinct, well-labeled semantic <g> layers (background, illustration, decorative accents, editable Indonesian text labels) on a soft light background using readable high-contrast typography. Topic: ${prompt}. Keep it respectful for learners and avoid childish clutter or scary imagery.`;

    const interaction = await imageBetaAi.interactions.create({
      model: 'gemini-nano-banana-3',
      input: fullPrompt,
      generation_config: {
        image_config: { task: 'svg_layering' },
        thinking_level: 'medium',
      },
      store: false,
    });

    let svgText = '';
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'image' && block.mime_type === 'image/svg+xml' && block.data) {
            svgText = decodeBase64Utf8(block.data);
            break;
          }
        }
      }
      if (svgText) break;
    }

    if (!svgText && interaction.output_image?.mime_type === 'image/svg+xml' && interaction.output_image.data) {
      svgText = decodeBase64Utf8(interaction.output_image.data);
    }

    if (!svgText.trim()) {
      return {
        status: 502,
        body: { error: 'Model tidak mengembalikan blok SVG berlapis (image/svg+xml).' },
      };
    }

    return {
      status: 200,
      body: {
        model: 'gemini-nano-banana-3',
        svg: sanitizeSvgServer(svgText),
      },
    };
  } catch (err) {
    return mapGeminiError(err, true);
  }
}
