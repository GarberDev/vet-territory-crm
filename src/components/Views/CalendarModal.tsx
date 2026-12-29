import React, { useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Check,
  Trash2,
} from 'lucide-react';
import { RouteGroup, ScheduleEntry } from '../../types';
import { getTodayIso } from '../../lib/formatters';

interface CalendarModalProps {
  routeGroups: RouteGroup[];
  schedule: ScheduleEntry[];
  onClose: () => void;
  onSaveSchedule: (entry: ScheduleEntry) => Promise<void>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarModal: React.FC<CalendarModalProps> = ({
  routeGroups,
  schedule,
  onClose,
  onSaveSchedule,
}) => {
  const todayIso = getTodayIso();
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const scheduleMap = useMemo(() => {
    const m = new Map<string, ScheduleEntry>();
    for (const s of schedule) m.set(s.schedule_date, s);
    return m;
  }, [schedule]);

  const routeMap = useMemo(() => {
    const m = new Map<string, RouteGroup>();
    for (const rg of routeGroups) m.set(rg.route_group_id, rg);
    return m;
  }, [routeGroups]);

  const currentEntry = scheduleMap.get(selectedDate);
  const [pickedRouteId, setPickedRouteId] = useState(currentEntry?.route_group_id || '');
  const [eventNotes, setEventNotes] = useState(currentEntry?.event_notes || '');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    const entry = scheduleMap.get(selectedDate);
    setPickedRouteId(entry?.route_group_id || '');
    setEventNotes(entry?.event_notes || '');
  }, [selectedDate, scheduleMap]);

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ iso: string | null; dayNum?: number }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push({ iso: null });
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ iso, dayNum: day });
    }
    return cells;
  }, [viewDate]);

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSchedule({
        schedule_date: selectedDate,
        route_group_id: pickedRouteId,
        event_notes: eventNotes.trim(),
        updated_at: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      await onSaveSchedule({
        schedule_date: selectedDate,
        route_group_id: '',
        event_notes: '',
        updated_at: new Date().toISOString(),
      });
      setPickedRouteId('');
      setEventNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-3 sm:p-6 backdrop-blur-[2px]">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Route Schedule Calendar</h2>
              <p className="text-xs text-slate-500">
                Assign Route Colors & day notes. Today’s scheduled color links straight to the Map filter bar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 overflow-y-auto crm-scroll">
          {/* Calendar Grid */}
          <div className="lg:col-span-7 p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h3 className="text-sm font-bold text-slate-900">{monthLabel}</h3>
              <button
                type="button"
                onClick={() =>
                  setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-slate-400 mb-1.5">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso) {
                  return <div key={`blank-${idx}`} className="h-14 rounded-xl bg-slate-50/40" />;
                }
                const entry = scheduleMap.get(cell.iso);
                const rg = entry ? routeMap.get(entry.route_group_id) : undefined;
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDate;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`relative flex h-16 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-all ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/60 ring-2 ring-teal-500/20'
                        : isToday
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold ${
                        isToday
                          ? 'rounded-full bg-slate-900 px-1.5 py-0.2 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    {rg && (
                      <span
                        className="w-full truncate rounded-md px-1 py-0.5 text-[9px] font-bold text-white"
                        style={{ backgroundColor: rg.hex_color }}
                      >
                        {rg.name}
                      </span>
                    )}
                    {!rg && entry?.event_notes && (
                      <span className="w-full truncate rounded-md bg-slate-200 px-1 py-0.5 text-[9px] font-semibold text-slate-700">
                        {entry.event_notes}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Day Editor */}
          <div className="lg:col-span-5 p-5 bg-slate-50/60 space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Selected Date
              </span>
              <div className="mt-0.5 flex items-center gap-2">
                <h4 className="text-base font-bold text-slate-900">{selectedDate}</h4>
                {selectedDate === todayIso && (
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                    TODAY · Synced to Map
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Assigned Route Color
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {routeGroups.map((rg) => {
                  const active = pickedRouteId === rg.route_group_id;
                  return (
                    <button
                      key={rg.route_group_id}
                      type="button"
                      onClick={() => setPickedRouteId(active ? '' : rg.route_group_id)}
                      className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/80"
                        style={{ backgroundColor: rg.hex_color }}
                      />
                      <span className="truncate">{rg.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Day Event Note (Optional)
              </label>
              <input
                type="text"
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                placeholder="e.g. Zoetis Co-Travel, Lunch & Learn…"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save Day Schedule'}
              </button>
              {currentEntry && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClear}
                  title="Clear this day"
                  className="flex h-[46px] w-[46px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
