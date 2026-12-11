import {
  ArrowRight,
  Banknote,
  CalendarClock,
  MessageSquarePlus,
  Plus,
  Receipt,
  Sparkles,
  UserPlus,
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
  formatBengaliNumber,
  formatTaka,
  getTodayISO,
  toBengaliDigits,
} from '../utils/bengali';
import {
  computeDashboardStats,
  getEffectiveInstallments,
  getInstallmentStatus,
} from '../utils/loanMath';
import { BorrowerTagText, InstallmentStatusLabel } from './StatusText';

interface DashboardViewProps {
  borrowers: Borrower[];
  loans: Loan[];
  followUps: FollowUpLog[];
  onLoadSampleData: () => void;
  onAddBorrower: () => void;
  onNewLoan: () => void;
  onOpenQueue: () => void;
  onOpenBorrowerDetail: (borrowerId: string) => void;
  onOpenPayment: (borrower: Borrower, loan: Loan, installment: LoanInstallment) => void;
  onOpenFollowUp: (borrower: Borrower, loanId?: string) => void;
  onOpenReceipt: (borrower: Borrower, loan: Loan) => void;
}

export function DashboardView({
  borrowers,
  loans,
  followUps,
  onLoadSampleData,
  onAddBorrower,
  onNewLoan,
  onOpenQueue,
  onOpenBorrowerDetail,
  onOpenPayment,
  onOpenFollowUp,
  onOpenReceipt,
}: DashboardViewProps) {
  const todayISO = getTodayISO();
  const stats = computeDashboardStats(loans, todayISO);
  const borrowerMap = new Map(borrowers.map((b) => [b.id, b]));

  const allActiveItems = loans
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

  const urgentItems = allActiveItems.filter(
    (item) => item.status.code === 'overdue' || item.status.code === 'due_today'
  );

  const displayItems = urgentItems.length > 0 ? urgentItems : allActiveItems;
  const showingAllFallback = urgentItems.length === 0 && allActiveItems.length > 0;

  const recentFollowUps = [...followUps]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  if (borrowers.length === 0 && loans.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center">
        <div className="mx-auto max-w-lg space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">
            আপনার ব্যক্তিগত লোন ও সাপ্তাহিক আদায় খাতায় স্বাগতম
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            এখানে আপনি গ্রাহকের NID, ব্যাংক ও চেকের নিরাপত্তা তথ্য সংরক্ষণ করতে পারবেন এবং
            সাপ্তাহিক ২০% লাভে ১ থেকে সর্বোচ্চ ৪ সপ্তাহ মেয়াদী লোনের হিসাব স্বয়ংক্রিয়ভাবে পরিচালনা করতে পারবেন।
            শুরু করতে নিচের যেকোনো একটি অপশন বেছে নিন:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onAddBorrower}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <UserPlus className="w-4 h-4" />
              <span>নতুন গ্রাহক যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span>নমুনা ডেটা লোড করুন</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">মোট প্রদত্ত মূলধন (চলমান)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatTaka(stats.activePrincipal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            মোট বিতরণ: {formatTaka(stats.totalDisbursedPrincipal)} · {formatBengaliNumber(stats.activeLoansCount)}টি চলমান লোন
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">মোট প্রত্যাশিত লাভাংশ</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatTaka(stats.expectedProfit)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            সর্বমোট লাভ হিসাব: {formatTaka(stats.totalExpectedProfit)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">মোট আদায়কৃত টাকা</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatTaka(stats.totalCollected)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            আসল {formatTaka(stats.collectedPrincipal)} · লাভ {formatTaka(stats.collectedProfit)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">আজকের ও আসন্ন পাওনা</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {formatTaka(stats.dueTodayAndUpcoming)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            শুধু আজকের: {formatTaka(stats.dueTodayOnly)} (আগামী ৭ দিনসহ)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">মেয়াদোত্তীর্ণ লোন সংখ্যা</p>
          <p className="mt-2 text-2xl font-bold text-red-700 tabular-nums">
            {formatBengaliNumber(stats.overdueLoansCount)}টি
          </p>
          <p className="mt-1.5 text-xs text-red-700/80 tabular-nums">
            মোট বকেয়া: {formatTaka(stats.overdueAmount)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {showingAllFallback
                  ? 'চলমান লোন ও পরিশোধ তালিকা'
                  : 'আজকের ও মেয়াদোত্তীর্ণ আদায় তালিকা'}
              </h2>
              <p className="text-xs text-slate-500">
                সাপ্তাহিক হিসাব অনুযায়ী পরিশোধ করতে বা আংশিক জমা নিতে "পরিশোধ করুন" চাপুন
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQueue}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
            >
              <span>সম্পূর্ণ আদায় তালিকা</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {displayItems.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                কোনো চলমান বা বকেয়া লোন নেই।
              </p>
              <p className="mt-1 text-xs text-slate-500">
                নতুন লোন প্রদান করতে নিচের বাটনে ক্লিক করুন।
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={onNewLoan}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন লোন দিন</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenQueue}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  আদায় তালিকা দেখুন
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {displayItems.slice(0, 8).map(({ loan, borrower, inst, status }) => (
                <div
                  key={`${loan.id}_${inst.weekNumber}`}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {borrower.profilePhoto ? (
                      <img
                        src={borrower.profilePhoto}
                        alt={borrower.fullName}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                        {borrower.fullName.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenBorrowerDetail(borrower.id)}
                          className="text-sm font-semibold text-slate-900 hover:text-emerald-700 hover:underline truncate"
                        >
                          {borrower.fullName}
                        </button>
                        <span className="text-slate-300">·</span>
                        <BorrowerTagText tag={borrower.tag} />
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span>মূলধন {formatTaka(loan.principal)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{WEEK_LABELS[inst.weekNumber]}</span>
                        <span aria-hidden="true">·</span>
                        <span>তারিখ: {formatBengaliDate(inst.dueDate)}</span>
                        {status.daysOverdue > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-red-700">
                              {toBengaliDigits(status.daysOverdue)} দিন পার হয়েছে
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-1">
                        <InstallmentStatusLabel code={status.code} label={status.label} />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-500">চলমান ধার / পাওনা</p>
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {formatTaka(status.remaining)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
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
                        title="তাগাদা নোট যোগ করুন"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>তাগাদা</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPayment(borrower, loan, inst)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>পরিশোধ করুন</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              সাম্প্রতিক তাগাদা ও প্রতিশ্রুতি
            </h2>
            <p className="text-xs text-slate-500">
              সর্বশেষ কল, সাক্ষাৎ ও টাকা দেওয়ার প্রতিশ্রুত তারিখ
            </p>
          </div>

          {recentFollowUps.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              এখনও কোনো তাগাদা লগ যোগ করা হয়নি।
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentFollowUps.map((log) => {
                const borrower = borrowerMap.get(log.borrowerId);
                return (
                  <div key={log.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => borrower && onOpenBorrowerDetail(borrower.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-emerald-700 hover:underline truncate"
                      >
                        {borrower?.fullName || 'অজানা গ্রাহক'}
                      </button>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {formatBengaliDate(log.date)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-600">{log.type}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{log.note}</p>
                    {log.promisedDate && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>প্রতিশ্রুত তারিখ: {formatBengaliDate(log.promisedDate)}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
