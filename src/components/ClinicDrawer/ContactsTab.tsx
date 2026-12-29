import React, { useState } from 'react';
import {
  Plus,
  Star,
  Phone,
  Clock,
  Pencil,
  Trash2,
  Check,
  X,
  User,
} from 'lucide-react';
import { Contact } from '../../types';
import { formatPhone, makeId, telHref } from '../../lib/formatters';

interface ContactsTabProps {
  clinicId: string;
  contacts: Contact[];
  onUpsertContact: (contact: Contact) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
}

const EMPTY_FORM = {
  contact_id: '',
  full_name: '',
  role: 'Practice Manager',
  is_primary: false,
  best_days_times: '',
  phone: '',
  notes: '',
};

export const ContactsTab: React.FC<ContactsTabProps> = ({
  clinicId,
  contacts,
  onUpsertContact,
  onDeleteContact,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const sorted = React.useMemo(
    () =>
      [...contacts].sort((a, b) => Number(b.is_primary) - Number(a.is_primary)),
    [contacts]
  );

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      is_primary: contacts.length === 0,
    });
    setFormOpen(true);
  };

  const openEdit = (c: Contact) => {
    setForm({
      contact_id: c.contact_id,
      full_name: c.full_name,
      role: c.role,
      is_primary: c.is_primary,
      best_days_times: c.best_days_times,
      phone: c.phone,
      notes: c.notes,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim()) return;
    setSaving(true);
    try {
      await onUpsertContact({
        contact_id: form.contact_id || makeId('ct'),
        clinic_id: clinicId,
        full_name: form.full_name.trim(),
        role: form.role.trim() || 'Staff',
        is_primary: form.is_primary,
        best_days_times: form.best_days_times.trim(),
        phone: formatPhone(form.phone),
        notes: form.notes.trim(),
        updated_at: new Date().toISOString(),
      });
      setFormOpen(false);
      setForm(EMPTY_FORM);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Points of Contact ({sorted.length})
        </h4>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Add Contact
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-900">
              {form.contact_id ? 'Edit Point of Contact' : 'New Point of Contact'}
            </span>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Full Name *"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="Role (Buyer, PM, DVM, RVT…)"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Direct Phone"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              type="text"
              value={form.best_days_times}
              onChange={(e) => setForm({ ...form, best_days_times: e.target.value })}
              placeholder="Best Days / Hours"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>

          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Personal notes (coffee order, communication preference…)"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.is_primary}
              onChange={(e) => setForm({ ...form, is_primary: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
            />
            Set as Primary Point of Contact for this clinic
          </label>

          <button
            type="submit"
            disabled={saving || !form.full_name.trim()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Contact'}
          </button>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
          No contacts added yet. Tap &ldquo;Add Contact&rdquo; to track buyers, practice managers, and DVMs.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((ct) => (
            <div
              key={ct.contact_id}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900">{ct.full_name}</p>
                      {ct.is_primary && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{ct.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(ct)}
                    aria-label="Edit contact"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(ct.contact_id)}
                    aria-label="Delete contact"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                {ct.phone && (
                  <a
                    href={telHref(ct.phone)}
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {ct.phone}
                  </a>
                )}
                {ct.best_days_times && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    {ct.best_days_times}
                  </span>
                )}
              </div>

              {ct.notes && (
                <p className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                  {ct.notes}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
