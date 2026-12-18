import { Download, FileText, Sparkles } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { loadUser } from "../api/client";
import type { Analytics as AnalyticsData, Insights } from "../api/types";
import { useApi } from "../api/useApi";
import { EmptyState, Kpi, Notice, PageHeader, Panel, Row, Segmented, Spinner } from "../components/Bits";
import MetricChart from "../components/MetricChart";
import { daysAgoISO, fmtDateLong, fmtDateShort, fmtMoney, fmtMoneyCompact, fmtPct, todayISO } from "../lib/format";
import { addDaysISO, change, inRange, previousRange, spanDays, summarize, withPrevious } from "../lib/period";

type Preset = "7" | "30" | "90" | "custom";

export default function Analytics() {
  const isB = loadUser()?.group_type === "B";
  const [params, setParams] = useSearchParams();
  const all = useApi<AnalyticsData>(`/api/analytics?from=${daysAgoISO(399)}&to=${todayISO()}`);
  const ins = useApi<Insights>("/api/insights");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [month, setMonth] = useState(todayISO().slice(0, 7));

  if (all.error) return <Notice tone="error">{all.error}</Notice>;
  if (!all.data) return <Spinner />;
  const days = all.data.days;
  if (!days.length) {
    return (
      <>
        <PageHeader title="Выручка" />
        <Panel><EmptyState icon={<FileText className="size-7" />} title="Данных пока нет" text="Загрузите выписку в разделе «Импорт данных»." /></Panel>
      </>
    );
  }

  const first = days[0].date;
  const last = days[days.length - 1].date;
  const preset = (params.get("from") ? "custom" : params.get("p") ?? "30") as Preset;
  const n = preset === "custom" ? 0 : Number(preset);
  const from = preset === "custom" ? params.get("from")! : addDaysISO(last, -(n - 1));
  const to = preset === "custom" ? params.get("to") || last : last;
  const prev = previousRange(from, to);
  const curDays = inRange(days, from, to);
  const prevDays = inRange(days, prev.from, prev.to);
  const cur = summarize(curDays);
  const old = summarize(prevDays);
  const coverage = prevDays.length / spanDays(prev.from, prev.to);
  const rows = withPrevious(days, from, to);
  const i = ins.data;

  const setPreset = (p: Preset) => {
    if (p === "custom") setParams({ from: addDaysISO(last, -13), to: last }, { replace: true });
    else setParams({ p }, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Выручка"
        subtitle={`${fmtDateLong(from)} – ${fmtDateLong(to)}, сравнение с ${fmtDateShort(prev.from)} – ${fmtDateShort(prev.to)}`}
        actions={
          <Segmented label="Период" value={preset} onChange={setPreset}
            options={[{ value: "7", label: "7 дней" }, { value: "30", label: "30 дней" }, { value: "90", label: "90 дней" }, { value: "custom", label: "Свой" }]} />
        }
      />

      {preset === "custom" && (
        <div className="mb-5 flex flex-wrap items-end gap-4">
          <div>
            <label className="label" htmlFor="an-from">С</label>
            <input id="an-from" type="date" className="input" min={first} max={to} value={from} onChange={(e) => e.target.value && setParams({ from: e.target.value, to }, { replace: true })} />
          </div>
          <div>
            <label className="label" htmlFor="an-to">По</label>
            <input id="an-to" type="date" className="input" min={from} max={last} value={to} onChange={(e) => e.target.value && setParams({ from, to: e.target.value }, { replace: true })} />
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Чистая выручка" value={`${fmtMoneyCompact(cur.net)} ₽`} delta={change(cur.net, old.net, coverage)} />
        <Kpi label="Покупок" value={cur.transactions.toLocaleString("ru-RU")} delta={change(cur.transactions, old.transactions, coverage)} />
        <Kpi label="Средний чек" value={fmtMoney(cur.avgCheck)} delta={change(cur.avgCheck, old.avgCheck, coverage)} />
        <Kpi label="Возвраты" value={`${fmtMoneyCompact(cur.returns)} ₽`} hint={`${(cur.returnsRate * 100).toFixed(1).replace(".", ",")} % от оборота`}
          delta={change(cur.returns, old.returns, coverage)} deltaInvert />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <Panel title="Выручка по дням" subtitle="Пунктир: тот же день прошлого периода" className="lg:col-span-12"
          actions={<Segmented label="Вид" value={view} onChange={setView} options={[{ value: "chart", label: "График" }, { value: "table", label: "Таблица" }]} />}>
          {view === "chart" ? (
            <MetricChart data={rows} dataKey="net" prevKey="prev" format={fmtMoney} formatAxis={fmtMoneyCompact} height={300} seriesLabel="Выручка" />
          ) : (
            <div className="-mx-3 max-h-[480px] overflow-auto">
              <table className="table">
                <thead><tr><th>Дата</th><th className="num">Выручка</th><th className="num">Возвраты</th><th className="num">Чистая</th><th className="num">Покупок</th><th className="num">Средний чек</th></tr></thead>
                <tbody>
                  {[...curDays].reverse().map((d) => (
                    <tr key={d.date}>
                      <td>{fmtDateShort(d.date)}</td>
                      <td className="num">{fmtMoney(d.revenue)}</td>
                      <td className="num text-ink-2">{d.returns > 0 ? fmtMoney(d.returns) : "—"}</td>
                      <td className="num font-semibold">{fmtMoney(d.net)}</td>
                      <td className="num">{d.transactions}</td>
                      <td className="num">{fmtMoney(d.avg_check)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td>Итого</td><td className="num">{fmtMoney(cur.revenue)}</td><td className="num">{fmtMoney(cur.returns)}</td><td className="num">{fmtMoney(cur.net)}</td><td className="num">{cur.transactions}</td><td className="num">{fmtMoney(cur.avgCheck)}</td></tr></tfoot>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Средний чек" className="lg:col-span-6">
          <MetricChart data={curDays} dataKey="avg_check" kind="line" format={fmtMoney} formatAxis={fmtMoneyCompact} seriesLabel="Средний чек" />
        </Panel>
        <Panel title="Покупки в день" className="lg:col-span-6">
          <MetricChart data={curDays} dataKey="transactions" format={(v) => `${v}`} seriesLabel="Покупок" />
        </Panel>

        {i?.weekday_profile && i.weekday_profile.length > 0 && (
          <Panel title="Дни недели" subtitle="Средняя выручка за последние 60 дней" className="lg:col-span-6">
            <MetricChart data={i.weekday_profile} dataKey="avg_revenue" xKey="label" format={fmtMoney} formatAxis={fmtMoneyCompact} seriesLabel="В среднем" />
          </Panel>
        )}

        {i && (
          <Panel title="Выводы" className="lg:col-span-6">
            <ul className="flex flex-col gap-3">
              {i.insights.map((t) => (
                <li key={t} className="flex gap-3 text-base leading-relaxed">
                  <Sparkles className="mt-1 size-4.5 shrink-0 text-brand" />{t}
                </li>
              ))}
            </ul>
            {isB && (i.forecast_mape !== undefined || i.benchmark) && (
              <div className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                {i.forecast_mape !== undefined && (
                  <div><div className="text-2xl font-bold tabular-nums">≈ {Math.max(0, Math.round(100 - i.forecast_mape * 100))} %</div><div className="text-caption text-ink-2">точность прогноза за 2 недели</div></div>
                )}
                {i.benchmark && (
                  <div><div className="text-2xl font-bold tabular-nums">{i.benchmark.rank} из {i.benchmark.total}</div><div className="text-caption text-ink-2">место в пилоте по росту выручки{i.benchmark.growth_pct !== undefined ? ` (${fmtPct(i.benchmark.growth_pct)})` : ""}</div></div>
                )}
              </div>
            )}
          </Panel>
        )}

        {i?.period && i.monthly_expenses !== undefined && (
          <Panel title="Экономика за 30 дней" subtitle="Сколько остаётся после обязательных платежей" className="lg:col-span-12">
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="divide-y divide-line lg:col-span-4">
                <Row label="Заработали" value={fmtMoney(i.period.current.revenue)} />
                <Row label="Обязательные платежи" value={`−${fmtMoney(i.monthly_expenses)}`} />
                <Row label="Осталось" value={fmtMoney(i.period.current.revenue - i.monthly_expenses)} strong />
                {i.margin_pct !== undefined && <Row label="Маржа после платежей" value={fmtPct(i.margin_pct)} />}
                {i.break_even_daily !== undefined && <Row label="Нужно зарабатывать в день" value={fmtMoney(i.break_even_daily)} />}
                {i.days_above_break_even !== undefined && i.profit_series && (
                  <Row label="Дней в плюсе" value={`${i.days_above_break_even} из ${i.profit_series.length}`} />
                )}
              </div>
              {i.profit_series && i.profit_series.length > 0 && (
                <div className="lg:col-span-8">
                  <div className="mb-2 text-[15px] font-semibold text-ink-2">Прибыль по дням: выручка минус доля платежей</div>
                  <MetricChart data={i.profit_series} dataKey="profit" bySign format={fmtMoney} formatAxis={fmtMoneyCompact} seriesLabel="Прибыль" />
                </div>
              )}
            </div>
          </Panel>
        )}

        <Panel title="Отчёты" subtitle="Для бухгалтера, банка или своего учёта" className="lg:col-span-12">
          <div className="flex flex-wrap items-end gap-4">
            {isB && (
              <>
                <div>
                  <label className="label" htmlFor="an-month">Месяц</label>
                  <input id="an-month" type="month" className="input" value={month} max={todayISO().slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />
                </div>
                <a className="btn-primary" href={`/api/report/monthly?month=${month}`} download>
                  <FileText className="size-4.5" /> Отчёт за месяц
                </a>
              </>
            )}
            <a className="btn-ghost" href={`/api/analytics/export?from=${from}&to=${to}`} download>
              <Download className="size-4.5" /> Данные за период, CSV
            </a>
          </div>
        </Panel>
      </div>
    </>
  );
}
