import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDateLong, fmtDateShort, fmtMoney, fmtMoneyCompact } from "../lib/format";
import { tick } from "./MetricChart";

interface Point { date: string; balance: number }
interface Payment { date: string; description: string; amount: number }

interface Props {
  series: Point[];
  /** пересчёт «что если» — рисуется пунктиром */
  sim?: Point[];
  threshold: number;
  payments: Payment[];
  height?: number;
}

function BalanceTooltip({ active, payload, label, byDate }: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number }>;
  label?: string;
  byDate: Map<string, Payment[]>;
}) {
  if (!active || !payload?.length || !label) return null;
  const v = (k: string) => payload.find((p) => p.dataKey === k)?.value;
  const pays = byDate.get(label) ?? [];
  return (
    <div className="card max-w-72 px-3.5 py-2.5 text-[15px] shadow-lg">
      <div className="font-semibold">{fmtDateLong(label)}</div>
      {v("balance") !== undefined && <div className="tabular-nums text-ink-2">Остаток: <b className="text-ink">{fmtMoney(v("balance")!)}</b></div>}
      {v("sim") !== undefined && <div className="tabular-nums text-ink-2">С изменениями: <b className="text-ink">{fmtMoney(v("sim")!)}</b></div>}
      {pays.map((p) => (
        <div key={p.description} className="mt-1 text-caption text-ink-2">{p.description}: −{fmtMoney(p.amount)}</div>
      ))}
    </div>
  );
}

/* Прогноз денег на счёте: остаток по дням, опасный уровень и даты платежей. */
export default function BalanceChart({ series, sim, threshold, payments, height = 300 }: Props) {
  const gradient = useId();
  const simBy = new Map(sim?.map((s) => [s.date, s.balance]));
  const rows = series.map((s) => ({ date: s.date, balance: s.balance, sim: sim ? simBy.get(s.date) : undefined }));
  const balBy = new Map(series.map((s) => [s.date, s.balance]));
  const byDate = new Map<string, Payment[]>();
  for (const p of payments) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-caption text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-4 rounded" style={{ background: "var(--color-brand)" }} /> прогноз остатка
        </span>
        {sim && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="18" height="3" aria-hidden><line x1="0" y1="1.5" x2="18" y2="1.5" stroke="var(--color-warn)" strokeWidth="3" strokeDasharray="5 3" /></svg>
            с вашими изменениями
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="3" aria-hidden><line x1="0" y1="1.5" x2="18" y2="1.5" stroke="var(--color-crit)" strokeWidth="2" strokeDasharray="3 3" /></svg>
          опасный уровень
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full" style={{ background: "var(--color-ink)" }} /> обязательный платёж
        </span>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart accessibilityLayer data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.19} />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="4 4" />
            <XAxis dataKey="date" tickFormatter={fmtDateShort} axisLine={false} tickLine={false} tick={tick} minTickGap={28} />
            <YAxis tickFormatter={fmtMoneyCompact} axisLine={false} tickLine={false} tick={tick} width={56} />
            <Tooltip content={<BalanceTooltip byDate={byDate} />} cursor={{ stroke: "var(--color-ink-3)", strokeDasharray: "3 3" }} />
            <Area dataKey="balance" stroke="var(--color-brand)" type="monotone" strokeWidth={2.8} fill={`url(#${gradient})`} fillOpacity={1} isAnimationActive={false} />
            {sim && <Line type="monotone" dataKey="sim" stroke="var(--color-warn)" strokeWidth={2.5} strokeDasharray="6 4" dot={false} isAnimationActive={false} />}
            <ReferenceLine ifOverflow="extendDomain" y={threshold} stroke="var(--color-crit)" strokeDasharray="4 4" />
            {[...byDate.keys()].map((d) =>
              balBy.has(d) ? <ReferenceDot key={d} x={d} y={balBy.get(d)} r={5.5} fill="var(--color-ink)" stroke="var(--color-card)" strokeWidth={2} /> : null,
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
