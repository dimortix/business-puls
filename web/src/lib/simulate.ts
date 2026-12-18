// «Что если»: пересчёт прогноза остатка на 30 дней при изменении выручки,
// переносе платежа или новом разовом расходе. Повторяет логику сервера
// (balanceProjection в internal/service/insights.go): остаток += поступления − платежи дня.

export interface SimInput {
  start: number; // остаток на начало (current_balance)
  projection: { date: string; balance: number }[]; // прогноз сервера по дням
  payments: { date: string; description: string; amount: number }[]; // cash_calendar
  threshold: number; // опасный уровень: 0,2 × месячные платежи
}

export interface SimChange {
  revenuePct?: number; // −50…+30
  shift?: { index: number; days: number }; // перенос платежа payments[index]
  extra?: { date: string; amount: number }; // разовый расход
}

export interface SimResult {
  series: { date: string; balance: number }[];
  gapDate: string | null;
  min: { date: string; balance: number } | null;
  end: number;
}

const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

export function simulate(input: SimInput, change: SimChange = {}): SimResult {
  const { start, projection, payments, threshold } = input;
  const dates = new Set(projection.map((p) => p.date));

  const basePay = new Map<string, number>();
  for (const p of payments) basePay.set(p.date, (basePay.get(p.date) ?? 0) + p.amount);

  // поступления дня восстанавливаем из прогноза: Δостатка + платежи этого дня
  const income = projection.map((p, i) => p.balance - (i > 0 ? projection[i - 1].balance : start) + (basePay.get(p.date) ?? 0));

  const pay = new Map(basePay);
  const moved = change.shift && payments[change.shift.index];
  if (moved && change.shift) {
    pay.set(moved.date, (pay.get(moved.date) ?? 0) - moved.amount);
    const to = addDays(moved.date, change.shift.days);
    if (dates.has(to)) pay.set(to, (pay.get(to) ?? 0) + moved.amount); // за окном — выпадает
  }
  if (change.extra && change.extra.amount > 0 && dates.has(change.extra.date)) {
    pay.set(change.extra.date, (pay.get(change.extra.date) ?? 0) + change.extra.amount);
  }

  const k = 1 + (change.revenuePct ?? 0) / 100;
  let bal = start;
  const series = projection.map((p, i) => {
    bal += income[i] * k - (pay.get(p.date) ?? 0);
    return { date: p.date, balance: Math.round(bal) };
  });

  let min: SimResult["min"] = null;
  for (const s of series) if (!min || s.balance < min.balance) min = s;
  const gap = series.find((s) => s.balance < threshold);
  return { series, gapDate: gap ? gap.date : null, min, end: series.length ? series[series.length - 1].balance : start };
}
