import React, { useState } from 'react';
import {
  Download,
  HardDrive,
  Lock,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { OwnerSettings } from '../types/ledger';
import { toBengaliDigits, toEnglishDigits } from '../utils/bengali';
import { estimateStorageUsageKB } from '../utils/storage';

interface BackupSettingsViewProps {
  settings: OwnerSettings;
  borrowersCount: number;
  loansCount: number;
  followUpsCount: number;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
  onUpdateSettings: (next: OwnerSettings) => void;
  onLockNow: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function BackupSettingsView({
  settings,
  borrowersCount,
  loansCount,
  followUpsCount,
  onExportBackup,
  onImportBackupFile,
  onLoadSampleData,
  onClearAllData,
  onUpdateSettings,
  onLockNow,
  onNotify,
}: BackupSettingsViewProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);

  const storage = estimateStorageUsageKB();
  const usagePercent = Math.min(
    100,
    Math.round((storage.usedKB / storage.approxLimitKB) * 100)
  );

  const handlePinSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cur = toEnglishDigits(currentPin.trim());
    const nxt = toEnglishDigits(newPin.trim());
    const cnf = toEnglishDigits(confirmPin.trim());

    if (cur !== settings.pinCode) {
      onNotify('বর্তমান ৪ ডিজিটের পিন সঠিক নয়।', 'error');
      return;
    }
    if (!/^\d{4}$/.test(nxt)) {
      onNotify('নতুন পিন অবশ্যই ৪ ডিজিটের সংখ্যা হতে হবে।', 'error');
      return;
    }
    if (nxt !== cnf) {
      onNotify('নতুন পিন এবং নিশ্চিতকরণ পিন মিলছে না।', 'error');
      return;
    }
    onUpdateSettings({ ...settings, pinCode: nxt });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    onNotify('মালিকের পিন সফলভাবে পরিবর্তন করা হয়েছে।');
  };

  const handleOwnerNameSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim()) return;
    onUpdateSettings({ ...settings, ownerName: ownerName.trim() });
    onNotify('হিসাবের নাম সংরক্ষণ করা হয়েছে।');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ডেটা ব্যাকআপ ও রিস্টোর (JSON)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            সকল তথ্য আপনার এই ব্রাউজারে সংরক্ষিত থাকে। নিরাপদ রাখতে নিয়মিত JSON ব্যাকআপ
            ডাউনলোড করে রাখুন।
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <HardDrive className="w-4 h-4 text-slate-500" />
              <span>ব্রাউজার স্টোরেজ ব্যবহার</span>
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              {toBengaliDigits(storage.usedKB)} KB / {toBengaliDigits(storage.approxLimitKB)} KB (
              {toBengaliDigits(usagePercent)}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${Math.max(2, usagePercent)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            মোট সংরক্ষিত: {toBengaliDigits(borrowersCount)} জন গ্রাহক ·{' '}
            {toBengaliDigits(loansCount)}টি লোন · {toBengaliDigits(followUpsCount)}টি তাগাদা লগ
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <Download className="w-4 h-4" />
            <span>ব্যাকআপ ডাউনলোড (JSON)</span>
          </button>

          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50">
            <Upload className="w-4 h-4 text-slate-600" />
            <span>ব্যাকআপ রিস্টোর করুন</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackupFile(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            পরীক্ষামূলক ডেটা ও রিসেট
          </div>

          {!confirmSample ? (
            <button
              type="button"
              onClick={() => {
                if (borrowersCount === 0 && loansCount === 0) {
                  onLoadSampleData();
                } else {
                  setConfirmSample(true);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span>নমুনা ডেটা লোড করুন</span>
            </button>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs space-y-2">
              <p className="font-medium text-amber-900">
                নমুনা ডেটা লোড করলে বর্তমান ডেটা প্রতিস্থাপিত হবে। নিশ্চিত?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onLoadSampleData();
                    setConfirmSample(false);
                  }}
                  className="rounded bg-amber-700 px-3 py-1.5 text-white hover:bg-amber-800"
                >
                  হ্যাঁ, লোড করুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSample(false)}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>সব ডেটা মুছে নতুন করে শুরু করুন</span>
            </button>
          ) : (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs space-y-2">
              <p className="font-medium text-red-900">
                সতর্কতা: সকল গ্রাহক, লোন এবং তাগাদার তথ্য স্থায়ীভাবে মুছে যাবে!
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllData();
                    setConfirmReset(false);
                  }}
                  className="rounded bg-red-600 px-3 py-1.5 text-white hover:bg-red-700"
                >
                  হ্যাঁ, সব মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                >
                  না
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              মালিকের পিন নিরাপত্তা (Owner PIN Lock)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              গ্রাহকের NID, ব্যাংক ও চেকের ছবি সুরক্ষিত রাখতে অ্যাপ লক ব্যবহার করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onLockNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>অ্যাপ লক করুন</span>
          </button>
        </div>

        <form onSubmit={handleOwnerNameSave} className="space-y-2 border-b border-slate-100 pb-4">
          <label className="block text-xs font-medium text-slate-700">
            পরিচালকের / খাতার নাম
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              সংরক্ষণ
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              অ্যাপ খোলার সময় পিন লক চালু রাখুন
            </div>
            <div className="text-xs text-slate-500">
              চালু থাকলে পেজ রিলোড করলেই পিন দিয়ে প্রবেশ করতে হবে
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.lockOnStartup}
            onClick={() =>
              onUpdateSettings({
                ...settings,
                lockOnStartup: !settings.lockOnStartup,
              })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              settings.lockOnStartup ? 'bg-emerald-700' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.lockOnStartup ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <form onSubmit={handlePinSave} className="space-y-3">
          <div className="text-sm font-semibold text-slate-900">
            ৪ ডিজিটের মালিকানা পিন পরিবর্তন করুন
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                বর্তমান পিন
              </label>
              <input
                type="password"
                maxLength={4}
                inputMode="numeric"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                নতুন ৪ ডিজিট পিন
              </label>
              <input
                type="password"
                maxLength={4}
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                পিন নিশ্চিত করুন
              </label>
              <input
                type="password"
                maxLength={4}
                inputMode="numeric"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            নতুন পিন সেট করুন
          </button>
          {settings.pinCode === '1234' && (
            <p className="text-xs text-slate-500">
              বর্তমান ডিফল্ট পিন হলো ১২৩৪। নিরাপত্তার জন্য আপনার নিজস্ব পিন সেট করুন।
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
