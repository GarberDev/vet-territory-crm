import React from 'react';
import { ExternalLink, CheckCircle2, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { extractGoogleSheetId } from '../../lib/formatters';

interface StepSheetLinkProps {
  sheetUrl: string;
  onChange: (url: string, sheetId: string) => void;
}

export const StepSheetLink: React.FC<StepSheetLinkProps> = ({ sheetUrl, onChange }) => {
  const sheetId = extractGoogleSheetId(sheetUrl);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900">Step 1 — Input Your Private Google Sheet Link</h3>
        <p className="mt-1 text-sm text-slate-600">
          Every sales rep uses their own private Google Sheet so no clinic data is ever shared across reps or stored on GitHub.
        </p>
      </div>

      <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-teal-950">Don’t have a Google Sheet yet?</p>
            <p className="text-xs text-teal-800/85">
              Create a blank sheet in your personal Google Drive, name it &ldquo;My Vet Territory CRM&rdquo;, and paste its URL below.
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

      <div>
        <label htmlFor="wizard-sheet-url" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Your Google Sheet URL
        </label>
        <input
          id="wizard-sheet-url"
          type="url"
          value={sheetUrl}
          onChange={(e) => {
            const val = e.target.value;
            onChange(val, extractGoogleSheetId(val) || '');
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
                  Could not find <code className="font-mono">/d/&lt;SHEET_ID&gt;/</code> in that link. Copy the full browser URL from your Google Sheet.
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
