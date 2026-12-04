import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export function StaticInfoPage({ type }: { type: string }) {
  const { settings, showToast } = useApp();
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
            Contact &amp; Advertising
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Reach out directly to the ALAMIVO editorial desk, advertising team, or reader support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <div className="p-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Head Office</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    {settings.officeAddress}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Email</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    {settings.contactEmail}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-rose-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Phone</h3>
                  <p className="text-stone-600 dark:text-stone-400 text-xs mt-1">
                    {settings.contactPhone}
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
                  <span>Thank you! Your message has been received by the ALAMIVO desk.</span>
                </div>
              )}
              <div>
                <label className="font-bold block mb-1">Your Name *</label>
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
                <label className="font-bold block mb-1">Message *</label>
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

  const copyEn: Record<string, { title: string; paragraphs: string[] }> = {
    about: {
      title: 'About ALAMIVO',
      paragraphs: [
        'ALAMIVO — "The World, Within Reach." — is a progressive, independent global digital news platform dedicated to authoritative reporting, investigative depth, and clear context across world affairs, markets, technology, climate, and culture.',
        'We believe free, verified, and accountable journalism empowers readers everywhere to navigate a rapidly shifting world with clarity.',
      ],
    },
    editorial: {
      title: 'Editorial Policy',
      paragraphs: [
        '1. Accuracy & Verification: ALAMIVO publishes reporting only after rigorous fact-checking and multi-source corroboration.',
        '2. Impartiality & Balance: Perspectives from all relevant parties are represented fairly, transparently, and without partisan bias.',
        '3. Privacy & Dignity: We uphold strict respect for individual privacy and avoid gratuitous harm in every publication.',
        '4. Source Protection: Protecting confidential investigative sources is a foundational commitment of ALAMIVO.',
      ],
    },
    corrections: {
      title: 'Corrections & Retraction Policy',
      paragraphs: [
        'ALAMIVO is committed to precision across every story we publish. Whenever an unintentional factual error is identified, it is corrected promptly and transparently.',
        'Substantive updates and clarifications are documented with an explicit Correction Note appended directly beneath the affected article.',
      ],
    },
    'ad-policy': {
      title: 'Advertising Policy',
      paragraphs: [
        'All commercial placements and sponsored features on ALAMIVO are clearly labeled. A strict firewall separates editorial judgment from advertising partnerships.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      paragraphs: [
        'Protecting reader privacy is a core pillar of ALAMIVO. Browser preferences and saved reading lists remain under reader control, and personal information is never sold to third parties.',
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      paragraphs: [
        'All original journalism, photography, graphics, audio, and video published on ALAMIVO are protected under copyright owned by ALAMIVO Media Group.',
      ],
    },
  };

  const doc = copyEn[type] || copyEn.about;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {doc.title}
        </h1>
      </div>
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-6 sm:p-8 space-y-4 text-sm sm:text-base text-stone-700 dark:text-stone-300 leading-relaxed">
        {doc.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
}
