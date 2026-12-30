import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  PlugZap,
  HelpCircle,
} from 'lucide-react';
import { BootstrapData } from '../../types';
import { callAppsScript, normalizeBootstrap } from '../../lib/sheetsApi';

const REQUIRED_TABS = [
  'Clinics',
  'Contacts',
  'Emails',
  'Notes',
  'RouteGroups',
  'Schedule',
  'Config',
];

interface StepVerifyProps {
  webAppUrl: string;
  apiToken: string;
  userEmail: string;
  verifiedData: BootstrapData | null;
  onChangeUrl: (url: string) => void;
  onVerified: (data: BootstrapData) => void;
}

interface CheckState {
  reachable: 'idle' | 'pass' | 'fail';
  tokenAccepted: 'idle' | 'pass' | 'fail';
  tabsPresent: 'idle' | 'pass' | 'fail';
  missingTabs: string[];
  errorMessage: string;
  spreadsheetName?: string;
}

export const StepVerify: React.FC<StepVerifyProps> = ({
  webAppUrl,
  apiToken,
  userEmail,
  verifiedData,
  onChangeUrl,
  onVerified,
}) => {
  const [testing, setTesting] = useState(false);
  const [checks, setChecks] = useState<CheckState>(() => ({
    reachable: verifiedData ? 'pass' : 'idle',
    tokenAccepted: verifiedData ? 'pass' : 'idle',
    tabsPresent: verifiedData ? 'pass' : 'idle',
    missingTabs: [],
    errorMessage: '',
    spreadsheetName: verifiedData?.spreadsheetName,
  }));

  const handleTest = async () => {
    const cleanUrl = webAppUrl.trim();
    if (!cleanUrl.startsWith('https://script.google.com/')) {
      setChecks({
        reachable: 'fail',
        tokenAccepted: 'idle',
        tabsPresent: 'idle',
        missingTabs: [],
        errorMessage: 'Web App URL must start with https://script.google.com/macros/s/... and end with /exec.',
      });
      return;
    }

    setTesting(true);
    setChecks({
      reachable: 'idle',
      tokenAccepted: 'idle',
      tabsPresent: 'idle',
      missingTabs: [],
      errorMessage: '',
    });

    const resp = await callAppsScript<BootstrapData>(
      cleanUrl,
      apiToken,
      'bootstrap',
      {},
      userEmail
    );

    setTesting(false);

    if (!resp.ok) {
      if (resp.code === 'NETWORK_ERROR' || resp.code === 'INVALID_RESPONSE') {
        setChecks({
          reachable: 'fail',
          tokenAccepted: 'idle',
          tabsPresent: 'idle',
          missingTabs: [],
          errorMessage: resp.error || 'Could not reach Web App.',
        });
      } else {
        setChecks({
          reachable: 'pass',
          tokenAccepted: 'fail',
          tabsPresent: 'idle',
          missingTabs: [],
          errorMessage: resp.error || 'API_TOKEN rejected by Apps Script.',
        });
      }
      return;
    }

    const data = normalizeBootstrap(resp.data || {});
    if (data.tabsVerified === false && (data.missingTabs?.length || 0) > 0) {
      setChecks({
        reachable: 'pass',
        tokenAccepted: 'pass',
        tabsPresent: 'fail',
        missingTabs: data.missingTabs || [],
        errorMessage: `Missing tabs: ${(data.missingTabs || []).join(', ')}. Go back to Apps Script and run setupSheets() once.`,
      });
      return;
    }

    setChecks({
      reachable: 'pass',
      tokenAccepted: 'pass',
      tabsPresent: 'pass',
      missingTabs: [],
      errorMessage: '',
      spreadsheetName: data.spreadsheetName,
    });
    onVerified(data);
  };

  const renderBadge = (status: 'idle' | 'pass' | 'fail', label: string) => (
    <div
      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
        status === 'pass'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : status === 'fail'
          ? 'border-rose-200 bg-rose-50 text-rose-800'
          : 'border-slate-200 bg-slate-50 text-slate-500'
      }`}
    >
      <span>{label}</span>
      {status === 'pass' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
      {status === 'fail' && <XCircle className="h-4 w-4 text-rose-600" />}
      {status === 'idle' && <span className="text-[11px] font-normal">Pending</span>}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900">Step 4 — Connect & Verify Backend</h3>
        <p className="mt-1 text-sm text-slate-600">
          Paste your deployed Web App URL (<code className="font-mono text-xs">/exec</code>) and run a live verification check.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="url"
          value={webAppUrl}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="https://script.google.com/macros/s/AKfycb.../exec"
          className="flex-1 min-h-[48px] rounded-2xl border border-slate-300 px-4 py-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
        />
        <button
          type="button"
          disabled={testing || !webAppUrl.trim()}
          onClick={handleTest}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
        >
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
          {testing ? 'Testing…' : 'Test Connection'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {renderBadge(checks.reachable, '1. Web App Reachable')}
        {renderBadge(checks.tokenAccepted, '2. API_TOKEN Accepted')}
        {renderBadge(checks.tabsPresent, '3. All 7 Tabs Present')}
      </div>

      {checks.tabsPresent === 'pass' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">
            Connected{checks.spreadsheetName ? ` to “${checks.spreadsheetName}”` : ''}!
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            All 7 schema tabs verified ({REQUIRED_TABS.join(', ')}). Tap Next to upload your Cognos Import .xlsx file or launch the map right away.
          </p>
        </div>
      )}

      {checks.errorMessage && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2 text-xs text-rose-900">
          <p className="font-semibold">{checks.errorMessage}</p>
          <div className="flex items-start gap-2 pt-1 text-rose-800/90">
            <HelpCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <ul className="list-disc pl-4 space-y-1">
              <li>Confirm deployment uses <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>.</li>
              <li>Ensure the URL ends in <code className="font-mono">/exec</code> (not <code className="font-mono">/dev</code>).</li>
              <li>If you edited Code.gs or Script Properties, click <strong>Deploy → Manage deployments → Edit → New version</strong>.</li>
              <li>If tabs are missing, run <code className="font-mono">setupSheets()</code> from the Apps Script toolbar.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
