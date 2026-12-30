// Shared modal overlay: handles backdrop click, Escape close, Tab focus trap, focus restore, and background scroll lock.

import React, { useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import ServiceDetailModal from './ServiceDetailModal';
import LoginModal from './LoginModal';
import CertificateModal from './CertificateModal';
import WhatsAppModal from './WhatsAppModal';
import ManualModal from './ManualModal';
import SurveyModal from './SurveyModal';
import InfoPageModal from './InfoPageModal';
import ShareVoiceModal from './ShareVoiceModal';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export default function ModalContainer() {
  const { activeModal, setActiveModal } = useApp();
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  // Manage Escape close, Tab focus trap, body scroll lock, and restore focus on close
  useEffect(() => {
    if (!activeModal) return undefined;

    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move keyboard focus into the dialog when it opens
    const dialogEl = dialogRef.current;
    if (dialogEl) {
      const firstFocusable = dialogEl.querySelector(FOCUSABLE_SELECTOR);
      if (firstFocusable) firstFocusable.focus();
      else dialogEl.focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = [...dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) {
          e.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [activeModal, setActiveModal]);

  if (!activeModal) return null;

  const closeModal = () => setActiveModal(null);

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
        {activeModal.type === 'shareVoice' && (
          <ShareVoiceModal initialLang={activeModal.initialLang} onClose={closeModal} />
        )}
      </div>
    </div>
  );
}
