import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Check,
  Mail,
  Star,
  Pencil,
  Trash2,
  X,
  Megaphone,
} from 'lucide-react';
import { ClinicEmail, EMAIL_LABELS } from '../../types';
import { copyText, makeId } from '../../lib/formatters';

interface EmailsTabProps {
  clinicId: string;
  emails: ClinicEmail[];
  onUpsertEmail: (email: ClinicEmail) => Promise<void>;
  onDeleteEmail: (emailId: string) => Promise<void>;
}

const EMPTY_FORM = {
  email_id: '',
  email_address: '',
  label: 'Purchaser',
  contact_person_name: '',
  is_primary: false,
  include_in_promos: true,
};

export const EmailsTab: React.FC<EmailsTabProps> = ({
  clinicId,
  emails,
  onUpsertEmail,
  onDeleteEmail,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sorted = React.useMemo(
    () => [...emails].sort((a, b) => Number(b.is_primary) - Number(a.is_primary)),
    [emails]
  );

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      is_primary: emails.length === 0,
    });
    setFormOpen(true);
  };

  const openEdit = (em: ClinicEmail) => {
    setForm({
      email_id: em.email_id,
      email_address: em.email_address,
      label: em.label || 'Primary Cognos',
      contact_person_name: em.contact_person_name || '',
      is_primary: em.is_primary,
      include_in_promos: em.include_in_promos,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email_address.trim()) return;
    setSaving(true);
    try {
      await onUpsertEmail({
        email_id: form.email_id || makeId('em'),
        clinic_id: clinicId,
        contact_id: '',
        email_address: form.email_address.trim(),
        label: form.label,
        contact_person_name: form.contact_person_name.trim(),
        is_primary: form.is_primary,
        include_in_promos: form.include_in_promos,
        source: form.email_id ? 'Manual' : 'Manual',
        updated_at: new Date().toISOString(),
      });
      setFormOpen(false);
      setForm(EMPTY_FORM);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (em: ClinicEmail) => {
    if (await copyText(em.email_address)) {
      setCopiedId(em.email_id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleTogglePromos = async (em: ClinicEmail) => {
    await onUpsertEmail({
      ...em,
      include_in_promos: !em.include_in_promos,
      updated_at: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Clinic Emails ({sorted.length})
        </h4>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Add Email
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-900">
              {form.email_id ? 'Edit Email Address' : 'Add Contact Email'}
            </span>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            type="email"
            required
            value={form.email_address}
            onChange={(e) => setForm({ ...form, email_address: e.target.value })}
            placeholder="name@clinic.com *"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={form.label}
              onChange={(e) => {
                const lbl = e.target.value;
                setForm({
                  ...form,
                  label: lbl,
                  include_in_promos: lbl === 'Billing / AP' ? false : form.include_in_promos,
                });
              }}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
            >
              {EMAIL_LABELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={form.contact_person_name}
              onChange={(e) => setForm({ ...form, contact_person_name: e.target.value })}
              placeholder="Contact Name (optional)"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.is_primary}
                onChange={(e) => setForm({ ...form, is_primary: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Primary Email
            </label>
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.include_in_promos}
                onChange={(e) => setForm({ ...form, include_in_promos: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Include in Promo BCC
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || !form.email_address.trim()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Email'}
          </button>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
          No emails recorded yet for this clinic.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((em) => (
            <div
              key={em.email_id}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {em.label}
                    </span>
                    {em.is_primary && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                        Primary
                      </span>
                    )}
                    {em.source && (
                      <span className="text-[10px] font-medium text-slate-400">
                        {em.source}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {em.email_address}
                  </p>
                  {em.contact_person_name && (
                    <p className="text-xs text-slate-500">{em.contact_person_name}</p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(em)}
                    aria-label="Edit email"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEmail(em.email_id)}
                    aria-label="Delete email"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleTogglePromos(em)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                    em.include_in_promos
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  <Megaphone className="h-3 w-3" />
                  {em.include_in_promos ? 'Promo BCC: ON' : 'Promo BCC: OFF'}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(em)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === em.email_id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === em.email_id ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={`mailto:${encodeURIComponent(em.email_address)}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
