export type MascotSeason = "winter" | "spring" | "summer" | "fall";

export type MascotCondition =
  | "sunny"
  | "partly-cloudy"
  | "cloudy"
  | "rain"
  | "thunderstorm"
  | "snow"
  | "wintry-mix"
  | "fog"
  | "windy";

/** Map an NWS short forecast / observation string to one of the mascot scenes. */
export function getMascotCondition(text: string): MascotCondition {
  const lower = text.toLowerCase();
  if (lower.includes("thunderstorm") || lower.includes("t-storm")) return "thunderstorm";
  if (lower.includes("sleet") || lower.includes("freezing rain") || lower.includes("ice")) {
    return "wintry-mix";
  }
  if (lower.includes("rain") || lower.includes("shower")) return "rain";
  if (lower.includes("snow") || lower.includes("flurr")) return "snow";
  if (lower.includes("fog") || lower.includes("mist") || lower.includes("haze")) return "fog";
  if (lower.includes("wind")) return "windy";
  if (
    lower.includes("cloud") &&
    (lower.includes("partly") || lower.includes("few") || lower.includes("scattered"))
  ) {
    return "partly-cloudy";
  }
  if (lower.includes("cloud") || lower.includes("overcast")) return "cloudy";
  if (lower.includes("clear") || lower.includes("sunny") || lower.includes("fair")) return "sunny";
  return "partly-cloudy";
}

/** Season in the forecast location's timezone, not the viewer's device timezone. */
export function getSeasonForDate(date: Date, timezone: string): MascotSeason {
  let month = date.getMonth() + 1;
  try {
    month = Number(
      new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: timezone }).format(date),
    );
  } catch {
    // Fall back to the device month when the timezone is invalid.
  }
  if (month === 12 || month === 1 || month === 2) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  return "fall";
}

/**
 * Pick a seasonal outfit using the local season, with extreme temperatures
 * overriding the calendar so hot/cold weather always reads correctly.
 */
export function getMascotSeason(
  tempF: number | null | undefined,
  date: Date,
  timezone: string,
): MascotSeason {
  if (tempF != null) {
    if (tempF <= 32) return "winter";
    if (tempF >= 85) return "summer";
  }
  return getSeasonForDate(date, timezone);
}

export function getMascotPath(
  conditionText: string,
  tempF: number | null | undefined,
  timezone: string,
  date: Date = new Date(),
): string {
  const condition = getMascotCondition(conditionText);
  const season = getMascotSeason(tempF, date, timezone);
  return `/assets/mascots/${season}-${condition}.png`;
}
