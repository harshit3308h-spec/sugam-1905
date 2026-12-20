// Root page layout — sections appear in the exact top-to-bottom order shown in the browser.

import React from 'react';
import AccessibilityBar from './components/layout/AccessibilityBar';
import Header from './components/layout/Header';
import Hero from './components/hero/Hero';
import ServicesSection from './components/services/ServicesSection';
import GrievanceSection from './components/grievance/GrievanceSection';
import Footer from './components/layout/Footer';
import ModalContainer from './components/modals/ModalContainer';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <AccessibilityBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Hero />
        <ServicesSection />
        <GrievanceSection />
      </main>
      <Footer />
      <ModalContainer />
    </div>
  );
}
