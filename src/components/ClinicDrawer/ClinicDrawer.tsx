import React, { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Unlock,
  Pencil,
  Check,
  Phone,
  Copy,
  StickyNote,
  Users,
  Mail,
  Sparkles,
  Building,
  FileText,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  ClinicNote,
  Contact,
  CrmConfig,
  InteractionType,
  RouteGroup,
  UNASSIGNED_ROUTE_COLOR,
} from '../../types';
import {
  buildFullAddress,
  copyText,
  formatClinicShareText,
  getInvoiceRecency,
  telHref,
} from '../../lib/formatters';
import { SheetsClient } from '../../lib/sheetsApi';
import { NavIconsBar } from '../Map/NavIconsBar';
import { NotesTab } from './NotesTab';
import { ContactsTab } from './ContactsTab';
import { EmailsTab } from './EmailsTab';
import { AiEmailTab } from './AiEmailTab';

type SideTab = 'contacts' | 'emails' | 'ai' | 'erp';
type MobileTab = 'call_log' | SideTab;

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
  onToast?: (msg: string) => void;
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
  onToast,
}) => {
  const [sideTab, setSideTab] = useState<SideTab>('contacts');
  const [mobileTab, setMobileTab] = useState<MobileTab>('call_log');

  const [editingNickname, setEditingNickname] = useState(false);
  const [draftNickname, setDraftNickname] = useState(clinic.nickname);
  const [editingRoute, setEditingRoute] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [pmsDraft, setPmsDraft] = useState(clinic.practice_mgmt_software || '');

  React.useEffect(() => {
    setDraftNickname(clinic.nickname);
    setEditingNickname(false);
    setEditingRoute(false);
    setPmsDraft(clinic.practice_mgmt_software || '');
    setMobileTab('call_log');
  }, [clinic.clinic_id, clinic.nickname, clinic.practice_mgmt_software]);

  const currentRoute = routeGroups.find((rg) => rg.route_group_id === clinic.route_group_id);
  const routeHex = currentRoute?.hex_color || UNASSIGNED_ROUTE_COLOR;
  const primaryEmail = emails.find((e) => e.is_primary) || emails[0];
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

  const handleCopySummary = async () => {
    const text = formatClinicShareText(clinic, primaryEmail?.email_address);
    if (await copyText(text)) {
      setCopiedSummary(true);
      onToast?.('Copied clinic info (Name, Account #, ISR, Address, Phone, Email)');
      setTimeout(() => setCopiedSummary(false), 2000);
    }
  };

  const hasSeparateBilling =
    clinic.billing_address_1 &&
    (clinic.billing_address_1 !== clinic.address_1 ||
      clinic.billing_state !== clinic.state);

  const renderErpDetailsPanel = () => (
    <div className="space-y-4">
      {/* Route Assignment Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Assigned Route Color
          </span>
          <button
            type="button"
            onClick={() => setEditingRoute((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Pencil className="h-3 w-3" />
            {editingRoute ? 'Done' : 'Change'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: routeHex }}
          >
            {currentRoute && <Lock className="h-3 w-3" />}
            {currentRoute?.name || 'Unassigned'}
          </span>
        </div>

        {editingRoute && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap gap-2">
              {routeGroups.map((rg) => {
                const active = clinic.route_group_id === rg.route_group_id;
                return (
                  <button
                    key={rg.route_group_id}
                    type="button"
                    title={rg.name}
                    onClick={async () => {
                      await onUpdateClinic({
                        clinic_id: clinic.clinic_id,
                        route_group_id: rg.route_group_id,
                      });
                      setEditingRoute(false);
                    }}
                    className={`h-8 w-8 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                      active ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                    }`}
                    style={{ backgroundColor: rg.hex_color }}
                  >
                    {active && <Check className="h-4 w-4 text-white stroke-[3]" />}
                  </button>
                );
              })}
            </div>
            {currentRoute && (
              <button
                type="button"
                onClick={async () => {
                  await onUpdateClinic({ clinic_id: clinic.clinic_id, route_group_id: '' });
                  setEditingRoute(false);
                }}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear route assignment
              </button>
            )}
          </div>
        )}
      </div>

      {/* ERP Account Profile */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm text-xs">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          ERP Account Details
        </h4>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
            <div className="text-[10px] font-bold uppercase text-slate-400">Account #</div>
            <div className="font-mono font-bold text-slate-900">{clinic.customer_no || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
            <div className="text-[10px] font-bold uppercase text-slate-400">Ship-To #</div>
            <div className="font-mono font-bold text-slate-900">{clinic.ship_to_no || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
            <div className="text-[10px] font-bold uppercase text-slate-400">Assigned ISR</div>
            <div className="font-semibold text-slate-900">{clinic.salesman_2_name || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
            <div className="text-[10px] font-bold uppercase text-slate-400">Warehouse</div>
            <div className="font-semibold text-slate-900">{clinic.default_inv_loc || '—'}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {clinic.customer_class_desc && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              {clinic.customer_class_desc}
            </span>
          )}
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            mClub: <strong>{clinic.mclub_flag || 'N'}</strong>
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            Vectra: <strong>{clinic.vectra_customer || 'N'}</strong>
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            ProHeart: <strong>{clinic.proheart_customer || 'N'}</strong>
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            CC Surcharge: <strong>{clinic.credit_card_surcharge || 'N'}</strong>
          </span>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Practice Management Software (Editable)
          </label>
          <input
            type="text"
            value={pmsDraft}
            onChange={(e) => setPmsDraft(e.target.value)}
            onBlur={handleSavePms}
            onKeyDown={(e) => e.key === 'Enter' && handleSavePms()}
            placeholder="Cornerstone, ezyVet, Avimark…"
            className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          />
        </div>

        {hasSeparateBilling && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-700">
              <Building className="h-3 w-3" />
              Corporate Bill-To Info (AP)
            </div>
            <p className="mt-1 font-semibold text-slate-900">{clinic.bill_to_name}</p>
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
      </div>
    </div>
  );

  return (
    <section
      aria-label="Full Clinic CRM View"
      className="fixed inset-0 z-40 flex flex-col bg-slate-50"
    >
      {/* Route Color Top Accent Strip */}
      <div className="h-2 w-full shrink-0" style={{ backgroundColor: routeHex }} />

      {/* Full-Width Clinic Header */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 shadow-sm">
        <div className="mx-auto max-w-7xl space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-100 active:scale-95 transition-all"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Map
              </button>

              <div className="min-w-0 flex-1">
                {editingNickname ? (
                  <div className="flex items-center gap-1.5 max-w-md">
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
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingNickname(true)}
                      className="group flex min-w-0 items-center gap-1.5 text-left"
                      title="Tap to edit Clinic Nickname"
                    >
                      <h1 className="truncate text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 group-hover:text-teal-800">
                        {clinic.nickname}
                      </h1>
                      <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-teal-700" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleLock}
                      title={
                        clinic.nickname_locked
                          ? 'Nickname locked against ERP overwrite'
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
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: routeHex }}
                    >
                      {currentRoute?.name || 'Unassigned'}
                    </span>
                  </div>
                )}

                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="truncate text-slate-500">
                    {clinic.ship_to_name || clinic.bill_to_name}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                    #{clinic.customer_no}
                  </span>
                  {clinic.mvso_customer_no && (
                    <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
                      MVSO #{clinic.mvso_customer_no}
                    </span>
                  )}
                  {clinic.salesman_2_name && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      ISR: {clinic.salesman_2_name}
                    </span>
                  )}
                  {clinic.parent_name && (
                    <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {clinic.parent_name}
                    </span>
                  )}
                  <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${recency.badgeClass}`}>
                    Inv: {recency.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Quick Actions: Copy Clinic Info, Call, and Address + 4 Nav Icons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-all active:scale-95 ${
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
                {copiedSummary ? 'Copied Info!' : 'Copy Info'}
              </button>

              {clinic.phone && (
                <a
                  href={telHref(clinic.phone)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {clinic.phone}
                </a>
              )}
            </div>
          </div>

          {/* Address Strip + Icon-Only Navigation */}
          {fullAddr && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2 border border-slate-200/70">
              <span className="text-xs font-medium text-slate-700">{fullAddr}</span>
              <NavIconsBar clinic={clinic} size="sm" onTeslaFeedback={onToast} />
            </div>
          )}

          {/* Mobile / Portrait Segmented Tabs (< lg) */}
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1 lg:hidden">
            {[
              { id: 'call_log' as MobileTab, label: 'Call Log', icon: StickyNote, count: notes.length },
              { id: 'contacts' as MobileTab, label: 'Contacts', icon: Users, count: contacts.length },
              { id: 'emails' as MobileTab, label: 'Emails', icon: Mail, count: emails.length },
              { id: 'ai' as MobileTab, label: 'AI Email', icon: Sparkles },
              { id: 'erp' as MobileTab, label: 'ERP', icon: FileText },
            ].map((t) => {
              const Icon = t.icon;
              const active = mobileTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMobileTab(t.id)}
                  className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition-all whitespace-nowrap ${
                    active ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.label}</span>
                  {t.count !== undefined && t.count > 0 && (
                    <span className="rounded-full bg-slate-200/80 px-1.5 text-[10px]">
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Full-Screen Content (Map Completely Hidden) */}
      <div className="flex-1 overflow-hidden">
        <div className="mx-auto grid h-full max-w-7xl grid-cols-1 lg:grid-cols-12">
          {/* Primary Focus Column (67% width on iPad Landscape/Desktop): Call & Visit Log */}
          <div
            className={`h-full overflow-y-auto p-4 sm:p-6 crm-scroll lg:col-span-8 lg:border-r lg:border-slate-200 ${
              mobileTab === 'call_log' ? 'block' : 'hidden lg:block'
            }`}
          >
            <NotesTab
              clinic={clinic}
              notes={notes}
              contacts={contacts}
              onUpdateClinic={onUpdateClinic}
              onAddNote={onAddNote}
            />
          </div>

          {/* Right Companion Rail (33% width): Contacts, Emails, AI Email, ERP Info */}
          <div
            className={`h-full flex-col overflow-hidden bg-slate-50/70 lg:col-span-4 ${
              mobileTab !== 'call_log' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Desktop/iPad Landscape Side Rail Tabs */}
            <div className="hidden lg:grid grid-cols-4 gap-1 border-b border-slate-200 bg-white p-2.5 shrink-0">
              {[
                { id: 'contacts' as SideTab, label: 'Contacts', icon: Users, count: contacts.length },
                { id: 'emails' as SideTab, label: 'Emails', icon: Mail, count: emails.length },
                { id: 'ai' as SideTab, label: 'AI Mail', icon: Sparkles },
                { id: 'erp' as SideTab, label: 'Account', icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                const active = sideTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSideTab(t.id)}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 crm-scroll">
              {((mobileTab === 'contacts' && typeof window !== 'undefined') || sideTab === 'contacts') &&
                (mobileTab === 'contacts' || mobileTab === 'call_log') && (
                  <ContactsTab
                    clinicId={clinic.clinic_id}
                    contacts={contacts}
                    onUpsertContact={onUpsertContact}
                    onDeleteContact={onDeleteContact}
                  />
                )}
              {((mobileTab === 'emails') || (mobileTab === 'call_log' && sideTab === 'emails')) && (
                <EmailsTab
                  clinicId={clinic.clinic_id}
                  emails={emails}
                  onUpsertEmail={onUpsertEmail}
                  onDeleteEmail={onDeleteEmail}
                />
              )}
              {((mobileTab === 'ai') || (mobileTab === 'call_log' && sideTab === 'ai')) && (
                <AiEmailTab
                  clinic={clinic}
                  contacts={contacts}
                  emails={emails}
                  notes={notes}
                  config={config}
                  sheetsClient={sheetsClient}
                />
              )}
              {((mobileTab === 'erp') || (mobileTab === 'call_log' && sideTab === 'erp')) &&
                renderErpDetailsPanel()}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
