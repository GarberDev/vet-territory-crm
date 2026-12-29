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
const GOOGLE_CLIENT_ID_KEY = 'vetcrm:google_client_id';

function sessionKey(email: string): string {
  return `vetcrm:session:${email.trim().toLowerCase()}`;
}

function cacheKey(email: string): string {
  return `vetcrm:cache:${email.trim().toLowerCase()}`;
}

export function getStoredGoogleClientId(): string {
  return localStorage.getItem(GOOGLE_CLIENT_ID_KEY) || '';
}

export function setStoredGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(GOOGLE_CLIENT_ID_KEY, trimmed);
  } else {
    localStorage.removeItem(GOOGLE_CLIENT_ID_KEY);
  }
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
}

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
    // localStorage quota exceeded — keep app running smoothly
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
  apiToken: string,
  action: string,
  payload: Record<string, unknown> = {},
  userEmail?: string
): Promise<SheetsApiResponse<T>> {
  const cleanUrl = webAppUrl.trim();
  if (!cleanUrl) {
    return { ok: false, code: 'NO_URL', error: 'Missing Google Apps Script Web App URL.' };
  }

  try {
    const res = await fetch(cleanUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        token: apiToken.trim(),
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
      const htmlHint = text.includes('accounts.google.com') || text.includes('<!DOCTYPE html>')
        ? 'Apps Script returned an HTML login/error page. Make sure your deployment has "Who has access: Anyone" and you pasted the /exec URL.'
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
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'upsert_clinic', clinic as Record<string, unknown>, this.session.userEmail);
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
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'upsert_contact', contact as unknown as Record<string, unknown>, this.session.userEmail);
  }

  async deleteContact(contactId: string) {
    if (this.isDemo) return { ok: true, data: { deleted: 1 } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'delete_contact', { contact_id: contactId }, this.session.userEmail);
  }

  async upsertEmail(email: ClinicEmail) {
    if (this.isDemo) return { ok: true, data: { item: email } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'upsert_email', email as unknown as Record<string, unknown>, this.session.userEmail);
  }

  async deleteEmail(emailId: string) {
    if (this.isDemo) return { ok: true, data: { deleted: 1 } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'delete_email', { email_id: emailId }, this.session.userEmail);
  }

  async addNote(note: ClinicNote & { next_follow_up_date?: string; next_follow_up_note?: string }) {
    if (this.isDemo) return { ok: true, data: { note } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'add_note', note as unknown as Record<string, unknown>, this.session.userEmail);
  }

  async upsertSchedule(entry: ScheduleEntry) {
    if (this.isDemo) return { ok: true, data: { schedule: entry } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'upsert_schedule', entry as unknown as Record<string, unknown>, this.session.userEmail);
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
    // Batch large imports in chunks of 150 clinics to stay fast inside Apps Script execution limits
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
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'save_config', { entries }, this.session.userEmail);
  }

  async upsertRouteGroup(group: RouteGroup) {
    if (this.isDemo) return { ok: true, data: { item: group } };
    return callAppsScript(this.session.webAppUrl, this.session.apiToken, 'upsert_route_group', group as unknown as Record<string, unknown>, this.session.userEmail);
  }

  async generateAiEmail(payload: {
    clinicNickname: string;
    pocName: string;
    goal: string;
    roughNotes: string;
    recentNotes: string;
    promoContext: string;
    signature: string;
  }) {
    if (this.isDemo) {
      return { ok: true, data: { configured: false } };
    }
    return callAppsScript<{ configured: boolean; subject?: string; body?: string; error?: string }>(
      this.session.webAppUrl,
      this.session.apiToken,
      'generate_ai_email',
      payload,
      this.session.userEmail
    );
  }
}
