import React, { useState } from 'react';
import { Copy, Check, Code2, ExternalLink } from 'lucide-react';
import codeGsSource from '../../../apps-script/Code.gs?raw';
import { copyText } from '../../lib/formatters';

interface StepAppsScriptProps {
  sheetUrl: string;
}

export const StepAppsScript: React.FC<StepAppsScriptProps> = ({ sheetUrl }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText(codeGsSource);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Step 2 — Paste Code.gs & Initialize Tabs</h3>
          <p className="mt-1 text-sm text-slate-600">
            Attach the bundled Apps Script backend to your Sheet and run <code className="font-mono font-semibold text-teal-800">setupSheets()</code> once.
          </p>
        </div>
        {sheetUrl && (
          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Open My Sheet
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/80">
          <div className="flex items-center gap-2 text-xs font-mono text-teal-300">
            <Code2 className="h-4 w-4" />
            <span>apps-script/Code.gs ({codeGsSource.split('\n').length} lines)</span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
              copied
                ? 'bg-emerald-500 text-white'
                : 'bg-teal-500 text-slate-950 hover:bg-teal-400'
            }`}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied Code.gs!' : 'Copy Code.gs'}
          </button>
        </div>
        <pre className="mt-3 max-h-36 overflow-y-auto text-[11px] leading-relaxed text-slate-300 font-mono crm-scroll">
          {codeGsSource.slice(0, 1200)}
          {'\n// ... full script copied when you tap "Copy Code.gs" ...'}
        </pre>
      </div>

      <ol className="space-y-3 text-sm text-slate-700">
        {[
          {
            title: 'Open Apps Script',
            detail: 'Inside your Google Sheet, tap Extensions → Apps Script.',
          },
          {
            title: 'Replace Code.gs',
            detail: 'Select all placeholder text in Code.gs, delete it, paste the copied script, and tap Save (Ctrl/Cmd+S).',
          },
          {
            title: 'Run setupSheets() once',
            detail:
              'Choose "setupSheets" in the top toolbar dropdown and click Run. Grant permission when prompted — this auto-creates all 7 schema tabs (Clinics, Contacts, Emails, Notes, RouteGroups, Schedule, Config) with text formatting that protects leading zeros.',
          },
        ].map((item, idx) => (
          <li key={item.title} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-100">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
              {idx + 1}
            </span>
            <div>
              <p className="font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};
