import { ArrowLeft, ArrowRight, KeyRound, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError, saveUser } from "../api/client";
import type { Dashboard, Participant, PublicConfig } from "../api/types";
import { Logo, Waves } from "../components/Brand";
import { Notice } from "../components/Bits";

export default function Login() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState<PublicConfig | null>(null);

  useEffect(() => {
    document.title = "Вход · Бизнес.Пульс";
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      api<PublicConfig>("/api/public-config")
        .then((value) => {
          if (!active) return;
          setDelivery(value);
          if (value.telegram_bot_configured && !value.telegram_bot_username) timer = setTimeout(refresh, 5000);
        })
        .catch(() => { if (active) setDelivery(null); });
    };
    refresh();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const resp = await api<{ message: string; debug_code?: string }>("/api/auth/request-code", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      setDebugCode(resp.debug_code ?? null);
      setStep("code");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отправить код");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const resp = await api<{ participant: Participant }>("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      });
      saveUser(resp.participant);
      // без операций сразу ведём на импорт, иначе на обзор
      let destination = "/";
      try {
        const d = await api<Dashboard>("/api/dashboard");
        if (d.last_7_days.length === 0) destination = "/import";
      } catch { /* вход успешен, обзор сам покажет, что не так */ }
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось войти");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-cover">
        <Logo light />
        <div className="relative z-10 hidden lg:block">
          <h2>Финансы бизнеса<br />на одном экране</h2>
          <p>Следите за выручкой и заранее узнавайте, хватит ли денег на аренду, зарплаты и закупки.</p>
        </div>
        <Waves />
        <div className="relative hidden text-sm text-white/75 lg:block">Для расчёта понадобится выписка в формате CSV.</div>
      </section>

      <section className="flex items-center justify-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-[390px]">
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.04em] sm:text-[36px]">
            {step === "phone" ? "Вход в кабинет" : "Введите код"}
          </h1>
          <p className="mt-2 text-base text-ink-2">
            {step === "phone" ? "Укажите номер телефона для входа." : `Номер телефона ${phone}`}
          </p>

          {step === "phone" ? (
            <form onSubmit={requestCode} className="mt-8 flex flex-col gap-5">
              <div>
                <label htmlFor="phone" className="label">Телефон</label>
                <input
                  id="phone"
                  className="input !min-h-[54px] !text-lg tabular-nums"
                  autoComplete="tel"
                  type="tel"
                  minLength={10}
                  inputMode="tel"
                  placeholder="+7 900 123-45-67"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                  required
                />
              </div>
              {error && <Notice tone="error">{error}</Notice>}
              <button className="btn-primary !min-h-[52px] !text-base" disabled={busy}>
                {busy ? "Отправляем…" : "Получить код"} <ArrowRight className="size-4.5" />
              </button>
              {delivery && (
                <div className="flex gap-3 rounded-xl bg-bg p-4 text-sm leading-relaxed text-ink-2">
                  <KeyRound className="mt-0.5 size-4.5 shrink-0 text-brand" />
                  <div>
                    {delivery.demo_mode
                      ? "В деморежиме код появится здесь. Для нового номера профиль создаётся автоматически."
                      : delivery.telegram_bot_username
                        ? "Код придёт в Telegram. Для первого входа поделитесь контактом с ботом."
                        : "Доставка кодов пока не настроена. Обратитесь к администратору."}
                    {delivery.telegram_bot_username && (
                      <a className="link mt-2 flex items-center gap-1.5" href={`https://t.me/${delivery.telegram_bot_username}`} target="_blank" rel="noreferrer">
                        <Send className="size-3.5" /> Открыть бота в Telegram
                      </a>
                    )}
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={verify} className="mt-8 flex flex-col gap-5">
              <div>
                <label htmlFor="code" className="label">Код входа</label>
                <input
                  id="code"
                  className="input !min-h-14 text-center !text-3xl font-bold tracking-[0.5em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  placeholder="••••"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  autoFocus
                  required
                />
              </div>
              {debugCode && (
                <Notice tone="info">
                  Демо-код <b className="tabular-nums">{debugCode}</b>
                </Notice>
              )}
              {error && <Notice tone="error">{error}</Notice>}
              <button className="btn-primary !min-h-12 text-base" disabled={busy || code.length !== 4}>
                {busy ? "Проверяем…" : "Войти"}
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 self-start text-[15px] font-medium text-ink-2 hover:text-ink"
                onClick={() => { setStep("phone"); setCode(""); setError(""); }}
              >
                <ArrowLeft className="size-4" /> Изменить номер
              </button>
            </form>
          )}

          <div className="mt-9 border-t border-line pt-5">
            <Link to="/admin" className="text-caption font-medium text-ink-2 hover:text-ink">
              Вход для организатора пилота
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
