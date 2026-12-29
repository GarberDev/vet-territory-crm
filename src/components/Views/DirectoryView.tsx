import React, { useMemo, useState } from 'react';
import {
  X,
  Search,
  Copy,
  Check,
  MapPin,
  Filter,
  RotateCcw,
  Megaphone,
  ChevronRight,
} from 'lucide-react';
import {
  Clinic,
  ClinicEmail,
  Contact,
  RouteGroup,
  UNASSIGNED_ROUTE_COLOR,
} from '../../types';
import { copyText, getInvoiceRecency, RecencyTier } from '../../lib/formatters';

interface DirectoryViewProps {
  clinics: Clinic[];
  contacts: Contact[];
  emails: ClinicEmail[];
  routeGroups: RouteGroup[];
  erpDataAsOf: string;
  onClose: () => void;
  onSelectClinic: (clinic: Clinic) => void;
  onFlyToClinic: (clinic: Clinic) => void;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  clinics,
  contacts,
  emails,
  routeGroups,
  erpDataAsOf,
  onClose,
  onSelectClinic,
  onFlyToClinic,
}) => {
  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [isrFilter, setIsrFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [recencyFilter, setRecencyFilter] = useState<'ALL' | RecencyTier>('ALL');
  const [onlyMclub, setOnlyMclub] = useState(false);
  const [onlyVectra, setOnlyVectra] = useState(false);
  const [onlyProheart, setOnlyProheart] = useState(false);
  const [copiedBcc, setCopiedBcc] = useState(false);

  const routeMap = useMemo(() => {
    const m = new Map<string, RouteGroup>();
    for (const rg of routeGroups) m.set(rg.route_group_id, rg);
    return m;
  }, [routeGroups]);

  const emailsByClinic = useMemo(() => {
    const m = new Map<string, ClinicEmail[]>();
    for (const em of emails) {
      const list = m.get(em.clinic_id) || [];
      list.push(em);
      m.set(em.clinic_id, list);
    }
    return m;
  }, [emails]);

  const primaryPocByClinic = useMemo(() => {
    const m = new Map<string, Contact>();
    for (const ct of contacts) {
      if (!m.has(ct.clinic_id) || ct.is_primary) {
        m.set(ct.clinic_id, ct);
      }
    }
    return m;
  }, [contacts]);

  const facetOptions = useMemo(() => {
    const cities = new Set<string>();
    const isrs = new Set<string>();
    const groups = new Set<string>();
    const classes = new Set<string>();
    for (const c of clinics) {
      if (c.city) cities.add(c.city);
      if (c.salesman_2_name) isrs.add(c.salesman_2_name);
      if (c.parent_name) groups.add(c.parent_name);
      if (c.customer_class_desc) classes.add(c.customer_class_desc);
    }
    return {
      cities: Array.from(cities).sort(),
      isrs: Array.from(isrs).sort(),
      groups: Array.from(groups).sort(),
      classes: Array.from(classes).sort(),
    };
  }, [clinics]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clinics.filter((c) => {
      if (routeFilter === 'UNASSIGNED' && c.route_group_id) return false;
      if (routeFilter !== 'ALL' && routeFilter !== 'UNASSIGNED' && c.route_group_id !== routeFilter) return false;
      if (cityFilter !== 'ALL' && c.city !== cityFilter) return false;
      if (isrFilter !== 'ALL' && c.salesman_2_name !== isrFilter) return false;
      if (groupFilter !== 'ALL' && c.parent_name !== groupFilter) return false;
      if (classFilter !== 'ALL' && c.customer_class_desc !== classFilter) return false;
      if (recencyFilter !== 'ALL' && getInvoiceRecency(c.last_invoice_date).tier !== recencyFilter) return false;
      if (onlyMclub && (!c.mclub_flag || c.mclub_flag.toUpperCase() === 'N')) return false;
      if (onlyVectra && c.vectra_customer !== 'Y') return false;
      if (onlyProheart && c.proheart_customer !== 'Y') return false;

      if (q) {
        const poc = primaryPocByClinic.get(c.clinic_id);
        const ems = emailsByClinic.get(c.clinic_id) || [];
        const hit =
          c.nickname.toLowerCase().includes(q) ||
          c.bill_to_name.toLowerCase().includes(q) ||
          c.ship_to_name.toLowerCase().includes(q) ||
          c.customer_no.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          (poc && poc.full_name.toLowerCase().includes(q)) ||
          ems.some((em) => em.email_address.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [
    clinics,
    search,
    routeFilter,
    cityFilter,
    isrFilter,
    groupFilter,
    classFilter,
    recencyFilter,
    onlyMclub,
    onlyVectra,
    onlyProheart,
    primaryPocByClinic,
    emailsByClinic,
  ]);

  const filteredPromoEmails = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of filtered) {
      const ems = emailsByClinic.get(c.clinic_id) || [];
      for (const em of ems) {
        if (!em.include_in_promos || !em.email_address) continue;
        const norm = em.email_address.trim().toLowerCase();
        if (!seen.has(norm)) {
          seen.add(norm);
          list.push(em.email_address.trim());
        }
      }
    }
    return list;
  }, [filtered, emailsByClinic]);

  const handleCopyBcc = async () => {
    if (filteredPromoEmails.length === 0) return;
    if (await copyText(filteredPromoEmails.join(', '))) {
      setCopiedBcc(true);
      setTimeout(() => setCopiedBcc(false), 2400);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setRouteFilter('ALL');
    setCityFilter('ALL');
    setIsrFilter('ALL');
    setGroupFilter('ALL');
    setClassFilter('ALL');
    setRecencyFilter('ALL');
    setOnlyMclub(false);
    setOnlyVectra(false);
    setOnlyProheart(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-50">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              Back to Map
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Territory CRM Directory ({filtered.length} / {clinics.length})
              </h1>
              {erpDataAsOf && (
                <p className="text-[11px] text-slate-500">ERP Data as of: {erpDataAsOf}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={filteredPromoEmails.length === 0}
            onClick={handleCopyBcc}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-45 ${
              copiedBcc
                ? 'bg-emerald-600 text-white'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {copiedBcc ? <Check className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
            {copiedBcc
              ? `Copied ${filteredPromoEmails.length} Promo Emails!`
              : `Copy Filtered Promo Emails (BCC · ${filteredPromoEmails.length})`}
            {!copiedBcc && <Copy className="h-3.5 w-3.5 opacity-80" />}
          </button>
        </div>

        {/* Faceted Filters */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter name, #, city, POC, email…"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <select
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Routes</option>
            {routeGroups.map((rg) => (
              <option key={rg.route_group_id} value={rg.route_group_id}>
                {rg.name}
              </option>
            ))}
            <option value="UNASSIGNED">Unassigned</option>
          </select>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Cities</option>
            {facetOptions.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={isrFilter}
            onChange={(e) => setIsrFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All ISRs</option>
            {facetOptions.isrs.map((i) => (
              <option key={i} value={i}>
                ISR: {i}
              </option>
            ))}
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Buying Groups</option>
            {facetOptions.groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Classes</option>
            {facetOptions.classes.map((cl) => (
              <option key={cl} value={cl}>
                {cl}
              </option>
            ))}
          </select>

          <select
            value={recencyFilter}
            onChange={(e) => setRecencyFilter(e.target.value as 'ALL' | RecencyTier)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Any Invoice Recency</option>
            <option value="green">&lt; 30 Days (Green)</option>
            <option value="amber">30–60 Days (Amber)</option>
            <option value="red">&gt; 60 Days / Blank (Red)</option>
          </select>
        </div>

        {/* Boolean Adoption Toggles */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-slate-400">
            <Filter className="h-3 w-3" />
            Flags:
          </span>
          {[
            { label: 'mClub Member', active: onlyMclub, toggle: () => setOnlyMclub((v) => !v) },
            { label: 'Vectra = Y', active: onlyVectra, toggle: () => setOnlyVectra((v) => !v) },
            { label: 'ProHeart = Y', active: onlyProheart, toggle: () => setOnlyProheart((v) => !v) },
          ].map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.toggle}
              className={`min-h-[34px] rounded-full border px-3 text-xs font-semibold transition-all ${
                f.active
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Filters
          </button>
        </div>
      </header>

      {/* Scrollable Table */}
      <div className="flex-1 overflow-auto p-4 crm-scroll">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Clinic / ERP #</th>
                  <th className="px-3 py-3">Route</th>
                  <th className="px-3 py-3">City</th>
                  <th className="px-3 py-3">Buying Group & Class</th>
                  <th className="px-3 py-3">ISR</th>
                  <th className="px-3 py-3">Flags</th>
                  <th className="px-3 py-3">Last Invoice</th>
                  <th className="px-3 py-3">Promo Emails</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-sm text-slate-500">
                      No clinics match the active filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => {
                    const rg = routeMap.get(c.route_group_id);
                    const recency = getInvoiceRecency(c.last_invoice_date);
                    const promoCount = (emailsByClinic.get(c.clinic_id) || []).filter(
                      (em) => em.include_in_promos
                    ).length;

                    return (
                      <tr
                        key={c.clinic_id}
                        onClick={() => onSelectClinic(c)}
                        className="cursor-pointer hover:bg-teal-50/50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{c.nickname}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="font-mono font-semibold text-slate-700">
                              #{c.customer_no}
                            </span>
                            {c.mvso_customer_no && (
                              <span className="rounded bg-teal-50 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-teal-800">
                                MVSO
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: rg?.hex_color || UNASSIGNED_ROUTE_COLOR }}
                          >
                            {rg?.name || 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-700">
                          {c.city}
                          {c.state ? `, ${c.state}` : ''}
                        </td>
                        <td className="px-3 py-3">
                          {c.parent_name && (
                            <span className="mr-1 rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
                              {c.parent_name}
                            </span>
                          )}
                          <span className="text-slate-600">{c.customer_class_desc || '—'}</span>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{c.salesman_2_name || '—'}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1">
                            {c.mclub_flag && c.mclub_flag !== 'N' && (
                              <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                mClub {c.mclub_flag}
                              </span>
                            )}
                            {c.vectra_customer === 'Y' && (
                              <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                V
                              </span>
                            )}
                            {c.proheart_customer === 'Y' && (
                              <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                PH
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${recency.badgeClass}`}
                          >
                            {recency.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-700">{promoCount}</td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onFlyToClinic(c);
                              }}
                              title="Show on Map"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              Map
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectClinic(c);
                              }}
                              className="inline-flex min-h-[34px] items-center gap-0.5 rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                            >
                              Open
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
