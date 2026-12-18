// Периоды и сводки для «Выручки» и «Операций». Без импортов кода — тестируется node --test.
import type { AnalyticsDay, DayTotal, Operation } from "../api/types";

const DAY = 86_400_000;
const toMs = (iso: string) => Date.parse(iso + "T00:00:00Z");
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDaysISO = (iso: string, n: number) => fromMs(toMs(iso) + n * DAY);
/** Число дней в отрезке [from, to] включительно. */
export const spanDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY) + 1;

/** Предыдущий отрезок той же длины, вплотную перед текущим. */
export function previousRange(from: string, to: string) {
  const n = spanDays(from, to);
  return { from: addDaysISO(from, -n), to: addDaysISO(from, -1) };
}

export const inRange = <T extends { date: string }>(rows: T[], from: string, to: string) =>
  rows.filter((r) => r.date >= from && r.date <= to);

export interface Summary {
  net: number;
  revenue: number;
  returns: number;
  transactions: number;
  avgCheck: number;
  returnsRate: number;
  days: number;
}

export function summarize(days: AnalyticsDay[]): Summary {
  const s = { net: 0, revenue: 0, returns: 0, transactions: 0 };
  for (const d of days) {
    s.net += d.net;
    s.revenue += d.revenue;
    s.returns += d.returns;
    s.transactions += d.transactions;
  }
  return {
    ...s,
    avgCheck: s.transactions > 0 ? s.revenue / s.transactions : 0,
    returnsRate: s.revenue > 0 ? s.returns / s.revenue : 0,
    days: days.length,
  };
}

/** Доля изменения; нет сравнения, если прошлый период пуст или покрыт данными меньше чем на 80 %. */
export function change(cur: number, prev: number, prevCoverage = 1): number | undefined {
  if (prev <= 0 || prevCoverage < 0.8) return undefined;
  return (cur - prev) / prev;
}

/** Ряд по каждому календарному дню периода: текущее значение и значение того же дня прошлого периода. */
export function withPrevious(days: AnalyticsDay[], from: string, to: string) {
  const n = spanDays(from, to);
  const byDate = new Map(days.map((d) => [d.date, d.net]));
  const rows: { date: string; net: number | null; prev: number | null }[] = [];
  for (let i = 0; i < n; i++) {
    const date = addDaysISO(from, i);
    rows.push({ date, net: byDate.get(date) ?? null, prev: byDate.get(addDaysISO(date, -n)) ?? null });
  }
  return rows;
}

export interface DayGroup {
  date: string;
  total?: DayTotal;
  items: Operation[];
}

/** Группы операций по дню (UTC, как на сервере) с итогами дня по всему фильтру. */
export function groupByDay(items: Operation[], totals: DayTotal[]): DayGroup[] {
  const byDate = new Map(totals.map((t) => [t.date, t]));
  const groups: DayGroup[] = [];
  for (const op of items) {
    const date = op.paid_at.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.items.push(op);
    else groups.push({ date, total: byDate.get(date), items: [op] });
  }
  return groups;
}
