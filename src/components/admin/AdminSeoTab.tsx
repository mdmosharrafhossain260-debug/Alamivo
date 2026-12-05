import { CheckCircle2, Copy, Globe, Send, Sparkles, Trash2, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SiteSettings, UsaSeoPluginsConfig } from '../../types/news';
import { formatDate } from '../../utils/dateAndFormat';
import { computeUsaSeoReadinessScore } from '../../utils/seoPlugin';

export function AdminSeoTab({
  settingsForm,
  setSettingsForm,
}: {
  settingsForm: SiteSettings;
  setSettingsForm: React.Dispatch<React.SetStateAction<SiteSettings>>;
}) {
  const {
    allArticles,
    seoSubmissions,
    savePortalSettings,
    submitSeoUrl,
    deleteSeoSubmission,
    logAuditEvent,
    usaSeoPlugins,
    saveUsaSeoPluginSettings,
    triggerIndexNowPing,
    showToast,
  } = useApp();

  const [manualSeoUrl, setManualSeoUrl] = useState('');
  const [manualSeoTarget, setManualSeoTarget] = useState('Google Search Console');
  const [manualSeoArticleId, setManualSeoArticleId] = useState('');
  const [submittingSeo, setSubmittingSeo] = useState(false);
  const [pingingIndexNow, setPingingIndexNow] = useState(false);

  const readinessScore = useMemo(
    () => computeUsaSeoReadinessScore(settingsForm, usaSeoPlugins),
    [settingsForm, usaSeoPlugins],
  );

  const pluginItems: {
    key: keyof Pick<
      UsaSeoPluginsConfig,
      | 'usaGeoTargeting'
      | 'googleDiscoverLargeImages'
      | 'googleNewsSitemap'
      | 'rssSyndicationFeed'
      | 'indexNowInstantPing'
      | 'schemaNewsArticleJsonLd'
      | 'usaEditorialTone'
    >;
    title: string;
    desc: string;
    points: string;
  }[] = [
    {
      key: 'usaGeoTargeting',
      title: 'Tier-1 Geo-Targeting (US · UK · CA · AU hreflang)',
      desc: 'Emits en-US, en-GB, en-CA, en-AU hreflang & OpenGraph locale alternates for Tier-1 CPM reach.',
      points: '+20%',
    },
    {
      key: 'googleDiscoverLargeImages',
      title: 'Google Discover High-CTR Large Images',
      desc: 'Adds max-image-preview:large and 1200x675 social OG image tags for Discover & social feeds.',
      points: '+20%',
    },
    {
      key: 'googleNewsSitemap',
      title: 'Google News 48-Hour XML Sitemap (/news-sitemap.xml)',
      desc: 'Dynamically publishes Tier-1 Google News XML tags for every fresh story.',
      points: '+15%',
    },
    {
      key: 'rssSyndicationFeed',
      title: 'RSS 2.0 Aggregator & Flipboard/Apple News Feed (/rss.xml)',
      desc: 'Provides instant RSS 2.0 syndication for US, UK, Canadian & Australian news aggregators.',
      points: '+15%',
    },
    {
      key: 'schemaNewsArticleJsonLd',
      title: 'Schema.org NewsArticle & VideoObject JSON-LD',
      desc: 'Injects structured rich-snippet metadata automatically for Google Top Stories.',
      points: '+15%',
    },
    {
      key: 'indexNowInstantPing',
      title: 'IndexNow Instant Tier-1 Indexing Ping',
      desc: 'Notifies Bing, DuckDuckGo, and partner search engines within seconds of publish.',
      points: '+10%',
    },
    {
      key: 'usaEditorialTone',
      title: 'High-CPM US/UK/CA/AU Editorial Optimization',
      desc: 'Tunes AI rewriter for Tier-1 finance, tech & policy context and social card clarity.',
      points: '+5%',
    },
  ];

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Auto SEO Switch & Search Console Config */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await savePortalSettings(settingsForm);
            await logAuditEvent(
              'UPDATE_SEO_CONFIG',
              'GSC & Auto-SEO',
              `Auto Submit: ${settingsForm.autoSeoSubmit === true ? 'ON' : 'OFF'}`,
            );
          }}
          className="lg:col-span-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-sm flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-rose-800" />
              <span>Google Search Console &amp; Auto-Indexing</span>
            </h2>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                settingsForm.autoSeoSubmit === true
                  ? 'bg-emerald-700 text-white'
                  : 'bg-stone-300 text-stone-800'
              }`}
            >
              {settingsForm.autoSeoSubmit === true ? 'AUTO ON' : 'AUTO OFF'}
            </span>
          </div>

          <div className="p-2.5 rounded bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-xs">
                Automatic Submission to Google News &amp; Search Console
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                Default OFF. Turn ON and save to automatically submit every newly published story to Google News, Search Console, IndexNow &amp; XML Sitemaps.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettingsForm((prev) => ({
                  ...prev,
                  autoSeoSubmit: prev.autoSeoSubmit !== true,
                }))
              }
              className={`px-3 py-1.5 rounded font-bold text-xs shrink-0 cursor-pointer transition-colors ${
                settingsForm.autoSeoSubmit === true
                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                  : 'bg-stone-400 hover:bg-stone-500 text-white'
              }`}
            >
              {settingsForm.autoSeoSubmit === true ? 'ON (Active)' : 'OFF (Paused)'}
            </button>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.googleNewsEnabled !== false}
              onChange={(e) =>
                setSettingsForm({
                  ...settingsForm,
                  googleNewsEnabled: e.target.checked,
                })
              }
              className="accent-rose-800"
            />
            <span className="font-semibold">
              Enable Google News Publisher XML Feed &amp; Schema.org NewsArticle Markup
            </span>
          </label>

          <div>
            <label className="font-bold block mb-1">
              Google Search Console Verification Meta Content
            </label>
            <input
              type="text"
              value={settingsForm.gscVerificationTag || ''}
              onChange={(e) =>
                setSettingsForm({
                  ...settingsForm,
                  gscVerificationTag: e.target.value,
                })
              }
              placeholder="google-site-verification token..."
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
            />
          </div>

          <div>
            <label className="font-bold block mb-1">XML Sitemap Endpoint</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`${origin}/sitemap.xml`}
                className="flex-1 px-3 py-2 bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${origin}/sitemap.xml`).catch(() => {});
                  showToast('Sitemap URL copied');
                }}
                className="px-3 py-2 bg-stone-800 text-white font-bold rounded cursor-pointer"
              >
                Copy
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
          >
            Save GSC &amp; Auto-SEO Configuration
          </button>
        </form>

        {/* Manual Submission Tool */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmittingSeo(true);
            try {
              const art = allArticles.find((a) => a.id === manualSeoArticleId);
              const targetUrl =
                manualSeoUrl.trim() ||
                (art ? `${origin}/article/${art.slug}` : `${origin}/sitemap.xml`);
              await fetch('/api/seo/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: targetUrl,
                  target: manualSeoTarget,
                  articleTitle: art?.title,
                }),
              });
              await submitSeoUrl(
                manualSeoTarget,
                targetUrl,
                'manual',
                art?.id,
                art?.title,
              );
              setManualSeoUrl('');
            } finally {
              setSubmittingSeo(false);
            }
          }}
          className="lg:col-span-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5"
        >
          <h2 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center gap-1.5">
            <Send className="w-4 h-4 text-emerald-600" />
            <span>Manual Indexing &amp; Search Engine Submission</span>
          </h2>

          <div>
            <label className="font-bold block mb-1">Submission Channel / Target</label>
            <select
              value={manualSeoTarget}
              onChange={(e) => setManualSeoTarget(e.target.value)}
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            >
              <option value="Google Search Console">Google Search Console (URL Inspection)</option>
              <option value="Google News Publisher">Google News Publisher Center</option>
              <option value="XML Sitemap Ping">XML Sitemap Ping (Google &amp; Bing)</option>
              <option value="IndexNow Instant Indexing">IndexNow (Bing / Yandex / Seznam)</option>
            </select>
          </div>

          <div>
            <label className="font-bold block mb-1">Select Article (Optional)</label>
            <select
              value={manualSeoArticleId}
              onChange={(e) => {
                setManualSeoArticleId(e.target.value);
                const found = allArticles.find((a) => a.id === e.target.value);
                if (found) {
                  setManualSeoUrl(`${origin}/article/${found.slug}`);
                }
              }}
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            >
              <option value="">Entire Portal / Sitemap Index</option>
              {allArticles.slice(0, 30).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title.slice(0, 72)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-bold block mb-1">Exact URL to Submit</label>
            <input
              type="text"
              value={manualSeoUrl}
              onChange={(e) => setManualSeoUrl(e.target.value)}
              placeholder={`${origin}/sitemap.xml`}
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={submittingSeo}
            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submittingSeo ? 'Submitting...' : 'Submit Manually Now'}</span>
          </button>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {['Google News', 'Search Console', 'XML Sitemap'].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => {
                  void submitSeoUrl(
                    ch,
                    `${origin}/sitemap.xml`,
                    'manual',
                    undefined,
                    `Quick Ping: ${ch}`,
                  );
                }}
                className="py-1.5 px-2 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 font-bold text-[11px] cursor-pointer"
              >
                Ping {ch}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* USA Traffic Growth & SEO Plugins Suite */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800 pb-2">
          <div>
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Tier-1 High-CPM (USA · UK · Canada · Australia) SEO &amp; Ad Suite</span>
            </h2>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Built-in Tier-1 country targeting, Active View ad viewability, dynamic social OG cards, and ads.txt monetization readiness.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Tier-1 Search &amp; CPM Readiness
              </span>
              <span className="text-lg font-serif font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {readinessScore}% Ready
              </span>
            </div>
            <div className="w-24 h-2.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-700 via-amber-500 to-emerald-600 transition-all duration-300"
                style={{ width: `${readinessScore}%` }}
              />
            </div>
          </div>
        </div>

        {/* 7 Growth Plugin Switches */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {pluginItems.map((item) => {
            const enabled = Boolean(usaSeoPlugins[item.key]);
            return (
              <div
                key={item.key}
                className={`p-3 rounded border flex items-center justify-between gap-3 transition-colors ${
                  enabled
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                    : 'bg-stone-50 dark:bg-stone-800/40 border-stone-200 dark:border-stone-800'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                      {item.title}
                    </p>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                      {item.points}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
                    {item.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void saveUsaSeoPluginSettings({ [item.key]: !enabled });
                  }}
                  className={`px-3 py-1.5 rounded font-bold text-[11px] shrink-0 cursor-pointer transition-colors ${
                    enabled
                      ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      : 'bg-stone-300 dark:bg-stone-700 text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Live Feed Endpoints & IndexNow Ping */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { label: 'Main XML Sitemap', path: '/sitemap.xml' },
              { label: 'Google News Sitemap (48h)', path: '/news-sitemap.xml' },
              { label: 'RSS 2.0 Aggregator Feed', path: '/rss.xml' },
              { label: 'Programmatic Ads.txt (CPM)', path: '/ads.txt' },
              { label: 'Robots.txt Crawler Rules', path: '/robots.txt' },
            ].map((ep) => {
              const full = `${origin}${ep.path}`;
              return (
                <div
                  key={ep.path}
                  className="p-2.5 rounded bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-stone-500 block">
                      {ep.label}
                    </span>
                    <span className="font-mono text-[11px] text-rose-800 dark:text-rose-400 truncate block">
                      {full}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(full).catch(() => {});
                      showToast(`Copied ${ep.path}`);
                    }}
                    className="p-1.5 rounded bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 cursor-pointer shrink-0"
                    title={`Copy ${ep.label}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 p-3.5 rounded bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900 flex flex-col justify-between gap-2.5">
            <div className="space-y-1">
              <p className="font-bold text-rose-950 dark:text-rose-200 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>IndexNow Instant US Broadcast</span>
              </p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                {usaSeoPlugins.lastIndexNowStatus
                  ? `Last status: ${usaSeoPlugins.lastIndexNowStatus}`
                  : 'Push latest US & global stories immediately to IndexNow crawlers.'}
              </p>
              {usaSeoPlugins.lastIndexNowPingAt && (
                <p className="text-[10px] text-stone-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Last pinged: {formatDate(usaSeoPlugins.lastIndexNowPingAt)}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={pingingIndexNow}
              onClick={async () => {
                setPingingIndexNow(true);
                try {
                  const urls = allArticles
                    .slice(0, 10)
                    .map((a) => `${origin}/article/${encodeURIComponent(a.slug)}`);
                  const res = await triggerIndexNowPing(urls);
                  showToast(res.ok ? `IndexNow pinged: ${res.status}` : res.status);
                } finally {
                  setPingingIndexNow(false);
                }
              }}
              className="w-full py-2 px-3 bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>{pingingIndexNow ? 'Pinging...' : 'Ping US Search Engines (IndexNow)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Submission History */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          SEO &amp; Google News Submission History ({seoSubmissions.length})
        </h3>
        <div className="divide-y divide-stone-200 dark:divide-stone-800">
          {seoSubmissions.length === 0 ? (
            <p className="py-4 text-center text-stone-500">
              No submissions recorded yet. Publish an article with Auto-SEO ON or submit
              manually above.
            </p>
          ) : (
            seoSubmissions.map((sub) => (
              <div key={sub.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                        sub.mode === 'auto'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                      }`}
                    >
                      {sub.mode}
                    </span>
                    <span className="font-bold text-rose-800 dark:text-rose-400">
                      {sub.target}
                    </span>
                    <span className="text-stone-400">{formatDate(sub.submittedAt)}</span>
                  </div>
                  <p className="font-bold text-xs truncate">
                    {sub.articleTitle || sub.url}
                  </p>
                  <p className="text-[10px] font-mono text-stone-500 truncate">{sub.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void deleteSeoSubmission(sub.id);
                  }}
                  className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                  title="Delete Entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
