import React, { useMemo, useState } from 'react';
import {
  Pin,
  Plus,
  Check,
  Clock,
  Calendar,
  Building2,
  Send,
  Pencil,
  Search,
} from 'lucide-react';
import {
  Clinic,
  ClinicNote,
  Contact,
  INTERACTION_TYPES,
  InteractionType,
} from '../../types';
import { formatShortDate, getTodayIso } from '../../lib/formatters';

interface NotesTabProps {
  clinic: Clinic;
  notes: ClinicNote[];
  contacts: Contact[];
  onUpdateClinic: (patch: Partial<Clinic> & { clinic_id: string }) => Promise<void>;
  onAddNote: (payload: {
    clinic_id: string;
    noted_at: string;
    interaction_type: InteractionType;
    spoken_with: string;
    note_body: string;
    next_follow_up_date?: string;
    next_follow_up_note?: string;
  }) => Promise<void>;
}

const TYPE_BADGE: Record<string, string> = {
  Visit: 'bg-teal-50 text-teal-800 border-teal-200',
  Call: 'bg-sky-50 text-sky-800 border-sky-200',
  Email: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Lunch & Learn': 'bg-amber-50 text-amber-800 border-amber-200',
  'Vendor Co-Travel': 'bg-purple-50 text-purple-800 border-purple-200',
};

export const NotesTab: React.FC<NotesTabProps> = ({
  clinic,
  notes,
  contacts,
  onUpdateClinic,
  onAddNote,
}) => {
  // Pinned cheat-sheet state
  const [editingCheat, setEditingCheat] = useState(false);
  const [lunchHours, setLunchHours] = useState(clinic.lunch_hours || '');
  const [bestDays, setBestDays] = useState(clinic.best_visit_days || '');
  const [distributor, setDistributor] = useState(clinic.primary_distributor || '');
  const [pinnedNotes, setPinnedNotes] = useState(clinic.pinned_notes || '');
  const [savingCheat, setSavingCheat] = useState(false);

  // Call log filters
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState('');

  React.useEffect(() => {
    setEditingCheat(false);
    setLunchHours(clinic.lunch_hours || '');
    setBestDays(clinic.best_visit_days || '');
    setDistributor(clinic.primary_distributor || '');
    setPinnedNotes(clinic.pinned_notes || '');
    setTypeFilter('ALL');
    setLogSearch('');
  }, [clinic.clinic_id, clinic.lunch_hours, clinic.best_visit_days, clinic.primary_distributor, clinic.pinned_notes]);

  // New note form state
  const primaryContact = contacts.find((c) => c.is_primary) || contacts[0];
  const [interactionType, setInteractionType] = useState<InteractionType>('Visit');
  const [notedAt, setNotedAt] = useState(getTodayIso());
  const [spokenWith, setSpokenWith] = useState(primaryContact?.full_name || '');
  const [noteBody, setNoteBody] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return [...notes]
      .sort((a, b) =>
        (b.noted_at || b.created_at).localeCompare(a.noted_at || a.created_at)
      )
      .filter((n) => {
        if (typeFilter !== 'ALL' && n.interaction_type !== typeFilter) return false;
        if (q) {
          return (
            n.note_body.toLowerCase().includes(q) ||
            n.spoken_with.toLowerCase().includes(q) ||
            n.interaction_type.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [notes, typeFilter, logSearch]);

  const handleSaveCheatSheet = async () => {
    setSavingCheat(true);
    try {
      await onUpdateClinic({
        clinic_id: clinic.clinic_id,
        lunch_hours: lunchHours.trim(),
        best_visit_days: bestDays.trim(),
        primary_distributor: distributor.trim(),
        pinned_notes: pinnedNotes.trim(),
      });
      setEditingCheat(false);
    } finally {
      setSavingCheat(false);
    }
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    setSubmitting(true);
    try {
      await onAddNote({
        clinic_id: clinic.clinic_id,
        noted_at: notedAt || getTodayIso(),
        interaction_type: interactionType,
        spoken_with: spokenWith.trim(),
        note_body: noteBody.trim(),
        ...(showFollowUp && followUpDate
          ? {
              next_follow_up_date: followUpDate,
              next_follow_up_note: followUpNote.trim(),
            }
          : {}),
      });
      setNoteBody('');
      setFollowUpDate('');
      setFollowUpNote('');
      setShowFollowUp(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Pinned Operational Cheat-Sheet */}
      <div className="rounded-2xl border border-amber-200/90 bg-amber-50/55 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
            <Pin className="h-3.5 w-3.5 text-amber-600" />
            Pinned Clinic Cheat-Sheet
          </div>
          {!editingCheat ? (
            <button
              type="button"
              onClick={() => setEditingCheat(true)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white px-3 py-1 text-xs font-semibold text-amber-900 border border-amber-200 hover:bg-amber-100/60"
            >
              <Pencil className="h-3 w-3" />
              Edit Cheat-Sheet
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingCheat(false)}
                className="min-h-[34px] rounded-xl px-2.5 text-xs font-semibold text-slate-600 hover:bg-white/70"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingCheat}
                onClick={handleSaveCheatSheet}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {savingCheat ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
        </div>

        {editingCheat ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Lunch Closure Hours
                </label>
                <input
                  type="text"
                  value={lunchHours}
                  onChange={(e) => setLunchHours(e.target.value)}
                  placeholder="12:00 PM – 1:30 PM"
                  className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Best Visit Days / Window
                </label>
                <input
                  type="text"
                  value={bestDays}
                  onChange={(e) => setBestDays(e.target.value)}
                  placeholder="Tue / Thu mornings"
                  className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Primary Distributor
                </label>
                <input
                  type="text"
                  value={distributor}
                  onChange={(e) => setDistributor(e.target.value)}
                  placeholder="MWI, Covetrus, Patterson"
                  className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Standing Field Notes (Scribble / Dictation Ready)
              </label>
              <textarea
                rows={2}
                value={pinnedNotes}
                onChange={(e) => setPinnedNotes(e.target.value)}
                placeholder="Parking tips, door preferences, key buying habits…"
                className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-xs text-slate-700">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="flex items-start gap-2 rounded-xl bg-white/85 p-2.5 border border-amber-100">
                <Clock className="h-3.5 w-3.5 mt-0.5 text-amber-600 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Lunch Hours</div>
                  <div className="font-semibold text-slate-800">{clinic.lunch_hours || 'Not set'}</div>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-white/85 p-2.5 border border-amber-100">
                <Calendar className="h-3.5 w-3.5 mt-0.5 text-teal-600 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Best Visit Days</div>
                  <div className="font-semibold text-slate-800">{clinic.best_visit_days || 'Not set'}</div>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-white/85 p-2.5 border border-amber-100">
                <Building2 className="h-3.5 w-3.5 mt-0.5 text-slate-500 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Primary Distributor</div>
                  <div className="font-semibold text-slate-800">{clinic.primary_distributor || 'Not set'}</div>
                </div>
              </div>
            </div>
            {clinic.pinned_notes && (
              <p className="rounded-xl bg-white/90 p-3 text-xs leading-relaxed text-slate-800 border border-amber-100 whitespace-pre-wrap">
                {clinic.pinned_notes}
              </p>
            )}
            {clinic.next_follow_up_date && (
              <div className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900">
                <span className="font-bold">Next Follow-Up ({formatShortDate(clinic.next_follow_up_date)}):</span>{' '}
                {clinic.next_follow_up_note || 'Scheduled check-in'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Call / Visit Note Composer */}
      <form
        onSubmit={handleSubmitNote}
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Log New Call or Visit</h3>
          <div className="flex flex-wrap gap-1.5">
            {INTERACTION_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setInteractionType(type)}
                className={`min-h-[36px] rounded-xl px-3 py-1 text-xs font-semibold border transition-all ${
                  interactionType === type
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={spokenWith}
            onChange={(e) => setSpokenWith(e.target.value)}
            placeholder="Spoken with (POC name)…"
            className="sm:col-span-2 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-teal-600 focus:outline-none"
          />
          <input
            type="date"
            value={notedAt}
            onChange={(e) => setNotedAt(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <textarea
          rows={3}
          value={noteBody}
          onChange={(e) => setNoteBody(e.target.value)}
          placeholder="Tap microphone to dictate or write with Apple Pencil…"
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowFollowUp((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
          >
            <Plus className="h-3.5 w-3.5" />
            {showFollowUp ? 'Hide Follow-Up Reminder' : 'Add Follow-Up Date'}
          </button>

          <button
            type="submit"
            disabled={submitting || !noteBody.trim()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Logging…' : `Save ${interactionType} to Call Log`}
          </button>
        </div>

        {showFollowUp && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              type="text"
              value={followUpNote}
              onChange={(e) => setFollowUpNote(e.target.value)}
              placeholder="Follow-up action reminder…"
              className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        )}
      </form>

      {/* Spacious Chronological Call & Visit Log */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Call &amp; Visit Log ({filteredNotes.length})
            </h3>
            {clinic.last_visit_date && (
              <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                Last Visit: {formatShortDate(clinic.last_visit_date)}
              </span>
            )}
          </div>

          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Search call log…"
              className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Type Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {['ALL', ...INTERACTION_TYPES].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-semibold border transition-all ${
                typeFilter === type
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {type === 'ALL' ? 'All Entries' : type}
            </button>
          ))}
        </div>

        {filteredNotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            {notes.length === 0
              ? 'No call or visit notes logged yet for this hospital.'
              : 'No call log entries match your current filter.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotes.map((note) => (
              <article
                key={note.note_id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                        TYPE_BADGE[note.interaction_type] ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {note.interaction_type}
                    </span>
                    {note.spoken_with && (
                      <span className="text-sm font-bold text-slate-900">
                        with {note.spoken_with}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    {formatShortDate(note.noted_at)}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                  {note.note_body}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
