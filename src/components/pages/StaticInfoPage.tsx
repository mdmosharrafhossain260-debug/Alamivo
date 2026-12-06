import { CheckCircle2, Mail, MapPin, Phone, Send, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export function StaticInfoPage({ type }: { type: string }) {
  const { settings, reporters, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  if (type === 'contact') {
    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim() || !email.trim() || !message.trim()) return;
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
      showToast('Your message has been sent');
    };

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
          <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
            Contact Us &amp; Newsroom Desks
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Reach out directly to the ALAMIVO Editorial Desk, Corrections Standards Team, Advertising Department, or Reader Support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <div className="p-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Newsroom Headquarters</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    {settings.officeAddress || 'New York · London · Toronto · Sydney'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Editorial &amp; Corrections Email</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    General Desk: {settings.contactEmail || 'newsdesk@alamivo.com'}
                  </p>
                  <p className="text-stone-600 dark:text-stone-400 text-xs">
                    Corrections: corrections@alamivo.com
                  </p>
                  <p className="text-stone-600 dark:text-stone-400 text-xs">
                    Advertising: ads@alamivo.com
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Editorial Line</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    {settings.contactPhone}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Masthead Accountability</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    Acting Editor: {settings.editorName} · Publisher: {settings.publisherName}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-7">
            <form
              onSubmit={handleSend}
              className="p-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs space-y-4 text-xs"
            >
              {sent && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 rounded flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Thank you. Your inquiry has been logged by the ALAMIVO Editorial &amp; Standards Desk.</span>
                </div>
              )}
              <div>
                <label className="font-bold block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Inquiry / News Tip / Correction Request *</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Message</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const copyEn: Record<
    string,
    { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
  > = {
    about: {
      title: 'About Us & Editorial Masthead',
      subtitle: 'Independent English-language journalism serving the United States, United Kingdom, Canada, Australia, and global readers.',
      sections: [
        {
          heading: '1. Our Mission',
          body: 'ALAMIVO — "The World, Within Reach." — is an independent global digital news organization committed to fact-checked breaking journalism, original newsroom analysis, macroeconomic coverage, technology reporting, and public-interest accountability.',
        },
        {
          heading: '2. Ownership, Leadership & Newsroom Structure',
          body: `ALAMIVO is published by ${settings.publisherName || 'ALAMIVO Media Group'} under editorial direction led by ${settings.editorName || 'the Managing Editorial Board'}. Editorial decisions are made solely by our journalists and editors, strictly insulated from commercial sponsors and advertisers.`,
        },
        {
          heading: '3. Geographic Focus & Verification Standards',
          body: 'Our reporting desks track North American, European, and Asia-Pacific developments in real time, adhering to Associated Press (AP) style, transparent multi-source corroboration, clear bylines, and accurate UTC/local publication timestamps.',
        },
      ],
    },
    editorial: {
      title: 'Editorial Policy & Standards',
      subtitle: 'Guidelines governing accuracy, fact-checking, original reporting, impartiality, and source attribution at ALAMIVO.',
      sections: [
        {
          heading: '1. Accuracy & Multi-Source Fact-Checking',
          body: 'Every report published on ALAMIVO is reviewed against primary records, official disclosures, or multiple independent wire/correspondent sources before publication. Unverified claims are never presented as established fact.',
        },
        {
          heading: '2. Original Reporting & Independent Analysis',
          body: 'Where external wire reports or public filings inform breaking developments, ALAMIVO reporters rewrite stories from the ground up with original context, economic implications, and independent newsroom analysis without verbatim copying.',
        },
        {
          heading: '3. Impartiality & Conflict-of-Interest Firewall',
          body: 'News coverage separates factual reporting from labeled Opinion commentary. Reporters disclose potential conflicts of interest and remain independent of political parties, corporate sponsors, and interest groups.',
        },
        {
          heading: '4. Reliable Sources & Transparency',
          body: 'Primary sources, regulatory filings, and external reference outlets are clearly attributed within our reporting so readers can verify provenance and inspect original public data.',
        },
      ],
    },
    corrections: {
      title: 'Corrections & Retraction Policy',
      subtitle: 'How ALAMIVO documents updates, investigates reader reports, and issues transparent corrections.',
      sections: [
        {
          heading: '1. Prompt, Visible Corrections',
          body: 'Accuracy is foundational to public trust. When a factual error in a headline, statistic, attribution, or caption is identified, ALAMIVO edits the article promptly and updates the "Last Updated" timestamp.',
        },
        {
          heading: '2. Substantive Correction Notes',
          body: 'For material factual errors, an explicit Correction Note is appended clearly stating what was wrong, when it was corrected, and what has been updated.',
        },
        {
          heading: '3. How to Request a Correction',
          body: `Readers and subjects of coverage can submit correction requests at any time via our Contact page or by emailing corrections@alamivo.com / ${settings.contactEmail || 'newsdesk@alamivo.com'} with the article URL and supporting documentation.`,
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How ALAMIVO safeguards reader data under US (CCPA/CPRA), UK, Canadian (PIPEDA), and GDPR privacy frameworks.',
      sections: [
        {
          heading: '1. Information We Collect',
          body: 'ALAMIVO collects minimal technical data required for portal performance, optional reader account authentication (Google Sign-In), saved bookmarks, and reader comments submitted voluntarily.',
        },
        {
          heading: '2. Cookies, Analytics & Advertising Partners',
          body: 'Strictly anonymized traffic telemetry and IAB-compliant programmatic advertising cookies may be used to deliver relevant regional advertising. ALAMIVO never sells personal reader names or private email addresses to third-party data brokers.',
        },
        {
          heading: '3. Reader Rights & Contact',
          body: `Readers in the US, UK, Canada, EU, and worldwide may request access to or deletion of account preferences or comments by contacting ${settings.contactEmail || 'privacy@alamivo.com'}.`,
        },
      ],
    },
    terms: {
      title: 'Terms and Conditions of Use',
      subtitle: 'Rules governing access to ALAMIVO journalism, digital subscriptions, e-paper editions, and user comments.',
      sections: [
        {
          heading: '1. Intellectual Property & Copyright',
          body: 'All original reporting, headlines, editorials, custom illustrations, graphics, audio briefings, and broadsheet layouts published on ALAMIVO are protected under international copyright law owned by ALAMIVO Media Group.',
        },
        {
          heading: '2. Permitted Fair Use & Attribution',
          body: 'Brief excerpts may be quoted for commentary, scholarship, or news reporting with prominent attribution and a direct link to the original ALAMIVO article URL. Automated scraping for commercial republication without authorization is prohibited.',
        },
        {
          heading: '3. Reader Comments & Community Conduct',
          body: 'Users posting comments agree not to submit defamatory, unlawful, harassing, or spam material. ALAMIVO moderators reserve the right to review, reject, or remove comments violating community standards.',
        },
      ],
    },
    'ad-policy': {
      title: 'Advertising & Sponsored Content Policy',
      subtitle: 'Strict separation between independent journalism and clearly labeled commercial advertising.',
      sections: [
        {
          heading: '1. Clear Labeling of Advertisements',
          body: 'Every commercial banner, programmatic placement, affiliate recommendation, and sponsored feature on ALAMIVO is unmistakably marked with "ADVERTISEMENT" or "SPONSORED CONTENT" labels so readers can immediately distinguish paid placements from news reporting.',
        },
        {
          heading: '2. Editorial Independence',
          body: 'Advertisers, affiliate merchants, and sponsors have zero influence over newsroom story selection, headlines, fact-checking outcomes, or editorial conclusions.',
        },
      ],
    },
  };

  const doc = copyEn[type] || copyEn.about;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4 space-y-1">
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {doc.title}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">{doc.subtitle}</p>
      </div>
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-6 sm:p-8 space-y-6 text-sm sm:text-base text-stone-700 dark:text-stone-300 leading-relaxed">
        {doc.sections.map((sec, i) => (
          <section key={i} className="space-y-1.5">
            <h2 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
              {sec.heading}
            </h2>
            <p>{sec.body}</p>
          </section>
        ))}

        {type === 'about' && reporters.length > 0 && (
          <section className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <h2 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
              4. Editorial Team &amp; Correspondents
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {reporters.slice(0, 8).map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 rounded border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/50 space-y-1 text-xs"
                >
                  <p className="font-bold text-stone-900 dark:text-stone-100">{rep.name}</p>
                  <p className="text-rose-800 dark:text-rose-400 font-semibold">{rep.designation}</p>
                  {rep.bio && <p className="text-stone-600 dark:text-stone-400">{rep.bio}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
