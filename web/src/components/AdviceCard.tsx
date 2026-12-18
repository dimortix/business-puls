import { AlertTriangle, Check, Lightbulb, Receipt, Sparkles, TrendingDown, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Advice } from "../api/types";
import { fmtDateShort } from "../lib/format";

export const ruleMeta: Record<string, { icon: typeof Lightbulb; title: string }> = {
  AVG_CHECK_DROP: { icon: Receipt, title: "Средний чек снизился" },
  REVENUE_DECLINE_3D: { icon: TrendingDown, title: "Выручка падает" },
  TRAFFIC_DROP: { icon: Users, title: "Меньше покупателей" },
  CASH_GAP_SOON: { icon: AlertTriangle, title: "Кассовый разрыв" },
  AI_ADVICE: { icon: Sparkles, title: "Совет AI-советника" },
};

/** Порядок: сначала невыполненные, среди них кассовый разрыв, потом свежие. */
export function sortAdvice(items: Advice[]): Advice[] {
  return [...items].sort(
    (a, b) =>
      Number(a.was_action_taken) - Number(b.was_action_taken) ||
      Number(b.rule_code === "CASH_GAP_SOON") - Number(a.rule_code === "CASH_GAP_SOON") ||
      b.created_at.localeCompare(a.created_at),
  );
}

export default function AdviceCard({ advice, onDone, compact }: {
  advice: Advice;
  onDone?: (id: number) => Promise<void>;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const meta = ruleMeta[advice.rule_code] ?? { icon: Lightbulb, title: "Совет" };
  const Icon = meta.icon;
  const urgent = advice.rule_code === "CASH_GAP_SOON" && !advice.was_action_taken;
  const isAI = advice.rule_code === "AI_ADVICE";

  return (
    <article className={`flex gap-4 ${compact ? "py-4" : "card p-5"} ${advice.was_action_taken ? "opacity-70" : ""}`}>
      <div
        className="flex size-11 shrink-0 items-center justify-center rounded-xl"
        style={{
          background: urgent ? "var(--color-crit-soft)" : isAI ? "var(--color-brand-soft)" : "var(--color-bg)",
          color: urgent ? "var(--color-crit)" : isAI ? "var(--color-brand)" : "var(--color-ink-2)",
        }}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[17px] font-semibold">{meta.title}</h3>
          {urgent && <span className="badge bg-crit-soft text-crit">Срочно</span>}
          {isAI && <span className="badge bg-brand-soft text-brand">AI</span>}
          <span className="ml-auto text-caption text-ink-2">{fmtDateShort(advice.created_at.slice(0, 10))}</span>
        </div>
        <p className={`mt-1 leading-relaxed text-ink ${compact ? "text-[15px]" : "text-base"}`}>{advice.message}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {onDone && !advice.was_action_taken && (
            <button
              className="btn-ghost !min-h-10"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onDone(advice.id).finally(() => setBusy(false));
              }}
            >
              <Check className="size-4.5" /> Сделано
            </button>
          )}
          {advice.rule_code === "CASH_GAP_SOON" && (
            <Link to="/money#simulator" className="link text-[15px]">Посчитать варианты</Link>
          )}
          {advice.was_action_taken && (
            <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-good">
              <Check className="size-4" /> Выполнено
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
