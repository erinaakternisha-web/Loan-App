import { useEffect, useState } from 'react';
import { Check, Copy, Download, Printer, Receipt, X } from 'lucide-react';
import { Borrower, Loan } from '../types/ledger';
import {
  WEEK_LABELS,
  addDaysISO,
  formatBengaliDate,
  formatTaka,
  getTodayISO,
  toBengaliDigits,
} from '../utils/bengali';
import { getEffectiveInstallments, getLoanSummary } from '../utils/loanMath';

export interface ReceiptData {
  receiptNumber: string;
  generatedDate: string;
  borrower: Borrower;
  loan: Loan;
  kind: 'paid' | 'due';
  paidNowAmount?: number;
  paymentNote?: string;
}

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  ownerName: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function buildReceiptNumber(loanId: string, kind: 'paid' | 'due'): string {
  const short = loanId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || '00001';
  const prefix = kind === 'paid' ? 'PAY' : 'DUE';
  return `${prefix}-${short}`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function ReceiptModal({
  receipt,
  ownerName,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const [loanReason, setLoanReason] = useState('');

  useEffect(() => {
    if (receipt) {
      setLoanReason(receipt.loan.notes?.trim() || 'ব্যক্তিগত জরুরি প্রয়োজন');
    }
  }, [receipt]);

  if (!receipt) return null;

  const todayISO = getTodayISO();
  const { borrower, loan, kind, paidNowAmount, paymentNote } = receipt;
  const summary = getLoanSummary(loan, todayISO);
  const currentWeek = summary.effectiveTenureWeeks;
  const effectiveInstallments = getEffectiveInstallments(loan, todayISO);
  const finalDueDate =
    effectiveInstallments[effectiveInstallments.length - 1]?.dueDate ||
    addDaysISO(loan.startDate, currentWeek * 7);

  // Core business rule requested by user:
  // - Receipt must NEVER expose original principal or profit percentage for owner protection.
  // - When paid/settled, the paid amount is shown as their loan/debt amount.
  // - When unpaid, the current week's total payable is shown as their loan/debt amount.
  const effectiveLoanAmount = summary.isSettled
    ? summary.totalPaid
    : summary.totalPayable;

  const cleanReason = loanReason.trim() || 'ব্যক্তিগত জরুরি প্রয়োজন';
  const dueDateFormatted = formatBengaliDate(finalDueDate, true);

  const agreementText = summary.isSettled
    ? `আমি, ${borrower.fullName}, "${cleanReason}" বাবদ ${formatTaka(effectiveLoanAmount)} ধার/লোন গ্রহণ করিয়া নির্ধারিত ${WEEK_LABELS[currentWeek]} (${dueDateFormatted}) সময়ের মধ্যে সম্পূর্ণ ${formatTaka(summary.totalPaid)} পরিশোধ করিয়াছি এবং বর্তমানে কোনো বকেয়া নাই (বকেয়া ৳০) মর্মে অঙ্গীকারনামা স্বাক্ষর করিলাম।`
    : summary.totalPaid > 0
    ? `আমি, ${borrower.fullName}, "${cleanReason}" বাবদ ${formatTaka(effectiveLoanAmount)} ধার/লোন (${WEEK_LABELS[currentWeek]} মেয়াদে) গ্রহণ করিয়াছি। ইতোমধ্যে ${formatTaka(summary.totalPaid)} আংশিক পরিশোধের পর অবশিষ্ট বকেয়া ${formatTaka(summary.remainingDue)} নির্ধারিত ${dueDateFormatted} তারিখের মধ্যে সঠিক সময়ে পরিশোধ করিতে বাধ্য থাকিব।`
    : `আমি, ${borrower.fullName}, "${cleanReason}" বাবদ ${formatTaka(effectiveLoanAmount)} ধার/লোন (${WEEK_LABELS[currentWeek]} মেয়াদে) গ্রহণ করিয়াছি। সম্পূর্ণ ধার/পাওনা ${formatTaka(summary.remainingDue)} নির্ধারিত ${dueDateFormatted} তারিখের মধ্যে সঠিক সময়ে পরিশোধ করিতে বাধ্য থাকিব।`;

  const buildPlainTextReceipt = () => {
    const lines = [
      `=== ${ownerName} — ধার / লোন রশিদ ===`,
      `রশিদ নং: ${receipt.receiptNumber}`,
      `তারিখ: ${formatBengaliDate(receipt.generatedDate, true)}`,
      `ধরন: ${
        summary.isSettled
          ? 'চূড়ান্ত পরিশোধ রশিদ'
          : kind === 'paid'
          ? 'জমা ও আংশিক পরিশোধ রশিদ'
          : 'চলমান ধার / পাওনা রশিদ'
      }`,
      `--------------------------------`,
      `গ্রাহক: ${borrower.fullName}`,
      `মোবাইল: ${toBengaliDigits(borrower.phone || '—')}`,
      `তারিখ (লোন শুরু): ${formatBengaliDate(loan.startDate)}`,
      `সময়কাল: ${WEEK_LABELS[currentWeek]} (শেষ তারিখ: ${dueDateFormatted})`,
      `ধার / লোনের কারণ: ${cleanReason}`,
      `ধার / লোনের পরিমাণ: ${formatTaka(effectiveLoanAmount)}`,
    ];

    if (paidNowAmount && paidNowAmount > 0 && paidNowAmount !== summary.totalPaid) {
      lines.push(`এখন পরিশোধিত: ${formatTaka(paidNowAmount)}`);
    }
    lines.push(`পরিশোধের পরিমাণ: ${formatTaka(summary.totalPaid)}`);
    if (!summary.isSettled) {
      lines.push(`বকেয়া পরিমাণ: ${formatTaka(summary.remainingDue)}`);
    } else {
      lines.push(`বকেয়া পরিমাণ: ৳০ (সম্পূর্ণ পরিশোধিত)`);
    }
    if (paymentNote) {
      lines.push(`মন্তব্য: ${paymentNote}`);
    }
    lines.push(`--------------------------------`);
    lines.push(`চুক্তি ও অঙ্গীকারনামা (Agreement):`);
    lines.push(agreementText);
    lines.push(`================================`);
    return lines.join('\n');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt());
      setCopied(true);
      onNotify('রশিদের তথ্য কপি করা হয়েছে।');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('কপি করা সম্ভব হয়নি।');
    }
  };

  const handleDownloadPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;

    // Pre-calculate wrapped agreement lines using a temporary measurement context
    const measureCtx = canvas.getContext('2d');
    if (!measureCtx) return;
    measureCtx.font = '16px sans-serif';
    const agreementLines = wrapCanvasText(measureCtx, agreementText, 636);

    const rows: Array<[string, string, string?]> = [
      ['গ্রাহকের নাম', borrower.fullName],
      ['মোবাইল নাম্বার', toBengaliDigits(borrower.phone || '—')],
      ['লোন শুরুর তারিখ', formatBengaliDate(loan.startDate)],
      ['সময়কাল', `${WEEK_LABELS[currentWeek]} (${formatBengaliDate(finalDueDate)})`],
      [
        'ধার / লোনের পরিমাণ',
        formatTaka(effectiveLoanAmount),
        '#0F172A',
      ],
    ];

    if (paidNowAmount && paidNowAmount > 0 && paidNowAmount !== summary.totalPaid) {
      rows.push(['এখন পরিশোধিত', formatTaka(paidNowAmount), '#047857']);
    }
    rows.push([
      'পরিশোধের পরিমাণ',
      formatTaka(summary.totalPaid),
      summary.totalPaid > 0 ? '#047857' : '#475569',
    ]);
    rows.push([
      'বকেয়া পরিমাণ',
      summary.isSettled ? '৳০ (সম্পূর্ণ পরিশোধিত)' : formatTaka(summary.remainingDue),
      summary.isSettled ? '#047857' : '#B91C1C',
    ]);

    const rowsBottomY = 185 + rows.length * 52;
    const agreementBoxTop = rowsBottomY + 6;
    const agreementBoxHeight = 56 + agreementLines.length * 26;
    const footerY = agreementBoxTop + agreementBoxHeight + (borrower.signatureImage ? 88 : 56);

    canvas.height = Math.max(840, footerY + 34);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header bar
    ctx.fillStyle = summary.isSettled ? '#047857' : '#0F172A';
    ctx.fillRect(0, 0, canvas.width, 130);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(ownerName || 'টালিখাতা', 44, 58);

    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(
      summary.isSettled
        ? 'চূড়ান্ত পরিশোধ রশিদ'
        : kind === 'paid'
        ? 'জমা ও আংশিক পরিশোধ রশিদ'
        : 'চলমান ধার / পাওনা রশিদ',
      44,
      94
    );

    ctx.textAlign = 'right';
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`নং: ${receipt.receiptNumber}`, 716, 58);
    ctx.font = '16px sans-serif';
    ctx.fillText(formatBengaliDate(receipt.generatedDate, true), 716, 92);
    ctx.textAlign = 'left';

    let y = 185;
    for (const [label, value, color] of rows) {
      ctx.fillStyle = '#475569';
      ctx.font = '19px sans-serif';
      ctx.fillText(label, 44, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = color || '#0F172A';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText(value, 716, y);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(44, y + 16);
      ctx.lineTo(716, y + 16);
      ctx.stroke();

      y += 52;
    }

    // Agreement box inside the marked space
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(44, agreementBoxTop, 672, agreementBoxHeight);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(44, agreementBoxTop, 672, agreementBoxHeight);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('চুক্তি ও অঙ্গীকারনামা (Agreement):', 62, agreementBoxTop + 28);

    ctx.fillStyle = '#334155';
    ctx.font = '16px sans-serif';
    let textY = agreementBoxTop + 56;
    for (const line of agreementLines) {
      ctx.fillText(line, 62, textY);
      textY += 26;
    }

    // Draw borrower's saved signature if available
    if (borrower.signatureImage) {
      try {
        const sigImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Signature load failed'));
          img.src = borrower.signatureImage!;
        });
        const maxW = 176;
        const maxH = 54;
        const ratio = Math.min(maxW / sigImg.width, maxH / sigImg.height, 1);
        const drawW = sigImg.width * ratio;
        const drawH = sigImg.height * ratio;
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(sigImg, 44, footerY - 26 - drawH, drawW, drawH);
        ctx.restore();
      } catch {
        // Ignore signature draw error and still export receipt
      }
    }

    // Signature footer
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, footerY - 22);
    ctx.lineTo(220, footerY - 22);
    ctx.moveTo(496, footerY - 22);
    ctx.lineTo(716, footerY - 22);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '14px sans-serif';
    ctx.fillText('গ্রাহকের স্বাক্ষর', 44, footerY);

    ctx.textAlign = 'right';
    ctx.fillText('স্বাক্ষর / অনুমোদিত ডিজিটাল রশিদ', 716, footerY);
    ctx.textAlign = 'left';

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${receipt.receiptNumber}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify('রশিদের ছবি ডাউনলোড হয়েছে।');
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="লোন রশিদ"
    >
      <div className="my-6 w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Receipt className="w-4 h-4 text-emerald-700" />
            <span>ডিজিটাল রশিদ ও অঙ্গীকারনামা</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              ধার / লোনের কারণ (Agreement-এ প্রদর্শিত হবে)
            </label>
            <input
              type="text"
              value={loanReason}
              onChange={(e) => setLoanReason(e.target.value)}
              placeholder="যেমন: পারিবারিক প্রয়োজন, চিকিৎসা বা ব্যবসার কাজে"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div
            id="printable-receipt"
            className="rounded-xl border border-slate-300 bg-white p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-3.5">
              <div>
                <div className="text-base font-bold text-slate-900">{ownerName}</div>
                <div className="text-xs font-medium text-slate-600">
                  {summary.isSettled
                    ? 'চূড়ান্ত পরিশোধ রশিদ'
                    : kind === 'paid'
                    ? 'জমা ও আংশিক পরিশোধ রশিদ'
                    : 'চলমান ধার / পাওনা রশিদ'}
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-mono font-semibold text-slate-900">
                  নং: {receipt.receiptNumber}
                </div>
                <div className="text-slate-500">
                  তারিখ: {formatBengaliDate(receipt.generatedDate, true)}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">গ্রাহকের নাম</span>
                <span className="font-semibold text-slate-900">{borrower.fullName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">মোবাইল নাম্বার</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {toBengaliDigits(borrower.phone || '—')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">লোন শুরুর তারিখ</span>
                <span className="text-slate-800">
                  {formatBengaliDate(loan.startDate)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">সময়কাল</span>
                <span className="font-medium text-slate-900">
                  {WEEK_LABELS[currentWeek]} ({formatBengaliDate(finalDueDate)})
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700">
                  ধার / লোনের পরিমাণ
                </span>
                <span className="text-base font-bold text-slate-900 tabular-nums">
                  {formatTaka(effectiveLoanAmount)}
                </span>
              </div>

              {paidNowAmount !== undefined &&
                paidNowAmount > 0 &&
                paidNowAmount !== summary.totalPaid && (
                  <div className="flex items-center justify-between gap-2 text-emerald-800">
                    <span>এখন পরিশোধিত</span>
                    <span className="font-bold tabular-nums">
                      {formatTaka(paidNowAmount)}
                    </span>
                  </div>
                )}

              <div className="flex items-center justify-between gap-2 text-emerald-700">
                <span className="font-medium text-slate-700">পরিশোধের পরিমাণ</span>
                <span className="font-bold tabular-nums">
                  {formatTaka(summary.totalPaid)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-800">বকেয়া পরিমাণ</span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    summary.isSettled ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {summary.isSettled
                    ? '৳০ (সম্পূর্ণ পরিশোধিত)'
                    : formatTaka(summary.remainingDue)}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-300 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-800">
              <p className="mb-1 font-bold text-slate-900">
                চুক্তি ও অঙ্গীকারনামা (Agreement):
              </p>
              <p>{agreementText}</p>
            </div>

            {paymentNote && (
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-700">মন্তব্য: </span>
                {paymentNote}
              </div>
            )}

            <div className="flex items-end justify-between border-t border-dashed border-slate-300 pt-4 text-[11px] text-slate-500">
              <div>
                {borrower.signatureImage ? (
                  <img
                    src={borrower.signatureImage}
                    alt={`${borrower.fullName} — স্বাক্ষর`}
                    referrerPolicy="no-referrer"
                    className="mb-1 h-12 max-w-[160px] object-contain object-left mix-blend-multiply"
                  />
                ) : (
                  <div className="h-8" />
                )}
                <div className="border-t border-slate-300 pt-1 pr-6">
                  গ্রাহকের স্বাক্ষর
                </div>
              </div>
              <div className="text-right">
                <div>প্রস্তুত: {formatBengaliDate(todayISO)}</div>
                <div>স্বাক্ষর / অনুমোদিত ডিজিটাল রশিদ</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'কপি হয়েছে' : 'টেক্সট কপি'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ছবি ডাউনলোড</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
