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
