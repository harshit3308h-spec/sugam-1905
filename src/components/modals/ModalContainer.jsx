// Shared modal overlay: delegates Escape close, Tab focus trap, focus restore, and scroll lock to useDialogA11y.

import React, { useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import ServiceDetailModal from './ServiceDetailModal';
import LoginModal from './LoginModal';
import CertificateModal from './CertificateModal';
import WhatsAppModal from './WhatsAppModal';
import ManualModal from './ManualModal';
import SurveyModal from './SurveyModal';
import InfoPageModal from './InfoPageModal';
import ShareVoiceModal from './ShareVoiceModal';

export default function ModalContainer() {
  const { activeModal, setActiveModal } = useApp();
  const dialogRef = useRef(null);
  const closeModal = () => {
    if (activeModal?.type === 'certificate' && typeof window !== 'undefined' && window.location.hash.startsWith('#cert')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    setActiveModal(null);
  };

  useDialogA11y(Boolean(activeModal), closeModal, dialogRef);

  if (!activeModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={closeModal}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {activeModal.type === 'service' && activeModal.service && (
          <ServiceDetailModal service={activeModal.service} onClose={closeModal} />
        )}
        {activeModal.type === 'login' && (
          <LoginModal defaultRole={activeModal.defaultRole} onClose={closeModal} />
        )}
        {activeModal.type === 'certificate' && (
          <CertificateModal
            initialTab={activeModal.tab}
            initialCertId={activeModal.certId}
            onClose={closeModal}
          />
        )}
        {activeModal.type === 'whatsapp' && (
          <WhatsAppModal onClose={closeModal} />
        )}
        {activeModal.type === 'manual' && (
          <ManualModal activeTab={activeModal.tab || 'manual'} onClose={closeModal} />
        )}
        {activeModal.type === 'survey' && (
          <SurveyModal
            complaintId={activeModal.complaintId}
            verifiedLast4={activeModal.verifiedLast4 || ''}
            isDemoSample={Boolean(activeModal.isDemoSample)}
            onClose={closeModal}
          />
        )}
        {activeModal.type === 'info' && (
          <InfoPageModal page={activeModal.page} onClose={closeModal} />
        )}
        {activeModal.type === 'shareVoice' && (
          <ShareVoiceModal initialLang={activeModal.initialLang} onClose={closeModal} />
        )}
      </div>
    </div>
  );
}
