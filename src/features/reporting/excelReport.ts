import { strToU8, zipSync } from 'fflate';
import {
  DOMAIN_LABELS,
  STATUS_LABELS,
  type ActivityAttempt,
  type CompanionNote,
  type DomainId,
  type GradeLevel,
  type LearnerProfile,
  type LearningUnit,
  type UnitProgress,
} from '../../models/types';
import {
  buildDailySummaryRows,
  computeDaysRemaining,
  getExpiryIso,
  getRetentionCutoffIso,
  RETENTION_DAYS,
} from './learningArchive';
import {
  buildDomainAchievementNarrative,
  DOMAIN_SUBJECT_CP,
  evaluateKktp,
  getCpElementForUnit,
  getFaseForGrade,
  getKktpForUnit,
  KKTP_RUBRIC_LEVELS,
  NATIONAL_STANDARD_REFS,
} from './nationalStandards';

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel DDE) for user-supplied
 * or untrusted strings while preserving normal text readability.
 */
export function neutralizeFormula(value: string): string {
  if (!value) return '';
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/** Strips illegal XML 1.0 control characters and escapes special entities. */
export function escapeXml(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIdx1: number): string {
  let n = colIdx1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Predefined cellXfs style indices inside `xl/styles.xml`.
 * Palette aligns with Calistung (deep navy, soft lilac, crisp white) + PPA 2024 semantic tints.
 */
const STYLE = {
  normal: 0,
  bannerTitle: 1, // Navy fill, white bold 15pt, left-center
  bannerSub: 2, // Deep indigo fill, soft lilac italic 9.5pt
  sectionTitle: 3, // Soft lilac fill, navy bold 11pt, thin bottom border
  tableHeader: 4, // Navy fill, white bold 10pt, center, wrap
  labelCell: 5, // Pale lilac-gray fill, navy bold 9.5pt, bordered
  valueCell: 6, // White fill, navy 9.5pt, bordered, wrap
  cellLeft: 7, // White, navy 9.5pt, bordered, left, wrap
  cellCenter: 8, // White, navy 9.5pt, bordered, center, wrap
  cellNum: 9, // White, navy 9.5pt, bordered, right, #,##0
  cellPct: 10, // White, navy 9.5pt, bordered, center, 0"%"
  zebraLeft: 11, // #F8F6FF, bordered, left, wrap
  zebraCenter: 12, // #F8F6FF, bordered, center, wrap
  zebraNum: 13, // #F8F6FF, bordered, right, #,##0
  zebraPct: 14, // #F8F6FF, bordered, center, 0"%"
  kpiLabel: 15, // Pale lilac, muted bold 9pt, center, bordered
  kpiValue: 16, // White, navy bold 14pt, center, bordered
  kktpRed: 17, // #FEE2E2 fill, #991B1B bold, center, bordered
  kktpAmber: 18, // #FEF3C7 fill, #92400E bold, center, bordered
  kktpViolet: 19, // #EDE9FE fill, #4C1D95 bold, center, bordered
  kktpGreen: 20, // #DCFCE7 fill, #166534 bold, center, bordered
  noteMuted: 21, // Soft slate fill, italic 9pt, wrap, bordered
  emptyRow: 22, // White, muted italic 9.5pt, center, bordered
} as const;

type StyleId = (typeof STYLE)[keyof typeof STYLE];

function kktpStyleId(tierId: string | null | undefined, zebra: boolean): StyleId {
  switch (tierId) {
    case 'perlu_bimbingan':
      return STYLE.kktpRed;
    case 'cukup':
      return STYLE.kktpAmber;
    case 'baik':
      return STYLE.kktpViolet;
    case 'sangat_baik':
      return STYLE.kktpGreen;
    default:
      return zebra ? STYLE.zebraCenter : STYLE.cellCenter;
  }
}

interface CellSpec {
  value: string | number;
  style?: StyleId;
  colSpan?: number;
  rawText?: boolean;
}

interface RowSpec {
  cells: Array<CellSpec | string | number | null>;
  height?: number;
  style?: StyleId;
}

interface SheetDef {
  name: string;
  colWidths: number[];
  rows: RowSpec[];
  freezeRows?: number;
  autoFilterRange?: string;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, '').trim().slice(0, 31) || 'Sheet';
}

function renderCellXml(ref: string, value: string | number, style: StyleId, isFormulaSafe = true): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  }
  const str = String(value ?? '');
  const safe = isFormulaSafe ? neutralizeFormula(str) : str;
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(safe)}</t></is></c>`;
}

function buildWorksheetXml(sheet: SheetDef): string {
  const merges: string[] = [];
  const rowXmlParts: string[] = [];
  const totalCols = sheet.colWidths.length;

  sheet.rows.forEach((row, rIdx0) => {
    const rNum = rIdx0 + 1;
    let colCursor = 1;
    const cellParts: string[] = [];

    for (const rawCell of row.cells) {
      if (rawCell === null || rawCell === undefined) {
        colCursor += 1;
        continue;
      }
      const spec: CellSpec =
        typeof rawCell === 'object' ? rawCell : { value: rawCell };
      const style = spec.style ?? row.style ?? STYLE.normal;
      const span = Math.max(1, spec.colSpan ?? 1);
      const startRef = `${colLetter(colCursor)}${rNum}`;
      cellParts.push(renderCellXml(startRef, spec.value, style, !spec.rawText));

      if (span > 1) {
        const endCol = colCursor + span - 1;
        merges.push(`${startRef}:${colLetter(endCol)}${rNum}`);
        // Emit styled empty cells across merged span so borders render cleanly in Excel
        for (let c = colCursor + 1; c <= endCol; c++) {
          cellParts.push(`<c r="${colLetter(c)}${rNum}" s="${style}"/>`);
        }
      }
      colCursor += span;
    }

    const htAttr = row.height ? ` ht="${row.height}" customHeight="1"` : '';
    rowXmlParts.push(`<row r="${rNum}"${htAttr}>${cellParts.join('')}</row>`);
  });

  const colsXml = sheet.colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const freezeXml =
    sheet.freezeRows && sheet.freezeRows > 0
      ? `<pane ySplit="${sheet.freezeRows}" topLeftCell="A${sheet.freezeRows + 1}" activePane="bottomLeft" state="frozen"/>`
      : '';

  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';

  const filterXml = sheet.autoFilterRange ? `<autoFilter ref="${sheet.autoFilterRange}"/>` : '';
  const lastRef = `${colLetter(Math.max(1, totalCols))}${Math.max(1, sheet.rows.length)}`;

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`,
    `<dimension ref="A1:${lastRef}"/>`,
    `<sheetViews><sheetView workbookViewId="0" showGridLines="1">${freezeXml}</sheetView></sheetViews>`,
    `<sheetFormatPr defaultRowHeight="20"/>`,
    `<cols>${colsXml}</cols>`,
    `<sheetData>${rowXmlParts.join('')}</sheetData>`,
    filterXml,
    mergeXml,
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>`,
    `<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>`,
    `</worksheet>`,
  ].join('');
}

function buildStylesXml(): string {
  const font = (size: number, color: string, bold = false, italic = false) =>
    `<font>${bold ? '<b/>' : ''}${italic ? '<i/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/></font>`;

  const fill = (hex: string) =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/><bgColor indexed="64"/></patternFill></fill>`;

  const borderThin = `<border><left style="thin"><color rgb="FFD8D0EC"/></left><right style="thin"><color rgb="FFD8D0EC"/></right><top style="thin"><color rgb="FFD8D0EC"/></top><bottom style="thin"><color rgb="FFD8D0EC"/></bottom><diagonal/></border>`;
  const borderSection = `<border><left/><right/><top style="thin"><color rgb="FFC4B5FD"/></top><bottom style="medium"><color rgb="FF5B21B6"/></bottom><diagonal/></border>`;
  const borderHeader = `<border><left style="thin"><color rgb="FF312E81"/></left><right style="thin"><color rgb="FF312E81"/></right><top style="thin"><color rgb="FF0F1B3D"/></top><bottom style="medium"><color rgb="FF7C3AED"/></bottom><diagonal/></border>`;
  const borderNone = `<border><left/><right/><top/><bottom/><diagonal/></border>`;

  const fonts = [
    font(10, '0F1B3D'), // 0 body
    font(15, 'FFFFFF', true), // 1 banner title
    font(9.5, 'E9E2FF', false, true), // 2 banner sub
    font(11, '0F1B3D', true), // 3 section title
    font(10, 'FFFFFF', true), // 4 table header
    font(9.5, '0F1B3D', true), // 5 label bold
    font(9.5, '0F1B3D'), // 6 cell regular
    font(9, '4B5575', true), // 7 kpi label
    font(14, '0F1B3D', true), // 8 kpi value
    font(9, '991B1B', true), // 9 red
    font(9, '92400E', true), // 10 amber
    font(9, '4C1D95', true), // 11 violet
    font(9, '166534', true), // 12 green
    font(9, '4B5575', false, true), // 13 muted italic
  ];

  const fills = [
    '<fill><patternFill patternType="none"/></fill>', // 0 required
    '<fill><patternFill patternType="gray125"/></fill>', // 1 required
    fill('0F1B3D'), // 2 navy
    fill('1E1B4B'), // 3 deep indigo
    fill('EFEAFF'), // 4 soft lilac
    fill('F4F1FC'), // 5 pale lilac-gray
    fill('FFFFFF'), // 6 white
    fill('F9F8FE'), // 7 zebra
    fill('FEE2E2'), // 8 red soft
    fill('FEF3C7'), // 9 amber soft
    fill('EDE9FE'), // 10 violet soft
    fill('DCFCE7'), // 11 green soft
    fill('F1F5F9'), // 12 note slate
  ];

  const xf = (
    fontId: number,
    fillId: number,
    borderId: number,
    opts?: { h?: string; v?: string; wrap?: boolean; numFmtId?: number },
  ) => {
    const h = opts?.h ?? 'left';
    const v = opts?.v ?? 'center';
    const wrap = opts?.wrap ? ' wrapText="1"' : '';
    const nf = opts?.numFmtId ?? 0;
    return `<xf numFmtId="${nf}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${nf ? ' applyNumberFormat="1"' : ''}><alignment horizontal="${h}" vertical="${v}"${wrap}/></xf>`;
  };

  // Custom numFmt 164 = 0"%" (displays integer percentage without multiplying by 100)
  const cellXfs = [
    xf(0, 0, 0), // 0 normal
    xf(1, 2, 0, { h: 'left', v: 'center' }), // 1 bannerTitle
    xf(2, 3, 0, { h: 'left', v: 'center' }), // 2 bannerSub
    xf(3, 4, 2, { h: 'left', v: 'center' }), // 3 sectionTitle
    xf(4, 2, 3, { h: 'center', v: 'center', wrap: true }), // 4 tableHeader
    xf(5, 5, 1, { h: 'left', v: 'center', wrap: true }), // 5 labelCell
    xf(6, 6, 1, { h: 'left', v: 'center', wrap: true }), // 6 valueCell
    xf(6, 6, 1, { h: 'left', v: 'center', wrap: true }), // 7 cellLeft
    xf(6, 6, 1, { h: 'center', v: 'center', wrap: true }), // 8 cellCenter
    xf(6, 6, 1, { h: 'right', v: 'center', numFmtId: 3 }), // 9 cellNum
    xf(6, 6, 1, { h: 'center', v: 'center', numFmtId: 164 }), // 10 cellPct
    xf(6, 7, 1, { h: 'left', v: 'center', wrap: true }), // 11 zebraLeft
    xf(6, 7, 1, { h: 'center', v: 'center', wrap: true }), // 12 zebraCenter
    xf(6, 7, 1, { h: 'right', v: 'center', numFmtId: 3 }), // 13 zebraNum
    xf(6, 7, 1, { h: 'center', v: 'center', numFmtId: 164 }), // 14 zebraPct
    xf(7, 5, 1, { h: 'center', v: 'center', wrap: true }), // 15 kpiLabel
    xf(8, 6, 1, { h: 'center', v: 'center' }), // 16 kpiValue
    xf(9, 8, 1, { h: 'center', v: 'center', wrap: true }), // 17 kktpRed
    xf(10, 9, 1, { h: 'center', v: 'center', wrap: true }), // 18 kktpAmber
    xf(11, 10, 1, { h: 'center', v: 'center', wrap: true }), // 19 kktpViolet
    xf(12, 11, 1, { h: 'center', v: 'center', wrap: true }), // 20 kktpGreen
    xf(13, 12, 1, { h: 'left', v: 'center', wrap: true }), // 21 noteMuted
    xf(13, 6, 1, { h: 'center', v: 'center', wrap: true }), // 22 emptyRow
  ];

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`,
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="0&quot;%&quot;"/></numFmts>`,
    `<fonts count="${fonts.length}">${fonts.join('')}</fonts>`,
    `<fills count="${fills.length}">${fills.join('')}</fills>`,
    `<borders count="4">${borderNone}${borderThin}${borderSection}${borderHeader}</borders>`,
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`,
    `<cellXfs count="${cellXfs.length}">${cellXfs.join('')}</cellXfs>`,
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`,
    `</styleSheet>`,
  ].join('');
}

function packWorkbook(sheets: SheetDef[], createdIso: string): Uint8Array {
  const safeSheets = sheets.map((s) => ({ ...s, name: sanitizeSheetName(s.name) }));
  const files: Record<string, Uint8Array> = {};

  const overrides = safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  files['[Content_Types].xml'] = strToU8(
    [
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
      `<Default Extension="xml" ContentType="application/xml"/>`,
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
      `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`,
      overrides,
      `</Types>`,
    ].join(''),
  );

  files['_rels/.rels'] = strToU8(
    [
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`,
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`,
      `</Relationships>`,
    ].join(''),
  );

  const sheetEntries = safeSheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
    )
    .join('');

  files['xl/workbook.xml'] = strToU8(
    [
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`,
      `<sheets>${sheetEntries}</sheets>`,
      `</workbook>`,
    ].join(''),
  );

  const wbRels = safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
    )
    .concat(
      `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    )
    .join('');

  files['xl/_rels/workbook.xml.rels'] = strToU8(
    [
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`,
    ].join(''),
  );

  files['xl/styles.xml'] = strToU8(buildStylesXml());

  files['docProps/core.xml'] = strToU8(
    [
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
      `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`,
      `<dc:title>Laporan Perkembangan Belajar Calistung</dc:title>`,
      `<dc:creator>Calistung — Kurikulum Merdeka</dc:creator>`,
      `<dcterms:created xsi:type="dcterms:W3CDTF">${escapeXml(createdIso)}</dcterms:created>`,
      `</cp:coreProperties>`,
    ].join(''),
  );

  safeSheets.forEach((sheet, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(buildWorksheetXml(sheet));
  });

  return zipSync(files, { level: 6 });
}

function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
}

const NOTE_LABELS: Record<CompanionNote['category'], string> = {
  observasi: 'Observasi',
  dukungan: 'Dukungan',
  target: 'Target',
};

export interface LearnerExcelInput {
  profile: LearnerProfile;
  units: LearningUnit[];
  progress: UnitProgress[];
  attempts: ActivityAttempt[];
  notes: CompanionNote[];
  nowIso?: string;
}

/**
 * Builds a clean, richly formatted 4-sheet `.xlsx` workbook aligned with
 * Kurikulum Merdeka (Permendikbudristek 12/2024, CP BSKAP 032/2024, PPA 2024).
 */
export function buildLearnerExcelWorkbook(input: LearnerExcelInput): Uint8Array {
  const { profile, units, progress, attempts, notes } = input;
  const nowIso = input.nowIso ?? new Date().toISOString();
  const cutoffIso = getRetentionCutoffIso(nowIso);
  const expiryIso = getExpiryIso(nowIso);
  const grade: GradeLevel = profile.gradeLevel ?? 1;
  const faseInfo = getFaseForGrade(grade);
  const genderLabel = profile.gender === 'girl' ? 'Perempuan' : 'Laki-laki';

  const progressMap = new Map(progress.map((p) => [p.unitId, p]));
  const unitMap = new Map(units.map((u) => [u.id, u]));

  // Only sessions inside the 30-day retention window
  const recentAttempts = [...attempts]
    .filter((a) => computeDaysRemaining(a.completedAt, nowIso) > 0)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const masteredCount = units.filter((u) => progressMap.get(u.id)?.status === 'mastered').length;
  const completionPct = units.length > 0 ? Math.round((masteredCount / units.length) * 100) : 0;
  const totalSessions = recentAttempts.length;
  const avgAccuracy =
    totalSessions > 0
      ? Math.round(recentAttempts.reduce((s, a) => s + a.accuracyPercent, 0) / totalSessions)
      : null;
  const overallKktp = avgAccuracy !== null ? evaluateKktp(avgAccuracy) : null;
  const recentMinutes =
    totalSessions > 0
      ? Math.max(
          1,
          Math.round(recentAttempts.reduce((s, a) => s + a.durationSeconds, 0) / 60),
        )
      : 0;

  const domains: DomainId[] = ['reading', 'writing', 'numeracy'];
  const domainRows = domains.map((domain) => {
    const domUnits = units.filter((u) => u.domain === domain);
    const mastered = domUnits.filter((u) => progressMap.get(u.id)?.status === 'mastered').length;
    const inProgress = domUnits.filter((u) => {
      const s = progressMap.get(u.id)?.status;
      return s === 'in_progress' || s === 'emerging' || s === 'needs_practice';
    }).length;
    const notStarted = domUnits.length - mastered - inProgress;
    const pct = domUnits.length > 0 ? Math.round((mastered / domUnits.length) * 100) : 0;
    const domAttempts = recentAttempts.filter((a) => a.domain === domain);
    const domAvg =
      domAttempts.length > 0
        ? Math.round(domAttempts.reduce((s, a) => s + a.accuracyPercent, 0) / domAttempts.length)
        : null;
    const kktp = domAvg !== null ? evaluateKktp(domAvg) : null;
    const narrative = buildDomainAchievementNarrative({
      domain,
      mastered,
      inProgress,
      total: domUnits.length,
      avgAccuracy: domAvg,
    });
    return { domain, total: domUnits.length, mastered, inProgress, notStarted, pct, domAvg, kktp, narrative };
  });

  // ---- SHEET 1: Ringkasan ----
  const sheet1Rows: RowSpec[] = [
    {
      height: 30,
      cells: [{ value: 'LAPORAN PERKEMBANGAN BELAJAR CALISTUNG', style: STYLE.bannerTitle, colSpan: 8 }],
    },
    {
      height: 20,
      cells: [
        {
          value: `Rekap ${RETENTION_DAYS} Hari Terakhir  •  ${NATIONAL_STANDARD_REFS.kurikulum}  •  PPA Revisi 2024`,
          style: STYLE.bannerSub,
          colSpan: 8,
        },
      ],
    },
    { height: 10, cells: [] },
    {
      height: 24,
      cells: [{ value: 'A. IDENTITAS PESERTA DIDIK & PERIODE REKAP', style: STYLE.sectionTitle, colSpan: 8 }],
    },
    {
      height: 22,
      cells: [
        { value: 'Nama Panggilan', style: STYLE.labelCell, colSpan: 2 },
        { value: profile.nickname, style: STYLE.valueCell, colSpan: 2 },
        { value: 'Periode Rekap', style: STYLE.labelCell, colSpan: 2 },
        { value: `${fmtDateShort(cutoffIso)} s.d. ${fmtDateShort(nowIso)}`, style: STYLE.valueCell, colSpan: 2 },
      ],
    },
    {
      height: 22,
      cells: [
        { value: 'Kelas / Fase', style: STYLE.labelCell, colSpan: 2 },
        { value: `Kelas ${grade} SD — ${faseInfo.label} (${faseInfo.gradeRange})`, style: STYLE.valueCell, colSpan: 2 },
        { value: 'Masa Simpan Arsip', style: STYLE.labelCell, colSpan: 2 },
        { value: `${RETENTION_DAYS} hari otomatis (s.d. ${fmtDateShort(expiryIso)})`, style: STYLE.valueCell, colSpan: 2 },
      ],
    },
    {
      height: 22,
      cells: [
        { value: 'Jenis Kelamin', style: STYLE.labelCell, colSpan: 2 },
        { value: genderLabel, style: STYLE.valueCell, colSpan: 2 },
        { value: 'Ambang Penguasaan', style: STYLE.labelCell, colSpan: 2 },
        {
          value: `${profile.masteryConfig.minAccuracyPercent}% × ${profile.masteryConfig.minConsistentSessions} sesi`,
          style: STYLE.valueCell,
          colSpan: 2,
        },
      ],
    },
    {
      height: 22,
      cells: [
        { value: 'Tanggal Dibuat', style: STYLE.labelCell, colSpan: 2 },
        { value: `${fmtDateShort(nowIso)} (${fmtTimeShort(nowIso)})`, style: STYLE.valueCell, colSpan: 2 },
        { value: 'Prinsip Privasi', style: STYLE.labelCell, colSpan: 2 },
        { value: 'Identitas minimal (tanpa nama lengkap / NISN)', style: STYLE.valueCell, colSpan: 2 },
      ],
    },
    { height: 12, cells: [] },
    {
      height: 24,
      cells: [{ value: 'B. RINGKASAN CAPAIAN UTAMA', style: STYLE.sectionTitle, colSpan: 8 }],
    },
    {
      height: 22,
      cells: [
        { value: 'Unit Dikuasai', style: STYLE.kpiLabel, colSpan: 2 },
        { value: 'Sesi (30 Hari)', style: STYLE.kpiLabel, colSpan: 2 },
        { value: 'Rata-rata Akurasi', style: STYLE.kpiLabel, colSpan: 2 },
        { value: 'Predikat KKTP (PPA 2024)', style: STYLE.kpiLabel, colSpan: 2 },
      ],
    },
    {
      height: 30,
      cells: [
        { value: `${masteredCount} / ${units.length} (${completionPct}%)`, style: STYLE.kpiValue, colSpan: 2 },
        { value: `${totalSessions} sesi · ${recentMinutes} mnt`, style: STYLE.kpiValue, colSpan: 2 },
        { value: avgAccuracy !== null ? `${avgAccuracy}%` : 'Belum ada', style: STYLE.kpiValue, colSpan: 2 },
        {
          value: overallKktp ? `${overallKktp.predikat} (${overallKktp.rubrik})` : 'Belum dinilai',
          style: overallKktp ? kktpStyleId(overallKktp.id, false) : STYLE.cellCenter,
          colSpan: 2,
        },
      ],
    },
    { height: 12, cells: [] },
    {
      height: 24,
      cells: [{ value: 'C. CAPAIAN PER BIDANG & ELEMEN CP (BSKAP NO. 032/H/KR/2024)', style: STYLE.sectionTitle, colSpan: 8 }],
    },
    {
      height: 28,
      cells: [
        { value: 'Bidang', style: STYLE.tableHeader },
        { value: 'Mata Pelajaran & Elemen CP', style: STYLE.tableHeader },
        { value: 'Dikuasai', style: STYLE.tableHeader },
        { value: 'Dilatih', style: STYLE.tableHeader },
        { value: 'Tuntas', style: STYLE.tableHeader },
        { value: 'Akurasi 30 Hr', style: STYLE.tableHeader },
        { value: 'Predikat KKTP', style: STYLE.tableHeader },
        { value: 'Deskripsi Capaian & Tindak Lanjut', style: STYLE.tableHeader },
      ],
    },
    ...domainRows.map((d, idx): RowSpec => {
      const zebra = idx % 2 === 1;
      const cp = DOMAIN_SUBJECT_CP[d.domain];
      return {
        height: 44,
        cells: [
          { value: DOMAIN_LABELS[d.domain], style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: `${cp.mapel} — ${cp.elemen}`, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: `${d.mastered}/${d.total}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: d.inProgress, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: d.pct, style: zebra ? STYLE.zebraPct : STYLE.cellPct },
          {
            value: d.domAvg !== null ? d.domAvg : '—',
            style: d.domAvg !== null ? (zebra ? STYLE.zebraPct : STYLE.cellPct) : zebra ? STYLE.zebraCenter : STYLE.cellCenter,
          },
          {
            value: d.kktp ? d.kktp.predikat : 'Belum dinilai',
            style: kktpStyleId(d.kktp?.id, zebra),
          },
          { value: d.narrative, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
        ],
      };
    }),
    { height: 12, cells: [] },
    {
      height: 24,
      cells: [{ value: 'D. ACUAN INTERVAL KKTP (PPA EDISI REVISI 2024)', style: STYLE.sectionTitle, colSpan: 8 }],
    },
    {
      height: 24,
      cells: [
        { value: 'Interval Skor', style: STYLE.tableHeader },
        { value: 'Predikat', style: STYLE.tableHeader },
        { value: 'Kategori Rubrik', style: STYLE.tableHeader, colSpan: 2 },
        { value: 'Rekomendasi Tindak Lanjut', style: STYLE.tableHeader, colSpan: 4 },
      ],
    },
    ...KKTP_RUBRIC_LEVELS.map((tier): RowSpec => ({
      height: 24,
      cells: [
        { value: tier.interval, style: STYLE.cellCenter },
        { value: tier.predikat, style: kktpStyleId(tier.id, false) },
        { value: tier.rubrik, style: STYLE.cellCenter, colSpan: 2 },
        { value: tier.tindakLanjut, style: STYLE.cellLeft, colSpan: 4 },
      ],
    })),
    { height: 10, cells: [] },
    {
      height: 36,
      cells: [
        {
          value: `Catatan Non-Diagnostik: Laporan ini merangkum latihan mandiri pada Calistung sebagai panduan pendampingan guru/orang tua (bukan diagnosis medis atau psikologis). Dasar acuan: ${NATIONAL_STANDARD_REFS.penilaian} dan ${NATIONAL_STANDARD_REFS.privasi}.`,
          style: STYLE.noteMuted,
          colSpan: 8,
        },
      ],
    },
  ];

  // ---- SHEET 2: Peta Kompetensi ----
  const sheet2Rows: RowSpec[] = [
    {
      height: 28,
      cells: [{ value: `PETA KOMPETENSI & CAPAIAN PEMBELAJARAN — ${profile.nickname.toUpperCase()}`, style: STYLE.bannerTitle, colSpan: 11 }],
    },
    {
      height: 20,
      cells: [{ value: `Total ${units.length} unit bertahap (Dasar hingga Mahir) · ${NATIONAL_STANDARD_REFS.cp}`, style: STYLE.bannerSub, colSpan: 11 }],
    },
    {
      height: 28,
      cells: [
        { value: 'No', style: STYLE.tableHeader },
        { value: 'Kode', style: STYLE.tableHeader },
        { value: 'Bidang', style: STYLE.tableHeader },
        { value: 'Fase / Kls', style: STYLE.tableHeader },
        { value: 'Elemen CP', style: STYLE.tableHeader },
        { value: 'Kompetensi / Unit', style: STYLE.tableHeader },
        { value: 'Status', style: STYLE.tableHeader },
        { value: 'Sesi', style: STYLE.tableHeader },
        { value: 'Terbaik', style: STYLE.tableHeader },
        { value: 'Predikat KKTP', style: STYLE.tableHeader },
        { value: 'Tindak Lanjut', style: STYLE.tableHeader },
      ],
    },
    ...units.map((u, idx): RowSpec => {
      const zebra = idx % 2 === 1;
      const p = progressMap.get(u.id);
      const status = p?.status ?? 'not_started';
      const sessions = p?.sessionsCompleted ?? 0;
      const best = p && sessions > 0 ? p.bestAccuracy : null;
      const kktp = getKktpForUnit(status, sessions, best ?? 0);
      const uGrade = u.grade ?? 1;
      const uFase = getFaseForGrade(uGrade);
      return {
        height: 30,
        cells: [
          { value: idx + 1, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: u.level, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: DOMAIN_LABELS[u.domain], style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: `${uFase.label} · Kls ${uGrade}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: getCpElementForUnit(u), style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: u.title, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: STATUS_LABELS[status], style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: sessions, style: zebra ? STYLE.zebraNum : STYLE.cellNum },
          {
            value: best !== null ? best : '—',
            style: best !== null ? (zebra ? STYLE.zebraPct : STYLE.cellPct) : zebra ? STYLE.zebraCenter : STYLE.cellCenter,
          },
          { value: kktp ? kktp.predikat : 'Belum dinilai', style: kktpStyleId(kktp?.id, zebra) },
          {
            value: kktp ? kktp.tindakLanjut : 'Belum dimulai.',
            style: zebra ? STYLE.zebraLeft : STYLE.cellLeft,
          },
        ],
      };
    }),
  ];

  // ---- SHEET 3: Riwayat Sesi (30 Hari) ----
  const dailyRows = buildDailySummaryRows(recentAttempts);
  const sheet3Rows: RowSpec[] = [
    {
      height: 28,
      cells: [{ value: `RIWAYAT SESI BELAJAR (${RETENTION_DAYS} HARI TERAKHIR) — ${profile.nickname.toUpperCase()}`, style: STYLE.bannerTitle, colSpan: 10 }],
    },
    {
      height: 20,
      cells: [{ value: `Periode ${fmtDateShort(cutoffIso)} s.d. ${fmtDateShort(nowIso)} · Data rinci dibersihkan otomatis setelah ${RETENTION_DAYS} hari`, style: STYLE.bannerSub, colSpan: 10 }],
    },
    {
      height: 28,
      cells: [
        { value: 'No', style: STYLE.tableHeader },
        { value: 'Tanggal', style: STYLE.tableHeader },
        { value: 'Waktu', style: STYLE.tableHeader },
        { value: 'Bidang', style: STYLE.tableHeader },
        { value: 'Unit / Level', style: STYLE.tableHeader },
        { value: 'Skor Soal', style: STYLE.tableHeader },
        { value: 'Akurasi', style: STYLE.tableHeader },
        { value: 'Predikat KKTP', style: STYLE.tableHeader },
        { value: 'Durasi (mnt)', style: STYLE.tableHeader },
        { value: 'Sisa Simpan', style: STYLE.tableHeader },
      ],
    },
  ];

  if (recentAttempts.length === 0) {
    sheet3Rows.push({
      height: 28,
      cells: [{ value: `Belum ada sesi latihan yang tercatat dalam ${RETENTION_DAYS} hari terakhir.`, style: STYLE.emptyRow, colSpan: 10 }],
    });
  } else {
    recentAttempts.forEach((att, idx) => {
      const zebra = idx % 2 === 1;
      const u = unitMap.get(att.unitId);
      const kktp = evaluateKktp(att.accuracyPercent);
      const daysLeft = computeDaysRemaining(att.completedAt, nowIso);
      const mins = Math.max(1, Math.round(att.durationSeconds / 60));
      sheet3Rows.push({
        height: 24,
        cells: [
          { value: idx + 1, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: fmtDateShort(att.completedAt), style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: fmtTimeShort(att.completedAt), style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: DOMAIN_LABELS[att.domain], style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: u ? `${u.level} — ${u.title}` : att.unitId, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: `${att.correctCount} / ${att.totalQuestions}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: att.accuracyPercent, style: zebra ? STYLE.zebraPct : STYLE.cellPct },
          { value: kktp.predikat, style: kktpStyleId(kktp.id, zebra) },
          { value: mins, style: zebra ? STYLE.zebraNum : STYLE.cellNum },
          { value: `${daysLeft} hari`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
        ],
      });
    });

    sheet3Rows.push({ height: 12, cells: [] });
    sheet3Rows.push({
      height: 24,
      cells: [{ value: 'REKAP HARIAN', style: STYLE.sectionTitle, colSpan: 10 }],
    });
    sheet3Rows.push({
      height: 24,
      cells: [
        { value: 'Tanggal', style: STYLE.tableHeader, colSpan: 2 },
        { value: 'Jumlah Sesi', style: STYLE.tableHeader },
        { value: 'Bidang Dilatih', style: STYLE.tableHeader, colSpan: 3 },
        { value: 'Benar / Soal', style: STYLE.tableHeader },
        { value: 'Rata-rata', style: STYLE.tableHeader },
        { value: 'Total Menit', style: STYLE.tableHeader, colSpan: 2 },
      ],
    });
    dailyRows.forEach((dr, idx) => {
      const zebra = idx % 2 === 1;
      sheet3Rows.push({
        height: 22,
        cells: [
          { value: dr.dateKey, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter, colSpan: 2 },
          { value: dr.sessions, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: dr.domains.map((d) => DOMAIN_LABELS[d]).join(', '), style: zebra ? STYLE.zebraLeft : STYLE.cellLeft, colSpan: 3 },
          { value: `${dr.correctCount} / ${dr.totalQuestions}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: dr.avgAccuracy, style: zebra ? STYLE.zebraPct : STYLE.cellPct },
          { value: dr.totalMinutes, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter, colSpan: 2 },
        ],
      });
    });
  }

  // ---- SHEET 4: Catatan Pendamping ----
  const sheet4Rows: RowSpec[] = [
    {
      height: 28,
      cells: [{ value: `CATATAN PENDAMPING & PROFIL BELAJAR — ${profile.nickname.toUpperCase()}`, style: STYLE.bannerTitle, colSpan: 5 }],
    },
    {
      height: 20,
      cells: [{ value: `${NATIONAL_STANDARD_REFS.pembelajaranMendalam}`, style: STYLE.bannerSub, colSpan: 5 }],
    },
    {
      height: 26,
      cells: [
        { value: 'No', style: STYLE.tableHeader },
        { value: 'Tanggal', style: STYLE.tableHeader },
        { value: 'Kategori', style: STYLE.tableHeader },
        { value: 'Isi Catatan Observasi / Dukungan / Target', style: STYLE.tableHeader, colSpan: 2 },
      ],
    },
  ];

  if (notes.length === 0) {
    sheet4Rows.push({
      height: 26,
      cells: [{ value: 'Belum ada catatan pendamping yang tersimpan.', style: STYLE.emptyRow, colSpan: 5 }],
    });
  } else {
    notes.forEach((n, idx) => {
      const zebra = idx % 2 === 1;
      sheet4Rows.push({
        height: 32,
        cells: [
          { value: idx + 1, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: fmtDateShort(n.createdAt), style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: NOTE_LABELS[n.category], style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: n.text, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft, colSpan: 2 },
        ],
      });
    });
  }

  sheet4Rows.push({ height: 12, cells: [] });
  sheet4Rows.push({
    height: 24,
    cells: [{ value: 'KETERKAITAN DIMENSI PEMBELAJARAN MENDALAM', style: STYLE.sectionTitle, colSpan: 5 }],
  });
  sheet4Rows.push({
    height: 24,
    cells: [
      { value: 'Bidang', style: STYLE.tableHeader },
      { value: 'Mata Pelajaran', style: STYLE.tableHeader },
      { value: 'Dimensi Utama', style: STYLE.tableHeader, colSpan: 3 },
    ],
  });
  domains.forEach((d, idx) => {
    const zebra = idx % 2 === 1;
    const cp = DOMAIN_SUBJECT_CP[d];
    sheet4Rows.push({
      height: 22,
      cells: [
        { value: DOMAIN_LABELS[d], style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
        { value: cp.mapel, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
        { value: cp.dimensi, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft, colSpan: 3 },
      ],
    });
  });

  return packWorkbook(
    [
      {
        name: 'Ringkasan',
        colWidths: [14, 30, 11, 10, 10, 13, 17, 42],
        rows: sheet1Rows,
        freezeRows: 2,
      },
      {
        name: 'Peta Kompetensi',
        colWidths: [5, 7, 12, 13, 30, 26, 16, 7, 10, 17, 38],
        rows: sheet2Rows,
        freezeRows: 3,
        autoFilterRange: `A3:K${3 + units.length}`,
      },
      {
        name: 'Riwayat 30 Hari',
        colWidths: [5, 14, 9, 12, 28, 12, 10, 17, 12, 13],
        rows: sheet3Rows,
        freezeRows: 3,
        autoFilterRange: `A3:J${3 + Math.max(1, recentAttempts.length)}`,
      },
      {
        name: 'Catatan Pendamping',
        colWidths: [6, 15, 14, 34, 34],
        rows: sheet4Rows,
        freezeRows: 3,
      },
    ],
    nowIso,
  );
}

export interface ClassSummaryRowInput {
  profile: LearnerProfile;
  progress: UnitProgress[];
  attempts: ActivityAttempt[];
}

/** Builds a comparative 30-day Excel workbook across all stored learner profiles. */
export function buildAllLearnersExcelWorkbook(
  entries: ClassSummaryRowInput[],
  totalUnits: number,
  nowIso: string = new Date().toISOString(),
): Uint8Array {
  const cutoffIso = getRetentionCutoffIso(nowIso);
  const rows: RowSpec[] = [
    {
      height: 30,
      cells: [{ value: 'REKAP PERKEMBANGAN SEMUA MURID — CALISTUNG', style: STYLE.bannerTitle, colSpan: 9 }],
    },
    {
      height: 20,
      cells: [{ value: `Periode ${RETENTION_DAYS} hari: ${fmtDateShort(cutoffIso)} s.d. ${fmtDateShort(nowIso)} · ${NATIONAL_STANDARD_REFS.kurikulum}`, style: STYLE.bannerSub, colSpan: 9 }],
    },
    {
      height: 28,
      cells: [
        { value: 'No', style: STYLE.tableHeader },
        { value: 'Nama Panggilan', style: STYLE.tableHeader },
        { value: 'Kelas / Fase', style: STYLE.tableHeader },
        { value: 'Jenis Kelamin', style: STYLE.tableHeader },
        { value: 'Unit Dikuasai', style: STYLE.tableHeader },
        { value: 'Tuntas', style: STYLE.tableHeader },
        { value: 'Sesi 30 Hr', style: STYLE.tableHeader },
        { value: 'Rata-rata', style: STYLE.tableHeader },
        { value: 'Predikat KKTP', style: STYLE.tableHeader },
      ],
    },
    ...entries.map((entry, idx): RowSpec => {
      const zebra = idx % 2 === 1;
      const grade: GradeLevel = entry.profile.gradeLevel ?? 1;
      const fase = getFaseForGrade(grade);
      const mastered = entry.progress.filter((p) => p.status === 'mastered').length;
      const pct = totalUnits > 0 ? Math.round((mastered / totalUnits) * 100) : 0;
      const recent = entry.attempts.filter((a) => computeDaysRemaining(a.completedAt, nowIso) > 0);
      const avg =
        recent.length > 0
          ? Math.round(recent.reduce((s, a) => s + a.accuracyPercent, 0) / recent.length)
          : null;
      const kktp = avg !== null ? evaluateKktp(avg) : null;
      return {
        height: 24,
        cells: [
          { value: idx + 1, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: entry.profile.nickname, style: zebra ? STYLE.zebraLeft : STYLE.cellLeft },
          { value: `Kls ${grade} · ${fase.label}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: entry.profile.gender === 'girl' ? 'Perempuan' : 'Laki-laki', style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: `${mastered}/${totalUnits}`, style: zebra ? STYLE.zebraCenter : STYLE.cellCenter },
          { value: pct, style: zebra ? STYLE.zebraPct : STYLE.cellPct },
          { value: recent.length, style: zebra ? STYLE.zebraNum : STYLE.cellNum },
          {
            value: avg !== null ? avg : '—',
            style: avg !== null ? (zebra ? STYLE.zebraPct : STYLE.cellPct) : zebra ? STYLE.zebraCenter : STYLE.cellCenter,
          },
          { value: kktp ? kktp.predikat : 'Belum dinilai', style: kktpStyleId(kktp?.id, zebra) },
        ],
      };
    }),
  ];

  return packWorkbook(
    [
      {
        name: 'Rekap Semua Murid',
        colWidths: [5, 22, 14, 14, 14, 10, 12, 11, 18],
        rows,
        freezeRows: 3,
        autoFilterRange: `A3:I${3 + Math.max(1, entries.length)}`,
      },
    ],
    nowIso,
  );
}
