export type BorrowerTag = 'সময়মতো দেয়' | 'দেরি করে' | 'কড়া তাগাদা প্রয়োজন';

export type LoanPackageAmount = 1000 | 2000 | 3000 | 5000 | 10000;

export type TenureWeeks = 1 | 2 | 3 | 4;

export type LoanRepaymentMode =
  | 'end_of_term'
  | 'weekly_installments'
  | 'weekly_profit_then_principal';

export interface Borrower {
  id: string;
  fullName: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  workplaceName: string;
  workplacePhone: string;
  personalPin: string;
  nidNumber: string;
  nidFrontImage?: string;
  nidBackImage?: string;
  profilePhoto?: string;
  bankName: string;
  bankBranch: string;
  bankAccountNumber: string;
  chequeNumber: string;
  chequeImage?: string;
  signatureImage?: string;
  tag: BorrowerTag;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstallmentPayment {
  id: string;
  amount: number;
  date: string;
  note: string;
  recordedAt: string;
}

export interface LoanInstallment {
  weekNumber: TenureWeeks;
  dueDate: string;
  principalPortion: number;
  profitPortion: number;
  totalDue: number;
  paidAmount: number;
  paidPrincipal: number;
  paidProfit: number;
  payments: InstallmentPayment[];
}

export interface Loan {
  id: string;
  borrowerId: string;
  principal: LoanPackageAmount;
  weeklyProfitRate: number;
  tenureWeeks: TenureWeeks;
  repaymentMode?: LoanRepaymentMode;
  startDate: string;
  installments: LoanInstallment[];
  notes?: string;
  createdAt: string;
}

export type FollowUpType = 'ফোন কল' | 'সরাসরি সাক্ষাৎ' | 'বার্তা / মেসেজ';

export interface FollowUpLog {
  id: string;
  borrowerId: string;
  loanId?: string;
  type: FollowUpType;
  date: string;
  note: string;
  promisedDate?: string;
  createdAt: string;
}

export interface OwnerSettings {
  pinCode: string;
  lockOnStartup: boolean;
  ownerName: string;
}

export interface LedgerBackupPayload {
  version: number;
  exportedAt: string;
  borrowers: Borrower[];
  loans: Loan[];
  followUps: FollowUpLog[];
  settings?: Partial<OwnerSettings>;
}

export type AppTab = 'dashboard' | 'queue' | 'borrowers' | 'loans' | 'backup';
