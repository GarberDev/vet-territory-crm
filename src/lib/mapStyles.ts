import type { StyleSpecification } from 'maplibre-gl';

export type MapStyleId = 'positron' | 'voyager' | 'dark' | 'terrain' | 'satellite';

export interface MapStyleOption {
  id: MapStyleId;
  name: string;
  description: string;
  previewGradient: string;
  accentColor: string;
  style: string | StyleSpecification;
}

export const MAP_STYLE_STORAGE_KEY = 'vetcrm:map_style';

export const MAP_STYLES: MapStyleOption[] = [
  {
    id: 'positron',
    name: 'Clean Light',
    description: 'Bright, minimalist roads so colored route pins pop cleanly on iPad.',
    previewGradient: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 55%, #CBD5E1 100%)',
    accentColor: '#0F766E',
    style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  },
  {
    id: 'voyager',
    name: 'Street Atlas',
    description: 'Detailed highways, parks, water, and neighborhood labels.',
    previewGradient: 'linear-gradient(135deg, #FEF9C3 0%, #BBF7D0 50%, #BFDBFE 100%)',
    accentColor: '#15803D',
    style: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  },
  {
    id: 'dark',
    name: 'Dark Night',
    description: 'Low-glare dark basemap built for evening driving and high pin contrast.',
    previewGradient: 'linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #334155 100%)',
    accentColor: '#38BDF8',
    style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  },
  {
    id: 'terrain',
    name: 'Terrain & Topo',
    description: 'Topographic hills, elevation contours, and shaded relief.',
    previewGradient: 'linear-gradient(135deg, #ECFCCB 0%, #D9F99D 45%, #BEF264 75%, #A3E635 100%)',
    accentColor: '#4D7C0F',
    style: {
      version: 8,
      sources: {
        opentopo: {
          type: 'raster',
          tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap',
          maxzoom: 17,
        },
      },
      layers: [
        {
          id: 'opentopo-layer',
          type: 'raster',
          source: 'opentopo',
        },
      ],
    },
  },
  {
    id: 'satellite',
    name: 'Satellite Hybrid',
    description: 'Aerial satellite imagery with crisp street and city labels overlaid.',
    previewGradient: 'linear-gradient(135deg, #14532D 0%, #1E3A5F 55%, #0F172A 100%)',
    accentColor: '#0284C7',
    style: {
      version: 8,
      sources: {
        esri_satellite: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: 'Tiles © Esri — Maxar, Earthstar Geographics',
          maxzoom: 19,
        },
        carto_labels: {
          type: 'raster',
          tiles: [
            'https://a.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
            'https://b.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
          ],
          tileSize: 256,
          attribution: '© CARTO',
          maxzoom: 20,
        },
      },
      layers: [
        {
          id: 'esri-satellite-layer',
          type: 'raster',
          source: 'esri_satellite',
        },
        {
          id: 'carto-labels-layer',
          type: 'raster',
          source: 'carto_labels',
        },
      ],
    },
  },
];

export function getMapStyleOption(id?: string): MapStyleOption {
  return MAP_STYLES.find((s) => s.id === id) || MAP_STYLES[0];
}

export function loadSavedMapStyle(): MapStyleId {
  const saved = localStorage.getItem(MAP_STYLE_STORAGE_KEY);
  if (saved && MAP_STYLES.some((s) => s.id === saved)) {
    return saved as MapStyleId;
  }
  return 'positron';
}

export function saveMapStyle(id: MapStyleId): void {
  localStorage.setItem(MAP_STYLE_STORAGE_KEY, id);
}
