import { useMemo, useState } from 'react';
import {
  Banknote,
  Calculator,
  ChevronDown,
  ChevronUp,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { Borrower, Loan, LoanInstallment } from '../types/ledger';
import {
  WEEK_LABELS,
  formatBengaliDate,
  formatTaka,
  getTodayISO,
  toBengaliDigits,
} from '../utils/bengali';
import {
  LOAN_PACKAGES,
  getEffectiveInstallments,
  getInstallmentStatus,
  getLoanSummary,
  getPackagePayoffChart,
} from '../utils/loanMath';
import { InstallmentStatusLabel } from './StatusText';

type LoanFilter = 'all' | 'active' | 'overdue' | 'settled';

interface LoansViewProps {
  borrowers: Borrower[];
  loans: Loan[];
  onNewLoan: () => void;
  onDeleteLoan: (loanId: string) => void;
  onOpenBorrowerDetail: (borrowerId: string) => void;
  onOpenPayment: (borrower: Borrower, loan: Loan, installment: LoanInstallment) => void;
  onOpenReceipt: (borrower: Borrower, loan: Loan) => void;
}

export function LoansView({
  borrowers,
  loans,
  onNewLoan,
  onDeleteLoan,
  onOpenBorrowerDetail,
  onOpenPayment,
  onOpenReceipt,
}: LoansViewProps) {
  const [filter, setFilter] = useState<LoanFilter>('all');
  const [query, setQuery] = useState('');
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showRateChart, setShowRateChart] = useState(false);
  const todayISO = getTodayISO();

  const borrowerMap = useMemo(
    () => new Map(borrowers.map((b) => [b.id, b])),
    [borrowers]
  );

  const enrichedLoans = useMemo(() => {
    return [...loans]
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map((loan) => ({
        loan,
        borrower: borrowerMap.get(loan.borrowerId),
        summary: getLoanSummary(loan, todayISO),
      }));
  }, [loans, borrowerMap, todayISO]);

  const filteredLoans = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedLoans.filter(({ loan, borrower, summary }) => {
      if (filter === 'active' && summary.isSettled) return false;
      if (filter === 'overdue' && !summary.hasOverdue) return false;
      if (filter === 'settled' && !summary.isSettled) return false;
      if (!q) return true;
      return (
        (borrower?.fullName.toLowerCase().includes(q) ?? false) ||
        (borrower?.phone.toLowerCase().includes(q) ?? false) ||
        String(loan.principal).includes(q)
      );
    });
  }, [enrichedLoans, filter, query]);

  const filterTabs: { id: LoanFilter; label: string }[] = [
    { id: 'all', label: 'সব লোন' },
    { id: 'active', label: 'চলমান লোন' },
    { id: 'overdue', label: 'মেয়াদোত্তীর্ণ' },
    { id: 'settled', label: 'পরিশোধিত' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="গ্রাহকের নাম বা টাকার পরিমাণ..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowRateChart((s) => !s)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-700" />
            <span>২০% লাভ চার্ট</span>
          </button>
          <button
            type="button"
            onClick={onNewLoan}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন লোন দিন</span>
          </button>
        </div>
      </div>

      {showRateChart && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-900">
              লোন/ধারের পরিমাণ ও সাপ্তাহিক ২০% হারে পরিপূর্ণ পরিশোধ চার্ট
            </h3>
            <p className="text-xs text-slate-500">
              গ্রাহক যে কয় সপ্তাহের মেয়াদে লোন নেবেন, সেই সপ্তাহ অনুযায়ী মোট পরিশোধযোগ্য টাকা নির্ধারিত হয় (সর্বোচ্চ ৪ সপ্তাহ)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-white text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">লোন / ধারের পরিমাণ</th>
                  <th className="px-4 py-2.5 text-right font-semibold">১ম সপ্তাহ (২০% লাভ)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">২য় সপ্তাহ (৪০% লাভ)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">৩য় সপ্তাহ (৬০% লাভ)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">৪র্থ সপ্তাহ (৮০% লাভ)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {LOAN_PACKAGES.map((pkg) => {
                  const chart = getPackagePayoffChart(pkg);
                  return (
                    <tr key={pkg} className="hover:bg-slate-50/70">
                      <td className="px-5 py-2.5 font-bold text-slate-900 tabular-nums">
                        {formatTaka(pkg)}
                      </td>
                      {chart.map((c) => (
                        <td
                          key={c.tenureWeeks}
                          className="px-4 py-2.5 text-right font-semibold text-emerald-800 tabular-nums"
                        >
                          {formatTaka(c.totalPayable)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredLoans.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            এই তালিকায় কোনো লোন পাওয়া যায়নি।
          </p>
          <button
            type="button"
            onClick={onNewLoan}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন লোন তৈরি করুন</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLoans.map(({ loan, borrower, summary }) => {
            const expanded = expandedLoanId === loan.id;
            return (
              <div
                key={loan.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <button
                        type="button"
                        onClick={() => borrower && onOpenBorrowerDetail(borrower.id)}
                        className="text-base font-semibold text-slate-900 hover:text-emerald-700 hover:underline"
                      >
                        {borrower?.fullName || 'অজানা গ্রাহক'}
                      </button>
                      <span className="text-slate-300">·</span>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatTaka(loan.principal)}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          summary.isSettled
                            ? 'text-emerald-700'
                            : summary.hasOverdue
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {summary.isSettled
                          ? 'পরিশোধিত'
                          : summary.hasOverdue
                          ? `মেয়াদোত্তীর্ণ (${toBengaliDigits(summary.overdueCount)} কিস্তি)`
                          : 'চলমান'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      চলমান মেয়াদ: {toBengaliDigits(summary.effectiveTenureWeeks)} সপ্তাহ ({toBengaliDigits(summary.effectiveTenureWeeks * 20)}% লাভ)
                      {summary.isRolledOver ? ' (পূর্বের সপ্তাহে পরিশোধ না হওয়ায় বর্ধিত)' : ''} · শুরু: {formatBengaliDate(loan.startDate)} ·{' '}
                      {summary.isSettled ? 'চূড়ান্ত ধার / পরিশোধিত:' : 'চলমান ধার / মোট পাওনা:'}{' '}
                      <span className="font-semibold text-slate-900">
                        {formatTaka(summary.isSettled ? summary.totalPaid : summary.totalPayable)}
                      </span>{' '}
                      · আদায়:{' '}
                      <span className="text-emerald-700 font-medium">
                        {formatTaka(summary.totalPaid)}
                      </span>{' '}
                      · বকেয়া:{' '}
                      <span className="text-slate-900 font-semibold">
                        {formatTaka(summary.remainingDue)}
                      </span>
                    </div>
                    {!summary.isSettled && (
                      <div className="text-[11px] text-slate-600 tabular-nums">
                        সাপ্তাহিক পরিশোধ হার:{' '}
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
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {borrower && summary.nextDueInstallment && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPayment(borrower, loan, summary.nextDueInstallment!)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>পরিশোধ / জমা নিন</span>
                      </button>
                    )}

                    {borrower && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(borrower, loan)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                        <span>রশিদ</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLoanId(expanded ? null : loan.id)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>পরিশোধ সূচী ({toBengaliDigits(summary.effectiveTenureWeeks)} সপ্তাহ)</span>
                      {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-slate-200">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-5 py-2.5 font-medium">নির্ধারিত সপ্তাহ</th>
                            <th className="px-4 py-2.5 font-medium">পরিশোধের তারিখ</th>
                            <th className="px-4 py-2.5 text-right font-medium">মূলধন</th>
                            <th className="px-4 py-2.5 text-right font-medium">লাভ ({toBengaliDigits(summary.effectiveTenureWeeks * 20)}%)</th>
                            <th className="px-4 py-2.5 text-right font-medium">মোট পাওনা</th>
                            <th className="px-4 py-2.5 text-right font-medium">জমা</th>
                            <th className="px-4 py-2.5 text-right font-medium">বকেয়া</th>
                            <th className="px-4 py-2.5 font-medium">অবস্থা</th>
                            <th className="px-5 py-2.5 text-right font-medium">কার্যক্রম</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {getEffectiveInstallments(loan, todayISO).map((inst) => {
                            const st = getInstallmentStatus(inst, todayISO);
                            return (
                              <tr key={inst.weekNumber} className="hover:bg-slate-50/70">
                                <td className="px-5 py-2.5 font-medium text-slate-900">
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
                                <td className="px-5 py-2.5 text-right">
                                  {st.remaining > 0 && borrower ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPayment(borrower, loan, inst)}
                                      className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                                    >
                                      জমা নিন
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">
                                      সম্পন্ন
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-xs">
                      <span className="text-slate-500">
                        {loan.notes ? `নোট: ${loan.notes}` : 'কোনো অতিরিক্ত নোট নেই'}
                      </span>
                      {confirmDeleteId === loan.id ? (
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-red-700">লোনটি মুছে ফেলবেন?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteLoan(loan.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-red-600 px-2.5 py-1 text-white hover:bg-red-700"
                          >
                            হ্যাঁ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-300 px-2 py-1 text-slate-600 hover:bg-white"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(loan.id)}
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>লোন মুছুন</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
