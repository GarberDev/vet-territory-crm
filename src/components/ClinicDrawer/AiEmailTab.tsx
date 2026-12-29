import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Mail,
  Loader2,
  Info,
} from 'lucide-react';
import { Clinic, ClinicEmail, ClinicNote, Contact, CrmConfig } from '../../types';
import { copyText } from '../../lib/formatters';
import { SheetsClient } from '../../lib/sheetsApi';

const QUICK_GOALS = [
  'Post-Visit Follow-Up',
  'Monthly Promo Intro',
  'Lunch & Learn Invite',
  'mVet / Conversion Pitch',
  'Check-In on Quiet Account',
];

interface AiEmailTabProps {
  clinic: Clinic;
  contacts: Contact[];
  emails: ClinicEmail[];
  notes: ClinicNote[];
  config: CrmConfig;
  sheetsClient: SheetsClient;
}

function buildSmartLocalDraft(params: {
  clinic: Clinic;
  pocName: string;
  goal: string;
  roughNotes: string;
  recentNote?: ClinicNote;
  promoContext: string;
  signature: string;
}): { subject: string; body: string } {
  const greetingName = params.pocName ? params.pocName.split(' ')[0] : 'Team';
  const clinicName = params.clinic.nickname;
  const sig = params.signature || 'Best,\nYour Territory Rep';
  const noteSnippet = params.roughNotes.trim();
  const lastContext = params.recentNote
    ? `Following up on our recent ${params.recentNote.interaction_type.toLowerCase()} (${params.recentNote.noted_at}), `
    : '';

  switch (params.goal) {
    case 'Post-Visit Follow-Up':
      return {
        subject: `Great seeing you at ${clinicName}!`,
        body: `Hi ${greetingName},\n\nThanks so much for taking a few minutes with me at ${clinicName} today! ${
          noteSnippet
            ? noteSnippet
            : 'I wanted to send over a quick recap of what we discussed and make sure you have everything you need for the team.'
        }\n\n${
          params.promoContext ? `Quick reminder on our current promo: ${params.promoContext}\n\n` : ''
        }Let me know if you’d like me to put together pricing or drop off any extra materials on my next loop through ${
          params.clinic.city || 'your area'
        }.\n\n${sig}`,
      };
    case 'Monthly Promo Intro':
      return {
        subject: `This Month’s Specials for ${clinicName}`,
        body: `Hi ${greetingName},\n\nHope you and the ${clinicName} team are having a great week! I wanted to share this month’s standout promos before your next inventory order:\n\n• ${
          params.promoContext ||
          'Current clinic specials and seasonal rebate bundles tailored for your practice'
        }\n${noteSnippet ? `• ${noteSnippet}\n` : ''}\nHappy to run a quick comparison against what you’re currently ordering or stop by ${
          params.clinic.best_visit_days ? `on ${params.clinic.best_visit_days}` : 'later this week'
        } to review in person.\n\n${sig}`,
      };
    case 'Lunch & Learn Invite':
      return {
        subject: `Lunch on me for the ${clinicName} team?`,
        body: `Hi ${greetingName},\n\nI’d love to treat the ${clinicName} doctors and tech team to lunch and host a quick, practical 30-minute Lunch & Learn! ${
          noteSnippet ? noteSnippet : 'We can focus on practical compliance tips and clinic workflows your team uses every day.'
        }\n\n${
          params.clinic.lunch_hours
            ? `I have your usual lunch window down as ${params.clinic.lunch_hours} — `
            : ''
        }do any dates over the next two weeks work well for the clinic? Just let me know your team’s favorite spot and headcount.\n\n${sig}`,
      };
    case 'mVet / Conversion Pitch':
      return {
        subject: `Quick idea to save ${clinicName} time & margin`,
        body: `Hi ${greetingName},\n\n${lastContext}I’ve been helping several nearby practices streamline their ordering and lock in stronger clinic margins${
          params.clinic.mvso_customer_no ? ' alongside their online store' : ''
        }. ${
          noteSnippet
            ? noteSnippet
            : 'Based on your clinic profile, I’d love to show you a quick 10-minute breakdown of how a switch could simplify ordering for your team.'
        }\n\nWould ${
          params.clinic.best_visit_days || 'a quick morning drop-in next week'
        } work to walk through the numbers?\n\n${sig}`,
      };
    default:
      return {
        subject: `Checking in — ${clinicName}`,
        body: `Hi ${greetingName},\n\nIt’s been a little while since we last caught up, so I wanted to check in and see how everything is going at ${clinicName}! ${
          noteSnippet
            ? noteSnippet
            : 'Are there any upcoming inventory needs, backorders, or rebates I can help take off your plate?'
        }\n\n${
          params.promoContext ? `By the way, here’s what’s running right now: ${params.promoContext}\n\n` : ''
        }I’ll be in ${params.clinic.city || 'the neighborhood'} soon—feel free to reply here or text/call anytime.\n\n${sig}`,
      };
  }
}

export const AiEmailTab: React.FC<AiEmailTabProps & { configRep?: string }> = ({
  clinic,
  contacts,
  emails,
  notes,
  config,
  sheetsClient,
}) => {
  const defaultEmail = emails.find((e) => e.is_primary) || emails[0];
  const defaultContact = contacts.find((c) => c.is_primary) || contacts[0];

  const [selectedEmail, setSelectedEmail] = useState(defaultEmail?.email_address || '');
  const [pocName, setPocName] = useState(
    defaultEmail?.contact_person_name || defaultContact?.full_name || ''
  );
  const [goal, setGoal] = useState(QUICK_GOALS[0]);
  const [roughNotes, setRoughNotes] = useState('');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [generating, setGenerating] = useState(false);
  const [modeNotice, setModeNotice] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);

  React.useEffect(() => {
    const defEm = emails.find((e) => e.is_primary) || emails[0];
    const defCt = contacts.find((c) => c.is_primary) || contacts[0];
    setSelectedEmail(defEm?.email_address || '');
    setPocName(defEm?.contact_person_name || defCt?.full_name || '');
    setSubject('');
    setBody('');
    setModeNotice('');
  }, [clinic.clinic_id]);

  const handleGenerate = async () => {
    setGenerating(true);
    setModeNotice('');

    const recentNotesText = [...notes]
      .sort((a, b) => (b.noted_at || '').localeCompare(a.noted_at || ''))
      .slice(0, 3)
      .map((n) => `[${n.noted_at} ${n.interaction_type} w/ ${n.spoken_with || 'staff'}]: ${n.note_body}`)
      .join('\n');

    const signature =
      config.email_signature ||
      (config.rep_name ? `Best,\n${config.rep_name}` : 'Best,\nYour Territory Rep');

    try {
      const resp = await sheetsClient.generateAiEmail({
        clinicNickname: clinic.nickname,
        pocName: pocName || 'Team',
        goal,
        roughNotes,
        recentNotes: recentNotesText,
        promoContext: config.promo_context || '',
        signature,
      });

      if (resp.ok && resp.data?.configured && resp.data.body) {
        setSubject(resp.data.subject || `Following up — ${clinic.nickname}`);
        setBody(resp.data.body);
        setModeNotice('Drafted via your private Apps Script LLM proxy.');
      } else {
        const local = buildSmartLocalDraft({
          clinic,
          pocName,
          goal,
          roughNotes,
          recentNote: notes[0],
          promoContext: config.promo_context || '',
          signature,
        });
        setSubject(local.subject);
        setBody(local.body);
        setModeNotice(
          'Drafted with smart local CRM template. Add LLM_API_KEY in Apps Script Properties to enable live Gemini/OpenAI drafting.'
        );
      }
    } catch {
      const local = buildSmartLocalDraft({
        clinic,
        pocName,
        goal,
        roughNotes,
        recentNote: notes[0],
        promoContext: config.promo_context || '',
        signature,
      });
      setSubject(local.subject);
      setBody(local.body);
      setModeNotice('Drafted locally with your clinic notes and promo context.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopySubjectAndBody = async () => {
    const combined = `Subject: ${subject}\n\n${body}`;
    if (await copyText(combined)) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(selectedEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Recipient Email
            </label>
            {emails.length > 0 ? (
              <select
                value={selectedEmail}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedEmail(val);
                  const found = emails.find((em) => em.email_address === val);
                  if (found?.contact_person_name) setPocName(found.contact_person_name);
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium"
              >
                {emails.map((em) => (
                  <option key={em.email_id} value={em.email_address}>
                    {em.label}: {em.email_address}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="email"
                value={selectedEmail}
                onChange={(e) => setSelectedEmail(e.target.value)}
                placeholder="recipient@clinic.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              POC / Greeting Name
            </label>
            <input
              type="text"
              value={pocName}
              onChange={(e) => setPocName(e.target.value)}
              placeholder="e.g. Megan"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
            Quick Goal
          </label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_GOALS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGoal(g)}
                className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                  goal === g
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Rough Field Notes / Key Points (Optional)
          </label>
          <textarea
            rows={2}
            value={roughNotes}
            onChange={(e) => setRoughNotes(e.target.value)}
            placeholder="Dictate rough points: e.g., mentioned switching to ProHeart 12 next month, send Q4 rebate flyer…"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {generating ? 'Drafting Email…' : 'Generate AI Email Draft'}
        </button>
      </div>

      {modeNotice && (
        <div className="flex items-start gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-[11px] text-slate-600">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-teal-700" />
          <span>{modeNotice}</span>
        </div>
      )}

      {(subject || body) && (
        <div className="rounded-2xl border border-teal-200 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Email Body (Editable)
            </label>
            <textarea
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm leading-relaxed text-slate-800"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopySubjectAndBody}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedAll ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedAll ? 'Copied Subject & Body!' : 'Copy Subject & Body'}
            </button>

            <a
              href={mailtoHref}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Mail className="h-4 w-4" />
              Open in Mail
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
