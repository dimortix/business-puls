import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Operation } from "../api/types";
import { fmtDateShort, fmtMoneyExact, fmtTimeUTC } from "../lib/format";

/* Одна операция: тип, время (UTC, как на сервере), сумма. */
export function OperationRow({ op, showDate }: { op: Operation; showDate?: boolean }) {
  const isReturn = op.type === "return";
  return (
    <div className="flex items-center gap-3 py-3" data-amount={op.amount} data-type={op.type}>
      <div
        className="flex size-10 shrink-0 items-center justify-center rounded-[10px]"
        style={{
          background: isReturn ? "var(--color-crit-soft)" : "var(--color-good-soft)",
          color: isReturn ? "var(--color-crit)" : "var(--color-good)",
        }}
      >
        {isReturn ? <ArrowDownLeft className="size-5" /> : <ArrowUpRight className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-base font-medium">{isReturn ? "Возврат покупателю" : "Оплата картой"}</div>
        <div className="text-caption text-ink-2">
          {showDate ? `${fmtDateShort(op.paid_at.slice(0, 10))}, ` : ""}
          {fmtTimeUTC(op.paid_at)}
        </div>
      </div>
      <div className="shrink-0 text-base font-semibold tabular-nums" style={{ color: isReturn ? "var(--color-crit)" : "var(--color-ink)" }}>
        {isReturn ? "−" : "+"}
        {fmtMoneyExact(op.amount)}
      </div>
    </div>
  );
}

export default function OperationsList({ items, showDate }: { items: Operation[]; showDate?: boolean }) {
  return (
    <div className="divide-y divide-line">
      {items.map((op, i) => <OperationRow key={op.paid_at + i} op={op} showDate={showDate} />)}
    </div>
  );
}
