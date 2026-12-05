export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, deltaDays: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return formatIsoDate(dt);
}

export function diffDays(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatShortDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString('en-SG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayMonth(iso: string): string {
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString('en-SG', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatMonthYear(iso: string): string {
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString('en-SG', {
    month: 'short',
    year: 'numeric',
  });
}

export function parseTimeMinutes(timeStr?: string): number {
  if (!timeStr) return 24 * 60;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 24 * 60;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function formatEventDateRange(startIso: string, endIso?: string): string {
  if (!endIso || endIso === startIso) {
    return formatShortDate(startIso);
  }
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.getDate()}–${e.getDate()} ${e.toLocaleDateString('en-SG', {
      month: 'short',
      year: 'numeric',
    })}`;
  }
  return `${formatDayMonth(startIso)} – ${formatShortDate(endIso)}`;
}
