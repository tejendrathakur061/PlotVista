import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';
import useDebouncedBounds from '@/hooks/useDebouncedBounds';
import { buildPins } from '@/lib/searchPins';
import { formatArea, formatListingPrice } from '@/lib/listingFormat';
import { useCurrency } from '@/components/CurrencyProvider';
import {
  boundsKey,
  mapViewKey,
  radiusKey,
  roundCoordinate,
} from '@/lib/searchParams';

/**
 * Stage 8 map — MAP DRIVES LIST.
 *
 * The map is the primary control: when the user pans or zooms, the settled
 * viewport (bbox) becomes a search filter, so the list always describes what is
 * on screen. The URL carries the same four numbers, so a shared link opens the
 * same area. Page 1 is restored on every viewport change (see Search.jsx).
 *
 * Pins come from the same `results` array the list renders, and clustering uses
 * Leaflet.markercluster. There is no second request here, so a cluster count can
 * only ever count the Active listings already in the result set.
 */
const DEFAULT_CENTER = [30, 10];
const DEFAULT_ZOOM = 5;
const VIEWPORT_DEBOUNCE_MS = 400;

const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -28],
  shadowSize: [41, 41],
});

const toLatLngBounds = (bounds) =>
  L.latLngBounds([bounds.swLat, bounds.swLng], [bounds.neLat, bounds.neLng]);

const readMapBounds = (map) => {
  const leafletBounds = map.getBounds();
  return {
    neLat: roundCoordinate(leafletBounds.getNorthEast().lat),
    neLng: roundCoordinate(leafletBounds.getNorthEast().lng),
    swLat: roundCoordinate(leafletBounds.getSouthWest().lat),
    swLng: roundCoordinate(leafletBounds.getSouthWest().lng),
  };
};

/** Camera position in the URL's shape: 4 decimals and an integer zoom. */
const readMapView = (map) => {
  const center = map.getCenter();
  return {
    latitude: Number(center.lat.toFixed(4)),
    longitude: Number(center.lng.toFixed(4)),
    zoom: map.getZoom(),
  };
};

/**
 * Tiles with failure detection. A tileerror burst before the first successful
 * tile, or no tile at all after a few seconds, marks the map unavailable. A
 * later tileload clears it again.
 */
function MapTiles({ onStatus }) {
  const loadedRef = useRef(0);
  const errorsRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (loadedRef.current === 0) onStatus('failed');
    }, 8000);
    return () => clearTimeout(timer);
  }, [onStatus]);

  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      eventHandlers={{
        tileload: () => {
          loadedRef.current += 1;
          if (loadedRef.current === 1) onStatus('ready');
        },
        tileerror: () => {
          errorsRef.current += 1;
          if (loadedRef.current === 0 && errorsRef.current >= 3) {
            onStatus('failed');
          }
        },
      }}
    />
  );
}

/**
 * Watches the map instance: reports settled user movement, applies the viewport
 * that comes from the URL, and pans to a selected card.
 */
function MapEvents({
  resultsBounds,
  viewBounds,
  mapView,
  focus,
  radius,
  picking,
  onPickCenter,
  onViewportChange,
}) {
  const map = useMap();
  const suppressRef = useRef(false);
  const lastEmittedRef = useRef('');
  const lastRadiusRef = useRef('');
  const lastAppliedViewRef = useRef('');
  const [rawViewport, setRawViewport] = useState(null);
  const debouncedViewport = useDebouncedBounds(
    rawViewport,
    VIEWPORT_DEBOUNCE_MS,
  );

  /** Moves this component makes must not look like a user pan. */
  const runProgrammatic = (action) => {
    suppressRef.current = true;
    action();
    // Non-animated moves finish synchronously, so the flag can be cleared now.
    suppressRef.current = false;
  };

  // Collect movement, then report it once the user stops.
  useEffect(() => {
    const handler = () => {
      if (suppressRef.current) return;
      // A radius search defines the area; the camera is then view-only.
      setRawViewport({
        bounds: radius ? null : readMapBounds(map),
        view: readMapView(map),
      });
    };

    map.on('moveend', handler);
    return () => map.off('moveend', handler);
  }, [map, radius]);

  useEffect(() => {
    if (!debouncedViewport) return;
    const key = `${boundsKey(debouncedViewport.bounds)}#${mapViewKey(debouncedViewport.view)}`;
    if (key === lastEmittedRef.current) return;
    lastEmittedRef.current = key;
    onViewportChange?.(debouncedViewport);
  }, [debouncedViewport, onViewportChange]);

  // Keep the map on the viewport stored in the URL (shared links, back button),
  // or frame the results when no viewport filter is active.
  useEffect(() => {
    // A saved camera is the truth for the view; never re-frame over it.
    if (mapView) return;

    if (viewBounds) {
      if (boundsKey(viewBounds) === lastEmittedRef.current) return;
      runProgrammatic(() =>
        map.fitBounds(toLatLngBounds(viewBounds), {
          padding: [32, 32],
          maxZoom: 13,
          animate: false,
        }),
      );
      return;
    }

    // A saved camera or a radius owns the view; results must not move it.
    if (mapView || radius || !resultsBounds) return;

    runProgrammatic(() =>
      map.fitBounds(resultsBounds, {
        padding: [32, 32],
        maxZoom: 13,
        animate: false,
      }),
    );
  }, [map, mapView, radius, viewBounds, resultsBounds]);


  // Restore the camera saved in the URL (shared links, back/forward).
  useEffect(() => {
    if (!mapView) {
      lastAppliedViewRef.current = '';
      return;
    }
    const key = mapViewKey(mapView);
    if (key === lastAppliedViewRef.current) return;
    lastAppliedViewRef.current = key;

    const current = readMapView(map);
    if (mapViewKey(current) === key) return;

    runProgrammatic(() =>
      map.setView([mapView.latitude, mapView.longitude], mapView.zoom, {
        animate: false,
      }),
    );
  }, [map, mapView]);

  // List -> map: centre a selected listing without touching the results.
  useEffect(() => {
    if (!focus) return;
    runProgrammatic(() =>
      map.setView([focus.latitude, focus.longitude], focus.zoom ?? 15, {
        animate: false,
      }),
    );
  }, [map, focus]);

  // Radius mode: frame the circle once per center/distance change.
  useEffect(() => {
    if (!radius) {
      lastRadiusRef.current = '';
      return;
    }
    const key = radiusKey(radius);
    if (key === lastRadiusRef.current) return;
    lastRadiusRef.current = key;

    const circleBounds = L.latLng(radius.latitude, radius.longitude).toBounds(
      radius.radiusKm * 2000,
    );
    runProgrammatic(() =>
      map.fitBounds(circleBounds, { padding: [24, 24], animate: false }),
    );
  }, [map, radius]);

  // "Pick on map": the next click places the radius center.
  useEffect(() => {
    if (!picking) return undefined;
    const handler = (event) => onPickCenter?.(event.latlng.lat, event.latlng.lng);
    map.on('click', handler);
    const container = map.getContainer();
    const previousCursor = container.style.cursor;
    container.style.cursor = 'crosshair';

    return () => {
      map.off('click', handler);
      container.style.cursor = previousCursor;
    };
  }, [map, picking, onPickCenter]);

  return null;
}

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );

/** Same content as before clustering; Leaflet wants a string here. */
const popupHtml = (listing, displayCurrency = 'USD') => {
  const price = escapeHtml(
    formatListingPrice(listing.price, {
      mode: listing.listingMode,
      rentPeriod: listing.rentPeriod,
      fromCurrency: listing.currency || 'USD',
      toCurrency: displayCurrency,
    }),
  );
  const area = formatArea(listing.area, listing.areaUnit);
  const facts = [
    Number.isFinite(listing.bedrooms) ? `${listing.bedrooms} bd` : null,
    Number.isFinite(listing.bathrooms) ? `${listing.bathrooms} ba` : null,
    area,
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');

  return `
    <div class="w-56 text-neutral-900">
      <p class="text-sm font-semibold leading-snug">${escapeHtml(listing.title)}</p>
      <p class="mt-1 text-sm font-medium">${price}</p>
      ${facts ? `<p class="mt-0.5 text-xs text-neutral-500">${facts}</p>` : ''}
      ${
        listing.address
          ? `<p class="mt-1 line-clamp-2 text-xs text-neutral-500">${escapeHtml(listing.address)}</p>`
          : ''
      }
      <a href="/listings/${escapeHtml(listing.id)}" data-listing-link
         class="mt-2 inline-block text-xs font-semibold underline underline-offset-2">View listing</a>
    </div>
  `;
};

/** Highlighted pin for the result card the user picked. */
const selectedPinIcon = L.divIcon({
  html: '<span class="pv-pin-dot"></span>',
  className: 'pv-pin-selected',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12],
});

const clusterIcon = (cluster) => {
  const count = cluster.getChildCount();
  const size = count < 10 ? 36 : count < 100 ? 42 : 48;
  return L.divIcon({
    html: `<span class="pv-cluster-count">${count}</span>`,
    className: 'pv-cluster',
    iconSize: L.point(size, size),
  });
};

/**
 * Marker cluster group from Leaflet.markercluster. Clustering itself is the
 * plugin's job: it groups markers by pixel distance, so the same markers at the
 * same zoom always produce the same clusters.
 */
function ClusteredPins({ pins, selectedId }) {
  const { currency: displayCurrency } = useCurrency();
  const map = useMap();
  const navigate = useNavigate();
  const markersRef = useRef(new Map());

  useEffect(() => {
    const group = new MarkerClusterGroup({
      maxClusterRadius: 60,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 17,
      iconCreateFunction: clusterIcon,
    });

    const markers = pins.map(({ listing, position }) => {
      const marker = L.marker(position, {
        icon: pinIcon,
        title: listing.title,
        alt: listing.title,
      });
      marker.bindPopup(popupHtml(listing, displayCurrency), {
        maxWidth: 260,
        minWidth: 200,
      });

      // Popups are HTML strings, so the "View listing" link gets its own click
      // handler after Leaflet injects the popup. Same tab, no full page load.
      marker.on('popupopen', (event) => {
        const link = event.popup
          .getElement()
          ?.querySelector('[data-listing-link]');
        if (!link) return;
        link.addEventListener('click', (clickEvent) => {
          clickEvent.preventDefault();
          navigate(`/listings/${listing.id}`);
        });
      });
      return marker;
    });

    // Markers stay addressable so a selection can restyle one of them.
    markersRef.current = new Map(
      pins.map((pin, index) => [pin.listing.id, markers[index]]),
    );

    group.addLayers(markers);
    map.addLayer(group);

    return () => {
      markersRef.current = new Map();
      map.removeLayer(group);
    };
  }, [map, navigate, pins, displayCurrency]);

  // Selecting a card swaps that pin's icon; every other pin keeps the default.
  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      marker.setIcon(id === selectedId ? selectedPinIcon : pinIcon);
    });
  }, [selectedId, pins]);

  return null;
}

export default function SearchMap({
  results = [],
  viewBounds = null,
  focus = null,
  radius = null,
  picking = false,
  mapView = null,
  selectedId = null,
  onPickCenter,
  onViewportChange,
}) {
  const { pins, skipped, duplicates } = useMemo(() => buildPins(results), [results]);

  const resultsBounds = useMemo(
    () =>
      pins.length > 0 ? L.latLngBounds(pins.map((pin) => pin.position)) : null,
    [pins],
  );

  // Tile health: 'loading' until a tile renders, 'failed' when they cannot.
  const [tileStatus, setTileStatus] = useState('loading');
  const [tileAttempt, setTileAttempt] = useState(0);
  const mapUnavailable = tileStatus === 'failed';

  // While the provider is blocked, retry quietly every 8 seconds so the map
  // comes back on its own once tiles are reachable again.
  useEffect(() => {
    if (!mapUnavailable) return undefined;
    const timer = setInterval(() => setTileAttempt((value) => value + 1), 8000);
    return () => clearInterval(timer);
  }, [mapUnavailable]);

  // A dev-only hint: a listing without coordinates stays off the map.
  useEffect(() => {
    if (!import.meta.env.DEV || skipped.length === 0) return;
    console.warn(
      `[SearchMap] skipped ${skipped.length} listing(s) with no usable coordinates:`,
      skipped.map((listing) => `${listing.title} (${listing.id})`).join(', '),
    );
  }, [skipped]);

  // A dev-only hint: coincident listings are nudged so both pins stay clickable.
  useEffect(() => {
    if (!import.meta.env.DEV || duplicates === 0) return;
    console.warn(
      `[SearchMap] nudged ${duplicates} pin(s) that share a coordinate with another listing.`,
    );
  }, [duplicates]);

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom={false}
        // No zoom transition: `moveend` must fire even in a throttled tab, or the
        // viewport filter would never be reported.
        zoomAnimation={false}
        aria-label="Map of search results"
        className="z-0 h-[360px] w-full sm:h-[420px] min-[1400px]:h-[calc(100dvh-17rem)]! min-[1400px]:max-h-[760px] min-[1400px]:min-h-[460px]"
      >
        <MapTiles key={tileAttempt} onStatus={setTileStatus} />
        <MapEvents
          resultsBounds={resultsBounds}
          viewBounds={viewBounds}
          mapView={mapView}
          focus={focus}
          radius={radius}
          picking={picking}
          onPickCenter={onPickCenter}
          onViewportChange={onViewportChange}
        />
        {radius && (
          <>
            <Circle
              center={[radius.latitude, radius.longitude]}
              radius={radius.radiusKm * 1000}
              pathOptions={{
                color: '#171717',
                weight: 1.5,
                fillColor: '#171717',
                fillOpacity: 0.06,
              }}
            />
            <CircleMarker
              center={[radius.latitude, radius.longitude]}
              radius={5}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: '#171717',
                fillOpacity: 1,
              }}
            />
          </>
        )}
        <ClusteredPins pins={pins} selectedId={selectedId} />
      </MapContainer>

      {mapUnavailable && (
        <div
          role="alert"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-neutral-100 px-6 text-center"
        >
          <p className="max-w-xs text-sm font-medium text-neutral-900">
            Map is currently unavailable. Search results are shown below.
          </p>
          <button
            type="button"
            onClick={() => setTileAttempt((value) => value + 1)}
            className="h-9 rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
