import { useState } from 'react';
import {
  Banknote,
  Building2,
  CalendarClock,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  MessageSquarePlus,
  Phone,
  Plus,
  Receipt,
  Trash2,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  Borrower,
  FollowUpLog,
  Loan,
  LoanInstallment,
} from '../types/ledger';
import {
  WEEK_LABELS,
  formatBengaliDate,
  formatTaka,
  getTodayISO,
  toBengaliDigits,
} from '../utils/bengali';
import {
  getEffectiveInstallments,
  getInstallmentStatus,
  getLoanSummary,
  getPackagePayoffChart,
} from '../utils/loanMath';
import { BorrowerTagText, InstallmentStatusLabel } from './StatusText';

interface BorrowerDetailModalProps {
  borrower: Borrower | null;
  loans: Loan[];
  followUps: FollowUpLog[];
  onClose: () => void;
  onEditBorrower: (borrower: Borrower) => void;
  onDeleteBorrower: (borrowerId: string) => void;
  onNewLoanForBorrower: (borrowerId: string) => void;
  onOpenPayment: (borrower: Borrower, loan: Loan, installment: LoanInstallment) => void;
  onOpenFollowUp: (borrower: Borrower, loanId?: string) => void;
  onOpenReceipt: (borrower: Borrower, loan: Loan) => void;
  onZoomImage: (title: string, src: string) => void;
}

export function BorrowerDetailModal({
  borrower,
  loans,
  followUps,
  onClose,
  onEditBorrower,
  onDeleteBorrower,
  onNewLoanForBorrower,
  onOpenPayment,
  onOpenFollowUp,
  onOpenReceipt,
  onZoomImage,
}: BorrowerDetailModalProps) {
  const [showPin, setShowPin] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!borrower) return null;

  const todayISO = getTodayISO();
  const borrowerLoans = [...loans]
    .filter((l) => l.borrowerId === borrower.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const borrowerFollowUps = [...followUps]
    .filter((f) => f.borrowerId === borrower.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const docImages = [
    { label: 'NID সামনের ছবি', src: borrower.nidFrontImage },
    { label: 'NID পেছনের ছবি', src: borrower.nidBackImage },
    { label: 'স্যালারি চেকের ছবি', src: borrower.chequeImage },
    { label: 'গ্রাহকের স্বাক্ষর', src: borrower.signatureImage },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${borrower.fullName} — বিস্তারিত প্রোফাইল`}
    >
      <div className="my-4 flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {borrower.profilePhoto ? (
              <button
                type="button"
                onClick={() => onZoomImage(`${borrower.fullName} — প্রোফাইল ছবি`, borrower.profilePhoto!)}
                className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-600"
                title="বড় করে দেখুন"
              >
                <img
                  src={borrower.profilePhoto}
                  alt={borrower.fullName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                />
              </button>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base font-bold text-slate-700">
                {borrower.fullName.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 truncate">
                  {borrower.fullName}
                </h2>
                <span className="text-slate-300">·</span>
                <BorrowerTagText tag={borrower.tag} />
              </div>
              <p className="text-xs text-slate-500">
                মোবাইল: {toBengaliDigits(borrower.phone || '—')} · কর্মস্থল:{' '}
                {borrower.workplaceName || 'উল্লেখ নেই'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNewLoanForBorrower(borrower.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন লোন দিন</span>
            </button>
            <button
              type="button"
              onClick={() => onEditBorrower(borrower)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>সম্পাদনা</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <User className="w-4 h-4 text-slate-500" />
                <span>ব্যক্তিগত ও যোগাযোগের তথ্য</span>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">নিজস্ব মোবাইল</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {toBengaliDigits(borrower.phone || '—')}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">পিতা / স্বামী-স্ত্রী</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {borrower.guardianName || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">অভিভাবকের মোবাইল</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {toBengaliDigits(borrower.guardianPhone || '—')}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">কর্মস্থল</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {borrower.workplaceName || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">কর্মস্থলের মোবাইল</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {toBengaliDigits(borrower.workplacePhone || '—')}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <dt className="text-slate-500">ব্যক্তিগত PIN (রেফারেন্স)</dt>
                  <dd className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                    <span>
                      {borrower.personalPin
                        ? showPin
                          ? toBengaliDigits(borrower.personalPin)
                          : '••••'
                        : '—'}
                    </span>
                    {borrower.personalPin && (
                      <button
                        type="button"
                        onClick={() => setShowPin((s) => !s)}
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-100"
                        title={showPin ? 'লুকান' : 'দেখুন'}
                      >
                        {showPin ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </dd>
                </div>
              </dl>
              {borrower.notes && (
                <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">নোট: </span>
                  {borrower.notes}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 space-y-4 rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CreditCard className="w-4 h-4 text-slate-500" />
                <span>NID, স্যালারি ব্যাংক ও চেকের নিরাপত্তা তথ্য</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">NID নাম্বার</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {toBengaliDigits(borrower.nidNumber || '—')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">চেক নম্বর</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {toBengaliDigits(borrower.chequeNumber || '—')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">ব্যাংক ও শাখা</span>
                  <span className="font-medium text-slate-900 text-right">
                    {borrower.bankName || '—'}
                    {borrower.bankBranch ? ` (${borrower.bankBranch})` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">স্যালারি অ্যাকাউন্ট নং</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {toBengaliDigits(borrower.bankAccountNumber || '—')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
                {docImages.map((doc) => (
                  <div key={doc.label} className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-600">{doc.label}</div>
                    {doc.src ? (
                      <button
                        type="button"
                        onClick={() => onZoomImage(`${borrower.fullName} — ${doc.label}`, doc.src!)}
                        className="group relative block w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        <img
                          src={doc.src}
                          alt={doc.label}
                          referrerPolicy="no-referrer"
                          className={`h-28 w-full transition-transform duration-150 group-hover:scale-105 ${
                            doc.label === 'গ্রাহকের স্বাক্ষর'
                              ? 'bg-white object-contain p-2'
                              : 'object-cover'
                          }`}
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-slate-900/35 opacity-0 transition-opacity group-hover:opacity-100">
                          <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-900">
                            <ZoomIn className="w-3.5 h-3.5" />
                            <span>জুম করে দেখুন</span>
                          </span>
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                        ছবি সংযুক্ত নেই
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-500" />
                <h3 className="text-base font-semibold text-slate-900">
                  চলমান ও পূর্ববর্তী লোন ({toBengaliDigits(borrowerLoans.length)}টি)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNewLoanForBorrower(borrower.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>এই গ্রাহককে নতুন লোন দিন</span>
              </button>
            </div>

            {borrowerLoans.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                এই গ্রাহকের নামে এখনও কোনো লোন রেকর্ড নেই।
              </div>
            ) : (
              <div className="space-y-4">
                {borrowerLoans.map((loan) => {
                  const summary = getLoanSummary(loan, todayISO);
                  return (
                    <div
                      key={loan.id}
                      className="rounded-xl border border-slate-200 overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            মূলধন: {formatTaka(loan.principal)}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-medium text-slate-700">
                            মেয়াদ: {toBengaliDigits(summary.effectiveTenureWeeks)} সপ্তাহ ({toBengaliDigits(summary.effectiveTenureWeeks * 20)}% লাভ)
                            {summary.isRolledOver ? ' (বর্ধিত)' : ''}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">
                            শুরু: {formatBengaliDate(loan.startDate)}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-semibold ${
                              summary.isSettled
                                ? 'text-emerald-700'
                                : summary.hasOverdue
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {summary.isSettled
                              ? 'সম্পূর্ণ পরিশোধিত'
                              : summary.hasOverdue
                              ? `বকেয়া আছে (${toBengaliDigits(summary.overdueCount)}টি)`
                              : 'চলমান লোন'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="text-xs text-slate-600 tabular-nums">
                            {summary.isSettled ? 'চূড়ান্ত পরিশোধিত (ধার): ' : 'চলমান ধার / পাওনা: '}
                            <strong className="text-slate-900">
                              {formatTaka(summary.isSettled ? summary.totalPaid : summary.totalPayable)}
                            </strong>{' '}
                            · জমা:{' '}
                            <strong className="text-emerald-700">
                              {formatTaka(summary.totalPaid)}
                            </strong>{' '}
                            · অবশিষ্ট:{' '}
                            <strong className="text-slate-900">
                              {formatTaka(summary.remainingDue)}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(borrower, loan)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                            <span>রশিদ</span>
                          </button>
                          {summary.nextDueInstallment && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPayment(borrower, loan, summary.nextDueInstallment!)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>পরিশোধ / জমা নিন</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {!summary.isSettled && (
                        <div className="border-b border-slate-100 bg-emerald-50/40 px-5 py-2 text-[11px] text-slate-700 tabular-nums">
                          <span className="font-semibold text-slate-800">সাপ্তাহিক হিসাব অনুযায়ী পরিশোধ হার: </span>
                          {getPackagePayoffChart(loan.principal).map((c, idx) => (
                            <span key={c.tenureWeeks}>
                              {idx > 0 ? ' · ' : ''}
                              <span
                                className={
                                  summary.effectiveTenureWeeks === c.tenureWeeks
                                    ? 'font-bold text-emerald-800'
                                    : ''
                                }
                              >
                                {WEEK_LABELS[c.tenureWeeks]}: {formatTaka(c.totalPayable)}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-white text-slate-500">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">নির্ধারিত সপ্তাহ</th>
                              <th className="px-4 py-2.5 font-medium">পরিশোধের তারিখ</th>
                              <th className="px-4 py-2.5 text-right font-medium">মূলধন</th>
                              <th className="px-4 py-2.5 text-right font-medium">লাভ ({toBengaliDigits(summary.effectiveTenureWeeks * 20)}%)</th>
                              <th className="px-4 py-2.5 text-right font-medium">মোট পাওনা</th>
                              <th className="px-4 py-2.5 text-right font-medium">জমা</th>
                              <th className="px-4 py-2.5 text-right font-medium">বকেয়া</th>
                              <th className="px-4 py-2.5 font-medium">অবস্থা</th>
                              <th className="px-4 py-2.5 text-right font-medium">কার্যক্রম</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {getEffectiveInstallments(loan, todayISO).map((inst) => {
                              const st = getInstallmentStatus(inst, todayISO);
                              return (
                                <tr key={inst.weekNumber} className="hover:bg-slate-50/70">
                                  <td className="px-4 py-2.5 font-medium text-slate-900">
                                    {WEEK_LABELS[inst.weekNumber]}
                                  </td>
                                  <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                                    {formatBengaliDate(inst.dueDate)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                                    {formatTaka(inst.principalPortion)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                                    {formatTaka(inst.profitPortion)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-medium text-slate-900 tabular-nums">
                                    {formatTaka(inst.totalDue)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-medium text-emerald-700 tabular-nums">
                                    {formatTaka(inst.paidAmount)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                                    {formatTaka(st.remaining)}
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <InstallmentStatusLabel
                                      code={st.code}
                                      label={st.label}
                                    />
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    {st.remaining > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => onOpenPayment(borrower, loan, inst)}
                                          className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                                        >
                                          <Banknote className="w-3 h-3" />
                                          <span>পরিশোধ / জমা</span>
                                        </button>
                                    ) : (
                                      <span className="text-[11px] text-slate-400">সম্পন্ন</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {loan.installments.some((i) => i.payments.length > 0) && (
                        <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-2.5 text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">জমার ইতিহাস: </span>
                          {loan.installments
                            .flatMap((i) =>
                              i.payments.map((p) => ({
                                ...p,
                                weekNumber: i.weekNumber,
                              }))
                            )
                            .map((p, idx) => (
                              <span key={p.id}>
                                {idx > 0 ? ' · ' : ''}
                                {WEEK_LABELS[p.weekNumber]} ({formatBengaliDate(p.date)}:{' '}
                                {formatTaka(p.amount)}
                                {p.note ? ` — ${p.note}` : ''})
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-500" />
                <h3 className="text-base font-semibold text-slate-900">
                  তাগাদার ইতিহাস ({toBengaliDigits(borrowerFollowUps.length)}টি)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenFollowUp(borrower, borrowerLoans[0]?.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>তাগাদা নোট যোগ করুন</span>
              </button>
            </div>

            {borrowerFollowUps.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-5 text-center text-xs text-slate-500">
                এই গ্রাহকের জন্য এখনও কোনো তাগাদা নোট লেখা হয়নি।
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {borrowerFollowUps.map((log) => (
                  <div key={log.id} className="px-5 py-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">{log.type}</span>
                      <span className="text-slate-500">{formatBengaliDate(log.date)}</span>
                    </div>
                    <p className="mt-1 text-slate-700 leading-relaxed">{log.note}</p>
                    {log.promisedDate && (
                      <p className="mt-1 inline-flex items-center gap-1 font-medium text-amber-700">
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>প্রতিশ্রুত তারিখ: {formatBengaliDate(log.promisedDate)}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Building2 className="w-4 h-4" />
              <span>গ্রাহক যুক্ত: {formatBengaliDate(borrower.createdAt.slice(0, 10))}</span>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>গ্রাহকের প্রোফাইল মুছুন</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-red-700">
                  গ্রাহক ও তার সব লোন মুছে ফেলা হবে — নিশ্চিত?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBorrower(borrower.id);
                    onClose();
                  }}
                  className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
                >
                  হ্যাঁ, মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  না
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
