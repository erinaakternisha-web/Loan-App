import {
  Borrower,
  FollowUpLog,
  LedgerBackupPayload,
  Loan,
  OwnerSettings,
} from '../types/ledger';

const KEYS = {
  borrowers: 'talikhata_borrowers_v1',
  loans: 'talikhata_loans_v1',
  followUps: 'talikhata_followups_v1',
  settings: 'talikhata_settings_v1',
};

export const DEFAULT_SETTINGS: OwnerSettings = {
  pinCode: '1234',
  lockOnStartup: false,
  ownerName: 'মালিকানা হিসাব',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadLedgerState(): {
  borrowers: Borrower[];
  loans: Loan[];
  followUps: FollowUpLog[];
  settings: OwnerSettings;
} {
  const borrowers = safeRead<Borrower[]>(KEYS.borrowers, []);
  const loans = safeRead<Loan[]>(KEYS.loans, []);
  const followUps = safeRead<FollowUpLog[]>(KEYS.followUps, []);
  const settings = {
    ...DEFAULT_SETTINGS,
    ...safeRead<Partial<OwnerSettings>>(KEYS.settings, {}),
  };
  return { borrowers, loans, followUps, settings };
}

export function saveBorrowers(borrowers: Borrower[]): boolean {
  return safeWrite(KEYS.borrowers, borrowers);
}

export function saveLoans(loans: Loan[]): boolean {
  return safeWrite(KEYS.loans, loans);
}

export function saveFollowUps(followUps: FollowUpLog[]): boolean {
  return safeWrite(KEYS.followUps, followUps);
}

export function saveSettings(settings: OwnerSettings): boolean {
  return safeWrite(KEYS.settings, settings);
}

export function estimateStorageUsageKB(): { usedKB: number; approxLimitKB: number } {
  let bytes = 0;
  for (const key of Object.values(KEYS)) {
    const val = localStorage.getItem(key);
    if (val) bytes += val.length * 2;
  }
  return {
    usedKB: Math.round(bytes / 1024),
    approxLimitKB: 5120,
  };
}

export function buildBackupPayload(
  borrowers: Borrower[],
  loans: Loan[],
  followUps: FollowUpLog[],
  settings: OwnerSettings
): LedgerBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    borrowers,
    loans,
    followUps,
    settings,
  };
}

export function validateBackupPayload(raw: unknown): LedgerBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('অবৈধ ব্যাকআপ ফাইল');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.borrowers) || !Array.isArray(obj.loans)) {
    throw new Error('ফাইলে গ্রাহক বা লোনের সঠিক তথ্য পাওয়া যায়নি');
  }
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    borrowers: obj.borrowers as Borrower[],
    loans: obj.loans as Loan[],
    followUps: Array.isArray(obj.followUps) ? (obj.followUps as FollowUpLog[]) : [],
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Partial<OwnerSettings>)
        : undefined,
  };
}
