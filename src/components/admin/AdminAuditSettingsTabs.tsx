import { History, Save, Search } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SiteSettings } from '../../types/news';
import { formatDate } from '../../utils/dateAndFormat';

export function AdminAuditTab() {
  const { auditLogs } = useApp();
  const [auditSearch, setAuditSearch] = useState('');

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
        <h2 className="font-serif font-bold text-sm flex items-center gap-1.5">
          <History className="w-4 h-4 text-rose-800" />
          <span>Newsroom Audit Log ({auditLogs.length})</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2" />
          <input
            type="text"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Filter action, target, or admin..."
            className="w-full pl-9 pr-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-stone-50 dark:bg-stone-800 text-[10px] uppercase tracking-wider text-stone-500">
            <tr>
              <th className="py-1.5 px-2">Timestamp</th>
              <th className="py-1.5 px-2">Action</th>
              <th className="py-1.5 px-2">Target</th>
              <th className="py-1.5 px-2">Details</th>
              <th className="py-1.5 px-2">Actor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {auditLogs
              .filter((log) => {
                const q = auditSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  log.action.toLowerCase().includes(q) ||
                  log.target.toLowerCase().includes(q) ||
                  (log.details || '').toLowerCase().includes(q) ||
                  log.actorEmail.toLowerCase().includes(q)
                );
              })
              .map((log) => (
                <tr key={log.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                  <td className="py-1.5 px-2 whitespace-nowrap text-stone-500 tabular-nums">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="py-1.5 px-2">
                    <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 font-mono font-bold text-[10px]">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-1.5 px-2 font-semibold max-w-xs truncate">
                    {log.target}
                  </td>
                  <td className="py-1.5 px-2 text-stone-500 max-w-sm truncate">
                    {log.details || '—'}
                  </td>
                  <td className="py-1.5 px-2 text-stone-500 whitespace-nowrap">
                    {log.actorEmail}
                  </td>
                </tr>
              ))}
            {auditLogs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-stone-500">
                  Audit events will appear here automatically as editors publish, update,
                  or configure ALAMIVO.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsTab({
  settingsForm,
  setSettingsForm,
}: {
  settingsForm: SiteSettings;
  setSettingsForm: React.Dispatch<React.SetStateAction<SiteSettings>>;
}) {
  const { savePortalSettings } = useApp();

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await savePortalSettings(settingsForm);
      }}
      className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-3 text-xs"
    >
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
        <h2 className="font-serif font-bold text-sm">
          Portal Identity, Contacts &amp; Official Social Links
        </h2>
        <button
          type="submit"
          className="px-3.5 py-1.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save All Settings</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div>
          <label className="font-bold block mb-1">Portal Name *</label>
          <input
            type="text"
            required
            value={settingsForm.siteName}
            onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Tagline *</label>
          <input
            type="text"
            required
            value={settingsForm.tagline}
            onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div className="md:col-span-2">
          <label className="font-bold block mb-1">Portal Meta Description</label>
          <textarea
            rows={2}
            value={settingsForm.siteDescription}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, siteDescription: e.target.value })
            }
            className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Editor Name</label>
          <input
            type="text"
            value={settingsForm.editorName}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, editorName: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Publisher Name</label>
          <input
            type="text"
            value={settingsForm.publisherName}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, publisherName: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Contact Email *</label>
          <input
            type="email"
            required
            value={settingsForm.contactEmail}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Contact Phone</label>
          <input
            type="text"
            value={settingsForm.contactPhone}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, contactPhone: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div className="md:col-span-2">
          <label className="font-bold block mb-1">Office Address</label>
          <input
            type="text"
            value={settingsForm.officeAddress}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, officeAddress: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
      </div>

      <div className="border-t border-stone-200 dark:border-stone-800 pt-3 space-y-2">
        <div>
          <h3 className="font-serif font-bold text-sm">
            Social Channels (USA &amp; Global Networks)
          </h3>
          <p className="text-[11px] text-stone-500 mt-0.5">
            All configured US &amp; international social profiles appear in the portal footer and NewsMediaOrganization Schema.org graph.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {(
            [
              { key: 'facebookUrl', label: 'Facebook URL', ph: 'https://facebook.com/alamivo' },
              { key: 'xUrl', label: 'X (Twitter) URL', ph: 'https://x.com/alamivo' },
              { key: 'instagramUrl', label: 'Instagram URL', ph: 'https://instagram.com/alamivo' },
              { key: 'youtubeUrl', label: 'YouTube URL', ph: 'https://youtube.com/@alamivo' },
              { key: 'tiktokUrl', label: 'TikTok URL (USA Top)', ph: 'https://tiktok.com/@alamivo' },
              { key: 'linkedinUrl', label: 'LinkedIn URL (USA Top)', ph: 'https://linkedin.com/company/alamivo' },
              { key: 'redditUrl', label: 'Reddit URL (USA Top)', ph: 'https://reddit.com/r/alamivo' },
              { key: 'threadsUrl', label: 'Threads URL (USA Top)', ph: 'https://threads.net/@alamivo' },
              { key: 'blueskyUrl', label: 'Bluesky URL (USA News)', ph: 'https://bsky.app/profile/alamivo.bsky.social' },
              { key: 'snapchatUrl', label: 'Snapchat URL (USA Top)', ph: 'https://snapchat.com/add/alamivo' },
              { key: 'pinterestUrl', label: 'Pinterest URL (USA Top)', ph: 'https://pinterest.com/alamivo' },
              { key: 'whatsappChannelUrl', label: 'WhatsApp Channel URL', ph: 'https://whatsapp.com/channel/alamivo' },
              { key: 'telegramUrl', label: 'Telegram URL', ph: 'https://t.me/alamivo' },
            ] as const
          ).map((item) => (
            <div key={item.key}>
              <label className="font-bold block mb-1">{item.label}</label>
              <input
                type="text"
                placeholder={item.ph}
                value={settingsForm[item.key] || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, [item.key]: e.target.value })
                }
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
