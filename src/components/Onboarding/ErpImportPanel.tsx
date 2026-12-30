import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Loader2,
  StopCircle,
  RefreshCw,
} from 'lucide-react';
import { Clinic, ClinicEmail } from '../../types';
import { ErpParseSummary, parseErpWorkbook } from '../../lib/erpParser';
import { geocodeMissingClinics, GeocodeProgress } from '../../lib/geocoder';

interface ErpImportPanelProps {
  existingClinics: Clinic[];
  onImportComplete: (result: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erpDataAsOf: string;
  }) => Promise<void>;
  compact?: boolean;
}

export const ErpImportPanel: React.FC<ErpImportPanelProps> = ({
  existingClinics,
  onImportComplete,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [summary, setSummary] = useState<ErpParseSummary | null>(null);

  const [geocoding, setGeocoding] = useState(false);
  const [geoProgress, setGeoProgress] = useState<GeocodeProgress | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [mapboxToken, setMapboxToken] = useState('');
  const [showAdvancedGeo, setShowAdvancedGeo] = useState(false);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    setParseError('');
    setSyncMessage('');
    setSummary(null);
    setParsing(true);
    try {
      const result = await parseErpWorkbook(file, existingClinics);
      setSummary(result);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse .xlsx file.');
    } finally {
      setParsing(false);
    }
  };

  const handleRunImport = async (shouldGeocode: boolean) => {
    if (!summary) return;
    setParseError('');
    setSyncMessage('');

    let finalClinics = summary.clinics;

    if (shouldGeocode && summary.stats.needsGeocoding > 0) {
      setGeocoding(true);
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        finalClinics = await geocodeMissingClinics(summary.clinics, {
          signal: controller.signal,
          mapboxToken: mapboxToken.trim() || undefined,
          onProgress: (p) => setGeoProgress(p),
        });
      } finally {
        setGeocoding(false);
        abortRef.current = null;
      }
    }

    setSyncing(true);
    try {
      await onImportComplete({
        clinics: finalClinics,
        emails: summary.emails,
        erpDataAsOf: summary.erpDataAsOf,
      });
      setSyncMessage(
        `Synced ${finalClinics.length} clinics (Cognos Import Data as of ${summary.erpDataAsOf}) safely without overwriting locked nicknames, route colors, or notes.`
      );
      setSummary(null);
      setGeoProgress(null);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to sync clinics to Google Sheets.');
    } finally {
      setSyncing(false);
    }
  };

  const handleStopGeocoding = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="space-y-4">
      <div
        onClick={() => !parsing && !geocoding && !syncing && fileInputRef.current?.click()}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all ${
          compact ? 'p-5' : 'p-7'
        } ${
          parseError
            ? 'border-rose-300 bg-rose-50/60'
            : 'border-slate-300 bg-slate-50/80 hover:border-teal-500 hover:bg-teal-50/40'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 transition-transform group-hover:scale-105">
          {parsing ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
        </div>
        <p className="text-center text-sm font-semibold text-slate-800">
          {parsing
            ? `Parsing ${fileName}...`
            : 'Tap to upload Bill-To/Ship-To Customer List (.xlsx)'}
        </p>
        <p className="mt-1 text-center text-xs text-slate-500">
          Parsed locally on your iPad via SheetJS — preserves leading zeros, consolidates corporate AP vs Ship-To pins, and links 4XXXXXX MVSO accounts.
        </p>
      </div>

      {parseError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{parseError}</span>
        </div>
      )}

      {syncMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{syncMessage}</span>
        </div>
      )}

      {summary && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{fileName}</p>
                <p className="text-xs text-slate-500">
                  Cognos Import Data as of:{' '}
                  <span className="font-semibold text-slate-700">{summary.erpDataAsOf}</span> ·{' '}
                  {summary.rawRowCount} Excel rows parsed
                </p>
              </div>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200">
              {summary.stats.totalClinics} Consolidated Clinics
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-lg font-bold text-slate-900">{summary.stats.newClinics}</div>
              <div className="text-[11px] font-medium text-slate-500">New Clinics</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-lg font-bold text-slate-900">{summary.stats.updatedClinics}</div>
              <div className="text-[11px] font-medium text-slate-500">Safe Updates</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-lg font-bold text-teal-700">{summary.stats.mvsoLinked}</div>
              <div className="text-[11px] font-medium text-slate-500">MVSO Linked</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-lg font-bold text-amber-700">{summary.stats.needsGeocoding}</div>
              <div className="text-[11px] font-medium text-slate-500">Need Geocoding</div>
            </div>
          </div>

          {summary.stats.corporateConsolidated > 0 && (
            <p className="text-xs text-slate-600">
              Consolidated{' '}
              <span className="font-semibold text-slate-800">
                {summary.stats.corporateConsolidated}
              </span>{' '}
              Ship-To locations with separate Corporate Bill-To info so map pins always land on the physical clinic.
            </p>
          )}

          {summary.stats.needsGeocoding > 0 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowAdvancedGeo((v) => !v)}
                className="text-xs font-medium text-teal-700 underline underline-offset-2"
              >
                {showAdvancedGeo ? 'Hide optional Mapbox geocoder key' : 'Optional: Faster geocoding with Mapbox token'}
              </button>
              {showAdvancedGeo && (
                <input
                  type="text"
                  value={mapboxToken}
                  onChange={(e) => setMapboxToken(e.target.value)}
                  placeholder="Optional Mapbox pk.ey... token (blank = free OpenStreetMap Nominatim)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              )}
            </div>
          )}

          {geocoding && geoProgress && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-900">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 animate-pulse" />
                  Geocoding ({geoProgress.completed}/{geoProgress.total}): {geoProgress.currentClinicName}
                </span>
                <button
                  type="button"
                  onClick={handleStopGeocoding}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-rose-700 border border-rose-200 hover:bg-rose-50"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  Stop & Save Partial
                </button>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-teal-100">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{
                    width: `${geoProgress.total > 0 ? Math.round((geoProgress.completed / geoProgress.total) * 100) : 0}%`,
                  }}
                />
              </div>
              <div className="text-[11px] text-teal-800">
                Located: {geoProgress.succeeded} · Unresolved: {geoProgress.failed} (Cached permanently in Google Sheets once saved)
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {summary.stats.needsGeocoding > 0 && (
              <button
                type="button"
                disabled={geocoding || syncing}
                onClick={() => handleRunImport(true)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 active:scale-[0.99] disabled:opacity-50"
              >
                {geocoding || syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MapPin className="h-4 w-4" />
                )}
                Geocode {summary.stats.needsGeocoding} New & Sync to Sheet
              </button>
            )}
            <button
              type="button"
              disabled={geocoding || syncing}
              onClick={() => handleRunImport(false)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-[0.99] disabled:opacity-50 ${
                summary.stats.needsGeocoding > 0
                  ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  : 'flex-1 bg-teal-700 text-white shadow-sm hover:bg-teal-800'
              }`}
            >
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {summary.stats.needsGeocoding > 0 ? 'Sync Now (Geocode Later)' : 'Sync Cognos Import to Sheet'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
