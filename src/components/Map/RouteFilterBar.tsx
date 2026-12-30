import React, { useState } from 'react';
import {
  Calendar,
  Table2,
  Settings,
  RefreshCw,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  Contact,
  RouteGroup,
  ScheduleEntry,
  UNASSIGNED_ROUTE_COLOR,
} from '../../types';
import { GlobalSearch } from '../Search/GlobalSearch';

interface RouteFilterBarProps {
  clinics: Clinic[];
  contacts: Contact[];
  emails: ClinicEmail[];
  routeGroups: RouteGroup[];
  activeRouteFilter: string | null;
  todaySchedule: ScheduleEntry | undefined;
  cognosDataAsOf: string;
  isDemo: boolean;
  syncing: boolean;
  onSelectRouteFilter: (id: string | null) => void;
  onSelectClinicFromSearch: (clinic: Clinic) => void;
  onOpenDirectory: () => void;
  onOpenCalendar: () => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
}

export const RouteFilterBar: React.FC<RouteFilterBarProps> = ({
  clinics,
  contacts,
  emails,
  routeGroups,
  activeRouteFilter,
  todaySchedule,
  cognosDataAsOf,
  isDemo,
  syncing,
  onSelectRouteFilter,
  onSelectClinicFromSearch,
  onOpenDirectory,
  onOpenCalendar,
  onOpenSettings,
  onRefresh,
}) => {
  // Hidden by default so the top of the map stays clean & unobstructed
  const [routesExpanded, setRoutesExpanded] = useState(false);

  const countsByRoute = React.useMemo(() => {
    const map = new Map<string, number>();
    let unassigned = 0;
    for (const c of clinics) {
      if (!c.route_group_id) {
        unassigned++;
      } else {
        map.set(c.route_group_id, (map.get(c.route_group_id) || 0) + 1);
      }
    }
    map.set('UNASSIGNED', unassigned);
    return map;
  }, [clinics]);

  const todayGroup = todaySchedule
    ? routeGroups.find((rg) => rg.route_group_id === todaySchedule.route_group_id)
    : undefined;

  const isTodayActive = Boolean(todayGroup && activeRouteFilter === todayGroup.route_group_id);

  const activeGroup =
    activeRouteFilter && activeRouteFilter !== 'UNASSIGNED'
      ? routeGroups.find((rg) => rg.route_group_id === activeRouteFilter)
      : undefined;

  const activeRouteLabel =
    activeRouteFilter === null
      ? `Routes (${clinics.length})`
      : activeRouteFilter === 'UNASSIGNED'
      ? `Unassigned (${countsByRoute.get('UNASSIGNED') || 0})`
      : `${activeGroup?.name || 'Route'} (${countsByRoute.get(activeRouteFilter) || 0})`;

  const activeDotColor =
    activeRouteFilter === 'UNASSIGNED'
      ? UNASSIGNED_ROUTE_COLOR
      : activeGroup?.hex_color;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3 sm:p-4 space-y-2.5">
      {/* Row 1: Search + Compact Routes Toggle + Primary Actions (Paint removed) */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 min-w-[260px] items-center gap-2">
          <GlobalSearch
            clinics={clinics}
            contacts={contacts}
            emails={emails}
            routeGroups={routeGroups}
            onSelectClinic={onSelectClinicFromSearch}
          />

          {/* Compact Collapsible Routes Filter Button */}
          <div className="inline-flex items-center rounded-2xl bg-white/95 shadow-float border border-slate-200/85 backdrop-blur-md overflow-hidden">
            <button
              type="button"
              onClick={() => setRoutesExpanded((v) => !v)}
              aria-expanded={routesExpanded}
              className={`inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors ${
                routesExpanded || activeRouteFilter !== null
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {activeDotColor ? (
                <span
                  className="h-3 w-3 rounded-full ring-2 ring-white/80"
                  style={{ backgroundColor: activeDotColor }}
                />
              ) : (
                <Layers className="h-4 w-4 text-teal-600" />
              )}
              <span className="max-w-[140px] truncate">{activeRouteLabel}</span>
              {routesExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 opacity-80" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              )}
            </button>

            {activeRouteFilter !== null && (
              <button
                type="button"
                onClick={() => onSelectRouteFilter(null)}
                title="Reset route filter (Show All)"
                aria-label="Reset route filter"
                className="flex h-[44px] w-9 items-center justify-center bg-slate-800 text-white hover:bg-slate-700 border-l border-white/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Today's Scheduled Route 1-tap pill */}
          {todayGroup && (
            <button
              type="button"
              onClick={() =>
                onSelectRouteFilter(isTodayActive ? null : todayGroup.route_group_id)
              }
              title={todaySchedule?.event_notes || `Filter to Today's Route (${todayGroup.name})`}
              className={`hidden xl:inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-float border backdrop-blur-md transition-all active:scale-95 ${
                isTodayActive
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white/95 text-slate-800 border-slate-200/85 hover:bg-slate-50'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full ring-2 ring-white shadow-sm"
                style={{ backgroundColor: todayGroup.hex_color }}
              />
              <span>Today: {todayGroup.name}</span>
            </button>
          )}
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {isDemo && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="hidden lg:inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-50/95 px-3 py-2 text-xs font-semibold text-amber-900 border border-amber-300 shadow-float hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Demo · Connect Sheet
            </button>
          )}

          {cognosDataAsOf && !isDemo && (
            <div className="hidden xl:flex min-h-[44px] items-center rounded-2xl bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-600 shadow-float border border-slate-200/80 backdrop-blur-md">
              Cognos Data as of: <span className="ml-1 text-slate-900">{cognosDataAsOf}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-float border border-slate-200/85 backdrop-blur-md hover:bg-slate-50 active:scale-95"
          >
            <Calendar className="h-4 w-4 text-teal-700" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          <button
            type="button"
            onClick={onOpenDirectory}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-float border border-slate-200/85 backdrop-blur-md hover:bg-slate-50 active:scale-95"
          >
            <Table2 className="h-4 w-4 text-teal-700" />
            <span className="hidden sm:inline">Directory</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            title="Sync with Google Sheet"
            aria-label="Sync with Google Sheet"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-700 shadow-float border border-slate-200/85 backdrop-blur-md hover:bg-slate-50 active:scale-95"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin text-teal-700' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings, Map Style & Cognos Import"
            aria-label="Settings, Map Style and Cognos Import"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-700 shadow-float border border-slate-200/85 backdrop-blur-md hover:bg-slate-50 active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Route Colors Bar (hidden by default so it never crowds the map) */}
      {routesExpanded && (
        <div className="pointer-events-auto rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-float backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onSelectRouteFilter(null);
                setRoutesExpanded(false);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all active:scale-95 ${
                activeRouteFilter === null
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>Show All</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeRouteFilter === null ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {clinics.length}
              </span>
            </button>

            {todayGroup && (
              <button
                type="button"
                onClick={() => {
                  onSelectRouteFilter(isTodayActive ? null : todayGroup.route_group_id);
                  setRoutesExpanded(false);
                }}
                className={`xl:hidden inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all active:scale-95 ${
                  isTodayActive
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-teal-50 text-teal-900 border-teal-300'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full ring-1 ring-white"
                  style={{ backgroundColor: todayGroup.hex_color }}
                />
                <span>Today’s Route</span>
              </button>
            )}

            {routeGroups.map((rg) => {
              const count = countsByRoute.get(rg.route_group_id) || 0;
              const active = activeRouteFilter === rg.route_group_id;
              return (
                <button
                  key={rg.route_group_id}
                  type="button"
                  onClick={() => {
                    onSelectRouteFilter(active ? null : rg.route_group_id);
                    setRoutesExpanded(false);
                  }}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: rg.hex_color }}
                  />
                  <span>{rg.name}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onSelectRouteFilter(activeRouteFilter === 'UNASSIGNED' ? null : 'UNASSIGNED');
                setRoutesExpanded(false);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all active:scale-95 ${
                activeRouteFilter === 'UNASSIGNED'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: UNASSIGNED_ROUTE_COLOR }}
              />
              <span>Unassigned</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeRouteFilter === 'UNASSIGNED'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {countsByRoute.get('UNASSIGNED') || 0}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
