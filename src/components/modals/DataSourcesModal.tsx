import { Modal } from "../ui/Modal";

export function DataSourcesModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const dataSources = [
    {
      type: "Weather data",
      source: "National Weather Service",
      url: "https://www.weather.gov",
      description:
        "Current conditions, forecasts, and weather alerts from official US government weather service",
    },
    {
      type: "Sunrise & sunset data",
      source: "Sunrise-Sunset.org",
      url: "https://sunrise-sunset.org",
      description:
        "Precise sunrise and sunset times calculated from geographic coordinates",
    },
    {
      type: "Radar data",
      source: "Iowa Environmental Mesonet (IEM) / NOAA",
      url: "https://mesonet.agron.iastate.edu/GIS/ridge.phtml",
      description:
        "Keyless US composite radar imagery, updated every five minutes",
    },
    {
      type: "Map tiles",
      source: "OpenStreetMap",
      url: "https://www.openstreetmap.org/copyright",
      description: "Basemap tiles used behind the radar layer",
    },
    {
      type: "Historical weather data",
      source: "Open-Meteo",
      url: "https://open-meteo.com",
      description: "Historical data used to estimate the monthly outlook",
    },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Website Data Sources">
      <div className="space-y-4">
        {dataSources.map((source, index) => (
          <div key={index} className="space-y-2">
            <h3 className="font-medium text-ink">{source.type}:</h3>
            <div className="space-y-1">
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand hover:text-brand-dark dark:text-blue-300 dark:hover:text-blue-200 underline text-sm"
              >
                {source.source}
              </a>
              <p className="text-sm text-ui-body">{source.description}</p>
            </div>
          </div>
        ))}

        <div className="pt-4 border-t border-line">
          <p className="text-sm text-mut">
            Data is aggregated from multiple official sources to provide
            comprehensive weather information.
          </p>
        </div>
      </div>
    </Modal>
  );
}
