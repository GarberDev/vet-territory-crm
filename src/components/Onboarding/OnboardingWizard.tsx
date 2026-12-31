import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  LogOut,
  Rocket,
} from 'lucide-react';
import { BootstrapData, Clinic, ClinicEmail, UserSession } from '../../types';
import { SheetsClient } from '../../lib/sheetsApi';
import { StepSheetLink } from './StepSheetLink';
import { StepAppsScript } from './StepAppsScript';
import { StepDeploy } from './StepDeploy';
import { StepVerify } from './StepVerify';
import { ErpImportPanel } from './ErpImportPanel';

interface OnboardingWizardProps {
  userEmail: string;
  userName: string;
  initialSession?: Partial<UserSession>;
  onComplete: (session: UserSession, initialData: BootstrapData) => void;
  onSignOut: () => void;
}

const STEPS = [
  { id: 1, label: 'Login & Sheet' },
  { id: 2, label: 'Code.gs' },
  { id: 3, label: 'Deploy' },
  { id: 4, label: 'Verify' },
  { id: 5, label: 'Cognos Import' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  userEmail: initialEmail,
  userName: initialName,
  initialSession,
  onComplete,
  onSignOut,
}) => {
  const [step, setStep] = useState(1);
  const [repEmail, setRepEmail] = useState(initialEmail || initialSession?.userEmail || '');
  const [repName, setRepName] = useState(initialName || initialSession?.userName || '');
  const [password, setPassword] = useState(initialSession?.apiToken || '');
  const [sheetUrl, setSheetUrl] = useState(initialSession?.sheetUrl || '');
  const [sheetId, setSheetId] = useState(initialSession?.sheetId || '');
  const [webAppUrl, setWebAppUrl] = useState(initialSession?.webAppUrl || '');
  const [verifiedData, setVerifiedData] = useState<BootstrapData | null>(null);

  const normalizedEmail = repEmail.trim().toLowerCase();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const isPasswordValid = password.trim().length >= 6;

  const canAdvance = (): boolean => {
    if (step === 1) return isEmailValid && isPasswordValid && Boolean(sheetId);
    if (step === 2) return true;
    if (step === 3) return isPasswordValid;
    if (step === 4) return Boolean(verifiedData);
    return true;
  };

  const buildSession = (): UserSession => ({
    userEmail: normalizedEmail,
    userName: repName.trim() || normalizedEmail.split('@')[0],
    authMethod: 'token',
    sheetId,
    sheetUrl,
    webAppUrl: webAppUrl.trim(),
    apiToken: password.trim(),
    onboardedAt: new Date().toISOString(),
  });

  const handleLaunchMap = (dataOverride?: BootstrapData) => {
    if (!verifiedData && !dataOverride) return;
    onComplete(buildSession(), dataOverride || verifiedData!);
  };

  const handleImportInWizard = async (result: {
    clinics: Clinic[];
    emails: ClinicEmail[];
    erpDataAsOf: string;
  }) => {
    const session = buildSession();
    const client = new SheetsClient(session);
    const syncResp = await client.syncErpImport({
      clinics: result.clinics,
      emails: result.emails,
      erp_data_as_of: result.erpDataAsOf,
    });
    if (!syncResp.ok) {
      throw new Error(syncResp.error || 'Failed to sync imported Cognos rows.');
    }
    const freshResp = await client.bootstrap();
    const nextData: BootstrapData =
      freshResp.ok && freshResp.data
        ? freshResp.data
        : {
            ...(verifiedData || {
              clinics: [],
              contacts: [],
              emails: [],
              notes: [],
              routeGroups: [],
              schedule: [],
              config: {},
            }),
            clinics: result.clinics,
            emails: result.emails,
            config: {
              ...(verifiedData?.config || {}),
              erp_data_as_of: result.erpDataAsOf,
              last_import_at: new Date().toISOString(),
            },
          };
    setVerifiedData(nextData);
    handleLaunchMap(nextData);
  };

  return (
    <div className="h-[100dvh] w-screen overflow-y-auto bg-slate-50 px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-3xl">
        {/* Top Bar */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Start Your Territory — Setup Wizard</h1>
              <p className="text-xs text-slate-500">
                {normalizedEmail || 'One-time setup — then sign in anytime with just email & password'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Back to Login
          </button>
        </div>

        {/* 5-Step Progress Bar */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="grid grid-cols-5 gap-1.5">
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.id > step && !done}
                  onClick={() => s.id < step && setStep(s.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-2 transition-all ${
                    active
                      ? 'bg-teal-50 text-teal-900'
                      : done
                      ? 'text-teal-700 hover:bg-slate-50 cursor-pointer'
                      : 'text-slate-400 cursor-default'
                  }`}
                >
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? 'bg-teal-700 text-white'
                        : active
                        ? 'bg-teal-700 text-white ring-4 ring-teal-100'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : s.id}
                  </div>
                  <span className="text-[11px] font-semibold truncate max-w-full">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Step Card */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-float">
          {step === 1 && (
            <StepSheetLink
              repEmail={repEmail}
              repName={repName}
              password={password}
              sheetUrl={sheetUrl}
              onChangeIdentity={(email, name) => {
                setRepEmail(email);
                setRepName(name);
              }}
              onChangePassword={(p) => {
                setPassword(p);
                setVerifiedData(null);
              }}
              onChangeSheet={(url, id) => {
                setSheetUrl(url);
                setSheetId(id);
              }}
            />
          )}

          {step === 2 && <StepAppsScript sheetUrl={sheetUrl} />}

          {step === 3 && (
            <StepDeploy
              password={password}
              userEmail={normalizedEmail}
              onChangePassword={(p) => {
                setPassword(p);
                setVerifiedData(null);
              }}
            />
          )}

          {step === 4 && (
            <StepVerify
              webAppUrl={webAppUrl}
              apiToken={password}
              userEmail={normalizedEmail}
              verifiedData={verifiedData}
              onChangeUrl={(u) => {
                setWebAppUrl(u);
                setVerifiedData(null);
              }}
              onVerified={(data) => setVerifiedData(data)}
            />
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Step 5 — Initial Cognos Import (Optional) &amp; Launch Map
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Upload your Bill-To/Ship-To Customer List (.xlsx) now to populate your map pins, or skip and open the map first. Future Cognos Import updates can always be uploaded inside Settings.
                </p>
              </div>
              <ErpImportPanel
                existingClinics={verifiedData?.clinics || []}
                onImportComplete={handleImportInWizard}
              />
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                disabled={!canAdvance()}
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-40"
              >
                Next Step
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleLaunchMap()}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
              >
                <Rocket className="h-4 w-4" />
                Skip for Now &amp; Open Map
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
