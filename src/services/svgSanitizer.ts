import DOMPurify from 'dompurify';

export interface SvgLayerInfo {
  index: number;
  id: string;
  label: string;
  visible: boolean;
  primaryFill: string;
}

export interface SvgTextNodeInfo {
  index: number;
  id: string;
  label: string;
  text: string;
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  const clean = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus', 'href', 'xlink:href'],
  });
  return clean;
}

export function parseSvgLayers(sanitizedSvg: string): {
  doc: Document | null;
  layers: SvgLayerInfo[];
  texts: SvgTextNodeInfo[];
} {
  if (typeof DOMParser === 'undefined') {
    return { doc: null, layers: [], texts: [] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizedSvg, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg || doc.querySelector('parsererror')) {
    return { doc: null, layers: [], texts: [] };
  }

  const directGroups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
  const layers: SvgLayerInfo[] = directGroups.map((g, index) => {
    const id = g.getAttribute('id') || `layer-${index + 1}`;
    const label = g.getAttribute('data-label') || id.replace(/[-_]/g, ' ');
    const display = g.getAttribute('display');
    const inlineStyle = g.getAttribute('style') ?? '';
    const visible = display !== 'none' && !/display\s*:\s*none/i.test(inlineStyle);
    const firstFillable = g.querySelector('[fill]:not([fill="none"])') ?? g;
    const fillAttr = firstFillable.getAttribute('fill') || '#0F766E';
    const primaryFill = /^#[0-9a-fA-F]{6}$/.test(fillAttr) ? fillAttr : '#0F766E';
    return { index, id, label, visible, primaryFill };
  });

  const textEls = Array.from(svg.querySelectorAll('text'));
  const texts: SvgTextNodeInfo[] = textEls.map((el, index) => {
    const id = el.getAttribute('id') || `text-${index + 1}`;
    const rawLabel =
      el.getAttribute('data-label') ||
      id.replace(/^txt[-_]/i, '').replace(/[-_]/g, ' ');
    const label = rawLabel ? rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1) : `Teks ${index + 1}`;
    return {
      index,
      id,
      label,
      text: el.textContent ?? '',
    };
  });

  return { doc, layers, texts };
}

export function serializeSvgDoc(doc: Document): string {
  const serializer = new XMLSerializer();
  return sanitizeSvgMarkup(serializer.serializeToString(doc.documentElement));
}
