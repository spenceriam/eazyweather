import { describe, expect, it } from "vitest";
import { getMascotCondition, getMascotPath, getMascotSeason, getSeasonForDate } from "./mascotUtils";

describe("mascot selection", () => {
  it("maps NWS condition text to the generated scene keys", () => {
    expect(getMascotCondition("Sunny")).toBe("sunny");
    expect(getMascotCondition("Partly Cloudy")).toBe("partly-cloudy");
    expect(getMascotCondition("Showers And Thunderstorms")).toBe("thunderstorm");
    expect(getMascotCondition("Sleet And Freezing Rain")).toBe("wintry-mix");
    expect(getMascotCondition("Patchy Fog")).toBe("fog");
    expect(getMascotCondition("Windy")).toBe("windy");
  });

  it("uses the forecast location timezone for the calendar season", () => {
    // 2026-03-01 02:00 UTC is still Feb 28 in Chicago (winter) but March in UTC.
    const date = new Date("2026-03-01T02:00:00Z");
    expect(getSeasonForDate(date, "America/Chicago")).toBe("winter");
    expect(getSeasonForDate(date, "UTC")).toBe("spring");
  });

  it("overrides the calendar season for freezing or hot temperatures", () => {
    const spring = new Date("2026-04-15T12:00:00Z");
    expect(getMascotSeason(28, spring, "America/Chicago")).toBe("winter");
    expect(getMascotSeason(90, spring, "America/Chicago")).toBe("summer");
    expect(getMascotSeason(55, spring, "America/Chicago")).toBe("spring");
  });

  it("builds the generated asset path by season and condition", () => {
    expect(getMascotPath("Snow", 25, "America/Chicago", new Date("2026-01-15T12:00:00Z")))
      .toBe("/assets/mascots/winter-snow.png");
    expect(getMascotPath("Sunny", 92, "America/Chicago", new Date("2026-07-15T12:00:00Z")))
      .toBe("/assets/mascots/summer-sunny.png");
    expect(getMascotPath("Rain", 50, "America/Chicago", new Date("2026-10-15T12:00:00Z")))
      .toBe("/assets/mascots/fall-rain.png");
  });
});
