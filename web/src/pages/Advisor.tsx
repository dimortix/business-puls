import { balanceValue } from "../components/StatementBalance";
import { Eraser, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, loadUser } from "../api/client";
import type { Dashboard, Insights, PublicConfig } from "../api/types";
import { useApi } from "../api/useApi";
import { PageHeader, Panel, Row } from "../components/Bits";
import { zones } from "../components/PulseHero";
import { fmtDateLong, fmtMoney, fmtPct } from "../lib/format";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  source?: "rules" | "llm";
}

const suggestions = [
  "Почему у меня такой индекс здоровья?",
  "Как избежать кассового разрыва?",
  "Как поднять средний чек?",
  "На чём можно сэкономить?",
];

const storageKey = () => `ap_chat_${loadUser()?.phone ?? "anon"}`;

/* Что советник знает о бизнесе: та же сводка, которую сервер подставляет модели. */
function Context() {
  const d = useApi<Dashboard>("/api/dashboard").data;
  const i = useApi<Insights>("/api/insights").data;
  if (!d) return null;
  return (
    <div className="divide-y divide-line">
      {d.health_index !== undefined && d.health_status && (
        <Row label="Индекс здоровья" value={`${d.health_index} из 100, ${zones[d.health_status].label.toLowerCase()}`} />
      )}
      {d.current_balance !== undefined && <Row label={d.balance_from_statement ? "Из выписки" : "Расчётный остаток"} value={balanceValue(d)} />}
      {d.monthly_expenses !== undefined && <Row label="Платежи в месяц" value={fmtMoney(d.monthly_expenses)} />}
      <Row label="Кассовый разрыв" value={d.cash_gap_date ? fmtDateLong(d.cash_gap_date) : d.has_forecast ? "не ожидается" : "нет прогноза"} />
      {i?.period && <Row label="Выручка за 30 дней" value={fmtMoney(i.period.current.revenue)} />}
      {i?.period?.revenue_delta !== undefined && <Row label="К прошлым 30 дням" value={fmtPct(i.period.revenue_delta)} />}
    </div>
  );
}

export default function Advisor() {
  const config = useApi<PublicConfig>("/api/public-config").data;
  const [messages, setMessages] = useState<ChatMsg[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey()) ?? "[]") as ChatMsg[];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem(storageKey(), JSON.stringify(messages.slice(-40)));
    if (messages.length) bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setError("");
    setInput("");
    const next: ChatMsg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setBusy(true);
    try {
      const resp = await api<{ reply: string; source: ChatMsg["source"] }>("/api/chat", { method: "POST", body: JSON.stringify({ messages: next.slice(-12) }) });
      setMessages((m) => [...m, { role: "assistant", content: resp.reply, source: resp.source }]);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 429) setError("Лимит 40 вопросов в час исчерпан. Попробуйте позже.");
      else setError("Советник не ответил. Попробуйте ещё раз.");
      setMessages(messages); // реплика возвращается в поле ввода
      setInput(content);
    } finally {
      setBusy(false);
    }
  }


  return (
    <>
      <PageHeader
        title="Советник"
        subtitle="Задайте вопрос о своём бизнесе. Ответы учитывают данные последней выписки."
        actions={messages.length > 0 && !busy && (
          <button className="btn-ghost" onClick={() => setMessages([])}><Eraser className="size-4.5" /> Новый диалог</button>
        )}
      />
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <section className="card flex min-h-[60dvh] min-w-0 flex-col lg:col-span-8">
          <div className="flex flex-1 flex-col gap-3 p-5 lg:p-6">
            {messages.length === 0 && (
              <div>
                <p className="text-base text-ink-2">{config?.llm_enabled === false ? "Доступны ответы по правилам сервиса. Выберите тему или напишите вопрос." : "С чего начнём?"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} className="chip !h-auto !whitespace-normal !text-[15px]" onClick={() => void send(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, k) => (
              <div
                key={k}
                className={`max-w-[85%] wrap-anywhere whitespace-pre-wrap rounded-2xl px-4 py-3 text-base leading-relaxed ${
                  m.role === "user" ? "self-end bg-brand text-white" : "self-start bg-bg"
                }`}
              >
                {m.role === "assistant" && m.source && (
                  <span className="mb-1 block text-caption font-medium text-brand">
                    {m.source === "rules" ? "По правилам сервиса" : "Ответ языковой модели"}
                  </span>
                )}
                {m.role === "assistant" ? m.content.replace(/\*\*([^*]+)\*\*/g, "$1") : m.content}
              </div>
            ))}
            {busy && <div className="self-start rounded-2xl bg-bg px-4 py-3 text-base text-ink-2" role="status">Советник думает…</div>}
            {error && <div className="self-start text-[15px] font-medium text-crit" role="alert">{error}</div>}
            <div ref={bottomRef} className="scroll-mb-48" />
          </div>
          <form
            className="sticky bottom-[84px] flex gap-2 border-t border-line bg-card p-4 lg:bottom-0 lg:rounded-b-[var(--radius-card)]"
            onSubmit={(e) => { e.preventDefault(); void send(input); }}
          >
            <input className="input flex-1" disabled={busy} placeholder="Спросите про свой бизнес…" aria-label="Вопрос советнику" value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} />
            <button className="btn-primary !px-4" disabled={busy || !input.trim()} aria-label="Отправить">
              <Send className="size-5" />
            </button>
          </form>
        </section>

        <div className="flex flex-col gap-5 lg:col-span-4">
          <Panel title="Что видит советник" subtitle="Показатели по данным личного кабинета">
            <Context />
          </Panel>
          <p className="px-1 text-caption text-ink-2">
            Советы рекомендательные и не гарантируют результат. Это не инвестиционная, налоговая или юридическая консультация.
          </p>
        </div>
      </div>
    </>
  );
}
