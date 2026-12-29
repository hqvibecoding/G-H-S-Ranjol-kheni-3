import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { MotionConfig } from 'framer-motion';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { AchievementsSection } from './components/sections/AchievementsSection';
import { DrawingsSection } from './components/sections/DrawingsSection';
import { EventsSection } from './components/sections/EventsSection';
import { FacultySection } from './components/sections/FacultySection';
import { HeroSection } from './components/sections/HeroSection';
import { ResultsSection } from './components/sections/ResultsSection';
import { SportsSection } from './components/sections/SportsSection';
import { TimelineSection } from './components/sections/TimelineSection';
import { VideosSection } from './components/sections/VideosSection';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SchoolChatWidget } from './components/ui/SchoolChatWidget';
import { getSamplePortalData } from './data/sampleData';
import { auth } from './firebase';
import {
  checkIsAdminUser,
  clearCachedPortalData,
  getCachedPortalData,
  getStaleCachedPortalData,
  loadPortalData,
} from './services/portalService';
import type { PortalData } from './types/portal';
import { isAdminRouteRequested } from './utils/portalLogic';

const LazyAdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);

export default function App() {
  const [initialCache] = useState<PortalData | null>(
    () => getCachedPortalData() ?? getStaleCachedPortalData()
  );
  const [portalData, setPortalData] = useState<PortalData>(
    () => initialCache ?? getSamplePortalData()
  );
  // Render ready immediately when cached data exists; keep first-time cold load non-blocking
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [isAdminView, setIsAdminView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isAdminRouteRequested(window.location.hash, window.location.search);
  });

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminStatus, setAdminStatus] = useState<{
    isAdmin: boolean;
    role: 'super_admin' | 'editor' | null;
    isBootstrapped: boolean;
  }>({ isAdmin: false, role: null, isBootstrapped: false });

  const refreshData = useCallback(async (includeUnconsented = false, forceFresh = false) => {
    if (forceFresh) {
      clearCachedPortalData();
    }
    try {
      const data = await loadPortalData(includeUnconsented, forceFresh);
      setPortalData(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load public portal & hero image IMMEDIATELY on mount (never wait for Firebase Auth!)
  useEffect(() => {
    void refreshData(false, false);
  }, [refreshData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const status = await checkIsAdminUser();
        setAdminStatus(status);
        if (status.isAdmin) {
          await refreshData(true, true);
        }
      } else {
        setAdminStatus({ isAdmin: false, role: null, isBootstrapped: false });
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshData]);

  const exitAdminView = useCallback(() => {
    setIsAdminView(false);
    if (typeof window !== 'undefined' && isAdminRouteRequested(window.location.hash, window.location.search)) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (isAdminRouteRequested(window.location.hash, window.location.search)) {
        setIsAdminView(true);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAdminView((prev) => {
          const next = !prev;
          if (!next && isAdminRouteRequested(window.location.hash, window.location.search)) {
            window.history.replaceState(null, '', window.location.pathname);
          }
          window.scrollTo({ top: 0, behavior: 'auto' });
          return next;
        });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleNavigateSection = useCallback(
    (sectionId: string) => {
      if (isAdminView) {
        exitAdminView();
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [isAdminView, exitAdminView]
  );

  const handleToggleAdminView = () => {
    if (isAdminView) {
      exitAdminView();
    } else {
      setIsAdminView(true);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <div className="min-h-screen flex flex-col">
          <Navbar
            brandTitle={portalData.collegeInfo.shortName}
            isAdminView={isAdminView}
            onToggleAdminView={handleToggleAdminView}
            onNavigateSection={handleNavigateSection}
          />

          <main className="flex-1">
            {isAdminView ? (
              <Suspense
                fallback={
                  <div className="min-h-[60vh] flex items-center justify-center pt-24 pb-16 px-6 text-sm text-slate-600">
                    Loading Admin Studio...
                  </div>
                }
              >
                <LazyAdminDashboard
                  user={currentUser}
                  authReady={authReady}
                  adminStatus={adminStatus}
                  portalData={portalData}
                  onRefreshData={refreshData}
                  onExitAdmin={exitAdminView}
                />
              </Suspense>
            ) : (
              <>
                <HeroSection
                  collegeInfo={portalData.collegeInfo}
                  loading={loading}
                  onExplore={() => handleNavigateSection('faculty')}
                />

                <FacultySection faculty={portalData.faculty} loading={loading} />

                <EventsSection
                  events={portalData.events}
                  categories={portalData.eventCategories}
                  loading={loading}
                />

                <SportsSection sports={portalData.sports} loading={loading} />

                <ResultsSection
                  results={portalData.academicResults}
                  loading={loading}
                />

                <AchievementsSection
                  achievements={portalData.achievements}
                  loading={loading}
                />

                <DrawingsSection
                  drawings={portalData.drawings}
                  loading={loading}
                />

                <VideosSection
                  videos={portalData.videos}
                  loading={loading}
                />

                <TimelineSection
                  milestones={portalData.timeline}
                  loading={loading}
                />
              </>
            )}
          </main>

          {!isAdminView && (
            <Footer
              collegeInfo={portalData.collegeInfo}
              onNavigateSection={handleNavigateSection}
              onOpenAdmin={handleToggleAdminView}
            />
          )}
          <SchoolChatWidget />
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}
