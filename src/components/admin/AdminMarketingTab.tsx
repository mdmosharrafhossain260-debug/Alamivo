import {
  BarChart3,
  Check,
  Copy,
  DollarSign,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Share2,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { MarketingCampaign, PageRoute } from '../../types/news';

const CAMPAIGNS_STORAGE_KEY = 'alamivo_marketing_campaigns';

interface TrafficChannelCard {
  id: string;
  name: string;
  cost: string;
  regionFocus: string;
  cpmTier: string;
  bestFor: string;
  submitUrl: string;
  feedHint: string;
  steps: string;
}

const ORGANIC_CHANNELS: TrafficChannelCard[] = [
  {
    id: 'google-news',
    name: 'Google News & Discover',
    cost: 'Free ($0)',
    regionFocus: 'US · UK · CA · AU',
    cpmTier: 'Tier-1 High CPM',
    bestFor: 'Breaking news, large 1200px hero photos, Key Takeaways',
    submitUrl: 'https://publishercenter.google.com/',
    feedHint: '/news-sitemap.xml',
    steps: 'Verify domain in Search Console and submit /news-sitemap.xml + /rss.xml in Google Publisher Center.',
  },
  {
    id: 'msn-start',
    name: 'Microsoft Start / MSN Hub',
    cost: 'Free ($0)',
    regionFocus: 'USA · Canada Desktop',
    cpmTier: 'Very High Desktop RPM',
    bestFor: 'Finance, Tech, World Politics, Lifestyle',
    submitUrl: 'https://www.msn.com/en-us/msnpartnerhub',
    feedHint: '/rss.xml',
    steps: 'Apply as a publisher on MSN Partner Hub and connect your live /rss.xml syndication feed.',
  },
  {
    id: 'flipboard',
    name: 'Flipboard Publisher',
    cost: 'Free ($0)',
    regionFocus: 'US · UK Mobile',
    cpmTier: 'High Tier-1 RPM',
    bestFor: 'Curated tech, business, world explainers',
    submitUrl: 'https://about.flipboard.com/publishers/',
    feedHint: '/feed.json',
    steps: 'Claim your RSS/JSON Feed and auto-curate category magazines targeting US & UK readers.',
  },
  {
    id: 'apple-news',
    name: 'Apple News Format',
    cost: 'Free ($0)',
    regionFocus: 'US · UK · CA · AU iOS',
    cpmTier: 'Premium iOS CPM',
    bestFor: 'High-income iPhone/iPad readers',
    submitUrl: 'https://www.icloud.com/newspublisher/',
    feedHint: '/rss.xml',
    steps: 'Enroll domain in News Publisher using /rss.xml; monetize via your own direct ads or Apple News.',
  },
  {
    id: 'smartnews',
    name: 'SmartNews & NewsBreak',
    cost: 'Free ($0)',
    regionFocus: 'USA Local & National',
    cpmTier: 'Strong US Mobile RPM',
    bestFor: 'Fast US trending headlines & metro stories',
    submitUrl: 'https://www.smartnews.com/en/publishers/',
    feedHint: '/rss.xml',
    steps: 'Submit your /rss.xml endpoint to SmartNews & NewsBreak creator portals for instant US app distribution.',
  },
  {
    id: 'pinterest',
    name: 'Pinterest Rich Pins',
    cost: 'Free / $3+ Boost',
    regionFocus: 'USA · Canada · UK',
    cpmTier: 'High Consumer CPM',
    bestFor: 'Long-tail evergreen guides, lifestyle, markets, deals',
    submitUrl: 'https://www.pinterest.com/business/hub/',
    feedHint: '/rss.xml',
    steps: 'Connect /rss.xml Auto-Publish in Pinterest Business so every new ALAMIVO story auto-pins with 16:9 visuals.',
  },
  {
    id: 'reddit',
    name: 'Reddit Niche Subreddits',
    cost: 'Free / $0.10 CPC',
    regionFocus: 'US (48%) · UK · CA',
    cpmTier: 'High Tech & Finance RPM',
    bestFor: 'r/news, r/worldnews, r/technology, r/economics, r/stocks',
    submitUrl: 'https://ads.reddit.com/',
    feedHint: '/article/',
    steps: 'Share concise factual takeaways (avoid spam) with source links in high-traffic English subreddits.',
  },
  {
    id: 'quora-linkedin',
    name: 'Quora Spaces & LinkedIn',
    cost: 'Free ($0)',
    regionFocus: 'US · UK · CA B2B',
    cpmTier: 'Highest B2B Finance CPM',
    bestFor: 'Economy, AI, Geopolitics, Business Markets',
    submitUrl: 'https://www.linkedin.com/campaignmanager',
    feedHint: '/article/',
    steps: 'Post a 3-bullet executive summary on LinkedIn & Quora Spaces linking back to the full ALAMIVO brief.',
  },
];

interface PaidPreset {
  id: string;
  label: string;
  cpcMin: number;
  cpcMax: number;
  notes: string;
}

const PAID_PRESETS: PaidPreset[] = [
  {
    id: 'native',
    label: 'Native Ads (Taboola / Outbrain / MGID)',
    cpcMin: 0.04,
    cpcMax: 0.09,
    notes: 'Lowest US/UK/CA click cost ($0.04-$0.09); ideal for arbitrage with high-RPM AdSense.',
  },
  {
    id: 'pinterest-ads',
    label: 'Pinterest Traffic Ads (US / UK / CA)',
    cpcMin: 0.08,
    cpcMax: 0.16,
    notes: 'Strong evergreen compounding traffic; pins keep earning free clicks after campaign stops.',
  },
  {
    id: 'meta-boost',
    label: 'Meta / Instagram News Boost',
    cpcMin: 0.07,
    cpcMax: 0.15,
    notes: 'Filter strictly to United States, UK, Canada, Australia desktop & mobile feeds.',
  },
  {
    id: 'reddit-ads',
    label: 'Reddit Promoted Posts (Subreddit Targeting)',
    cpcMin: 0.1,
    cpcMax: 0.22,
    notes: 'Hyper-targeted to r/finance, r/technology, r/worldnews with high reader dwell time.',
  },
  {
    id: 'x-ads',
    label: 'X (Twitter) Breaking News Boost',
    cpcMin: 0.12,
    cpcMax: 0.26,
    notes: 'Fastest real-time amplification for breaking US/global headlines.',
  },
];

const SUBREDDIT_MAP: Record<string, string> = {
  business: 'r/economics, r/stocks, r/business, r/investing',
  tech: 'r/technology, r/artificial, r/gadgets, r/futurology',
  world: 'r/worldnews, r/geopolitics, r/news',
  politics: 'r/politics, r/neutralnews, r/uspolitics',
  sports: 'r/sports, r/nba, r/nfl, r/soccer',
  entertainment: 'r/movies, r/television, r/entertainment',
  lifestyle: 'r/lifestyle, r/travel, r/personalfinance',
  opinion: 'r/TrueReddit, r/Foodforthought, r/economics',
};

export function AdminMarketingTab({
  onNavigate,
}: {
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { allArticles, triggerIndexNowPing, showToast } = useApp();
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://alamivo.com';

  const publishedArticles = useMemo(
    () =>
      allArticles
        .filter((a) => a.status === 'published')
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
    [allArticles],
  );

  // Saved Campaigns state
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>(() => {
    try {
      const raw = localStorage.getItem(CAMPAIGNS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [
      {
        id: 'camp_seed_gnews',
        name: 'Google News & Discover Feed Sync',
        channel: 'Google News / Sitemap',
        targetUrl: `${origin}/news-sitemap.xml`,
        utmUrl: `${origin}/news-sitemap.xml?utm_source=google_news&utm_medium=organic`,
        dailyBudgetUsd: 0,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'camp_seed_reddit',
        name: 'US Tech & Business Reddit Outreach',
        channel: 'Reddit Communities',
        targetUrl: `${origin}/latest`,
        utmUrl: `${origin}/latest?utm_source=reddit&utm_medium=social_organic`,
        dailyBudgetUsd: 0,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(campaigns));
    } catch {
      // ignore
    }
  }, [campaigns]);

  // Low-cost ROI estimator state
  const [selectedPresetId, setSelectedPresetId] = useState<string>('native');
  const [dailyBudget, setDailyBudget] = useState<number>(5);
  const [estimatedRpm, setEstimatedRpm] = useState<number>(18);

  const activePreset = useMemo(
    () => PAID_PRESETS.find((p) => p.id === selectedPresetId) || PAID_PRESETS[0],
    [selectedPresetId],
  );

  const roiStats = useMemo(() => {
    const avgCpc = (activePreset.cpcMin + activePreset.cpcMax) / 2;
    const monthlySpend = dailyBudget * 30;
    const estMonthlyClicks = Math.round(monthlySpend / avgCpc);
    const estPageviews = Math.round(estMonthlyClicks * 1.85);
    const estAdRevenue = (estPageviews / 1000) * estimatedRpm;
    return {
      avgCpc,
      monthlySpend,
      estMonthlyClicks,
      estPageviews,
      estAdRevenue,
      netEstimate: estAdRevenue - monthlySpend,
    };
  }, [activePreset, dailyBudget, estimatedRpm]);

  // UTM + Viral Promoter state
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    () => publishedArticles[0]?.id || '',
  );
  const [utmSource, setUtmSource] = useState('reddit');
  const [utmMedium, setUtmMedium] = useState('social');
  const [utmCampaign, setUtmCampaign] = useState('us_uk_ca_growth');
  const [campaignBudget, setCampaignBudget] = useState('0');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pingLoading, setPingLoading] = useState(false);

  useEffect(() => {
    if (!selectedArticleId && publishedArticles[0]) {
      setSelectedArticleId(publishedArticles[0].id);
    }
  }, [publishedArticles, selectedArticleId]);

  const targetArticle = useMemo(
    () => publishedArticles.find((a) => a.id === selectedArticleId) || publishedArticles[0],
    [publishedArticles, selectedArticleId],
  );

  const trackedUrl = useMemo(() => {
    const base = targetArticle
      ? `${origin}/article/${encodeURIComponent(targetArticle.slug || targetArticle.id)}`
      : origin;
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }, [origin, targetArticle, utmSource, utmMedium, utmCampaign]);

  const socialSnippets = useMemo(() => {
    if (!targetArticle) {
      return {
        reddit: '',
        xPost: '',
        linkedin: '',
        pinterest: '',
        subreddits: 'r/news, r/worldnews, r/economics',
      };
    }
    const hashtags = (targetArticle.tags || [targetArticle.categoryName, 'BreakingNews', 'USA'])
      .slice(0, 4)
      .map((t) => `#${t.replace(/[^a-zA-Z0-9]/g, '')}`)
      .filter((t) => t.length > 1)
      .join(' ');
    const catSlug = (targetArticle.categoryId || 'world').toLowerCase();
    const subreddits = SUBREDDIT_MAP[catSlug] || 'r/news, r/worldnews, r/GlobalMarkets';

    return {
      reddit: `${targetArticle.title}\n\nSummary: ${targetArticle.excerpt}\n\nFull coverage: ${trackedUrl}`,
      xPost: `🚨 ${targetArticle.title}\n\n${targetArticle.excerpt.slice(0, 140)}...\n\nRead more 👉 ${trackedUrl}\n\n${hashtags}`,
      linkedin: `${targetArticle.title}\n\nKey Briefing (${targetArticle.categoryName}):\n• ${targetArticle.excerpt}\n\nRead the full report on ALAMIVO: ${trackedUrl}\n\n${hashtags} #USNews #GlobalMarkets`,
      pinterest: `${targetArticle.title} | ${targetArticle.excerpt.slice(0, 180)} — Read full US/Global briefing at ${trackedUrl}`,
      subreddits,
    };
  }, [targetArticle, trackedUrl]);

  const copyText = (key: string, text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(`${label} copied`);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleSaveCampaign = () => {
    if (!targetArticle) return;
    const baseUrl = `${origin}/article/${encodeURIComponent(targetArticle.slug || targetArticle.id)}`;
    const item: MarketingCampaign = {
      id: `camp_${Date.now()}`,
      name: `${targetArticle.title.slice(0, 42)} (${utmSource || 'organic'})`,
      channel: utmSource || 'organic',
      targetUrl: baseUrl,
      utmUrl: trackedUrl,
      dailyBudgetUsd: Math.max(0, Number(campaignBudget) || 0),
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    setCampaigns((prev) => [item, ...prev]);
    showToast('Marketing campaign tracked');
  };

  const handlePingNow = async () => {
    setPingLoading(true);
    try {
      const urls = targetArticle
        ? [`${origin}/article/${encodeURIComponent(targetArticle.slug || targetArticle.id)}`]
        : [`${origin}/`, `${origin}/latest`];
      await triggerIndexNowPing(urls);
    } finally {
      setPingLoading(false);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Compact Top Summary & Live Feeds Bar */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-rose-700" />
              <span>USA / UK / Canada Traffic Growth &amp; Low-Cost Marketing Hub</span>
            </h2>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Free high-RPM syndication feeds, zero-cost organic distribution portals, and budget-friendly boost calculators.
            </p>
          </div>
          <button
            type="button"
            disabled={pingLoading}
            onClick={() => void handlePingNow()}
            className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${pingLoading ? 'animate-spin' : ''}`} />
            <span>{pingLoading ? 'Pinging IndexNow & Sitemaps...' : 'Ping Search Engines Now'}</span>
          </button>
        </div>

        {/* Instant Copy Endpoints */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { id: 'news-sitemap', label: 'Google News Sitemap', path: '/news-sitemap.xml' },
            { id: 'rss', label: 'US Syndication RSS Feed', path: '/rss.xml' },
            { id: 'jsonfeed', label: 'JSON Feed 1.1 (Flipboard)', path: '/feed.json' },
            { id: 'robots', label: 'Robots & AI Crawlers', path: '/robots.txt' },
          ].map((ep) => {
            const fullUrl = `${origin}${ep.path}`;
            return (
              <div
                key={ep.id}
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[10px] text-stone-800 dark:text-stone-200 truncate">
                    {ep.label}
                  </p>
                  <p className="font-mono text-[10px] text-stone-500 truncate">{ep.path}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(ep.id, fullUrl, ep.label)}
                  className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded text-[10px] font-bold hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === ep.id ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zero-Cost & Low-Cost Traffic Distribution Channels */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-sky-700" />
            <span>High-CPM Traffic Channels (USA · UK · Canada · Australia)</span>
          </h3>
          <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded">
            8 Active Playbooks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
          {ORGANIC_CHANNELS.map((ch) => (
            <div
              key={ch.id}
              className="p-2.5 rounded border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/60 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="font-bold text-stone-900 dark:text-stone-100 leading-snug">
                    {ch.name}
                  </p>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                    {ch.cost}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 font-semibold">
                    {ch.regionFocus}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold">
                    {ch.cpmTier}
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-snug">
                  <strong className="text-stone-800 dark:text-stone-200">Best for:</strong> {ch.bestFor}
                </p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-snug">
                  {ch.steps}
                </p>
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => copyText(`feed_${ch.id}`, `${origin}${ch.feedHint}`, `${ch.name} feed`)}
                  className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded text-[10px] font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 cursor-pointer flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>{ch.feedHint}</span>
                </button>
                <a
                  href={ch.submitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 bg-rose-900 hover:bg-rose-800 text-white rounded text-[10px] font-bold flex items-center gap-1"
                >
                  <span>Open Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Two-Column Row: Low-Cost ROI Calculator + 1-Click Article UTM & Viral Copy Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Low-Cost Paid Boost Estimator */}
        <div className="xl:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
          <h3 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <DollarSign className="w-4 h-4 text-emerald-700" />
            <span>Low-Budget Paid Boost ROI Estimator ($2–$50/day)</span>
          </h3>

          <div className="space-y-2">
            <div>
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                Traffic Platform (Target: USA, UK, Canada, Australia)
              </label>
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-semibold"
              >
                {PAID_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} (${p.cpcMin.toFixed(2)}–${p.cpcMax.toFixed(2)} CPC)
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
                {activePreset.notes}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                  Daily Budget (USD)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={dailyBudget}
                  onChange={(e) => setDailyBudget(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                  Target Site RPM (US/UK/CA $)
                </label>
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={estimatedRpm}
                  onChange={(e) => setEstimatedRpm(Math.max(2, Number(e.target.value) || 10))}
                  className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
              <div className="p-2 rounded bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="text-[10px] text-stone-500">Monthly Spend</p>
                <p className="font-bold text-sm text-stone-900 dark:text-stone-100 tabular-nums">
                  ${roiStats.monthlySpend}
                </p>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="text-[10px] text-stone-500">Est. US/UK Clicks</p>
                <p className="font-bold text-sm text-sky-700 dark:text-sky-400 tabular-nums">
                  {roiStats.estMonthlyClicks.toLocaleString()}
                </p>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="text-[10px] text-stone-500">Est. Pageviews</p>
                <p className="font-bold text-sm text-stone-900 dark:text-stone-100 tabular-nums">
                  {roiStats.estPageviews.toLocaleString()}
                </p>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
                <p className="text-[10px] text-stone-500">Est. Ad Revenue</p>
                <p
                  className={`font-bold text-sm tabular-nums ${
                    roiStats.netEstimate >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  ${roiStats.estAdRevenue.toFixed(0)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 1-Click Article UTM Builder & Viral Snippet Generator */}
        <div className="xl:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <Rocket className="w-4 h-4 text-rose-700" />
              <span>1-Click Article Promoter, UTM Builder &amp; Social Copy</span>
            </h3>
            {targetArticle && (
              <button
                type="button"
                onClick={() => onNavigate('article', targetArticle.slug || targetArticle.id)}
                className="text-[10px] font-bold text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Preview Story →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <div className="md:col-span-12">
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-1">
                Select Story to Promote
              </label>
              <select
                value={targetArticle?.id || ''}
                onChange={(e) => setSelectedArticleId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-semibold"
              >
                {publishedArticles.slice(0, 40).map((art) => (
                  <option key={art.id} value={art.id}>
                    [{art.categoryName}] {art.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-0.5">
                UTM Source
              </label>
              <input
                type="text"
                value={utmSource}
                onChange={(e) => setUtmSource(e.target.value)}
                placeholder="reddit / pinterest / x"
                className="w-full px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-0.5">
                UTM Medium
              </label>
              <input
                type="text"
                value={utmMedium}
                onChange={(e) => setUtmMedium(e.target.value)}
                placeholder="social / cpc"
                className="w-full px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-0.5">
                Campaign Tag
              </label>
              <input
                type="text"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                placeholder="us_growth"
                className="w-full px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-stone-600 dark:text-stone-400 mb-0.5">
                Budget ($)
              </label>
              <input
                type="number"
                min={0}
                value={campaignBudget}
                onChange={(e) => setCampaignBudget(e.target.value)}
                className="w-full px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded p-2">
            <Link2 className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <span className="font-mono text-[10px] text-stone-700 dark:text-stone-300 truncate flex-1">
              {trackedUrl}
            </span>
            <button
              type="button"
              onClick={() => copyText('utm_url', trackedUrl, 'Tracked UTM URL')}
              className="px-2 py-1 bg-stone-900 dark:bg-stone-700 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              <span>Copy UTM Link</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCampaign}
              className="px-2 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Track Campaign</span>
            </button>
          </div>

          {/* Copy Snippets & Direct Post Buttons */}
          {targetArticle && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => copyText('snip_reddit', socialSnippets.reddit, 'Reddit post')}
                className="px-2 py-1.5 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 border border-orange-200 dark:border-orange-900 rounded text-orange-900 dark:text-orange-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                title={`Best subreddits: ${socialSnippets.subreddits}`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Copy Reddit ({socialSnippets.subreddits.split(',')[0]})</span>
              </button>
              <button
                type="button"
                onClick={() => copyText('snip_x', socialSnippets.xPost, 'X / Threads post')}
                className="px-2 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 border border-stone-200 dark:border-stone-700 rounded font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Share2 className="w-3 h-3" />
                <span>Copy X / Threads</span>
              </button>
              <button
                type="button"
                onClick={() => copyText('snip_li', socialSnippets.linkedin, 'LinkedIn brief')}
                className="px-2 py-1.5 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 border border-sky-200 dark:border-sky-900 rounded text-sky-900 dark:text-sky-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>Copy LinkedIn B2B</span>
              </button>
              <button
                type="button"
                onClick={() => copyText('snip_pin', socialSnippets.pinterest, 'Pinterest Pin')}
                className="px-2 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 border border-rose-200 dark:border-rose-900 rounded text-rose-900 dark:text-rose-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <BarChart3 className="w-3 h-3" />
                <span>Copy Pinterest Pin</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tracked Campaigns Log */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100">
            Active &amp; Saved Traffic Campaigns ({campaigns.length})
          </h3>
          <span className="text-[10px] text-stone-500">Stored locally in Admin CMS</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 text-[10px] uppercase text-stone-500">
                <th className="py-1.5 pr-2">Campaign</th>
                <th className="py-1.5 px-2">Channel</th>
                <th className="py-1.5 px-2">Daily Budget</th>
                <th className="py-1.5 px-2">Status</th>
                <th className="py-1.5 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-stone-100 dark:border-stone-800/70 hover:bg-stone-50 dark:hover:bg-stone-800/40"
                >
                  <td className="py-1.5 pr-2 font-semibold text-stone-900 dark:text-stone-100 max-w-xs truncate">
                    {c.name}
                  </td>
                  <td className="py-1.5 px-2 text-stone-600 dark:text-stone-300">{c.channel}</td>
                  <td className="py-1.5 px-2 font-mono">
                    {c.dailyBudgetUsd > 0 ? `$${c.dailyBudgetUsd}/day` : 'Free'}
                  </td>
                  <td className="py-1.5 px-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCampaigns((prev) =>
                          prev.map((item) =>
                            item.id === c.id
                              ? {
                                  ...item,
                                  status: item.status === 'active' ? 'paused' : 'active',
                                }
                              : item,
                          ),
                        )
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        c.status === 'active'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {c.status.toUpperCase()}
                    </button>
                  </td>
                  <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => copyText(`camp_${c.id}`, c.utmUrl || c.targetUrl, 'Campaign link')}
                      className="px-1.5 py-0.5 bg-stone-100 dark:bg-stone-800 rounded text-[10px] mr-1 cursor-pointer"
                      title="Copy target URL"
                    >
                      Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setCampaigns((prev) => prev.filter((item) => item.id !== c.id))}
                      className="p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer inline-flex align-middle"
                      title="Delete campaign"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
