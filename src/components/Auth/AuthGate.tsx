import React, { useState } from 'react';
import {
  MapPin,
  Lock,
  Mail,
  ArrowRight,
  Compass,
  AlertCircle,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
  Link2,
  X,
} from 'lucide-react';
import {
  forgetRememberedAccount,
  getRememberedAccount,
  listRememberedAccounts,
  RememberedAccount,
} from '../../lib/sheetsApi';

export interface SignedInIdentity {
  email: string;
  name: string;
  authMethod: 'token';
  quickConnect?: {
    webAppUrl: string;
    apiToken: string;
    sheetUrl?: string;
    sheetId?: string;
  };
}

interface AuthGateProps {
  initialEmail?: string;
  deviceLinkNotice?: string;
  authError?: string;
  onSignedIn: (identity: SignedInIdentity) => void;
  onStartOnboarding: (prefillEmail?: string) => void;
  onStartDemo: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  initialEmail = '',
  deviceLinkNotice = '',
  authError = '',
  onSignedIn,
  onStartOnboarding,
  onStartDemo,
}) => {
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccount[]>(() =>
    listRememberedAccounts()
  );

  const defaultEmail = initialEmail || rememberedAccounts[0]?.email || '';
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Only needed once if logging into a brand-new browser without using the Easy Sign-In Link
  const [showNewDeviceLink, setShowNewDeviceLink] = useState(false);
  const [newDeviceWebAppUrl, setNewDeviceWebAppUrl] = useState('');
  const [error, setError] = useState(authError);

  React.useEffect(() => {
    if (authError) setError(authError);
  }, [authError]);

  React.useEffect(() => {
    setRememberedAccounts(listRememberedAccounts());
    if (initialEmail) {
      setEmail(initialEmail);
      setShowNewDeviceLink(false);
    }
  }, [initialEmail, deviceLinkNotice]);

  const trimmedEmail = email.trim().toLowerCase();
  const matchedAccount = getRememberedAccount(trimmedEmail);

  const handleForgetAccount = (e: React.MouseEvent, targetEmail: string) => {
    e.stopPropagation();
    forgetRememberedAccount(targetEmail);
    const updated = listRememberedAccounts();
    setRememberedAccounts(updated);
    if (trimmedEmail === targetEmail) {
      setEmail(updated[0]?.email || '');
      setPassword('');
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter your email address to sign in.');
      return;
    }

    if (!password.trim()) {
      setError('Enter your password.');
      return;
    }

    // 1. Account already remembered on this device -> sign in with just Email + Password!
    if (matchedAccount) {
      onSignedIn({
        email: trimmedEmail,
        name: matchedAccount.userName || trimmedEmail.split('@')[0],
        authMethod: 'token',
        quickConnect: {
          webAppUrl: matchedAccount.webAppUrl,
          apiToken: password.trim(),
          sheetUrl: matchedAccount.sheetUrl,
          sheetId: matchedAccount.sheetId,
        },
      });
      return;
    }

    // 2. First time on a brand-new device: allow pasting Web App URL once (never asked again!)
    if (newDeviceWebAppUrl.trim().startsWith('https://script.google.com/')) {
      onSignedIn({
        email: trimmedEmail,
        name: trimmedEmail.split('@')[0],
        authMethod: 'token',
        quickConnect: {
          webAppUrl: newDeviceWebAppUrl.trim(),
          apiToken: password.trim(),
        },
      });
      return;
    }

    // Prompt cleanly for first-time device link or onboarding
    setShowNewDeviceLink(true);
    setError(
      'This device is not linked to your Google Sheet yet. Open your Easy Sign-In Link from Settings on your other device, paste your Web App URL once below, or tap "Start Your Territory" if you are new.'
    );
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
            Sign in with your email and password
          </p>
        </div>

        {/* Single-Way Email + Password Login Card */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-float space-y-5">
          {deviceLinkNotice && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{deviceLinkNotice}</span>
            </div>
          )}

          {/* Saved Accounts on This Device (1-tap select, then just type Password) */}
          {rememberedAccounts.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Saved on this device
              </span>
              <div className="flex flex-wrap gap-1.5">
                {rememberedAccounts.map((acc) => {
                  const selected = trimmedEmail === acc.email;
                  return (
                    <div
                      key={acc.email}
                      onClick={() => {
                        setEmail(acc.email);
                        setShowNewDeviceLink(false);
                        setError('');
                      }}
                      className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border pl-3 pr-1.5 text-xs font-semibold transition-all ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="max-w-[200px] truncate">{acc.email}</span>
                      <button
                        type="button"
                        onClick={(ev) => handleForgetAccount(ev, acc.email)}
                        title="Forget this account on this device"
                        aria-label={`Remove ${acc.email}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-white hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Username / Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  name="username"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Subtle one-time link input ONLY shown if logging in on a brand-new unlinked device */}
            {!matchedAccount && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowNewDeviceLink((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-800"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {showNewDeviceLink
                    ? 'Hide first-time device link'
                    : 'Signing in on a new device? Link your Sheet once'}
                </button>

                {showNewDeviceLink && (
                  <div className="mt-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                    <label
                      htmlFor="new-device-webapp-url"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Apps Script Web App URL (saved on this device after first login)
                    </label>
                    <input
                      id="new-device-webapp-url"
                      type="url"
                      value={newDeviceWebAppUrl}
                      onChange={(e) => {
                        setNewDeviceWebAppUrl(e.target.value);
                        setError('');
                      }}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500">
                      Tip: You can also AirDrop/copy your <strong>Easy Sign-In Link</strong> from Settings on your other device so you never have to paste this URL.
                    </p>
                  </div>
                )}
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
            One-time setup to create your password, link your Google Sheet &amp; upload your first Cognos Import list.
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
