// Demo login popup for testing Citizen and Officer (L1–L4) session states.

import React, { useState } from 'react';
import { X, User, Briefcase, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function LoginModal({ onClose }) {
  const { t, isDevanagari, setUser } = useApp();
  const [loginRole, setLoginRole] = useState('citizen');
  const [loginName, setLoginName] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');

  const defaultOfficerName = isDevanagari ? 'एसडीएम उत्तरकाशी' : 'SDM Uttarkashi';
  const defaultCitizenName = isDevanagari ? 'हर्षित राज' : 'Harshit Raj';

  const handleSubmit = (e) => {
    e.preventDefault();
    const displayName =
      loginName.trim() || (loginRole === 'officer' ? defaultOfficerName : defaultCitizenName);
    const identifier =
      loginIdentifier.trim() || (loginRole === 'officer' ? 'UK-OFF-1905' : '9876543210');
    setUser({ role: loginRole, name: displayName, identifier });
    onClose();
  };

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <h3 id="modal-title" className="text-lg font-extrabold">{t.loginModal.title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeModal}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setLoginRole('citizen')}
            aria-pressed={loginRole === 'citizen'}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold transition-all ${
              loginRole === 'citizen'
                ? 'border-ukSaffron bg-orange-50 text-ukSaffron underline underline-offset-4 decoration-2'
                : 'border-slate-500 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {loginRole === 'citizen' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{t.loginModal.citizenTab}</span>
          </button>
          <button
            type="button"
            onClick={() => setLoginRole('officer')}
            aria-pressed={loginRole === 'officer'}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold transition-all ${
              loginRole === 'officer'
                ? 'border-ukNavy bg-slate-100 text-ukNavy underline underline-offset-4 decoration-2'
                : 'border-slate-500 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {loginRole === 'officer' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{t.loginModal.officerTab}</span>
          </button>
        </div>

        <div>
          <label htmlFor="login-name" className="block text-sm font-bold text-ukNavy mb-1">
            {t.loginModal.nameLabel}
          </label>
          <input
            id="login-name"
            type="text"
            value={loginName}
            onChange={(e) => setLoginName(e.target.value)}
            placeholder={loginRole === 'officer' ? defaultOfficerName : defaultCitizenName}
            className="w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
          />
        </div>

        <div>
          <label htmlFor="login-identifier" className="block text-sm font-bold text-ukNavy mb-1">
            {loginRole === 'officer' ? t.loginModal.officerIdLabel : t.loginModal.mobileLabel}
          </label>
          <input
            id="login-identifier"
            type="text"
            value={loginIdentifier}
            onChange={(e) => setLoginIdentifier(e.target.value)}
            placeholder={loginRole === 'officer' ? 'UK-OFF-1905' : '9876543210'}
            className="w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
          />
        </div>

        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
          {t.loginModal.demoNote}
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold text-sm shadow-md"
        >
          {t.loginModal.submitBtn}
        </button>
      </form>
    </div>
  );
}
