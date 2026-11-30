import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import Supercluster from 'supercluster';
import { clusterLabel, clusterSize, type MapPin } from './hostStats';

// The whole world, when there is nobody to show yet.
const DEFAULT_CENTER: L.LatLngTuple = [25, 10];
const DEFAULT_ZOOM = 2;
const MAX_ZOOM = 18;

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Only https photos are shown; anything else falls back to the initial. */
function safePhotoUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/**
 * A purple teardrop with the person's photo, or their initial when there is no photo (the
 * initial also shows while the photo loads or if it fails). Everything is escaped: it is user input.
 */
function pinIcon(pin: MapPin): L.DivIcon {
  const initial = escapeHtml(pin.name.trim().charAt(0).toLocaleUpperCase() || '?');
  const photo = safePhotoUrl(pin.photoUrl);
  const img = photo
    ? `<img class="host-pin__photo" src="${escapeHtml(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '';
  return L.divIcon({
    className: 'host-pin',
    html: `<span class="host-pin__body"><span class="host-pin__initial">${initial}</span>${img}</span>`,
    iconSize: [42, 50],
    iconAnchor: [21, 50],
    popupAnchor: [0, -46],
  });
}

const CLUSTER_PIXELS = { s: 40, m: 48, l: 56, xl: 64 } as const;

/** A round badge for several people close together: "7", "10+", "50+"... */
function clusterIcon(count: number): L.DivIcon {
  const size = clusterSize(count);
  const px = CLUSTER_PIXELS[size];
  return L.divIcon({
    className: 'host-cluster',
    html: `<span class="host-cluster__body host-cluster__body--${size}">${clusterLabel(count)}</span>`,
    iconSize: [px, px],
    iconAnchor: [px / 2, px / 2],
  });
}

interface View {
  bbox: [number, number, number, number];
  zoom: number;
}

function viewOf(map: L.Map): View {
  const bounds = map.getBounds();
  const west = bounds.getWest();
  const east = bounds.getEast();
  // Zoomed out past one copy of the world: ask for everything.
  const bbox: View['bbox'] =
    east - west >= 360
      ? [-180, -85, 180, 85]
      : [west, Math.max(bounds.getSouth(), -85), east, Math.min(bounds.getNorth(), 85)];
  return { bbox, zoom: Math.round(map.getZoom()) };
}

interface PinProps {
  index: number;
}

/**
 * Pins that are close together on screen are merged into one bigger, numbered pin.
 * Clicking it zooms in until they split apart.
 */
function ClusteredPins({ pins }: { pins: MapPin[] }) {
  const { t } = useTranslation();
  const map = useMap();
  const [view, setView] = useState(() => viewOf(map));
  useMapEvents({ moveend: () => setView(viewOf(map)) });

  const index = useMemo(() => {
    const clusters = new Supercluster<PinProps>({ radius: 60, maxZoom: MAX_ZOOM - 1 });
    clusters.load(
      pins.map((pin, i) => ({
        type: 'Feature' as const,
        properties: { index: i },
        geometry: { type: 'Point' as const, coordinates: [pin.longitude, pin.latitude] },
      })),
    );
    return clusters;
  }, [pins]);

  const icons = useMemo(() => pins.map(pinIcon), [pins]);
  const features = useMemo(() => index.getClusters(view.bbox, view.zoom), [index, view]);

  return features.map((feature) => {
    const [longitude, latitude] = feature.geometry.coordinates;
    const props = feature.properties;

    if ('cluster' in props && props.cluster) {
      const count = props.point_count;
      return (
        <Marker
          key={`cluster-${props.cluster_id}`}
          position={[latitude, longitude]}
          icon={clusterIcon(count)}
          title={t('home.map.cluster', { count })}
          eventHandlers={{
            click: () => {
              const zoom = Math.min(index.getClusterExpansionZoom(props.cluster_id), MAX_ZOOM);
              map.flyTo([latitude, longitude], zoom, { duration: 0.6 });
            },
          }}
        />
      );
    }

    const i = (props as PinProps).index;
    const pin = pins[i];
    const place = [pin.district, pin.city, pin.country].filter(Boolean).join(', ');
    const hosts = pin.hostingStatus !== 'CANT_HOST';
    return (
      <Marker key={pin.id} position={[pin.latitude, pin.longitude]} icon={icons[i]} title={pin.name}>
        <Popup>
          <span className="host-popup__name">{pin.name}</span>
          {place && <span className="host-popup__place">{place}</span>}
          <span className={hosts ? 'badge badge--can' : 'badge'}>{t(`hostingStatus.${pin.hostingStatus}`)}</span>
        </Popup>
      </Marker>
    );
  });
}

/** Zooms to show every pin once they arrive (keeping clear of the floating nav at the top). */
function FitToPins({ pins }: { pins: MapPin[] }) {
  const map = useMap();
  useEffect(() => {
    if (pins.length === 0) return;
    const bounds = L.latLngBounds(pins.map((p) => [p.latitude, p.longitude] as L.LatLngTuple));
    map.fitBounds(bounds, { paddingTopLeft: [60, 120], paddingBottomRight: [60, 60], maxZoom: 11 });
  }, [map, pins]);
  return null;
}

function ZoomControlBottomRight() {
  const map = useMap();
  useEffect(() => {
    const control = L.control.zoom({ position: 'bottomright' });
    control.addTo(map);
    return () => {
      control.remove();
    };
  }, [map]);
  return null;
}

export default function HostMap({ pins }: { pins: MapPin[] }) {
  const { t } = useTranslation();

  return (
    <div className="host-map" role="region" aria-label={t('home.map.label')}>
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        minZoom={2}
        maxZoom={MAX_ZOOM}
        scrollWheelZoom
        zoomControl={false}
        worldCopyJump
      >
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution={OSM_ATTRIBUTION} maxZoom={19} className="host-map__tiles" />
        <ZoomControlBottomRight />
        <FitToPins pins={pins} />
        <ClusteredPins pins={pins} />
      </MapContainer>
    </div>
  );
}
