import React, { useState } from 'react';
import {
  MapPin,
  KeyRound,
  ArrowRight,
  Compass,
  AlertCircle,
  Sparkles,
  Lock,
} from 'lucide-react';
import { loadUserSession } from '../../lib/sheetsApi';

export interface SignedInIdentity {
  email: string;
  name: string;
  authMethod: 'token';
  quickConnect?: {
    webAppUrl: string;
    apiToken: string;
    sheetUrl?: string;
  };
}

interface AuthGateProps {
  onSignedIn: (identity: SignedInIdentity) => void;
  onStartOnboarding: (prefillEmail?: string) => void;
  onStartDemo: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onSignedIn,
  onStartOnboarding,
  onStartDemo,
}) => {
  const [email, setEmail] = useState('');
  const [webAppUrl, setWebAppUrl] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [error, setError] = useState('');

  const trimmedEmail = email.trim().toLowerCase();
  const hasSavedSession = Boolean(
    trimmedEmail &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) &&
      loadUserSession(trimmedEmail)?.webAppUrl
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter your rep email address to sign in.');
      return;
    }

    // If this device already has saved credentials for this email and user left fields blank, log right in
    if (hasSavedSession && !webAppUrl.trim() && !apiToken.trim()) {
      onSignedIn({
        email: trimmedEmail,
        name: trimmedEmail.split('@')[0],
        authMethod: 'token',
      });
      return;
    }

    if (!webAppUrl.trim().startsWith('https://script.google.com/')) {
      setError(
        'Enter your Google Apps Script Web App URL (https://script.google.com/.../exec), or tap "Start Your Territory" below for guided setup.'
      );
      return;
    }

    if (!apiToken.trim()) {
      setError('Enter your secret API_TOKEN from Apps Script Script Properties.');
      return;
    }

    onSignedIn({
      email: trimmedEmail,
      name: trimmedEmail.split('@')[0],
      authMethod: 'token',
      quickConnect: {
        webAppUrl: webAppUrl.trim(),
        apiToken: apiToken.trim(),
      },
    });
  };

  return (
    <div className="h-[100dvh] w-screen overflow-y-auto bg-gradient-to-b from-slate-50 via-teal-50/30 to-slate-100 px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        {/* Clean Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-900 text-white shadow-lg">
            <MapPin className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            VetTerritory CRM
          </h1>
          <p className="text-sm text-slate-500">
            Sign in to your private Google Sheet territory
          </p>
        </div>

        {/* Single-Way Login Card */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-float space-y-5">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Rep Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="you@example.com"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {hasSavedSession ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                <Lock className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Saved Google Sheet connection found on this device. Tap Sign In to open.</span>
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="login-webapp-url"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Apps Script Web App URL
                  </label>
                  <input
                    id="login-webapp-url"
                    type="url"
                    value={webAppUrl}
                    onChange={(e) => {
                      setWebAppUrl(e.target.value);
                      setError('');
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-token"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Secret API Token
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-token"
                      type="password"
                      value={apiToken}
                      onChange={(e) => {
                        setApiToken(e.target.value);
                        setError('');
                      }}
                      placeholder="vt_..."
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                </div>
              </>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 active:scale-[0.99] transition-all"
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              New Rep?
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Primary Start Your Territory CTA -> Detailed Onboarding */}
          <button
            type="button"
            onClick={() => onStartOnboarding(trimmedEmail || undefined)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-teal-900/10 hover:bg-teal-800 active:scale-[0.99] transition-all"
          >
            <Compass className="h-5 w-5" />
            Start Your Territory
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-center text-[11px] text-slate-500 -mt-2">
            Step-by-step setup to link your private Google Sheet &amp; upload your first Cognos Import list.
          </p>
        </div>

        {/* Subtle Demo Sandbox trigger */}
        <div className="text-center">
          <button
            type="button"
            onClick={onStartDemo}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Preview Interactive Demo Territory
          </button>
        </div>
      </div>
    </div>
  );
};
