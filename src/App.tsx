import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  Shield,
  Sparkles,
  Upload,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  applyPaymentToLoan,
  computeDashboardStats,
  generateInstallments,
  getLoanSummary,
  settleLoanByWeek,
} from './utils/loanMath';
import {
  AppTab,
  Borrower,
  FollowUpLog,
  FollowUpType,
  Loan,
  LoanInstallment,
  LoanPackageAmount,
  LoanRepaymentMode,
  OwnerSettings,
  TenureWeeks,
} from './types/ledger';
import {
  WEEK_LABELS,
  formatBengaliDate,
  getTodayISO,
  toBengaliDigits,
} from './utils/bengali';
import { createSampleDataset } from './utils/sampleData';
import {
  buildBackupPayload,
  loadLedgerState,
  saveBorrowers,
  saveFollowUps,
  saveLoans,
  saveSettings,
  validateBackupPayload,
} from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { CollectionQueueView } from './components/CollectionQueueView';
import { BorrowersView } from './components/BorrowersView';
import { LoansView } from './components/LoansView';
import { BackupSettingsView } from './components/BackupSettingsView';
import { BorrowerFormModal } from './components/BorrowerFormModal';
import { BorrowerDetailModal } from './components/BorrowerDetailModal';
import {
  FollowUpModal,
  ImageZoomModal,
  NewLoanModal,
  PaymentModal,
} from './components/Modals';
import {
  ReceiptData,
  ReceiptModal,
  buildReceiptNumber,
} from './components/ReceiptModal';
import { PinLockScreen } from './components/PinLockScreen';

export default function App() {
  const initialState = useMemo(() => loadLedgerState(), []);

  const [borrowers, setBorrowers] = useState<Borrower[]>(initialState.borrowers);
  const [loans, setLoans] = useState<Loan[]>(initialState.loans);
  const [followUps, setFollowUps] = useState<FollowUpLog[]>(initialState.followUps);
  const [settings, setSettings] = useState<OwnerSettings>(initialState.settings);
  const [isLocked, setIsLocked] = useState<boolean>(initialState.settings.lockOnStartup);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [borrowerFormOpen, setBorrowerFormOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);
  const [detailBorrowerId, setDetailBorrowerId] = useState<string | null>(null);

  const [newLoanModalOpen, setNewLoanModalOpen] = useState(false);
  const [preselectedBorrowerId, setPreselectedBorrowerId] = useState<string | undefined>();

  const [paymentTarget, setPaymentTarget] = useState<{
    borrower: Borrower;
    loan: Loan;
    installment: LoanInstallment;
  } | null>(null);

  const [followUpTarget, setFollowUpTarget] = useState<{
    borrower: Borrower;
    loanId?: string;
  } | null>(null);

  const [zoomImage, setZoomImage] = useState<{ title: string; src: string } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const updateBorrowers = (next: Borrower[]) => {
    setBorrowers(next);
    if (!saveBorrowers(next)) {
      notify('স্টোরেজ পূর্ণ হয়ে গেছে। অনুগ্রহ করে ব্যাকআপ নিয়ে পুরনো তথ্য সরান।', 'error');
    }
  };

  const updateLoans = (next: Loan[]) => {
    setLoans(next);
    if (!saveLoans(next)) {
      notify('লোন সংরক্ষণে সমস্যা হয়েছে।', 'error');
    }
  };

  const updateFollowUps = (next: FollowUpLog[]) => {
    setFollowUps(next);
    saveFollowUps(next);
  };

  const updateSettings = (next: OwnerSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleSaveBorrower = (
    data: Omit<Borrower, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      const next = borrowers.map((b) =>
        b.id === existingId ? { ...b, ...data, updatedAt: now } : b
      );
      updateBorrowers(next);
      notify('গ্রাহকের তথ্য আপডেট করা হয়েছে।');
    } else {
      const created: Borrower = {
        ...data,
        id: `brw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      updateBorrowers([created, ...borrowers]);
      notify('নতুন গ্রাহক সফলভাবে যুক্ত হয়েছে।');
    }
  };

  const handleDeleteBorrower = (borrowerId: string) => {
    updateBorrowers(borrowers.filter((b) => b.id !== borrowerId));
    updateLoans(loans.filter((l) => l.borrowerId !== borrowerId));
    updateFollowUps(followUps.filter((f) => f.borrowerId !== borrowerId));
    notify('গ্রাহক ও সংশ্লিষ্ট লোন মুছে ফেলা হয়েছে।');
  };

  const handleCreateLoan = (payload: {
    borrowerId: string;
    principal: LoanPackageAmount;
    tenureWeeks: 1 | 2 | 3 | 4;
    repaymentMode: LoanRepaymentMode;
    startDate: string;
    notes: string;
  }) => {
    const newLoan: Loan = {
      id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      borrowerId: payload.borrowerId,
      principal: payload.principal,
      weeklyProfitRate: 0.2,
      tenureWeeks: payload.tenureWeeks,
      repaymentMode: payload.repaymentMode,
      startDate: payload.startDate,
      installments: generateInstallments(
        payload.principal,
        payload.startDate,
        payload.tenureWeeks,
        payload.repaymentMode
      ),
      notes: payload.notes,
      createdAt: new Date().toISOString(),
    };
    updateLoans([newLoan, ...loans]);
    notify(`${toBengaliDigits(payload.tenureWeeks)} সপ্তাহের নতুন লোন সফলভাবে চালু হয়েছে।`);

    const borrower = borrowers.find((b) => b.id === payload.borrowerId);
    if (borrower) {
      setActiveReceipt({
        receiptNumber: buildReceiptNumber(newLoan.id, 'due'),
        generatedDate: payload.startDate,
        borrower,
        loan: newLoan,
        kind: 'due',
      });
    }
  };

  const handleDeleteLoan = (loanId: string) => {
    updateLoans(loans.filter((l) => l.id !== loanId));
    notify('লোন রেকর্ড মুছে ফেলা হয়েছে।');
  };

  const handleRecordPayment = (payload: {
    loanId: string;
    weekNumber: TenureWeeks;
    amount: number;
    date: string;
    note: string;
    allocationMode?: 'proportional' | 'profit_first';
  }) => {
    let updatedLoan: Loan | null = null;
    const nextLoans = loans.map((l) => {
      if (l.id !== payload.loanId) return l;
      updatedLoan = applyPaymentToLoan(
        l,
        payload.weekNumber,
        payload.amount,
        payload.date,
        payload.note,
        getTodayISO(),
        payload.allocationMode ?? 'proportional'
      );
      return updatedLoan;
    });
    updateLoans(nextLoans);
    notify('টাকা সফলভাবে জমা হয়েছে ও রশিদ তৈরি হয়েছে।');

    if (updatedLoan) {
      const targetLoan: Loan = updatedLoan;
      const borrower = borrowers.find((b) => b.id === targetLoan.borrowerId);
      if (borrower) {
        setActiveReceipt({
          receiptNumber: buildReceiptNumber(targetLoan.id, 'paid'),
          generatedDate: payload.date,
          borrower,
          loan: targetLoan,
          kind: 'paid',
          paidNowAmount: payload.amount,
          paymentNote: payload.note,
        });
      }
    }
  };

  const handleSettleLoanByWeek = (payload: {
    loanId: string;
    targetWeek: TenureWeeks;
    date: string;
    note: string;
  }) => {
    let updatedLoan: Loan | null = null;
    let paidDelta = 0;
    const nextLoans = loans.map((l) => {
      if (l.id !== payload.loanId) return l;
      const beforePaid = l.installments.reduce((s, i) => s + i.paidAmount, 0);
      updatedLoan = settleLoanByWeek(l, payload.targetWeek, payload.date, payload.note);
      const afterPaid = updatedLoan.installments.reduce((s, i) => s + i.paidAmount, 0);
      paidDelta = Math.max(0, afterPaid - beforePaid);
      return updatedLoan;
    });
    updateLoans(nextLoans);
    notify(`${WEEK_LABELS[payload.targetWeek]}ের হিসাবে লোন পরিশোধ ও রশিদ তৈরি হয়েছে।`);

    if (updatedLoan) {
      const targetLoan: Loan = updatedLoan;
      const borrower = borrowers.find((b) => b.id === targetLoan.borrowerId);
      if (borrower) {
        setActiveReceipt({
          receiptNumber: buildReceiptNumber(targetLoan.id, 'paid'),
          generatedDate: payload.date,
          borrower,
          loan: targetLoan,
          kind: 'paid',
          paidNowAmount: paidDelta,
          paymentNote: payload.note,
        });
      }
    }
  };

  const handleOpenReceipt = (borrower: Borrower, loan: Loan) => {
    const summary = getLoanSummary(loan, getTodayISO());
    const kind: 'paid' | 'due' = summary.isSettled ? 'paid' : 'due';
    setActiveReceipt({
      receiptNumber: buildReceiptNumber(loan.id, kind),
      generatedDate: getTodayISO(),
      borrower,
      loan,
      kind,
    });
  };

  const handleAddFollowUp = (payload: {
    borrowerId: string;
    loanId?: string;
    type: FollowUpType;
    date: string;
    note: string;
    promisedDate?: string;
  }) => {
    const entry: FollowUpLog = {
      id: `flw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    updateFollowUps([entry, ...followUps]);
    notify('তাগাদা নোট সংরক্ষণ করা হয়েছে।');
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload(borrowers, loans, followUps, settings);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `talikhata-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('ব্যাকআপ (JSON) ফাইল ডাউনলোড হয়েছে।');
  };

  const handleImportBackupFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateBackupPayload(parsed);
      updateBorrowers(valid.borrowers);
      updateLoans(valid.loans);
      updateFollowUps(valid.followUps);
      if (valid.settings) {
        updateSettings({ ...settings, ...valid.settings });
      }
      notify('ব্যাকআপ থেকে সকল তথ্য সফলভাবে রিস্টোর হয়েছে।');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'ব্যাকআপ ফাইল পড়া সম্ভব হয়নি।',
        'error'
      );
    }
  };

  const handleLoadSampleData = () => {
    const sample = createSampleDataset();
    updateBorrowers(sample.borrowers);
    updateLoans(sample.loans);
    updateFollowUps(sample.followUps);
    notify('নমুনা ডেটা লোড করা হয়েছে।');
  };

  const handleClearAllData = () => {
    updateBorrowers([]);
    updateLoans([]);
    updateFollowUps([]);
    notify('সকল তথ্য মুছে ফেলা হয়েছে।');
  };

  const todayISO = getTodayISO();
  const stats = computeDashboardStats(loans, todayISO);
  const detailBorrower =
    borrowers.find((b) => b.id === detailBorrowerId) ?? null;

  const navItems: {
    id: AppTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'dashboard',
      label: 'ড্যাশবোর্ড',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'queue',
      label: 'আদায় তালিকা',
      icon: <CalendarCheck2 className="w-4 h-4" />,
      count: stats.overdueLoansCount,
    },
    {
      id: 'borrowers',
      label: 'গ্রাহক তালিকা',
      icon: <Users className="w-4 h-4" />,
      count: borrowers.length,
    },
    {
      id: 'loans',
      label: 'লোন খাতা',
      icon: <FileSpreadsheet className="w-4 h-4" />,
      count: stats.activeLoansCount,
    },
    {
      id: 'backup',
      label: 'ব্যাকআপ ও পিন লক',
      icon: <Shield className="w-4 h-4" />,
    },
  ];

  const pageTitles: Record<AppTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'ড্যাশবোর্ড সারসংক্ষেপ',
      subtitle: 'চলমান মূলধন, প্রত্যাশিত লাভ এবং আজকের আদায়ের অবস্থান',
    },
    queue: {
      title: 'সাপ্তাহিক আদায় তালিকা',
      subtitle: 'আজকের ও মেয়াদোত্তীর্ণ কিস্তি আদায় ও তাগাদা ব্যবস্থাপনা',
    },
    borrowers: {
      title: 'গ্রাহক প্রোফাইল ও নিরাপত্তা নথি',
      subtitle: 'গ্রাহকের NID, স্যালারি ব্যাংক ও চেকের তথ্য সংরক্ষণ',
    },
    loans: {
      title: 'লোন ও সাপ্তাহিক আদায় খাতা',
      subtitle: '১–৪ সপ্তাহ মেয়াদী লোন, ২০% হারে লাভ ও পরিশোধের হিসাব',
    },
    backup: {
      title: 'ডেটা ব্যাকআপ ও নিরাপত্তা',
      subtitle: 'JSON ব্যাকআপ রিস্টোর, নমুনা ডেটা এবং মালিকের পিন লক',
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {isLocked && (
        <PinLockScreen
          expectedPin={settings.pinCode}
          ownerName={settings.ownerName}
          onUnlock={() => setIsLocked(false)}
        />
      )}

      {/* Hidden quick restore input for sidebar shortcut */}
      <input
        ref={restoreInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImportBackupFile(file);
          e.target.value = '';
        }}
      />

      {/* Mobile Top Header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg border border-slate-200 p-2 text-slate-700"
            aria-label="মেনু খুলুন"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-lg font-bold text-slate-900">
            টালিখাতা
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsLocked(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>লক</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPreselectedBorrowerId(undefined);
              setNewLoanModalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন লোন</span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-base font-bold leading-tight text-slate-900">
                টালিখাতা
              </div>
              <div className="text-[11px] text-slate-500 truncate max-w-[140px]">
                {settings.ownerName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 lg:hidden"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`text-xs tabular-nums ${
                      item.id === 'queue'
                        ? 'font-bold text-red-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {toBengaliDigits(item.count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>ব্যাকআপ ডাউনলোড (JSON)</span>
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>ব্যাকআপ রিস্টোর করুন</span>
          </button>
          {borrowers.length === 0 && loans.length === 0 && (
            <button
              type="button"
              onClick={handleLoadSampleData}
              className="flex w-full items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>নমুনা ডেটা লোড করুন</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsLocked(true)}
            className="flex w-full items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>অ্যাপ লক করুন</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {pageTitles[activeTab].title}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {pageTitles[activeTab].subtitle} · আজ: {formatBengaliDate(todayISO, true)}
              </p>
            </div>

            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingBorrower(null);
                  setBorrowerFormOpen(true);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                + নতুন গ্রাহক
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreselectedBorrowerId(undefined);
                  setNewLoanModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন লোন দিন</span>
              </button>
            </div>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              borrowers={borrowers}
              loans={loans}
              followUps={followUps}
              onLoadSampleData={handleLoadSampleData}
              onAddBorrower={() => {
                setEditingBorrower(null);
                setBorrowerFormOpen(true);
              }}
              onNewLoan={() => {
                setPreselectedBorrowerId(undefined);
                setNewLoanModalOpen(true);
              }}
              onOpenQueue={() => setActiveTab('queue')}
              onOpenBorrowerDetail={(id) => setDetailBorrowerId(id)}
              onOpenPayment={(borrower, loan, installment) =>
                setPaymentTarget({ borrower, loan, installment })
              }
              onOpenFollowUp={(borrower, loanId) =>
                setFollowUpTarget({ borrower, loanId })
              }
              onOpenReceipt={handleOpenReceipt}
            />
          )}

          {activeTab === 'queue' && (
            <CollectionQueueView
              borrowers={borrowers}
              loans={loans}
              onOpenBorrowerDetail={(id) => setDetailBorrowerId(id)}
              onOpenPayment={(borrower, loan, installment) =>
                setPaymentTarget({ borrower, loan, installment })
              }
              onOpenFollowUp={(borrower, loanId) =>
                setFollowUpTarget({ borrower, loanId })
              }
              onOpenReceipt={handleOpenReceipt}
            />
          )}

          {activeTab === 'borrowers' && (
            <BorrowersView
              borrowers={borrowers}
              loans={loans}
              onAddBorrower={() => {
                setEditingBorrower(null);
                setBorrowerFormOpen(true);
              }}
              onEditBorrower={(b) => {
                setEditingBorrower(b);
                setBorrowerFormOpen(true);
              }}
              onOpenBorrowerDetail={(id) => setDetailBorrowerId(id)}
              onNewLoanForBorrower={(id) => {
                setPreselectedBorrowerId(id);
                setNewLoanModalOpen(true);
              }}
            />
          )}

          {activeTab === 'loans' && (
            <LoansView
              borrowers={borrowers}
              loans={loans}
              onNewLoan={() => {
                setPreselectedBorrowerId(undefined);
                setNewLoanModalOpen(true);
              }}
              onDeleteLoan={handleDeleteLoan}
              onOpenBorrowerDetail={(id) => setDetailBorrowerId(id)}
              onOpenPayment={(borrower, loan, installment) =>
                setPaymentTarget({ borrower, loan, installment })
              }
              onOpenReceipt={handleOpenReceipt}
            />
          )}

          {activeTab === 'backup' && (
            <BackupSettingsView
              settings={settings}
              borrowersCount={borrowers.length}
              loansCount={loans.length}
              followUpsCount={followUps.length}
              onExportBackup={handleExportBackup}
              onImportBackupFile={handleImportBackupFile}
              onLoadSampleData={handleLoadSampleData}
              onClearAllData={handleClearAllData}
              onUpdateSettings={updateSettings}
              onLockNow={() => setIsLocked(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <BorrowerFormModal
        isOpen={borrowerFormOpen}
        editingBorrower={editingBorrower}
        onClose={() => {
          setBorrowerFormOpen(false);
          setEditingBorrower(null);
        }}
        onSave={handleSaveBorrower}
      />

      <BorrowerDetailModal
        borrower={detailBorrower}
        loans={loans}
        followUps={followUps}
        onClose={() => setDetailBorrowerId(null)}
        onEditBorrower={(b) => {
          setEditingBorrower(b);
          setBorrowerFormOpen(true);
        }}
        onDeleteBorrower={handleDeleteBorrower}
        onNewLoanForBorrower={(id) => {
          setPreselectedBorrowerId(id);
          setNewLoanModalOpen(true);
        }}
        onOpenPayment={(borrower, loan, installment) =>
          setPaymentTarget({ borrower, loan, installment })
        }
        onOpenFollowUp={(borrower, loanId) =>
          setFollowUpTarget({ borrower, loanId })
        }
        onOpenReceipt={handleOpenReceipt}
        onZoomImage={(title, src) => setZoomImage({ title, src })}
      />

      <NewLoanModal
        isOpen={newLoanModalOpen}
        borrowers={borrowers}
        preselectedBorrowerId={preselectedBorrowerId}
        onClose={() => setNewLoanModalOpen(false)}
        onCreateLoan={handleCreateLoan}
      />

      <PaymentModal
        isOpen={Boolean(paymentTarget)}
        borrower={paymentTarget?.borrower ?? null}
        loan={paymentTarget?.loan ?? null}
        installment={paymentTarget?.installment ?? null}
        onClose={() => setPaymentTarget(null)}
        onSubmit={handleRecordPayment}
        onSettleByWeek={handleSettleLoanByWeek}
      />

      <FollowUpModal
        isOpen={Boolean(followUpTarget)}
        borrower={followUpTarget?.borrower ?? null}
        loanId={followUpTarget?.loanId}
        onClose={() => setFollowUpTarget(null)}
        onSubmit={handleAddFollowUp}
      />

      <ImageZoomModal
        image={zoomImage}
        onClose={() => setZoomImage(null)}
      />

      <ReceiptModal
        receipt={activeReceipt}
        ownerName={settings.ownerName}
        onClose={() => setActiveReceipt(null)}
        onNotify={(msg) => notify(msg)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[70] flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
