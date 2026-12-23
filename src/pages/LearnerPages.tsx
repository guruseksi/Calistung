import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, Check, CheckCircle2, ShieldCheck, Trophy, Volume2 } from 'lucide-react';
import {
  ALL_GRADES,
  DOMAIN_DESCRIPTIONS,
  DOMAIN_LABELS,
  GENDER_OPTIONS,
  GRADE_LABELS,
  type DomainId,
  type GradeLevel,
  type TextSize,
  type VoicePersona,
} from '../models/types';
import { ALL_UNITS, getRoadmapLabel, getRoadmapUnits } from '../content/index';
import { getDueReviews } from '../features/adaptive-learning/engine';
import { computeLearnerHud, getActiveRoadmapUnitId } from '../features/adaptive-learning/roadmap';
import { useApp } from '../app/AppContext';
import { LearnerAvatar } from '../components/Avatars';
import { CalistungScene3D } from '../components/CalistungScene3D';
import { LearningCard } from '../components/Cards';
import { CategoryRoadmap } from '../components/CategoryRoadmap';
import { AudioButton, InstallPWAButton, ProgressIndicator } from '../components/CommonUI';
import { DeveloperCredit } from '../components/DeveloperCredit';
import { LeaderboardSheet } from '../components/LeaderboardSheet';
import { MagneticButton, TiltCard3D } from '../components/MotionPrimitives';
import { DomainMedallion } from '../components/RoadmapVectors';
import {
  getTtsEngineStatus,
  playUiSound,
  setAmbientPreferences,
  subscribeTtsStatus,
  type TtsStatus,
} from '../services/audio';

const ALL_DOMAINS: DomainId[] = ['reading', 'writing', 'numeracy'];

export const LearnerHomePage: React.FC = () => {
  const { activeProfile, progress, progressMap, attempts, setLearnerRoute, startLesson } = useApp();
  const [focusDomain, setFocusDomain] = useState<DomainId | 'all'>('all');
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const nowIso = useMemo(() => new Date().toISOString(), []);

  if (!activeProfile) return null;

  const grade: GradeLevel = activeProfile.gradeLevel ?? 1;
  const hud = computeLearnerHud(progress, attempts);
  const dueReviews = getDueReviews(progress, ALL_UNITS, nowIso);

  const domainSummaries = ALL_DOMAINS.map((domain) => {
    const units = getRoadmapUnits(domain);
    const mastered = units.filter((u) => progressMap.get(u.id)?.status === 'mastered').length;
    const activeId = getActiveRoadmapUnitId(units, progressMap, activeProfile, grade);
    const activeIdx = Math.max(0, units.findIndex((u) => u.id === activeId));
    const activeUnit = units[activeIdx] ?? units[0];
    return {
      domain,
      mastered,
      total: units.length,
      nextLevel: activeIdx + 1,
      nextLabel: activeUnit ? getRoadmapLabel(activeUnit) : '',
    };
  });

  const primaryDomain: DomainId =
    focusDomain === 'all'
      ? (domainSummaries.find((d) => d.mastered < d.total)?.domain ?? 'reading')
      : focusDomain;
  const primarySummary = domainSummaries.find((d) => d.domain === primaryDomain) ?? domainSummaries[0];

  const handleOpenDomain = (domain: DomainId) => {
    playUiSound('nav');
    setLearnerRoute(domain);
  };

  return (
    <div className="max-w-[960px] mx-auto w-full flex-1 flex flex-col gap-3.5 sm:gap-7 pb-32 rt-fade-in">
      {/* Hero greeting + interactive Three.js 3D showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-center gap-2.5 lg:gap-8">
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-3.5">
            <LearnerAvatar
              avatarId={activeProfile.avatarId}
              gender={activeProfile.gender}
              size={54}
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#5B21B6]">
                {GRADE_LABELS[grade]} · Level {hud.level}
              </p>
              <h1 className="font-display font-extrabold text-[26px] sm:text-[34px] leading-[1.1] text-[#0F1B3D] truncate">
                Halo, {activeProfile.nickname}!
              </h1>
            </div>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <MagneticButton
              type="button"
              strength={6}
              shimmer
              onClick={() => handleOpenDomain(primaryDomain)}
              className="rt-btn-primary px-4 sm:px-6 h-[48px] sm:h-[50px] text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 flex-1 sm:flex-none whitespace-nowrap"
            >
              <span>
                <span className="hidden sm:inline">Buka </span>
                {DOMAIN_LABELS[primaryDomain]} ·{' '}
                <span className="sm:hidden">Lv </span>
                <span className="hidden sm:inline">Level </span>
                {primarySummary.nextLevel}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </MagneticButton>

            <MagneticButton
              type="button"
              strength={4}
              data-testid="home-leaderboard-btn"
              onClick={() => {
                playUiSound('tap');
                setLeaderboardOpen(true);
              }}
              className="rt-btn-secondary px-4 h-[48px] sm:h-[50px] text-sm font-extrabold inline-flex items-center justify-center gap-2 border-[#FCD34D] bg-white shrink-0"
            >
              <Trophy className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>Peringkat</span>
            </MagneticButton>
          </div>
        </div>

        <div className="lg:col-span-6">
          <CalistungScene3D
            focusDomain={focusDomain}
            className="h-[172px] sm:h-[244px] lg:h-[276px]"
            showHint
          />
        </div>
      </section>

      {/* 3 Interactive 3D Perspective Tilt + Z-Axis Pop-Out category cards */}
      <section aria-label="Pilih kategori belajar" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        {domainSummaries.map(({ domain, mastered, total, nextLevel, nextLabel }) => {
          const isHighlighted = primaryDomain === domain;
          return (
            <TiltCard3D
              key={domain}
              as="button"
              maxTilt={8}
              borderBeam={isHighlighted}
              ariaLabel={`Buka peta ${DOMAIN_LABELS[domain]}, ${mastered} dari ${total} level dikuasai, lanjut Level ${nextLevel} ${nextLabel}`}
              onPointerEnter={() => setFocusDomain(domain)}
              onPointerLeave={() => setFocusDomain('all')}
              onClick={() => handleOpenDomain(domain)}
              className={`w-full rounded-2xl bg-white border p-3.5 sm:p-5 flex sm:flex-col items-center sm:items-stretch gap-3 sm:gap-4 cursor-pointer shadow-[0_10px_28px_rgba(15,27,61,0.06)] hover:shadow-[0_18px_38px_rgba(91,33,182,0.12)] ${
                isHighlighted ? 'border-[#C4B5FD]' : 'border-[#E4DCFF]'
              }`}
            >
              <div className="rt-tilt-z-3 flex items-center justify-between gap-2 shrink-0">
                <DomainMedallion domain={domain} selected={isHighlighted} size="lg" />
                <span className="hidden sm:inline font-mono text-xs font-semibold text-[#4B5575] tabular-nums">
                  {mastered}/{total}
                </span>
              </div>

              <div className="rt-tilt-z-2 flex-1 min-w-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display font-extrabold text-lg text-[#0F1B3D] leading-tight">
                    {DOMAIN_LABELS[domain]}
                  </h2>
                  <span className="sm:hidden font-mono text-xs font-semibold text-[#4B5575] tabular-nums">
                    {mastered}/{total}
                  </span>
                </div>
                <p className="text-xs text-[#4B5575] leading-snug line-clamp-2">
                  {DOMAIN_DESCRIPTIONS[domain]}
                </p>
              </div>

              <div className="rt-tilt-z-1 hidden sm:block space-y-2 pt-1 border-t border-[#F0EBFF]">
                <ProgressIndicator value={mastered} max={total} showPercent={false} size="sm" />
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#5B21B6]">
                  <span className="truncate">
                    Lv {nextLevel} · {nextLabel}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </div>
              </div>

              <ArrowRight className="sm:hidden w-4 h-4 text-[#5B21B6] shrink-0" aria-hidden="true" />
            </TiltCard3D>
          );
        })}
      </section>

      {dueReviews.length > 0 && (
        <div className="rounded-2xl border border-[#C4B5FD] bg-white px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarClock className="w-4 h-4 text-[#6D28D9] shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-bold text-[#0F1B3D] truncate">
              Jadwal ulang: {getRoadmapLabel(dueReviews[0].unit)}
            </p>
          </div>
          <MagneticButton
            type="button"
            strength={4}
            onClick={() => startLesson(dueReviews[0].unit.id)}
            className="rt-btn-secondary px-3.5 min-h-[36px] text-xs font-bold shrink-0"
          >
            Latih
          </MagneticButton>
        </div>
      )}

      {/* Unboxed honest progress strip */}
      <div className="pt-4 border-t border-[#E4DCFF] grid grid-cols-3 gap-3 text-center">
        <div>
          <p className="text-xl sm:text-2xl font-display font-extrabold text-[#0F1B3D] tabular-nums">
            {hud.totalStars}
          </p>
          <p className="text-xs font-semibold text-[#4B5575]">Bintang</p>
        </div>
        <div>
          <p className="text-xl sm:text-2xl font-display font-extrabold text-[#0F1B3D] tabular-nums">
            {hud.sessionsCompleted}
          </p>
          <p className="text-xs font-semibold text-[#4B5575]">Sesi Selesai</p>
        </div>
        <div>
          <p className="text-xl sm:text-2xl font-display font-extrabold text-[#0F1B3D] tabular-nums">
            {activeProfile.totalMinutesActive}
          </p>
          <p className="text-xs font-semibold text-[#4B5575]">Menit Belajar</p>
        </div>
      </div>

      <DeveloperCredit variant="footer" className="mt-7 sm:mt-9 pt-2 pb-1" />

      <LeaderboardSheet open={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />
    </div>
  );
};

export const DomainUnitsPage: React.FC<{ domain: DomainId }> = ({ domain }) => {
  const {
    activeProfile,
    progress,
    progressMap,
    attempts,
    startLesson,
    openAlphabetStudio,
    updateActiveProfile,
    openParentGate,
  } = useApp();

  if (!activeProfile) return null;

  return (
    <CategoryRoadmap
      domain={domain}
      profile={activeProfile}
      progress={progress}
      progressMap={progressMap}
      attempts={attempts}
      onSelectUnit={startLesson}
      onChangeGrade={(g) => void updateActiveProfile({ gradeLevel: g })}
      onOpenParent={openParentGate}
      onOpenAlphabet={
        domain === 'reading' || domain === 'writing'
          ? () => openAlphabetStudio(domain)
          : undefined
      }
    />
  );
};

export const LearningJourneyPage: React.FC = () => <DomainUnitsPage domain="reading" />;

export const LearnerSettingsPage: React.FC = () => {
  const { activeProfile, updateActiveProfile, updateSettings, openParentGate } = useApp();
  const [ttsStatus, setTtsStatus] = useState<TtsStatus>(() => getTtsEngineStatus());
  const [nickInput, setNickInput] = useState(activeProfile?.nickname ?? '');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setNickInput(activeProfile?.nickname ?? '');
  }, [activeProfile?.nickname]);

  useEffect(() => subscribeTtsStatus(setTtsStatus), []);

  if (!activeProfile) return null;

  const grade: GradeLevel = activeProfile.gradeLevel ?? 1;
  const currentGender = activeProfile.gender ?? (activeProfile.avatarId === 'girl' ? 'girl' : 'boy');
  const s = activeProfile.settings;
  const persona: VoicePersona = s.voicePersona ?? 'ceria';
  const sampleText = 'Halo! Ayo lanjutkan belajar membaca, menulis, dan berhitung pelan-pelan hari ini.';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nickInput.trim();
    if (cleaned.length < 2) return;
    await updateActiveProfile({ nickname: cleaned });
    playUiSound('gentle_ok');
    setSavedMsg('Nama tersimpan.');
    window.setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <div className="max-w-[680px] mx-auto w-full space-y-4 pb-24 rt-fade-in">
      <h1 className="sr-only">Pengaturan</h1>

      <LearningCard title="Profil belajar">
        <div className="space-y-4">
          <div className="flex items-center gap-3.5">
            <LearnerAvatar
              avatarId={activeProfile.avatarId}
              gender={activeProfile.gender}
              size={52}
            />
            <form onSubmit={(e) => void handleSaveName(e)} className="flex-1 flex gap-2 min-w-0">
              <input
                type="text"
                value={nickInput}
                onChange={(e) => setNickInput(e.target.value)}
                maxLength={32}
                aria-label="Nama panggilan"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border-[1.5px] border-[#CBBCF9] bg-[#FAF8FF] text-sm font-semibold text-[#0F1B3D]"
              />
              <button type="submit" className="rt-btn-primary px-4 min-h-[44px] text-xs sm:text-sm shrink-0">
                Simpan
              </button>
            </form>
          </div>
          {savedMsg && (
            <p role="status" className="text-xs font-semibold text-[#047857] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{savedMsg}</span>
            </p>
          )}

          <div>
            <p className="text-xs font-bold text-[#0F1B3D] mb-2">Jenis kelamin</p>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Pilih jenis kelamin">
              {GENDER_OPTIONS.map((opt) => {
                const selected = currentGender === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      playUiSound('select');
                      void updateActiveProfile({ gender: opt.id, avatarId: opt.id });
                    }}
                    className={`min-h-[50px] px-2.5 sm:px-3 rounded-xl border-[1.5px] flex items-center justify-between gap-1.5 sm:gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#EFEAFF] border-[#6D28D9] text-[#0F1B3D]'
                        : 'bg-white border-[#E4DCFF] text-[#0F1B3D] hover:border-[#A78BFA]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <LearnerAvatar
                        avatarId={opt.id}
                        gender={opt.id}
                        size={30}
                        className={selected ? 'border-[#6D28D9]' : 'border-[#D5CCF0]'}
                      />
                      <span className="text-[13px] sm:text-sm font-display font-extrabold whitespace-nowrap">{opt.label}</span>
                    </span>
                    {selected && (
                      <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#0F1B3D] text-white inline-flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-[#0F1B3D] mb-2">Kelas SD</p>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Pilih kelas SD">
              {ALL_GRADES.map((g) => {
                const selected = grade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      playUiSound('select');
                      void updateActiveProfile({ gradeLevel: g });
                    }}
                    className={`min-h-[42px] rounded-xl border-[1.5px] text-xs sm:text-sm font-display font-extrabold cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#0F1B3D] border-[#0F1B3D] text-white'
                        : 'bg-[#F6F3FF] border-[#E4DCFF] text-[#0F1B3D] hover:border-[#A78BFA]'
                    }`}
                  >
                    Kelas {g} SD
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </LearningCard>

      <LearningCard title="Suara Baca Indonesia">
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            {([
              ['ceria', 'Kak Nara', 'Ceria & hangat'],
              ['ramah', 'Kak Bima', 'Ramah & santai'],
            ] as const).map(([id, name, desc]) => (
              <button
                key={id}
                type="button"
                aria-pressed={persona === id}
                onClick={() => void updateSettings({ voicePersona: id })}
                className={`p-3 rounded-2xl border-[1.5px] text-left flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                  persona === id ? 'border-[#6D28D9] bg-[#EFEAFF]' : 'border-[#E4DCFF] bg-white hover:bg-[#FAF8FF]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                      persona === id ? 'bg-[#0F1B3D] text-white' : 'bg-[#EFEAFF] text-[#4B5575]'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-xs text-ink truncate">{name}</p>
                    <p className="text-[11px] text-ink-muted truncate">{desc}</p>
                  </div>
                </div>
                {persona === id && (
                  <span className="w-4 h-4 rounded-full bg-[#0F1B3D] text-white inline-flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {([
                [0.8, 'Pelan'],
                [0.95, 'Sedang'],
                [1.1, 'Cepat'],
              ] as const).map(([rate, label]) => (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={s.speechRate === rate}
                  onClick={() => void updateSettings({ speechRate: rate })}
                  className={`px-3 py-1.5 min-h-[40px] rounded-xl border-[1.5px] text-xs font-semibold cursor-pointer ${
                    s.speechRate === rate
                      ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink font-bold'
                      : 'border-[#E4DCFF] bg-white text-ink-muted'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <AudioButton
              text={sampleText}
              label="Tes"
              persona={persona}
              ageMode={activeProfile.ageMode}
              rate={s.speechRate}
              disabled={!s.soundEnabled}
              compact
            />
          </div>

          {ttsStatus.engine === 'unavailable' && (
            <p className="text-xs text-ink-muted">
              Browser ini belum mendukung pembacaan suara otomatis.
            </p>
          )}
        </div>
      </LearningCard>

      <LearningCard title="Aksesibilitas">
        <div className="divide-y divide-[#E4DCFF]">
          <div className="py-3 first:pt-0 space-y-2">
            <p className="text-sm font-bold text-ink">Ukuran huruf</p>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['normal', 'Normal'],
                ['large', 'Besar'],
                ['xlarge', 'Ekstra'],
              ] as [TextSize, string][]).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={s.textSize === val}
                  onClick={() => void updateSettings({ textSize: val })}
                  className={`py-2 min-h-[40px] rounded-xl border-[1.5px] text-xs font-semibold cursor-pointer ${
                    s.textSize === val
                      ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink font-bold'
                      : 'border-[#E4DCFF] bg-white text-ink-muted'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <SettingToggleRow
            label="Kontras tinggi"
            description="Teks dan garis tepi lebih tajam."
            checked={s.contrast === 'high'}
            onToggle={() => {
              const next = s.contrast === 'high' ? 'normal' : 'high';
              playUiSound(next === 'high' ? 'toggle_on' : 'toggle_off');
              void updateSettings({ contrast: next });
            }}
          />

          <SettingToggleRow
            label="Suara & bunyi"
            description="Tombol Dengar dan efek bunyi."
            checked={s.soundEnabled}
            onToggle={() => {
              const next = !s.soundEnabled;
              setAmbientPreferences({ soundEnabled: next });
              if (next) playUiSound('toggle_on');
              void updateSettings({ soundEnabled: next });
            }}
          />

          <SettingToggleRow
            label="Suara alam & burung"
            description="Angin pagi lembut dan kicau burung relaks saat belajar."
            checked={Boolean(s.soundEnabled && s.ambientEnabled !== false)}
            onToggle={() => {
              const currentlyOn = Boolean(s.soundEnabled && s.ambientEnabled !== false);
              if (currentlyOn) {
                playUiSound('toggle_off');
                setAmbientPreferences({ ambientEnabled: false });
                void updateSettings({ ambientEnabled: false });
              } else {
                setAmbientPreferences({ soundEnabled: true, ambientEnabled: true });
                playUiSound('toggle_on');
                void updateSettings({ soundEnabled: true, ambientEnabled: true });
              }
            }}
          />

          <SettingToggleRow
            label="Kurangi animasi"
            description="Matikan efek gerak 3D dan transisi."
            checked={s.reducedMotion}
            onToggle={() => {
              const next = !s.reducedMotion;
              playUiSound(next ? 'toggle_on' : 'toggle_off');
              void updateSettings({ reducedMotion: next });
            }}
          />

          <SettingToggleRow
            label="Mode sederhana"
            description="Jarak baca lebih lega."
            checked={s.simpleMode}
            onToggle={() => {
              const next = !s.simpleMode;
              playUiSound(next ? 'toggle_on' : 'toggle_off');
              void updateSettings({ simpleMode: next });
            }}
          />
        </div>
      </LearningCard>

      <LearningCard title="Aplikasi & Pendamping">
        <div className="space-y-3">
          <InstallPWAButton variant="card" />
          <button
            type="button"
            onClick={openParentGate}
            className="rt-btn-secondary w-full min-h-[46px] text-sm inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
            <span>Buka Area Pendamping</span>
          </button>
        </div>
      </LearningCard>

      <DeveloperCredit variant="card" />
    </div>
  );
};

export const SettingToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, description, checked, onToggle }) => (
  <div className="py-3 flex items-center justify-between gap-3">
    <div>
      <p className="text-sm font-bold text-ink">{label}</p>
      <p className="text-xs text-ink-muted">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`min-w-[66px] min-h-[40px] px-3 rounded-xl border-[1.5px] text-xs font-extrabold transition-colors shrink-0 cursor-pointer ${
        checked
          ? 'bg-[#0F1B3D] text-white border-[#0F1B3D]'
          : 'bg-white text-ink-muted border-[#CBBcf9]'
      }`}
    >
      {checked ? 'Aktif' : 'Mati'}
    </button>
  </div>
);
