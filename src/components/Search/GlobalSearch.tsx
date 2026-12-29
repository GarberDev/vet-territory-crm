import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Search, X, MapPin, User, Mail } from 'lucide-react';
import { Clinic, ClinicEmail, Contact, RouteGroup, UNASSIGNED_ROUTE_COLOR } from '../../types';
import { getInvoiceRecency } from '../../lib/formatters';

interface GlobalSearchProps {
  clinics: Clinic[];
  contacts: Contact[];
  emails: ClinicEmail[];
  routeGroups: RouteGroup[];
  onSelectClinic: (clinic: Clinic) => void;
}

interface SearchMatch {
  clinic: Clinic;
  matchHint?: string;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({
  clinics,
  contacts,
  emails,
  routeGroups,
  onSelectClinic,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const routeMap = useMemo(() => {
    const m = new Map<string, RouteGroup>();
    for (const rg of routeGroups) m.set(rg.route_group_id, rg);
    return m;
  }, [routeGroups]);

  const contactsByClinic = useMemo(() => {
    const m = new Map<string, Contact[]>();
    for (const ct of contacts) {
      const list = m.get(ct.clinic_id) || [];
      list.push(ct);
      m.set(ct.clinic_id, list);
    }
    return m;
  }, [contacts]);

  const emailsByClinic = useMemo(() => {
    const m = new Map<string, ClinicEmail[]>();
    for (const em of emails) {
      const list = m.get(em.clinic_id) || [];
      list.push(em);
      m.set(em.clinic_id, list);
    }
    return m;
  }, [emails]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const results = useMemo<SearchMatch[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const out: SearchMatch[] = [];
    for (const c of clinics) {
      const baseMatch =
        c.nickname.toLowerCase().includes(q) ||
        c.bill_to_name.toLowerCase().includes(q) ||
        c.ship_to_name.toLowerCase().includes(q) ||
        c.address_2.toLowerCase().includes(q) ||
        c.customer_no.toLowerCase().includes(q) ||
        c.mvso_customer_no.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q);

      if (baseMatch) {
        out.push({ clinic: c });
        continue;
      }

      const pocs = contactsByClinic.get(c.clinic_id) || [];
      const matchedPoc = pocs.find((p) => p.full_name.toLowerCase().includes(q));
      if (matchedPoc) {
        out.push({ clinic: c, matchHint: `POC: ${matchedPoc.full_name}` });
        continue;
      }

      const ems = emailsByClinic.get(c.clinic_id) || [];
      const matchedEmail = ems.find(
        (em) =>
          em.email_address.toLowerCase().includes(q) ||
          em.contact_person_name.toLowerCase().includes(q)
      );
      if (matchedEmail) {
        out.push({ clinic: c, matchHint: `Email: ${matchedEmail.email_address}` });
      }
    }

    return out.slice(0, 12);
  }, [query, clinics, contactsByClinic, emailsByClinic]);

  return (
    <div ref={wrapRef} className="relative w-full sm:w-80 md:w-96">
      <div className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-white/95 px-3.5 shadow-float border border-slate-200/85 backdrop-blur-md focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search clinic, DBA, #, city, POC, email…"
          className="w-full bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
            aria-label="Clear search"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-[60dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl crm-scroll">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              No clinics matched &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map(({ clinic, matchHint }) => {
              const rg = routeMap.get(clinic.route_group_id);
              const color = rg?.hex_color || UNASSIGNED_ROUTE_COLOR;
              const recency = getInvoiceRecency(clinic.last_invoice_date);
              return (
                <button
                  key={clinic.clinic_id}
                  type="button"
                  onClick={() => {
                    onSelectClinic(clinic);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex min-h-[52px] w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-teal-50/70 active:bg-teal-100/70 transition-colors"
                >
                  <span
                    className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white shadow-sm"
                    style={{ backgroundColor: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {clinic.nickname}
                      </p>
                      <span className="shrink-0 font-mono text-[11px] font-medium text-slate-500">
                        #{clinic.customer_no}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {clinic.city}{clinic.state ? `, ${clinic.state}` : ''}
                      </span>
                      {clinic.parent_name && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                          {clinic.parent_name}
                        </span>
                      )}
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${recency.badgeClass}`}>
                        {recency.label}
                      </span>
                    </div>
                    {matchHint && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-teal-700">
                        {matchHint.startsWith('POC:') ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <Mail className="h-3 w-3" />
                        )}
                        {matchHint}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
