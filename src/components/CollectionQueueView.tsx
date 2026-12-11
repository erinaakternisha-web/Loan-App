import { useMemo, useState } from 'react';
import { Banknote, MessageSquarePlus, Receipt, Search } from 'lucide-react';
import { Borrower, Loan, LoanInstallment } from '../types/ledger';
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
} from '../utils/loanMath';
import { BorrowerTagText, InstallmentStatusLabel } from './StatusText';

type QueueFilter = 'urgent' | 'overdue' | 'today' | 'upcoming7' | 'all_unpaid';

interface CollectionQueueViewProps {
  borrowers: Borrower[];
  loans: Loan[];
  onOpenBorrowerDetail: (borrowerId: string) => void;
  onOpenPayment: (borrower: Borrower, loan: Loan, installment: LoanInstallment) => void;
  onOpenFollowUp: (borrower: Borrower, loanId?: string) => void;
  onOpenReceipt: (borrower: Borrower, loan: Loan) => void;
}

export function CollectionQueueView({
  borrowers,
  loans,
  onOpenBorrowerDetail,
  onOpenPayment,
  onOpenFollowUp,
  onOpenReceipt,
}: CollectionQueueViewProps) {
  const [filter, setFilter] = useState<QueueFilter | null>(null);
  const [query, setQuery] = useState('');
  const todayISO = getTodayISO();

  const borrowerMap = useMemo(
    () => new Map(borrowers.map((b) => [b.id, b])),
    [borrowers]
  );

  const allUnpaidInstallments = useMemo(() => {
    return loans
      .flatMap((loan) => {
        const borrower = borrowerMap.get(loan.borrowerId);
        if (!borrower) return [];
        return getEffectiveInstallments(loan, todayISO)
          .map((inst) => ({
            loan,
            borrower,
            inst,
            status: getInstallmentStatus(inst, todayISO),
          }))
          .filter((item) => item.status.remaining > 0);
      })
      .sort((a, b) => a.inst.dueDate.localeCompare(b.inst.dueDate));
  }, [loans, borrowerMap, todayISO]);

  const counts = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming7 = 0;
    for (const item of allUnpaidInstallments) {
      if (item.status.code === 'overdue') overdue += 1;
      else if (item.status.code === 'due_today') today += 1;
      if (item.status.daysUntilDue > 0 && item.status.daysUntilDue <= 7) {
        upcoming7 += 1;
      }
    }
    return {
      urgent: overdue + today,
      overdue,
      today,
      upcoming7,
      all_unpaid: allUnpaidInstallments.length,
    };
  }, [allUnpaidInstallments]);

  const effectiveFilter: QueueFilter =
    filter ?? (counts.urgent > 0 ? 'urgent' : 'all_unpaid');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allUnpaidInstallments.filter((item) => {
      if (effectiveFilter === 'urgent') {
        if (item.status.code !== 'overdue' && item.status.code !== 'due_today') return false;
      } else if (effectiveFilter === 'overdue') {
        if (item.status.code !== 'overdue') return false;
      } else if (effectiveFilter === 'today') {
        if (item.status.code !== 'due_today') return false;
      } else if (effectiveFilter === 'upcoming7') {
        if (item.status.daysUntilDue <= 0 || item.status.daysUntilDue > 7) return false;
      }

      if (!q) return true;
      return (
        item.borrower.fullName.toLowerCase().includes(q) ||
        item.borrower.phone.toLowerCase().includes(q) ||
        item.borrower.workplaceName.toLowerCase().includes(q) ||
        item.borrower.nidNumber.toLowerCase().includes(q)
      );
    });
  }, [allUnpaidInstallments, effectiveFilter, query]);

  const totalFilteredDue = filteredItems.reduce(
    (sum, item) => sum + item.status.remaining,
    0
  );

  const filterTabs: { id: QueueFilter; label: string; count: number }[] = [
    { id: 'urgent', label: 'আজ ও বকেয়া', count: counts.urgent },
    { id: 'overdue', label: 'শুধু মেয়াদোত্তীর্ণ', count: counts.overdue },
    { id: 'today', label: 'আজকের কিস্তি', count: counts.today },
    { id: 'upcoming7', label: 'আসন্ন ৭ দিন', count: counts.upcoming7 },
    { id: 'all_unpaid', label: 'সব চলমান লোন', count: counts.all_unpaid },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {filterTabs.map((tab) => {
            const active = effectiveFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({toBengaliDigits(tab.count)})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="নাম, মোবাইল বা কর্মস্থল খুঁজুন..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <span className="text-sm font-semibold text-slate-900">
            তালিকাভুক্ত কিস্তি: {toBengaliDigits(filteredItems.length)}টি
          </span>
          <span className="text-sm font-semibold text-slate-900 tabular-nums">
            মোট আদায়যোগ্য বকেয়া: <span className="text-emerald-700">{formatTaka(totalFilteredDue)}</span>
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              এই ফিল্টারে কোনো বকেয়া কিস্তি পাওয়া যায়নি।
            </p>
            <p className="mt-1 text-xs text-slate-500">
              অন্যান্য চলমান কিস্তি দেখতে উপরের "সব চলমান কিস্তি" ট্যাব নির্বাচন করুন।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">গ্রাহক</th>
                  <th className="px-4 py-3">প্যাকেজ ও সপ্তাহ</th>
                  <th className="px-4 py-3">নির্ধারিত তারিখ</th>
                  <th className="px-4 py-3 text-right">মোট কিস্তি</th>
                  <th className="px-4 py-3 text-right">জমা</th>
                  <th className="px-4 py-3 text-right">বকেয়া</th>
                  <th className="px-4 py-3">অবস্থা</th>
                  <th className="px-5 py-3 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map(({ loan, borrower, inst, status }) => (
                  <tr
                    key={`${loan.id}_${inst.weekNumber}`}
                    className="hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {borrower.profilePhoto ? (
                          <img
                            src={borrower.profilePhoto}
                            alt={borrower.fullName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                            {borrower.fullName.slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenBorrowerDetail(borrower.id)}
                            className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline text-left"
                          >
                            {borrower.fullName}
                          </button>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{toBengaliDigits(borrower.phone)}</span>
                            <span>·</span>
                            <BorrowerTagText tag={borrower.tag} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900 tabular-nums">
                        {formatTaka(loan.principal)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {WEEK_LABELS[inst.weekNumber]}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="text-slate-800">{formatBengaliDate(inst.dueDate)}</div>
                      {status.daysOverdue > 0 ? (
                        <div className="text-xs font-medium text-red-700">
                          {toBengaliDigits(status.daysOverdue)} দিন পার হয়েছে
                        </div>
                      ) : status.daysUntilDue > 0 ? (
                        <div className="text-xs text-slate-500">
                          {toBengaliDigits(status.daysUntilDue)} দিন বাকি
                        </div>
                      ) : (
                        <div className="text-xs font-medium text-amber-700">আজই তারিখ</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-700 tabular-nums">
                      {formatTaka(inst.totalDue)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-emerald-700 tabular-nums">
                      {formatTaka(inst.paidAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                      {formatTaka(status.remaining)}
                    </td>
                    <td className="px-4 py-3.5">
                      <InstallmentStatusLabel code={status.code} label={status.label} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(borrower, loan)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          title="পাওনা রশিদ দেখুন"
                        >
                          <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                          <span>রশিদ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFollowUp(borrower, loan.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          <span>তাগাদা নোট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPayment(borrower, loan, inst)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>পরিশোধ / জমা নিন</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
