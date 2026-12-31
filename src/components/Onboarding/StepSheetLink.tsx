import React, { useState } from 'react';
import {
  ExternalLink,
  CheckCircle2,
  FileSpreadsheet,
  AlertCircle,
  User,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { extractGoogleSheetId } from '../../lib/formatters';

interface StepSheetLinkProps {
  repEmail: string;
  repName: string;
  password: string;
  sheetUrl: string;
  onChangeIdentity: (email: string, name: string) => void;
  onChangePassword: (password: string) => void;
  onChangeSheet: (url: string, sheetId: string) => void;
}

export const StepSheetLink: React.FC<StepSheetLinkProps> = ({
  repEmail,
  repName,
  password,
  sheetUrl,
  onChangeIdentity,
  onChangePassword,
  onChangeSheet,
}) => {
  const [showPass, setShowPass] = useState(false);
  const sheetId = extractGoogleSheetId(sheetUrl);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(repEmail.trim());
  const passwordValid = password.trim().length >= 6;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900">
          Step 1 — Create Your Login &amp; Link Google Sheet
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Pick the email and password you will use to sign in from now on, and connect your private Google Sheet. Once set up, you only ever log in with your email and password — and upload future Cognos Import <code className="font-mono font-semibold text-slate-800">.xlsx</code> files directly inside the app.
        </p>
      </div>

      {/* Rep Login Profile */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
          <User className="h-3.5 w-3.5 text-teal-700" />
          Your Login Credentials
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="wizard-rep-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Username / Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="wizard-rep-email"
              type="email"
              required
              autoComplete="username"
              value={repEmail}
              onChange={(e) => onChangeIdentity(e.target.value, repName)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="wizard-rep-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Your Full Name
            </label>
            <input
              id="wizard-rep-name"
              type="text"
              value={repName}
              onChange={(e) => onChangeIdentity(repEmail, e.target.value)}
              placeholder="Justin Garber"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="wizard-password"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Choose Your Login Password <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="wizard-password"
              type={showPass ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => onChangePassword(e.target.value)}
              placeholder="Choose a memorable password (6+ characters)"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-11 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {password.length > 0 && !passwordValid && (
            <p className="mt-1 text-xs font-medium text-amber-700">
              Password must be at least 6 characters.
            </p>
          )}
        </div>

        {repEmail.trim().length > 0 && !emailValid && (
          <p className="text-xs font-medium text-amber-700">
            Enter a valid email address so your login is saved properly.
          </p>
        )}
      </div>

      {/* Create Blank Sheet Helper */}
      <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-teal-950">Need a new Google Sheet?</p>
            <p className="text-xs text-teal-800/85">
              Tap Create New Sheet, name it &ldquo;My Vet Territory CRM&rdquo;, and paste the browser URL below. In Step 2, the script will auto-create all 7 database tabs for you.
            </p>
          </div>
        </div>
        <a
          href="https://sheets.new"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-teal-800 border border-teal-300 hover:bg-teal-50 shadow-sm"
        >
          Create New Sheet
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Sheet Link Input */}
      <div>
        <label
          htmlFor="wizard-sheet-url"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2"
        >
          Your Google Sheet Link <span className="text-rose-500">*</span>
        </label>
        <input
          id="wizard-sheet-url"
          type="url"
          value={sheetUrl}
          onChange={(e) => {
            const val = e.target.value;
            onChangeSheet(val, extractGoogleSheetId(val) || '');
          }}
          placeholder="https://docs.google.com/spreadsheets/d/1AbC.../edit"
          className="w-full min-h-[48px] rounded-2xl border border-slate-300 px-4 py-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
        />

        {sheetUrl.trim().length > 0 && (
          <div className="mt-3">
            {sheetId ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  Valid Sheet ID detected:{' '}
                  <code className="font-mono font-semibold text-emerald-950">{sheetId}</code>
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Could not find <code className="font-mono">/d/&lt;SHEET_ID&gt;/</code> in that link. Copy the full URL from your Google Sheet address bar.
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
