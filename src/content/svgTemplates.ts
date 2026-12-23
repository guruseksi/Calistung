export interface LayeredSvgTemplate {
  id: string;
  title: string;
  description: string;
  svg: string;
}

export const OFFLINE_SVG_TEMPLATES: LayeredSvgTemplate[] = [
  {
    id: 'tpl-kartu-huruf',
    title: 'Kartu Kosakata Nusantara',
    description: 'Kartu huruf & buah mangga dengan lapisan latar, bingkai, ilustrasi, dan teks yang dapat diubah.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <g id="latar" data-label="Latar Belakang">
    <rect x="0" y="0" width="600" height="400" fill="#FAF8F5" />
    <circle cx="470" cy="200" r="140" fill="#E6F4F1" />
  </g>
  <g id="bingkai" data-label="Bingkai Kartu">
    <rect x="24" y="24" width="552" height="352" rx="24" fill="none" stroke="#0F766E" stroke-width="6" />
  </g>
  <g id="ilustrasi-mangga" data-label="Ilustrasi Mangga">
    <ellipse cx="450" cy="215" rx="68" ry="86" fill="#F59E0B" />
    <ellipse cx="430" cy="195" rx="20" ry="38" fill="#FDE68A" />
    <path d="M450 130 C452 104 472 96 490 100" fill="none" stroke="#78350F" stroke-width="8" stroke-linecap="round" />
    <path d="M454 126 C420 116 402 96 408 76 C434 78 452 98 454 126 Z" fill="#15803D" />
  </g>
  <g id="huruf-besar" data-label="Huruf Utama">
    <text id="txt-huruf" x="76" y="185" font-family="sans-serif" font-size="112" font-weight="700" fill="#0F766E">M m</text>
  </g>
  <g id="label-kata" data-label="Kata &amp; Suku Kata">
    <text id="txt-kata" x="76" y="262" font-family="sans-serif" font-size="48" font-weight="700" fill="#1B2A38">mangga</text>
    <text id="txt-suku" x="76" y="312" font-family="sans-serif" font-size="28" fill="#4B5A69">mang - ga</text>
  </g>
</svg>`,
  },
  {
    id: 'tpl-papan-bilangan',
    title: 'Alat Peraga Penjumlahan',
    description: 'Visual penjumlahan konkret (3 + 2 = 5) dengan lapisan kelompok benda dan persamaan.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <g id="latar" data-label="Latar Papan">
    <rect x="0" y="0" width="600" height="400" fill="#F5F7FA" />
    <rect x="28" y="28" width="544" height="344" rx="20" fill="#FFFFFF" stroke="#DBE2EA" stroke-width="3" />
  </g>
  <g id="judul" data-label="Judul Papan">
    <text id="txt-judul" x="300" y="84" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="700" fill="#0F172A">Ayo Menjumlahkan</text>
  </g>
  <g id="kelompok-a" data-label="Kelompok Kiri (3)">
    <rect x="64" y="124" width="200" height="128" rx="16" fill="#E6F4F1" />
    <circle cx="114" cy="188" r="22" fill="#0F766E" />
    <circle cx="164" cy="188" r="22" fill="#0F766E" />
    <circle cx="214" cy="188" r="22" fill="#0F766E" />
  </g>
  <g id="tanda-tambah" data-label="Tanda Operasi">
    <text id="txt-op" x="300" y="202" text-anchor="middle" font-family="sans-serif" font-size="48" font-weight="700" fill="#1B2A38">+</text>
  </g>
  <g id="kelompok-b" data-label="Kelompok Kanan (2)">
    <rect x="336" y="124" width="200" height="128" rx="16" fill="#FDF2E3" />
    <circle cx="406" cy="188" r="22" fill="#D97706" />
    <circle cx="466" cy="188" r="22" fill="#D97706" />
  </g>
  <g id="persamaan" data-label="Hasil Persamaan">
    <text id="txt-hasil" x="300" y="324" text-anchor="middle" font-family="sans-serif" font-size="44" font-weight="700" fill="#0F766E">3 + 2 = 5</text>
  </g>
</svg>`,
  },
  {
    id: 'tpl-poster-motif',
    title: 'Poster Nilai & Kearifan Lokal',
    description: 'Poster kelas bertema gotong royong dan motif geometris Nusantara untuk dinding kelas.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <g id="latar" data-label="Latar Poster">
    <rect x="0" y="0" width="600" height="400" fill="#0F766E" />
  </g>
  <g id="motif-geometris" data-label="Motif Kawung Geometris">
    <circle cx="80" cy="80" r="36" fill="#115E59" />
    <circle cx="520" cy="80" r="36" fill="#115E59" />
    <circle cx="80" cy="320" r="36" fill="#115E59" />
    <circle cx="520" cy="320" r="36" fill="#115E59" />
    <rect x="44" y="44" width="512" height="312" rx="20" fill="none" stroke="#99F6E4" stroke-width="2" />
  </g>
  <g id="teks-utama" data-label="Kutipan Utama">
    <text id="txt-baris1" x="300" y="168" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="700" fill="#FAF8F5">Belajar Bersama,</text>
    <text id="txt-baris2" x="300" y="218" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="700" fill="#FDE68A">Tumbuh Bersama</text>
    <text id="txt-sub" x="300" y="274" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#CCFBF1">Gotong royong — setiap langkah berarti</text>
  </g>
</svg>`,
  },
];
