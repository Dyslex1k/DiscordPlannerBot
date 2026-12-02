export interface DateOption {
  label: string;
  value: string;
}

export function parseUtcOffset(value: string): number | undefined {
  const match = value.trim().match(/^UTC([+-])(\d{1,2})$/i);
  if (!match) return undefined;

  const hours = Number(match[2]) * (match[1] === "-" ? -1 : 1);
  return hours >= -12 && hours <= 14 ? hours : undefined;
}

export function formatUtcOffset(offset: number): string {
  return `UTC${offset >= 0 ? "+" : ""}${offset}`;
}

export function normalizeTime(value: string): string | undefined {
  const match = value.trim().match(/^(\d{1,2}):([0-5]\d)$/);
  if (!match) return undefined;

  const hour = Number(match[1]);
  if (hour < 0 || hour > 23) return undefined;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

export function getUpcomingDates(utcOffsetHours: number, now = new Date()): DateOption[] {
  const localNow = new Date(now.getTime() + utcOffsetHours * 60 * 60 * 1000);
  const firstDay = Date.UTC(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate(),
  );
  return makeDateOptions(firstDay, 25);
}

export function getDatesUntilDecember13(utcOffsetHours: number, now = new Date()): DateOption[] {
  const localNow = new Date(now.getTime() + utcOffsetHours * 60 * 60 * 1000);
  const year = localNow.getUTCFullYear();
  const firstDay = Date.UTC(year, localNow.getUTCMonth(), localNow.getUTCDate());
  const lastDay = Date.UTC(year, 11, 13);
  const dayCount = Math.floor((lastDay - firstDay) / 86_400_000) + 1;
  return dayCount > 0 ? makeDateOptions(firstDay, dayCount) : [];
}

function makeDateOptions(firstDay: number, count: number): DateOption[] {
  const labelFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return Array.from({ length: count }, (_, offset) => {
    const optionDate = new Date(firstDay + offset * 86_400_000);
    return {
      label: labelFormatter.format(optionDate),
      value: optionDate.toISOString().slice(0, 10),
    };
  });
}
