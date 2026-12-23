import React from 'react';
import { Bird, BookOpen, Calculator, Home, PenLine, Settings, ShieldCheck, VolumeX } from 'lucide-react';
import type { LearnerRoute } from '../models/types';
import { useApp } from '../app/AppContext';
import { LearnerAvatar } from './Avatars';
import { BrandMark } from './BrandMark';
import { InstallPWAButton } from './CommonUI';
import { MagneticButton } from './MotionPrimitives';
import { playUiSound, setAmbientPreferences } from '../services/audio';

const NAV_ITEMS: { id: LearnerRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'reading', label: 'Membaca', icon: BookOpen },
  { id: 'writing', label: 'Menulis', icon: PenLine },
  { id: 'numeracy', label: 'Berhitung', icon: Calculator },
  { id: 'settings', label: 'Atur', icon: Settings },
];

export const AppHeader: React.FC<{
  title?: string;
  onGoHome: () => void;
  onOpenParent: () => void;
}> = ({ title, onGoHome, onOpenParent }) => {
  const { activeProfile, updateSettings } = useApp();
  const ambientOn = Boolean(
    activeProfile?.settings.soundEnabled && activeProfile?.settings.ambientEnabled !== false,
  );

  const handleToggleAmbient = () => {
    if (!activeProfile) return;
    if (ambientOn) {
      playUiSound('toggle_off');
      setAmbientPreferences({ ambientEnabled: false });
      void updateSettings({ ambientEnabled: false });
    } else {
      setAmbientPreferences({ soundEnabled: true, ambientEnabled: true });
      playUiSound('toggle_on');
      void updateSettings({ soundEnabled: true, ambientEnabled: true });
    }
  };

  return (
    <header className="no-print shrink-0 w-full bg-white border-b border-[#E4DCFF] pt-safe z-20">
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            playUiSound('nav');
            onGoHome();
          }}
          aria-label="Kembali ke beranda Calistung"
          className="inline-flex items-center gap-2.5 min-h-[44px] text-left cursor-pointer rounded-xl focus-visible:outline-offset-4"
        >
          <BrandMark size={34} showWordmark={!title} />
          {title && (
            <span className="font-display font-extrabold text-lg sm:text-xl text-[#0F1B3D] truncate">
              {title}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {activeProfile && (
            <div className="hidden sm:flex items-center gap-2 pr-1">
              <LearnerAvatar
                avatarId={activeProfile.avatarId}
                gender={activeProfile.gender}
                size={32}
              />
              <span className="text-xs font-bold text-[#0F1B3D] max-w-[140px] truncate">
                {activeProfile.nickname}
                <span className="text-[#4B5575] font-medium"> · Kls {activeProfile.gradeLevel ?? 1}</span>
              </span>
            </div>
          )}

          {activeProfile && (
            <button
              type="button"
              onClick={handleToggleAmbient}
              aria-pressed={ambientOn}
              aria-label={ambientOn ? 'Matikan suara alam' : 'Nyalakan suara alam'}
              title={ambientOn ? 'Suara alam & burung aktif' : 'Suara alam & burung mati'}
              className={`min-w-[40px] min-h-[40px] rounded-xl border-[1.5px] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                ambientOn
                  ? 'bg-[#EFEAFF] border-[#C4B5FD] text-[#5B21B6] hover:bg-[#E4DCFF]'
                  : 'bg-white border-[#E4DCFF] text-[#646D8A] hover:border-[#C4B5FD] hover:text-[#0F1B3D]'
              }`}
            >
              {ambientOn ? (
                <Bird className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}

          <InstallPWAButton variant="icon" />

          <MagneticButton
            type="button"
            strength={5}
            onClick={() => {
              playUiSound('tap');
              onOpenParent();
            }}
            aria-label="Area Pendamping"
            title="Area Pendamping"
            className="inline-flex items-center justify-center w-[40px] h-[40px] min-w-[40px] min-h-[40px] p-0 rounded-xl bg-white border border-[#CBBCF9] text-[#6D28D9] hover:bg-[#EFEAFF] hover:border-[#7C3AED] shadow-[0_2px_8px_rgba(15,27,61,0.06)] transition-colors cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-[18px] h-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
          </MagneticButton>
        </div>
      </div>
    </header>
  );
};

/**
 * Redesigned mobile-first floating dock in deep navy with Magnetic Hover buttons
 * and a lilac-white Shimmer / Sweeping Light highlight on the active destination.
 * Centered cleanly on desktop as well (zero left/right sidebars).
 */
export const BottomNavigation: React.FC<{
  active: LearnerRoute;
  onChange: (route: LearnerRoute) => void;
}> = ({ active, onChange }) => (
  <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-safe-dock">
    <nav
      aria-label="Navigasi utama"
      className="pointer-events-auto w-full max-w-[490px] rounded-2xl bg-[#0F1B3D] border border-[#312E81] shadow-[0_14px_34px_rgba(15,27,61,0.3)] p-1.5"
    >
      <ul className="grid grid-cols-5 gap-1 m-0 p-0 list-none">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id || (item.id === 'reading' && active === 'journey');
          return (
            <li key={item.id} className="min-w-0">
              <MagneticButton
                type="button"
                strength={6}
                onClick={() => {
                  if (!isActive) playUiSound('nav');
                  onChange(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`rt-bottom-dock-btn w-full min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-tight cursor-pointer ${
                  isActive
                    ? 'rt-nav-shimmer bg-gradient-to-b from-[#FFFFFF] via-[#F3EEFF] to-[#DDD0FF] text-[#0F1B3D] font-extrabold shadow-[0_3px_12px_rgba(196,181,253,0.42)]'
                    : 'text-[#CBD5F5] hover:text-white hover:bg-white/10 font-semibold'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#5B21B6]' : 'text-[#C4B5FD]'
                  }`}
                />
                <span className="rt-bottom-nav-label truncate max-w-full">{item.label}</span>
              </MagneticButton>
            </li>
          );
        })}
      </ul>
    </nav>
  </div>
);
