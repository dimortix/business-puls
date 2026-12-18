import { useRef, useState } from "react";
import { api, ApiError } from "../api/client";
import type { Dashboard } from "../api/types";
import { fmtDateLong, fmtMoneyExact } from "../lib/format";

export function balanceValue(data: Dashboard) {
  if (data.current_balance === undefined) return "—";
  return (data.balance_from_statement ? "" : "≈ ") + fmtMoneyExact(data.current_balance);
}

export function StatementBalance({ data, onSave }: { data: Dashboard; onSave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const date = data.balance_date;
  if (!date) return null;
  const fromStatement = data.balance_from_statement;
  const dateLabel = fmtDateLong(date) + " " + date.slice(0, 4);

  async function save(clear = false) {
    if (saving) return;
    const value = amount.replace(/\s/g, "").replace(",", ".");
    if (!clear && !/^-?\d{1,12}(\.\d{1,2})?$/.test(value)) {
      setError("Укажите сумму в рублях, например 12500,50.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api("/api/my/statement-balance", {
        method: clear ? "DELETE" : "PUT",
        body: JSON.stringify({ date, amount: clear ? undefined : value }),
      });
      dialog.current?.close();
      onSave();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Не удалось сохранить остаток. Проверьте соединение.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button className="link text-left" onClick={() => {
        setAmount(fromStatement ? String(data.current_balance).replace(".", ",") : "");
        setError("");
        dialog.current?.showModal();
      }}>{fromStatement ? "Изменить сумму" : "Указать остаток из выписки"}</button>
      <dialog ref={dialog} className="dialog text-base font-normal" aria-labelledby="balance-title"
        onCancel={e => { if (saving) e.preventDefault(); }}>
        <form className="grid gap-4 p-5 sm:p-7" onSubmit={e => { e.preventDefault(); void save(); }}>
          <h2 className="text-xl font-semibold" id="balance-title">Остаток на {dateLabel}</h2>
          <p className="text-ink-2">Укажите сумму на счёте на конец последнего дня выписки. Прогноз начнётся с неё. Все платежи до этой даты включительно уже учтены в сумме.</p>
          <label className="grid gap-1.5 font-medium">
            Остаток по выписке, ₽
            <input id="closing-balance" className="input" inputMode="decimal" placeholder="0,00" autoComplete="off"
              value={amount} maxLength={24} onChange={e => setAmount(e.target.value)} required disabled={saving} />
          </label>
          <p className="text-sm text-ink-2">Без этой суммы сервис оценивает остаток по поступлениям, возвратам и расходам. Когда в выписке появится новая дата, остаток нужно указать заново.</p>
          {error && <p role="alert" className="text-crit">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Пересчёт…" : "Сохранить"}</button>
            <button type="button" className="btn-ghost" disabled={saving} onClick={() => dialog.current?.close()}>Отмена</button>
          </div>
          {fromStatement && <button className="link text-left" type="button" disabled={saving} onClick={() => void save(true)}>Вернуться к расчётной оценке</button>}
        </form>
      </dialog>
    </>
  );
}
