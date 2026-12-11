import { AlertTriangle, CheckCircle2, Clock, CircleDot } from 'lucide-react';
import { BorrowerTag } from '../types/ledger';
import { InstallmentStatusCode } from '../utils/loanMath';

export function InstallmentStatusLabel({
  code,
  label,
}: {
  code: InstallmentStatusCode;
  label: string;
}) {
  if (code === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (code === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (code === 'due_today') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (code === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <CircleDot className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function BorrowerTagText({ tag }: { tag: BorrowerTag }) {
  if (tag === 'সময়মতো দেয়') {
    return <span className="text-xs font-medium text-emerald-700">{tag}</span>;
  }
  if (tag === 'দেরি করে') {
    return <span className="text-xs font-medium text-amber-700">{tag}</span>;
  }
  return <span className="text-xs font-semibold text-red-700">{tag}</span>;
}
