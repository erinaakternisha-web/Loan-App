import React, { useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { toBengaliDigits, toEnglishDigits } from '../utils/bengali';

interface PinLockScreenProps {
  expectedPin: string;
  ownerName: string;
  onUnlock: () => void;
}

export function PinLockScreen({
  expectedPin,
  ownerName,
  onUnlock,
}: PinLockScreenProps) {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');

  const tryUnlock = (candidate: string) => {
    const normalized = toEnglishDigits(candidate);
    if (normalized === expectedPin) {
      setError('');
      setPinInput('');
      onUnlock();
    } else {
      setError('ভুল পিন দিয়েছেন। অনুগ্রহ করে সঠিক ৪ ডিজিটের পিন দিন।');
      setPinInput('');
    }
  };

  const appendDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setError('');
    if (next.length === 4) {
      setTimeout(() => tryUnlock(next), 100);
    }
  };

  const handleBackspace = () => {
    setPinInput((p) => p.slice(0, -1));
    setError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const mapped = toEnglishDigits(e.key);
    if (/^\d$/.test(mapped)) {
      e.preventDefault();
      appendDigit(mapped);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === 'Enter' && pinInput.length === 4) {
      e.preventDefault();
      tryUnlock(pinInput);
    }
  };

  const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900 p-4 outline-none"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-white p-7 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">টালিখাতা লক করা আছে</h1>
          <p className="mt-1 text-xs text-slate-500">
            {ownerName} · অনুগ্রহ করে ৪ ডিজিটের মালিকানা পিন লিখুন
          </p>
        </div>

        <div className="my-6 flex justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pinInput.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold transition-colors ${
                  filled
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-slate-50 text-slate-400'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <p className="mb-4 text-center text-xs font-medium text-red-600">{error}</p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {keypadDigits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="h-12 rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold text-slate-900 hover:bg-slate-100 active:bg-slate-200"
            >
              {toBengaliDigits(d)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPinInput('');
              setError('');
            }}
            className="h-12 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            মুছুন
          </button>
          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="h-12 rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold text-slate-900 hover:bg-slate-100 active:bg-slate-200"
          >
            {toBengaliDigits('0')}
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            aria-label="পিছনে যান"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {expectedPin === '1234' && (
          <div className="mt-5 flex items-center justify-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>ডিফল্ট পিন: ১২৩৪ (সেটিংস থেকে পরিবর্তনযোগ্য)</span>
          </div>
        )}
      </div>
    </div>
  );
}
