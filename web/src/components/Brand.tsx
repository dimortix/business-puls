/** Фирменный знак совпадает с иконками установленного приложения. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-xl font-bold tracking-[-0.045em]">
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" fill="none" aria-hidden>
        <rect width="40" height="40" rx="10" fill={light ? "#baf3d6" : "var(--color-brand)"} />
        <path d="M6 20h7l4-9 5 18 4-13 2 4h6" stroke={light ? "#103e33" : "white"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Бизнес.Пульс
    </span>
  );
}

/** Линии на обложке и в пустом обзоре — фон, без привязки к данным. */
export function Waves() {
  return (
    <svg viewBox="0 0 800 440" className="waves" preserveAspectRatio="none" aria-hidden fill="none" stroke="currentColor">
      {Array.from({ length: 48 }, (_, n) => (
        <path key={n} d={`M-12 ${140 + n * 4} C180 ${-80 + n * 10} 270 ${470 - n * 2} 470 ${233 + n * 2} S710 ${-45 + n * 6} 830 ${92 + n * 4}`}
          strokeWidth="1.25" opacity={0.76 - n * 0.012} />
      ))}
    </svg>
  );
}
