import { balanceValue, StatementBalance } from "./StatementBalance";
import { ArrowDownRight, ArrowUpRight, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import type { AnalyticsDay, Dashboard } from "../api/types";
import { fmtMoney, fmtPct, fmtRunway, plural } from "../lib/format";
import type { Summary } from "../lib/period";

type Week = { cur: Summary; delta?: number; checkDelta?: number; days: AnalyticsDay[] };

function WeeklyMetric({ title, value, delta, points }: {
  title: string; value: string; delta?: number; points: number[];
}) {
  const max = Math.max(...points, 0);
  const min = Math.min(...points, 0);
  const y = (v: number) => 34 - ((v - min) / (max - min || 1)) * 32;
  const down = delta !== undefined && delta < 0;
  const Arrow = down ? ArrowDownRight : ArrowUpRight;
  return (
    <div className="weekly-metric">
      <div className="text-sm font-medium text-ink-2">{title}</div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="metric-number">{value}</span>
        {max > min && points.length === 7 && (
          <svg width="66" height="36" viewBox="0 0 66 36" aria-hidden className="weekly-bars text-brand">
            {points.map((v, i) => <rect key={i} x={i * 9.5} y={Math.min(y(v), y(0))} width="6.5"
              height={Math.max(1, Math.abs(y(v) - y(0)))} rx="2.5" fill={v < 0 ? "var(--color-crit)" : "currentColor"} opacity={i === 6 ? 1 : 0.45} />)}
          </svg>
        )}
      </div>
      {delta !== undefined && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-2">
          {Math.abs(delta) >= 0.005
            ? <span className={`badge !px-1.5 ${down ? "text-crit bg-crit-soft" : "text-good bg-good-soft"}`}>
                <Arrow className="size-3.5" />{fmtPct(delta)}
              </span>
            : <span>0 %</span>}
          к прошлой неделе
        </div>
      )}
    </div>
  );
}

export default function AccountSummary({ data, week, runway, onSave }: {
  data: Dashboard; week: Week | null; runway?: number; onSave: () => void;
}) {
  const count = week?.cur.transactions ?? 0;
  return (
    <section className="account-summary card flex min-w-0 flex-col justify-evenly" aria-label="Сводка по счёту">
      <div className="balance-summary">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Wallet className="size-4.5 text-brand" /> {data.balance_from_statement ? "Остаток из выписки" : "Расчётный остаток"}
          </h2>
          <div className="metric-number my-1">{balanceValue(data)}</div>
          <div className="text-caption text-ink-2"><StatementBalance data={data} onSave={onSave} /></div>
        </div>
        <div className="grid gap-3 text-sm text-ink-2">
          {runway !== undefined && <div className="flex flex-wrap justify-between gap-x-2">Запас денег <b className="text-ink">{fmtRunway(runway)}</b></div>}
          {data.monthly_expenses !== undefined && (
            <Link to="/expenses" className="flex flex-wrap justify-between gap-x-2 hover:underline">
              Платежи в месяц <b className="text-ink">{fmtMoney(data.monthly_expenses)}</b>
            </Link>
          )}
        </div>
      </div>
      {week && (
        <Link to="/analytics?p=7" className="weekly-summary" title="Открыть аналитику за неделю">
          <WeeklyMetric title="Выручка за неделю" value={fmtMoney(week.cur.net)} delta={week.delta} points={week.days.map((d) => d.net)} />
          <WeeklyMetric title={`Средний чек (${count.toLocaleString("ru-RU")} ${plural(count, "покупка", "покупки", "покупок")})`} value={fmtMoney(week.cur.avgCheck)} delta={week.checkDelta} points={week.days.map((d) => d.avg_check)} />
        </Link>
      )}
    </section>
  );
}
