const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const BENGALI_MONTHS = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

const BENGALI_MONTHS_FULL = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const WEEK_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: '১ম সপ্তাহ',
  2: '২য় সপ্তাহ',
  3: '৩য় সপ্তাহ',
  4: '৪র্থ সপ্তাহ',
};

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(value: string): string {
  return value.replace(/[০-৯]/g, (char) => {
    const idx = BENGALI_DIGITS.indexOf(char);
    return idx >= 0 ? String(idx) : char;
  });
}

export function parseNumericInput(value: string): number {
  const normalized = toEnglishDigits(value).replace(/[^\d.]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatSouthAsianCommas(integerPart: string): string {
  if (integerPart.length <= 3) return integerPart;
  const lastThree = integerPart.slice(-3);
  const remaining = integerPart.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${grouped},${lastThree}`;
}

export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const absStr = String(Math.abs(safe));
  const withCommas = formatSouthAsianCommas(absStr);
  return `${sign}৳${toBengaliDigits(withCommas)}`;
}

export function formatBengaliNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = safe < 0 ? '-' : '';
  const withCommas = formatSouthAsianCommas(String(Math.abs(safe)));
  return `${sign}${toBengaliDigits(withCommas)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1, 12, 0, 0);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1, 12, 0, 0);
  return Math.round((t2 - t1) / 86400000);
}

export function formatBengaliDate(isoDate?: string, fullMonth = false): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const [y, m, d] = parts;
  const months = fullMonth ? BENGALI_MONTHS_FULL : BENGALI_MONTHS;
  const monthLabel = months[(m - 1) % 12] ?? '';
  return `${toBengaliDigits(d)} ${monthLabel}, ${toBengaliDigits(y)}`;
}
