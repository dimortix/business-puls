import { Bell, CheckCircle2, LogOut, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loadUser, logout } from "../api/client";
import type { Dashboard } from "../api/types";
import { useApi } from "../api/useApi";
import { PageHeader, Panel, Row } from "../components/Bits";
import { getPushState, subscribePush, type PushState } from "../lib/push";

const pushText: Record<PushState | "loading", string> = {
  loading: "Проверяем…",
  unsupported: "Этот браузер не поддерживает уведомления. Подключите Telegram, тревога придёт туда.",
  disabled: "На этом сервере уведомления в браузере не настроены. Подключите Telegram, тревога придёт туда.",
  denied: "Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и обновите страницу.",
  ready: "Пришлём уведомление, если индекс здоровья опустится ниже 40 или ожидается кассовый разрыв.",
  subscribed: "Уведомления включены на этом устройстве.",
};

function PushRow() {
  const [state, setState] = useState<PushState | "loading">("loading");
  useEffect(() => {
    getPushState().then(setState).catch(() => setState("unsupported"));
  }, []);
  return (
    <div className="flex flex-wrap items-center gap-4 py-4">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-bg text-ink-2">
        <Bell className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-base font-semibold">Уведомления в браузере</div>
        <div className="text-[15px] text-ink-2">{pushText[state]}</div>
      </div>
      {state === "ready" && (
        <button className="btn-primary" onClick={() => void subscribePush().then(setState)}>Включить</button>
      )}
      {state === "subscribed" && <span className="badge bg-good-soft text-good"><CheckCircle2 className="size-4" /> Включены</span>}
    </div>
  );
}

export default function Settings() {
  const user = loadUser();
  const navigate = useNavigate();
  const isB = user?.group_type === "B";
  const dash = useApi<Dashboard>("/api/dashboard");
  const bank = useApi<{ bank_name: string; account_id: string }>("/api/my/bank-account");
  const bot = dash.data?.telegram_bot;
  const linked = dash.data?.telegram_linked;

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [dash.data]);

  return (
    <>
      <PageHeader title="Настройки" subtitle="Профиль, уведомления и как устроены расчёты" />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Panel title="Профиль">
          <div className="divide-y divide-line">
            <Row label="Бизнес" value={user?.name || "—"} />
            <Row label="Телефон" value={user?.phone || "—"} />
            <Row label="Доступ" value={isB ? "Полный: прогноз, советы, расходы" : "Контрольная группа пилота: только статистика"} />
            <Row label="Банк" value={bank.data?.bank_name || "не указан"} />
          </div>
          <button
            type="button"
            className="btn-danger mt-5"
            onClick={() => void logout().then(() => navigate("/login", { replace: true }))}
          >
            <LogOut className="size-4.5" /> Выйти
          </button>
        </Panel>

        <Panel title="Уведомления" subtitle="Куда придёт тревога, если с деньгами станет плохо">
          <div className="divide-y divide-line">
            {isB && <PushRow />}
            <div className="flex flex-wrap items-center gap-4 py-4">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-bg text-ink-2">
                <Send className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-semibold">Telegram</div>
                <div className="text-[15px] text-ink-2">
                  {linked
                    ? "Подключён: коды входа и тревожные сигналы приходят в Telegram."
                    : bot
                      ? "Коды входа и тревожные сигналы будут приходить в мессенджер."
                      : "Бот на этом сервере не настроен."}
                </div>
              </div>
              {linked ? (
                <span className="badge bg-good-soft text-good"><CheckCircle2 className="size-4" /> Подключён</span>
              ) : bot ? (
                <a className="btn-primary" href={`https://t.me/${bot}?start=link`} target="_blank" rel="noreferrer">Подключить</a>
              ) : null}
            </div>
          </div>
        </Panel>

        {isB && (
          <Panel id="index" title="Как считается индекс здоровья" className="lg:col-span-2">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-3 text-base leading-relaxed text-ink-2">
                <p>
                  Индекс показывает, хватит ли денег на обязательные платежи с запасом. Берём оценку денег на счёте,
                  добавляем ожидаемую выручку на 30 дней и делим на месячные платежи, умноженные на 1,2.
                  Результат приводим к шкале от 1 до 100.
                </p>
                <p>
                  Если в ближайшие две недели ожидается кассовый разрыв, индекс снижается на 25. Если выручка за неделю
                  упала больше чем на 15 %, ещё на 10.
                </p>
                <p>
                  Опасный уровень денег на счёте: 20 % месячных платежей. Индекс пересчитывается раз в час и сразу после
                  загрузки выписки или изменения расходов.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                {[
                  { range: "70–100", label: "Всё хорошо", text: "Денег хватает с запасом", color: "var(--color-good)" },
                  { range: "40–69", label: "Стоит задуматься", text: "Запас небольшой, следите за платежами", color: "var(--color-warn)" },
                  { range: "1–39", label: "Нужны срочные меры", text: "Скоро не хватит на обязательные платежи", color: "var(--color-crit)" },
                ].map((z) => (
                  <div key={z.range} className="flex items-center gap-4 rounded-[10px] border border-line p-4">
                    <span className="size-3.5 shrink-0 rounded-full" style={{ background: z.color }} />
                    <span className="w-16 shrink-0 text-lg font-bold tabular-nums">{z.range}</span>
                    <div>
                      <div className="font-semibold">{z.label}</div>
                      <div className="text-caption text-ink-2">{z.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
