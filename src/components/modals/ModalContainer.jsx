// Shared modal overlay: handles backdrop click, Escape key close, body scroll lock, and selects which popup to show.

import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import ServiceDetailModal from './ServiceDetailModal';
import LoginModal from './LoginModal';
import CertificateModal from './CertificateModal';
import WhatsAppModal from './WhatsAppModal';
import ManualModal from './ManualModal';
import SurveyModal from './SurveyModal';
import InfoPageModal from './InfoPageModal';

export default function ModalContainer() {
  const { activeModal, setActiveModal } = useApp();

  // Close popup on Escape key and lock background page scrolling while open
  useEffect(() => {
    if (!activeModal) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal, setActiveModal]);

  if (!activeModal) return null;

  const closeModal = () => setActiveModal(null);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={closeModal}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {activeModal.type === 'service' && activeModal.service && (
          <ServiceDetailModal service={activeModal.service} onClose={closeModal} />
        )}
        {activeModal.type === 'login' && (
          <LoginModal onClose={closeModal} />
        )}
        {activeModal.type === 'certificate' && (
          <CertificateModal initialTab={activeModal.tab} onClose={closeModal} />
        )}
        {activeModal.type === 'whatsapp' && (
          <WhatsAppModal onClose={closeModal} />
        )}
        {activeModal.type === 'manual' && (
          <ManualModal activeTab={activeModal.tab || 'manual'} onClose={closeModal} />
        )}
        {activeModal.type === 'survey' && (
          <SurveyModal complaintId={activeModal.complaintId} onClose={closeModal} />
        )}
        {activeModal.type === 'info' && (
          <InfoPageModal page={activeModal.page} onClose={closeModal} />
        )}
      </div>
    </div>
  );
}
