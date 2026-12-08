import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';

/** What other members see around the approximate point (the backend's LocationFuzzer.DisplayRadiusMeters). */
export const AREA_RADIUS_METERS = 3000;

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export interface MapPoint {
  latitude: number;
  longitude: number;
}

function FollowPoint({ point }: { point: MapPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    const center: [number, number] = [point.latitude, point.longitude];
    const zoom = Math.max(map.getZoom(), 12);
    // A map that is not on screen (zero size) cannot animate: Leaflet would compute NaN.
    const size = map.getSize();
    if (size.x === 0 || size.y === 0) map.setView(center, zoom, { animate: false });
    else map.flyTo(center, zoom, { duration: 0.6 });
  }, [map, point]);
  return null;
}

function ClickToPick({ onPick }: { onPick: (point: MapPoint) => void }) {
  useMapEvents({
    click: (event) => onPick({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
  });
  return null;
}

interface LocationMapProps {
  point: MapPoint | null;
  onPick: (point: MapPoint) => void;
}

/** The chosen area as a 3 km circle. Clicking the map moves it. */
export default function LocationMap({ point, onPick }: LocationMapProps) {
  const { t } = useTranslation();
  return (
    <div className="location-map" role="region" aria-label={t('createProfile.location.mapLabel')}>
      <MapContainer center={point ? [point.latitude, point.longitude] : [30, 15]} zoom={point ? 12 : 2} minZoom={2} scrollWheelZoom worldCopyJump>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution={OSM_ATTRIBUTION}
          maxZoom={19}
          className="host-map__tiles"
        />
        <FollowPoint point={point} />
        <ClickToPick onPick={onPick} />
        {point && (
          <>
            {/* className only works as a prop: react-leaflet passes pathOptions to setStyle, which ignores it. */}
            <Circle center={[point.latitude, point.longitude]} radius={AREA_RADIUS_METERS} className="location-map__area" />
            <CircleMarker center={[point.latitude, point.longitude]} radius={6} className="location-map__dot" />
          </>
        )}
      </MapContainer>
    </div>
  );
}
