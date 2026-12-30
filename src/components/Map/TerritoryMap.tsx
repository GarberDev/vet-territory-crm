import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LocateFixed, Maximize2, Loader2 } from 'lucide-react';
import { Clinic, RouteGroup, UNASSIGNED_ROUTE_COLOR } from '../../types';
import { computeDisplayCoordinates } from '../../lib/formatters';
import { getMapStyleOption, MapStyleId } from '../../lib/mapStyles';

interface TerritoryMapProps {
  clinics: Clinic[];
  routeGroups: RouteGroup[];
  selectedClinicId: string | null;
  mapStyleId: MapStyleId;
  flyToTarget: { clinicId: string; timestamp: number } | null;
  onPinClick: (clinic: Clinic) => void;
  onMapMoveDismiss: () => void;
}

export const TerritoryMap: React.FC<TerritoryMapProps> = ({
  clinics,
  routeGroups,
  selectedClinicId,
  mapStyleId,
  flyToTarget,
  onPinClick,
  onMapMoveDismiss,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const appliedStyleRef = useRef<MapStyleId>(mapStyleId);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const gpsMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hasAutoFitRef = useRef(false);

  const onPinClickRef = useRef(onPinClick);
  onPinClickRef.current = onPinClick;
  const onDismissRef = useRef(onMapMoveDismiss);
  onDismissRef.current = onMapMoveDismiss;

  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [mapReady, setMapReady] = useState(false);

  const routeColorMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const rg of routeGroups) {
      m.set(rg.route_group_id, rg.hex_color);
    }
    return m;
  }, [routeGroups]);

  const displayCoords = useMemo(() => computeDisplayCoordinates(clinics), [clinics]);

  // Initialize MapLibre instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialStyle = getMapStyleOption(mapStyleId).style;
    appliedStyleRef.current = mapStyleId;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: [-117.8265, 33.6846],
      zoom: 10.5,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

    map.on('load', () => {
      setMapReady(true);
    });

    // Dismiss clinic popover card anytime the user starts dragging, zooming, or panning the map
    const handleUserMoveStart = (e: { originalEvent?: Event }) => {
      if (e.originalEvent) {
        onDismissRef.current();
      }
    };
    map.on('dragstart', handleUserMoveStart);
    map.on('zoomstart', handleUserMoveStart);
    map.on('rotatestart', handleUserMoveStart);
    map.on('pitchstart', handleUserMoveStart);

    map.on('click', (e) => {
      const target = e.originalEvent.target as HTMLElement | null;
      if (target && target.closest('.vet-pin-hitbox')) return;
      onDismissRef.current();
    });

    mapRef.current = map;

    return () => {
      for (const marker of markersRef.current.values()) {
        marker.remove();
      }
      markersRef.current.clear();
      gpsMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch map terrain / basemap style live when changed in Settings
  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleRef.current === mapStyleId) return;
    appliedStyleRef.current = mapStyleId;
    const nextStyle = getMapStyleOption(mapStyleId).style;
    map.setStyle(nextStyle);
  }, [mapStyleId]);

  // Sync markers whenever clinics, route colors, or selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set<string>();

    for (const clinic of clinics) {
      const coords = displayCoords.get(clinic.clinic_id);
      if (!coords) continue;

      activeIds.add(clinic.clinic_id);
      const hex = routeColorMap.get(clinic.route_group_id) || UNASSIGNED_ROUTE_COLOR;
      const isSelected = clinic.clinic_id === selectedClinicId;

      let marker = markersRef.current.get(clinic.clinic_id);
      const buildPinInner = (el: HTMLElement) => {
        el.innerHTML = `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;transition:transform 140ms ease;transform:scale(${isSelected ? 1.24 : 1});">
            ${
              isSelected
                ? `<span style="position:absolute;width:36px;height:36px;border-radius:9999px;background:${hex};opacity:0.28;pointer-events:none;"></span>`
                : ''
            }
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,0.34));">
              <circle cx="14" cy="14" r="10.5" fill="${hex}" stroke="#FFFFFF" stroke-width="${isSelected ? 3.2 : 2.5}" />
              <circle cx="14" cy="14" r="3.4" fill="#FFFFFF" fill-opacity="0.92" />
            </svg>
          </div>
        `;
        el.style.zIndex = isSelected ? '30' : '10';
        el.setAttribute('aria-label', `${clinic.nickname} (${clinic.city})`);
        el.title = `${clinic.nickname}${clinic.city ? ` — ${clinic.city}` : ''}`;
      };

      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'vet-pin-hitbox focus:outline-none';
        el.style.width = '44px';
        el.style.height = '44px';
        el.style.background = 'transparent';
        el.style.border = 'none';
        el.style.padding = '0';
        buildPinInner(el);

        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const currentClinic = (el as unknown as { __clinic?: Clinic }).__clinic || clinic;
          onPinClickRef.current(currentClinic);
        });
        (el as unknown as { __clinic?: Clinic }).__clinic = clinic;

        marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([coords.lng, coords.lat])
          .addTo(map);
        markersRef.current.set(clinic.clinic_id, marker);
      } else {
        const el = marker.getElement();
        (el as unknown as { __clinic?: Clinic }).__clinic = clinic;
        marker.setLngLat([coords.lng, coords.lat]);
        buildPinInner(el);
      }
    }

    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    if (!hasAutoFitRef.current && activeIds.size > 0) {
      hasAutoFitRef.current = true;
      fitAllVisiblePins();
    }
  }, [clinics, displayCoords, routeColorMap, selectedClinicId]);

  const fitAllVisiblePins = () => {
    const map = mapRef.current;
    if (!map) return;
    const coordsList = Array.from(displayCoords.values());
    if (coordsList.length === 0) return;

    if (coordsList.length === 1) {
      map.flyTo({
        center: [coordsList[0].lng, coordsList[0].lat],
        zoom: 13.5,
        duration: 700,
      });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const pt of coordsList) {
      bounds.extend([pt.lng, pt.lat]);
    }
    map.fitBounds(bounds, {
      padding: { top: 120, bottom: 90, left: 60, right: 60 },
      maxZoom: 14,
      duration: 700,
    });
  };

  // Fly smoothly to search/directory selection (programmatic flyTo has no originalEvent so card stays open)
  useEffect(() => {
    if (!flyToTarget || !mapRef.current) return;
    const coords = displayCoords.get(flyToTarget.clinicId);
    if (!coords) return;

    const isWide = window.innerWidth >= 768;
    mapRef.current.flyTo({
      center: [coords.lng, coords.lat],
      zoom: Math.max(mapRef.current.getZoom(), 13.2),
      offset: isWide ? [160, -40] : [0, -140],
      duration: 750,
      essential: true,
    });
  }, [flyToTarget, displayCoords]);

  const handleLocateGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsError('');
    setLocatingGps(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        if (!map) return;

        if (!gpsMarkerRef.current) {
          const el = document.createElement('div');
          el.className = 'relative flex items-center justify-center w-8 h-8 pointer-events-none';
          el.innerHTML = `
            <span class="gps-pulse-ring absolute h-7 w-7 rounded-full bg-sky-500/45"></span>
            <span class="relative h-4 w-4 rounded-full bg-sky-500 border-[3px] border-white shadow-md"></span>
          `;
          gpsMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([longitude, latitude])
            .addTo(map);
        } else {
          gpsMarkerRef.current.setLngLat([longitude, latitude]);
        }

        map.flyTo({
          center: [longitude, latitude],
          zoom: 12.8,
          duration: 750,
        });
      },
      (err) => {
        setLocatingGps(false);
        setGpsError(err.message || 'Location permission denied.');
        setTimeout(() => setGpsError(''), 4000);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="relative z-0 isolate h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      {!mapReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-100/70 backdrop-blur-[2px]">
          <div className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-float">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading Territory Map…
          </div>
        </div>
      )}

      {/* Map Utility Buttons (My GPS + Fit All) positioned cleanly above MapLibre Zoom controls */}
      <div className="absolute bottom-[156px] right-2.5 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleLocateGps}
          title="Show My GPS Location"
          aria-label="Show My GPS Location"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/95 text-slate-700 shadow-float border border-slate-200/80 backdrop-blur-md hover:bg-teal-50 hover:text-teal-800 active:scale-95 transition-all"
        >
          {locatingGps ? (
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          ) : (
            <LocateFixed className="h-5 w-5" />
          )}
        </button>

        <button
          type="button"
          onClick={fitAllVisiblePins}
          title="Fit All Visible Clinics"
          aria-label="Fit All Visible Clinics"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/95 text-slate-700 shadow-float border border-slate-200/80 backdrop-blur-md hover:bg-teal-50 hover:text-teal-800 active:scale-95 transition-all"
        >
          <Maximize2 className="h-5 w-5" />
        </button>
      </div>

      {gpsError && (
        <div className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-xl bg-slate-900/95 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {gpsError}
        </div>
      )}
    </div>
  );
};
