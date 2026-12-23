/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { AppProvider, useApp } from './app/AppContext';
import { BrandMark } from './components/BrandMark';
import { CalistungLoader } from './components/CalistungLoader';
import { ErrorState, OfflineIndicator } from './components/CommonUI';
import { AppHeader, BottomNavigation } from './components/Navigation';
import { ParentGateModal } from './components/ParentGateModal';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { ParentArea } from './features/parent-dashboard/ParentArea';
import {
  DomainUnitsPage,
  LearnerHomePage,
  LearnerSettingsPage,
  LearningJourneyPage,
} from './pages/LearnerPages';
import { AlphabetStudioPage } from './pages/AlphabetStudioPage';
import { LearningStudioPage } from './pages/LearningStudioPage';
import { markActiveLearningSession } from './services/pwaUpdate';
import type { LearnerRoute } from './models/types';

const ROUTE_TITLES: Record<LearnerRoute, string | undefined> = {
  home: undefined,
  reading: 'Peta Membaca',
  writing: 'Peta Menulis',
  numeracy: 'Peta Berhitung',
  journey: 'Peta Belajar',
  settings: 'Pengaturan',
};

const AppShell: React.FC = () => {
  const {
    ready,
    storageError,
    area,
    learnerRoute,
    setLearnerRoute,
    activeProfile,
    parentGateOpen,
    openParentGate,
    closeParentGate,
    unlockParentArea,
  } = useApp();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.getElementById('main-content')?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [area, learnerRoute]);

  useEffect(() => {
    markActiveLearningSession(area === 'lesson' || area === 'alphabet');
    return () => markActiveLearningSession(false);
  }, [area]);

  if (!ready) {
    return <CalistungLoader message="Menyiapkan ruang belajar lokal..." />;
  }

  if (storageError) {
    return (
      <div className="min-h-dvh w-full flex items-center justify-center bg-[#F6F3FF] p-6 text-ink">
        <div className="w-full max-w-md space-y-4">
          <BrandMark size={38} />
          <ErrorState
            title="Penyimpanan lokal tidak tersedia"
            message={storageError}
            onRetry={() => window.location.reload()}
          />
        </div>
      </div>
    );
  }

  const isRoadmapRoute =
    learnerRoute === 'reading' ||
    learnerRoute === 'writing' ||
    learnerRoute === 'numeracy' ||
    learnerRoute === 'journey';

  return (
    <>
      {area === 'onboarding' && <OnboardingFlow />}

      {area === 'lesson' && <LearningStudioPage />}

      {area === 'alphabet' && <AlphabetStudioPage />}

      {area === 'parent' && (
        <div className="h-dvh flex flex-col overflow-hidden print:h-auto print:overflow-visible">
          <OfflineIndicator />
          <ParentArea />
        </div>
      )}

      {area === 'learner' && activeProfile && (
        <div className={`rt-app-shell text-ink ${isRoadmapRoute ? 'rt-app-shell-map' : 'rt-hero-backdrop'}`}>
          <OfflineIndicator />
          {!isRoadmapRoute && (
            <AppHeader
              title={ROUTE_TITLES[learnerRoute]}
              onGoHome={() => setLearnerRoute('home')}
              onOpenParent={openParentGate}
            />
          )}
          <main
            id="main-content"
            className={
              isRoadmapRoute
                ? 'rt-canvas-scroll flex flex-col'
                : 'rt-canvas-scroll px-4 sm:px-6 pt-5 flex flex-col'
            }
          >
            {learnerRoute === 'home' && <LearnerHomePage />}
            {learnerRoute === 'reading' && <DomainUnitsPage domain="reading" />}
            {learnerRoute === 'writing' && <DomainUnitsPage domain="writing" />}
            {learnerRoute === 'numeracy' && <DomainUnitsPage domain="numeracy" />}
            {learnerRoute === 'journey' && <LearningJourneyPage />}
            {learnerRoute === 'settings' && <LearnerSettingsPage />}
          </main>
          <BottomNavigation active={learnerRoute} onChange={setLearnerRoute} />
        </div>
      )}

      <ParentGateModal
        open={parentGateOpen}
        onUnlock={unlockParentArea}
        onClose={closeParentGate}
      />
    </>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#F6F3FF] p-6 text-ink">
          <div className="w-full max-w-md space-y-4">
            <BrandMark size={38} />
            <ErrorState
              title="Halaman gagal dimuat"
              message="Terjadi kendala sementara saat membuka tampilan. Muat ulang halaman untuk melanjutkan belajar."
              onRetry={() => window.location.reload()}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}
