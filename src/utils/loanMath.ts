import {
  InstallmentPayment,
  Loan,
  LoanInstallment,
  LoanPackageAmount,
  LoanRepaymentMode,
  TenureWeeks,
} from '../types/ledger';
import { addDaysISO, daysBetweenISO } from './bengali';

export const LOAN_PACKAGES: LoanPackageAmount[] = [1000, 2000, 3000, 5000, 10000];
export const TENURE_OPTIONS: TenureWeeks[] = [1, 2, 3, 4];
export const WEEKLY_PROFIT_RATE = 0.2;
export const MAX_TENURE_WEEKS = 4;

export type InstallmentStatusCode =
  | 'paid'
  | 'overdue'
  | 'due_today'
  | 'partial'
  | 'upcoming';

export interface InstallmentStatusInfo {
  code: InstallmentStatusCode;
  label: string;
  remaining: number;
  daysOverdue: number;
  daysUntilDue: number;
}

export interface LoanTermCalculation {
  principal: LoanPackageAmount;
  tenureWeeks: TenureWeeks;
  weeklyProfit: number;
  totalProfitPercent: number;
  totalProfit: number;
  totalPayable: number;
}

export function calculateLoanTerms(
  principal: LoanPackageAmount,
  tenureWeeks: TenureWeeks
): LoanTermCalculation {
  const weeklyProfit = Math.round(principal * WEEKLY_PROFIT_RATE);
  const totalProfit = weeklyProfit * tenureWeeks;
  return {
    principal,
    tenureWeeks,
    weeklyProfit,
    totalProfitPercent: tenureWeeks * 20,
    totalProfit,
    totalPayable: principal + totalProfit,
  };
}

export function getPackagePayoffChart(
  principal: LoanPackageAmount
): LoanTermCalculation[] {
  return TENURE_OPTIONS.map((w) => calculateLoanTerms(principal, w));
}

export function splitPaymentPortions(
  paidAmount: number,
  principalPortion: number,
  profitPortion: number
): { paidPrincipal: number; paidProfit: number } {
  const totalDue = principalPortion + profitPortion;
  const clampedPaid = Math.max(0, Math.min(Math.round(paidAmount), totalDue));
  if (clampedPaid === 0) return { paidPrincipal: 0, paidProfit: 0 };
  if (clampedPaid === totalDue) {
    return { paidPrincipal: principalPortion, paidProfit: profitPortion };
  }
  const paidPrincipal = Math.min(
    principalPortion,
    Math.round((clampedPaid / totalDue) * principalPortion)
  );
  const paidProfit = Math.min(profitPortion, clampedPaid - paidPrincipal);
  const adjustedPrincipal = clampedPaid - paidProfit;
  return { paidPrincipal: adjustedPrincipal, paidProfit };
}

function distributeInteger(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const remainder = total - base * parts;
  return Array.from({ length: parts }, (_, idx) =>
    idx === parts - 1 ? base + remainder : base
  );
}

export function generateInstallments(
  principal: LoanPackageAmount,
  startDate: string,
  tenureWeeks: TenureWeeks = 4,
  repaymentMode: LoanRepaymentMode = 'end_of_term'
): LoanInstallment[] {
  const terms = calculateLoanTerms(principal, tenureWeeks);

  if (repaymentMode === 'end_of_term') {
    return [
      {
        weekNumber: tenureWeeks,
        dueDate: addDaysISO(startDate, tenureWeeks * 7),
        principalPortion: terms.principal,
        profitPortion: terms.totalProfit,
        totalDue: terms.totalPayable,
        paidAmount: 0,
        paidPrincipal: 0,
        paidProfit: 0,
        payments: [],
      },
    ];
  }

  if (repaymentMode === 'weekly_profit_then_principal') {
    return Array.from({ length: tenureWeeks }, (_, idx) => {
      const weekNumber = (idx + 1) as TenureWeeks;
      const isFinalWeek = weekNumber === tenureWeeks;
      const principalPortion = isFinalWeek ? terms.principal : 0;
      const profitPortion = terms.weeklyProfit;
      return {
        weekNumber,
        dueDate: addDaysISO(startDate, weekNumber * 7),
        principalPortion,
        profitPortion,
        totalDue: principalPortion + profitPortion,
        paidAmount: 0,
        paidPrincipal: 0,
        paidProfit: 0,
        payments: [],
      };
    });
  }

  const principalParts = distributeInteger(terms.principal, tenureWeeks);
  const profitParts = distributeInteger(terms.totalProfit, tenureWeeks);

  return Array.from({ length: tenureWeeks }, (_, idx) => {
    const weekNumber = (idx + 1) as TenureWeeks;
    const principalPortion = principalParts[idx];
    const profitPortion = profitParts[idx];
    return {
      weekNumber,
      dueDate: addDaysISO(startDate, weekNumber * 7),
      principalPortion,
      profitPortion,
      totalDue: principalPortion + profitPortion,
      paidAmount: 0,
      paidPrincipal: 0,
      paidProfit: 0,
      payments: [],
    };
  });
}

export function getInstallmentStatus(
  inst: LoanInstallment,
  todayISO: string
): InstallmentStatusInfo {
  const remaining = Math.max(0, inst.totalDue - inst.paidAmount);
  if (remaining === 0) {
    return {
      code: 'paid',
      label: 'পরিশোধিত',
      remaining: 0,
      daysOverdue: 0,
      daysUntilDue: 0,
    };
  }

  const diff = daysBetweenISO(todayISO, inst.dueDate);
  if (diff < 0) {
    return {
      code: 'overdue',
      label: 'মেয়াদোত্তীর্ণ / বকেয়া',
      remaining,
      daysOverdue: Math.abs(diff),
      daysUntilDue: 0,
    };
  }
  if (diff === 0) {
    return {
      code: 'due_today',
      label: inst.paidAmount > 0 ? 'আজকের কিস্তি (আংশিক)' : 'আজকের কিস্তি',
      remaining,
      daysOverdue: 0,
      daysUntilDue: 0,
    };
  }
  if (inst.paidAmount > 0) {
    return {
      code: 'partial',
      label: 'আংশিক পরিশোধ',
      remaining,
      daysOverdue: 0,
      daysUntilDue: diff,
    };
  }
  return {
    code: 'upcoming',
    label: 'অপেক্ষমাণ',
    remaining,
    daysOverdue: 0,
    daysUntilDue: diff,
  };
}

import { WEEK_LABELS, getTodayISO } from './bengali';

export function getElapsedWeekNumber(startDate: string, todayISO: string): TenureWeeks {
  const days = Math.max(0, daysBetweenISO(startDate, todayISO));
  if (days <= 7) return 1;
  if (days <= 14) return 2;
  if (days <= 21) return 3;
  return 4;
}

export function getEffectiveInstallments(
  loan: Loan,
  todayISO: string
): LoanInstallment[] {
  if (loan.repaymentMode === 'weekly_installments' || loan.installments.length !== 1) {
    return loan.installments;
  }

  const base = loan.installments[0];
  const alreadyPaid = base.paidAmount;
  if (alreadyPaid >= base.totalDue) {
    return loan.installments;
  }

  const elapsedWeek = getElapsedWeekNumber(loan.startDate, todayISO);
  const effectiveWeek = Math.min(
    MAX_TENURE_WEEKS,
    Math.max(loan.tenureWeeks, elapsedWeek)
  ) as TenureWeeks;

  if (effectiveWeek <= base.weekNumber) {
    return loan.installments;
  }

  const terms = calculateLoanTerms(loan.principal, effectiveWeek);
  const profitOnlySoFar = base.paidPrincipal === 0 && base.paidProfit > 0;
  const { paidPrincipal, paidProfit } = profitOnlySoFar
    ? {
        paidProfit: Math.min(terms.totalProfit, alreadyPaid),
        paidPrincipal: Math.max(0, alreadyPaid - terms.totalProfit),
      }
    : splitPaymentPortions(alreadyPaid, terms.principal, terms.totalProfit);

  return [
    {
      weekNumber: effectiveWeek,
      dueDate: addDaysISO(loan.startDate, effectiveWeek * 7),
      principalPortion: terms.principal,
      profitPortion: terms.totalProfit,
      totalDue: terms.totalPayable,
      paidAmount: alreadyPaid,
      paidPrincipal,
      paidProfit,
      payments: base.payments,
    },
  ];
}

export function applyPaymentToLoan(
  loan: Loan,
  weekNumber: TenureWeeks,
  amount: number,
  date: string,
  note: string,
  referenceDateISO: string = getTodayISO(),
  allocationMode: 'proportional' | 'profit_first' = 'proportional'
): Loan {
  const safeAmount = Math.max(0, Math.round(amount));
  if (safeAmount <= 0) return loan;

  const effectiveInstallments = getEffectiveInstallments(loan, referenceDateISO);
  const rolledOverWeek =
    effectiveInstallments.length === 1
      ? effectiveInstallments[0].weekNumber
      : loan.tenureWeeks;

  return {
    ...loan,
    tenureWeeks: Math.max(loan.tenureWeeks, rolledOverWeek) as TenureWeeks,
    installments: effectiveInstallments.map((inst) => {
      if (inst.weekNumber !== weekNumber && effectiveInstallments.length > 1) return inst;
      const remaining = Math.max(0, inst.totalDue - inst.paidAmount);
      const applied = Math.min(safeAmount, remaining);
      if (applied <= 0) return inst;

      const newPaidAmount = inst.paidAmount + applied;
      let paidPrincipal = inst.paidPrincipal;
      let paidProfit = inst.paidProfit;

      if (allocationMode === 'profit_first') {
        const remainingProfit = Math.max(0, inst.profitPortion - inst.paidProfit);
        const addProfit = Math.min(applied, remainingProfit);
        const addPrincipal = Math.min(
          Math.max(0, inst.principalPortion - inst.paidPrincipal),
          applied - addProfit
        );
        paidProfit = inst.paidProfit + addProfit;
        paidPrincipal = inst.paidPrincipal + addPrincipal;
      } else {
        const split = splitPaymentPortions(
          newPaidAmount,
          inst.principalPortion,
          inst.profitPortion
        );
        paidPrincipal = split.paidPrincipal;
        paidProfit = split.paidProfit;
      }

      const newPayment: InstallmentPayment = {
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        amount: applied,
        date,
        note: note.trim(),
        recordedAt: new Date().toISOString(),
      };

      return {
        ...inst,
        paidAmount: newPaidAmount,
        paidPrincipal,
        paidProfit,
        payments: [...inst.payments, newPayment],
      };
    }),
  };
}

export function settleLoanByWeek(
  loan: Loan,
  targetWeek: TenureWeeks,
  date: string,
  note: string
): Loan {
  const terms = calculateLoanTerms(loan.principal, targetWeek);
  const existingPayments = loan.installments.flatMap((i) => i.payments);
  const alreadyPaid = loan.installments.reduce((s, i) => s + i.paidAmount, 0);
  const finalPayAmount = Math.max(0, terms.totalPayable - alreadyPaid);

  const newPayments: InstallmentPayment[] =
    finalPayAmount > 0
      ? [
          ...existingPayments,
          {
            id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            amount: finalPayAmount,
            date,
            note: note.trim() || `${WEEK_LABELS[targetWeek]}ের হিসাবে চূড়ান্ত পরিশোধ`,
            recordedAt: new Date().toISOString(),
          },
        ]
      : existingPayments;

  const totalPaid = Math.max(terms.totalPayable, alreadyPaid);

  return {
    ...loan,
    tenureWeeks: targetWeek,
    repaymentMode: 'end_of_term',
    installments: [
      {
        weekNumber: targetWeek,
        dueDate: addDaysISO(loan.startDate, targetWeek * 7),
        principalPortion: terms.principal,
        profitPortion: terms.totalProfit,
        totalDue: totalPaid,
        paidAmount: totalPaid,
        paidPrincipal: terms.principal,
        paidProfit: totalPaid - terms.principal,
        payments: newPayments,
      },
    ],
  };
}

export interface LoanSummary {
  totalPrincipal: number;
  totalProfit: number;
  totalPayable: number;
  totalPaid: number;
  totalPaidPrincipal: number;
  totalPaidProfit: number;
  remainingDue: number;
  remainingPrincipal: number;
  remainingProfit: number;
  effectiveTenureWeeks: TenureWeeks;
  isRolledOver: boolean;
  isSettled: boolean;
  hasOverdue: boolean;
  overdueCount: number;
  overdueAmount: number;
  nextDueInstallment: LoanInstallment | null;
}

export function getLoanSummary(loan: Loan, todayISO: string): LoanSummary {
  const effectiveInstallments = getEffectiveInstallments(loan, todayISO);
  let totalPrincipal = 0;
  let totalProfit = 0;
  let totalPayable = 0;
  let totalPaid = 0;
  let totalPaidPrincipal = 0;
  let totalPaidProfit = 0;
  let overdueCount = 0;
  let overdueAmount = 0;
  let nextDueInstallment: LoanInstallment | null = null;

  for (const inst of effectiveInstallments) {
    totalPrincipal += inst.principalPortion;
    totalProfit += inst.profitPortion;
    totalPayable += inst.totalDue;
    totalPaid += inst.paidAmount;
    totalPaidPrincipal += inst.paidPrincipal;
    totalPaidProfit += inst.paidProfit;

    const status = getInstallmentStatus(inst, todayISO);
    if (status.remaining > 0 && !nextDueInstallment) {
      nextDueInstallment = inst;
    }
    if (status.code === 'overdue') {
      overdueCount += 1;
      overdueAmount += status.remaining;
    }
  }

  const effectiveTenureWeeks =
    effectiveInstallments.length === 1
      ? effectiveInstallments[0].weekNumber
      : loan.tenureWeeks;

  const remainingDue = Math.max(0, totalPayable - totalPaid);
  const remainingPrincipal = Math.max(0, totalPrincipal - totalPaidPrincipal);
  const remainingProfit = Math.max(0, totalProfit - totalPaidProfit);

  return {
    totalPrincipal,
    totalProfit,
    totalPayable,
    totalPaid,
    totalPaidPrincipal,
    totalPaidProfit,
    remainingDue,
    remainingPrincipal,
    remainingProfit,
    effectiveTenureWeeks,
    isRolledOver: effectiveTenureWeeks > loan.tenureWeeks,
    isSettled: remainingDue === 0,
    hasOverdue: overdueCount > 0,
    overdueCount,
    overdueAmount,
    nextDueInstallment,
  };
}

export interface DashboardStats {
  activePrincipal: number;
  totalDisbursedPrincipal: number;
  expectedProfit: number;
  totalExpectedProfit: number;
  totalCollected: number;
  collectedPrincipal: number;
  collectedProfit: number;
  dueTodayAndUpcoming: number;
  dueTodayOnly: number;
  overdueAmount: number;
  overdueLoansCount: number;
  activeLoansCount: number;
  settledLoansCount: number;
}

export function computeDashboardStats(loans: Loan[], todayISO: string): DashboardStats {
  let activePrincipal = 0;
  let totalDisbursedPrincipal = 0;
  let expectedProfit = 0;
  let totalExpectedProfit = 0;
  let totalCollected = 0;
  let collectedPrincipal = 0;
  let collectedProfit = 0;
  let dueTodayAndUpcoming = 0;
  let dueTodayOnly = 0;
  let overdueAmount = 0;
  let overdueLoansCount = 0;
  let activeLoansCount = 0;
  let settledLoansCount = 0;

  for (const loan of loans) {
    const effectiveInstallments = getEffectiveInstallments(loan, todayISO);
    const summary = getLoanSummary(loan, todayISO);
    totalDisbursedPrincipal += summary.totalPrincipal;
    totalExpectedProfit += summary.totalProfit;
    totalCollected += summary.totalPaid;
    collectedPrincipal += summary.totalPaidPrincipal;
    collectedProfit += summary.totalPaidProfit;

    if (summary.isSettled) {
      settledLoansCount += 1;
    } else {
      activeLoansCount += 1;
      activePrincipal += summary.remainingPrincipal;
      expectedProfit += summary.remainingProfit;
    }

    if (summary.hasOverdue) {
      overdueLoansCount += 1;
      overdueAmount += summary.overdueAmount;
    }

    for (const inst of effectiveInstallments) {
      const st = getInstallmentStatus(inst, todayISO);
      if (st.remaining > 0) {
        if (st.code === 'due_today') {
          dueTodayOnly += st.remaining;
          dueTodayAndUpcoming += st.remaining;
        } else if (st.daysUntilDue > 0 && st.daysUntilDue <= 7) {
          dueTodayAndUpcoming += st.remaining;
        }
      }
    }
  }

  return {
    activePrincipal,
    totalDisbursedPrincipal,
    expectedProfit,
    totalExpectedProfit,
    totalCollected,
    collectedPrincipal,
    collectedProfit,
    dueTodayAndUpcoming,
    dueTodayOnly,
    overdueAmount,
    overdueLoansCount,
    activeLoansCount,
    settledLoansCount,
  };
}
