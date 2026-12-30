import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import {
  AuthState,
  BootstrapData,
  Clinic,
  ClinicEmail,
  ClinicNote,
  Contact,
  CrmConfig,
  DEFAULT_ROUTE_GROUPS,
  InteractionType,
  RouteGroup,
  ScheduleEntry,
  UserSession,
} from './types';
import {
  clearUserSession,
  getActiveEmail,
  loadCachedData,
  loadUserSession,
  saveCachedData,
  saveUserSession,
  SheetsClient,
} from './lib/sheetsApi';
import { createDemoBootstrapData } from './lib/demoData';
import { getTodayIso, makeId } from './lib/formatters';
import { AuthGate, SignedInIdentity } from './components/Auth/AuthGate';
import { OnboardingWizard } from './components/Onboarding/OnboardingWizard';
import { TerritoryMap } from './components/Map/TerritoryMap';
import { RouteFilterBar } from './components/Map/RouteFilterBar';
import { PinPopover } from './components/Map/PinPopover';
import { ClinicDrawer } from './components/ClinicDrawer/ClinicDrawer';
import { DirectoryView } from './components/Views/DirectoryView';
import { CalendarModal } from './components/Views/CalendarModal';
import { SettingsImport } from './components/Views/SettingsImport';

const EMPTY_DATA: BootstrapData = {
  clinics: [],
  contacts: [],
  emails: [],
  notes: [],
  routeGroups: DEFAULT_ROUTE_GROUPS,
  schedule: [],
  config: {},
};

export function App() {
  // Auth & Setup State Machine: unauthenticated -> onboarding -> verifying -> ready
  const [authState, setAuthState] = useState<AuthState>('unauthenticated');
  const [pendingIdentity, setPendingIdentity] = useState<SignedInIdentity | null>(null);
  const [session, setSession] = useState<UserSession | null>(null);
  const [verifyError, setVerifyError] = useState('');

  // Core CRM state (cached per-user in localStorage, synced with Google Sheets)
  const [data, setData] = useState<BootstrapData>(EMPTY_DATA);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Map & Navigation UI state
  const [activeRouteFilter, setActiveRouteFilter] = useState<string | null>(null);
  const [paintMode, setPaintMode] = useState(false);
  const [paintColorId, setPaintColorId] = useState<string>(DEFAULT_ROUTE_GROUPS[0].route_group_id);
  const [selectedClinicId, setSelectedClinicId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [flyToTarget, setFlyToTarget] = useState<{ clinicId: string; timestamp: number } | null>(null);

  // Overlays / Modals
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const sheetsClient = useMemo(() => (session ? new SheetsClient(session) : null), [session]);

  const commitData = useCallback(
    (updater: (prev: BootstrapData) => BootstrapData) => {
      setData((prev) => {
        const next = updater(prev);
        if (session) saveCachedData(session.userEmail, next);
        return next;
      });
    },
    [session]
  );

  // Background refresh from Google Sheets
  const refreshFromBackend = useCallback(
    async (activeSession: UserSession, isInitialVerify = false) => {
      const client = new SheetsClient(activeSession);
      if (client.isDemo) {
        const cached = loadCachedData(activeSession.userEmail) || createDemoBootstrapData();
        saveCachedData(activeSession.userEmail, cached);
        setData(cached);
        setAuthState('ready');
        return;
      }

      setSyncing(true);
      try {
        const resp = await client.bootstrap();
        if (resp.ok && resp.data) {
          saveCachedData(activeSession.userEmail, resp.data);
          setData(resp.data);
          if (isInitialVerify) setAuthState('ready');
        } else if (isInitialVerify) {
          setVerifyError(resp.error || 'Could not verify Google Sheet connection.');
          setAuthState('onboarding');
        } else {
          showToast(resp.error || 'Background sync failed — showing cached data.');
        }
      } finally {
        setSyncing(false);
      }
    },
    [showToast]
  );

  // Restore saved session on initial page load (instant <100ms cache render + background sync)
  useEffect(() => {
    const activeEmail = getActiveEmail();
    if (!activeEmail) return;
    const saved = loadUserSession(activeEmail);
    if (!saved) return;

    setSession(saved);
    const cached = loadCachedData(saved.userEmail);
    if (cached) {
      setData(cached);
      setAuthState('ready');
      refreshFromBackend(saved, false);
    } else {
      setAuthState('verifying');
      refreshFromBackend(saved, true);
    }
  }, [refreshFromBackend]);

  // AuthGate handlers
  const handleSignedIn = (identity: SignedInIdentity) => {
    setVerifyError('');
    setPendingIdentity(identity);

    // If user used quick direct Web App URL + Token
    if (identity.quickConnect) {
      const newSession: UserSession = {
        userEmail: identity.email,
        userName: identity.name,
        authMethod: identity.authMethod,
        sheetId: '',
        sheetUrl: identity.quickConnect.sheetUrl || '',
        webAppUrl: identity.quickConnect.webAppUrl,
        apiToken: identity.quickConnect.apiToken,
        onboardedAt: new Date().toISOString(),
      };
      saveUserSession(newSession);
      setSession(newSession);
      setAuthState('verifying');
      refreshFromBackend(newSession, true);
      return;
    }

    // Check if this user already has a saved Sheet session on this iPad
    const existing = loadUserSession(identity.email);
    if (existing && existing.webAppUrl && existing.apiToken) {
      const refreshedSession: UserSession = {
        ...existing,
        userName: identity.name || existing.userName,
        authMethod: identity.authMethod,
      };
      saveUserSession(refreshedSession);
      setSession(refreshedSession);
      const cached = loadCachedData(refreshedSession.userEmail);
      if (cached) {
        setData(cached);
        setAuthState('ready');
        refreshFromBackend(refreshedSession, false);
      } else {
        setAuthState('verifying');
        refreshFromBackend(refreshedSession, true);
      }
      return;
    }

    // New user on this device -> launch 5-step Guided Onboarding Wizard
    setAuthState('onboarding');
  };

  const handleStartDemo = () => {
    const demoSession: UserSession = {
      userEmail: 'demo@vetterritory.local',
      userName: 'Justin Garber (Demo)',
      authMethod: 'demo',
      sheetId: 'demo',
      sheetUrl: '',
      webAppUrl: '',
      apiToken: '',
      onboardedAt: new Date().toISOString(),
    };
    const demoData = loadCachedData(demoSession.userEmail) || createDemoBootstrapData();
    saveUserSession(demoSession);
    saveCachedData(demoSession.userEmail, demoData);
    setSession(demoSession);
    setData(demoData);
    setAuthState('ready');
  };

  const handleOnboardingComplete = (newSession: UserSession, initialData: BootstrapData) => {
    saveUserSession(newSession);
    saveCachedData(newSession.userEmail, initialData);
    setSession(newSession);
    setData(initialData);
    setAuthState('ready');
    showToast('Connected to your private Google Sheet!');
  };

  const handleSignOut = (wipeCache = false) => {
    if (session) {
      clearUserSession(session.userEmail, wipeCache);
    }
    setSession(null);
    setPendingIdentity(null);
    setData(EMPTY_DATA);
    setSelectedClinicId(null);
    setDrawerOpen(false);
    setSettingsOpen(false);
    setDirectoryOpen(false);
    setCalendarOpen(false);
    setAuthState('unauthenticated');
  };

  // Filtered clinics for the map
  const visibleClinics = useMemo(() => {
    if (activeRouteFilter === null) return data.clinics;
    if (activeRouteFilter === 'UNASSIGNED') {
      return data.clinics.filter((c) => !c.route_group_id);
    }
    return data.clinics.filter((c) => c.route_group_id === activeRouteFilter);
  }, [data.clinics, activeRouteFilter]);

  const todaySchedule = useMemo(() => {
    const today = getTodayIso();
    return data.schedule.find((s) => s.schedule_date === today);
  }, [data.schedule]);

  const selectedClinic = useMemo(
    () => data.clinics.find((c) => c.clinic_id === selectedClinicId) || null,
    [data.clinics, selectedClinicId]
  );

  const selectedContacts = useMemo(
    () => data.contacts.filter((ct) => ct.clinic_id === selectedClinicId),
    [data.contacts, selectedClinicId]
  );

  const selectedEmails = useMemo(
    () => data.emails.filter((em) => em.clinic_id === selectedClinicId),
    [data.emails, selectedClinicId]
  );

  const selectedNotes = useMemo(
    () => data.notes.filter((n) => n.clinic_id === selectedClinicId),
    [data.notes, selectedClinicId]
  );

  // CRM Mutation Handlers (Optimistic local update + Google Sheet sync)
  const handleUpdateClinic = async (patch: Partial<Clinic> & { clinic_id: string }) => {
    commitData((prev) => ({
      ...prev,
      clinics: prev.clinics.map((c) =>
        c.clinic_id === patch.clinic_id
          ? { ...c, ...patch, updated_at: new Date().toISOString() }
          : c
      ),
    }));
    const resp = await sheetsClient?.upsertClinic(patch);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to save clinic update.');
  };

  const handleBulkAssignRoute = async (clinicIds: string[], routeGroupId: string) => {
    const idSet = new Set(clinicIds);
    commitData((prev) => ({
      ...prev,
      clinics: prev.clinics.map((c) =>
        idSet.has(c.clinic_id)
          ? { ...c, route_group_id: routeGroupId, updated_at: new Date().toISOString() }
          : c
      ),
    }));
    const resp = await sheetsClient?.bulkSetRoute(clinicIds, routeGroupId);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to bulk-update routes.');
  };

  const handlePinClick = (clinic: Clinic) => {
    if (paintMode) {
      handleUpdateClinic({
        clinic_id: clinic.clinic_id,
        route_group_id: paintColorId,
      });
      const rgName =
        data.routeGroups.find((rg) => rg.route_group_id === paintColorId)?.name || 'Unassigned';
      showToast(`${clinic.nickname} → ${rgName}`);
      return;
    }
    setSelectedClinicId(clinic.clinic_id);
  };

  const handleSelectClinicAndFly = (clinic: Clinic, openDrawerImmediately = true) => {
    setDirectoryOpen(false);
    setSelectedClinicId(clinic.clinic_id);
    if (openDrawerImmediately) setDrawerOpen(true);
    // Clear route filter if clinic isn't in current filter so pin is visible
    if (
      activeRouteFilter !== null &&
      ((activeRouteFilter === 'UNASSIGNED' && clinic.route_group_id) ||
        (activeRouteFilter !== 'UNASSIGNED' && clinic.route_group_id !== activeRouteFilter))
    ) {
      setActiveRouteFilter(null);
    }
    setFlyToTarget({ clinicId: clinic.clinic_id, timestamp: Date.now() });
  };

  const handleUpsertContact = async (contact: Contact) => {
    commitData((prev) => {
      const exists = prev.contacts.some((c) => c.contact_id === contact.contact_id);
      const updated = prev.contacts.map((c) => {
        if (c.contact_id === contact.contact_id) return contact;
        if (contact.is_primary && c.clinic_id === contact.clinic_id) {
          return { ...c, is_primary: false };
        }
        return c;
      });
      return {
        ...prev,
        contacts: exists ? updated : [...updated, contact],
      };
    });
    const resp = await sheetsClient?.upsertContact(contact);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to save contact.');
  };

  const handleDeleteContact = async (contactId: string) => {
    commitData((prev) => ({
      ...prev,
      contacts: prev.contacts.filter((c) => c.contact_id !== contactId),
    }));
    const resp = await sheetsClient?.deleteContact(contactId);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to delete contact.');
  };

  const handleUpsertEmail = async (email: ClinicEmail) => {
    commitData((prev) => {
      const exists = prev.emails.some((e) => e.email_id === email.email_id);
      const updated = prev.emails.map((e) => {
        if (e.email_id === email.email_id) return email;
        if (email.is_primary && e.clinic_id === email.clinic_id) {
          return { ...e, is_primary: false };
        }
        return e;
      });
      return {
        ...prev,
        emails: exists ? updated : [...updated, email],
      };
    });
    const resp = await sheetsClient?.upsertEmail(email);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to save email.');
  };

  const handleDeleteEmail = async (emailId: string) => {
    commitData((prev) => ({
      ...prev,
      emails: prev.emails.filter((e) => e.email_id !== emailId),
    }));
    const resp = await sheetsClient?.deleteEmail(emailId);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to delete email.');
  };

  const handleAddNote = async (payload: {
    clinic_id: string;
    noted_at: string;
    interaction_type: InteractionType;
    spoken_with: string;
    note_body: string;
    next_follow_up_date?: string;
    next_follow_up_note?: string;
  }) => {
    const newNote: ClinicNote = {
      note_id: makeId('note'),
      clinic_id: payload.clinic_id,
      noted_at: payload.noted_at,
      interaction_type: payload.interaction_type,
      spoken_with: payload.spoken_with,
      note_body: payload.note_body,
      created_at: new Date().toISOString(),
    };

    const isVisit =
      payload.interaction_type === 'Visit' ||
      payload.interaction_type === 'Lunch & Learn' ||
      payload.interaction_type === 'Vendor Co-Travel';

    commitData((prev) => ({
      ...prev,
      notes: [newNote, ...prev.notes],
      clinics: prev.clinics.map((c) => {
        if (c.clinic_id !== payload.clinic_id) return c;
        return {
          ...c,
          ...(isVisit ? { last_visit_date: payload.noted_at } : {}),
          ...(payload.next_follow_up_date !== undefined
            ? { next_follow_up_date: payload.next_follow_up_date }
            : {}),
          ...(payload.next_follow_up_note !== undefined
            ? { next_follow_up_note: payload.next_follow_up_note }
            : {}),
          updated_at: new Date().toISOString(),
        };
      }),
    }));

    const resp = await sheetsClient?.addNote({
      ...newNote,
      next_follow_up_date: payload.next_follow_up_date,
      next_follow_up_note: payload.next_follow_up_note,
    });
    if (resp && !resp.ok) {
      showToast(resp.error || 'Failed to sync note.');
    } else {
      showToast(`${payload.interaction_type} logged!`);
    }
  };

  const handleSaveSchedule = async (entry: ScheduleEntry) => {
    commitData((prev) => {
      const filtered = prev.schedule.filter((s) => s.schedule_date !== entry.schedule_date);
      if (!entry.route_group_id && !entry.event_notes) {
        return { ...prev, schedule: filtered };
      }
      return { ...prev, schedule: [...filtered, entry] };
    });
    const resp = await sheetsClient?.upsertSchedule(entry);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to save schedule.');
    else showToast('Schedule updated!');
  };

  const handleSaveRouteGroup = async (group: RouteGroup) => {
    commitData((prev) => ({
      ...prev,
      routeGroups: prev.routeGroups.map((rg) =>
        rg.route_group_id === group.route_group_id ? group : rg
      ),
    }));
    await sheetsClient?.upsertRouteGroup(group);
  };

  const handleSaveConfig = async (entries: CrmConfig) => {
    commitData((prev) => ({
      ...prev,
      config: { ...prev.config, ...entries },
    }));
    const resp = await sheetsClient?.saveConfig(entries);
    if (resp && !resp.ok) showToast(resp.error || 'Failed to save config.');
  };

  const handleErpImport = async (result: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erpDataAsOf: string;
  }) => {
    if (!sheetsClient) return;
    const syncResp = await sheetsClient.syncErpImport({
      clinics: result.clinics,
      emails: result.emails,
      erp_data_as_of: result.erpDataAsOf,
    });
    if (!syncResp.ok) {
      throw new Error(syncResp.error || 'Google Sheet sync failed.');
    }

    // Merge into local state immediately
    commitData((prev) => {
      const clinicMap = new Map(prev.clinics.map((c) => [c.clinic_id, c]));
      for (const c of result.clinics) {
        clinicMap.set(c.clinic_id, c);
      }

      const existingEmailKeys = new Set(
        prev.emails.map((e) => `${e.clinic_id}|${e.email_address.toLowerCase()}`)
      );
      const mergedEmails = [...prev.emails];
      for (const em of result.emails) {
        const key = `${em.clinic_id}|${em.email_address.toLowerCase()}`;
        if (!existingEmailKeys.has(key)) {
          existingEmailKeys.add(key);
          mergedEmails.push(em);
        }
      }

      return {
        ...prev,
        clinics: Array.from(clinicMap.values()),
        emails: mergedEmails,
        config: {
          ...prev.config,
          erp_data_as_of: result.erpDataAsOf,
          last_import_at: new Date().toISOString(),
        },
      };
    });

    if (!sheetsClient.isDemo && session) {
      refreshFromBackend(session, false);
    }
    showToast(`Imported ${result.clinics.length} clinics!`);
  };

  // === Auth & Onboarding State Machine Rendering ===
  if (authState === 'unauthenticated') {
    return (
      <AuthGate
        onSignedIn={handleSignedIn}
        onStartOnboarding={(prefillEmail) => {
          setVerifyError('');
          setPendingIdentity(
            prefillEmail
              ? { email: prefillEmail, name: prefillEmail.split('@')[0], authMethod: 'token' }
              : null
          );
          setAuthState('onboarding');
        }}
        onStartDemo={handleStartDemo}
      />
    );
  }

  if (authState === 'verifying') {
    return (
      <div className="flex h-[100dvh] w-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-teal-700" />
        <h2 className="mt-4 text-lg font-bold text-slate-900">Connecting to your Google Sheet…</h2>
        <p className="mt-1 text-sm text-slate-500">
          Verifying API_TOKEN and bootstrapping your 7 territory tabs.
        </p>
      </div>
    );
  }

  if (authState === 'onboarding') {
    return (
      <div className="relative">
        {verifyError && (
          <div className="fixed top-3 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800 shadow-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{verifyError}</span>
          </div>
        )}
        <OnboardingWizard
          userEmail={pendingIdentity?.email || session?.userEmail || ''}
          userName={pendingIdentity?.name || session?.userName || ''}
          initialSession={session || undefined}
          onComplete={handleOnboardingComplete}
          onSignOut={() => handleSignOut(false)}
        />
      </div>
    );
  }

  // === Ready State: Full-Screen 100dvh Map Homepage ===
  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-slate-100">
      <TerritoryMap
        clinics={visibleClinics}
        routeGroups={data.routeGroups}
        selectedClinicId={selectedClinicId}
        drawerOpen={false}
        paintMode={paintMode}
        paintColorId={paintColorId}
        flyToTarget={flyToTarget}
        onPinClick={handlePinClick}
        onMapBackgroundClick={() => {
          if (!drawerOpen) setSelectedClinicId(null);
        }}
      />

      <RouteFilterBar
        clinics={data.clinics}
        contacts={data.contacts}
        emails={data.emails}
        routeGroups={data.routeGroups}
        activeRouteFilter={activeRouteFilter}
        todaySchedule={todaySchedule}
        erpDataAsOf={data.config.erp_data_as_of || ''}
        isDemo={session?.authMethod === 'demo'}
        syncing={syncing}
        paintMode={paintMode}
        paintColorId={paintColorId}
        drawerOpen={false}
        onSelectRouteFilter={setActiveRouteFilter}
        onTogglePaintMode={() => {
          setPaintMode((v) => {
            const next = !v;
            if (next) {
              setSelectedClinicId(null);
              setDrawerOpen(false);
            }
            return next;
          });
        }}
        onSelectPaintColor={setPaintColorId}
        onSelectClinicFromSearch={(clinic) => handleSelectClinicAndFly(clinic, false)}
        onOpenDirectory={() => setDirectoryOpen(true)}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onRefresh={() => session && refreshFromBackend(session, false)}
      />

      {/* Tap-a-Pin Popover Card (shown when a pin is tapped and Full CRM isn't open) */}
      {selectedClinic && !drawerOpen && !paintMode && (
        <PinPopover
          clinic={selectedClinic}
          primaryContact={
            selectedContacts.find((c) => c.is_primary) || selectedContacts[0]
          }
          primaryEmail={
            selectedEmails.find((e) => e.is_primary) || selectedEmails[0]
          }
          routeGroups={data.routeGroups}
          onClose={() => setSelectedClinicId(null)}
          onOpenFullCrm={() => setDrawerOpen(true)}
          onUpdateClinic={handleUpdateClinic}
          onQuickAddNote={handleAddNote}
          onToast={showToast}
        />
      )}

      {/* Full-Screen Clinic CRM View (Map completely hidden, focused on Call & Visit Log) */}
      {selectedClinic && drawerOpen && sheetsClient && (
        <ClinicDrawer
          clinic={selectedClinic}
          contacts={selectedContacts}
          emails={selectedEmails}
          notes={selectedNotes}
          routeGroups={data.routeGroups}
          config={data.config}
          sheetsClient={sheetsClient}
          onClose={() => setDrawerOpen(false)}
          onUpdateClinic={handleUpdateClinic}
          onUpsertContact={handleUpsertContact}
          onDeleteContact={handleDeleteContact}
          onUpsertEmail={handleUpsertEmail}
          onDeleteEmail={handleDeleteEmail}
          onAddNote={handleAddNote}
          onToast={showToast}
        />
      )}

      {/* Full CRM Directory Table Overlay */}
      {directoryOpen && (
        <DirectoryView
          clinics={data.clinics}
          contacts={data.contacts}
          emails={data.emails}
          routeGroups={data.routeGroups}
          erpDataAsOf={data.config.erp_data_as_of || ''}
          onClose={() => setDirectoryOpen(false)}
          onSelectClinic={(c) => handleSelectClinicAndFly(c, true)}
          onFlyToClinic={(c) => handleSelectClinicAndFly(c, false)}
        />
      )}

      {/* Route Schedule Calendar Modal */}
      {calendarOpen && (
        <CalendarModal
          routeGroups={data.routeGroups}
          schedule={data.schedule}
          onClose={() => setCalendarOpen(false)}
          onSaveSchedule={handleSaveSchedule}
        />
      )}

      {/* Settings, ERP Importer & Bulk City Painter Modal */}
      {settingsOpen && session && (
        <SettingsImport
          session={session}
          clinics={data.clinics}
          routeGroups={data.routeGroups}
          config={data.config}
          onClose={() => setSettingsOpen(false)}
          onErpImport={handleErpImport}
          onBulkAssignRoute={handleBulkAssignRoute}
          onSaveRouteGroup={handleSaveRouteGroup}
          onSaveConfig={handleSaveConfig}
          onLaunchWizard={() => {
            setSettingsOpen(false);
            setPendingIdentity({
              email: session.authMethod === 'demo' ? '' : session.userEmail,
              name: session.userName.replace(' (Demo)', ''),
              authMethod: 'token',
            });
            setAuthState('onboarding');
          }}
          onSignOut={handleSignOut}
        />
      )}

      {/* Subtle Bottom Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900/92 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </main>
  );
}

export default App;
