import { Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { FixedExpenseItem, MyExpenses } from "../api/types";
import { useApi } from "../api/useApi";
import { Dialog, EmptyState, Kpi, Notice, PageHeader, Panel, Segmented, Spinner } from "../components/Bits";
import { fmtDateLong, fmtDateShort, fmtMoney, fmtMoneyCompact, todayISO } from "../lib/format";

const categories = [
  { key: "rent", label: "Аренда", color: "#0c7358" },
  { key: "salary", label: "Зарплаты", color: "#273730" },
  { key: "supplies", label: "Закупки", color: "#66ae94" },
  { key: "taxes", label: "Налоги", color: "#be8125" },
  { key: "loan", label: "Кредиты", color: "#805193" },
  { key: "utilities", label: "Коммуналка", color: "#c87568" },
  { key: "other", label: "Прочее", color: "#828784" },
];
const cat = (k: string) => categories.find((c) => c.key === k) ?? categories[categories.length - 1];

/** Ближайшая дата платежа по дню месяца (31 в коротком месяце — последний день). */
function nextDue(day: number, from = todayISO()): string {
  const [y, m, d] = from.split("-").map(Number);
  const pick = (yy: number, mm: number) => {
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
  };
  return Math.min(day, new Date(Date.UTC(y, m, 0)).getUTCDate()) >= d ? pick(y, m) : m === 12 ? pick(y + 1, 1) : pick(y, m + 1);
}

type Form = { kind: "fixed" | "one-off"; description: string; amount: string; due: string; date: string; category: string; editing?: boolean };
const empty: Form = { kind: "fixed", description: "", amount: "", due: "", date: todayISO(), category: "rent" };

export default function Expenses() {
  const exp = useApi<MyExpenses>("/api/my/expenses");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (exp.error) return <Notice tone="error">{exp.error}</Notice>;
  if (!exp.data) return <Spinner />;
  const fixed = exp.data.fixed ?? [];
  const oneOff = exp.data.one_off ?? [];
  const month = todayISO().slice(0, 7);
  const oneOffMonth = oneOff.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0);
  const upcoming = fixed.map((e) => ({ e, date: nextDue(e.due_day_of_month) })).sort((a, b) => a.date.localeCompare(b.date))[0];
  const byCat = categories
    .map((c) => ({ ...c, sum: fixed.filter((e) => cat(e.category).key === c.key).reduce((s, e) => s + e.amount, 0) }))
    .filter((c) => c.sum > 0);
  const total = exp.data.monthly_total;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError("");
    try {
      if (form.kind === "fixed") {
        await api("/api/my/expenses/fixed", { method: "POST", body: JSON.stringify({ description: form.description.trim(), amount: Number(form.amount), due_day_of_month: Number(form.due), category: form.category }) });
      } else {
        await api("/api/my/expenses/one-off", { method: "POST", body: JSON.stringify({ description: form.description.trim(), amount: Number(form.amount), date: form.date, category: form.category }) });
      }
      setDone(form.editing ? `Платёж «${form.description.trim()}» изменён. Прогноз пересчитан.` : `Расход «${form.description.trim()}» добавлен. Прогноз пересчитан.`);
      setForm(null);
      exp.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }

  async function remove(url: string, name: string) {
    if (!confirm(`Удалить «${name}»?`)) return;
    await api(url, { method: "DELETE" });
    setDone(`«${name}» удалён. Прогноз пересчитан.`);
    exp.reload();
  }

  const edit = (e: FixedExpenseItem) =>
    setForm({ kind: "fixed", description: e.description, amount: String(e.amount), due: String(e.due_day_of_month), date: todayISO(), category: cat(e.category).key, editing: true });

  return (
    <>
      <PageHeader
        title="Расходы"
        subtitle="Обязательные платежи и разовые траты. Все они учитываются в прогнозе денег и кассового разрыва."
        actions={<button className="btn-primary" onClick={() => { setError(""); setForm({ ...empty }); }}><Plus className="size-4.5" /> Добавить расход</button>}
      />

      {done && <div className="mb-5"><Notice tone="good">{done}</Notice></div>}

      <div className="grid gap-5 sm:grid-cols-3">
        <Kpi label="Обязательные в месяц" value={`${fmtMoneyCompact(total)} ₽`} hint={`${fixed.length} регулярных платежей`} />
        <Kpi label="Разовые в этом месяце" value={`${fmtMoneyCompact(oneOffMonth)} ₽`} />
        <Kpi label="Ближайший платёж" value={upcoming ? fmtDateShort(upcoming.date) : "—"} hint={upcoming ? `${upcoming.e.description}, ${fmtMoney(upcoming.e.amount)}` : undefined} />
      </div>

      {byCat.length > 0 && (
        <Panel title="Куда уходят деньги каждый месяц" className="mt-5">
          <div className="flex h-4 overflow-hidden rounded-full" aria-hidden>
            {byCat.map((c) => <div key={c.key} style={{ width: `${(c.sum / total) * 100}%`, background: c.color }} />)}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {byCat.map((c) => (
              <li key={c.key} className="flex items-center gap-2 text-[15px]">
                <span className="size-3 rounded-full" style={{ background: c.color }} />
                {c.label} <b className="tabular-nums">{fmtMoney(c.sum)}</b>
                <span className="text-ink-2">{Math.round((c.sum / total) * 100)} %</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Panel title="Регулярные платежи" subtitle="Повторяются каждый месяц" className="xl:col-span-7">
          {fixed.length === 0 ? (
            <EmptyState icon={<Receipt className="size-7" />} title="Пока нет платежей" text="Добавьте аренду, зарплаты, кредит: без них прогноз денег неполный." />
          ) : (
            <div className="-mx-3 overflow-x-auto">
              <table className="table">
                <thead><tr><th>Платёж</th><th>Категория</th><th>Когда</th><th className="num">Сумма</th><th><span className="sr-only">Действия</span></th></tr></thead>
                <tbody>
                  {fixed.map((e) => (
                    <tr key={e.description}>
                      <td className="font-medium">{e.description}</td>
                      <td className="whitespace-nowrap text-ink-2"><span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: cat(e.category).color }} />{cat(e.category).label}</td>
                      <td className="whitespace-nowrap">{e.due_day_of_month}-го числа</td>
                      <td className="num font-semibold">{fmtMoney(e.amount)}</td>
                      <td className="whitespace-nowrap text-right">
                        <button className="icon-btn" aria-label={`Изменить «${e.description}»`} onClick={() => edit(e)}><Pencil className="size-4.5" /></button>
                        <button className="icon-btn hover:!text-crit" aria-label={`Удалить «${e.description}»`} onClick={() => void remove(`/api/my/expenses/fixed?description=${encodeURIComponent(e.description)}`, e.description)}><Trash2 className="size-4.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3}>Итого в месяц</td><td className="num">{fmtMoney(total)}</td><td /></tr></tfoot>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Разовые расходы" subtitle="Закупки, ремонт, налоги; будущие учитываются в прогнозе" className="xl:col-span-5">
          {oneOff.length === 0 ? (
            <p className="text-[15px] text-ink-2">Разовых расходов пока нет.</p>
          ) : (
            <ul className="divide-y divide-line">
              {oneOff.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{e.description}</span>
                      {e.date > todayISO() && <span className="badge bg-brand-soft text-brand">запланирован</span>}
                    </div>
                    <div className="text-caption text-ink-2">{cat(e.category).label}, {fmtDateLong(e.date)}</div>
                  </div>
                  <div className="shrink-0 font-semibold tabular-nums">{fmtMoney(e.amount)}</div>
                  <button className="icon-btn hover:!text-crit" aria-label={`Удалить «${e.description}»`} onClick={() => void remove(`/api/my/expenses/one-off/${e.id}`, e.description)}><Trash2 className="size-4.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Dialog open={form !== null} onClose={() => setForm(null)} title={form?.editing ? "Изменить платёж" : "Добавить расход"}>
        {form && (
          <form onSubmit={save} className="flex flex-col gap-4">
            {!form.editing && (
              <Segmented label="Тип расхода" value={form.kind} onChange={(kind) => setForm({ ...form, kind, category: kind === "fixed" ? "rent" : "supplies" })}
                options={[{ value: "fixed", label: "Каждый месяц" }, { value: "one-off", label: "Разовый" }]} />
            )}
            <div>
              <label className="label" htmlFor="ex-name">Название</label>
              <input id="ex-name" className="input" required maxLength={100} readOnly={form.editing} placeholder={form.kind === "fixed" ? "Аренда помещения" : "Закупка кофе"} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="ex-amount">Сумма, ₽</label>
                <input id="ex-amount" className="input tabular-nums" type="number" min={1} step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              {form.kind === "fixed" ? (
                <div>
                  <label className="label" htmlFor="ex-due">День месяца</label>
                  <input id="ex-due" className="input" type="number" min={1} max={31} required value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />
                </div>
              ) : (
                <div>
                  <label className="label" htmlFor="ex-date">Дата</label>
                  <input id="ex-date" className="input" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
              )}
            </div>
            <div>
              <label className="label" htmlFor="ex-cat">Категория</label>
              <select id="ex-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="mt-1 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Отмена</button>
              <button className="btn-primary" disabled={busy}>{form.editing ? "Сохранить" : "Добавить"}</button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
