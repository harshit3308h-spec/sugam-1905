// Step 1 of Voice Complaint Page: Big tactile 0-9 phone number dial pad for morning callback.
// Zero typing anxiety: shows 10 clear digit boxes (+91 badge), spoken prompt button, and keyboard support.

import React, { useEffect, useState } from 'react';
import {
  Delete,
  Volume2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sunrise,
  RotateCcw,
} from 'lucide-react';
import { isValidIndianMobile, getMorningCallbackWindow } from '../../utils/shareLink';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export default function PhoneStep({
  phone,
  onChangePhone,
  onNext,
  onSpeak,
  vt,
}) {
  const [errorMsg, setErrorMsg] = useState('');
  const { windowKey } = getMorningCallbackWindow();
  const isValid = isValidIndianMobile(phone);
  const startsInvalid = phone.length >= 1 && !/^[6-9]/.test(phone[0]);

  useEffect(() => {
    if (errorMsg && isValid) {
      setErrorMsg('');
    }
  }, [errorMsg, isValid]);

  const appendDigit = (digit) => {
    setErrorMsg('');
    if (phone.length >= 10) return;
    onChangePhone(phone + digit);
  };

  const removeLastDigit = () => {
    setErrorMsg('');
    if (phone.length === 0) return;
    onChangePhone(phone.slice(0, -1));
  };

  const clearAll = () => {
    setErrorMsg('');
    onChangePhone('');
  };

  const handleContinue = () => {
    if (phone.length < 10) {
      setErrorMsg(vt.phone.errorIncomplete);
      onSpeak(vt.phone.errorIncomplete, { force: true });
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setErrorMsg(vt.phone.errorInvalidStart);
      onSpeak(vt.phone.errorInvalidStart, { force: true });
      return;
    }
    onNext();
  };

  // Support hardware keyboard digits, Backspace, and Enter on desktops/tablets
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (phone.length < 10) {
          setErrorMsg('');
          onChangePhone(phone + e.key);
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (phone.length > 0) {
          setErrorMsg('');
          onChangePhone(phone.slice(0, -1));
        }
      } else if (e.key === 'Enter' && isValidIndianMobile(phone)) {
        e.preventDefault();
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phone, onChangePhone, onNext]);

  return (
    <div className="space-y-3.5">
      {/* Morning Callback Promise Pill */}
      <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-100 border-2 border-amber-400 px-3 py-2 text-amber-950 text-xs sm:text-sm font-extrabold text-center">
        <Sunrise className="w-4 h-4 sm:w-5 sm:h-5 text-ukSaffron shrink-0" aria-hidden="true" />
        <span>
          {vt.morningBadgeTitle}: {vt[windowKey]}
        </span>
      </div>

      {/* Heading + Big Speak Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white rounded-2xl border-2 border-slate-200 p-3 sm:p-3.5 shadow-sm">
        <div>
          <h1 className="text-lg sm:text-2xl font-extrabold text-ukNavy leading-snug">
            {vt.phone.heading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{vt.phone.sub}</p>
        </div>
        <button
          type="button"
          onClick={() => onSpeak(vt.phone.speakPrompt, { force: true })}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-700 text-sky-950 font-extrabold text-sm shrink-0 shadow-sm"
        >
          <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          <span>{vt.listenPrompt}</span>
        </button>
      </div>

      {/* Visual 10-Digit Slot Display */}
      <div className="bg-white rounded-2xl border-2 border-ukBorder p-3 sm:p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="inline-flex items-center px-2.5 py-2 rounded-xl bg-ukNavy text-white font-mono font-extrabold text-base sm:text-lg shrink-0">
            +91
          </span>

          <div
            className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center"
            aria-label={`${phone.length} / 10 ${vt.phone.digitsEntered}`}
          >
            {Array.from({ length: 10 }).map((_, idx) => {
              const digit = phone[idx];
              const isActive = idx === phone.length;
              return (
                <React.Fragment key={idx}>
                  {idx === 5 && <span className="w-1.5 sm:w-2.5" aria-hidden="true" />}
                  <span
                    className={`w-7 h-11 sm:w-10 sm:h-12 rounded-xl border-2 flex items-center justify-center font-mono text-xl sm:text-2xl font-extrabold transition-colors ${
                      digit
                        ? startsInvalid && idx === 0
                          ? 'bg-rose-50 border-rose-700 text-rose-900'
                          : isValid
                            ? 'bg-emerald-50 border-ukEmerald text-emerald-950'
                            : 'bg-orange-50 border-ukSaffron text-ukNavy'
                        : isActive
                          ? 'bg-white border-ukNavy ring-2 ring-ukNavy/25 text-slate-400'
                          : 'bg-slate-100 border-slate-300 text-slate-400'
                    }`}
                  >
                    {digit ?? '•'}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Status / Validation Feedback */}
        <div className="min-h-[28px] flex items-center justify-center text-center">
          {errorMsg ? (
            <p role="alert" className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-800 bg-rose-50 border border-rose-300 px-3 py-1 rounded-full">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          ) : startsInvalid ? (
            <p role="alert" className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-800 bg-rose-50 border border-rose-300 px-3 py-1 rounded-full">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{vt.phone.errorInvalidStart}</span>
            </p>
          ) : isValid ? (
            <p role="status" className="inline-flex items-center gap-1.5 text-sm font-bold text-ukEmerald bg-emerald-50 border border-ukEmerald px-3 py-1 rounded-full">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{vt.phone.readyHint}</span>
            </p>
          ) : (
            <p className="text-xs sm:text-sm font-bold text-slate-600">
              {phone.length} / 10 {vt.phone.digitsEntered}
            </p>
          )}
        </div>
      </div>

      {/* Tactile 0-9 Dial Pad */}
      <div className="bg-slate-100 rounded-2xl border-2 border-slate-300 p-2.5 sm:p-3 max-w-sm mx-auto shadow-inner">
        <div className="grid grid-cols-3 gap-2">
          {KEYPAD_ROWS.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => appendDigit(digit)}
              disabled={phone.length >= 10}
              className="h-12 sm:h-14 rounded-xl bg-white hover:bg-orange-50 active:scale-95 disabled:opacity-50 border-2 border-ukBorder text-ukNavy font-mono text-2xl font-extrabold shadow-sm transition-transform"
            >
              {digit}
            </button>
          ))}

          {/* Clear All */}
          <button
            type="button"
            onClick={clearAll}
            disabled={phone.length === 0}
            className="h-12 sm:h-14 rounded-xl bg-slate-200 hover:bg-slate-300 active:scale-95 disabled:opacity-40 border-2 border-ukBorder text-ukNavy text-xs font-extrabold flex flex-col items-center justify-center gap-0.5 shadow-sm transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{vt.clearBtn}</span>
          </button>

          {/* Zero */}
          <button
            key="0"
            type="button"
            onClick={() => appendDigit('0')}
            disabled={phone.length >= 10}
            className="h-12 sm:h-14 rounded-xl bg-white hover:bg-orange-50 active:scale-95 disabled:opacity-50 border-2 border-ukBorder text-ukNavy font-mono text-2xl font-extrabold shadow-sm transition-transform"
          >
            0
          </button>

          {/* Backspace */}
          <button
            type="button"
            onClick={removeLastDigit}
            disabled={phone.length === 0}
            aria-label={vt.backspaceAria}
            className="h-12 sm:h-14 rounded-xl bg-rose-100 hover:bg-rose-200 active:scale-95 disabled:opacity-40 border-2 border-rose-700 text-rose-950 flex items-center justify-center shadow-sm transition-transform"
          >
            <Delete className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Big Primary Next Button */}
      <button
        type="button"
        onClick={handleContinue}
        className={`w-full max-w-sm mx-auto flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl text-lg font-extrabold shadow-md border-2 transition-all ${
          isValid
            ? 'bg-ukEmerald hover:bg-emerald-800 border-ukEmerald text-white animate-pulse motion-reduce:animate-none'
            : 'bg-ukNavy hover:bg-ukNavyDark border-ukNavy text-white opacity-90'
        }`}
      >
        <span>{vt.nextBtn}</span>
        <ArrowRight className="w-6 h-6" aria-hidden="true" />
      </button>
    </div>
  );
}
