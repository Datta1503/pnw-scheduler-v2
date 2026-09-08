export const TIME_ZONE = "America/Chicago";

export function computeReportTime(startsAt, offsetMinutes) {
  const start = startsAt instanceof Date ? startsAt : new Date(startsAt);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid game start time");
  }

  const offset = Number(offsetMinutes);
  if (!Number.isFinite(offset)) {
    throw new Error("Invalid report offset");
  }

  return new Date(start.getTime() - offset * 60 * 1000);
}

export function formatTime(date, timeZone = TIME_ZONE) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(value);
}

export function formatDate(date, timeZone = TIME_ZONE) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(value);
}

export function formatDateTime(date, timeZone = TIME_ZONE) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return `${formatDate(value, timeZone)} · ${formatTime(value, timeZone)}`;
}

export function describeOffset(offsetMinutes) {
  const minutes = Number(offsetMinutes);
  if (!Number.isFinite(minutes) || minutes <= 0) return "at game time";
  if (minutes < 60) return `${minutes} min before`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourPart = `${hours} hr${hours === 1 ? "" : "s"}`;
  return rest ? `${hourPart} ${rest} min before` : `${hourPart} before`;
}
