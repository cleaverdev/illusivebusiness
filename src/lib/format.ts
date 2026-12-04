const LOCALE = "fr-FR";
const TZ = "Europe/Paris";

const integer = new Intl.NumberFormat(LOCALE);
const percent = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 });

export const formatInt = (n: number) => integer.format(n);
export const formatPercent = (ratio: number) => percent.format(ratio);

/** Évolution relative entre deux périodes, ou null quand la période précédente est vide. */
export function relativeChange(value: number, previous: number): number | null {
  if (previous === 0) return null;
  return (value - previous) / previous;
}

export function formatSignedPercent(ratio: number) {
  const sign = ratio > 0 ? "+" : ratio < 0 ? "−" : "";
  return `${sign}${percent.format(Math.abs(ratio))}`;
}

export function formatSignedPoints(delta: number) {
  const points = Math.round(delta * 100);
  const sign = points > 0 ? "+" : points < 0 ? "−" : "";
  return `${sign}${Math.abs(points)} pt${Math.abs(points) > 1 ? "s" : ""}`;
}

const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayFmt = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: TZ });
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });

/** « 14:32 » aujourd'hui, « hier, 14:32 », sinon « 28 nov., 14:32 ». */
export function formatWhen(iso: string, now = new Date()) {
  const date = new Date(iso);
  const time = timeFmt.format(date);
  const today = dayKey.format(now);
  const yesterday = dayKey.format(new Date(now.getTime() - 86_400_000));
  const key = dayKey.format(date);
  if (key === today) return time;
  if (key === yesterday) return `hier, ${time}`;
  return `${dayFmt.format(date)}, ${time}`;
}

/** Date d'un jour « YYYY-MM-DD » en libellé court (« 3 déc. »). */
export function formatDayKey(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return dayFmt.format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
