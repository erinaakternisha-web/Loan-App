import React, { useEffect, useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Check,
  Calendar,
  PhoneCall,
  UserCheck,
  MessageSquare,
} from 'lucide-react';
import {
  Borrower,
  FollowUpType,
  Loan,
  LoanInstallment,
  LoanPackageAmount,
} from '../types/ledger';
import {
  WEEK_LABELS,
  formatBengaliDate,
  formatTaka,
  getTodayISO,
  parseNumericInput,
  toBengaliDigits,
} from '../utils/bengali';
import {
  LOAN_PACKAGES,
  TENURE_OPTIONS,
  calculateLoanTerms,
  generateInstallments,
  getPackagePayoffChart,
  splitPaymentPortions,
} from '../utils/loanMath';
import {
  LoanRepaymentMode,
  TenureWeeks,
} from '../types/ledger';
import { addDaysISO } from '../utils/bengali';

import {
  getElapsedWeekNumber,
} from '../utils/loanMath';

interface PaymentModalProps {
  isOpen: boolean;
  borrower: Borrower | null;
  loan: Loan | null;
  installment: LoanInstallment | null;
  onClose: () => void;
  onSubmit: (payload: {
    loanId: string;
    weekNumber: TenureWeeks;
    amount: number;
    date: string;
    note: string;
    allocationMode?: 'proportional' | 'profit_first';
  }) => void;
  onSettleByWeek: (payload: {
    loanId: string;
    targetWeek: TenureWeeks;
    date: string;
    note: string;
  }) => void;
}

export function PaymentModal({
  isOpen,
  borrower,
  loan,
  installment,
  onClose,
  onSubmit,
  onSettleByWeek,
}: PaymentModalProps) {
  const remaining = installment
    ? Math.max(0, installment.totalDue - installment.paidAmount)
    : 0;

  const [mode, setMode] = useState<'by_week' | 'partial'>('by_week');
  const [allocationMode, setAllocationMode] = useState<'proportional' | 'profit_first'>('proportional');
  const [selectedWeek, setSelectedWeek] = useState<TenureWeeks>(1);
  const [amountInput, setAmountInput] = useState(String(remaining));
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && loan && installment) {
      const today = getTodayISO();
      const rem = Math.max(0, installment.totalDue - installment.paidAmount);
      const elapsed = getElapsedWeekNumber(loan.startDate, today);
      const isMultiInstallment = loan.installments.length > 1;
      setMode(isMultiInstallment ? 'partial' : 'by_week');
      setAllocationMode(installment.principalPortion === 0 ? 'profit_first' : 'proportional');
      setSelectedWeek(elapsed);
      setAmountInput(String(rem));
      setDate(today);
      setNote('');
      setError('');
    }
  }, [isOpen, loan, installment]);

  if (!isOpen || !borrower || !loan || !installment) return null;

  const todayISO = getTodayISO();
  const elapsedWeek = getElapsedWeekNumber(loan.startDate, todayISO);
  const payoffChart = getPackagePayoffChart(loan.principal);
  const alreadyPaidTotal = loan.installments.reduce((s, i) => s + i.paidAmount, 0);
  const selectedWeekTerms = calculateLoanTerms(loan.principal, selectedWeek);
  const dueForSelectedWeek = Math.max(0, selectedWeekTerms.totalPayable - alreadyPaidTotal);
  const weeklyProfit = Math.round(loan.principal * 0.2);

  const parsedAmount = Math.round(parseNumericInput(amountInput));
  const clampedApplied = Math.min(remaining, Math.max(0, parsedAmount));
  let deltaPrincipal = 0;
  let deltaProfit = 0;

  if (allocationMode === 'profit_first') {
    const remainingProfit = Math.max(0, installment.profitPortion - installment.paidProfit);
    deltaProfit = Math.min(clampedApplied, remainingProfit);
    deltaPrincipal = Math.min(
      Math.max(0, installment.principalPortion - installment.paidPrincipal),
      clampedApplied - deltaProfit
    );
  } else {
    const newTotalPaid = Math.min(
      installment.totalDue,
      installment.paidAmount + Math.max(0, parsedAmount)
    );
    const afterSplit = splitPaymentPortions(
      newTotalPaid,
      installment.principalPortion,
      installment.profitPortion
    );
    deltaPrincipal = Math.max(0, afterSplit.paidPrincipal - installment.paidPrincipal);
    deltaProfit = Math.max(0, afterSplit.paidProfit - installment.paidProfit);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'by_week') {
      onSettleByWeek({
        loanId: loan.id,
        targetWeek: selectedWeek,
        date,
        note,
      });
      onClose();
      return;
    }

    if (parsedAmount <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    if (parsedAmount > remaining) {
      setError(`সর্বোচ্চ ${formatTaka(remaining)} পর্যন্ত জমা নেওয়া যাবে।`);
      return;
    }
    onSubmit({
      loanId: loan.id,
      weekNumber: installment.weekNumber,
      amount: parsedAmount,
      date,
      note,
      allocationMode,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="লোন পরিশোধ ও টাকা জমা নিন"
    >
      <div className="my-6 w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              লোন / ধার পরিশোধ করুন
            </h3>
            <p className="text-xs text-slate-500">
              {borrower.fullName} · মূলধন {formatTaka(loan.principal)} · শুরু:{' '}
              {formatBengaliDate(loan.startDate)}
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('by_week');
                setError('');
              }}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                mode === 'by_week'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সম্পূর্ণ পরিশোধ (সাপ্তাহিক হিসাব)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('partial');
                setError('');
              }}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                mode === 'partial'
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              শুধু লাভ / কিস্তি জমা নিন
            </button>
          </div>

          {mode === 'by_week' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  কোন সপ্তাহের হিসাবে লোন পরিশোধ করবেন তা নির্বাচন করুন:
                </span>
                <span className="font-semibold text-emerald-700">
                  বর্তমান সময়: {WEEK_LABELS[elapsedWeek]}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {payoffChart.map((row) => {
                  const active = selectedWeek === row.tenureWeeks;
                  const isCurrent = elapsedWeek === row.tenureWeeks;
                  const netDue = Math.max(0, row.totalPayable - alreadyPaidTotal);
                  return (
                    <button
                      key={row.tenureWeeks}
                      type="button"
                      onClick={() => setSelectedWeek(row.tenureWeeks)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                        <span>{WEEK_LABELS[row.tenureWeeks]}</span>
                        <span className="text-emerald-700 tabular-nums">
                          +{toBengaliDigits(row.totalProfitPercent)}% লাভ
                        </span>
                      </div>
                      <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                        {formatTaka(row.totalPayable)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {alreadyPaidTotal > 0
                          ? `ইতিমধ্যে জমা ${formatTaka(alreadyPaidTotal)} · দিতে হবে ${formatTaka(netDue)}`
                          : isCurrent
                          ? 'চলতি সপ্তাহের হার'
                          : `তারিখ: ${formatBengaliDate(addDaysISO(loan.startDate, row.tenureWeeks * 7))}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-slate-800 space-y-1">
                <div className="flex justify-between">
                  <span>নির্বাচিত হিসাব ({WEEK_LABELS[selectedWeek]}):</span>
                  <span className="font-bold tabular-nums">
                    {formatTaka(selectedWeekTerms.totalPayable)}
                  </span>
                </div>
                {alreadyPaidTotal > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>ইতিমধ্যে জমা হয়েছে:</span>
                    <span className="font-semibold tabular-nums">
                      -{formatTaka(alreadyPaidTotal)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-emerald-200 pt-1 text-sm font-bold text-emerald-900">
                  <span>এখন পরিশোধযোগ্য:</span>
                  <span className="tabular-nums">{formatTaka(dueForSelectedWeek)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-3 text-center">
                <div>
                  <p className="text-xs text-slate-500">নির্ধারিত পাওনা</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {formatTaka(installment.totalDue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">ইতিমধ্যে জমা</p>
                  <p className="mt-0.5 text-sm font-semibold text-emerald-700 tabular-nums">
                    {formatTaka(installment.paidAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">বকেয়া বাকি</p>
                  <p className="mt-0.5 text-sm font-semibold text-red-700 tabular-nums">
                    {formatTaka(remaining)}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-slate-700">
                    জমার পরিমাণ (৳)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {weeklyProfit <= remaining && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmountInput(String(weeklyProfit));
                          setAllocationMode('profit_first');
                          if (!note) setNote('১ সপ্তাহের লাভ জমা');
                          setError('');
                        }}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        শুধু ১ সপ্তাহের লাভ ({formatTaka(weeklyProfit)})
                      </button>
                    )}
                    {weeklyProfit * 2 <= remaining && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmountInput(String(weeklyProfit * 2));
                          setAllocationMode('profit_first');
                          if (!note) setNote('২ সপ্তাহের লাভ জমা');
                          setError('');
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        ২ সপ্তাহের লাভ ({formatTaka(weeklyProfit * 2)})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput(String(remaining));
                        setAllocationMode(
                          installment.principalPortion === 0 ? 'profit_first' : 'proportional'
                        );
                        setError('');
                      }}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      পুরো বকেয়া ({formatTaka(remaining)})
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setError('');
                  }}
                  placeholder="টাকার পরিমাণ লিখুন"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />

                {installment.principalPortion > 0 && installment.profitPortion > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">জমার ধরন:</span>
                    <button
                      type="button"
                      onClick={() => setAllocationMode('profit_first')}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        allocationMode === 'profit_first'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      আগে লাভ থেকে কাটুন (আসল ঠিক থাকবে)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllocationMode('proportional')}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        allocationMode === 'proportional'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      আসল ও লাভ অনুপাতে
                    </button>
                  </div>
                )}

                {parsedAmount > 0 && parsedAmount <= remaining && (
                  <p className="mt-2 text-xs text-slate-600 tabular-nums">
                    হিসাব বিভাজন: মূলধন {formatTaka(deltaPrincipal)} · লাভ{' '}
                    {formatTaka(deltaProfit)}
                    {parsedAmount < remaining
                      ? ` · অবশিষ্ট বকেয়া ${formatTaka(remaining - parsedAmount)}`
                      : ' · সম্পূর্ণ পরিশোধ হবে'}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                পরিশোধের তারিখ
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                মন্তব্য (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="নগদ / বিকাশ / নগদ আদায়"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <Check className="w-4 h-4" />
              <span>
                {mode === 'by_week'
                  ? `${WEEK_LABELS[selectedWeek]} হিসাবে পরিশোধ নিশ্চিত করুন`
                  : 'আংশিক/কিস্তি জমা নিশ্চিত করুন'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface FollowUpModalProps {
  isOpen: boolean;
  borrower: Borrower | null;
  loanId?: string;
  onClose: () => void;
  onSubmit: (payload: {
    borrowerId: string;
    loanId?: string;
    type: FollowUpType;
    date: string;
    note: string;
    promisedDate?: string;
  }) => void;
}

export function FollowUpModal({
  isOpen,
  borrower,
  loanId,
  onClose,
  onSubmit,
}: FollowUpModalProps) {
  const [type, setType] = useState<FollowUpType>('ফোন কল');
  const [date, setDate] = useState(getTodayISO());
  const [promisedDate, setPromisedDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setType('ফোন কল');
      setDate(getTodayISO());
      setPromisedDate('');
      setNote('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen || !borrower) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setError('তাগাদার সংক্ষিপ্ত বিবরণ বা নোট লিখুন।');
      return;
    }
    onSubmit({
      borrowerId: borrower.id,
      loanId,
      type,
      date,
      note: note.trim(),
      promisedDate: promisedDate || undefined,
    });
    onClose();
  };

  const types: { value: FollowUpType; icon: React.ReactNode }[] = [
    { value: 'ফোন কল', icon: <PhoneCall className="w-3.5 h-3.5" /> },
    { value: 'সরাসরি সাক্ষাৎ', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { value: 'বার্তা / মেসেজ', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="তাগাদা নোট যোগ করুন"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">তাগাদা নোট যোগ করুন</h3>
            <p className="text-xs text-slate-500">
              {borrower.fullName} · {toBengaliDigits(borrower.phone)}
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              যোগাযোগের মাধ্যম
            </label>
            <div className="grid grid-cols-3 gap-2">
              {types.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setType(item.value)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    type === item.value
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {item.icon}
                  <span>{item.value}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                যোগাযোগের তারিখ
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                প্রতিশ্রুত তারিখ (ঐচ্ছিক)
              </label>
              <input
                type="date"
                value={promisedDate}
                onChange={(e) => setPromisedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              তাগাদার নোট
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setError('');
              }}
              placeholder="গ্রাহকের সাথে কী কথা হয়েছে বা কবে টাকা দেবেন তা লিখুন..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              নোট সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NewLoanModalProps {
  isOpen: boolean;
  borrowers: Borrower[];
  preselectedBorrowerId?: string;
  onClose: () => void;
  onCreateLoan: (payload: {
    borrowerId: string;
    principal: LoanPackageAmount;
    tenureWeeks: TenureWeeks;
    repaymentMode: LoanRepaymentMode;
    startDate: string;
    notes: string;
  }) => void;
}

export function NewLoanModal({
  isOpen,
  borrowers,
  preselectedBorrowerId,
  onClose,
  onCreateLoan,
}: NewLoanModalProps) {
  const [borrowerId, setBorrowerId] = useState(preselectedBorrowerId || '');
  const [principal, setPrincipal] = useState<LoanPackageAmount>(1000);
  const [tenureWeeks, setTenureWeeks] = useState<TenureWeeks>(2);
  const [repaymentMode, setRepaymentMode] = useState<LoanRepaymentMode>('end_of_term');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBorrowerId(preselectedBorrowerId || borrowers[0]?.id || '');
      setPrincipal(1000);
      setTenureWeeks(2);
      setRepaymentMode('end_of_term');
      setStartDate(getTodayISO());
      setNotes('');
      setError('');
    }
  }, [isOpen, preselectedBorrowerId, borrowers]);

  if (!isOpen) return null;

  const terms = calculateLoanTerms(principal, tenureWeeks);
  const payoffChart = getPackagePayoffChart(principal);
  const previewInstallments = generateInstallments(
    principal,
    startDate,
    tenureWeeks,
    repaymentMode
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowerId) {
      setError('অনুগ্রহ করে একজন গ্রাহক নির্বাচন করুন।');
      return;
    }
    onCreateLoan({
      borrowerId,
      principal,
      tenureWeeks,
      repaymentMode,
      startDate,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="নতুন লোন প্রদান করুন"
    >
      <div className="my-6 w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">নতুন লোন প্রদান করুন</h3>
            <p className="text-xs text-slate-500">
              সাপ্তাহিক ২০% হারে লাভ · ১ থেকে সর্বোচ্চ ৪ সপ্তাহ মেয়াদ নির্ধারণ করুন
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

        <form onSubmit={handleSubmit} className="max-h-[82vh] overflow-y-auto space-y-5 p-6">
          {borrowers.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              লোন দেওয়ার আগে অনুগ্রহ করে কমপক্ষে একজন গ্রাহক যোগ করুন।
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    গ্রাহক নির্বাচন করুন
                  </label>
                  <select
                    value={borrowerId}
                    onChange={(e) => {
                      setBorrowerId(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {borrowers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.fullName} ({toBengaliDigits(b.phone)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    লোন প্রদানের তারিখ
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  ১. লোনের পরিমাণ বেছে নিন
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {LOAN_PACKAGES.map((pkg) => {
                    const active = principal === pkg;
                    return (
                      <button
                        key={pkg}
                        type="button"
                        onClick={() => setPrincipal(pkg)}
                        className={`rounded-lg border px-3 py-2.5 text-center transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-base tabular-nums">{formatTaka(pkg)}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          সাপ্তাহিক +{formatTaka(pkg * 0.2)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  ২. পরিশোধের সময়কাল / মেয়াদ নির্বাচন করুন (সর্বোচ্চ ৪ সপ্তাহ)
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {payoffChart.map((row) => {
                    const active = tenureWeeks === row.tenureWeeks;
                    const dueDate = addDaysISO(startDate, row.tenureWeeks * 7);
                    return (
                      <button
                        key={row.tenureWeeks}
                        type="button"
                        onClick={() => setTenureWeeks(row.tenureWeeks)}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{WEEK_LABELS[row.tenureWeeks]}</span>
                          <span className="text-emerald-700 tabular-nums">
                            +{toBengaliDigits(row.totalProfitPercent)}% লাভ
                          </span>
                        </div>
                        <div className="mt-1 text-base font-bold tabular-nums text-slate-900">
                          {formatTaka(row.totalPayable)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          তারিখ: {formatBengaliDate(dueDate)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-col gap-2 mb-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    পরিশোধের ধরন
                  </span>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
                    <button
                      type="button"
                      onClick={() => setRepaymentMode('end_of_term')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        repaymentMode === 'end_of_term'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      মেয়াদ শেষে এককালীন ({formatTaka(terms.totalPayable)})
                    </button>
                    {tenureWeeks > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setRepaymentMode('weekly_profit_then_principal')}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            repaymentMode === 'weekly_profit_then_principal'
                              ? 'bg-white text-emerald-800 shadow-sm font-semibold'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          সাপ্তাহিক শুধু লাভ + শেষে আসল
                        </button>
                        <button
                          type="button"
                          onClick={() => setRepaymentMode('weekly_installments')}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            repaymentMode === 'weekly_installments'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          সমান কিস্তি ({toBengaliDigits(tenureWeeks)} কিস্তি)
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">নির্ধারিত সময়</th>
                        <th className="px-3 py-2 font-medium">পরিশোধের তারিখ</th>
                        <th className="px-3 py-2 text-right font-medium">মূলধন</th>
                        <th className="px-3 py-2 text-right font-medium">
                          লাভ ({toBengaliDigits(terms.totalProfitPercent)}%)
                        </th>
                        <th className="px-3 py-2 text-right font-medium">মোট পরিশোধযোগ্য</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewInstallments.map((inst) => (
                        <tr key={inst.weekNumber}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {WEEK_LABELS[inst.weekNumber]}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {formatBengaliDate(inst.dueDate)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right text-slate-700 tabular-nums">
                            {formatTaka(inst.principalPortion)}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-700 tabular-nums">
                            {formatTaka(inst.profitPortion)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-emerald-800 tabular-nums">
                            {formatTaka(inst.totalDue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  বিঃদ্রঃ যেকোনো সময় গ্রাহক আংশিক টাকা জমা দিলে ("আংশিক পরিশোধ") স্বয়ংক্রিয়ভাবে বাকি বকেয়া হিসাব থাকবে।
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  লোনের বিবরণ / নোট (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="যেমন: পারিবারিক প্রয়োজন বা দোকানের মালামাল বাবদ"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </>
          )}

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              বাতিল
            </button>
            {borrowers.length > 0 && (
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                লোন অনুমোদন ও সংরক্ষণ করুন
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

interface ImageZoomModalProps {
  image: { title: string; src: string } | null;
  onClose: () => void;
}

export function ImageZoomModal({ image, onClose }: ImageZoomModalProps) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [image]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={image.title}
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-white">
        <h3 className="text-base font-medium">{image.title}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
            title="ছোট করুন"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="min-w-14 text-center text-xs font-medium tabular-nums text-slate-300">
            {toBengaliDigits(Math.round(zoom * 100))}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
            title="বড় করুন"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
            title="রিসেট করুন"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        <img
          src={image.src}
          alt={image.title}
          referrerPolicy="no-referrer"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className="max-h-full max-w-full rounded-lg transition-transform duration-150 object-contain"
        />
      </div>
    </div>
  );
}
