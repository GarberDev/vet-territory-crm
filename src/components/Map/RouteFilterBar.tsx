import React from 'react';
import {
  Calendar,
  Paintbrush,
  Table2,
  Settings,
  RefreshCw,
  Check,
  Sparkles,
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
  activeRouteFilter: string | null; // null = Show All, 'UNASSIGNED' = unassigned, or route_group_id
  todaySchedule: ScheduleEntry | undefined;
  erpDataAsOf: string;
  isDemo: boolean;
  syncing: boolean;
  paintMode: boolean;
  paintColorId: string;
  drawerOpen?: boolean;
  onSelectRouteFilter: (id: string | null) => void;
  onTogglePaintMode: () => void;
  onSelectPaintColor: (id: string) => void;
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
  erpDataAsOf,
  isDemo,
  syncing,
  paintMode,
  paintColorId,
  drawerOpen = false,
  onSelectRouteFilter,
  onTogglePaintMode,
  onSelectPaintColor,
  onSelectClinicFromSearch,
  onOpenDirectory,
  onOpenCalendar,
  onOpenSettings,
  onRefresh,
}) => {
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

  return (
    <div
      className={`pointer-events-none absolute left-0 top-0 z-20 p-3 sm:p-4 space-y-2.5 transition-all duration-200 ${
        drawerOpen ? 'right-0 md:right-[460px]' : 'right-0'
      }`}
    >
      {/* Row 1: Search + Primary Actions */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-1 min-w-[260px] items-center gap-2">
          <GlobalSearch
            clinics={clinics}
            contacts={contacts}
            emails={emails}
            routeGroups={routeGroups}
            onSelectClinic={onSelectClinicFromSearch}
          />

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
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-800 border-slate-200/85 hover:bg-slate-50'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full ring-2 ring-white shadow-sm"
                style={{ backgroundColor: todayGroup.hex_color }}
              />
              <span>Today: {todayGroup.name}</span>
              {todaySchedule?.event_notes && (
                <span className={`max-w-[160px] truncate text-[11px] font-normal ${isTodayActive ? 'text-slate-300' : 'text-slate-500'}`}>
                  · {todaySchedule.event_notes}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {isDemo && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="hidden md:inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-50/95 px-3 py-2 text-xs font-semibold text-amber-900 border border-amber-300 shadow-float hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Demo Mode · Connect Sheet
            </button>
          )}

          {erpDataAsOf && !isDemo && (
            <div className="hidden lg:flex min-h-[44px] items-center rounded-2xl bg-white/90 px-3 py-2 text-[11px] font-semibold text-slate-600 shadow-float border border-slate-200/80 backdrop-blur-md">
              ERP Data as of: <span className="ml-1 text-slate-900">{erpDataAsOf}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onTogglePaintMode}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-float border backdrop-blur-md transition-all active:scale-95 ${
              paintMode
                ? 'bg-teal-700 text-white border-teal-700 ring-2 ring-teal-500/30'
                : 'bg-white/95 text-slate-700 border-slate-200/85 hover:bg-slate-50'
            }`}
          >
            <Paintbrush className="h-4 w-4" />
            <span className="hidden sm:inline">{paintMode ? 'Painting' : 'Paint'}</span>
          </button>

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
            title="Settings, ERP Import & Bulk City Painter"
            aria-label="Settings and ERP Import"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-700 shadow-float border border-slate-200/85 backdrop-blur-md hover:bg-slate-50 active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Route Filter Strip OR Map Paint Mode Brush Bar */}
      <div className="pointer-events-auto">
        {paintMode ? (
          <div className="flex items-center gap-2 overflow-x-auto rounded-2xl bg-slate-900/95 px-3 py-2 text-white shadow-float backdrop-blur-md no-scrollbar">
            <span className="shrink-0 text-xs font-bold text-teal-300 flex items-center gap-1.5 pr-1">
              <Paintbrush className="h-3.5 w-3.5" />
              Tap pins to paint:
            </span>
            {routeGroups.map((rg) => {
              const selected = paintColorId === rg.route_group_id;
              return (
                <button
                  key={rg.route_group_id}
                  type="button"
                  onClick={() => onSelectPaintColor(rg.route_group_id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    selected
                      ? 'bg-white text-slate-900 ring-2 ring-teal-400 scale-[1.03]'
                      : 'bg-white/10 text-slate-100 hover:bg-white/20'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/80"
                    style={{ backgroundColor: rg.hex_color }}
                  />
                  <span>{rg.name}</span>
                  {selected && <Check className="h-3.5 w-3.5 text-teal-700" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onSelectPaintColor('')}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                paintColorId === ''
                  ? 'bg-white text-slate-900 ring-2 ring-teal-400'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-white/80"
                style={{ backgroundColor: UNASSIGNED_ROUTE_COLOR }}
              />
              Unassigned
            </button>
            <button
              type="button"
              onClick={onTogglePaintMode}
              className="ml-auto inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-500"
            >
              <X className="h-3.5 w-3.5" />
              Done
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {/* Show All Pill */}
            <button
              type="button"
              onClick={() => onSelectRouteFilter(null)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm border backdrop-blur-md transition-all active:scale-95 ${
                activeRouteFilter === null
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-700 border-slate-200/85 hover:bg-white'
              }`}
            >
              <span>Show All</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeRouteFilter === null ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {clinics.length}
              </span>
            </button>

            {/* Mobile/Tablet Today's Route pill */}
            {todayGroup && (
              <button
                type="button"
                onClick={() =>
                  onSelectRouteFilter(isTodayActive ? null : todayGroup.route_group_id)
                }
                className={`xl:hidden inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm border backdrop-blur-md transition-all active:scale-95 ${
                  isTodayActive
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-teal-50/95 text-teal-900 border-teal-300'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full ring-1 ring-white"
                  style={{ backgroundColor: todayGroup.hex_color }}
                />
                <span>Today’s Route</span>
              </button>
            )}

            {/* 10 Route Color Pills */}
            {routeGroups.map((rg) => {
              const count = countsByRoute.get(rg.route_group_id) || 0;
              const active = activeRouteFilter === rg.route_group_id;
              return (
                <button
                  key={rg.route_group_id}
                  type="button"
                  onClick={() => onSelectRouteFilter(active ? null : rg.route_group_id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm border backdrop-blur-md transition-all active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white/95 text-slate-700 border-slate-200/85 hover:bg-white'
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

            {/* Unassigned Pill */}
            <button
              type="button"
              onClick={() =>
                onSelectRouteFilter(activeRouteFilter === 'UNASSIGNED' ? null : 'UNASSIGNED')
              }
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm border backdrop-blur-md transition-all active:scale-95 ${
                activeRouteFilter === 'UNASSIGNED'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-600 border-slate-200/85 hover:bg-white'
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
        )}
      </div>
    </div>
  );
};
