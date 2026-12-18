import { PartyPopper } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Advice as AdviceItem } from "../api/types";
import { useApi } from "../api/useApi";
import AdviceCard, { sortAdvice } from "../components/AdviceCard";
import { EmptyState, Notice, PageHeader, Panel, Segmented, Spinner } from "../components/Bits";

type Tab = "active" | "done" | "all";

export default function Advice() {
  const res = useApi<{ items: AdviceItem[] }>("/api/advice?status=all");
  const [items, setItems] = useState<AdviceItem[] | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [note, setNote] = useState("");
  useEffect(() => { if (res.data) setItems(res.data.items ?? []); }, [res.data]);

  if (res.error) return <Notice tone="error">{res.error}</Notice>;
  if (!items) return <Spinner />;

  const active = items.filter((a) => !a.was_action_taken);
  const done = items.filter((a) => a.was_action_taken);
  const shown = sortAdvice(tab === "active" ? active : tab === "done" ? done : items);

  async function markDone(id: number) {
    setItems((list) => list && list.map((a) => (a.id === id ? { ...a, was_action_taken: true } : a)));
    try {
      await api(`/api/advice/${id}/done`, { method: "POST" });
      setNote("Отмечено как выполненное. Совет перенесён в «Выполненные».");
    } catch {
      setNote("");
      res.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="Советы"
        subtitle="Что сделать по цифрам вашего бизнеса. Советы появляются после каждого пересчёта."
        actions={
          <Segmented label="Какие советы" value={tab} onChange={setTab}
            options={[{ value: "active", label: `Актуальные · ${active.length}` }, { value: "done", label: `Выполненные · ${done.length}` }, { value: "all", label: `Все · ${items.length}` }]} />
        }
      />
      {note && <div className="mb-5"><Notice tone="good">{note}</Notice></div>}
      {shown.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<PartyPopper className="size-7" />}
            title={tab === "active" ? "Актуальных советов нет" : "Здесь пока пусто"}
            text={tab === "active" ? "Показатели в норме. Если что-то пойдёт не так, совет появится здесь, а тревога придёт в Telegram." : undefined}
          />
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((a) => <AdviceCard key={a.id} advice={a} onDone={markDone} />)}
        </div>
      )}
    </>
  );
}
