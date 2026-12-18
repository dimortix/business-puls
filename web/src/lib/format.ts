const moneyFmt = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

const moneyFmtKop = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const fmtMoney = (v: number) => moneyFmt.format(v);
export const fmtMoneyExact = (v: number) => moneyFmtKop.format(v);

/** Компакт для осей: 12 500 → «12,5к». */
export function fmtMoneyCompact(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : ""; // типографский минус
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}М`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}к`;
  return `${sign}${Math.round(abs)}`;
}

const dShort = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
const dLong = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
const dWeekday = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "short" });
const tShort = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });

export const fmtDateShort = (iso: string) => dShort.format(new Date(iso + "T00:00:00"));
export const fmtDateLong = (iso: string) => dLong.format(new Date(iso + "T00:00:00"));
export const fmtDateWeekday = (iso: string) => dWeekday.format(new Date(iso + "T00:00:00"));
export const fmtTime = (iso: string) => tShort.format(new Date(iso));

/** Локальная дата в YYYY-MM-DD (не UTC: toISOString ночью отдаёт «вчера»). */
function toLocalISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export const todayISO = () => toLocalISO(new Date());

export function daysAgoISO(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toLocalISO(d);
}

/** Склонение: plural(5, "день", "дня", "дней") → «дней». */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

/** Запас прочности: сервер отдаёт 121 как «больше 120 дней». */
export function fmtRunway(days: number): string {
  if (days > 120) return "больше 4 месяцев";
  return `${days} ${plural(days, "день", "дня", "дней")}`;
}

/** Доля изменения со знаком: 0.123 → «+12 %», −0.08 → «−8 %». */
export function fmtPct(v: number): string {
  const n = Math.round(v * 100);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)} %`;
}

const dDayHeader = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** «Вторник, 27 октября» для заголовков групп по дням. */
export function fmtDayHeader(iso: string): string {
  const s = dDayHeader.format(new Date(iso + "T00:00:00Z"));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const tUTC = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
/** Время операции. ponytail: сервер синтезирует время в UTC, показываем как есть. */
export const fmtTimeUTC = (iso: string) => tUTC.format(new Date(iso));
