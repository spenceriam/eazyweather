export type AlertSeverityClass = "warning" | "watch" | "advisory";

export interface WeatherAlert {
  id: string;
  event: string;
  severityClass: AlertSeverityClass;
  headline: string;
  description: string;
  /** NWS safety instructions ("What to do"), when provided. */
  instruction?: string;
  areaDesc: string;
  counties: string[];
  effective: string;
  expires: string;
  senderName: string;
}
