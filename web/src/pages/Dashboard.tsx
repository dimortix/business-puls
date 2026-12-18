import { ArrowUpRight, CalendarDays, ChevronRight, FlaskConical, Lightbulb, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api, loadUser } from "../api/client";
import type { Advice, Analytics, Dashboard as DashboardData, Insights, OperationsPage } from "../api/types";
import { useApi } from "../api/useApi";
import AdviceCard, { sortAdvice } from "../components/AdviceCard";
import AccountSummary from "../components/AccountSummary";
import { Waves } from "../components/Brand";
import BalanceChart from "../components/BalanceChart";
import { EmptyState, Kpi, Notice, PageHeader, Panel, Segmented, Spinner } from "../components/Bits";
import ForecastChart from "../components/ForecastChart";
import MetricChart from "../components/MetricChart";
import OperationsList from "../components/OperationsCard";
import PulseHero from "../components/PulseHero";
import { fmtDateLong, fmtDateShort, fmtMoney, fmtMoneyCompact, plural, todayISO } from "../lib/format";
import { addDaysISO, change, inRange, spanDays, summarize } from "../lib/period";

/** Вывод одной фразой: что значит индекс для денег владельца. */
function verdict(d: DashboardData): string {
  if (d.cash_gap_date) {
    const days = spanDays(todayISO(), d.cash_gap_date) - 1;
    const date = fmtDateLong(d.cash_gap_date);
    if (days < 0) return `Прогноз указывал на риск разрыва ${date}. Обновите выписку.`;
    const when = days === 0 ? "сегодня" : days === 1 ? "завтра" : date;
    return `Возможен кассовый разрыв ${when}. Проверьте ближайшие платежи.`;
  }
  if (!d.monthly_expenses) return "Добавьте регулярные платежи, чтобы учесть их в прогнозе.";
  if (d.health_status === "ok") return "По прогнозу денег хватит на ближайшие платежи.";
  return "Запас денег небольшой. Проверьте расходы и прогноз выручки.";
}

/** Выручка за последние 7 дней с данными и за 7 дней до них. */
function weekCompare(a: Analytics | null) {
  const days = a?.days ?? [];
  if (!days.length) return null;
  const last = days[days.length - 1].date;
  const currentDays = inRange(days, addDaysISO(last, -6), last);
  const cur = summarize(currentDays);
  const prevDays = inRange(days, addDaysISO(last, -13), addDaysISO(last, -7));
  const prev = summarize(prevDays);
  const cov = prevDays.length / 7;
  return { cur, delta: change(cur.net, prev.net, cov), checkDelta: change(cur.avgCheck, prev.avgCheck, cov), days: currentDays };
}

export default function Dashboard() {
  const user = loadUser();
  const isB = user?.group_type === "B";
  const dash = useApi<DashboardData>("/api/dashboard");
  const syncProfile = useOutletContext<(profile: DashboardData["participant"]) => void>();
  const profile = dash.data?.participant;
  useEffect(() => {
    if (profile) syncProfile(profile);
  }, [profile, syncProfile]);
  const insights = useApi<Insights>("/api/insights");
  const advice = useApi<{ items: Advice[] }>(isB ? "/api/advice?status=active" : null);
  const lastDate = dash.data?.last_7_days.at(-1)?.date;
  const analytics = useApi<Analytics>(lastDate ? `/api/analytics?from=${addDaysISO(lastDate, isB ? -13 : -59)}&to=${lastDate}` : null);
  const opsA = useApi<OperationsPage>(isB ? null : "/api/my/operations?limit=5");
  const [actionError, setActionError] = useState("");
  const [view, setView] = useState<"balance" | "revenue">("balance");

  if (dash.error) return <Notice tone="error">{dash.error}</Notice>;
  if (!dash.data) return <Spinner />;
  const d = dash.data;
  const ins = insights.data;
  const week = weekCompare(analytics.data);
  const subtitle = (
    <span className="flex flex-col gap-x-4 gap-y-1 sm:flex-row sm:flex-wrap sm:items-center">
      {d.participant.name || "Мой бизнес"}
      {lastDate && <span className="inline-flex items-center gap-1.5 text-sm"><CalendarDays className="size-4" /> Данные по {fmtDateLong(lastDate)}</span>}
    </span>
  );
  const upload = <Link to="/import" className="btn-primary max-sm:!px-3" aria-label="Загрузить выписку"><Upload className="size-4.5" /><span className="hidden sm:inline">Загрузить выписку</span></Link>;
  const header = <PageHeader title="Обзор" subtitle={subtitle} actions={lastDate ? upload : undefined} />;

  const weekPanel = week && (
    <Kpi
      label="Выручка за неделю"
      value={`${fmtMoneyCompact(week.cur.net)} ₽`}
      delta={week.delta}
      deltaLabel="к прошлой неделе"
      hint={`${week.cur.transactions.toLocaleString("ru-RU")} ${plural(week.cur.transactions, "покупка", "покупки", "покупок")}, средний чек ${fmtMoney(week.cur.avgCheck)}`}
    />
  );

  if (!lastDate) {
    return (
      <>
        {header}
        <section className="relative isolate overflow-hidden rounded-[var(--radius-card)] bg-forest p-6 text-white sm:p-10">
          <div className="absolute inset-y-0 -right-10 -z-10 w-1/2 opacity-50"><Waves /></div>
          <h2 className="text-2xl font-semibold sm:text-3xl">Начните с выписки</h2>
          <p className="mt-3 max-w-md text-base text-white/85">
            {isB ? "Загрузите оплаты и возвраты в формате CSV. В обзоре появятся выручка, индекс здоровья и прогноз остатка." :
              "Загрузите оплаты и возвраты в формате CSV. В обзоре появятся выручка и последние операции."}
          </p>
          <Link className="btn-primary mt-6 !bg-mint !text-forest hover:!bg-white focus-visible:outline-white" to="/import">
            <Upload className="size-4.5" /> Загрузить выписку
          </Link>
        </section>
        {isB && <Link className="link mt-5 inline-flex items-center gap-1" to="/expenses">Добавить обязательные платежи <ChevronRight className="size-4" /></Link>}
      </>
    );
  }

  // контрольная группа пилота: только факты
  if (!isB || d.control_group) {
    if (analytics.error) return <Notice tone="error">{analytics.error}</Notice>;
    if (!analytics.data) return <Spinner />;
    const lastA = analytics.data?.days.at(-1)?.date ?? todayISO();
    const days30 = analytics.data ? inRange(analytics.data.days, addDaysISO(lastA, -29), lastA) : [];
    const prev30 = analytics.data ? inRange(analytics.data.days, addDaysISO(lastA, -59), addDaysISO(lastA, -30)) : [];
    const best = ins?.weekday_profile?.length ? ins.weekday_profile.reduce((a, b) => (b.avg_revenue > a.avg_revenue ? b : a)) : undefined;
    return (
      <>
        {header}
        <div className="mb-5">
          <Notice tone="info">
            <span className="inline-flex items-center gap-2"><FlaskConical className="size-4.5" />
              Вы в контрольной группе пилота. Доступна статистика по операциям.</span>
          </Notice>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {weekPanel}
          <Kpi label="Выручка за 30 дней" value={`${fmtMoneyCompact(summarize(days30).net)} ₽`} delta={change(summarize(days30).net, summarize(prev30).net, prev30.length / 30)} />
          {best && <Kpi label="Лучший день недели" value={best.label} hint={`в среднем ${fmtMoney(best.avg_revenue)} за 60 дней`} />}
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <Panel title="Выручка по дням" subtitle="за последние 30 дней" className="lg:col-span-8">
            <MetricChart data={days30} dataKey="net" format={fmtMoney} formatAxis={fmtMoneyCompact} seriesLabel="Выручка" />
          </Panel>
          <Panel title="Последние операции" className="lg:col-span-4" actions={<Link to="/operations" className="link text-sm">Все операции</Link>}>
            <OperationsList items={opsA.data?.items ?? []} showDate />
          </Panel>
        </div>
      </>
    );
  }

  if (!d.has_forecast || d.health_index === undefined || !d.health_status) {
    return (
      <>
        {header}
        <Panel>
          <EmptyState
            icon={<Upload className="size-7" />}
            title="Прогноз пока недоступен"
            text="Пока идёт расчёт, можно посмотреть операции и выручку."
            action={<Link to="/analytics" className="btn-ghost">Посмотреть выручку</Link>}
          />
        </Panel>
      </>
    );
  }

  const history = ins?.health_history ?? [];
  const prevIndex = history.length >= 2 ? history[history.length - 2].index : undefined;
  const threshold = (ins?.monthly_expenses ?? d.monthly_expenses ?? 0) * 0.2;
  const upcoming = (ins?.cash_calendar ?? []).filter((e) => e.date >= todayISO()).slice(0, 5);
  const top = sortAdvice(advice.data?.items ?? []).slice(0, 3);

  async function markDone(id: number) {
    setActionError("");
    try {
      await api(`/api/advice/${id}/done`, { method: "POST" });
      advice.reload();
    } catch {
      setActionError("Не удалось отметить совет. Повторите попытку.");
    }
  }

  if (!ins && !insights.error) return <Spinner />;
  const balanceAvailable = Boolean(ins?.balance_projection?.length);
  const chart = balanceAvailable ? view : "revenue";
  return (
    <>
      {header}
      <div className="overview-summary">
        <PulseHero index={d.health_index} status={d.health_status} verdict={verdict(d)}
          calculatedAt={d.calculated_at} previous={prevIndex} gap={d.cash_gap_date} />
        <AccountSummary data={d} week={week} runway={ins?.runway_days} onSave={() => { dash.reload(); insights.reload(); advice.reload(); }} />
      </div>
      {(insights.error || analytics.error) && <div className="mt-4"><Notice tone="error">{insights.error || analytics.error}</Notice></div>}

      <div className="overview-content">
        <Panel
          title={chart === "balance" ? "Деньги на 30 дней" : "Прогноз выручки"}
          subtitle={chart === "balance" ? "Остаток с учётом выручки и платежей" : "Последние 7 дней с данными и прогноз на 14 дней"}
          actions={balanceAvailable && (
            <Segmented label="Что показать" value={view} onChange={setView} options={[{ value: "balance", label: "Остаток" }, { value: "revenue", label: "Выручка" }]} />
          )}
        >
          {chart === "balance" && ins?.balance_projection ? (
            <BalanceChart series={ins.balance_projection} threshold={threshold} payments={ins.cash_calendar ?? []} height={242} />
          ) : (
            <ForecastChart fact={d.last_7_days} forecast={d.forecast ?? []} cashGapDate={d.cash_gap_date} height={242} />
          )}
          <Link to="/money#simulator" className="link mt-4 inline-flex items-center gap-1.5 text-sm">
            Рассчитать сценарий «Что если» <ArrowUpRight className="size-4" />
          </Link>
        </Panel>

        <Panel title="Ближайшие платежи" actions={<Link to="/expenses" className="link text-sm">Все расходы</Link>}>
          {insights.error ? <Notice tone="error">Не удалось загрузить платежи</Notice> : !ins ? <Spinner /> : upcoming.length === 0 ? (
            <div className="py-6 text-[15px] text-ink-2">
              <p>До конца прогнозного периода платежей нет.</p>
              <Link to="/expenses" className="link mt-3 inline-block">Добавить расход</Link>
            </div>
          ) : (
            <ul className="payment-list divide-y divide-line">
              {upcoming.map((e, k) => (
                <li key={e.date + k} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                  <time dateTime={e.date} className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-bg text-xs font-medium text-ink-2">
                    <span className="text-base leading-tight font-semibold text-ink">{Number(e.date.slice(-2))}</span>
                    {fmtDateShort(e.date).replace(/[0-9. ]/g, "")}
                  </time>
                  <div className="min-w-0 flex-1">
                    <div className="payment-line flex flex-wrap items-start justify-between gap-x-2 gap-y-0.5">
                      <div className="min-w-[7rem] flex-1 text-[15px] leading-snug font-medium wrap-anywhere">{e.description}</div>
                      <div className="text-[15px] font-semibold tabular-nums">−{fmtMoney(e.amount)}</div>
                    </div>
                    <div className={`mt-0.5 text-caption ${e.risk ? "text-crit" : "text-ink-2"}`}>
                      {e.risk ? "Ниже опасного уровня" : `Останется ≈ ${fmtMoneyCompact(e.balance_after)} ₽`}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Что сделать" actions={<Link to="/advice" className="link text-sm">Все советы</Link>}>
          {actionError && <Notice tone="error">{actionError}</Notice>}
          {advice.error ? <Notice tone="error">{advice.error}</Notice> : !advice.data ? <Spinner /> : top.length === 0 ? (
            <div className="flex items-center gap-3 text-[15px] text-ink-2">
              <Lightbulb className="size-5 text-good" /> Актуальных советов нет.
            </div>
          ) : (
            <div className="-my-4 divide-y divide-line">
              {top.map((a) => <AdviceCard key={a.id} advice={a} onDone={markDone} compact />)}
            </div>
          )}
        </Panel>

        <Panel title="Последние операции" actions={<Link to="/operations" className="link text-sm">Все операции</Link>}>
          <OperationsList items={(d.recent_operations ?? []).slice(0, 5)} showDate />
        </Panel>
      </div>
    </>
  );
}
