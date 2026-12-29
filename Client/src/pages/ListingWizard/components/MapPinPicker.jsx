import { useEffect } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [22.5937, 78.9629];
const SELECTED_LOCATION_ZOOM = 14;
const DEFAULT_ZOOM = 5;

const locationMarkerIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const isValidCoordinate = (latitude, longitude) =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

function MapClickHandler({ onLocationChange, disabled }) {
  useMapEvents({
    click(event) {
      if (disabled) return;
      onLocationChange({
        latitude: Number(event.latlng.lat),
        longitude: Number(event.latlng.lng),
      });
    },
  });
  return null;
}

function MapCenterUpdater({ latitude, longitude }) {
  const map = useMap();
  const hasLocation = isValidCoordinate(latitude, longitude);

  useEffect(() => {
    if (hasLocation) {
      map.setView(
        [latitude, longitude],
        Math.max(map.getZoom(), SELECTED_LOCATION_ZOOM),
        { animate: true },
      );
    }
  }, [map, latitude, longitude, hasLocation]);

  return null;
}

export default function MapPinPicker({
  latitude,
  longitude,
  onLocationChange,
  disabled,
}) {
  const hasLocation = isValidCoordinate(latitude, longitude);
  const position = hasLocation ? [latitude, longitude] : null;

  const handleMarkerDragEnd = (event) => {
    const location = event.target.getLatLng();
    onLocationChange({
      latitude: Number(location.lat),
      longitude: Number(location.lng),
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-neutral-900">Map pin</h3>
        <p className="text-right text-xs text-neutral-500">
          Click the map or drag the marker to refine the location.
        </p>
      </div>
      <MapContainer
        center={position || DEFAULT_CENTER}
        zoom={hasLocation ? SELECTED_LOCATION_ZOOM : DEFAULT_ZOOM}
        scrollWheelZoom={false}
        className="z-0 h-80 w-full overflow-hidden rounded-xl border border-neutral-200 sm:h-96"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapCenterUpdater latitude={latitude} longitude={longitude} />
        <MapClickHandler
          onLocationChange={onLocationChange}
          disabled={disabled}
        />
        {position && (
          <Marker
            position={position}
            icon={locationMarkerIcon}
            draggable={!disabled}
            eventHandlers={{ dragend: handleMarkerDragEnd }}
          >
            <Popup>Selected property location</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
