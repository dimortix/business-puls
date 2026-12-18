import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDateLong, fmtDateShort } from "../lib/format";

export const tick = { fontSize: 12, fill: "var(--color-ink-2)" };

interface Props {
  data: Array<object>;
  dataKey: string;
  /** "date" форматируется как дата, иначе подписи как есть */
  xKey?: string;
  kind?: "bar" | "line";
  color?: string;
  /** серая линия прошлого периода поверх столбцов */
  prevKey?: string;
  /** столбцы красятся по знаку (прибыль/убыток) */
  bySign?: boolean;
  format: (v: number) => string;
  formatAxis?: (v: number) => string;
  height?: number;
  seriesLabel?: string;
}

function MetricTooltip({ active, payload, label, format, isDate, seriesLabel }: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number | null }>;
  label?: string;
  format: (v: number) => string;
  isDate: boolean;
  seriesLabel?: string;
}) {
  if (!active || !payload?.length || label === undefined) return null;
  return (
    <div className="card px-3.5 py-2.5 text-[15px] shadow-lg">
      <div className="font-semibold">{isDate ? fmtDateLong(label) : label}</div>
      {payload.map((p) =>
        p.value === null || p.value === undefined ? null : (
          <div key={p.dataKey} className="mt-0.5 tabular-nums text-ink-2">
            {p.dataKey === "prev" ? "Прошлый период: " : seriesLabel ? `${seriesLabel}: ` : ""}
            <b className="text-ink">{format(p.value)}</b>
          </div>
        ),
      )}
    </div>
  );
}

/* Один показатель — один график, одна ось. */
export default function MetricChart({
  data, dataKey, xKey = "date", kind = "bar", color = "var(--color-series-fact)",
  prevKey, bySign, format, formatAxis, height = 240, seriesLabel,
}: Props) {
  const isDate = xKey === "date";
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart accessibilityLayer data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="4 4" />
          <XAxis dataKey={xKey} tickFormatter={isDate ? fmtDateShort : undefined} axisLine={false} tickLine={false} tick={tick} minTickGap={24} />
          <YAxis tickFormatter={formatAxis ?? ((v: number) => String(v))} axisLine={false} tickLine={false} tick={tick} width={54} />
          <Tooltip
            content={<MetricTooltip format={format} isDate={isDate} seriesLabel={seriesLabel} />}
            cursor={kind === "bar" ? { fill: "var(--color-bg)" } : { stroke: "var(--color-ink-3)", strokeDasharray: "3 3" }}
          />
          {kind === "bar" ? (
            <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {bySign && (data as Array<Record<string, number>>).map((d, i) => (
                <Cell key={i} fill={d[dataKey] < 0 ? "var(--color-crit)" : "var(--color-good)"} />
              ))}
            </Bar>
          ) : (
            <Line dataKey={dataKey} stroke={color} strokeWidth={2.5} dot={false} connectNulls activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-card)" }} isAnimationActive={false} />
          )}
          {prevKey && (
            <Line dataKey={prevKey} stroke="var(--color-series-prev)" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls isAnimationActive={false} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
