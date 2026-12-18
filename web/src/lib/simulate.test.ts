import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate, type SimInput } from "./simulate.ts";

// старт 1000, платёж 300 шестого числа, опасный уровень 950
const base: SimInput = {
  start: 1000,
  projection: [
    { date: "2026-11-05", balance: 1100 },
    { date: "2026-11-06", balance: 900 },
    { date: "2026-11-07", balance: 1000 },
  ],
  payments: [{ date: "2026-11-06", description: "Аренда", amount: 300 }],
  threshold: 950,
};
const bal = (r: ReturnType<typeof simulate>) => r.series.map((s) => s.balance);

test("без изменений повторяет прогноз сервера", () => {
  const r = simulate(base);
  assert.deepEqual(bal(r), [1100, 900, 1000]);
  assert.equal(r.gapDate, "2026-11-06");
  assert.deepEqual(r.min, { date: "2026-11-06", balance: 900 });
  assert.equal(r.end, 1000);
});

test("выручка +50 % убирает разрыв", () => {
  const r = simulate(base, { revenuePct: 50 });
  assert.deepEqual(bal(r), [1150, 1000, 1150]);
  assert.equal(r.gapDate, null);
});

test("выручка −50 % углубляет просадку", () => {
  const r = simulate(base, { revenuePct: -50 });
  assert.deepEqual(bal(r), [1050, 800, 850]);
  assert.equal(r.gapDate, "2026-11-06");
});

test("перенос платежа на день вперёд", () => {
  const r = simulate(base, { shift: { index: 0, days: 1 } });
  assert.deepEqual(bal(r), [1100, 1200, 1000]);
  assert.equal(r.gapDate, null);
  assert.equal(r.min?.date, "2026-11-07");
});

test("перенос за горизонт убирает платёж из окна", () => {
  const r = simulate(base, { shift: { index: 0, days: 5 } });
  assert.equal(r.end, 1300);
});

test("разовый расход внутри окна", () => {
  assert.deepEqual(bal(simulate(base, { extra: { date: "2026-11-07", amount: 200 } })), [1100, 900, 800]);
});

test("разовый расход вне окна ничего не меняет", () => {
  assert.deepEqual(bal(simulate(base, { extra: { date: "2026-12-30", amount: 200 } })), [1100, 900, 1000]);
});

test("два платежа в один день: переносится только выбранный", () => {
  const two: SimInput = {
    ...base,
    projection: [{ date: "2026-11-05", balance: 600 }, { date: "2026-11-06", balance: 700 }],
    payments: [
      { date: "2026-11-05", description: "Аренда", amount: 300 },
      { date: "2026-11-05", description: "Связь", amount: 100 },
    ],
    threshold: 0,
  };
  assert.deepEqual(bal(simulate(two)), [600, 700]);
  assert.deepEqual(bal(simulate(two, { shift: { index: 1, days: 1 } })), [700, 700]);
});

test("порог 0: разрыв, когда остаток ушёл в минус", () => {
  const r = simulate({ start: 100, projection: [{ date: "2026-11-05", balance: -50 }], payments: [], threshold: 0 });
  assert.equal(r.gapDate, "2026-11-05");
});

test("пустой прогноз", () => {
  const r = simulate({ ...base, projection: [] });
  assert.deepEqual(r.series, []);
  assert.equal(r.gapDate, null);
  assert.equal(r.min, null);
  assert.equal(r.end, 1000);
});
