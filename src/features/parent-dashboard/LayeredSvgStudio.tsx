import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Layers, Sparkles } from 'lucide-react';
import { OFFLINE_SVG_TEMPLATES } from '../../content/svgTemplates';
import { parseSvgLayers, sanitizeSvgMarkup, serializeSvgDoc } from '../../services/svgSanitizer';
import { detectSensitivePii } from '../../services/privacy';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { ErrorState } from '../../components/CommonUI';

export const LayeredSvgStudio: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [svgMarkup, setSvgMarkup] = useState<string>(() => sanitizeSvgMarkup(OFFLINE_SVG_TEMPLATES[0].svg));
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceNote, setSourceNote] = useState('Templat lokal (offline-ready)');

  const parsed = useMemo(() => parseSvgLayers(svgMarkup), [svgMarkup]);

  const mutateSvg = (mutator: (svg: SVGSVGElement) => void) => {
    const { doc } = parseSvgLayers(svgMarkup);
    const svg = doc?.querySelector('svg');
    if (!doc || !svg) return;
    mutator(svg);
    setSvgMarkup(serializeSvgDoc(doc));
  };

  const toggleLayerVisibility = (idx: number) => {
    mutateSvg((svg) => {
      const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const target = groups[idx];
      if (!target) return;
      const hidden = target.getAttribute('display') === 'none';
      if (hidden) target.removeAttribute('display');
      else target.setAttribute('display', 'none');
    });
  };

  const moveLayer = (idx: number, direction: -1 | 1) => {
    mutateSvg((svg) => {
      const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= groups.length) return;
      const current = groups[idx];
      const sibling = groups[targetIdx];
      if (direction === -1) {
        svg.insertBefore(current, sibling);
      } else {
        svg.insertBefore(sibling, current);
      }
    });
  };

  const updateLayerColor = (idx: number, color: string) => {
    mutateSvg((svg) => {
      const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const g = groups[idx];
      if (!g) return;
      const shapes = Array.from(g.querySelectorAll('rect, circle, ellipse, path, polygon, text'));
      const firstFill = shapes.find((el) => el.getAttribute('fill') && el.getAttribute('fill') !== 'none');
      if (firstFill) {
        firstFill.setAttribute('fill', color);
      } else {
        const firstStroke = shapes.find((el) => el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none');
        if (firstStroke) firstStroke.setAttribute('stroke', color);
      }
    });
  };

  const updateTextContent = (textIdx: number, value: string) => {
    mutateSvg((svg) => {
      const texts = Array.from(svg.querySelectorAll('text'));
      const el = texts[textIdx];
      if (el) el.textContent = value;
    });
  };

  const handleExportSvg = () => {
    const clean = sanitizeSvgMarkup(svgMarkup);
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `media-ajar-calistung-${Date.now()}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleGenerateAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError('Tuliskan deskripsi media ajar yang ingin dibuat (tanpa data pribadi anak).');
      return;
    }
    const pii = detectSensitivePii(trimmed);
    if (pii) {
      setError(pii);
      return;
    }
    if (!isOnline) {
      setError('Pembuatan grafis baru memerlukan koneksi internet. Kamu tetap dapat mengedit 3 templat lokal di atas secara offline.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/educator/layered-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = (await res.json()) as { svg?: string; error?: string };
      if (!res.ok || !data.svg) {
        setError(data.error ?? `Permintaan gagal (status ${res.status}).`);
        return;
      }
      setSvgMarkup(sanitizeSvgMarkup(data.svg));
      setSourceNote('Dihasilkan oleh Nano Banana 3 (disanitasi DOMPurify)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rt-card-flat p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-ink">Templat Lokal Offline</h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Pilih media ajar siap pakai untuk langsung diubah lapisan, teks, dan warnanya tanpa internet.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OFFLINE_SVG_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setSvgMarkup(sanitizeSvgMarkup(tpl.svg));
                setSourceNote(`Templat lokal: ${tpl.title}`);
                setError(null);
              }}
              className="p-3.5 rounded-xl bg-surface-subtle hover:bg-accent-soft/70 text-left transition-colors"
            >
              <p className="text-sm font-semibold text-ink">{tpl.title}</p>
              <p className="text-xs text-ink-muted mt-1">{tpl.description}</p>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={(e) => void handleGenerateAi(e)} className="rt-card-flat p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Buat Grafis Berlapis Baru (Opsional · Online)</span>
          </h3>
          <span className="text-xs text-ink-muted">Memerlukan kunci API berbayar di server</span>
        </div>
        <p className="text-xs text-ink-muted">
          Menggunakan Nano Banana 3 untuk menghasilkan SVG berlapis. Jangan masukkan nama atau data pribadi murid.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={300}
            placeholder="Contoh: Kartu kosakata pasar Nusantara dengan buah pisang dan label suku kata"
            aria-label="Deskripsi media ajar berlapis"
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
          />
          <button
            type="submit"
            disabled={loading}
            className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm whitespace-nowrap shrink-0"
          >
            {loading ? 'Membuat...' : 'Hasilkan SVG'}
          </button>
        </div>
        {error && <ErrorState message={error} />}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rt-card-flat p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-ink-muted">{sourceNote}</span>
            <button
              type="button"
              onClick={handleExportSvg}
              className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Unduh .SVG</span>
            </button>
          </div>
          <div
            className="w-full border border-border rounded-lg bg-white overflow-hidden [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
            data-testid="layered-svg-preview"
            dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(svgMarkup) }}
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rt-card-flat p-4 space-y-3">
            <h4 className="text-sm font-bold text-ink inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Lapisan ({parsed.layers.length})</span>
            </h4>
            {parsed.layers.length === 0 ? (
              <p className="text-xs text-ink-muted">Tidak ditemukan grup lapisan (&lt;g&gt;) pada SVG ini.</p>
            ) : (
              <ul className="space-y-2">
                {parsed.layers.map((layer) => (
                  <li key={layer.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-border/70 last:border-0">
                    <span className={`text-xs font-medium truncate flex-1 ${layer.visible ? 'text-ink' : 'text-ink-muted line-through'}`}>
                      {layer.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="color"
                        value={layer.primaryFill}
                        onChange={(e) => updateLayerColor(layer.index, e.target.value)}
                        aria-label={`Ubah warna lapisan ${layer.label}`}
                        className="w-8 h-8 rounded border border-border cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, -1)}
                        disabled={layer.index === 0}
                        aria-label={`Naikkan urutan ${layer.label}`}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded border border-border hover:bg-surface-subtle disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLayer(layer.index, 1)}
                        disabled={layer.index === parsed.layers.length - 1}
                        aria-label={`Turunkan urutan ${layer.label}`}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded border border-border hover:bg-surface-subtle disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleLayerVisibility(layer.index)}
                        aria-label={`${layer.visible ? 'Sembunyikan' : 'Tampilkan'} lapisan ${layer.label}`}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded border border-border hover:bg-surface-subtle"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rt-card-flat p-4 space-y-3">
            <h4 className="text-sm font-bold text-ink">Edit Teks Langsung ({parsed.texts.length})</h4>
            {parsed.texts.length === 0 ? (
              <p className="text-xs text-ink-muted">Tidak ada elemen teks pada SVG ini.</p>
            ) : (
              <div className="space-y-2.5">
                {parsed.texts.map((t) => (
                  <div key={t.id}>
                    <label htmlFor={`svg-txt-${t.index}`} className="block text-xs text-ink-muted mb-1">
                      {t.label}
                    </label>
                    <input
                      id={`svg-txt-${t.index}`}
                      type="text"
                      value={t.text}
                      onChange={(e) => updateTextContent(t.index, e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
