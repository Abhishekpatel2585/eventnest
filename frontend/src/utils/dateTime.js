const IST_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatIST(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return `${IST_FORMATTER.format(date)} IST`;
}

export function hasEventStarted(isoString) {
  if (!isoString) return false;
  const date = new Date(isoString);
  return !Number.isNaN(date.getTime()) && date.getTime() <= Date.now();
}

export function formatCurrency(amount) {
  const num = Number(amount ?? 0);
  return `₹${num.toFixed(2)}`;
}

export function istInputToUtcIso(localDateTime) {
  if (!localDateTime) return "";
  const parsed = new Date(`${localDateTime}+05:30`);
  return Number.isNaN(parsed.getTime()) ? localDateTime : parsed.toISOString();
}

export function utcIsoToIstInput(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

