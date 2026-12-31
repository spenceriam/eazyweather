export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface WeatherPoint {
  properties: {
    forecast: string;
    forecastHourly: string;
    forecastGridData: string;
    observationStations: string;
    gridId: string;
    gridX: number;
    gridY: number;
  };
}

export interface CurrentConditions {
  /** Null when the station observation failed QC — never coerce to 0. */
  temperature: number | null;
  temperatureUnit: string;
  /** Null when the station observation failed QC — never coerce to 0. */
  relativeHumidity: number | null;
  windSpeedValue?: number;
  windDirection: number;
  textDescription: string;
  icon: string;
  timestamp: string;
  heatIndex?: number;
  windChill?: number;
  dewpoint?: number;
  windGust?: number;
  /** Barometric pressure converted to inches of mercury. */
  pressureInHg?: number;
  precipitationLastHour?: number;
  snowDepth?: number;
  /** Station visibility converted to miles. */
  visibilityMiles?: number;
  sunriseTime?: string;
  sunsetTime?: string;
  todayHigh?: number;
  todayLow?: number;
  timezone?: string;
}

/** NWS probability-of-precipitation object, passed through verbatim on forecast periods. */
export interface PrecipProbability {
  unitCode?: string;
  value: number | null;
}

export interface ForecastPeriod {
  number: number;
  name: string;
  startTime: string;
  endTime: string;
  temperature: number;
  temperatureUnit: string;
  windSpeed: string;
  windDirection: string;
  icon: string;
  shortForecast: string;
  detailedForecast: string;
  isDaytime: boolean;
  /** Present on raw NWS periods; value may be null when NWS omits it. */
  probabilityOfPrecipitation?: PrecipProbability;
}

export interface HourlyForecast {
  startTime: string;
  temperature: number;
  temperatureUnit: string;
  windSpeed: string;
  shortForecast: string;
  icon: string;
  isDaytime: boolean;
  /** Present on raw NWS periods; value may be null when NWS omits it. */
  probabilityOfPrecipitation?: PrecipProbability;
}

export interface Location {
  type: "coordinates" | "manual";
  coordinates: Coordinates;
  displayName?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface MonthlyDay {
  date: number;
  temperature: number;
  condition: string;
  icon: string;
  dataType: 'historical' | 'forecast' | 'prediction';
}

export interface MonthlyForecast {
  month: number;
  year: number;
  days: MonthlyDay[];
}

export interface DailyForecast {
  date: string;
  dayName: string;
  high: number;
  low: number;
  icon: string;
  shortForecast: string;
  detailedForecast: string;
  windSpeed: string;
  windDirection: string;
  humidity?: number;
  sunriseTime?: string;
  sunsetTime?: string;
  isDaytime: boolean;
  temperatureUnit: string;
}

export interface CarouselCard {
  id: string;
  type: 'current' | 'forecast' | 'navigation';
  data?: CurrentConditions | DailyForecast;
}
