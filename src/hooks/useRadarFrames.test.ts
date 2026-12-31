import { describe, expect, it } from "vitest";
import { buildFrames, RADAR_FRAME_COUNT, type IemTmsResponse } from "./useRadarFrames";

describe("buildFrames", () => {
  it("builds a 2-hour loop of 25 five-minute observed frames ending at the latest IEM layer", () => {
    const data: IemTmsResponse = {
      services: [
        { id: "ridge_uscomp_n0r", layername: "ridge::USCOMP-N0R-202612310315", utc_valid: "2026-12-31T03:15:00Z" },
        { id: "ridge_uscomp_n0q", layername: "ridge::USCOMP-N0Q-202612310315", utc_valid: "2026-12-31T03:15:00Z" },
      ],
    };

    const frames = buildFrames(data);

    expect(frames).toHaveLength(RADAR_FRAME_COUNT);
    expect(frames.every((f) => !f.isForecast)).toBe(true);
    expect(frames[frames.length - 1].time).toBe(Date.UTC(2026, 11, 31, 3, 15) / 1000);
    expect(frames[0].time).toBe(frames[frames.length - 1].time - 24 * 5 * 60);
    expect(frames[1].time - frames[0].time).toBe(5 * 60);
    expect(frames[0].url).toContain("ridge::USCOMP-N0Q-202612310115/{z}/{x}/{y}.png");
    expect(frames[frames.length - 1].url).toContain("ridge::USCOMP-N0Q-202612310315/{z}/{x}/{y}.png");
  });

  it("uses the timestamped IEM tile host and keeps literal Leaflet tokens", () => {
    const data: IemTmsResponse = {
      services: [{ id: "ridge_uscomp_n0q", layername: "ridge::USCOMP-N0Q-202601251800" }],
    };

    const frames = buildFrames(data);
    expect(frames[0].url).toBe(
      "https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/ridge::USCOMP-N0Q-202601251600/{z}/{x}/{y}.png",
    );
  });

  it("falls back to any USCOMP-N0Q service when the id is absent", () => {
    const data: IemTmsResponse = {
      services: [{ layername: "ridge::USCOMP-N0Q-202607151800" }],
    };
    expect(buildFrames(data)).toHaveLength(RADAR_FRAME_COUNT);
  });

  it("returns an empty array for missing or malformed services", () => {
    expect(buildFrames({})).toEqual([]);
    expect(buildFrames({ services: [] })).toEqual([]);
    expect(buildFrames({ services: [{ id: "ridge_uscomp_n0q", layername: "bad-layer" }] })).toEqual([]);
  });
});
