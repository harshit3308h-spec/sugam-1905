// Demo login popup enforcing required fields, Officer demo passcode (1905-DEMO), and Department/District scoping.
// Prototype gate only — production integrates MeriPehchaan / JanParichay SSO with server-side RBAC.

import React, { useState } from 'react';
import { X, User, Briefcase, CheckCircle2, AlertCircle, Lock, Loader2, Mail } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  GRIEVANCE_CATEGORIES,
  UTTARAKHAND_DISTRICTS,
  getDistrictDisplay,
} from '../../data/complaints';
import { isValidIndianMobile } from '../../utils/shareLink';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { signInOfficerRemote } from '../../services/apiAdapter';

const DEMO_OFFICER_PASSCODE = '1905-DEMO';

export default function LoginModal({ defaultRole = 'citizen', onClose }) {
  const { t, isDevanagari, setUser, refreshOfficerData, navigateTo } = useApp();
  const [loginRole, setLoginRole] = useState(defaultRole === 'officer' ? 'officer' : 'citizen');
  const [loginName, setLoginName] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [officerEmail, setOfficerEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [departmentScope, setDepartmentScope] = useState('all');
  const [districtScope, setDistrictScope] = useState('all');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const defaultOfficerPlaceholder = isDevanagari ? 'एसडीएम उत्तरकाशी' : 'SDM Uttarkashi';
  const defaultCitizenPlaceholder = isDevanagari ? 'हर्षित राज' : 'Harshit Raj';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = loginName.trim();
    const cleanId = loginIdentifier.trim();

    if (loginRole === 'citizen') {
      if (!cleanName) {
        setErrorMsg(t.loginModal.errorNameRequired);
        return;
      }
      const digits = cleanId.replace(/\D/g, '');
      if (!isValidIndianMobile(digits)) {
        setErrorMsg(t.loginModal.errorIdRequired);
        return;
      }
      setUser({
        role: 'citizen',
        name: cleanName,
        identifier: digits,
        departmentScope: 'all',
        districtScope: 'all',
      });
      onClose();
      return;
    }

    // Real Supabase Auth for Officer Login when backend is configured
    if (isSupabaseConfigured) {
      const cleanEmail = officerEmail.trim();
      if (!cleanEmail || !passcode) {
        setErrorMsg(
          isDevanagari
            ? 'कृपया अधिकारी ईमेल और पासवर्ड दर्ज करें।'
            : 'Please enter your official Officer email and password.'
        );
        return;
      }
      setSubmitting(true);
      try {
        const res = await signInOfficerRemote(cleanEmail, passcode);
        if (!res.ok) {
          if (res.reason === 'not_officer') {
            setErrorMsg(
              isDevanagari
                ? 'यह खाता अधिकारी के रूप में अधिकृत नहीं है।'
                : 'This account is authenticated, but not authorized in officer_profiles.'
            );
          } else {
            setErrorMsg(
              isDevanagari
                ? 'अमान्य ईमेल या पासवर्ड। कृपया पुनः प्रयास करें।'
                : 'Invalid email or password. Please verify your credentials.'
            );
          }
          return;
        }
        setUser(res.user);
        await refreshOfficerData();
        onClose();
        navigateTo('care');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Offline / local fallback demo gate (when Supabase env vars are not configured)
    if (!cleanName) {
      setErrorMsg(t.loginModal.errorNameRequired);
      return;
    }
    if (!cleanId) {
      setErrorMsg(t.loginModal.errorIdRequired);
      return;
    }
    if (passcode.trim().toUpperCase() !== DEMO_OFFICER_PASSCODE) {
      setErrorMsg(t.loginModal.errorPasscode);
      return;
    }

    setUser({
      role: 'officer',
      name: cleanName,
      identifier: cleanId.toUpperCase(),
      departmentScope,
      districtScope,
    });
    onClose();
    navigateTo('care');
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

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setLoginRole('citizen');
              setErrorMsg('');
            }}
            aria-pressed={loginRole === 'citizen'}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold ${
              loginRole === 'citizen'
                ? 'border-ukSaffron bg-orange-50 text-ukSaffron'
                : 'border-ukBorder text-slate-700 hover:bg-slate-50'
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
            onClick={() => {
              setLoginRole('officer');
              setErrorMsg('');
            }}
            aria-pressed={loginRole === 'officer'}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold ${
              loginRole === 'officer'
                ? 'border-ukNavy bg-slate-100 text-ukNavy'
                : 'border-ukBorder text-slate-700 hover:bg-slate-50'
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

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 border-2 border-rose-700 text-rose-900 text-xs sm:text-sm font-semibold flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loginRole === 'officer' && isSupabaseConfigured ? (
          <>
            <div>
              <label htmlFor="login-officer-email" className="block text-sm font-bold text-ukNavy mb-1">
                {isDevanagari ? 'आधिकारिक अधिकारी ईमेल *' : 'Official Officer Email *'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-officer-email"
                  type="email"
                  autoComplete="email"
                  aria-required="true"
                  value={officerEmail}
                  onChange={(e) => {
                    setOfficerEmail(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="officer@sugam1905.example"
                  className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-passcode" className="block text-sm font-bold text-ukNavy mb-1">
                {isDevanagari ? 'पासवर्ड *' : 'Password *'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-passcode"
                  type="password"
                  autoComplete="current-password"
                  aria-required="true"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
                />
              </div>
              <p className="text-[11px] font-semibold text-ukEmerald mt-1">
                {isDevanagari
                  ? 'वास्तविक Supabase Auth एवं Postgres RLS सुरक्षा सक्रिय (मुंबई ap-south-1)।'
                  : 'Protected by real Supabase Auth & PostgreSQL RLS (Mumbai ap-south-1).'}
              </p>
            </div>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="login-name" className="block text-sm font-bold text-ukNavy mb-1">
                {t.loginModal.nameLabel} *
              </label>
              <input
                id="login-name"
                type="text"
                aria-required="true"
                value={loginName}
                onChange={(e) => {
                  setLoginName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={loginRole === 'officer' ? defaultOfficerPlaceholder : defaultCitizenPlaceholder}
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
              />
            </div>

            <div>
              <label htmlFor="login-identifier" className="block text-sm font-bold text-ukNavy mb-1">
                {loginRole === 'officer' ? t.loginModal.officerIdLabel : t.loginModal.mobileLabel} *
              </label>
              <input
                id="login-identifier"
                type={loginRole === 'citizen' ? 'tel' : 'text'}
                inputMode={loginRole === 'citizen' ? 'numeric' : undefined}
                aria-required="true"
                value={loginIdentifier}
                onChange={(e) => {
                  setLoginIdentifier(
                    loginRole === 'citizen'
                      ? e.target.value.replace(/\D/g, '').slice(0, 10)
                      : e.target.value
                  );
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={loginRole === 'officer' ? 'UK-OFF-1905' : '9876543210'}
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
              />
            </div>

            {loginRole === 'officer' && (
              <>
                <div>
                  <label htmlFor="login-passcode" className="block text-sm font-bold text-ukNavy mb-1">
                    {t.loginModal.passcodeLabel} *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="login-passcode"
                      type="password"
                      aria-required="true"
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder={DEMO_OFFICER_PASSCODE}
                      className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-amber-900 mt-1">
                    {t.loginModal.passcodeHint}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="login-dept-scope" className="block text-xs font-bold text-ukNavy mb-1">
                      {t.loginModal.deptScopeLabel}
                    </label>
                    <select
                      id="login-dept-scope"
                      value={departmentScope}
                      onChange={(e) => setDepartmentScope(e.target.value)}
                      className="w-full rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-ukNavy"
                    >
                      <option value="all">{t.loginModal.deptScopeAll}</option>
                      {GRIEVANCE_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {isDevanagari ? cat.hindiLabel : cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="login-district-scope" className="block text-xs font-bold text-ukNavy mb-1">
                      {t.loginModal.districtScopeLabel}
                    </label>
                    <select
                      id="login-district-scope"
                      value={districtScope}
                      onChange={(e) => setDistrictScope(e.target.value)}
                      className="w-full rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-ukNavy"
                    >
                      <option value="all">{t.loginModal.districtScopeAll}</option>
                      {UTTARAKHAND_DISTRICTS.map((dist) => (
                        <option key={dist} value={dist}>
                          {getDistrictDisplay(dist, isDevanagari)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
          {loginRole === 'officer' && isSupabaseConfigured
            ? (isDevanagari
                ? 'अधिकारी खाते Supabase Auth द्वारा सुरक्षित रूप से सत्यापित होते हैं और विभाग/जिला सीमा डेटाबेस स्तर (RLS) पर लागू होती है।'
                : 'Officer accounts authenticate via Supabase Auth JWT, and department/district scope is enforced server-side in PostgreSQL RLS.')
            : loginRole === 'citizen' && isSupabaseConfigured
              ? (isDevanagari
                  ? 'नागरिक साइन-इन केवल स्थानीय ब्राउज़र सत्र है (SMS OTP / MeriPehchaan गेटवे लंबित है)। शिकायत दर्ज करने और ट्रैक करने के लिए लॉगिन आवश्यक नहीं है।'
                  : 'Citizen sign-in is a local browser session only (SMS OTP / MeriPehchaan SSO gateway onboarding pending). No login is required to file or track complaints.')
              : t.loginModal.demoNote}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold text-sm shadow-md disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{t.loginModal.submitBtn}</span>
        </button>
      </form>
    </div>
  );
}
