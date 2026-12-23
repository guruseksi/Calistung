import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import {
  ALL_GRADES,
  GENDER_OPTIONS,
  type Gender,
  type GradeLevel,
} from '../../models/types';
import { useApp } from '../../app/AppContext';
import { LearnerAvatar } from '../../components/Avatars';
import { BrandMark } from '../../components/BrandMark';
import { CalistungScene3D } from '../../components/CalistungScene3D';
import { InstallPWAButton } from '../../components/CommonUI';
import { DeveloperCredit } from '../../components/DeveloperCredit';
import { MagneticButton } from '../../components/MotionPrimitives';
import { playUiSound } from '../../services/audio';

export const OnboardingFlow: React.FC = () => {
  const { createProfile, enterLearnerArea, openParentGate, profiles } = useApp();

  const [nickname, setNickname] = useState('');
  const [grade, setGrade] = useState<GradeLevel>(1);
  const [gender, setGender] = useState<Gender>('boy');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('Tuliskan nama panggilan terlebih dahulu ya.');
      return;
    }
    if (trimmed.length < 2) {
      setError('Nama minimal terdiri dari 2 huruf.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      playUiSound('start');
      await createProfile({
        nickname: trimmed,
        gradeLevel: grade,
        gender,
        avatarId: gender,
        ageMode: grade <= 3 ? 'early' : 'teen',
        selectedDomains: ['reading', 'writing', 'numeracy'],
        companionConsentAccepted: true,
        isGuestSession: false,
      });
      enterLearnerArea('home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil belajar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rt-app-shell rt-hero-backdrop text-ink">
      <header className="shrink-0 w-full pt-safe z-10">
        <div className="max-w-[1080px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {profiles.length > 0 && (
              <button
                type="button"
                onClick={() => enterLearnerArea('home')}
                aria-label="Kembali ke beranda"
                className="w-10 h-10 -ml-1 rounded-xl inline-flex items-center justify-center text-[#0F1B3D] hover:bg-white/70 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
            <BrandMark size={36} />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <InstallPWAButton variant="icon" />

            <MagneticButton
              type="button"
              strength={5}
              onClick={openParentGate}
              aria-label="Area Pendamping"
              title="Area Pendamping"
              className="inline-flex items-center justify-center w-[40px] h-[40px] min-w-[40px] min-h-[40px] p-0 rounded-xl bg-white/95 border border-[#CBBCF9] text-[#6D28D9] hover:bg-[#EFEAFF] hover:border-[#7C3AED] shadow-[0_2px_8px_rgba(15,27,61,0.06)] transition-colors cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
            </MagneticButton>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="rt-canvas-scroll flex flex-col justify-start lg:justify-center"
      >
        <div className="max-w-[1080px] mx-auto w-full px-4 sm:px-6 pt-1 pb-6 lg:py-4 grid grid-cols-1 lg:grid-cols-12 items-center gap-3 sm:gap-6 lg:gap-10">
          {/* Left showcase: headline + interactive Three.js 3D object */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left rt-fade-in">
            <p className="text-xs font-extrabold text-[#5B21B6] tracking-wide">
              Kelas 1–6 SD · Dasar sampai Mahir
            </p>
            <h1 className="font-display font-extrabold text-[26px] sm:text-4xl lg:text-[44px] leading-[1.08] text-[#0F1B3D] mt-1 max-w-[18ch]">
              Belajar baca, tulis, dan hitung dari dasar.
            </h1>

            <CalistungScene3D
              focusDomain="all"
              className="h-[188px] sm:h-[264px] lg:h-[348px] mt-1 sm:mt-3"
              showHint
            />
          </div>

          {/* Right: crisp white onboarding form with Animated Border Beam */}
          <div className="lg:col-span-6 w-full flex justify-center lg:justify-end rt-fade-in">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              className="rt-border-beam w-full max-w-[440px] rounded-3xl bg-white p-5 sm:p-7 shadow-[0_18px_46px_rgba(15,27,61,0.08)] space-y-4 sm:space-y-5"
            >
              <div className="flex items-center gap-3.5">
                <LearnerAvatar avatarId={gender} gender={gender} size={50} />
                <div className="min-w-0">
                  <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#0F1B3D] leading-tight">
                    Ayo Mulai Belajar
                  </h2>
                </div>
              </div>

              {/* 1. Nama */}
              <div>
                <label
                  htmlFor="onboard-nickname"
                  className="block text-xs sm:text-sm font-bold text-[#0F1B3D] mb-1.5"
                >
                  Nama panggilan
                </label>
                <input
                  id="onboard-nickname"
                  name="nickname"
                  type="text"
                  autoComplete="given-name"
                  maxLength={32}
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Contoh: Bima atau Sari"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'onboard-error' : undefined}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-[1.5px] border-[#CBBCF9] bg-[#FAF8FF] text-[#0F1B3D] placeholder:text-[#7A829E] text-sm sm:text-base font-medium focus:bg-white focus:border-[#6D28D9] transition-colors"
                />
                {error && (
                  <p id="onboard-error" role="alert" className="text-xs font-semibold text-[#B45309] mt-1.5">
                    {error}
                  </p>
                )}
              </div>

              {/* 2. Pilihan Kelas 1–6 SD */}
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#0F1B3D] mb-1.5" id="grade-group-label">
                  Pilih kelas (SD)
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="grade-group-label"
                  className="grid grid-cols-3 sm:grid-cols-6 gap-2"
                >
                  {ALL_GRADES.map((g) => {
                    const selected = grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Kelas ${g} SD`}
                        onClick={() => {
                          setGrade(g);
                          playUiSound('select');
                        }}
                        className={`min-h-[44px] rounded-xl border-[1.5px] font-display font-extrabold text-sm tabular-nums transition-all cursor-pointer flex items-center justify-center ${
                          selected
                            ? 'bg-[#0F1B3D] border-[#0F1B3D] text-white shadow-[0_6px_14px_rgba(15,27,61,0.2)]'
                            : 'bg-[#F6F3FF] border-[#E4DCFF] text-[#0F1B3D] hover:border-[#A78BFA]'
                        }`}
                      >
                        <span className="sm:hidden">Kls {g}</span>
                        <span className="hidden sm:inline">{g}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Pilihan Jenis Kelamin */}
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#0F1B3D] mb-1.5" id="gender-group-label">
                  Jenis kelamin
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="gender-group-label"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {GENDER_OPTIONS.map((opt) => {
                    const selected = gender === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setGender(opt.id);
                          playUiSound('select');
                        }}
                        className={`min-h-[54px] px-2.5 sm:px-3 py-2 rounded-xl border-[1.5px] flex items-center justify-between gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#EFEAFF] border-[#6D28D9] text-[#0F1B3D] shadow-[0_4px_14px_rgba(109,40,217,0.14)]'
                            : 'bg-white border-[#E4DCFF] text-[#0F1B3D] hover:border-[#A78BFA]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <LearnerAvatar
                            avatarId={opt.id}
                            gender={opt.id}
                            size={32}
                            className={selected ? 'border-[#6D28D9]' : 'border-[#D5CCF0]'}
                          />
                          <span className="font-display font-extrabold text-[13px] sm:text-sm whitespace-nowrap">
                            {opt.label}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full inline-flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#0F1B3D] text-white'
                              : 'border-[1.5px] border-[#C4B5FD]'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <MagneticButton
                type="submit"
                strength={6}
                shimmer
                disabled={busy}
                className="rt-btn-primary w-full h-[52px] text-[15px] inline-flex items-center justify-center gap-2"
              >
                <span>{busy ? 'Menyiapkan...' : 'Mulai Belajar'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </MagneticButton>
            </form>
          </div>
        </div>
        <DeveloperCredit variant="footer" className="mt-auto pt-6 pb-safe pb-2" />
      </main>
    </div>
  );
};
