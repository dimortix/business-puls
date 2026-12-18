import { ArrowLeftRight, Download, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { OperationsPage } from "../api/types";
import { useApi } from "../api/useApi";
import { EmptyState, Notice, PageHeader, Panel, Segmented, Spinner } from "../components/Bits";
import { OperationRow } from "../components/OperationsCard";
import { fmtDayHeader, fmtMoney, plural } from "../lib/format";
import { groupByDay } from "../lib/period";

const PAGE = 50;
type Kind = "" | "income" | "return";

export default function Operations() {
  const [params, setParams] = useSearchParams();
  const type = (params.get("type") ?? "") as Kind;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const min = params.get("min") ?? "";
  const max = params.get("max") ?? "";
  const page = Math.max(0, Number(params.get("page") ?? 0) || 0);
  const [minDraft, setMinDraft] = useState(min);
  const [maxDraft, setMaxDraft] = useState(max);
  useEffect(() => { setMinDraft(min); setMaxDraft(max); }, [min, max]);

  const q = new URLSearchParams({ limit: String(PAGE), offset: String(page * PAGE) });
  for (const [k, v] of Object.entries({ type, from, to, min, max })) if (v) q.set(k, v);
  const ops = useApi<OperationsPage>(`/api/my/operations?${q}`);

  /** Меняем фильтр и возвращаемся на первую страницу. */
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };
  const filtered = Boolean(type || from || to || min || max);
  const data = ops.data;
  const groups = data ? groupByDay(data.items, data.days) : [];
  const shownFrom = page * PAGE + 1;
  const shownTo = page * PAGE + (data?.items.length ?? 0);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Операции"
        subtitle="Все оплаты и возвраты из загруженных выписок"
        actions={<a className="btn-ghost" href={`/api/analytics/export${from || to ? `?from=${from}&to=${to}` : ""}`} download><Download className="size-4.5" /> Итоги по дням, CSV</a>}
      />

      <Panel className="mb-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="label">Тип</span>
            <Segmented label="Тип операций" value={type} onChange={(v) => set({ type: v })}
              options={[{ value: "", label: "Все" }, { value: "income", label: "Оплаты" }, { value: "return", label: "Возвраты" }]} />
          </div>
          <div>
            <label className="label" htmlFor="op-from">С</label>
            <input id="op-from" type="date" className="input" value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="op-to">По</label>
            <input id="op-to" type="date" className="input" value={to} min={from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </div>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); set({ min: minDraft, max: maxDraft }); }}>
            <div>
              <label className="label" htmlFor="op-min">Сумма от, ₽</label>
              <input id="op-min" type="number" min={0} className="input !w-32" value={minDraft} onChange={(e) => setMinDraft(e.target.value)} onBlur={() => minDraft !== min && set({ min: minDraft })} />
            </div>
            <div>
              <label className="label" htmlFor="op-max">до, ₽</label>
              <input id="op-max" type="number" min={0} className="input !w-32" value={maxDraft} onChange={(e) => setMaxDraft(e.target.value)} onBlur={() => maxDraft !== max && set({ max: maxDraft })} />
            </div>
            <button className="sr-only">Применить</button>
          </form>
          {filtered && (
            <button type="button" className="btn-ghost" onClick={() => setParams({}, { replace: true })}>Сбросить</button>
          )}
        </div>
      </Panel>

      {ops.error && <Notice tone="error">{ops.error}</Notice>}
      {!data && !ops.error && <Spinner />}

      {data && data.total === 0 && (
        <Panel>
          {filtered ? (
            <EmptyState icon={<SearchX className="size-7" />} title="Под фильтр ничего не подошло"
              action={<button className="btn-ghost" onClick={() => setParams({}, { replace: true })}>Сбросить фильтры</button>} />
          ) : (
            <EmptyState icon={<ArrowLeftRight className="size-7" />} title="Операций пока нет" text="Они появятся после загрузки выписки."
              action={<Link to="/import" className="btn-primary">Загрузить выписку</Link>} />
          )}
        </Panel>
      )}

      {data && data.total > 0 && (
        <>
          <p className="mb-4 text-base text-ink-2" aria-live="polite">
            Найдено <b className="text-ink">{data.total.toLocaleString("ru-RU")}</b> {plural(data.total, "операция", "операции", "операций")}
            {data.income_sum > 0 && <>, оплаты <b className="text-good tabular-nums">+{fmtMoney(data.income_sum)}</b></>}
            {data.return_sum > 0 && <>, возвраты <b className="text-crit tabular-nums">−{fmtMoney(data.return_sum)}</b></>}
          </p>
          <div className="flex flex-col gap-5" style={{ opacity: ops.loading ? 0.6 : 1 }}>
            {groups.map((g) => (
              <Panel key={g.date + g.items[0].paid_at}
                title={fmtDayHeader(g.date)}
                actions={g.total && (
                  <span className="text-[15px] text-ink-2 tabular-nums">
                    +{fmtMoney(g.total.income)}{g.total.returns > 0 && <> · возвраты −{fmtMoney(g.total.returns)}</>} · {g.total.count} {plural(g.total.count, "операция", "операции", "операций")}
                  </span>
                )}>
                <div className="-my-3 divide-y divide-line">
                  {g.items.map((op, k) => <OperationRow key={op.paid_at + k} op={op} />)}
                </div>
              </Panel>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[15px] text-ink-2">Показано {shownFrom}–{shownTo} из {data.total.toLocaleString("ru-RU")}</span>
            <div className="flex gap-2">
              <button className="btn-ghost" disabled={page === 0} onClick={() => set({ page: page > 1 ? String(page - 1) : "" })}>Назад</button>
              <button className="btn-ghost" disabled={shownTo >= data.total} onClick={() => set({ page: String(page + 1) })}>Дальше</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
