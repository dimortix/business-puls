import { CheckCircle2, Download, FileSpreadsheet, Upload, ChevronDown, Landmark } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, loadUser } from "../api/client";
import { useApi } from "../api/useApi";
import { Notice, PageHeader, Panel } from "../components/Bits";
import { addDaysISO } from "../lib/period";
import { todayISO } from "../lib/format";

type Account = { bank_name: string; account_id: string; mode: "manual_csv" };
type Report = { imported: number; skipped: number; days_updated: number; errors: string[] };

/** Пример выписки на три последних дня: его можно скачать и загрузить как есть. */
function sampleCSV(): string {
  const rows = ["date,amount,type"];
  for (let d = 3; d >= 1; d--) {
    const date = addDaysISO(todayISO(), -d);
    rows.push(`${date},1250.00,income`, `${date},860.50,income`, `${date},1490.00,income`);
  }
  rows.push(`${addDaysISO(todayISO(), -1)},420.00,return`);
  return rows.join("\n") + "\n";
}

const formatRows = [
  ["Дата", "date", "01.10.2026 или 2026-10-01"],
  ["Сумма", "amount", "Положительное число, например 1500.00 или 1 500,00"],
  ["Тип", "type", "Оплата (приход или income) либо возврат (возврат или return)"],
];

export default function Import() {
  const isB = loadUser()?.group_type === "B";
  const account = useApi<Account>("/api/my/bank-account");
  const [bankName, setBankName] = useState("");
  const [accountID, setAccountID] = useState("");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<(Report & { name: string }) | null>(null);
  const [bankError, setBankError] = useState("");
  const [saved, setSaved] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (account.data) {
      setBankName(account.data.bank_name);
      setAccountID(account.data.account_id);
    }
  }, [account.data]);

  async function upload(file: File) {
    if (busy) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await api<Report>("/api/my/bank-statement", { method: "POST", body: form });
      setReport({ ...r, name: file.name });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError("Этот файл уже загружен. Повторная загрузка удвоила бы выручку за эти дни, поэтому мы её не приняли.");
      } else {
        setError(err instanceof ApiError ? `Файл не загружен: ${err.message}` : "Не удалось загрузить выписку");
      }
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSaved("");
    setBankError("");
    try {
      await api<Account>("/api/my/bank-account", { method: "PUT", body: JSON.stringify({ bank_name: bankName, account_id: accountID }) });
      setSaved("Реквизиты сохранены");
      account.reload();
    } catch (err) {
      setBankError(err instanceof ApiError ? err.message : "Не удалось сохранить реквизиты");
    }
  }

  return (
    <>
      <PageHeader
        title="Импорт данных"
        subtitle="Выгрузите оплаты и возвраты из интернет-банка в формате CSV."
        actions={
          <a className="btn-ghost" href={"data:text/csv;charset=utf-8," + encodeURIComponent(sampleCSV())} download="пример_выписки.csv">
            <Download className="size-4.5" /> Скачать пример
          </a>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
          <label
            className="dropzone flex cursor-pointer flex-col items-center justify-center px-5 py-10 text-center sm:py-14"
            aria-busy={busy}
            data-over={over}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              const f = e.dataTransfer.files[0];
              if (f) void upload(f);
            }}
          >
            <span className="file-icon" aria-hidden><FileSpreadsheet className="size-9" strokeWidth={1.6} /></span>
            <span className="mt-6 text-[22px] font-semibold tracking-tight">{busy ? "Загрузка выписки…" : "Выписка по счёту"}</span>
            <span className="mt-1 text-[15px] text-ink-2">Перетащите сюда файл CSV до 10 МБ</span>
            <span className="btn-primary mt-6"><Upload className="size-4.5" /> Выбрать файл</span>
            <input
              ref={input}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              aria-label="Выбрать CSV-файл выписки"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
          </label>

          {!report && !error && (
            <p className="px-1 text-sm leading-relaxed text-ink-2">После загрузки проверьте суммы в разделе «Операции».
              {isB && <> Аренду, зарплаты и закупки добавьте отдельно в разделе <Link className="link" to="/expenses">«Расходы»</Link>.</>}
            </p>
          )}
          {error && <Notice tone="error">{error}</Notice>}

          {report && (
            <Panel>
              <div className="flex items-start gap-3" role="status">
                <CheckCircle2 className="size-8 shrink-0 text-good" />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-semibold">Выписка загружена</div>
                  <div className="mt-0.5 truncate text-[15px] text-ink-2">{report.name}</div>
                  <div className="mt-4 flex flex-wrap gap-4">
                    <div><div className="text-2xl font-bold tabular-nums">{report.imported}</div><div className="text-caption text-ink-2">операций</div></div>
                    <div><div className="text-2xl font-bold tabular-nums">{report.days_updated}</div><div className="text-caption text-ink-2">дней обновлено</div></div>
                    <div><div className="text-2xl font-bold tabular-nums">{report.skipped}</div><div className="text-caption text-ink-2">пропущено</div></div>
                  </div>
                  {report.errors?.length > 0 && (
                    <ul className="mt-4 list-disc pl-5 text-[15px] text-ink-2">
                      {report.errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}
                    </ul>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link to="/" className="btn-primary">Открыть обзор</Link>
                    <Link to="/operations" className="btn-ghost">Посмотреть операции</Link>
                  </div>
                </div>
              </div>
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <Panel title="Формат выписки" subtitle="Укажите заголовки на русском или английском языке.">
            <dl className="divide-y divide-line">
              {formatRows.map(([name, key, text]) => (
                <div key={key} className="grid grid-cols-[5.5rem_1fr] gap-3 py-3">
                  <dt className="font-semibold">{name}<span className="block text-caption font-normal text-ink-2">{key}</span></dt>
                  <dd className="text-ink-2">{text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 rounded-xl bg-bg p-3.5 text-sm text-ink-2">
              Разделяйте колонки запятой или точкой с запятой. Если в сумме есть запятая, удобнее использовать точку с запятой.
            </p>
          </Panel>

          <details className="group card p-5 lg:p-6">
            <summary className="flex list-none items-center gap-3 font-semibold"><Landmark className="size-5 text-brand" /> Банк и счёт <ChevronDown className="ml-auto size-5 group-open:rotate-180" /></summary>
            <p className="mt-2 text-[15px] text-ink-2">
              Реквизиты сохраняются в профиле. Для загрузки выписки они необязательны. Автоматического обмена с банком нет.
            </p>
            <form onSubmit={saveAccount} className="mt-4 flex flex-col gap-4">
              <div>
                <label className="label" htmlFor="bank">Банк</label>
                <input id="bank" className="input" value={bankName} onChange={(e) => setBankName(e.target.value)} minLength={2} maxLength={120} required placeholder="Например, Т-Банк" />
              </div>
              <div>
                <label className="label" htmlFor="acc">Номер счёта</label>
                <input id="acc" className="input tabular-nums" value={accountID} onChange={(e) => setAccountID(e.target.value)} minLength={5} maxLength={50} required placeholder="40702…" />
              </div>
              {bankError && <Notice tone="error">{bankError}</Notice>}
              {saved && <Notice tone="good">{saved}</Notice>}
              <button className="btn-ghost self-start">Сохранить реквизиты</button>
            </form>
          </details>
        </div>
      </div>
    </>
  );
}
