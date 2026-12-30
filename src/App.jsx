// Root page layout:
// - `#voice?lang=XX` renders a standalone, distraction-free Voice Complaint dashboard for non-readers
// - `#care` renders the Customer Care Voice Callback Queue
// - `#portals` renders the 15 Essential Government Portals
// - default (`home`) renders the Hero and CM Helpline 1905 complaint filing/tracking portal

import React from 'react';
import { useApp } from './context/AppContext';
import AccessibilityBar from './components/layout/AccessibilityBar';
import Header from './components/layout/Header';
import Hero from './components/hero/Hero';
import ServicesSection from './components/services/ServicesSection';
import GrievanceSection from './components/grievance/GrievanceSection';
import Footer from './components/layout/Footer';
import ModalContainer from './components/modals/ModalContainer';
import VoiceComplaintPage from './components/voice/VoiceComplaintPage';
import VoiceQueuePage from './components/care/VoiceQueuePage';

export default function App() {
  const { activePage } = useApp();

  if (activePage === 'voice') {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-orange-50 via-white to-slate-50 text-slate-900">
        <VoiceComplaintPage />
        <ModalContainer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <AccessibilityBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {activePage === 'portals' ? (
          <ServicesSection />
        ) : activePage === 'care' ? (
          <VoiceQueuePage />
        ) : (
          <>
            <Hero />
            <GrievanceSection />
          </>
        )}
      </main>
      <Footer />
      <ModalContainer />
    </div>
  );
}
