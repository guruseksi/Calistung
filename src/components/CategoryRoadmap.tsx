import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Play, ShieldCheck, Sparkles, Trophy, X } from 'lucide-react';
import {
  ALL_GRADES,
  DOMAIN_LABELS,
  type ActivityAttempt,
  type DomainId,
  type GradeLevel,
  type LearnerProfile,
  type LearningUnit,
  type UnitProgress,
} from '../models/types';
import { getRoadmapLabel, getRoadmapUnits } from '../content/index';
import { countCompletedReadingLetters, countCompletedWritingLetters } from '../content/alphabet';
import {
  computeLearnerHud,
  getActiveRoadmapUnitId,
  getRoadmapStageLabel,
  getUnitStars,
  isRoadmapUnitUnlocked,
} from '../features/adaptive-learning/roadmap';
import { findNewlyUnlockedUnits } from '../features/leaderboard/leaderboard';
import {
  MAP_WIDTH,
  buildRoadFlowChevrons,
  buildSmoothRoadPath,
  computeRoadLayout,
} from '../features/adaptive-learning/roadPath';
import { ArtworkImage, DOMAIN_FALLBACK_BG, ROADMAP_BG } from './ArtworkImage';
import { ConfettiBurst } from './ConfettiBurst';
import { InstallPWAButton } from './CommonUI';
import { DeveloperCredit } from './DeveloperCredit';
import { LeaderboardSheet } from './LeaderboardSheet';
import { MagneticButton } from './MotionPrimitives';
import {
  HudCompassIcon,
  HudDiamondIcon,
  HudStarIcon,
  LessonNodeIcon,
  PadlockSvg,
  RidingVehicleSvg,
  StarBadgeSvg,
} from './RoadmapVectors';
import { playUiSound } from '../services/audio';

function getSeenUnlocksKey(profileId: string, domain: DomainId): string {
  return `calistung_seen_unlocks::${profileId}::${domain}`;
}

function readSeenUnlocks(profileId: string, domain: DomainId): string[] | null {
  try {
    const raw = window.localStorage.getItem(getSeenUnlocksKey(profileId, domain));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

function writeSeenUnlocks(profileId: string, domain: DomainId, ids: string[]): void {
  try {
    window.localStorage.setItem(getSeenUnlocksKey(profileId, domain), JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export interface CategoryRoadmapProps {
  domain: DomainId;
  profile: LearnerProfile;
  progress: UnitProgress[];
  progressMap: Map<string, UnitProgress>;
  attempts: ActivityAttempt[];
  onSelectUnit: (unitId: string) => void;
  onChangeGrade: (grade: GradeLevel) => void;
  onOpenParent: () => void;
  onOpenAlphabet?: () => void;
}

export const CategoryRoadmap: React.FC<CategoryRoadmapProps> = ({
  domain,
  profile,
  progress,
  progressMap,
  attempts,
  onSelectUnit,
  onChangeGrade,
  onOpenParent,
  onOpenAlphabet,
}) => {
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [shakingUnitId, setShakingUnitId] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [celebratingUnitId, setCelebratingUnitId] = useState<string | null>(null);
  const [unlockConfettiKey, setUnlockConfettiKey] = useState<string | null>(null);
  const [unlockOrigin, setUnlockOrigin] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.42 });
  const [surpriseBanner, setSurpriseBanner] = useState<{ unitId: string; level: number; label: string } | null>(null);
  const bgLayerRef = useRef<HTMLDivElement | null>(null);
  const midLayerRef = useRef<HTMLDivElement | null>(null);
  const roadWrapRef = useRef<HTMLDivElement | null>(null);
  const fullPathRef = useRef<SVGPathElement | null>(null);
  const scrollTrailRef = useRef<SVGPathElement | null>(null);
  const flowMarkerRef = useRef<SVGGElement | null>(null);

  const grade: GradeLevel = profile.gradeLevel ?? 1;
  const units = useMemo(() => getRoadmapUnits(domain), [domain]);
  const firstUnitId = units[0]?.id;

  const domainIdSet = useMemo(() => new Set(units.map((u) => u.id)), [units]);
  const hud = useMemo(
    () => computeLearnerHud(progress, attempts, domainIdSet),
    [progress, attempts, domainIdSet],
  );

  const activeUnitId = useMemo(
    () => getActiveRoadmapUnitId(units, progressMap, profile, grade),
    [units, progressMap, profile, grade],
  );

  const masteredCount = useMemo(
    () => units.filter((u) => progressMap.get(u.id)?.status === 'mastered').length,
    [units, progressMap],
  );

  const progressRatio = units.length > 0 ? masteredCount / units.length : 0;

  const layout = useMemo(() => computeRoadLayout(units), [units]);
  const nodePoints = layout.points;
  const mapHeight = layout.height;

  const fullRoadPath = useMemo(() => buildSmoothRoadPath(nodePoints), [nodePoints]);
  const flowChevrons = useMemo(() => buildRoadFlowChevrons(nodePoints), [nodePoints]);

  const activeIdx = Math.max(
    0,
    nodePoints.findIndex((p) => p.unit.id === activeUnitId),
  );
  const completedRoadPath = useMemo(
    () => buildSmoothRoadPath(nodePoints.slice(0, activeIdx + 1)),
    [nodePoints, activeIdx],
  );

  // Scroll-Triggered Parallax + damped smooth road-following guide marker & glowing trail
  useEffect(() => {
    const scroller = document.getElementById('main-content');
    const pathEl = fullPathRef.current;
    if (!scroller || !pathEl || typeof pathEl.getTotalLength !== 'function') return;

    const totalLen = pathEl.getTotalLength();
    if (!Number.isFinite(totalLen) || totalLen <= 1) return;

    const trailEl = scrollTrailRef.current;
    if (trailEl) {
      trailEl.style.strokeDasharray = `${totalLen.toFixed(1)}`;
    }

    const reduced =
      document.documentElement.getAttribute('data-motion') === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const baseProgress = nodePoints.length > 1 ? 0.052 : 0;
    const readTarget = (): number => {
      const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      const frac = Math.min(1, Math.max(0, scroller.scrollTop / maxScroll));
      return Math.min(0.985, baseProgress + frac * (0.985 - baseProgress));
    };

    const applyMarker = (t: number) => {
      const dist = Math.min(totalLen, Math.max(0, t * totalLen));
      const pt = pathEl.getPointAtLength(dist);
      const ahead = pathEl.getPointAtLength(Math.min(totalLen, dist + 3));
      const behind = pathEl.getPointAtLength(Math.max(0, dist - 3));
      const angleDeg = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;

      const marker = flowMarkerRef.current;
      if (marker) {
        marker.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`,
        );
        marker.setAttribute('data-progress', t.toFixed(3));
      }
      if (trailEl) {
        trailEl.style.strokeDashoffset = `${Math.max(0, totalLen - dist).toFixed(1)}`;
      }
    };

    const applyParallax = () => {
      if (reduced) return;
      const y = scroller.scrollTop;
      if (bgLayerRef.current) {
        bgLayerRef.current.style.transform = `translate3d(0, ${(y * 0.14).toFixed(1)}px, 0)`;
      }
      if (midLayerRef.current) {
        midLayerRef.current.style.transform = `translate3d(0, ${(-y * 0.09).toFixed(1)}px, 0)`;
      }
    };

    let current = readTarget();
    let target = current;
    let rafId = 0;
    let lastTs = 0;

    applyMarker(current);
    applyParallax();

    const step = (ts: number) => {
      rafId = 0;
      const dt = lastTs > 0 ? Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000)) : 1 / 60;
      lastTs = ts;
      const diff = target - current;
      if (reduced || Math.abs(diff) < 0.0015) {
        current = target;
        applyMarker(current);
        lastTs = 0;
        return;
      }
      const alpha = 1 - Math.exp(-dt * 12);
      current += diff * alpha;
      applyMarker(current);
      rafId = requestAnimationFrame(step);
    };

    const onScrollOrResize = () => {
      target = readTarget();
      applyParallax();
      if (reduced) {
        current = target;
        applyMarker(current);
        return;
      }
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    scroller.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    // Gently focus active node if learner has already progressed beyond the first row
    if (activeIdx >= 2 && roadWrapRef.current) {
      const activePt = nodePoints[activeIdx];
      const wrapRect = roadWrapRef.current.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      const targetTop =
        scroller.scrollTop +
        (wrapRect.top - scrollerRect.top) +
        (activePt.y / mapHeight) * wrapRect.height -
        scrollerRect.height * 0.42;
      if (targetTop > 60) {
        scroller.scrollTo({ top: targetTop, behavior: reduced ? 'auto' : 'smooth' });
      }
    }

    return () => {
      scroller.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [domain, fullRoadPath, mapHeight, nodePoints, activeIdx]);

  useEffect(() => {
    setLockedNotice(null);
    setSurpriseBanner(null);
    setCelebratingUnitId(null);
    setShakingUnitId(null);
  }, [domain, profile.id]);

  // Trigger surprise unlock animation + confetti + chime once per newly unlocked node!
  useEffect(() => {
    const unlockedIds = units
      .filter((u) => isRoadmapUnitUnlocked(u, firstUnitId, progressMap, profile))
      .map((u) => u.id);

    const prevSeen = readSeenUnlocks(profile.id, domain);
    if (prevSeen === null) {
      // First time visiting this map: treat Level 1 as already known so mastering Level 1 triggers Level 2 surprise!
      const baseline = unlockedIds.length > 1 ? [units[0]?.id].filter(Boolean) as string[] : unlockedIds;
      const fresh = findNewlyUnlockedUnits(baseline, unlockedIds);
      writeSeenUnlocks(profile.id, domain, unlockedIds);
      if (fresh.length === 0) return;
      const newestId = fresh[fresh.length - 1];
      const newestIdx = units.findIndex((u) => u.id === newestId);
      if (newestIdx <= 0) return;
      triggerUnlockSurprise(newestId, newestIdx);
      return;
    }

    const newlyUnlocked = findNewlyUnlockedUnits(prevSeen, unlockedIds);
    if (newlyUnlocked.length === 0) return;

    writeSeenUnlocks(profile.id, domain, unlockedIds);
    const newestId = newlyUnlocked[newlyUnlocked.length - 1];
    const newestIdx = units.findIndex((u) => u.id === newestId);
    if (newestIdx < 0) return;
    triggerUnlockSurprise(newestId, newestIdx);

    function triggerUnlockSurprise(unitId: string, idx: number) {
      const unitObj = units[idx];
      if (!unitObj) return;
      setCelebratingUnitId(unitId);
      setSurpriseBanner({
        unitId,
        level: idx + 1,
        label: getRoadmapLabel(unitObj),
      });
      playUiSound('unlock');

      // Focus node only if it is outside the comfortable visible viewport so the utility bar stays visible
      const tScroll = window.setTimeout(() => {
        const btn = roadWrapRef.current?.querySelector<HTMLButtonElement>(`button[data-unit-id="${unitId}"]`);
        if (btn) {
          const initialRect = btn.getBoundingClientRect();
          const outOfView = initialRect.top < 120 || initialRect.bottom > window.innerHeight - 110;
          if (outOfView) {
            btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          window.setTimeout(() => {
            const rect = btn.getBoundingClientRect();
            const ox = Math.min(0.9, Math.max(0.1, (rect.left + rect.width / 2) / window.innerWidth));
            const oy = Math.min(0.85, Math.max(0.15, (rect.top + rect.height / 2) / window.innerHeight));
            setUnlockOrigin({ x: ox, y: oy });
            setUnlockConfettiKey(`${unitId}_${Date.now()}`);
          }, outOfView ? 260 : 60);
        } else {
          setUnlockOrigin({ x: 0.5, y: 0.42 });
          setUnlockConfettiKey(`${unitId}_${Date.now()}`);
        }
      }, 120);

      const tClear = window.setTimeout(() => {
        setCelebratingUnitId((cur) => (cur === unitId ? null : cur));
      }, 2800);

      return () => {
        window.clearTimeout(tScroll);
        window.clearTimeout(tClear);
      };
    }
  }, [domain, firstUnitId, profile, progressMap, units]);

  const handleNodeTap = (unit: LearningUnit, idx: number, unlocked: boolean) => {
    if (!unlocked) {
      playUiSound('locked');
      setShakingUnitId(unit.id);
      window.setTimeout(() => {
        setShakingUnitId((cur) => (cur === unit.id ? null : cur));
      }, 420);
      setLockedNotice(
        `Selesaikan Level ${idx} dulu (skor ≥ ${profile.masteryConfig.minAccuracyPercent}%) untuk membuka misi ini!`,
      );
      return;
    }
    playUiSound('start');
    setLockedNotice(null);
    setSurpriseBanner(null);
    onSelectUnit(unit.id);
  };

  const thumbPercent = Math.min(92, Math.max(8, Math.round(progressRatio * 100)));

  return (
    <section
      aria-label={`Peta belajar ${DOMAIN_LABELS[domain]}`}
      className={`rt-map-shell rt-map-stage-${domain} w-full grow shrink-0 basis-auto`}
    >
      <ConfettiBurst
        triggerKey={unlockConfettiKey}
        variant="node_unlock"
        originX={unlockOrigin.x}
        originY={unlockOrigin.y}
      />
      {/* Parallax Layer 1: Soft outer-edge modern lilac illustrations */}
      <div
        ref={bgLayerRef}
        aria-hidden="true"
        className="rt-map-art-img pointer-events-none absolute inset-x-0 top-[256px] sm:top-44 bottom-0 flex justify-center will-change-transform [contain:layout_style_paint]"
      >
        <div className="w-full max-w-[960px] flex flex-col">
          <ArtworkImage
            src={ROADMAP_BG[domain]}
            alt=""
            fallbackClassName={DOMAIN_FALLBACK_BG[domain]}
            className={`w-full aspect-[9/16] object-cover rt-map-art-${domain} opacity-75 sm:opacity-90`}
          />
          <ArtworkImage
            src={ROADMAP_BG[domain]}
            alt=""
            loading="lazy"
            fallbackClassName={DOMAIN_FALLBACK_BG[domain]}
            className={`w-full aspect-[9/16] object-cover rt-map-art-${domain} opacity-70 sm:opacity-85 -mt-16`}
          />
        </div>
      </div>

      {/* Parallax Layer 2: Delicate floating vector clouds & 4-point sparkles */}
      <div
        ref={midLayerRef}
        aria-hidden="true"
        className="rt-map-mid-layer pointer-events-none absolute inset-0 will-change-transform overflow-hidden"
      >
        <div className="max-w-[820px] mx-auto relative h-full">
          <svg viewBox="0 0 80 40" className="w-20 h-10 absolute top-64 left-3 opacity-50 rt-levitate-slow">
            <path d="M18 32 H62 C69 32 74 27 74 21 C74 15.5 69.5 11 64 11 C61.5 5 55.5 1 48.5 1 C40.5 1 33.8 6.5 32.2 14 C30.5 13.3 28.6 13 26.6 13 C19 13 13 18.8 13 26 C13 29.4 15.2 32 18 32 Z" fill="#FFFFFF" />
          </svg>
          <svg viewBox="0 0 80 40" className="w-16 h-8 absolute top-[390px] right-4 opacity-50 rt-levitate-delayed">
            <path d="M18 32 H62 C69 32 74 27 74 21 C74 15.5 69.5 11 64 11 C61.5 5 55.5 1 48.5 1 C40.5 1 33.8 6.5 32.2 14 C30.5 13.3 28.6 13 26.6 13 C19 13 13 18.8 13 26 C13 29.4 15.2 32 18 32 Z" fill="#FFFFFF" />
          </svg>
          <svg viewBox="0 0 24 24" className="w-4 h-4 absolute top-[310px] right-8 opacity-60 rt-levitate">
            <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" fill="#7C3AED" />
          </svg>
          <svg viewBox="0 0 24 24" className="w-4 h-4 absolute top-[580px] left-7 opacity-55 rt-levitate-delayed">
            <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" fill="#0F1B3D" />
          </svg>
          <svg viewBox="0 0 80 40" className="w-20 h-10 absolute top-[780px] right-4 opacity-50 rt-levitate-slow">
            <path d="M18 32 H62 C69 32 74 27 74 21 C74 15.5 69.5 11 64 11 C61.5 5 55.5 1 48.5 1 C40.5 1 33.8 6.5 32.2 14 C30.5 13.3 28.6 13 26.6 13 C19 13 13 18.8 13 26 C13 29.4 15.2 32 18 32 Z" fill="#FFFFFF" />
          </svg>
          <svg viewBox="0 0 24 24" className="w-5 h-5 absolute top-[960px] left-7 opacity-60 rt-levitate">
            <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      {/* Foreground centered roadmap column */}
      <div className="relative z-10 w-full max-w-[580px] mx-auto px-3 sm:px-6 pt-safe pb-32">
        {/* Clean utility bar (Kelas selector + Peringkat + Pendamping) */}
        <div className="pt-3 flex items-center justify-between gap-2">
          <div className="relative inline-flex items-center">
            <select
              aria-label="Pilih kelas profil SD"
              value={grade}
              onChange={(e) => {
                playUiSound('select');
                onChangeGrade(Number(e.target.value) as GradeLevel);
              }}
              className="appearance-none min-h-[42px] pl-3.5 pr-8 rounded-xl bg-white/95 border border-[#CBBCF9] text-xs sm:text-sm font-extrabold text-[#0F1B3D] cursor-pointer shadow-[0_2px_8px_rgba(15,27,61,0.06)]"
            >
              {ALL_GRADES.map((g) => (
                <option key={g} value={g}>
                  Kelas {g} SD
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none w-4 h-4 text-[#5B21B6] absolute right-2.5"
              aria-hidden="true"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <MagneticButton
              type="button"
              strength={4}
              data-testid="open-leaderboard-btn"
              onClick={() => {
                playUiSound('tap');
                setLeaderboardOpen(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 rounded-xl bg-white/95 border border-[#FCD34D] text-xs sm:text-sm font-extrabold text-[#0F1B3D] shadow-[0_2px_8px_rgba(15,27,61,0.06)] cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              <span>Peringkat</span>
            </MagneticButton>

            <InstallPWAButton variant="icon" className="w-[42px] h-[42px] min-w-[42px] min-h-[42px]" />

            <MagneticButton
              type="button"
              strength={5}
              onClick={() => {
                playUiSound('tap');
                onOpenParent();
              }}
              aria-label="Area Pendamping"
              title="Area Pendamping"
              className="inline-flex items-center justify-center w-[42px] h-[42px] min-w-[42px] min-h-[42px] p-0 rounded-xl bg-white/95 border border-[#CBBCF9] text-[#6D28D9] hover:bg-[#EFEAFF] hover:border-[#7C3AED] shadow-[0_2px_8px_rgba(15,27,61,0.06)] transition-colors cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
            </MagneticButton>
          </div>
        </div>

        {/* Clean, bold HUD stat row */}
        <div className="mt-5 flex items-center justify-center gap-7 sm:gap-11 text-[#0F1B3D]">
          <div className="inline-flex items-center gap-2" aria-label={`${hud.totalStars} bintang`}>
            <HudStarIcon className="w-7 h-7" />
            <span className="font-display font-extrabold text-xl sm:text-2xl tabular-nums">{hud.totalStars}</span>
          </div>
          <div className="inline-flex items-center gap-2" aria-label={`${hud.sessionsCompleted} sesi selesai`}>
            <HudCompassIcon className="w-7 h-7" />
            <span className="font-display font-extrabold text-xl sm:text-2xl tabular-nums">{hud.sessionsCompleted}</span>
          </div>
          <div className="inline-flex items-center gap-2" aria-label={`${hud.masteredCount} level dikuasai`}>
            <HudDiamondIcon className="w-7 h-7" />
            <span className="font-display font-extrabold text-xl sm:text-2xl tabular-nums">{hud.masteredCount}</span>
          </div>
        </div>

        {/* Title & progress bar */}
        <div className="mt-3 text-center">
          <h1 className="font-display font-extrabold text-[30px] sm:text-[38px] leading-tight text-[#0F1B3D]">
            Peta {DOMAIN_LABELS[domain]}
          </h1>
          <p className="text-sm sm:text-[15px] font-semibold text-[#3F4868] mt-1">
            {masteredCount === units.length
              ? 'Hebat! Semua misi sudah dikuasai!'
              : `Buka misi satu per satu · skor ≥ ${profile.masteryConfig.minAccuracyPercent}%`}
          </p>
        </div>

        <div className="mt-8 relative">
          <div
            className="absolute -top-7 z-10 -translate-x-1/2 transition-[left] duration-500 ease-out pointer-events-none"
            style={{ left: `${thumbPercent}%` }}
          >
            <RidingVehicleSvg domain={domain} className="w-11 h-8 drop-shadow-[0_2px_4px_rgba(15,27,61,0.18)]" />
          </div>
          <div
            className="relative z-0 w-full h-4 rounded-full bg-white/95 border border-[#CBBCF9] overflow-hidden p-[2px]"
            role="progressbar"
            aria-valuenow={Math.round(progressRatio * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progres peta ${DOMAIN_LABELS[domain]}`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#0F1B3D] transition-all duration-500 ease-out"
              style={{ width: `${Math.max(progressRatio > 0 ? 10 : 0, Math.round(progressRatio * 100))}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-sm sm:text-[15px] font-extrabold text-[#0F1B3D]">
          <span>Dasar → Mahir</span>
          <span className="font-mono tabular-nums text-[#4B5575]">
            <strong className="text-[#0F1B3D]">{masteredCount}</strong>/{units.length}
          </span>
        </div>

        {/* Akses langsung Studio Huruf A-Z untuk Membaca & Menulis (tidak terkunci level) */}
        {(domain === 'reading' || domain === 'writing') && onOpenAlphabet && (() => {
          const alphaDone =
            domain === 'reading'
              ? countCompletedReadingLetters(profile.alphabetProgress)
              : countCompletedWritingLetters(profile.alphabetProgress);
          const alphaPct = Math.round((alphaDone / 26) * 100);
          return (
            <button
              type="button"
              data-testid="open-alphabet-studio"
              onClick={() => {
                playUiSound('start');
                onOpenAlphabet();
              }}
              className="group mt-3.5 w-full rounded-2xl bg-white/95 hover:bg-white border border-[#C4B5FD] hover:border-[#6D28D9] px-3.5 py-3 flex items-center gap-3 text-left shadow-[0_6px_18px_rgba(15,27,61,0.07)] hover:shadow-[0_10px_24px_rgba(91,33,182,0.14)] transition-all duration-150 cursor-pointer"
            >
              <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F1B3D] via-[#312E81] to-[#6D28D9] text-white font-display font-black text-base inline-flex items-center justify-center shadow-[0_4px_10px_rgba(15,27,61,0.2)] shrink-0">
                <span className="inline-flex items-baseline leading-none">
                  A<span className="text-sm text-[#FDE68A]">a</span>
                </span>
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display font-extrabold text-sm sm:text-[15px] text-[#0F1B3D] truncate">
                    {domain === 'reading' ? 'Belajar Huruf A–Z' : 'Menulis Huruf A–Z'}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#5B21B6] shrink-0">
                    {alphaDone}/26
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-[#4B5575] truncate mt-0.5">
                  5 tahap terstruktur · Huruf besar &amp; kecil
                </p>
                <div className="mt-1.5 w-full h-1.5 rounded-full bg-[#ECE6FF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#0F1B3D] transition-all duration-300"
                    style={{ width: `${alphaPct}%` }}
                  />
                </div>
              </div>
              <ArrowRight
                className="w-4 h-4 text-[#5B21B6] transition-transform duration-150 group-hover:translate-x-1 shrink-0"
                aria-hidden="true"
              />
            </button>
          );
        })()}

        {/* Celebratory newly-unlocked mission surprise banner */}
        {surpriseBanner && (
          <div
            role="status"
            aria-live="polite"
            data-testid="unlock-surprise-banner"
            className="mt-4 rounded-2xl bg-gradient-to-r from-[#0F1B3D] via-[#4C1D95] to-[#6D28D9] text-white px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_14px_30px_rgba(91,33,182,0.34)] rt-fade-in"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-5 h-5 text-[#FDE047] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  Misi baru terbuka!
                </p>
                <p className="font-display font-extrabold text-sm sm:text-base leading-snug truncate">
                  Level {surpriseBanner.level} · {surpriseBanner.label}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = surpriseBanner.unitId;
                  setSurpriseBanner(null);
                  playUiSound('start');
                  onSelectUnit(target);
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#FDE047] hover:bg-[#FEF08A] text-[#0F1B3D] font-display font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                Main
              </button>
              <button
                type="button"
                onClick={() => setSurpriseBanner(null)}
                aria-label="Tutup pemberitahuan misi baru"
                className="p-1 text-[#DDD0FF] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Inline locked-level guidance banner */}
        {lockedNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-2xl bg-[#0F1B3D] text-white px-4 py-3 text-sm flex items-center justify-between gap-3 shadow-[0_10px_24px_rgba(15,27,61,0.22)] rt-fade-in"
          >
            <p className="leading-snug font-semibold">{lockedNotice}</p>
            <button
              type="button"
              onClick={() => setLockedNotice(null)}
              aria-label="Tutup pesan level terkunci"
              className="p-1 -m-1 text-[#DDD0FF] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* C1-Continuous Serpentine SVG Road + Pixel-Locked Level Nodes */}
        <div
          ref={roadWrapRef}
          className="relative w-full max-w-[440px] mx-auto mt-4"
          style={{ aspectRatio: `${MAP_WIDTH} / ${mapHeight}` }}
        >
          {/* Static base road SVG (cached once, never repainted during flow animation) */}
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${mapHeight}`}
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible [contain:layout_style]"
            aria-hidden="true"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <linearGradient id={`road-surface-${domain}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="50%" stopColor="#FAF8FF" />
                <stop offset="100%" stopColor="#F2ECFF" />
              </linearGradient>
              <linearGradient id={`road-done-${domain}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F1B3D" />
                <stop offset="52%" stopColor="#5B21B6" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>

            {/* 1. Ambient soft ground shadow */}
            <path
              d={fullRoadPath}
              transform="translate(0 4)"
              fill="none"
              stroke="rgba(15, 27, 61, 0.1)"
              strokeWidth="36"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 2. Lilac outer curb */}
            <path
              d={fullRoadPath}
              fill="none"
              stroke="#C4B5FD"
              strokeWidth="30"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 3. Crisp matte white-lilac road deck */}
            <path
              ref={fullPathRef}
              d={fullRoadPath}
              fill="none"
              stroke={`url(#road-surface-${domain})`}
              strokeWidth="24"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 4. Subtle recessed center lane */}
            <path
              d={fullRoadPath}
              fill="none"
              stroke="rgba(196, 181, 253, 0.28)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 5. Completed unlocked progress ribbon */}
            {activeIdx > 0 && (
              <path
                d={completedRoadPath}
                fill="none"
                stroke={`url(#road-done-${domain})`}
                strokeWidth="15"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* Lightweight animated road flow & scroll-following directional orb */}
          <svg
            data-testid="roadmap-svg"
            viewBox={`0 0 ${MAP_WIDTH} ${mapHeight}`}
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible will-change-transform"
            aria-hidden="true"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <linearGradient id={`road-stream-${domain}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#6D28D9" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#0F1B3D" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient id={`road-scroll-${domain}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.86" />
              </linearGradient>
            </defs>

            {/* 6. Animated flowing dashed center line */}
            <path
              d={fullRoadPath}
              fill="none"
              stroke="#A78BFA"
              strokeWidth="3"
              strokeDasharray="10 14"
              strokeLinecap="round"
              className="rt-road-dash-flow"
            />
            {/* 7. Continuous luminous preview stream flowing forward along the whole curve */}
            <path
              d={fullRoadPath}
              fill="none"
              stroke={`url(#road-stream-${domain})`}
              strokeWidth="5"
              strokeDasharray="68 272"
              strokeLinecap="round"
              opacity="0.72"
              className="rt-road-stream-ahead"
            />
            {/* 8. Scroll-linked flowing trail ribbon */}
            <path
              ref={scrollTrailRef}
              d={fullRoadPath}
              fill="none"
              stroke={`url(#road-scroll-${domain})`}
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.58"
            />
            {/* 9. Gliding white sheen on completed ribbon */}
            {activeIdx > 0 && (
              <path
                d={completedRoadPath}
                fill="none"
                stroke="rgba(255, 255, 255, 0.82)"
                strokeWidth="3.8"
                strokeDasharray="48 180"
                strokeLinecap="round"
                className="rt-road-stream-done"
              />
            )}

            {/* 10. Subtle directional flow chevrons hugging road curves */}
            {flowChevrons.map((ch, i) => (
              <g
                key={`${ch.segmentIndex}-${i}`}
                transform={`translate(${ch.x.toFixed(1)} ${ch.y.toFixed(1)}) rotate(${ch.angleDeg.toFixed(1)})`}
                className="rt-road-chevron"
                style={{ animationDelay: `${((i % 5) * 0.28).toFixed(2)}s` }}
              >
                <path
                  d="M -3.5 -4.2 L 1.8 0 L -3.5 4.2"
                  fill="none"
                  stroke={ch.segmentIndex < activeIdx ? '#FFFFFF' : '#6D28D9'}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {/* 11. Smooth scroll-following directional guide orb (filter-free layered glow) */}
            <g ref={flowMarkerRef} data-testid="roadmap-flow-marker" data-progress="0">
              <circle cy="2" r="13.5" fill="rgba(91, 33, 182, 0.24)" />
              <circle r="15.5" fill="#7C3AED" className="rt-road-marker-glow" />
              <circle r="10.5" fill="#0F1B3D" stroke="#FFFFFF" strokeWidth="2.8" />
              <path d="M -2.8 -3.6 L 4 0 L -2.8 3.6 Z" fill="#DDD0FF" />
            </g>
          </svg>

          {nodePoints.map(({ unit, index, x, y }) => {
            const unitProg = progressMap.get(unit.id);
            const unlocked = isRoadmapUnitUnlocked(unit, firstUnitId, progressMap, profile);
            const isMastered = unitProg?.status === 'mastered';
            const isActive = unlocked && unit.id === activeUnitId;
            const isCelebrating = celebratingUnitId === unit.id;
            const isShaking = shakingUnitId === unit.id;
            const stars = getUnitStars(unitProg);
            const label = getRoadmapLabel(unit);
            const stage = getRoadmapStageLabel(index, units.length);
            const prevStage = index > 0 ? getRoadmapStageLabel(index - 1, units.length) : null;
            const showStage = stage !== prevStage;
            const leftPct = (x / MAP_WIDTH) * 100;
            const topPct = (y / mapHeight) * 100;

            return (
              <div
                key={unit.id}
                className="absolute -translate-x-1/2 -mt-[41px] sm:-mt-[44px] flex flex-col items-center text-center w-[132px] sm:w-[168px] z-10"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              >
                <div
                  className={`relative ${
                    isCelebrating
                      ? 'rt-node-unlock-pop'
                      : isShaking
                        ? 'rt-locked-shake'
                        : isActive
                          ? 'rt-levitate'
                          : ''
                  }`}
                >
                  {/* Expanding golden-violet shockwave rings on fresh unlock */}
                  {isCelebrating && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-2 rounded-full border-[4px] border-[#FBBF24] rt-unlock-shockwave"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-4 rounded-full border-[3px] border-[#7C3AED] rt-unlock-shockwave"
                      />
                    </>
                  )}

                  <div className={isActive ? 'rt-border-beam-round rounded-full' : ''}>
                    <button
                      type="button"
                      aria-disabled={!unlocked}
                      data-unit-id={unit.id}
                      data-locked={!unlocked ? 'true' : 'false'}
                      data-unlocked-surprise={isCelebrating ? 'true' : 'false'}
                      aria-label={
                        unlocked
                          ? `Level ${index + 1}: ${label}${isMastered ? ', sudah dikuasai' : isActive ? ', level aktif saat ini' : ''}`
                          : `Level ${index + 1}: ${label}, terkunci`
                      }
                      onClick={() => handleNodeTap(unit, index, unlocked)}
                      className={`rt-quest-node relative w-[82px] h-[82px] sm:w-[88px] sm:h-[88px] rounded-full inline-flex items-center justify-center cursor-pointer focus-visible:outline-offset-4 ${
                        isActive
                          ? 'bg-gradient-to-br from-[#7C3AED] via-[#5B21B6] to-[#0F1B3D] text-white border-[4px] border-white shadow-[0_14px_30px_rgba(91,33,182,0.38)]'
                          : isMastered
                            ? 'bg-[#0F1B3D] text-white border-[4px] border-white shadow-[0_10px_24px_rgba(15,27,61,0.24)]'
                            : unlocked
                              ? 'bg-[#5B21B6] text-white border-[4px] border-white shadow-[0_10px_24px_rgba(91,33,182,0.26)]'
                              : 'bg-white/95 text-[#646D8A] border-[3px] border-[#D5CCF0] shadow-[0_6px_14px_rgba(15,27,61,0.08)]'
                      }`}
                    >
                      {!unlocked ? (
                        <PadlockSvg className="w-8 h-8" />
                      ) : isActive ? (
                        <Play className="w-9 h-9 fill-white text-white ml-1" aria-hidden="true" />
                      ) : (
                        <LessonNodeIcon unitId={unit.id} className="w-8 h-8 text-white" />
                      )}
                    </button>
                  </div>

                  {/* Bursting padlock popping away on fresh unlock */}
                  {isCelebrating && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center rt-padlock-burst"
                    >
                      <PadlockSvg className="w-9 h-9 drop-shadow-md" />
                    </span>
                  )}

                  {stars > 0 && (
                    <StarBadgeSvg
                      count={stars as 1 | 2 | 3}
                      className="w-8 h-8 absolute -top-1.5 -right-1.5 pointer-events-none"
                    />
                  )}
                </div>

                {/* Larger, cleaner, ultra-readable typography with crisp white halo */}
                <div className="mt-2 leading-tight px-0.5 [text-shadow:0_1px_10px_rgba(255,255,255,0.98),0_0_16px_rgba(255,255,255,0.94)]">
                  <p
                    className={`text-[11px] sm:text-xs font-mono font-extrabold uppercase tracking-wide tabular-nums ${
                      isActive
                        ? 'text-[#5B21B6]'
                        : unlocked
                          ? 'text-[#312E81]'
                          : 'text-[#5D6684]'
                    }`}
                  >
                    Level {index + 1}
                    {showStage ? <span className="hidden sm:inline"> · {stage}</span> : ''}
                  </p>
                  <p
                    className={`font-display font-extrabold text-[13.5px] sm:text-[16px] mt-0.5 leading-snug ${
                      unlocked ? 'text-[#0F1B3D]' : 'text-[#4B5575]'
                    }`}
                  >
                    {label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <DeveloperCredit variant="footer" className="mt-12 pb-2" />
      </div>

      <LeaderboardSheet open={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />
    </section>
  );
};
