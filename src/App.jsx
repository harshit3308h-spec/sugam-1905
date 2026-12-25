// Root page layout: keeps the main page focused on filing/tracking complaints,
// and renders the 15 Essential Government Portals on their own dedicated page view (`#portals`).

import React from 'react';
import { useApp } from './context/AppContext';
import AccessibilityBar from './components/layout/AccessibilityBar';
import Header from './components/layout/Header';
import Hero from './components/hero/Hero';
import ServicesSection from './components/services/ServicesSection';
import GrievanceSection from './components/grievance/GrievanceSection';
import Footer from './components/layout/Footer';
import ModalContainer from './components/modals/ModalContainer';

export default function App() {
  const { activePage } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <AccessibilityBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {activePage === 'portals' ? (
          <ServicesSection />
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
