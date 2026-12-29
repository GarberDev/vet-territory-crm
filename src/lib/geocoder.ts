import { Clinic } from '../types';
import { buildFullAddress } from './formatters';

export interface GeocodeProgress {
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentClinicName: string;
}

export interface GeocodeOptions {
  signal?: AbortSignal;
  onProgress?: (progress: GeocodeProgress) => void;
  mapboxToken?: string;
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

async function geocodeNominatim(
  query: string,
  signal?: AbortSignal
): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (Array.isArray(data) && data.length > 0) {
    const lat = Number(data[0].lat);
    const lng = Number(data[0].lon);
    if (!isNaN(lat) && !isNaN(lng)) {
      return { lat, lng };
    }
  }
  return null;
}

async function geocodeMapbox(
  query: string,
  token: string,
  signal?: AbortSignal
): Promise<{ lat: number; lng: number } | null> {
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?limit=1&country=us&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = await res.json();
  const center = data?.features?.[0]?.center;
  if (Array.isArray(center) && center.length === 2) {
    return { lng: Number(center[0]), lat: Number(center[1]) };
  }
  return null;
}

/**
 * Geocodes ONLY clinics where latitude or longitude is blank.
 * Throttled to ~1.1 req/sec for free Nominatim OpenStreetMap compliance.
 */
export async function geocodeMissingClinics(
  clinics: Clinic[],
  options: GeocodeOptions = {}
): Promise<Clinic[]> {
  const { signal, onProgress, mapboxToken } = options;
  const next = clinics.map((c) => ({ ...c }));
  const targets = next.filter((c) => c.latitude == null || c.longitude == null);

  let completed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const clinic of targets) {
    if (signal?.aborted) break;

    onProgress?.({
      total: targets.length,
      completed,
      succeeded,
      failed,
      currentClinicName: clinic.nickname || clinic.ship_to_name || clinic.bill_to_name,
    });

    const fullQuery = buildFullAddress(clinic);
    const fallbackQuery = [clinic.city, clinic.state, clinic.zip_code].filter(Boolean).join(', ');

    try {
      let coords: { lat: number; lng: number } | null = null;
      if (mapboxToken) {
        if (fullQuery) coords = await geocodeMapbox(fullQuery, mapboxToken, signal);
        if (!coords && fallbackQuery) coords = await geocodeMapbox(fallbackQuery, mapboxToken, signal);
      } else {
        if (fullQuery) coords = await geocodeNominatim(fullQuery, signal);
        if (!coords && fallbackQuery) {
          await sleep(1050, signal);
          coords = await geocodeNominatim(fallbackQuery, signal);
        }
      }

      if (coords) {
        clinic.latitude = coords.lat;
        clinic.longitude = coords.lng;
        clinic.geocode_status = 'ok';
        succeeded++;
      } else {
        clinic.geocode_status = 'failed';
        failed++;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') break;
      clinic.geocode_status = 'failed';
      failed++;
    }

    completed++;
    onProgress?.({
      total: targets.length,
      completed,
      succeeded,
      failed,
      currentClinicName: clinic.nickname || clinic.ship_to_name || clinic.bill_to_name,
    });

    // Nominatim rate limit: 1 req/sec
    if (!mapboxToken && completed < targets.length && !signal?.aborted) {
      try {
        await sleep(1100, signal);
      } catch {
        break;
      }
    }
  }

  return next;
}
