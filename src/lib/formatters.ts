import { Clinic } from '../types';

export function formatPhone(raw: string | number | null | undefined): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return s;
}

export function formatZip(raw: string | number | null | undefined): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (digits.length === 9) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  if (digits.length === 5) {
    return digits;
  }
  return s;
}

export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits ? `tel:${digits}` : '';
}

export function buildFullAddress(c: Pick<Clinic, 'address_1' | 'address_2' | 'city' | 'state' | 'zip_code'>): string {
  const parts: string[] = [];
  if (c.address_1) parts.push(c.address_1.trim());
  if (c.address_2 && !/^dba\b/i.test(c.address_2.trim())) {
    parts.push(c.address_2.trim());
  }
  const cityStateZip = [c.city?.trim(), [c.state?.trim(), formatZip(c.zip_code)].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');
  if (cityStateZip) parts.push(cityStateZip);
  return parts.join(', ');
}

export function appleMapsUrl(c: Pick<Clinic, 'address_1' | 'address_2' | 'city' | 'state' | 'zip_code' | 'latitude' | 'longitude' | 'nickname'>): string {
  const addr = buildFullAddress(c);
  if (addr) {
    return `https://maps.apple.com/?daddr=${encodeURIComponent(addr)}`;
  }
  if (c.latitude != null && c.longitude != null) {
    return `https://maps.apple.com/?daddr=${c.latitude},${c.longitude}`;
  }
  return '#';
}

export function googleMapsUrl(c: Pick<Clinic, 'address_1' | 'address_2' | 'city' | 'state' | 'zip_code' | 'latitude' | 'longitude'>): string {
  const addr = buildFullAddress(c);
  if (addr) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  }
  if (c.latitude != null && c.longitude != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`;
  }
  return '#';
}

export function carPlayMapsUrl(c: Pick<Clinic, 'address_1' | 'address_2' | 'city' | 'state' | 'zip_code' | 'latitude' | 'longitude'>): string {
  const addr = buildFullAddress(c);
  if (addr) {
    return `https://maps.apple.com/?daddr=${encodeURIComponent(addr)}&dirflg=d`;
  }
  if (c.latitude != null && c.longitude != null) {
    return `https://maps.apple.com/?daddr=${c.latitude},${c.longitude}&dirflg=d`;
  }
  return '#';
}

/**
 * Formats clinic core details (Name, Account #, ISR, Address, Phone, Email)
 * into clean plain text suitable for pasting into texts, emails, or notes.
 */
export function formatClinicShareText(clinic: Clinic, primaryEmail?: string): string {
  const addr = buildFullAddress(clinic);
  const lines: string[] = [
    clinic.nickname || clinic.ship_to_name || clinic.bill_to_name,
    `Account #: ${clinic.customer_no || '—'}`,
    `ISR: ${clinic.salesman_2_name || '—'}`,
    `Address: ${addr || '—'}`,
    `Phone: ${clinic.phone || '—'}`,
    `Email: ${primaryEmail || '—'}`,
  ];
  return lines.join('\n');
}

export type RecencyTier = 'green' | 'amber' | 'red';

export interface InvoiceRecencyInfo {
  tier: RecencyTier;
  daysAgo: number | null;
  label: string;
  badgeClass: string;
  dotColor: string;
}

export function parseDateFlexible(dateStr: string | null | undefined): Date | null {
  const s = String(dateStr ?? '').trim();
  if (!s) return null;
  // ISO YYYY-MM-DD
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  // US MM/DD/YYYY or MM/DD/YY
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s);
  if (us) {
    let yr = Number(us[3]);
    if (yr < 100) yr += 2000;
    const d = new Date(yr, Number(us[1]) - 1, Number(us[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function getInvoiceRecency(lastInvoiceDate: string | null | undefined): InvoiceRecencyInfo {
  const d = parseDateFlexible(lastInvoiceDate);
  if (!d) {
    return {
      tier: 'red',
      daysAgo: null,
      label: 'No Invoice',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotColor: '#E11D48',
    };
  }
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const formatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });

  if (days < 30) {
    return {
      tier: 'green',
      daysAgo: days,
      label: `${formatted} (${days}d)`,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotColor: '#059669',
    };
  }
  if (days <= 60) {
    return {
      tier: 'amber',
      daysAgo: days,
      label: `${formatted} (${days}d)`,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotColor: '#D97706',
    };
  }
  return {
    tier: 'red',
    daysAgo: days,
    label: `${formatted} (${days}d)`,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotColor: '#E11D48',
  };
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateStr: string | null | undefined): string {
  const d = parseDateFlexible(dateStr);
  if (!d) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const CORP_PREFIXES = [
  'MV VEI',
  'KVSA',
  'IAHA',
  'PVCC',
  'IVPA',
  'PVA',
  'UVC',
  'CPC',
  'AAH',
  'WVP',
  'EMP',
  'SVP',
  'VEG',
  'AV',
  'MV',
  'VC',
];

const KEEP_UPPER = new Set([
  'VCA', 'SPCA', 'ER', 'DVM', 'VET', 'PET', 'CA', 'LA', 'OC', 'SD', 'SF', 'USA', 'II', 'III', 'LLC', 'AVIAN', 'VEG', 'ASPCA',
]);

const LOWER_WORDS = new Set(['of', 'the', 'and', 'at', 'in', 'on', 'for', 'by', 'to', 'a', 'an']);

function smartTitleCase(str: string): string {
  const words = str
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  return words
    .map((word, idx) => {
      const cleanUpper = word.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (KEEP_UPPER.has(cleanUpper) && word.length <= 5) {
        return word.toUpperCase();
      }
      if (word === '&' || word === '-' || word === '/') return word;
      const lower = word.toLowerCase();
      if (idx > 0 && LOWER_WORDS.has(lower)) {
        return lower;
      }
      // Handle hyphenated words or apostrophes (e.g., O'Brien, St. Jude)
      return lower.replace(/(^|[-'/])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
    })
    .join(' ');
}

/**
 * SRS §2.3 Smart Auto-Generated Nickname:
 * 1. Extract "DBA <Name>" from Address 2 if present.
 * 2. Otherwise take Ship-To Name or Bill-To Name.
 * 3. Strip known corporate prefixes and legal suffixes (INC, CORP, LLC, DBA, #).
 * 4. Title Case cleanly.
 */
export function generateSmartNickname(
  shipToName: string,
  billToName: string,
  address2: string
): string {
  let candidate = '';

  const addr2 = String(address2 || '').trim();
  const dbaMatch = /\bDBA[:.\s-]+(.+)$/i.exec(addr2);
  if (dbaMatch && dbaMatch[1].trim().length >= 3) {
    candidate = dbaMatch[1].trim();
  } else {
    candidate = String(shipToName || '').trim() || String(billToName || '').trim();
  }

  if (!candidate) return 'Unnamed Clinic';

  // If "X DBA Y" appears inside the name itself, prefer the DBA portion
  const inlineDba = /\bDBA[:.\s-]+(.+)$/i.exec(candidate);
  if (inlineDba && inlineDba[1].trim().length >= 3) {
    candidate = inlineDba[1].trim();
  }

  // Strip corporate prefixes (may appear with hyphen/slash/space)
  for (const prefix of CORP_PREFIXES) {
    const rx = new RegExp(`^${prefix.replace(/\s+/g, '\\s+')}(?:[\\s\\-/:]+|$)`, 'i');
    if (rx.test(candidate)) {
      const stripped = candidate.replace(rx, '').trim();
      if (stripped.length >= 3) {
        candidate = stripped;
      }
    }
  }

  // Strip store/unit numbers like "#1234" or "# 42" at the end
  candidate = candidate.replace(/\s*#\s*[A-Za-z0-9-]+\s*$/g, '').trim();
  candidate = candidate.replace(/\s*#\s*$/g, '').trim();

  // Strip legal suffixes repeatedly
  let prev = '';
  while (prev !== candidate) {
    prev = candidate;
    candidate = candidate
      .replace(/[,\s]+(INC\.?|INCORPORATED|CORP\.?|CORPORATION|LLC\.?|L\.L\.C\.?|PC|P\.C\.?|PLLC|LTD\.?|LP|L\.P\.?|CO\.?|DBA)$/i, '')
      .trim();
  }

  candidate = candidate.replace(/[-,/:\s]+$/, '').replace(/^[-,/:\s]+/, '').trim();
  if (!candidate) {
    candidate = String(shipToName || billToName || 'Unnamed Clinic').trim();
  }

  return smartTitleCase(candidate);
}

/**
 * Deterministic coordinate jitter (±0.00012°) at render time when two or more clinics
 * share the exact same lat/lng so every pin is independently tappable on iPad.
 */
export function computeDisplayCoordinates(clinics: Clinic[]): Map<string, { lat: number; lng: number }> {
  const result = new Map<string, { lat: number; lng: number }>();
  const buckets = new Map<string, Clinic[]>();

  for (const c of clinics) {
    if (c.latitude == null || c.longitude == null) continue;
    const key = `${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`;
    const list = buckets.get(key) || [];
    list.push(c);
    buckets.set(key, list);
  }

  const OFFSET = 0.00012;
  for (const group of buckets.values()) {
    if (group.length === 1) {
      const c = group[0];
      result.set(c.clinic_id, { lat: c.latitude!, lng: c.longitude! });
      continue;
    }
    // Sort deterministically by clinic_id so pins never jump between renders
    const sorted = [...group].sort((a, b) => a.clinic_id.localeCompare(b.clinic_id));
    sorted.forEach((c, index) => {
      const angle = (2 * Math.PI * index) / sorted.length;
      const ring = 1 + Math.floor(index / 8) * 0.7;
      result.set(c.clinic_id, {
        lat: c.latitude! + Math.sin(angle) * OFFSET * ring,
        lng: c.longitude! + Math.cos(angle) * OFFSET * ring,
      });
    });
  }

  return result;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function generateRandomToken(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'vt_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function extractGoogleSheetId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]{20,})/.exec(trimmed);
  if (urlMatch) return urlMatch[1];
  const shortMatch = /\/d\/([a-zA-Z0-9-_]{20,})/.exec(trimmed);
  if (shortMatch) return shortMatch[1];
  if (/^[a-zA-Z0-9-_]{25,60}$/.test(trimmed)) return trimmed;
  return null;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
