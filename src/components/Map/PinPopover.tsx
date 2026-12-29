import React, { useState } from 'react';
import {
  X,
  Phone,
  Copy,
  Check,
  Navigation,
  ExternalLink,
  Pencil,
  Lock,
  Clock,
  User,
  StickyNote,
  ChevronRight,
  Send,
} from 'lucide-react';
import {
  Clinic,
  Contact,
  INTERACTION_TYPES,
  InteractionType,
  RouteGroup,
  UNASSIGNED_ROUTE_COLOR,
} from '../../types';
import {
  appleMapsUrl,
  buildFullAddress,
  copyText,
  getInvoiceRecency,
  getTodayIso,
  googleMapsUrl,
  telHref,
} from '../../lib/formatters';

interface PinPopoverProps {
  clinic: Clinic;
  primaryContact?: Contact;
  routeGroups: RouteGroup[];
  onClose: () => void;
  onOpenFullCrm: () => void;
  onUpdateClinic: (patch: Partial<Clinic> & { clinic_id: string }) => Promise<void>;
  onQuickAddNote: (payload: {
    clinic_id: string;
    interaction_type: InteractionType;
    spoken_with: string;
    note_body: string;
    noted_at: string;
  }) => Promise<void>;
}

export const PinPopover: React.FC<PinPopoverProps> = ({
  clinic,
  primaryContact,
  routeGroups,
  onClose,
  onOpenFullCrm,
  onUpdateClinic,
  onQuickAddNote,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(clinic.nickname);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [noteType, setNoteType] = useState<InteractionType>('Visit');
  const [spokenWith, setSpokenWith] = useState(primaryContact?.full_name || '');
  const [noteBody, setNoteBody] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const currentRoute = routeGroups.find((rg) => rg.route_group_id === clinic.route_group_id);
  const recency = getInvoiceRecency(clinic.last_invoice_date);
  const fullAddr = buildFullAddress(clinic);

  const handleSaveNickname = async () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setDraftName(clinic.nickname);
      setEditingName(false);
      return;
    }
    setEditingName(false);
    if (trimmed !== clinic.nickname) {
      await onUpdateClinic({
        clinic_id: clinic.clinic_id,
        nickname: trimmed,
        nickname_locked: true,
      });
    }
  };

  const handleCopyPhone = async () => {
    if (!clinic.phone) return;
    if (await copyText(clinic.phone)) {
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    }
  };

  const handleSubmitQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    setSavingNote(true);
    try {
      await onQuickAddNote({
        clinic_id: clinic.clinic_id,
        interaction_type: noteType,
        spoken_with: spokenWith.trim(),
        note_body: noteBody.trim(),
        noted_at: getTodayIso(),
      });
      setNoteBody('');
      setQuickNoteOpen(false);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="pointer-events-auto absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:w-[410px] z-30 rounded-3xl border border-slate-200/90 bg-white/98 p-4 shadow-float backdrop-blur-md">
      {/* Header: Editable Nickname + Close */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {editingName ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveNickname();
                  if (e.key === 'Escape') {
                    setDraftName(clinic.nickname);
                    setEditingName(false);
                  }
                }}
                className="w-full min-h-[40px] rounded-xl border border-teal-500 px-2.5 py-1 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="button"
                onClick={handleSaveNickname}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(clinic.nickname);
                setEditingName(true);
              }}
              className="group flex items-center gap-1.5 text-left"
              title="Tap to rename clinic (locks against ERP overwrite)"
            >
              <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-teal-800">
                {clinic.nickname}
              </h3>
              {clinic.nickname_locked ? (
                <Lock className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              ) : (
                <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-teal-700" />
              )}
            </button>
          )}

          <p className="mt-0.5 truncate text-xs text-slate-500">
            {clinic.ship_to_name || clinic.bill_to_name} ·{' '}
            <span className="font-mono font-semibold text-slate-700">#{clinic.customer_no}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close popover"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Status Badges Row */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
          style={{ backgroundColor: currentRoute?.hex_color || UNASSIGNED_ROUTE_COLOR }}
        >
          {currentRoute?.name || 'Unassigned'}
        </span>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${recency.badgeClass}`}>
          Inv: {recency.label}
        </span>
        {clinic.salesman_2_name && (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
            ISR: {clinic.salesman_2_name}
          </span>
        )}
        {clinic.parent_name && (
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
            {clinic.parent_name}
          </span>
        )}
      </div>

      {/* 1-Tap Route Color Selector */}
      <div className="mt-3 space-y-1.5">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Route Color (1-Tap Assign)
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {routeGroups.map((rg) => {
            const active = clinic.route_group_id === rg.route_group_id;
            return (
              <button
                key={rg.route_group_id}
                type="button"
                title={rg.name}
                aria-label={`Assign route ${rg.name}`}
                onClick={() =>
                  onUpdateClinic({
                    clinic_id: clinic.clinic_id,
                    route_group_id: active ? '' : rg.route_group_id,
                  })
                }
                className={`h-7 w-7 shrink-0 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                  active ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: rg.hex_color }}
              >
                {active && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Address + Directions & Phone */}
      <div className="mt-3 space-y-2 rounded-2xl bg-slate-50 p-3 border border-slate-100">
        {fullAddr && (
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs leading-relaxed text-slate-700">{fullAddr}</p>
            <div className="flex shrink-0 items-center gap-1">
              <a
                href={appleMapsUrl(clinic)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-white px-2.5 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-teal-50 hover:text-teal-800"
                title="Open in Apple Maps"
              >
                <Navigation className="h-3.5 w-3.5 text-teal-700" />
                Apple
              </a>
              <a
                href={googleMapsUrl(clinic)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-white px-2.5 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-teal-50 hover:text-teal-800"
                title="Open in Google Maps"
              >
                <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
                Maps
              </a>
            </div>
          </div>
        )}

        {clinic.phone && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
            <a
              href={telHref(clinic.phone)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline"
            >
              <Phone className="h-3.5 w-3.5" />
              {clinic.phone}
            </a>
            <div className="flex items-center gap-1">
              <a
                href={telHref(clinic.phone)}
                className="inline-flex h-8 items-center rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white hover:bg-teal-800"
              >
                Call
              </a>
              <button
                type="button"
                onClick={handleCopyPhone}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-slate-100"
              >
                {copiedPhone ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copiedPhone ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {(primaryContact || clinic.lunch_hours || clinic.best_visit_days) && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
            {primaryContact && (
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <User className="h-3 w-3 text-teal-700" />
                {primaryContact.full_name} ({primaryContact.role})
              </span>
            )}
            {(clinic.lunch_hours || clinic.best_visit_days) && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-amber-600" />
                {[clinic.lunch_hours && `Lunch: ${clinic.lunch_hours}`, clinic.best_visit_days]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Inline Quick Log Note */}
      {quickNoteOpen && (
        <form onSubmit={handleSubmitQuickNote} className="mt-3 space-y-2 rounded-2xl border border-teal-200 bg-teal-50/40 p-3">
          <div className="flex gap-2">
            <select
              value={noteType}
              onChange={(e) => setNoteType(e.target.value as InteractionType)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
            >
              {INTERACTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={spokenWith}
              onChange={(e) => setSpokenWith(e.target.value)}
              placeholder="Spoken with…"
              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder="Dictate or write visit note…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setQuickNoteOpen(false)}
              className="min-h-[38px] rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNote || !noteBody.trim()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {savingNote ? 'Saving…' : 'Save Note'}
            </button>
          </div>
        </form>
      )}

      {/* Action Buttons */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setQuickNoteOpen((v) => !v)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
        >
          <StickyNote className="h-4 w-4 text-teal-700" />
          Quick Log Note
        </button>
        <button
          type="button"
          onClick={onOpenFullCrm}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 active:scale-[0.98]"
        >
          Open Full CRM
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
