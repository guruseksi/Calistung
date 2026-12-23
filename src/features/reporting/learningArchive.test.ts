import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { ALL_UNITS } from '../../content/index';
import {
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type ActivityAttempt,
  type CompanionNote,
  type LearnerProfile,
  type UnitProgress,
} from '../../models/types';
import {
  DOMAIN_SUBJECT_CP,
  evaluateKktp,
  getCpElementForUnit,
  getFaseForGrade,
} from './nationalStandards';
import {
  MS_PER_DAY,
  buildArchiveFileName,
  computeDaysRemaining,
  computeDaysUntilExpiry,
  formatFileSize,
  getExpiryIso,
  isWithinRetentionWindow,
  splitExpiredByExpiry,
} from './learningArchive';
import {
  buildAllLearnersExcelWorkbook,
  buildLearnerExcelWorkbook,
  escapeXml,
  neutralizeFormula,
} from './excelReport';

function makeProfile(overrides: Partial<LearnerProfile> = {}): LearnerProfile {
  const now = '2026-12-17T04:00:00.000Z';
  return {
    id: 'prof_test_1',
    nickname: 'Sari',
    ageMode: 'teen',
    gradeLevel: 4,
    gender: 'girl',
    avatarId: 'girl',
    selectedDomains: ['reading', 'writing', 'numeracy'],
    settings: { ...DEFAULT_SETTINGS },
    masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
    initialAssessmentCompleted: false,
    unlockedUnitIds: ['read-a0', 'write-b0', 'num-c0'],
    companionConsentAccepted: true,
    createdAt: now,
    updatedAt: now,
    totalMinutesActive: 15,
    ...overrides,
  };
}

test('getFaseForGrade maps grades 1-6 to Fase A, B, and C', () => {
  assert.equal(getFaseForGrade(1).fase, 'A');
  assert.equal(getFaseForGrade(2).fase, 'A');
  assert.equal(getFaseForGrade(3).fase, 'B');
  assert.equal(getFaseForGrade(4).fase, 'B');
  assert.equal(getFaseForGrade(5).fase, 'C');
  assert.equal(getFaseForGrade(6).fase, 'C');
});

test('evaluateKktp matches PPA 2024 4-interval boundaries', () => {
  assert.equal(evaluateKktp(0).id, 'perlu_bimbingan');
  assert.equal(evaluateKktp(40).id, 'perlu_bimbingan');
  assert.equal(evaluateKktp(41).id, 'cukup');
  assert.equal(evaluateKktp(65).id, 'cukup');
  assert.equal(evaluateKktp(66).id, 'baik');
  assert.equal(evaluateKktp(85).id, 'baik');
  assert.equal(evaluateKktp(86).id, 'sangat_baik');
  assert.equal(evaluateKktp(100).id, 'sangat_baik');
});

test('getCpElementForUnit maps every unit in the 29-unit curriculum to a specific CP element', () => {
  assert.equal(ALL_UNITS.length, 29);
  for (const unit of ALL_UNITS) {
    const el = getCpElementForUnit(unit);
    assert.ok(el.length > 0, `empty CP element for ${unit.id}`);
    assert.notEqual(
      el,
      DOMAIN_SUBJECT_CP[unit.domain].elemen,
      `unit ${unit.id} fell back to generic domain element`,
    );
  }
});

test('30-day retention helpers handle boundaries and invalid ISO dates', () => {
  const nowMs = Date.parse('2026-12-17T00:00:00.000Z');
  const nowIso = new Date(nowMs).toISOString();
  const daysAgo = (d: number) => new Date(nowMs - d * MS_PER_DAY).toISOString();

  assert.equal(isWithinRetentionWindow(daysAgo(0), nowIso), true);
  assert.equal(isWithinRetentionWindow(daysAgo(15), nowIso), true);
  assert.equal(isWithinRetentionWindow(daysAgo(29), nowIso), true);
  assert.equal(isWithinRetentionWindow(daysAgo(30), nowIso), true);
  assert.equal(isWithinRetentionWindow(daysAgo(31), nowIso), false);
  assert.equal(isWithinRetentionWindow('not-a-date', nowIso), false);

  assert.equal(computeDaysRemaining(daysAgo(0), nowIso), 30);
  assert.equal(computeDaysRemaining(daysAgo(15), nowIso), 15);
  assert.equal(computeDaysRemaining(daysAgo(29), nowIso), 1);
  assert.equal(computeDaysRemaining(daysAgo(30), nowIso), 0);
  assert.equal(computeDaysRemaining(daysAgo(31), nowIso), 0);
  assert.equal(computeDaysRemaining('invalid', nowIso), 0);

  const expToday = getExpiryIso(nowIso);
  assert.equal(computeDaysUntilExpiry(expToday, nowIso), 30);
  assert.equal(computeDaysUntilExpiry(nowIso, nowIso), 0);

  const split = splitExpiredByExpiry(
    [
      { id: 'ok', expiresAt: new Date(nowMs + MS_PER_DAY).toISOString() },
      { id: 'eq', expiresAt: nowIso },
      { id: 'old', expiresAt: daysAgo(1) },
      { id: 'bad', expiresAt: 'invalid' },
    ],
    nowIso,
  );
  assert.deepEqual(
    split.active.map((i) => i.id),
    ['ok'],
  );
  assert.deepEqual(
    split.expired.map((i) => i.id),
    ['eq', 'old', 'bad'],
  );

  assert.equal(buildArchiveFileName('Sari Putri!', 4, '2026-12-17'), 'Laporan_Calistung_Sari_Putri_Kls4_2026-12-17.xlsx');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(4096), '4.0 KB');
});

test('buildLearnerExcelWorkbook creates valid OOXML .xlsx zip with formula and XML escaping', () => {
  const nowIso = '2026-12-17T04:00:00.000Z';
  const profile = makeProfile({ nickname: '=SUM(A1) <Test> & "Budi"' });
  const progress: UnitProgress[] = [
    {
      id: 'prog_1',
      profileId: profile.id,
      unitId: 'write-b0',
      domain: 'writing',
      status: 'mastered',
      sessionsCompleted: 1,
      passingSessions: 1,
      totalAttempts: 5,
      correctCount: 5,
      wrongCount: 0,
      hintsUsed: 0,
      bestAccuracy: 100,
      lastAccuracy: 100,
      currentDifficulty: 1,
      spacedStage: 1,
      nextReviewAt: null,
      lastPracticedAt: nowIso,
    },
  ];
  const attempts: ActivityAttempt[] = [
    {
      id: 'att_1',
      profileId: profile.id,
      unitId: 'write-b0',
      domain: 'writing',
      startedAt: nowIso,
      completedAt: nowIso,
      durationSeconds: 120,
      totalQuestions: 5,
      correctCount: 5,
      accuracyPercent: 100,
      hintsUsed: 0,
      scaffoldsTriggered: 0,
      startingDifficulty: 1,
      endingDifficulty: 1,
      statusAfter: 'mastered',
      answerIds: [],
    },
  ];
  const notes: CompanionNote[] = [
    { id: 'n1', profileId: profile.id, category: 'observasi', text: '+1+1', createdAt: nowIso, updatedAt: nowIso },
    { id: 'n2', profileId: profile.id, category: 'dukungan', text: '-2*3', createdAt: nowIso, updatedAt: nowIso },
    { id: 'n3', profileId: profile.id, category: 'target', text: '@cmd', createdAt: nowIso, updatedAt: nowIso },
  ];

  assert.equal(neutralizeFormula('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeXml('<>&"\''), '&lt;&gt;&amp;&quot;&apos;');

  const bytes = buildLearnerExcelWorkbook({
    profile,
    units: ALL_UNITS,
    progress,
    attempts,
    notes,
    nowIso,
  });

  // PK\x03\x04 ZIP header
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const entries = unzipSync(bytes);
  const expectedFiles = [
    '[Content_Types].xml',
    '_rels/.rels',
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/styles.xml',
    'docProps/core.xml',
    'xl/worksheets/sheet1.xml',
    'xl/worksheets/sheet2.xml',
    'xl/worksheets/sheet3.xml',
    'xl/worksheets/sheet4.xml',
  ];
  for (const name of expectedFiles) {
    assert.ok(entries[name], `missing archive entry: ${name}`);
  }

  const workbookXml = strFromU8(entries['xl/workbook.xml']);
  for (const sheetName of ['Ringkasan', 'Peta Kompetensi', 'Riwayat 30 Hari', 'Catatan Pendamping']) {
    assert.ok(workbookXml.includes(`name="${sheetName}"`), `missing sheet ${sheetName}`);
  }

  const sheet1Xml = strFromU8(entries['xl/worksheets/sheet1.xml']);
  assert.ok(sheet1Xml.includes('&apos;=SUM(A1) &lt;Test&gt; &amp; &quot;Budi&quot;'));

  const sheet4Xml = strFromU8(entries['xl/worksheets/sheet4.xml']);
  assert.ok(sheet4Xml.includes('&apos;+1+1'));
  assert.ok(sheet4Xml.includes('&apos;-2*3'));
  assert.ok(sheet4Xml.includes('&apos;@cmd'));
});

test('buildAllLearnersExcelWorkbook produces valid comparative workbook', () => {
  const bytes = buildAllLearnersExcelWorkbook(
    [
      { profile: makeProfile({ nickname: 'Sari', gradeLevel: 4 }), progress: [], attempts: [] },
      { profile: makeProfile({ id: 'p2', nickname: 'Budi', gradeLevel: 2, gender: 'boy' }), progress: [], attempts: [] },
    ],
    ALL_UNITS.length,
    '2026-12-17T04:00:00.000Z',
  );
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const entries = unzipSync(bytes);
  assert.ok(entries['xl/worksheets/sheet1.xml']);
  assert.ok(strFromU8(entries['xl/workbook.xml']).includes('name="Rekap Semua Murid"'));
});
