import React, { useMemo, useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Paintbrush,
  Palette,
  Map as MapIcon,
  Link2,
  Check,
  LogOut,
  ExternalLink,
  Wand2,
  Copy,
  Share2,
  Smartphone,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  CrmConfig,
  RouteGroup,
  UserSession,
} from '../../types';
import { MAP_STYLES, MapStyleId } from '../../lib/mapStyles';
import { buildDeviceConnectLink } from '../../lib/sheetsApi';
import { copyText } from '../../lib/formatters';
import { ErpImportPanel } from '../Onboarding/ErpImportPanel';

type SettingsTab = 'import' | 'map_style' | 'city_painter' | 'routes' | 'account';

interface SettingsImportProps {
  session: UserSession;
  clinics: Clinic[];
  routeGroups: RouteGroup[];
  config: CrmConfig;
  mapStyleId: MapStyleId;
  onClose: () => void;
  onChangeMapStyle: (styleId: MapStyleId) => void;
  onCognosImport: (result: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erpDataAsOf: string;
  }) => Promise<void>;
  onBulkAssignRoute: (clinicIds: string[], routeGroupId: string) => Promise<void>;
  onSaveRouteGroup: (group: RouteGroup) => Promise<void>;
  onLaunchWizard: () => void;
  onSignOut: (wipeCache: boolean) => void;
}

export const SettingsImport: React.FC<SettingsImportProps> = ({
  session,
  clinics,
  routeGroups,
  config,
  mapStyleId,
  onClose,
  onChangeMapStyle,
  onCognosImport,
  onBulkAssignRoute,
  onSaveRouteGroup,
  onLaunchWizard,
  onSignOut,
}) => {
  const [tab, setTab] = useState<SettingsTab>('import');

  // Bulk City Painter state
  const [selectedCities, setSelectedCities] = useState<Set<string>>(new Set());
  const [targetRouteId, setTargetRouteId] = useState(routeGroups[0]?.route_group_id || '');
  const [applyingCities, setApplyingCities] = useState(false);
  const [cityStatus, setCityStatus] = useState('');

  // Route Group editor state
  const [groupDrafts, setGroupDrafts] = useState<RouteGroup[]>(routeGroups);
  const [savingGroups, setSavingGroups] = useState(false);
  const [groupSaved, setGroupSaved] = useState(false);

  // Sign out cache toggle
  const [wipeCacheOnSignOut, setWipeCacheOnSignOut] = useState(false);

  const cityCounts = useMemo(() => {
    const map = new Map<string, Clinic[]>();
    for (const c of clinics) {
      const city = c.city?.trim() || '(No City)';
      const list = map.get(city) || [];
      list.push(c);
      map.set(city, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [clinics]);

  const toggleCity = (city: string) => {
    setSelectedCities((prev) => {
      const next = new Set(prev);
      if (next.has(city)) next.delete(city);
      else next.add(city);
      return next;
    });
  };

  const handleApplyCityRoute = async () => {
    if (selectedCities.size === 0) return;
    const ids: string[] = [];
    for (const [city, list] of cityCounts) {
      if (selectedCities.has(city)) {
        for (const c of list) ids.push(c.clinic_id);
      }
    }
    if (ids.length === 0) return;

    setApplyingCities(true);
    setCityStatus('');
    try {
      await onBulkAssignRoute(ids, targetRouteId);
      const rgName =
        routeGroups.find((rg) => rg.route_group_id === targetRouteId)?.name || 'Unassigned';
      setCityStatus(`Updated ${ids.length} clinics across ${selectedCities.size} city(ies) → ${rgName}.`);
      setSelectedCities(new Set());
    } finally {
      setApplyingCities(false);
    }
  };

  const handleSaveAllGroups = async () => {
    setSavingGroups(true);
    setGroupSaved(false);
    try {
      for (const g of groupDrafts) {
        await onSaveRouteGroup(g);
      }
      setGroupSaved(true);
      setTimeout(() => setGroupSaved(false), 2200);
    } finally {
      setSavingGroups(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-3 sm:p-6 backdrop-blur-[2px]">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Settings, Map Style &amp; Cognos Import
            </h2>
            <p className="text-xs text-slate-500">
              {session.authMethod === 'demo'
                ? 'Running in Local Demo Sandbox — connect your private Google Sheet anytime'
                : `Connected as ${session.userEmail}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs (AI & Signature removed; Map Style / Terrain added; ERP -> Cognos Import) */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 py-2.5 no-scrollbar">
          {[
            { id: 'import' as SettingsTab, label: 'Cognos Import', icon: FileSpreadsheet },
            { id: 'map_style' as SettingsTab, label: 'Map Terrain', icon: MapIcon },
            { id: 'city_painter' as SettingsTab, label: 'Bulk City Painter', icon: Paintbrush },
            { id: 'routes' as SettingsTab, label: 'Route Names', icon: Palette },
            { id: 'account' as SettingsTab, label: 'Sheet & Account', icon: Link2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 crm-scroll">
          {tab === 'import' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Current Cognos Import Data as of:{' '}
                  <strong className="text-slate-900">
                    {config.erp_data_as_of || 'Not imported yet'}
                  </strong>
                </span>
                <span>
                  Active Clinics: <strong className="text-slate-900">{clinics.length}</strong>
                </span>
              </div>
              <ErpImportPanel
                existingClinics={clinics}
                onImportComplete={onCognosImport}
              />
            </div>
          )}

          {tab === 'map_style' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Map Style &amp; Terrain</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Choose the map terrain and visual style you prefer. Changes apply immediately and save automatically.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {MAP_STYLES.map((styleOpt) => {
                  const selected = mapStyleId === styleOpt.id;
                  return (
                    <button
                      key={styleOpt.id}
                      type="button"
                      onClick={() => onChangeMapStyle(styleOpt.id)}
                      className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-teal-600 ring-2 ring-teal-500/30 bg-teal-50/40 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div
                        className="relative h-24 w-full flex items-center justify-center"
                        style={{ background: styleOpt.previewGradient }}
                      >
                        {/* Decorative stylized route pins */}
                        <div className="flex items-center gap-3">
                          <span className="h-4 w-4 rounded-full bg-blue-600 ring-2 ring-white shadow" />
                          <span className="h-5 w-5 rounded-full bg-teal-600 ring-2 ring-white shadow -translate-y-2" />
                          <span className="h-4 w-4 rounded-full bg-rose-600 ring-2 ring-white shadow translate-y-1" />
                        </div>
                        {selected && (
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                            <Check className="h-3 w-3 stroke-[3]" />
                            Active
                          </span>
                        )}
                      </div>
                      <div className="p-3.5">
                        <div className="text-sm font-bold text-slate-900">{styleOpt.name}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          {styleOpt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'city_painter' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Bulk City Route Assignment</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select one or more cities below, pick a Route Color, and assign every clinic in those cities in one tap.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <select
                  value={targetRouteId}
                  onChange={(e) => setTargetRouteId(e.target.value)}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
                >
                  {routeGroups.map((rg) => (
                    <option key={rg.route_group_id} value={rg.route_group_id}>
                      {rg.name}
                    </option>
                  ))}
                  <option value="">Unassigned (Gray)</option>
                </select>
                <button
                  type="button"
                  disabled={applyingCities || selectedCities.size === 0}
                  onClick={handleApplyCityRoute}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45"
                >
                  <Paintbrush className="h-4 w-4" />
                  {applyingCities
                    ? 'Applying…'
                    : `Apply to ${selectedCities.size} Selected City(ies)`}
                </button>
              </div>

              {cityStatus && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  {cityStatus}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {cityCounts.map(([city, list]) => {
                  const checked = selectedCities.has(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleCity(city)}
                      className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-all ${
                        checked
                          ? 'border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500/30'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{city}</span>
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        {list.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'routes' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Customize Route Group Names &amp; Colors</h3>
                  <p className="text-xs text-slate-500">
                    Rename routes to match your driving days or regions (e.g. &ldquo;Mon — North County&rdquo;).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingGroups}
                  onClick={handleSaveAllGroups}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {groupSaved ? 'Saved!' : savingGroups ? 'Saving…' : 'Save Routes'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {groupDrafts.map((g, idx) => (
                  <div
                    key={g.route_group_id}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5"
                  >
                    <input
                      type="color"
                      value={g.hex_color}
                      onChange={(e) => {
                        const next = [...groupDrafts];
                        next[idx] = { ...g, hex_color: e.target.value };
                        setGroupDrafts(next);
                      }}
                      className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-slate-300 bg-white p-1"
                    />
                    <input
                      type="text"
                      value={g.name}
                      onChange={(e) => {
                        const next = [...groupDrafts];
                        next[idx] = { ...g, name: e.target.value };
                        setGroupDrafts(next);
                      }}
                      className="flex-1 min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">Backend Connection</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      session.authMethod === 'demo'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {session.authMethod === 'demo' ? 'Local Demo Sandbox' : 'Live Google Sheet Connected'}
                  </span>
                </div>
                <p className="text-slate-600">
                  Signed-in User: <strong className="text-slate-900">{session.userEmail}</strong>
                </p>
                {session.sheetUrl && (
                  <p className="text-slate-600 break-all">
                    Google Sheet:{' '}
                    <a
                      href={session.sheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 underline"
                    >
                      Open Private Sheet
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                )}
                {session.webAppUrl && (
                  <p className="font-mono text-[11px] text-slate-500 break-all">
                    Web App: {session.webAppUrl}
                  </p>
                )}
              </div>

              {session.authMethod !== 'demo' && session.webAppUrl && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-950">
                    <Smartphone className="h-4 w-4 text-teal-700" />
                    Easy Sign-In Link for Your iPhone / Other Devices
                  </div>
                  <p className="text-xs text-teal-900/85">
                    Send this link to another device so you never have to paste your Apps Script URL again. It does <strong>not</strong> include your password — just open the link and sign in with your password.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const link = buildDeviceConnectLink(session);
                        if (await copyText(link)) {
                          setCityStatus('Easy Sign-In Link copied!');
                          setTimeout(() => setCityStatus(''), 2500);
                        }
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {cityStatus === 'Easy Sign-In Link copied!' ? 'Copied Link!' : 'Copy Easy Sign-In Link'}
                    </button>
                    {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const link = buildDeviceConnectLink(session);
                          try {
                            await navigator.share({
                              title: 'VetTerritory CRM — Easy Sign-In',
                              text: `Sign in to VetTerritory CRM (${session.userEmail})`,
                              url: link,
                            });
                          } catch {
                            // user cancelled share sheet
                          }
                        }}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-4 text-xs font-semibold text-teal-900 hover:bg-teal-50"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Share / AirDrop Link
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onLaunchWizard}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Wand2 className="h-4 w-4" />
                  {session.authMethod === 'demo'
                    ? 'Connect My Real Google Sheet (5-Step Wizard)'
                    : 'Re-run Google Sheet Setup Wizard'}
                </button>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
                <p className="text-xs font-bold text-rose-900">Sign Out / Switch Rep on Shared iPad</p>
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-rose-800">
                  <input
                    type="checkbox"
                    checked={wipeCacheOnSignOut}
                    onChange={(e) => setWipeCacheOnSignOut(e.target.checked)}
                    className="h-4 w-4 rounded border-rose-300 text-rose-600"
                  />
                  Also wipe this user’s local clinic cache from this browser
                </label>
                <button
                  type="button"
                  onClick={() => onSignOut(wipeCacheOnSignOut)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
