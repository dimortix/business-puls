import { balanceValue, StatementBalance } from "../components/StatementBalance";
import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Dashboard, Insights, Scenario } from "../api/types";
import { useApi } from "../api/useApi";
import BalanceChart from "../components/BalanceChart";
import { EmptyState, Kpi, Notice, PageHeader, Panel, Spinner } from "../components/Bits";
import { fmtDateLong, fmtDateShort, fmtMoney, fmtMoneyCompact, fmtRunway } from "../lib/format";
import { simulate, type SimChange } from "../lib/simulate";

const scenarioMeta: { key: "pessimistic" | "base" | "optimistic"; label: string; text: string }[] = [
  { key: "pessimistic", label: "Если хуже", text: "выручка у нижней границы прогноза" },
  { key: "base", label: "Как обычно", text: "выручка по прогнозу" },
  { key: "optimistic", label: "Если лучше", text: "выручка у верхней границы" },
];

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtMoney(Math.abs(v))}`;

export default function Money() {
  const dash = useApi<Dashboard>("/api/dashboard");
  const ins = useApi<Insights>("/api/insights");
  const [pct, setPct] = useState(0);
  const [shiftIdx, setShiftIdx] = useState(-1);
  const [shiftDays, setShiftDays] = useState(7);
  const [extraAmount, setExtraAmount] = useState("");
  const [extraDate, setExtraDate] = useState("");

  useEffect(() => {
    if (location.hash === "#simulator") document.getElementById("simulator")?.scrollIntoView();
  }, [ins.data]);

  const input = useMemo(() => {
    const i = ins.data;
    if (!i?.balance_projection?.length || dash.data?.current_balance === undefined) return null;
    return {
      start: dash.data.current_balance,
      projection: i.balance_projection,
      payments: i.cash_calendar ?? [],
      threshold: (i.monthly_expenses ?? 0) * 0.2,
    };
  }, [ins.data, dash.data]);

  const change: SimChange = {
    revenuePct: pct || undefined,
    shift: shiftIdx >= 0 ? { index: shiftIdx, days: shiftDays } : undefined,
    extra: Number(extraAmount) > 0 && extraDate ? { date: extraDate, amount: Number(extraAmount) } : undefined,
  };
  const changed = Boolean(change.revenuePct || change.shift || change.extra);
  const base = useMemo(() => (input ? simulate(input) : null), [input]);
  const sim = input && changed ? simulate(input, change) : null;

  if (ins.error || dash.error) return <Notice tone="error">{ins.error || dash.error}</Notice>;
  if (!ins.data || !dash.data) return <Spinner />;
  const i = ins.data;

  if (!input || !base) {
    return (
      <>
        <PageHeader title="Деньги" />
        <Panel>
          <EmptyState
            icon={<RotateCcw className="size-7" />}
            title={i.monthly_expenses ? "Прогноз остатка ещё не готов" : "Добавьте обязательные платежи"}
            text={i.monthly_expenses ? "Загрузите выписку хотя бы за две недели." : "Без аренды, зарплат и других платежей остаток не посчитать."}
            action={<Link to={i.monthly_expenses ? "/import" : "/expenses"} className="btn-primary">{i.monthly_expenses ? "Загрузить выписку" : "Добавить платежи"}</Link>}
          />
        </Panel>
      </>
    );
  }

  const range = `${fmtDateLong(input.projection[0].date)} – ${fmtDateLong(input.projection[input.projection.length - 1].date)}`;
  const result = sim ?? base;
  const moved = input.payments[shiftIdx];
  const oldDay = moved && base.series.find((p) => p.date === moved.date);
  const newDay = moved && sim?.series.find((p) => p.date === moved.date);
  const reset = () => { setPct(0); setShiftIdx(-1); setExtraAmount(""); setExtraDate(""); };

  return (
    <>
      <PageHeader
        title="Деньги"
        subtitle={`Прогноз остатка с учётом платежей за период ${range}`}
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={(dash.data.balance_from_statement ? "Из выписки" : "Оценка") + (dash.data.balance_date ? " на " + fmtDateLong(dash.data.balance_date) : "")}
          value={<span className="balance-value">{balanceValue(dash.data)}</span>}
          hint={<StatementBalance data={dash.data} onSave={() => { reset(); dash.reload(); ins.reload(); }} />}
        />
        <Kpi
          label="Минимум за 30 дней"
          value={`${fmtMoneyCompact(base.min!.balance)} ₽`}
          hint={fmtDateLong(base.min!.date)}
          tone={base.min!.balance < input.threshold ? "crit" : undefined}
        />
        <Kpi label="Опасный уровень" value={`${fmtMoneyCompact(input.threshold)} ₽`} hint="20 % месячных платежей" />
        {i.runway_days !== undefined && (
          <Kpi label="Запас прочности" value={fmtRunway(i.runway_days)} hint="до опасного уровня" tone={i.runway_days < 14 ? "crit" : undefined} />
        )}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Panel title="Остаток по дням" className="xl:col-span-8">
          <BalanceChart series={base.series} sim={sim?.series} threshold={input.threshold} payments={input.payments} height={340} />
          {oldDay && newDay && (
            <div className="mt-4 border-t border-line pt-4 text-base text-ink-2" role="status">
              Остаток на {fmtDateLong(oldDay.date)} после переноса
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 tabular-nums">
                <b className="text-[23px] text-ink">{fmtMoney(newDay.balance)}</b>
                <span>было {fmtMoney(oldDay.balance)}</span>
              </div>
              {newDay.balance >= 0 && newDay.balance < input.threshold && (
                <p className="mt-1 text-[15px]">До порога не хватает {fmtMoney(input.threshold - newDay.balance)}.</p>
              )}
            </div>
          )}
        </Panel>

        <Panel id="simulator" title="Что если" subtitle="Меняйте условия и смотрите, как изменится остаток" className="xl:col-span-4">
          <div className="flex flex-col gap-5">
            <div>
              <label className="label" htmlFor="sim-pct">Выручка</label>
              <div className="flex items-center gap-3">
                <input
                  id="sim-pct"
                  type="range"
                  min={-50}
                  max={30}
                  step={5}
                  value={pct}
                  onChange={(e) => setPct(Number(e.target.value))}
                  className="w-full accent-[var(--color-brand)]"
                />
                <output htmlFor="sim-pct" className="w-16 shrink-0 text-right text-base font-bold tabular-nums">
                  {pct > 0 ? "+" : pct < 0 ? "−" : ""}{Math.abs(pct)} %
                </output>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="sim-shift">Перенести платёж</label>
              <div className="flex gap-2">
                <select id="sim-shift" className="input" value={shiftIdx} onChange={(e) => setShiftIdx(Number(e.target.value))}>
                  <option value={-1}>Не переносить</option>
                  {input.payments.map((p, k) => (
                    <option key={k} value={k}>{fmtDateShort(p.date)}: {p.description}</option>
                  ))}
                </select>
                <select className="input !w-28" aria-label="На сколько дней" value={shiftDays} onChange={(e) => setShiftDays(Number(e.target.value))} disabled={shiftIdx < 0}>
                  {[3, 7, 14].map((n) => <option key={n} value={n}>+{n} дн.</option>)}
                </select>
              </div>
            </div>
            <div>
              <span className="label">Добавить разовый расход</span>
              <div className="flex gap-2">
                <input className="input" type="number" min={1} placeholder="Сумма, ₽" aria-label="Сумма расхода" value={extraAmount} onChange={(e) => setExtraAmount(e.target.value)} />
                <input className="input" type="date" aria-label="Дата расхода" value={extraDate} min={input.projection[0].date} max={input.projection[input.projection.length - 1].date} onChange={(e) => setExtraDate(e.target.value)} />
              </div>
            </div>

            <div className="rounded-[10px] bg-bg p-4" aria-live="polite">
              <div className="text-base font-semibold" style={{ color: result.gapDate ? "var(--color-crit)" : "var(--color-good)" }}>
                {result.gapDate ? `Первый день ниже порога — ${fmtDateLong(result.gapDate)}` : "По прогнозу остаток не опустится ниже порога"}
              </div>
              <div className="mt-2 text-[15px] text-ink-2">
                Минимум {fmtDateLong(result.min!.date)}: <b className="text-ink tabular-nums">{fmtMoney(result.min!.balance)}</b>
                {sim && <> (было {fmtMoney(base.min!.balance)})</>}
              </div>
              <div className="text-[15px] text-ink-2">
                Через 30 дней: <b className="text-ink tabular-nums">{fmtMoney(result.end)}</b>
                {sim && <> ({signed(result.end - base.end)})</>}
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={reset} disabled={!changed}>
              <RotateCcw className="size-4.5" /> Сбросить
            </button>
          </div>
        </Panel>

        {i.scenarios && (
          <Panel title="Сценарии на две недели" subtitle="Сколько заработаем и будет ли разрыв, если выручка отклонится от прогноза" className="xl:col-span-12">
            <div className="grid gap-4 sm:grid-cols-3">
              {scenarioMeta.map(({ key, label, text }) => {
                const s: Scenario = i.scenarios![key];
                return (
                  <div key={key} className="rounded-[10px] border border-line p-5">
                    <div className="text-lg font-semibold">{label}</div>
                    <div className="text-caption text-ink-2">{text}</div>
                    <div className="mt-3 text-[28px] font-bold tabular-nums">{fmtMoneyCompact(s.total_14d)} ₽</div>
                    <div className="text-caption text-ink-2">выручка за 14 дней</div>
                    <div className="mt-3 text-[15px] font-semibold" style={{ color: s.gap_date ? "var(--color-crit)" : "var(--color-good)" }}>
                      {s.gap_date ? `Разрыв ${fmtDateLong(s.gap_date)}` : "Без разрыва"}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        )}

        <Panel title="Платёжный календарь" subtitle="Обязательные платежи и сколько останется после каждого" className="xl:col-span-12"
          actions={<Link to="/expenses" className="link text-[15px]">Изменить платежи</Link>}>
          {input.payments.length === 0 ? (
            <p className="text-[15px] text-ink-2">В ближайшие 30 дней платежей нет.</p>
          ) : (
            <div className="-mx-3 overflow-x-auto">
              <table className="table">
                <thead><tr><th>Дата</th><th>Платёж</th><th className="num">Сумма</th><th className="num">Останется</th><th /></tr></thead>
                <tbody>
                  {input.payments.map((p, k) => (
                    <tr key={k}>
                      <td className="whitespace-nowrap font-medium">{fmtDateShort(p.date)}</td>
                      <td>{p.description}</td>
                      <td className="num">−{fmtMoney(p.amount)}</td>
                      <td className="num" style={{ color: p.risk ? "var(--color-crit)" : undefined }}>{fmtMoney(p.balance_after)}</td>
                      <td>{p.risk && <span className="badge bg-crit-soft text-crit">ниже опасного уровня</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
