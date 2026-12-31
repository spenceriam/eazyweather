import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface RadarFrame {
  /** Leaflet TileLayer URL template — keeps the literal {z}/{x}/{y} tokens for react-leaflet to substitute. */
  url: string;
  /** Unix seconds. */
  time: number;
  /** IEM US composite is observed-only; kept for timeline compatibility. */
  isForecast: boolean;
}

interface IemTmsService {
  id?: string;
  layername?: string;
  utc_valid?: string;
}

export interface IemTmsResponse {
  services?: IemTmsService[];
}

const IEM_TMS_URL = "https://mesonet.agron.iastate.edu/json/tms.json";
const IEM_TILE_HOST = "https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0";
const IEM_SERVICE_ID = "ridge_uscomp_n0q";
export const RADAR_FRAME_COUNT = 25;
export const RADAR_FRAME_STEP_SECONDS = 5 * 60;
export const RADAR_LOOP_INTERVAL_MS = 150;
const RADAR_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const RADAR_FETCH_TIMEOUT_MS = 12_000;

function formatUtcTimestamp(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`
  );
}

/**
 * Turn IEM's current TMS listing into a 2-hour observed radar loop.
 * IEM publishes timestamped US composite reflectivity (N0Q) layers every
 * 5 minutes. Using explicit timestamps prevents adjacent tiles from mixing
 * scans during a volume-scan rollover.
 */
export function buildFrames(data: IemTmsResponse): RadarFrame[] {
  const services = Array.isArray(data.services) ? data.services : [];
  const service =
    services.find((s) => s.id === IEM_SERVICE_ID) ??
    services.find((s) => typeof s.layername === "string" && s.layername.includes("USCOMP-N0Q"));
  const layerName = service?.layername;
  if (!layerName) return [];

  const match = layerName.match(/(\d{12})$/);
  if (!match) return [];
  const stamp = match[1];
  const endTime = Date.UTC(
    Number(stamp.slice(0, 4)),
    Number(stamp.slice(4, 6)) - 1,
    Number(stamp.slice(6, 8)),
    Number(stamp.slice(8, 10)),
    Number(stamp.slice(10, 12)),
  ) / 1000;
  if (!Number.isFinite(endTime)) return [];

  const prefix = layerName.replace(/\d{12}$/, "");
  const frames: RadarFrame[] = [];
  for (let i = RADAR_FRAME_COUNT - 1; i >= 0; i--) {
    const time = endTime - i * RADAR_FRAME_STEP_SECONDS;
    const timestamp = formatUtcTimestamp(time);
    frames.push({
      url: `${IEM_TILE_HOST}/${prefix}${timestamp}/{z}/{x}/{y}.png`,
      time,
      isForecast: false,
    });
  }
  return frames;
}

export interface UseRadarFramesResult {
  frames: RadarFrame[];
  activeIndex: number;
  activeFrame: RadarFrame | null;
  /** IEM US composite is observed-only, so this is frames.length. */
  nowIndex: number;
  hasForecast: boolean;
  ageMinutes: number;
  isLoading: boolean;
  isPlaying: boolean;
  error: string | null;
  play: () => void;
  pause: () => void;
  scrubTo: (index: number) => void;
  refresh: () => void;
}

/**
 * Keyless IEM US composite radar loop (25 five-minute observed frames over
 * two hours) with autoplay/scrub controls. Autoplay is gated on both
 * `autoplay` (the user's radarLoop preference) and reduced-motion.
 */
export function useRadarFrames(autoplay: boolean): UseRadarFramesResult {
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const initialLoadRef = useRef(true);
  const isPlayingRef = useRef(false);

  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const [isPlaying, setIsPlaying] = useState(autoplay && !reducedMotion);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), RADAR_FETCH_TIMEOUT_MS)
      : null;
    try {
      const response = await fetch(IEM_TMS_URL, controller ? { signal: controller.signal } : undefined);
      if (!response.ok) {
        throw new Error(`IEM radar request failed: ${response.status}`);
      }
      const data: IemTmsResponse = await response.json();
      const nextFrames = buildFrames(data);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      if (nextFrames.length === 0) {
        setError("Radar unavailable");
        setFrames([]);
        return;
      }
      setFrames(nextFrames);
      // On first load with autoplay, begin at the oldest frame and move
      // forward continuously; starting at the newest frame caused an
      // immediate 2-hour wrap/crossfade flash.
      if (initialLoadRef.current && isPlayingRef.current) {
        setActiveIndex(0);
      } else {
        setActiveIndex(nextFrames.length - 1);
      }
      initialLoadRef.current = false;
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      console.warn("Radar frame fetch failed:", err);
      setError("Radar unavailable");
      setFrames([]);
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (mountedRef.current && requestId === requestIdRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Refresh the frame list every 5 minutes while the tab is visible so the
  // radar doesn't stay frozen while still labeled live.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, RADAR_REFRESH_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  const canPlay = frames.length > 1;

  useEffect(() => {
    if (!canPlay || !isPlaying) return;
    intervalRef.current = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % frames.length);
    }, RADAR_LOOP_INTERVAL_MS);
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [canPlay, isPlaying, frames.length]);

  const play = useCallback(() => {
    if (frames.length > 1) {
      setActiveIndex((current) => (current >= frames.length - 1 ? 0 : current));
    }
    setIsPlaying(true);
  }, [frames.length]);
  const pause = useCallback(() => setIsPlaying(false), []);
  const scrubTo = useCallback(
    (index: number) => {
      setIsPlaying(false);
      setActiveIndex(Math.max(0, Math.min(frames.length - 1, index)));
    },
    [frames.length],
  );

  const nowIndex = frames.length;
  const hasForecast = false;
  const activeFrame = frames[activeIndex] ?? null;

  const ageMinutes = useMemo(() => {
    if (!activeFrame) return 0;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return Math.max(0, Math.round((nowSeconds - activeFrame.time) / 60));
  }, [activeFrame]);

  return {
    frames,
    activeIndex,
    activeFrame,
    nowIndex,
    hasForecast,
    ageMinutes,
    isLoading,
    isPlaying: canPlay && isPlaying,
    error,
    play,
    pause,
    scrubTo,
    refresh: () => void load(),
  };
}
