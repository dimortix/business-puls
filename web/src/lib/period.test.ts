import { test } from "node:test";
import assert from "node:assert/strict";
import { addDaysISO, change, groupByDay, previousRange, spanDays, summarize, withPrevious } from "./period.ts";

const day = (date: string, net: number, tx = 10) => ({ date, revenue: net + 100, returns: 100, net, transactions: tx, avg_check: 0 });

test("даты через границу месяца", () => {
  assert.equal(addDaysISO("2026-10-31", 1), "2026-11-01");
  assert.equal(addDaysISO("2026-03-01", -1), "2026-02-28");
  assert.equal(spanDays("2026-10-01", "2026-10-30"), 30);
});

test("предыдущий период той же длины", () => {
  assert.deepEqual(previousRange("2026-10-01", "2026-10-30"), { from: "2026-09-01", to: "2026-09-30" });
});

test("сводка: средний чек по валовой выручке", () => {
  const s = summarize([day("2026-10-01", 900), day("2026-10-02", 1900)]);
  assert.equal(s.net, 2800);
  assert.equal(s.transactions, 20);
  assert.equal(s.avgCheck, 150); // (1000 + 2000) / 20
  assert.equal(s.returnsRate, 200 / 3000);
});

test("сравнение: нет данных или мало покрытия", () => {
  assert.equal(change(120, 100), 0.2);
  assert.equal(change(120, 0), undefined);
  assert.equal(change(120, 100, 0.5), undefined);
});

test("ряд с прошлым периодом и пропусками", () => {
  const rows = withPrevious([day("2026-10-01", 5), day("2026-10-03", 7), day("2026-10-04", 8)], "2026-10-03", "2026-10-04");
  assert.deepEqual(rows, [
    { date: "2026-10-03", net: 7, prev: 5 },
    { date: "2026-10-04", net: 8, prev: null },
  ]);
});

test("группы операций по дням в UTC", () => {
  const ops = [
    { paid_at: "2026-11-03T20:59:00Z", amount: 10, type: "income" as const },
    { paid_at: "2026-11-03T09:00:00Z", amount: 5, type: "return" as const },
    { paid_at: "2026-11-02T21:30:00Z", amount: 7, type: "income" as const },
  ];
  const g = groupByDay(ops, [{ date: "2026-11-03", income: 100, returns: 5, count: 12 }]);
  assert.deepEqual(g.map((x) => [x.date, x.items.length, x.total?.count]), [["2026-11-03", 2, 12], ["2026-11-02", 1, undefined]]);
});
