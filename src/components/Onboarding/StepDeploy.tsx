import React, { useState } from 'react';
import { Copy, Check, Shield, Eye, EyeOff } from 'lucide-react';
import { copyText } from '../../lib/formatters';

interface StepDeployProps {
  password: string;
  userEmail: string;
  onChangePassword: (password: string) => void;
}

export const StepDeploy: React.FC<StepDeployProps> = ({
  password,
  userEmail,
  onChangePassword,
}) => {
  const [showPass, setShowPass] = useState(false);
  const [copiedPass, setCopiedPass] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyPassword = async () => {
    const ok = await copyText(password);
    if (ok) {
      setCopiedPass(true);
      setTimeout(() => setCopiedPass(false), 2200);
    }
  };

  const handleCopyEmail = async () => {
    const ok = await copyText(userEmail);
    if (ok) {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900">
          Step 3 — Save Your Password &amp; Deploy Web App
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Store the login password you chose in Apps Script once so you can sign in anytime with just your email and password.
        </p>
      </div>

      {/* Password & Email Copy Box */}
      <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-900">
            <Shield className="h-4 w-4 text-teal-700" />
            Property 1: APP_PASSWORD
          </span>
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
          >
            {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPass ? 'Hide' : 'Show'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={(e) => onChangePassword(e.target.value)}
            className="flex-1 min-h-[44px] rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopyPassword}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              copiedPass
                ? 'bg-emerald-600 text-white'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {copiedPass ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedPass ? 'Copied!' : 'Copy Password'}
          </button>
        </div>

        {userEmail && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-teal-200/70 text-xs text-teal-900">
            <span>
              Property 2: <code className="font-mono font-semibold">AUTHORIZED_EMAIL</code> ={' '}
              <span className="font-semibold">{userEmail}</span>
            </span>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 border border-teal-200 hover:bg-teal-50"
            >
              {copiedEmail ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedEmail ? 'Copied' : 'Copy Email'}
            </button>
          </div>
        )}
      </div>

      <ol className="space-y-2.5 text-sm text-slate-700">
        {[
          'In Apps Script, open Project Settings (gear icon on left sidebar) → Script Properties → Add script property.',
          'Add Property: APP_PASSWORD and paste your password above. Also add Property: AUTHORIZED_EMAIL with your email address, then click Save script properties.',
          'Click Deploy (top right) → New deployment → gear icon → select Web app.',
          'Set Execute as: Me and Who has access: Anyone (requests are locked by your Email + Password).',
          'Click Deploy, authorize if prompted, and copy the Web App URL ending in /exec for Step 4.',
        ].map((step, idx) => (
          <li key={idx} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 border border-slate-100 text-xs leading-relaxed">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
              {idx + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
