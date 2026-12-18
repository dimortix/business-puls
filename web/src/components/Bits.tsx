// Общие блоки интерфейса: заголовок страницы, панель, показатель, переключатель,
// диалог, сообщения, пустые состояния.
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { fmtPct } from "../lib/format";

export function PageHeader({ title, subtitle, actions }: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · Бизнес.Пульс`;
  }, [title]);
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.045em] lg:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, subtitle, actions, id, className = "", children }: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`card min-w-0 p-4 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="text-[19px] font-semibold leading-snug">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-caption text-ink-2">{subtitle}</p>}
          </div>
          {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Показатель: подпись, крупное значение, сравнение с прошлым периодом. */
export function Kpi({ label, value, hint, delta, deltaInvert, deltaLabel = "к прошлому периоду", tone }: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** доля изменения: 0.12 = +12 % */
  delta?: number;
  /** рост — это плохо (возвраты) */
  deltaInvert?: boolean;
  deltaLabel?: string;
  tone?: "crit" | "warn" | "good";
}) {
  const good = delta !== undefined && (deltaInvert ? delta <= 0 : delta >= 0);
  const toneColor = tone === "crit" ? "var(--color-crit)" : tone === "warn" ? "var(--color-warn-ink)" : tone === "good" ? "var(--color-good)" : undefined;
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="text-[15px] font-medium text-ink-2">{label}</div>
      <div className="kpi-value mt-1.5 text-[30px] font-semibold leading-tight tracking-[-0.04em] tabular-nums" style={{ color: toneColor }}>
        {value}
      </div>
      {delta !== undefined && Math.abs(delta) >= 0.005 && (
        <div className="mt-1.5 text-caption font-semibold" style={{ color: good ? "var(--color-good)" : "var(--color-crit)" }}>
          {delta >= 0 ? "↑" : "↓"} {fmtPct(delta).replace(/^[+−]/, "")} {deltaLabel}
        </div>
      )}
      {hint && <div className="mt-1 text-caption text-ink-2">{hint}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Модальное окно на нативном dialog: фокус внутри, Esc закрывает, фокус возвращается. */
export function Dialog({ open, onClose, title, sheet, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  sheet?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`dialog ${sheet ? "sheet" : ""}`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={onClose}>
            <X className="size-5" />
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}

const noticeTone = {
  info: { bg: "var(--color-brand-soft)", fg: "var(--color-ink)" },
  good: { bg: "var(--color-good-soft)", fg: "var(--color-good)" },
  warn: { bg: "var(--color-warn-soft)", fg: "var(--color-warn-ink)" },
  error: { bg: "var(--color-crit-soft)", fg: "var(--color-crit)" },
};

export function Notice({ tone = "info", children }: { tone?: keyof typeof noticeTone; children: React.ReactNode }) {
  const t = noticeTone[tone];
  return (
    <div
      className="rounded-[10px] px-4 py-3 text-[15px] font-medium"
      style={{ background: t.bg, color: t.fg }}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

/** Старое имя: админка импортирует ErrorNote. */
export function ErrorNote({ message }: { message: string }) {
  return <Notice tone="error">{message}</Notice>;
}

export function EmptyState({ icon, title, text, action }: {
  icon: React.ReactNode;
  title: string;
  text?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <div className="mt-4 text-lg font-semibold">{title}</div>
      {text && <div className="mt-1 max-w-md text-[15px] text-ink-2">{text}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Загрузка" }: { label?: string }) {
  return (
    <div className="flex justify-center py-20" role="status" aria-label={label}>
      <div className="size-8 animate-spin rounded-full border-[3px] border-line border-t-brand" />
    </div>
  );
}

/** Строка «подпись — значение» для сводок внутри панелей. */
export function Row({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <span className="text-[15px] text-ink-2">{label}</span>
      <span className={`min-w-0 text-right wrap-anywhere tabular-nums ${strong ? "text-lg font-bold" : "text-base font-semibold"}`}>{value}</span>
    </div>
  );
}
