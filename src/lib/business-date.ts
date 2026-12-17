
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

function getJakartaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = Number(
    parts.find((part) => part.type === "year")?.value,
  );

  const month = Number(
    parts.find((part) => part.type === "month")?.value,
  );

  const day = Number(
    parts.find((part) => part.type === "day")?.value,
  );

  return { year, month, day };
}

/**
 * Mengubah tanggal kalender Asia/Jakarta menjadi Date
 * yang merepresentasikan pukul 00:00 WIB dalam UTC.
 */
function createJakartaMidnight(
  year: number,
  month: number,
  day: number,
): Date {
  const utcMidnight = Date.UTC(year, month - 1, day);

  return new Date(utcMidnight - JAKARTA_OFFSET_MS);
}

/**
 * Mengambil awal hari ini berdasarkan kalender Asia/Jakarta.
 */
export function getJakartaStartOfToday(
  now: Date = new Date(),
): Date {
  const { year, month, day } = getJakartaDateParts(now);

  return createJakartaMidnight(year, month, day);
}

/**
 * Mengambil tanggal hari ini dalam format YYYY-MM-DD
 * berdasarkan zona waktu Asia/Jakarta.
 */
export function getJakartaTodayString(
  now: Date = new Date(),
): string {
  const { year, month, day } = getJakartaDateParts(now);

  return [
    year,
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

/**
 * Memvalidasi YYYY-MM-DD dan mengubahnya menjadi
 * waktu pukul 00:00 Asia/Jakarta.
 */
export function parseJakartaDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const validationDate = new Date(
    Date.UTC(year, month - 1, day),
  );

  if (
    validationDate.getUTCFullYear() !== year ||
    validationDate.getUTCMonth() !== month - 1 ||
    validationDate.getUTCDate() !== day
  ) {
    return null;
  }

  return createJakartaMidnight(year, month, day);
}
