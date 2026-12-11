const STORAGE_KEY = "aiq_timezone";

export function getTimezone(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
  } catch { /* localStorage unavailable */ }
  return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "Asia/Kolkata";
}

export function setTimezone(tz: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, tz);
  } catch { /* localStorage unavailable */ }
}

export function formatDateTime(iso: string): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: getTimezone(),
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-GB", {
    timeZone: getTimezone(),
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(iso: string): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: getTimezone(),
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface TimezoneOption {
  id: string;
  label: string;
  offset: string;
  region: string;
}

function utcOffset(tz: string): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" });
  const parts = fmt.formatToParts(now);
  const offsetPart = parts.find((p) => p.type === "timeZoneName");
  return offsetPart?.value ?? "";
}

const TIMEZONES: string[] = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Seoul",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Karachi",
  "Asia/Dhaka",
  "Asia/Colombo",
  "Asia/Riyadh",
  "Asia/Taipei",
  "Asia/Kuala_Lumpur",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Brussels",
  "Europe/Zurich",
  "Europe/Stockholm",
  "Europe/Moscow",
  "Europe/Istanbul",
  "Europe/Warsaw",
  "Europe/Lisbon",
  "Europe/Athens",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Vancouver",
  "America/Sao_Paulo",
  "America/Mexico_City",
  "America/Bogota",
  "America/Lima",
  "America/Buenos_Aires",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "Pacific/Auckland",
  "Pacific/Fiji",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Australia/Perth",
  "Australia/Brisbane",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "Africa/Nairobi",
  "UTC",
];

let _cache: TimezoneOption[] | null = null;

export function getTimezoneOptions(): TimezoneOption[] {
  if (_cache) return _cache;
  _cache = TIMEZONES.map((tz) => {
    const parts = tz.split("/");
    const region = parts[0];
    const city = (parts.slice(1).join("/") || tz).replace(/_/g, " ");
    const offset = utcOffset(tz);
    return { id: tz, label: `${city} (${offset})`, offset, region };
  }).sort((a, b) => a.label.localeCompare(b.label));
  return _cache;
}
