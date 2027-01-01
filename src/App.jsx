// Root page layout:
// - `#voice?lang=XX` renders a standalone, distraction-free Voice Complaint dashboard for non-readers
// - `#care` renders the Customer Care Voice Callback Queue & Analytics Dashboard
// - `#portals` renders the 15 Essential Government Portals
// - default (`home`) renders the Hero and CM Helpline 1905 complaint filing/tracking portal

import React, { Suspense, lazy } from 'react';
import { useApp } from './context/AppContext';
import AccessibilityBar from './components/layout/AccessibilityBar';
import Header from './components/layout/Header';
import Hero from './components/hero/Hero';
import GrievanceSection from './components/grievance/GrievanceSection';
import Footer from './components/layout/Footer';
import OfflineBanner from './components/common/OfflineBanner';

const ServicesSection = lazy(() => import('./components/services/ServicesSection'));
const VoiceComplaintPage = lazy(() => import('./components/voice/VoiceComplaintPage'));
const VoiceQueuePage = lazy(() => import('./components/care/VoiceQueuePage'));
const LiveAssistantPage = lazy(() => import('./components/live/LiveAssistantPage'));
const ModalContainer = lazy(() => import('./components/modals/ModalContainer'));

function PageFallback({ label = 'Loading…' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[40vh] flex items-center justify-center p-8 text-sm font-bold text-ukNavy"
    >
      <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-ukBorder shadow-sm">
        <span className="w-3 h-3 rounded-full bg-ukSaffron animate-pulse motion-reduce:animate-none" aria-hidden="true" />
        <span>{label}</span>
      </span>
    </div>
  );
}

export default function App() {
  const { activePage, activeModal } = useApp();

  if (activePage === 'voice') {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-orange-50 via-white to-slate-50 text-slate-900">
        <OfflineBanner />
        <Suspense fallback={<PageFallback label="Loading Voice Complaint Portal…" />}>
          <VoiceComplaintPage />
        </Suspense>
        {activeModal && (
          <Suspense fallback={null}>
            <ModalContainer />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <OfflineBanner />
      <AccessibilityBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {activePage === 'portals' ? (
          <Suspense fallback={<PageFallback label="Loading Essential Portals…" />}>
            <ServicesSection />
          </Suspense>
        ) : activePage === 'care' ? (
          <Suspense fallback={<PageFallback label="Loading Callback Queue…" />}>
            <VoiceQueuePage />
          </Suspense>
        ) : activePage === 'live' ? (
          <Suspense fallback={<PageFallback label="Loading Live AI Assistant…" />}>
            <LiveAssistantPage />
          </Suspense>
        ) : (
          <>
            <Hero />
            <GrievanceSection />
          </>
        )}
      </main>
      <Footer />
      {activeModal && (
        <Suspense fallback={null}>
          <ModalContainer />
        </Suspense>
      )}
    </div>
  );
}
