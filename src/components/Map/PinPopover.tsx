import React, { useEffect, useState } from 'react';
import {
  X,
  Phone,
  Copy,
  Check,
  Pencil,
  Lock,
  Clock,
  User,
  StickyNote,
  ChevronRight,
  Send,
  Mail,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  Contact,
  INTERACTION_TYPES,
  InteractionType,
  RouteGroup,
} from '../../types';
import {
  buildFullAddress,
  copyText,
  formatClinicShareText,
  getInvoiceRecency,
  getTodayIso,
  telHref,
} from '../../lib/formatters';
import { NavIconsBar } from './NavIconsBar';

interface PinPopoverProps {
  clinic: Clinic;
  primaryContact?: Contact;
  primaryEmail?: ClinicEmail;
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
  onToast?: (msg: string) => void;
}

export const PinPopover: React.FC<PinPopoverProps> = ({
  clinic,
  primaryContact,
  primaryEmail,
  routeGroups,
  onClose,
  onOpenFullCrm,
  onUpdateClinic,
  onQuickAddNote,
  onToast,
}) => {
  const currentRoute = routeGroups.find((rg) => rg.route_group_id === clinic.route_group_id);
  const isRouteAssigned = Boolean(currentRoute);

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(clinic.nickname);
  const [draftLunch, setDraftLunch] = useState(clinic.lunch_hours || '');
  const [draftBestDays, setDraftBestDays] = useState(clinic.best_visit_days || '');
  const [savingEdit, setSavingEdit] = useState(false);

  const [copiedSummary, setCopiedSummary] = useState(false);

  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [noteType, setNoteType] = useState<InteractionType>('Visit');
  const [spokenWith, setSpokenWith] = useState(primaryContact?.full_name || '');
  const [noteBody, setNoteBody] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    setIsEditing(false);
    setDraftName(clinic.nickname);
    setDraftLunch(clinic.lunch_hours || '');
    setDraftBestDays(clinic.best_visit_days || '');
    setQuickNoteOpen(false);
    setSpokenWith(primaryContact?.full_name || '');
  }, [clinic.clinic_id, clinic.nickname, clinic.lunch_hours, clinic.best_visit_days, primaryContact?.full_name]);

  const recency = getInvoiceRecency(clinic.last_invoice_date);
  const fullAddr = buildFullAddress(clinic);

  const handleSaveDetails = async () => {
    setSavingEdit(true);
    try {
      const trimmedName = draftName.trim() || clinic.nickname;
      const patch: Partial<Clinic> & { clinic_id: string } = {
        clinic_id: clinic.clinic_id,
        lunch_hours: draftLunch.trim(),
        best_visit_days: draftBestDays.trim(),
      };
      if (trimmedName !== clinic.nickname) {
        patch.nickname = trimmedName;
        patch.nickname_locked = true;
      }
      await onUpdateClinic(patch);
      setIsEditing(false);
      onToast?.('Clinic details updated');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAssignRoute = async (routeGroupId: string) => {
    await onUpdateClinic({
      clinic_id: clinic.clinic_id,
      route_group_id: routeGroupId,
    });
    // Once assigned, automatically lock the card color (exit edit mode)
    if (routeGroupId) {
      setIsEditing(false);
    }
  };

  const handleCopyClinicInfo = async () => {
    const text = formatClinicShareText(clinic, primaryEmail?.email_address);
    if (await copyText(text)) {
      setCopiedSummary(true);
      onToast?.('Copied clinic info (Name, Account #, ISR, Address, Phone, Email)');
      setTimeout(() => setCopiedSummary(false), 2000);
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

  const routeHex = currentRoute?.hex_color;

  return (
    <div
      className="pointer-events-auto absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:w-[432px] z-30 overflow-hidden rounded-3xl shadow-2xl transition-colors duration-200"
      style={
        isRouteAssigned && routeHex
          ? {
              backgroundColor: routeHex,
              border: `2px solid ${routeHex}`,
            }
          : {
              backgroundColor: '#FFFFFF',
              border: '1px solid rgba(203, 213, 225, 0.9)',
            }
      }
    >
      {/* Colored Header Section */}
      <div
        className={`px-4 pt-4 pb-3 ${
          isRouteAssigned ? 'text-white' : 'text-slate-900 border-b border-slate-100'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-extrabold tracking-tight">
                {clinic.nickname}
              </h3>
              {isRouteAssigned && (
                <span
                  title={`Route locked: ${currentRoute?.name}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm"
                >
                  <Lock className="h-2.5 w-2.5" />
                  {currentRoute?.name}
                </span>
              )}
            </div>
            <p
              className={`mt-0.5 truncate text-xs ${
                isRouteAssigned ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              {clinic.ship_to_name || clinic.bill_to_name} ·{' '}
              <span className="font-mono font-semibold">#{clinic.customer_no}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              aria-label={isEditing ? 'Close edit mode' : 'Edit clinic details'}
              title={isEditing ? 'Cancel Edit' : 'Edit Clinic & Route Color'}
              className={`inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                isRouteAssigned
                  ? isEditing
                    ? 'bg-white text-slate-900'
                    : 'bg-white/20 text-white hover:bg-white/30'
                  : isEditing
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{isEditing ? 'Editing' : 'Edit'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close popover"
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                isRouteAssigned
                  ? 'bg-black/15 text-white hover:bg-black/25'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status Badges Row */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isRouteAssigned
                ? 'bg-white/95 text-slate-900 border-white/60'
                : recency.badgeClass
            }`}
          >
            <span
              className="mr-1.5 h-2 w-2 rounded-full"
              style={{ backgroundColor: recency.dotColor }}
            />
            Inv: {recency.label}
          </span>
          {clinic.salesman_2_name && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isRouteAssigned
                  ? 'bg-black/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              ISR: {clinic.salesman_2_name}
            </span>
          )}
          {clinic.parent_name && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isRouteAssigned
                  ? 'bg-black/20 text-white'
                  : 'bg-indigo-50 text-indigo-700'
              }`}
            >
              {clinic.parent_name}
            </span>
          )}
        </div>
      </div>

      {/* Inner High-Contrast Surface */}
      <div
        className={`p-4 space-y-3 ${
          isRouteAssigned ? 'bg-white/95 rounded-t-2xl' : 'bg-white'
        }`}
      >
        {/* Route Color Picker: ONLY shown when unassigned OR when Edit button is tapped */}
        {(!isRouteAssigned || isEditing) && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-3 space-y-3">
            {isEditing && (
              <div className="space-y-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Clinic Nickname
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Lunch Hours
                    </label>
                    <input
                      type="text"
                      value={draftLunch}
                      onChange={(e) => setDraftLunch(e.target.value)}
                      placeholder="12:00 – 1:00 PM"
                      className="w-full min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Best Visit Days
                    </label>
                    <input
                      type="text"
                      value={draftBestDays}
                      onChange={(e) => setDraftBestDays(e.target.value)}
                      placeholder="Tue / Thu AM"
                      className="w-full min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {isRouteAssigned
                    ? 'Change Route Color (tap to assign & lock)'
                    : 'Assign Route Color (locks card color)'}
                </span>
                {isRouteAssigned && (
                  <button
                    type="button"
                    onClick={() => handleAssignRoute('')}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Unassign
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {routeGroups.map((rg) => {
                  const active = clinic.route_group_id === rg.route_group_id;
                  return (
                    <button
                      key={rg.route_group_id}
                      type="button"
                      title={rg.name}
                      aria-label={`Assign route ${rg.name}`}
                      onClick={() => handleAssignRoute(rg.route_group_id)}
                      className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                        active
                          ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                          : 'opacity-90 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: rg.hex_color }}
                    >
                      {active && <Check className="h-4 w-4 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {isEditing && (
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="min-h-[38px] rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={handleSaveDetails}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingEdit ? 'Saving…' : 'Save & Lock'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Address + Icon-Only Navigation (Apple Maps, Google Maps, CarPlay, Tesla) */}
        <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3 border border-slate-200/70">
          {fullAddr && (
            <div className="flex items-center justify-between gap-2.5">
              <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-slate-700">
                {fullAddr}
              </p>
              <NavIconsBar clinic={clinic} size="sm" onTeslaFeedback={onToast} />
            </div>
          )}

          {/* Phone (1-tap call only — NO copy button next to phone) & Primary Email */}
          {(clinic.phone || primaryEmail) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
              {clinic.phone && (
                <a
                  href={telHref(clinic.phone)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {clinic.phone}
                </a>
              )}
              {primaryEmail && (
                <a
                  href={`mailto:${encodeURIComponent(primaryEmail.email_address)}`}
                  className="inline-flex min-w-0 max-w-[215px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-800 truncate"
                  title={primaryEmail.email_address}
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{primaryEmail.email_address}</span>
                </a>
              )}
            </div>
          )}

          {(primaryContact || clinic.lunch_hours || clinic.best_visit_days) && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-slate-200/70 text-[11px] text-slate-600">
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
          <form
            onSubmit={handleSubmitQuickNote}
            className="space-y-2 rounded-2xl border border-teal-200 bg-teal-50/50 p-3"
          >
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

        {/* Action Row: Copy Info Summary + Quick Log Note + Full CRM View */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyClinicInfo}
            title="Copy Name, Account #, ISR, Address, Phone & Email"
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
              copiedSummary
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {copiedSummary ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4 text-slate-500" />
            )}
            <span>{copiedSummary ? 'Copied' : 'Copy Info'}</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickNoteOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
          >
            <StickyNote className="h-4 w-4 text-teal-700" />
            <span>Quick Note</span>
          </button>

          <button
            type="button"
            onClick={onOpenFullCrm}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-2xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 active:scale-[0.98]"
          >
            <span>Full CRM</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
