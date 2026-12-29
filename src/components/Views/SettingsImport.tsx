import React, { useMemo, useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Paintbrush,
  Palette,
  Mail,
  Link2,
  Check,
  LogOut,
  ExternalLink,
  Wand2,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  CrmConfig,
  RouteGroup,
  UserSession,
} from '../../types';
import { ErpImportPanel } from '../Onboarding/ErpImportPanel';

type SettingsTab = 'import' | 'city_painter' | 'routes' | 'email_config' | 'account';

interface SettingsImportProps {
  session: UserSession;
  clinics: Clinic[];
  routeGroups: RouteGroup[];
  config: CrmConfig;
  onClose: () => void;
  onErpImport: (result: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erpDataAsOf: string;
  }) => Promise<void>;
  onBulkAssignRoute: (clinicIds: string[], routeGroupId: string) => Promise<void>;
  onSaveRouteGroup: (group: RouteGroup) => Promise<void>;
  onSaveConfig: (entries: CrmConfig) => Promise<void>;
  onLaunchWizard: () => void;
  onSignOut: (wipeCache: boolean) => void;
}

export const SettingsImport: React.FC<SettingsImportProps> = ({
  session,
  clinics,
  routeGroups,
  config,
  onClose,
  onErpImport,
  onBulkAssignRoute,
  onSaveRouteGroup,
  onSaveConfig,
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

  // Email / Config state
  const [repName, setRepName] = useState(config.rep_name || session.userName || '');
  const [promoContext, setPromoContext] = useState(config.promo_context || '');
  const [emailSignature, setEmailSignature] = useState(config.email_signature || '');
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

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

  const handleSaveConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSaved(false);
    try {
      await onSaveConfig({
        rep_name: repName.trim(),
        promo_context: promoContext.trim(),
        email_signature: emailSignature.trim(),
      });
      setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 2200);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-3 sm:p-6 backdrop-blur-[2px]">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Settings, ERP Import & Territory Tools</h2>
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

        {/* Navigation Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 py-2.5 no-scrollbar">
          {[
            { id: 'import' as SettingsTab, label: 'ERP .xlsx Import', icon: FileSpreadsheet },
            { id: 'city_painter' as SettingsTab, label: 'Bulk City Painter', icon: Paintbrush },
            { id: 'routes' as SettingsTab, label: 'Route Names', icon: Palette },
            { id: 'email_config' as SettingsTab, label: 'AI & Signature', icon: Mail },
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
                  Current ERP Data as of:{' '}
                  <strong className="text-slate-900">{config.erp_data_as_of || 'Not imported yet'}</strong>
                </span>
                <span>
                  Active Clinics: <strong className="text-slate-900">{clinics.length}</strong>
                </span>
              </div>
              <ErpImportPanel
                existingClinics={clinics}
                onImportComplete={onErpImport}
              />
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
                  <h3 className="text-sm font-bold text-slate-900">Customize Route Group Names & Colors</h3>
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

          {tab === 'email_config' && (
            <form onSubmit={handleSaveConfigForm} className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">AI Email Composer & Signature Settings</h3>
                <p className="text-xs text-slate-500">
                  Saved to your Google Sheet <code className="font-mono">Config</code> tab and injected into every AI Email Draft.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rep Name</label>
                <input
                  type="text"
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  placeholder="Justin Garber"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Monthly Promo Context
                </label>
                <textarea
                  rows={3}
                  value={promoContext}
                  onChange={(e) => setPromoContext(e.target.value)}
                  placeholder="e.g. Q4 Vectra 3D & ProHeart 12 buy-in rebate specials…"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Signature
                </label>
                <textarea
                  rows={3}
                  value={emailSignature}
                  onChange={(e) => setEmailSignature(e.target.value)}
                  placeholder={'Best,\nJustin Garber\nTerritory Sales Rep | (555) 123-4567'}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {configSaved ? 'Saved to Config Tab!' : savingConfig ? 'Saving…' : 'Save Email Config'}
              </button>
            </form>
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
