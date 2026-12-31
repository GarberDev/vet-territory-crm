import {
  BootstrapData,
  Clinic,
  ClinicEmail,
  ClinicNote,
  Contact,
  CrmConfig,
  DEFAULT_ROUTE_GROUPS,
  RouteGroup,
  ScheduleEntry,
  UserSession,
} from '../types';

const ACTIVE_EMAIL_KEY = 'vetcrm:active_email';
const ACCOUNTS_REGISTRY_KEY = 'vetcrm:accounts';

export interface RememberedAccount {
  email: string;
  userName: string;
  webAppUrl: string;
  sheetUrl: string;
  sheetId: string;
  lastUsedAt: string;
}

function sessionKey(email: string): string {
  return `vetcrm:session:${email.trim().toLowerCase()}`;
}

function cacheKey(email: string): string {
  return `vetcrm:cache:${email.trim().toLowerCase()}`;
}

export function getActiveEmail(): string | null {
  return localStorage.getItem(ACTIVE_EMAIL_KEY);
}

export function setActiveEmail(email: string | null): void {
  if (email) {
    localStorage.setItem(ACTIVE_EMAIL_KEY, email.trim().toLowerCase());
  } else {
    localStorage.removeItem(ACTIVE_EMAIL_KEY);
  }
}

/* =========================================================
 * Remembered Accounts on this Device (stores Web App URL
 * per email WITHOUT password so Sign Out never forces
 * re-pasting the Apps Script URL!)
 * ========================================================= */

export function listRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as RememberedAccount[]).sort((a, b) =>
      (b.lastUsedAt || '').localeCompare(a.lastUsedAt || '')
    );
  } catch {
    return [];
  }
}

export function getRememberedAccount(email: string): RememberedAccount | null {
  const norm = email.trim().toLowerCase();
  if (!norm) return null;
  return listRememberedAccounts().find((a) => a.email === norm) || null;
}

export function saveRememberedAccount(account: Omit<RememberedAccount, 'lastUsedAt'>): void {
  const normEmail = account.email.trim().toLowerCase();
  if (!normEmail || !account.webAppUrl) return;
  const list = listRememberedAccounts().filter((a) => a.email !== normEmail);
  list.unshift({
    ...account,
    email: normEmail,
    lastUsedAt: new Date().toISOString(),
  });
  localStorage.setItem(ACCOUNTS_REGISTRY_KEY, JSON.stringify(list));
}

export function forgetRememberedAccount(email: string): void {
  const normEmail = email.trim().toLowerCase();
  const list = listRememberedAccounts().filter((a) => a.email !== normEmail);
  localStorage.setItem(ACCOUNTS_REGISTRY_KEY, JSON.stringify(list));
  localStorage.removeItem(sessionKey(normEmail));
  localStorage.removeItem(cacheKey(normEmail));
}

/**
 * Builds a password-free "Easy Sign-In Link" so a rep can AirDrop / text / bookmark
 * their territory link onto a new phone, iPad, or laptop and sign in with just their Password.
 */
export function buildDeviceConnectLink(session: UserSession): string {
  const payload = {
    e: session.userEmail.trim().toLowerCase(),
    n: session.userName || '',
    u: session.webAppUrl.trim(),
    s: session.sheetUrl || '',
    i: session.sheetId || '',
  };
  const json = JSON.stringify(payload);
  const encoded = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?connect=${encoded}`;
}

/**
 * Checks URL for ?connect=<payload>, remembers that account on this device,
 * strips the query parameter cleanly from the address bar, and returns the email.
 */
export function consumeDeviceConnectFromUrl(): RememberedAccount | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('connect');
    if (!token) return null;

    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const json = decodeURIComponent(escape(atob(padded + '='.repeat(padLen))));
    const data = JSON.parse(json) as { e?: string; n?: string; u?: string; s?: string; i?: string };

    if (!data.e || !data.u || !data.u.startsWith('https://script.google.com/')) {
      return null;
    }

    const account: RememberedAccount = {
      email: data.e.trim().toLowerCase(),
      userName: data.n || data.e.split('@')[0],
      webAppUrl: data.u.trim(),
      sheetUrl: data.s || '',
      sheetId: data.i || '',
      lastUsedAt: new Date().toISOString(),
    };

    saveRememberedAccount(account);

    // Strip ?connect= from browser URL cleanly
    params.delete('connect');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    return account;
  } catch {
    return null;
  }
}

export function loadUserSession(email: string): UserSession | null {
  try {
    const raw = localStorage.getItem(sessionKey(email));
    if (!raw) return null;
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export function saveUserSession(session: UserSession): void {
  const normEmail = session.userEmail.trim().toLowerCase();
  localStorage.setItem(sessionKey(normEmail), JSON.stringify({ ...session, userEmail: normEmail }));
  setActiveEmail(normEmail);
  if (session.authMethod !== 'demo' && session.webAppUrl) {
    saveRememberedAccount({
      email: normEmail,
      userName: session.userName,
      webAppUrl: session.webAppUrl,
      sheetUrl: session.sheetUrl,
      sheetId: session.sheetId,
    });
  }
}

/**
 * Signs the user out while keeping their remembered account link on this device
 * so next sign-in requires ONLY Email + Password.
 */
export function clearUserSession(email: string, wipeCache = false): void {
  const normEmail = email.trim().toLowerCase();
  localStorage.removeItem(sessionKey(normEmail));
  if (wipeCache) {
    localStorage.removeItem(cacheKey(normEmail));
  }
  if (getActiveEmail() === normEmail) {
    setActiveEmail(null);
  }
}

export function loadCachedData(email: string): BootstrapData | null {
  try {
    const raw = localStorage.getItem(cacheKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BootstrapData;
    return normalizeBootstrap(parsed);
  } catch {
    return null;
  }
}

export function saveCachedData(email: string, data: BootstrapData): void {
  try {
    localStorage.setItem(cacheKey(email), JSON.stringify(data));
  } catch {
    // localStorage quota exceeded
  }
}

export function normalizeBootstrap(data: Partial<BootstrapData>): BootstrapData {
  return {
    tabsVerified: data.tabsVerified ?? true,
    presentTabs: data.presentTabs ?? [],
    missingTabs: data.missingTabs ?? [],
    spreadsheetName: data.spreadsheetName ?? '',
    clinics: Array.isArray(data.clinics) ? data.clinics : [],
    contacts: Array.isArray(data.contacts) ? data.contacts : [],
    emails: Array.isArray(data.emails) ? data.emails : [],
    notes: Array.isArray(data.notes) ? data.notes : [],
    routeGroups:
      Array.isArray(data.routeGroups) && data.routeGroups.length > 0
        ? [...data.routeGroups].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        : DEFAULT_ROUTE_GROUPS,
    schedule: Array.isArray(data.schedule) ? data.schedule : [],
    config: data.config && typeof data.config === 'object' ? data.config : {},
  };
}

export interface SheetsApiResponse<T = unknown> {
  ok: boolean;
  code?: string;
  error?: string;
  data?: T;
}

/**
 * Sends a CORS-preflight-free POST request (Content-Type: text/plain;charset=utf-8)
 * to the user's Google Apps Script Web App.
 */
export async function callAppsScript<T = unknown>(
  webAppUrl: string,
  password: string,
  action: string,
  payload: Record<string, unknown> = {},
  userEmail?: string
): Promise<SheetsApiResponse<T>> {
  const cleanUrl = webAppUrl.trim();
  if (!cleanUrl) {
    return { ok: false, code: 'NO_URL', error: 'Missing Google Apps Script Web App URL.' };
  }

  try {
    const cleanPass = password.trim();
    const res = await fetch(cleanUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        password: cleanPass,
        token: cleanPass, // backward compatibility with legacy API_TOKEN deployments
        action,
        payload,
        userEmail: userEmail || '',
      }),
      redirect: 'follow',
    });

    const text = await res.text();
    let json: SheetsApiResponse<T>;
    try {
      json = JSON.parse(text) as SheetsApiResponse<T>;
    } catch {
      const htmlHint =
        text.includes('accounts.google.com') || text.includes('<!DOCTYPE html>')
          ? 'Apps Script returned a login/error page. Make sure your deployment has "Who has access: Anyone" and uses the /exec URL.'
          : 'Unexpected non-JSON response from Apps Script Web App.';
      return { ok: false, code: 'INVALID_RESPONSE', error: htmlHint };
    }

    return json;
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Could not reach Web App (${err.message}). Verify the /exec URL and deployment permissions.`
          : 'Network error reaching Apps Script Web App.',
    };
  }
}

export class SheetsClient {
  constructor(private session: UserSession) {}

  get isDemo(): boolean {
    return this.session.authMethod === 'demo' || !this.session.webAppUrl;
  }

  async bootstrap(): Promise<SheetsApiResponse<BootstrapData>> {
    if (this.isDemo) {
      const cached = loadCachedData(this.session.userEmail);
      return { ok: true, data: cached || undefined };
    }
    const resp = await callAppsScript<BootstrapData>(
      this.session.webAppUrl,
      this.session.apiToken,
      'bootstrap',
      {},
      this.session.userEmail
    );
    if (resp.ok && resp.data) {
      resp.data = normalizeBootstrap(resp.data);
    }
    return resp;
  }

  async upsertClinic(clinic: Partial<Clinic> & { clinic_id: string }) {
    if (this.isDemo) return { ok: true, data: { clinic } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'upsert_clinic',
      clinic as Record<string, unknown>,
      this.session.userEmail
    );
  }

  async bulkSetRoute(clinicIds: string[], routeGroupId: string) {
    if (this.isDemo) return { ok: true, data: { updatedCount: clinicIds.length } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'bulk_set_route',
      { clinic_ids: clinicIds, route_group_id: routeGroupId },
      this.session.userEmail
    );
  }

  async upsertContact(contact: Contact) {
    if (this.isDemo) return { ok: true, data: { item: contact } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'upsert_contact',
      contact as unknown as Record<string, unknown>,
      this.session.userEmail
    );
  }

  async deleteContact(contactId: string) {
    if (this.isDemo) return { ok: true, data: { deleted: 1 } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'delete_contact',
      { contact_id: contactId },
      this.session.userEmail
    );
  }

  async upsertEmail(email: ClinicEmail) {
    if (this.isDemo) return { ok: true, data: { item: email } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'upsert_email',
      email as unknown as Record<string, unknown>,
      this.session.userEmail
    );
  }

  async deleteEmail(emailId: string) {
    if (this.isDemo) return { ok: true, data: { deleted: 1 } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'delete_email',
      { email_id: emailId },
      this.session.userEmail
    );
  }

  async addNote(note: ClinicNote & { next_follow_up_date?: string; next_follow_up_note?: string }) {
    if (this.isDemo) return { ok: true, data: { note } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'add_note',
      note as unknown as Record<string, unknown>,
      this.session.userEmail
    );
  }

  async upsertSchedule(entry: ScheduleEntry) {
    if (this.isDemo) return { ok: true, data: { schedule: entry } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'upsert_schedule',
      entry as unknown as Record<string, unknown>,
      this.session.userEmail
    );
  }

  async syncErpImport(payload: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erp_data_as_of: string;
  }): Promise<
    SheetsApiResponse<{
      addedCount: number;
      updatedCount: number;
      emailsAdded: number;
      erp_data_as_of?: string;
      last_import_at?: string;
    }>
  > {
    if (this.isDemo) {
      return {
        ok: true,
        data: {
          addedCount: payload.clinics.length,
          updatedCount: 0,
          emailsAdded: payload.emails.length,
          erp_data_as_of: payload.erp_data_as_of,
          last_import_at: new Date().toISOString(),
        },
      };
    }
    const CHUNK_SIZE = 150;
    let totalAdded = 0;
    let totalUpdated = 0;
    let totalEmails = 0;

    for (let i = 0; i < Math.max(1, payload.clinics.length); i += CHUNK_SIZE) {
      const clinicChunk = payload.clinics.slice(i, i + CHUNK_SIZE);
      const chunkIds = new Set(clinicChunk.map((c) => c.clinic_id));
      const emailChunk = payload.emails.filter((e) => chunkIds.has(e.clinic_id));
      const resp = await callAppsScript<{
        addedCount: number;
        updatedCount: number;
        emailsAdded: number;
      }>(
        this.session.webAppUrl,
        this.session.apiToken,
        'sync_erp_import',
        {
          clinics: clinicChunk,
          emails: emailChunk,
          erp_data_as_of: payload.erp_data_as_of,
        },
        this.session.userEmail
      );
      if (!resp.ok) return resp;
      totalAdded += resp.data?.addedCount || 0;
      totalUpdated += resp.data?.updatedCount || 0;
      totalEmails += resp.data?.emailsAdded || 0;
    }

    return {
      ok: true,
      data: {
        addedCount: totalAdded,
        updatedCount: totalUpdated,
        emailsAdded: totalEmails,
        erp_data_as_of: payload.erp_data_as_of,
        last_import_at: new Date().toISOString(),
      },
    };
  }

  async saveConfig(entries: CrmConfig) {
    if (this.isDemo) return { ok: true, data: { config: entries } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'save_config',
      { entries },
      this.session.userEmail
    );
  }

  async upsertRouteGroup(group: RouteGroup) {
    if (this.isDemo) return { ok: true, data: { item: group } };
    return callAppsScript(
      this.session.webAppUrl,
      this.session.apiToken,
      'upsert_route_group',
      group as unknown as Record<string, unknown>,
      this.session.userEmail
    );
  }
}
