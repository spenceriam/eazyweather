import { Modal } from "../ui/Modal";

export function PrivacyModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Privacy Policy">
      <div className="space-y-4">
        <div>
          <h3 className="font-medium text-ink mb-2">
            Information We Collect
          </h3>
          <p className="text-sm text-ui-body">
            EazyWeather collects minimal information necessary to provide
            weather services:
          </p>
          <ul className="text-sm text-ui-body mt-2 space-y-1 list-disc list-inside">
            <li>Location data (coordinates) for weather requests</li>
            <li>Location search history (stored locally on your device)</li>
            <li>Basic usage analytics (no personal information)</li>
          </ul>
        </div>

        <div>
          <h3 className="font-medium text-ink mb-2">
            How We Use Your Information
          </h3>
          <p className="text-sm text-ui-body">
            Your location information is used solely to:
          </p>
          <ul className="text-sm text-ui-body mt-2 space-y-1 list-disc list-inside">
            <li>Provide accurate weather data for your location</li>
            <li>Power location search and save search history locally</li>
            <li>Improve the accuracy of weather forecasts</li>
          </ul>
        </div>

        <div>
          <h3 className="font-medium text-ink mb-2">Data Storage</h3>
          <p className="text-sm text-ui-body">
            Location data and search history are stored locally on your device.
            You have the option to enable cookies to ensure this data persists
            reliably for up to 6 months. If cookies are disabled, data is stored
            only in your browser's localStorage. We do not collect, store, or
            transmit any personal information to our servers.
          </p>
        </div>

        <div>
          <h3 className="font-medium text-ink mb-2">
            Third-Party Services
          </h3>
          <p className="text-sm text-ui-body">
            EazyWeather uses the following third-party services:
          </p>
          <ul className="text-sm text-ui-body mt-2 space-y-1 list-disc list-inside">
            <li>
              <strong>National Weather Service:</strong> Current conditions,
              forecasts, and weather alerts from official US government weather
              service
            </li>
            <li>
              <strong>OpenStreetMap Nominatim:</strong> Location search and
              geocoding
            </li>
            <li>
              <strong>Sunrise-Sunset.org:</strong> Precise sunrise and sunset
              times calculated from geographic coordinates
            </li>
            <li>
              <strong>Iowa Environmental Mesonet (IEM) / NOAA:</strong> US
              composite radar imagery
            </li>
            <li>
              <strong>OpenStreetMap:</strong> Radar basemap tiles and map
              attribution
            </li>
            <li>
              <strong>Open-Meteo:</strong> Historical weather data used for the
              monthly outlook
            </li>
            <li>
              <strong>Google Analytics:</strong> Basic usage analytics, when
              enabled
            </li>
          </ul>
        </div>

        <div className="pt-4 border-t border-line">
          <p className="text-sm text-mut">
            <strong>Last Updated:</strong> October 2025
            <br />
            For questions about this privacy policy, contact us at:{" "}
            <strong>contact@lionmystic.com</strong>
            <br />
            This privacy policy may be updated periodically. Continued use of
            EazyWeather constitutes acceptance of these terms.
          </p>
        </div>
      </div>
    </Modal>
  );
}
