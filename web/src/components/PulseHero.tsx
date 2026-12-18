import { Activity, CircleHelp, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { fmtTime } from "../lib/format";

export const zones = {
  ok: { label: "Всё хорошо", color: "#9df1ca" },
  warning: { label: "Стоит задуматься", color: "#ffda8b" },
  critical: { label: "Нужны срочные меры", color: "#ffb8ae" },
} as const;

// Сто делений соответствуют шкале сервиса 1–100. Интервалы отделены увеличенным зазором.
function Gauge({ value, color }: { value: number; color: string }) {
  return (
    <svg viewBox="0 0 170 150" className="gauge" aria-hidden>
      {Array.from({ length: 100 }, (_, i) => (
        <path key={i} d="M85 8v13" stroke={i < value ? color : "#ffffff38"} strokeWidth="2.1" strokeLinecap="round"
          transform={`rotate(${-133 + i * 2.6 + (i >= 39 ? 4 : 0) + (i >= 69 ? 4 : 0)} 85 85)`} />
      ))}
      <text x="85" y="95" textAnchor="middle" fill="white" fontWeight="600" fontSize="56" letterSpacing="-3">{value}</text>
      <text x="85" y="116" textAnchor="middle" fill="#c6dfd6" fontSize="14">из 100</text>
      <g fill="#c6dfd6" fontSize="12" textAnchor="middle">
        <text x="38" y="149">1</text>
        <text x="130" y="149">100</text>
      </g>
    </svg>
  );
}

export default function PulseHero({ index, status, verdict, calculatedAt, previous, gap }: {
  index: number;
  status: keyof typeof zones;
  verdict: string;
  calculatedAt?: string;
  previous?: number;
  gap?: string | null;
}) {
  const zone = zones[status];
  return (
    <section className="pulse" aria-label={`Индекс здоровья ${index} из 100 — ${zone.label}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold">
          <Activity className="size-5 shrink-0 text-mint" /> Индекс здоровья бизнеса
        </h2>
        <Link to="/settings#index" className="icon-btn -mr-2 -my-2 shrink-0 !text-white/85 hover:!bg-white/10 focus-visible:outline-white"
          aria-label="Как считается индекс" title="Как считается индекс"><CircleHelp className="size-5" /></Link>
      </div>
      <div className="pulse-body">
        <Gauge value={index} color={zone.color} />
        <div>
          <div className="text-[17px] font-semibold leading-tight tracking-tight" style={{ color: zone.color }}>{zone.label}</div>
          <p className="mt-2 text-[15px] leading-snug text-white/95">{verdict}</p>
          {previous !== undefined && previous !== index && (
            <p className="mt-2 text-caption text-white/75">Предыдущий индекс — {previous}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/20 pt-3.5 text-caption text-white/80">
        {calculatedAt && <span>Обновлено в {fmtTime(calculatedAt)}</span>}
        <Link className="inline-flex items-center gap-1 font-semibold text-mint hover:underline focus-visible:outline-white" to={gap ? "/money#simulator" : "/money"}>
          {gap ? "Что изменить" : "Прогноз остатка"} <ChevronRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
