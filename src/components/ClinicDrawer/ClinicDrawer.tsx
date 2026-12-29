import React, { useState } from 'react';
import {
  X,
  Lock,
  Unlock,
  Pencil,
  Check,
  Phone,
  Copy,
  Navigation,
  ExternalLink,
  StickyNote,
  Users,
  Mail,
  Sparkles,
  Building,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  ClinicNote,
  Contact,
  CrmConfig,
  InteractionType,
  RouteGroup,
} from '../../types';
import {
  appleMapsUrl,
  buildFullAddress,
  copyText,
  getInvoiceRecency,
  googleMapsUrl,
  telHref,
} from '../../lib/formatters';
import { SheetsClient } from '../../lib/sheetsApi';
import { NotesTab } from './NotesTab';
import { ContactsTab } from './ContactsTab';
import { EmailsTab } from './EmailsTab';
import { AiEmailTab } from './AiEmailTab';

type DrawerTab = 'notes' | 'contacts' | 'emails' | 'ai';

interface ClinicDrawerProps {
  clinic: Clinic;
  contacts: Contact[];
  emails: ClinicEmail[];
  notes: ClinicNote[];
  routeGroups: RouteGroup[];
  config: CrmConfig;
  sheetsClient: SheetsClient;
  onClose: () => void;
  onUpdateClinic: (patch: Partial<Clinic> & { clinic_id: string }) => Promise<void>;
  onUpsertContact: (contact: Contact) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onUpsertEmail: (email: ClinicEmail) => Promise<void>;
  onDeleteEmail: (emailId: string) => Promise<void>;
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

export const ClinicDrawer: React.FC<ClinicDrawerProps> = ({
  clinic,
  contacts,
  emails,
  notes,
  routeGroups,
  config,
  sheetsClient,
  onClose,
  onUpdateClinic,
  onUpsertContact,
  onDeleteContact,
  onUpsertEmail,
  onDeleteEmail,
  onAddNote,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('notes');
  const [editingNickname, setEditingNickname] = useState(false);
  const [draftNickname, setDraftNickname] = useState(clinic.nickname);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showErpDetails, setShowErpDetails] = useState(false);
  const [pmsDraft, setPmsDraft] = useState(clinic.practice_mgmt_software || '');

  React.useEffect(() => {
    setDraftNickname(clinic.nickname);
    setEditingNickname(false);
    setPmsDraft(clinic.practice_mgmt_software || '');
  }, [clinic.clinic_id, clinic.nickname, clinic.practice_mgmt_software]);

  const recency = getInvoiceRecency(clinic.last_invoice_date);
  const fullAddr = buildFullAddress(clinic);

  const handleSaveNickname = async () => {
    const trimmed = draftNickname.trim();
    setEditingNickname(false);
    if (!trimmed) {
      setDraftNickname(clinic.nickname);
      return;
    }
    if (trimmed !== clinic.nickname) {
      await onUpdateClinic({
        clinic_id: clinic.clinic_id,
        nickname: trimmed,
        nickname_locked: true,
      });
    }
  };

  const handleToggleLock = async () => {
    await onUpdateClinic({
      clinic_id: clinic.clinic_id,
      nickname_locked: !clinic.nickname_locked,
    });
  };

  const handleSavePms = async () => {
    if (pmsDraft.trim() !== (clinic.practice_mgmt_software || '')) {
      await onUpdateClinic({
        clinic_id: clinic.clinic_id,
        practice_mgmt_software: pmsDraft.trim(),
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

  const hasSeparateBilling =
    clinic.billing_address_1 &&
    (clinic.billing_address_1 !== clinic.address_1 ||
      clinic.billing_state !== clinic.state);

  return (
    <aside
      aria-label="Clinic 360 Drawer"
      className="fixed z-30 flex flex-col bg-slate-50 border-slate-200 max-md:inset-x-0 max-md:bottom-0 max-md:h-[85dvh] max-md:rounded-t-3xl max-md:border-t max-md:shadow-sheet md:inset-y-0 md:right-0 md:w-[460px] md:border-l md:shadow-drawer"
    >
      {/* Mobile portrait drag indicator */}
      <div className="md:hidden flex justify-center pt-2.5 pb-1 bg-white rounded-t-3xl">
        <span className="h-1.5 w-12 rounded-full bg-slate-300" />
      </div>

      {/* Sticky Header */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-4 pt-3 pb-3 md:pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {editingNickname ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={draftNickname}
                  onChange={(e) => setDraftNickname(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveNickname();
                    if (e.key === 'Escape') {
                      setDraftNickname(clinic.nickname);
                      setEditingNickname(false);
                    }
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-teal-500 px-3 text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingNickname(true)}
                  className="group flex min-w-0 items-center gap-1.5 text-left"
                  title="Tap to edit Clinic Nickname"
                >
                  <h2 className="truncate text-lg font-extrabold tracking-tight text-slate-900 group-hover:text-teal-800">
                    {clinic.nickname}
                  </h2>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-teal-700" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleLock}
                  title={
                    clinic.nickname_locked
                      ? 'Nickname locked against ERP overwrite (tap to unlock)'
                      : 'Auto-generated nickname (tap to lock)'
                  }
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    clinic.nickname_locked
                      ? 'bg-teal-50 text-teal-700'
                      : 'text-slate-400 hover:bg-slate-100'
                  }`}
                >
                  {clinic.nickname_locked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}

            <p className="mt-0.5 truncate text-xs text-slate-500">
              {clinic.ship_to_name || clinic.bill_to_name}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Clinic Drawer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ERP Identity Badges */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
            #{clinic.customer_no}
          </span>
          {clinic.ship_to_no && (
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-slate-600">
              Ship-To {clinic.ship_to_no}
            </span>
          )}
          {clinic.mvso_customer_no && (
            <span className="rounded-lg bg-teal-50 border border-teal-200 px-2 py-0.5 font-mono font-semibold text-teal-800">
              MVSO #{clinic.mvso_customer_no}
            </span>
          )}
          {clinic.parent_name && (
            <span className="rounded-lg bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-semibold text-indigo-700">
              {clinic.parent_name}
            </span>
          )}
          {clinic.salesman_2_name && (
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              ISR: {clinic.salesman_2_name}
            </span>
          )}
          <span className={`rounded-lg border px-2 py-0.5 font-semibold ${recency.badgeClass}`}>
            Inv: {recency.label}
          </span>
        </div>

        {/* Route Color Picker */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-0.5">
            Route:
          </span>
          {routeGroups.map((rg) => {
            const active = clinic.route_group_id === rg.route_group_id;
            return (
              <button
                key={rg.route_group_id}
                type="button"
                title={rg.name}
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

        {/* Quick Contact / Address Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {clinic.phone && (
            <>
              <a
                href={telHref(clinic.phone)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Phone className="h-3.5 w-3.5" />
                {clinic.phone}
              </a>
              <button
                type="button"
                onClick={handleCopyPhone}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedPhone ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </>
          )}
          <a
            href={appleMapsUrl(clinic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Navigation className="h-3.5 w-3.5 text-teal-700" />
            Apple
          </a>
          <a
            href={googleMapsUrl(clinic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
            Google
          </a>
          <button
            type="button"
            onClick={() => setShowErpDetails((v) => !v)}
            className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-slate-100 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
          >
            ERP Info
            {showErpDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Collapsible ERP Details & Corporate Billing Info */}
        {showErpDetails && (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-2.5">
            {fullAddr && (
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Physical Ship-To Address</span>
                <p className="font-medium text-slate-800">{fullAddr}</p>
              </div>
            )}

            {hasSeparateBilling && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-2.5">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-700">
                  <Building className="h-3 w-3" />
                  Corporate Bill-To Info (AP)
                </div>
                <p className="mt-0.5 font-semibold text-slate-800">{clinic.bill_to_name}</p>
                <p className="text-slate-600">
                  {[
                    clinic.billing_address_1,
                    [clinic.billing_city, clinic.billing_state, clinic.billing_zip]
                      .filter(Boolean)
                      .join(' '),
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {clinic.customer_class_desc && (
                <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                  {clinic.customer_class_desc}
                </span>
              )}
              {clinic.default_inv_loc && (
                <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                  Whse: {clinic.default_inv_loc}
                </span>
              )}
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                mClub: <strong>{clinic.mclub_flag || 'N'}</strong>
              </span>
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                Vectra: <strong>{clinic.vectra_customer || 'N'}</strong>
              </span>
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                ProHeart: <strong>{clinic.proheart_customer || 'N'}</strong>
              </span>
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                CC Surcharge: <strong>{clinic.credit_card_surcharge || 'N'}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <label className="text-[11px] font-semibold text-slate-500 shrink-0">
                PIMS / Software:
              </label>
              <input
                type="text"
                value={pmsDraft}
                onChange={(e) => setPmsDraft(e.target.value)}
                onBlur={handleSavePms}
                onKeyDown={(e) => e.key === 'Enter' && handleSavePms()}
                placeholder="Cornerstone, ezyVet, Avimark…"
                className="flex-1 min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
          </div>
        )}

        {/* 4-Tab Bar */}
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1">
          {[
            { id: 'notes' as DrawerTab, label: 'Notes', icon: StickyNote, count: notes.length },
            { id: 'contacts' as DrawerTab, label: 'Contacts', icon: Users, count: contacts.length },
            { id: 'emails' as DrawerTab, label: 'Emails', icon: Mail, count: emails.length },
            { id: 'ai' as DrawerTab, label: 'AI Email', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      active ? 'bg-teal-50 text-teal-800' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 crm-scroll">
        {activeTab === 'notes' && (
          <NotesTab
            clinic={clinic}
            notes={notes}
            contacts={contacts}
            onUpdateClinic={onUpdateClinic}
            onAddNote={onAddNote}
          />
        )}
        {activeTab === 'contacts' && (
          <ContactsTab
            clinicId={clinic.clinic_id}
            contacts={contacts}
            onUpsertContact={onUpsertContact}
            onDeleteContact={onDeleteContact}
          />
        )}
        {activeTab === 'emails' && (
          <EmailsTab
            clinicId={clinic.clinic_id}
            emails={emails}
            onUpsertEmail={onUpsertEmail}
            onDeleteEmail={onDeleteEmail}
          />
        )}
        {activeTab === 'ai' && (
          <AiEmailTab
            clinic={clinic}
            contacts={contacts}
            emails={emails}
            notes={notes}
            config={config}
            sheetsClient={sheetsClient}
          />
        )}
      </div>
    </aside>
  );
};
