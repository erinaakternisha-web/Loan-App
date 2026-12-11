import { useMemo, useState } from 'react';
import { Edit3, Eye, Plus, Search, UserPlus } from 'lucide-react';
import { Borrower, BorrowerTag, Loan } from '../types/ledger';
import { formatTaka, getTodayISO, toBengaliDigits } from '../utils/bengali';
import { getLoanSummary } from '../utils/loanMath';
import { BorrowerTagText } from './StatusText';

type TagFilter = 'সবাই' | BorrowerTag;

interface BorrowersViewProps {
  borrowers: Borrower[];
  loans: Loan[];
  onAddBorrower: () => void;
  onEditBorrower: (borrower: Borrower) => void;
  onOpenBorrowerDetail: (borrowerId: string) => void;
  onNewLoanForBorrower: (borrowerId: string) => void;
}

export function BorrowersView({
  borrowers,
  loans,
  onAddBorrower,
  onEditBorrower,
  onOpenBorrowerDetail,
  onNewLoanForBorrower,
}: BorrowersViewProps) {
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<TagFilter>('সবাই');
  const todayISO = getTodayISO();

  const borrowerStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { activeLoans: number; remainingDue: number; hasOverdue: boolean }
    >();
    for (const loan of loans) {
      const summary = getLoanSummary(loan, todayISO);
      const prev = map.get(loan.borrowerId) ?? {
        activeLoans: 0,
        remainingDue: 0,
        hasOverdue: false,
      };
      if (!summary.isSettled) {
        prev.activeLoans += 1;
        prev.remainingDue += summary.remainingDue;
      }
      if (summary.hasOverdue) prev.hasOverdue = true;
      map.set(loan.borrowerId, prev);
    }
    return map;
  }, [loans, todayISO]);

  const filteredBorrowers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return borrowers.filter((b) => {
      if (tagFilter !== 'সবাই' && b.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        b.fullName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.nidNumber.toLowerCase().includes(q) ||
        b.workplaceName.toLowerCase().includes(q) ||
        b.bankName.toLowerCase().includes(q) ||
        b.chequeNumber.toLowerCase().includes(q)
      );
    });
  }, [borrowers, tagFilter, query]);

  const tagTabs: TagFilter[] = [
    'সবাই',
    'সময়মতো দেয়',
    'দেরি করে',
    'কড়া তাগাদা প্রয়োজন',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {tagTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTagFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tagFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="নাম, NID, মোবাইল বা ব্যাংক খুঁজুন..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onAddBorrower}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>নতুন গ্রাহক</span>
          </button>
        </div>
      </div>

      {filteredBorrowers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            কোনো গ্রাহক পাওয়া যায়নি।
          </p>
          <p className="mt-1 text-xs text-slate-500">
            নতুন গ্রাহক প্রোফাইল তৈরি করতে নিচের বাটনে ক্লিক করুন।
          </p>
          <button
            type="button"
            onClick={onAddBorrower}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
          >
            <UserPlus className="w-4 h-4" />
            <span>নতুন গ্রাহক যোগ করুন</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-5 py-3">গ্রাহক</th>
                <th className="px-4 py-3">অভিভাবক ও কর্মস্থল</th>
                <th className="px-4 py-3">NID ও ব্যাংক তথ্য</th>
                <th className="px-4 py-3 text-right">চলমান বকেয়া</th>
                <th className="px-5 py-3 text-right">কার্যক্রম</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBorrowers.map((b) => {
                const st = borrowerStatsMap.get(b.id) ?? {
                  activeLoans: 0,
                  remainingDue: 0,
                  hasOverdue: false,
                };
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {b.profilePhoto ? (
                          <img
                            src={b.profilePhoto}
                            alt={b.fullName}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                            {b.fullName.slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenBorrowerDetail(b.id)}
                            className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline text-left"
                          >
                            {b.fullName}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{toBengaliDigits(b.phone || '—')}</span>
                            <span>·</span>
                            <BorrowerTagText tag={b.tag} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="text-slate-800">{b.guardianName || '—'}</div>
                      <div className="text-slate-500">
                        {b.workplaceName || 'কর্মস্থল উল্লেখ নেই'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-mono text-slate-800">
                        NID: {toBengaliDigits(b.nidNumber || '—')}
                      </div>
                      <div className="text-slate-500">
                        {b.bankName || 'ব্যাংক তথ্য নেই'}
                        {b.chequeNumber ? ` · চেক ${toBengaliDigits(b.chequeNumber)}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {st.activeLoans > 0 ? (
                        <div>
                          <div
                            className={`font-bold ${
                              st.hasOverdue ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {formatTaka(st.remainingDue)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {toBengaliDigits(st.activeLoans)}টি চলমান লোন
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">চলমান লোন নেই</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenBorrowerDetail(b.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>বিস্তারিত</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBorrower(b)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>সম্পাদনা</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNewLoanForBorrower(b.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>লোন</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
