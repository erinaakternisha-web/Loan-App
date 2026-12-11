import React, { useEffect, useState } from 'react';
import { Camera, PenTool, Trash2, Upload, X } from 'lucide-react';
import { Borrower, BorrowerTag } from '../types/ledger';
import { compressImageFile } from '../utils/imageCompression';
import { toBengaliDigits } from '../utils/bengali';
import { SignaturePadModal } from './SignaturePad';

interface BorrowerFormModalProps {
  isOpen: boolean;
  editingBorrower: Borrower | null;
  onClose: () => void;
  onSave: (data: Omit<Borrower, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
}

const TAG_OPTIONS: BorrowerTag[] = [
  'সময়মতো দেয়',
  'দেরি করে',
  'কড়া তাগাদা প্রয়োজন',
];

const emptyForm = {
  fullName: '',
  phone: '',
  guardianName: '',
  guardianPhone: '',
  workplaceName: '',
  workplacePhone: '',
  personalPin: '',
  nidNumber: '',
  nidFrontImage: undefined as string | undefined,
  nidBackImage: undefined as string | undefined,
  profilePhoto: undefined as string | undefined,
  bankName: '',
  bankBranch: '',
  bankAccountNumber: '',
  chequeNumber: '',
  chequeImage: undefined as string | undefined,
  signatureImage: undefined as string | undefined,
  tag: 'সময়মতো দেয়' as BorrowerTag,
  notes: '',
};

export function BorrowerFormModal({
  isOpen,
  editingBorrower,
  onClose,
  onSave,
}: BorrowerFormModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [compressingField, setCompressingField] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<Record<string, number>>({});
  const [signaturePadOpen, setSignaturePadOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingBorrower) {
        setForm({
          fullName: editingBorrower.fullName,
          phone: editingBorrower.phone,
          guardianName: editingBorrower.guardianName,
          guardianPhone: editingBorrower.guardianPhone,
          workplaceName: editingBorrower.workplaceName,
          workplacePhone: editingBorrower.workplacePhone,
          personalPin: editingBorrower.personalPin,
          nidNumber: editingBorrower.nidNumber,
          nidFrontImage: editingBorrower.nidFrontImage,
          nidBackImage: editingBorrower.nidBackImage,
          profilePhoto: editingBorrower.profilePhoto,
          bankName: editingBorrower.bankName,
          bankBranch: editingBorrower.bankBranch,
          bankAccountNumber: editingBorrower.bankAccountNumber,
          chequeNumber: editingBorrower.chequeNumber,
          chequeImage: editingBorrower.chequeImage,
          signatureImage: editingBorrower.signatureImage,
          tag: editingBorrower.tag,
          notes: editingBorrower.notes,
        });
      } else {
        setForm(emptyForm);
      }
      setError('');
      setImageInfo({});
    }
  }, [isOpen, editingBorrower]);

  if (!isOpen) return null;

  const handleImageUpload = async (
    field:
      | 'profilePhoto'
      | 'nidFrontImage'
      | 'nidBackImage'
      | 'chequeImage'
      | 'signatureImage',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingField(field);
    setError('');
    try {
      const maxDimension =
        field === 'profilePhoto' ? 480 : field === 'signatureImage' ? 600 : 1024;
      const result = await compressImageFile(file, { maxDimension, quality: 0.72 });
      setForm((prev) => ({ ...prev, [field]: result.dataUrl }));
      setImageInfo((prev) => ({ ...prev, [field]: result.sizeKB }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি');
    } finally {
      setCompressingField(null);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setError('গ্রাহকের পূর্ণ নাম লেখা আবশ্যক।');
      return;
    }
    if (!form.phone.trim() && !form.guardianPhone.trim()) {
      setError('গ্রাহকের অথবা অভিভাবকের মোবাইল নাম্বার লিখুন।');
      return;
    }
    onSave(
      {
        ...form,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        guardianName: form.guardianName.trim(),
        guardianPhone: form.guardianPhone.trim(),
        workplaceName: form.workplaceName.trim(),
        workplacePhone: form.workplacePhone.trim(),
        personalPin: form.personalPin.trim(),
        nidNumber: form.nidNumber.trim(),
        bankName: form.bankName.trim(),
        bankBranch: form.bankBranch.trim(),
        bankAccountNumber: form.bankAccountNumber.trim(),
        chequeNumber: form.chequeNumber.trim(),
        notes: form.notes.trim(),
      },
      editingBorrower?.id
    );
    onClose();
  };

  const renderDocUpload = (
    field: 'nidFrontImage' | 'nidBackImage' | 'chequeImage',
    label: string
  ) => {
    const value = form[field];
    const sizeKB = imageInfo[field];
    const busy = compressingField === field;
    return (
      <div className="rounded-lg border border-slate-200 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">{label}</span>
          {value && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, [field]: undefined }))}
              className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
            >
              <Trash2 className="w-3 h-3" />
              <span>মুছুন</span>
            </button>
          )}
        </div>
        {value ? (
          <div className="space-y-2">
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-28 w-full rounded-md border border-slate-200 object-cover bg-slate-50"
            />
            {sizeKB !== undefined && (
              <p className="text-[11px] text-emerald-700">
                কম্প্রেসড সাইজ: {toBengaliDigits(sizeKB)} KB
              </p>
            )}
          </div>
        ) : (
          <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-emerald-600 hover:bg-emerald-50/40">
            <Upload className="mb-1.5 h-5 w-5 text-slate-400" />
            <span className="text-xs font-medium">
              {busy ? 'ছবি ছোট করা হচ্ছে...' : 'ছবি নির্বাচন করুন'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(field, e)}
            />
          </label>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={editingBorrower ? 'গ্রাহকের তথ্য সম্পাদনা' : 'নতুন গ্রাহক যোগ করুন'}
    >
      <div className="my-6 w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              {editingBorrower ? 'গ্রাহকের তথ্য সম্পাদনা করুন' : 'নতুন গ্রাহক যোগ করুন'}
            </h3>
            <p className="text-xs text-slate-500">
              সকল ছবি স্বয়ংক্রিয়ভাবে কম্প্রেস করে নিরাপদে ব্রাউজারে সংরক্ষণ করা হবে
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto p-6 space-y-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center border-b border-slate-100 pb-5">
            <div className="relative h-20 w-20 shrink-0">
              {form.profilePhoto ? (
                <img
                  src={form.profilePhoto}
                  alt="প্রোফাইল ছবি"
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                  <Camera className="h-7 w-7" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <div className="text-sm font-medium text-slate-800">গ্রাহকের প্রোফাইল ছবি</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {compressingField === 'profilePhoto'
                      ? 'প্রসেস হচ্ছে...'
                      : form.profilePhoto
                      ? 'ছবি পরিবর্তন করুন'
                      : 'ছবি আপলোড করুন'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload('profilePhoto', e)}
                  />
                </label>
                {form.profilePhoto && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, profilePhoto: undefined }))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    ছবি সরান
                  </button>
                )}
              </div>
              {imageInfo.profilePhoto !== undefined && (
                <p className="text-[11px] text-emerald-700">
                  কম্প্রেসড সাইজ: {toBengaliDigits(imageInfo.profilePhoto)} KB
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-slate-900">
              ব্যক্তিগত ও অভিভাবকের তথ্য
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  গ্রাহকের পূর্ণ নাম *
                </label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  গ্রাহকের মোবাইল নাম্বার
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="যেমন: 01711-000000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  পিতার বা স্বামীর/স্ত্রীর নাম
                </label>
                <input
                  type="text"
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  placeholder="যেমন: আব্দুল করিম (পিতা)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  পিতার বা স্বামীর/স্ত্রীর মোবাইল নাম্বার
                </label>
                <input
                  type="text"
                  value={form.guardianPhone}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  placeholder="যেমন: 01715-000000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  কর্মস্থলের নাম
                </label>
                <input
                  type="text"
                  value={form.workplaceName}
                  onChange={(e) => setForm({ ...form, workplaceName: e.target.value })}
                  placeholder="যেমন: গার্মেন্টস / প্রতিষ্ঠান ও ঠিকানা"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  কর্মস্থলের মোবাইল নাম্বার
                </label>
                <input
                  type="text"
                  value={form.workplacePhone}
                  onChange={(e) => setForm({ ...form, workplacePhone: e.target.value })}
                  placeholder="অফিস বা সুপারভাইজারের নাম্বার"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ব্যক্তিগত PIN নাম্বার (মালিকের রেফারেন্স)
                </label>
                <input
                  type="text"
                  value={form.personalPin}
                  onChange={(e) => setForm({ ...form, personalPin: e.target.value })}
                  placeholder="গোপন রেফারেন্স পিন / কোড"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  গ্রাহকের ধরন / ট্যাগ
                </label>
                <select
                  value={form.tag}
                  onChange={(e) =>
                    setForm({ ...form, tag: e.target.value as BorrowerTag })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  {TAG_OPTIONS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <h4 className="text-sm font-semibold text-slate-900">
              জাতীয় পরিচয়পত্র (NID) ও স্যালারি ব্যাংক তথ্য
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  NID নাম্বার
                </label>
                <input
                  type="text"
                  value={form.nidNumber}
                  onChange={(e) => setForm({ ...form, nidNumber: e.target.value })}
                  placeholder="জাতীয় পরিচয়পত্র নম্বর"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ব্যাংকের নাম (স্যালারি অ্যাকাউন্ট)
                </label>
                <input
                  type="text"
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  placeholder="যেমন: ডাচ-বাংলা ব্যাংক"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ব্যাংকের শাখা
                </label>
                <input
                  type="text"
                  value={form.bankBranch}
                  onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
                  placeholder="যেমন: গাজীপুর চৌরাস্তা শাখা"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  স্যালারি অ্যাকাউন্ট নম্বর
                </label>
                <input
                  type="text"
                  value={form.bankAccountNumber}
                  onChange={(e) =>
                    setForm({ ...form, bankAccountNumber: e.target.value })
                  }
                  placeholder="ব্যাংক হিসাব নম্বর"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  জামানত চেকের নম্বর
                </label>
                <input
                  type="text"
                  value={form.chequeNumber}
                  onChange={(e) => setForm({ ...form, chequeNumber: e.target.value })}
                  placeholder="চেক পাতার নম্বর"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              {renderDocUpload('nidFrontImage', 'NID-এর সামনের ছবি')}
              {renderDocUpload('nidBackImage', 'NID-এর পেছনের ছবি')}
              {renderDocUpload('chequeImage', 'স্যালারি অ্যাকাউন্টের চেকের ছবি')}
            </div>

            <div className="rounded-lg border border-slate-200 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-800">
                    গ্রাহকের স্বাক্ষর (ডিজিটাল বা ছবি)
                  </span>
                  <p className="text-[11px] text-slate-500">
                    এখানে স্বাক্ষর যুক্ত থাকলে প্রতিটি লেনদেন রশিদে স্বয়ংক্রিয়ভাবে গ্রাহকের স্বাক্ষর বসে যাবে
                  </p>
                </div>
                {form.signatureImage && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, signatureImage: undefined }))
                    }
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>স্বাক্ষর মুছুন</span>
                  </button>
                )}
              </div>

              {form.signatureImage ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <img
                    src={form.signatureImage}
                    alt="গ্রাহকের স্বাক্ষর"
                    referrerPolicy="no-referrer"
                    className="h-20 max-w-[240px] rounded border border-slate-200 bg-white object-contain p-1.5"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSignaturePadOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <PenTool className="w-3.5 h-3.5 text-emerald-700" />
                      <span>নতুন স্বাক্ষর আঁকুন</span>
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      <span>ছবি পরিবর্তন</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload('signatureImage', e)}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSignaturePadOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>স্ক্রিনে স্বাক্ষর আঁকুন</span>
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {compressingField === 'signatureImage'
                        ? 'প্রসেস হচ্ছে...'
                        : 'স্বাক্ষরের ছবি আপলোড'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload('signatureImage', e)}
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              ব্যক্তিগত নোট
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="গ্রাহকের বেতনের তারিখ, ঠিকানা বা অন্যান্য গুরুত্বপূর্ণ তথ্য..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              {editingBorrower ? 'তথ্য আপডেট করুন' : 'গ্রাহক সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>

      <SignaturePadModal
        isOpen={signaturePadOpen}
        borrowerName={form.fullName.trim() || undefined}
        onClose={() => setSignaturePadOpen(false)}
        onSave={(dataUrl) => {
          setForm((prev) => ({ ...prev, signatureImage: dataUrl }));
        }}
      />
    </div>
  );
}
