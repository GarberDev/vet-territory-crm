import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ShieldCheck,
  KeyRound,
  Sparkles,
  ArrowRight,
  Settings2,
  AlertCircle,
} from 'lucide-react';
import {
  getStoredGoogleClientId,
  setStoredGoogleClientId,
} from '../../lib/sheetsApi';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export interface SignedInIdentity {
  email: string;
  name: string;
  avatar?: string;
  authMethod: 'google' | 'token';
  quickConnect?: {
    webAppUrl: string;
    apiToken: string;
    sheetUrl?: string;
  };
}

interface AuthGateProps {
  onSignedIn: (identity: SignedInIdentity) => void;
  onStartDemo: () => void;
}

function decodeJwtPayload(token: string): { email?: string; name?: string; picture?: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({ onSignedIn, onStartDemo }) => {
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [showQuickToken, setShowQuickToken] = useState(false);
  const [webAppUrl, setWebAppUrl] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [error, setError] = useState('');

  const [googleClientId, setGoogleClientId] = useState(() => getStoredGoogleClientId());
  const [showGoogleConfig, setShowGoogleConfig] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    let cancelled = false;

    const tryInit = () => {
      if (cancelled || !googleBtnRef.current) return;
      if (window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: (response) => {
              if (!response.credential) return;
              const claims = decodeJwtPayload(response.credential);
              if (claims?.email) {
                onSignedIn({
                  email: claims.email.toLowerCase(),
                  name: claims.name || claims.email.split('@')[0],
                  avatar: claims.picture,
                  authMethod: 'google',
                });
              }
            },
          });
          googleBtnRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'outline',
            size: 'large',
            width: 340,
            shape: 'pill',
            text: 'signin_with',
          });
          setGsiReady(true);
        } catch {
          setGsiReady(false);
        }
      } else {
        setTimeout(tryInit, 400);
      }
    };

    tryInit();
    return () => {
      cancelled = true;
    };
  }, [googleClientId, onSignedIn]);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normEmail = email.trim().toLowerCase();
    if (!normEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
      setError('Enter your work or personal email address so your local iPad cache stays isolated.');
      return;
    }

    if (showQuickToken) {
      if (!webAppUrl.trim().startsWith('https://script.google.com/')) {
        setError('Paste your Google Apps Script Web App URL (starts with https://script.google.com/.../exec).');
        return;
      }
      if (!apiToken.trim()) {
        setError('Paste your API_TOKEN from Apps Script Script Properties.');
        return;
      }
    }

    onSignedIn({
      email: normEmail,
      name: name.trim() || normEmail.split('@')[0],
      authMethod: 'token',
      quickConnect: showQuickToken
        ? { webAppUrl: webAppUrl.trim(), apiToken: apiToken.trim() }
        : undefined,
    });
  };

  return (
    <div className="h-[100dvh] w-screen overflow-y-auto bg-gradient-to-br from-slate-50 via-teal-50/40 to-slate-100 px-4 py-6 sm:py-10 flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand & Architecture Summary */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-teal-800 via-teal-900 to-slate-900 p-7 text-white shadow-xl flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/15">
                <MapPin className="h-6 w-6 text-teal-200" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">VetTerritory CRM</h1>
                <p className="text-xs font-medium text-teal-200/90">Field Map & Account Hub · v5.0</p>
              </div>
            </div>

            <h2 className="mt-7 text-2xl font-bold leading-snug tracking-tight">
              Your territory map, backed privately by your own Google Sheet.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-teal-100/85">
              Built for iPad field reps. Zero server subscriptions, zero shared clinic data on GitHub, and instant offline-first local caching.
            </p>

            <div className="mt-6 space-y-3">
              {[
                '10-color route pins, Map Paint Mode & Today’s Schedule link',
                'Bill-To / Ship-To + MVSO consolidation from ERP .xlsx',
                'Per-rep local cache isolation for shared iPads',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-xs text-teal-50/90">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 border-t border-white/15 pt-5">
            <button
              type="button"
              onClick={onStartDemo}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-sm font-semibold text-white border border-white/20 hover:bg-white/25 active:scale-[0.99] transition-all"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              Explore Interactive Demo Territory
            </button>
            <p className="mt-2 text-center text-[11px] text-teal-200/75">
              Loads fictional sample clinics locally — connect your real Google Sheet anytime.
            </p>
          </div>
        </div>

        {/* Right Sign-On Card */}
        <div className="lg:col-span-7 rounded-3xl bg-white p-6 sm:p-8 shadow-float border border-slate-200/80 flex flex-col justify-center">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign in to Your Territory</h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign in to resume your saved sheet or launch the 5-step Guided Setup Wizard.
              </p>
            </div>
          </div>

          {/* Google Identity Services Option */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Google Identity Sign-In
              </span>
              <button
                type="button"
                onClick={() => setShowGoogleConfig((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
              >
                <Settings2 className="h-3.5 w-3.5" />
                {googleClientId ? 'Edit Client ID' : 'Configure OAuth Client ID'}
              </button>
            </div>

            {googleClientId ? (
              <div className="mt-3 flex flex-col items-center">
                <div ref={googleBtnRef} className="min-h-[44px]" />
                {!gsiReady && (
                  <p className="mt-1 text-xs text-slate-500">Loading Google Sign-In button…</p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-600">
                Optional: add a Google OAuth Web Client ID (scopes: <code className="font-mono text-[11px]">openid email profile</code>) to enable 1-tap Google Sign-In, or use Email & Token sign-in below.
              </p>
            )}

            {showGoogleConfig && (
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={googleClientId}
                  onChange={(e) => {
                    setGoogleClientId(e.target.value);
                    setStoredGoogleClientId(e.target.value);
                  }}
                  placeholder="xxxx-xxxx.apps.googleusercontent.com"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">or connect with Email & Token</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleContinue} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Rep Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Display Name (optional)
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Justin Garber"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowQuickToken((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {showQuickToken
                  ? 'Hide direct Web App URL & Token (use Guided Wizard instead)'
                  : 'Already deployed Code.gs? Paste Web App URL & Token directly'}
              </button>
            </div>

            {showQuickToken && (
              <div className="space-y-3 rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Apps Script Web App URL
                  </label>
                  <input
                    type="url"
                    value={webAppUrl}
                    onChange={(e) => setWebAppUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secret API_TOKEN
                  </label>
                  <input
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="vt_..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 active:scale-[0.99] transition-all"
            >
              {showQuickToken ? 'Connect & Verify Google Sheet' : 'Continue to Google Sheet Setup'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
