import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtDayHeader, fmtMoneyCompact, fmtPct, fmtRunway, plural } from "./format.ts";

const nb = (s: string) => s.replace(/ | /g, " ");

test("склонения", () => {
  assert.deepEqual([1, 2, 5, 11, 21, 104].map((n) => plural(n, "день", "дня", "дней")), ["день", "дня", "дней", "дней", "день", "дня"]);
});

test("запас прочности", () => {
  assert.equal(fmtRunway(121), "больше 4 месяцев");
  assert.equal(fmtRunway(10), "10 дней");
  assert.equal(fmtRunway(1), "1 день");
});

test("проценты с типографским минусом", () => {
  assert.equal(fmtPct(0.123), "+12 %");
  assert.equal(fmtPct(-0.08), "−8 %");
  assert.equal(fmtPct(0.001), "0 %");
});

test("компактные суммы и заголовок дня", () => {
  assert.equal(nb(fmtMoneyCompact(12500)), "12,5к");
  assert.equal(nb(fmtMoneyCompact(1_250_000)), "1,3М");
  assert.equal(fmtDayHeader("2026-10-27"), "Вторник, 27 октября");
});

test("отрицательные компактные суммы с типографским минусом", () => {
  assert.equal(nb(fmtMoneyCompact(-287_100)), "−287,1к");
  assert.equal(fmtMoneyCompact(-40), "−40");
});
