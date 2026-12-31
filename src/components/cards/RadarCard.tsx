import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { Icon, type Map as LeafletMap, type TileLayer as LeafletTileLayer } from "leaflet";
import { useIsDarkTheme } from "../../hooks/useIsDarkTheme";
import { useRadarFrames } from "../../hooks/useRadarFrames";
import { usePrefs } from "../../hooks/usePrefs";
import type { CardBodyProps } from "./registry";

const DEFAULT_COORDS = { latitude: 41.8781, longitude: -87.6298 };

const BASEMAP_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const RADAR_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &middot; Radar &copy; <a href="https://mesonet.agron.iastate.edu/GIS/ridge.phtml">IEM</a> / NOAA NWS';

export function RadarCard({ data }: CardBodyProps) {
  const { prefs } = usePrefs();
  const radar = useRadarFrames(prefs.radarLoop);
  const isDark = useIsDarkTheme();

  const [mapRef, setMapRef] = useState<LeafletMap | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const frameLayerRefs = useRef<Array<LeafletTileLayer | null>>([]);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);

  const coords = data.coordinates ?? DEFAULT_COORDS;
  const timezone = data.timezone;


  const markerColor = isDark ? "#7fb2d9" : "#3e718f";
  const locationIcon = useMemo(
    () =>
      new Icon({
        iconUrl:
          "data:image/svg+xml;base64," +
          btoa(
            `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30" fill="none">
              <circle cx="15" cy="15" r="13" fill="#ffffff" opacity="0.94"/>
              <circle cx="15" cy="15" r="9" fill="${markerColor}" opacity="0.24"/>
              <circle cx="15" cy="15" r="5.5" fill="${markerColor}"/>
              <circle cx="15" cy="15" r="2.2" fill="#ffffff"/>
            </svg>`,
          ),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    [markerColor],
  );

  // Re-measure the map after mount and whenever the dashboard's column/span
  // controls resize this card — Leaflet caches its container size and won't
  // notice a layout-only resize on its own.
  useEffect(() => {
    if (!mapRef) return;
    mapRef.invalidateSize();
  }, [mapRef]);

  // react-leaflet's `center` prop is creation-time only, and this card never
  // remounts (CardGrid keys it by stable id) — recenter imperatively when the
  // user picks a new location.
  useEffect(() => {
    if (!mapRef) return;
    mapRef.setView([coords.latitude, coords.longitude], mapRef.getZoom(), { animate: false });
  }, [mapRef, coords.latitude, coords.longitude]);

  useEffect(() => {
    const el = mapWrapperRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      mapRef?.invalidateSize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mapRef]);

  useEffect(() => {
    if (!mapRef) return;
    const frame = requestAnimationFrame(() => mapRef.invalidateSize());
    return () => cancelAnimationFrame(frame);
  }, [isExpanded, mapRef]);
  // Leaflet applies className only when a layer is created, so update the
  // transition delay directly on each live layer container when the active
  // frame changes: incoming layer fades in immediately over the still-opaque
  // outgoing layer; only after it is covered does the outgoing layer fade out.
  useLayoutEffect(() => {
    frameLayerRefs.current.forEach((layer, index) => {
      const container = layer?.getContainer?.();
      if (!container) return;
      container.style.transitionDelay = index === radar.activeIndex ? "0ms" : "140ms";
    });
  }, [radar.activeIndex, radar.frames]);



  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsExpanded(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isExpanded]);

  const formatTime = useCallback(
    (unixSeconds: number) => {
      const date = new Date(unixSeconds * 1000);
      try {
        return date.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          timeZone: timezone,
        });
      } catch {
        return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      }
    },
    [timezone],
  );

  const formatDateTime = useCallback(
    (unixSeconds: number) => {
      const date = new Date(unixSeconds * 1000);
      try {
        return date.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: timezone,
          timeZoneName: "short",
        });
      } catch {
        return date.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });
      }
    },
    [timezone],
  );

  // Timeline geometry (design: rdTimeline).
  const frames = radar.frames;
  const frameCount = frames.length;
  const maxIndex = Math.max(1, frameCount - 1);
  const pastCount = useMemo(() => frames.filter((f) => !f.isForecast).length, [frames]);
  const nowPercent = ((Math.max(1, pastCount) - 1) / maxIndex) * 100;
  const canInteract = frameCount > 1 && !radar.isLoading && !radar.error;
  const thumbPercent = (radar.activeIndex / maxIndex) * 100;

  const observedTint = isDark ? "rgba(127,178,217,.3)" : "rgba(62,113,143,.24)";

  // Header timestamp is pinned to the newest frame and formatted in the
  // forecast location's timezone.
  const newestFrameTime = frames.length > 0 ? frames[frames.length - 1].time : null;

  // Frame chip (design: rdFrameChip). "NOW" is the newest observed frame.
  const currentFrame = radar.activeFrame;
  const isNowFrame = radar.activeIndex === pastCount - 1;
  const chipKind = isNowFrame ? "NOW" : "EARLIER";
  const chipColor = isNowFrame ? "#2E8547" : "var(--mut)";

  // Scrubbing: pointer position -> frame index; scrubTo also stops the loop.
  const scrubToPointer = useCallback(
    (clientX: number) => {
      const el = timelineRef.current;
      if (!el || frames.length === 0 || !canInteract) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      radar.scrubTo(Math.round(fraction * (frames.length - 1)));
    },
    [frames.length, radar, canInteract],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      isScrubbingRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      scrubToPointer(event.clientX);
      event.preventDefault();
    },
    [scrubToPointer],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isScrubbingRef.current) return;
      scrubToPointer(event.clientX);
    },
    [scrubToPointer],
  );

  const handlePointerEnd = useCallback(() => {
    isScrubbingRef.current = false;
  }, []);

  const handleTimelineKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!canInteract) return;
      if (event.key === "ArrowLeft") {
        radar.scrubTo(radar.activeIndex - 1);
        event.preventDefault();
      } else if (event.key === "ArrowRight") {
        radar.scrubTo(radar.activeIndex + 1);
        event.preventDefault();
      }
    },
    [radar, canInteract],
  );

  return (
    <div
      className={
        isExpanded
          ? "fixed inset-0 z-[100] flex flex-col gap-2.5 overflow-hidden bg-surface p-3 sm:p-5"
          : "flex flex-1 flex-col gap-2.5"
      }
    >
      <div className="flex items-center justify-between px-0.5">
        <span className="font-serif text-base font-semibold text-ink2">Radar</span>
        <span className="text-[11px] text-mut">
          {newestFrameTime !== null
            ? `Updated ${formatDateTime(newestFrameTime)}`
            : "Radar frames load here"}
        </span>
      </div>

      {/* Map: 2:1 aspect ratio, radius 2px (design: radarMap 800x400). `isolate`
          keeps Leaflet's internal z-indexes from escaping over the app chrome. */}
      <div
        ref={mapWrapperRef}
        className={`radar-map overflow-hidden isolate ${
          isDark ? "radar-map-dark" : "radar-map-light"
        } ${
          isExpanded
            ? "relative w-full flex-1 min-h-0 rounded-[2px]"
            : "relative w-full rounded-[2px] aspect-[4/3] lg:aspect-[2/1]"
        }`}
      >
        <MapContainer
          ref={setMapRef}
          center={[coords.latitude, coords.longitude]}
          zoom={8}
          minZoom={7}
          maxZoom={10}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          scrollWheelZoom={false}
          zoomControl={false}
          attributionControl={false}
        >
          <TileLayer attribution={RADAR_ATTRIBUTION} url={BASEMAP_URL} maxZoom={19} />
          {/* All 25 observed frame layers stay mounted with only the active one
              visible. Inactive layers keep their tiles cached so playback can
              crossfade without blanking or waiting on network requests. */}
          {frames.map((frame, index) => (
            <TileLayer
              key={frame.url}
              ref={(layer) => {
                frameLayerRefs.current[index] = layer;
              }}
              url={frame.url}
              className="radar-tile-layer"
              maxNativeZoom={8}
              opacity={index === radar.activeIndex ? 1 : 0}
            />
          ))}
          <Marker position={[coords.latitude, coords.longitude]} icon={locationIcon} />
        </MapContainer>

        <div className="absolute right-2 top-2 z-[500] grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => mapRef?.zoomIn()}
            aria-label="Zoom radar map in"
            className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-line bg-surface text-ink2 shadow-sm hover:bg-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
          <button
            type="button"
            onClick={() => mapRef?.zoomOut()}
            aria-label="Zoom radar map out"
            className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-line bg-surface text-ink2 shadow-sm hover:bg-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
          <button
            type="button"
            onClick={() => mapRef?.setView([coords.latitude, coords.longitude], 8, { animate: false })}
            aria-label="Recenter radar map on location"
            className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-line bg-surface text-ink2 shadow-sm hover:bg-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((value) => !value)}
            aria-label={isExpanded ? "Close expanded radar map" : "Expand radar map"}
            className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-line bg-surface text-ink2 shadow-sm hover:bg-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          >
            {isExpanded ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" /></svg>
            )}
          </button>
        </div>

        {radar.isLoading && frameCount === 0 && (
          <div className="absolute inset-0 z-[450] flex items-center justify-center bg-surface/65">
            <span className="flex items-center gap-2 rounded-[2px] border border-line bg-surface px-3 py-2 text-xs text-soft shadow-sm">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-[var(--link)]" aria-hidden="true" />
              Loading radar…
            </span>
          </div>
        )}

        {radar.error && (
          <div className="absolute inset-x-3 top-1/2 z-[550] -translate-y-1/2 flex items-center justify-between gap-2 rounded-[2px] border border-line bg-surface px-3 py-2 text-xs text-soft shadow-card">
            <span>Radar unavailable</span>
            <button
              type="button"
              onClick={radar.refresh}
              className="font-semibold text-link hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-0.5 text-[11px] text-soft">
        <span className="font-semibold">Reflectivity</span>
        <span
          className="h-2.5 w-24 rounded-full"
          style={{ background: "linear-gradient(90deg,#86B1D4,#57aeff,#22b14c,#dfe33f,#ffb000,#ff6a00,#e22f2f,#d83cff)" }}
        />
        <span className="tabular-nums">20 · 35 · 50 · 65+ dBZ</span>
        <span className="text-[10px] text-mut">
          Basemap &copy;{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline hover:text-link">OpenStreetMap</a>{" "}
          contributors · Radar &copy;{" "}
          <a href="https://mesonet.agron.iastate.edu/GIS/ridge.phtml" target="_blank" rel="noopener noreferrer" className="underline hover:text-link">IEM</a> / NOAA NWS
        </span>
      </div>

      {/* Controls: play/pause + timeline + frame chip (design lines 364-368). */}
      <div className="flex items-center gap-2.5 px-0.5">
        <button
          type="button"
          onClick={() => (radar.isPlaying ? radar.pause() : radar.play())}
          aria-label="Play or pause radar"
          disabled={!canInteract}
          className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 rounded-[2px] bg-brand text-brandink disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
        >
          {radar.isPlaying ? (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="4.5" width="4.2" height="15" rx="1.5" />
              <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.5" />
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 4.5 19 12 7 19.5Z" />
            </svg>
          )}
        </button>

        <div
          ref={timelineRef}
          role="slider"
          tabIndex={canInteract ? 0 : -1}
          aria-label="Radar timeline"
          aria-disabled={!canInteract}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, frameCount - 1)}
          aria-valuenow={radar.activeIndex}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={handleTimelineKeyDown}
          className={`relative mx-1 h-11 flex-1 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)] ${
            canInteract ? "cursor-pointer" : "cursor-not-allowed opacity-50"
          }`}
          style={{ touchAction: "none" }}
        >
          {/* Track: observed tint full width, progress fill to thumb. */}
          <div
            className="absolute left-0 right-0 overflow-hidden"
            style={{ top: 17, height: 8, borderRadius: 2, background: "var(--barbg)" }}
          >
            <div
              className="absolute top-0 bottom-0 left-0"
              style={{ width: `${nowPercent}%`, background: observedTint }}
            />
            <div
              className="absolute top-0 bottom-0 left-0"
              style={{ width: `${thumbPercent}%`, background: "var(--link)", opacity: 0.85 }}
            />
          </div>

          {/* NOW divider + label (right aligned to avoid crowding the chip). */}
          <div
            className="absolute"
            style={{
              left: `${nowPercent}%`,
              top: 13,
              width: 2,
              height: 16,
              background: "var(--ink2)",
              transform: "translateX(-50%)",
              borderRadius: 1,
            }}
          />
          <div
            className="absolute right-0"
            style={{
              top: 3,
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: ".08em",
              color: "var(--ink2)",
            }}
          >
            NOW
          </div>

          {/* Start / end time labels — always shown for observed-only frames. */}
          {frameCount > 0 && (
            <div
              className="absolute left-0"
              style={{
                top: 30,
                fontSize: 11,
                fontWeight: 650,
                letterSpacing: ".04em",
                color: "var(--mut)",
              }}
            >
              {formatTime(frames[0].time)}
            </div>
          )}
          {frameCount > 0 && (
            <div
              className="absolute right-0"
              style={{
                top: 30,
                fontSize: 11,
                fontWeight: 650,
                letterSpacing: ".04em",
                color: "var(--mut)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatTime(frames[frameCount - 1].time)}
            </div>
          )}

          {/* Thumb. */}
          <div
            className="absolute"
            style={{
              left: `${thumbPercent}%`,
              top: 21,
              width: 22,
              height: 22,
              borderRadius: 99,
              background: "var(--surface)",
              border: "3px solid var(--link)",
              transform: "translate(-50%,-50%)",
              boxShadow: "0 1px 4px rgba(0,0,0,.3)",
              pointerEvents: "none",
            }}
          />
        </div>

        {currentFrame && (
          <span className="inline-flex w-16 flex-none flex-col items-end gap-[2px]">
            <span
              className="text-xs font-bold text-ink2 leading-none"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatTime(currentFrame.time)}
            </span>
            <span
              className="leading-none"
              style={{ fontSize: 9, fontWeight: 800, letterSpacing: ".08em", color: chipColor }}
            >
              {chipKind}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
