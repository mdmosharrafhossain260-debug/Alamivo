import {
  Activity,
  BarChart3,
  Edit3,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  MessageSquare,
  Monitor,
  Search,
  Smartphone,
  Tablet,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Article } from '../../types/news';
import { formatNum, formatRelativeTime, isBreakingItemLive } from '../../utils/dateAndFormat';
import { AdminTab } from './adminTypes';

interface AdminOverviewTabProps {
  setActiveTab: (tab: AdminTab) => void;
  onEditArticle: (art: Article) => void;
  onOpenNewsCardGenerator: (art: Article) => void;
}

export function AdminOverviewTab({
  setActiveTab,
  onEditArticle,
  onOpenNewsCardGenerator,
}: AdminOverviewTabProps) {
  const {
    allArticles,
    categories,
    breakingNews,
    adSlots,
    comments,
    analytics,
    toggleBreakingItem,
  } = useApp();

  const [countrySearch, setCountrySearch] = useState('');

  const totalViews = useMemo(
    () => allArticles.reduce((sum, a) => sum + (a.viewCount || 0), 0),
    [allArticles],
  );
  const activeBreakingCount = useMemo(
    () => breakingNews.filter((b) => isBreakingItemLive(b)).length,
    [breakingNews],
  );
  const enabledAdsCount = useMemo(
    () => adSlots.filter((a) => a.isEnabled).length,
    [adSlots],
  );
  const topReadArticles = useMemo(
    () => [...allArticles].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0)).slice(0, 6),
    [allArticles],
  );

  const rawDeviceTotal = useMemo(
    () =>
      (analytics.devices.desktop || 0) +
      (analytics.devices.mobile || 0) +
      (analytics.devices.tablet || 0),
    [analytics.devices],
  );
  const deviceTotal = Math.max(1, rawDeviceTotal);

  const rawSourceTotal = useMemo(
    () =>
      (analytics.sources.googleSearch || 0) +
      (analytics.sources.direct || 0) +
      (analytics.sources.googleNews || 0) +
      (analytics.sources.social || 0) +
      (analytics.sources.other || 0),
    [analytics.sources],
  );
  const sourceTotal = Math.max(1, rawSourceTotal);

  const countryList = useMemo(
    () =>
      Object.values(analytics.countries || {}).sort(
        (a, b) => (b.count || 0) - (a.count || 0),
      ),
    [analytics.countries],
  );

  const rawCountryTotal = useMemo(
    () => countryList.reduce((sum, c) => sum + (c.count || 0), 0),
    [countryList],
  );
  const countryTotal = Math.max(1, rawCountryTotal);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countryList;
    return countryList.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [countryList, countrySearch]);

  const categoryCoverage = useMemo(() => {
    return categories.map((cat) => {
      const catArts = allArticles.filter(
        (a) => a.categoryId === cat.id || a.categoryName === cat.name,
      );
      const published = catArts.filter((a) => a.status !== 'draft').length;
      const drafts = catArts.filter((a) => a.status === 'draft').length;
      const breaking = catArts.filter((a) => a.isBreaking).length;
      const videos = catArts.filter((a) => Boolean(a.videoUrl)).length;
      const views = catArts.reduce((s, a) => s + (a.viewCount || 0), 0);
      return {
        id: cat.id,
        name: cat.name,
        color: cat.color || '#881337',
        total: catArts.length,
        published,
        drafts,
        breaking,
        videos,
        views,
        viewShare: totalViews > 0 ? Math.round((views / totalViews) * 1000) / 10 : 0,
      };
    });
  }, [categories, allArticles, totalViews]);

  const p = analytics.periods;
  const todayStat = p?.today || { views: 0, adImpressions: 0, adClicks: 0 };
  const weekStat = p?.week || { views: 0, adImpressions: 0, adClicks: 0 };
  const monthStat = p?.month || { views: 0, adImpressions: 0, adClicks: 0 };
  const yearStat = p?.year || { views: 0, adImpressions: 0, adClicks: 0 };
  const totalAllViews = Math.max(totalViews, yearStat.views);
  const totalAllImp = Math.max(analytics.adImpressions || 0, yearStat.adImpressions);
  const totalAllClicks = Math.max(analytics.adClicks || 0, yearStat.adClicks);

  const timeframes = [
    { key: 'total', label: 'Total', sub: 'All time', views: totalAllViews, imp: totalAllImp, clicks: totalAllClicks, highlight: true },
    { key: 'today', label: 'Today', sub: '24 hours', views: todayStat.views, imp: todayStat.adImpressions, clicks: todayStat.adClicks, highlight: false },
    { key: 'week', label: 'This Week', sub: 'Current week', views: weekStat.views, imp: weekStat.adImpressions, clicks: weekStat.adClicks, highlight: false },
    { key: 'month', label: 'This Month', sub: 'Current month', views: monthStat.views, imp: monthStat.adImpressions, clicks: monthStat.adClicks, highlight: false },
    { key: 'year', label: 'This Year', sub: 'Current year', views: yearStat.views, imp: yearStat.adImpressions, clicks: yearStat.adClicks, highlight: false },
  ];

  const fmtCtr = (clicks: number, imp: number) =>
    imp > 0 ? `${((clicks / imp) * 100).toFixed(2)}%` : '0.00%';

  return (
    <div className="space-y-2.5">
      {/* Top Single-Line Device-Based Reader Strip */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs px-3 py-2 overflow-x-auto">
        <div className="flex items-center justify-between gap-4 min-w-max">
          <div className="flex items-center gap-2 shrink-0">
            <Monitor className="w-4 h-4 text-rose-800 shrink-0" />
            <h2 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 whitespace-nowrap">
              Device-Based Reader
            </h2>
          </div>

          <div className="flex items-center gap-5">
            {[
              {
                label: 'Mobile Devices',
                count: analytics.devices.mobile || 0,
                icon: <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
                dotClass: 'bg-emerald-600',
              },
              {
                label: 'Desktop & Laptop',
                count: analytics.devices.desktop || 0,
                icon: <Monitor className="w-3.5 h-3.5 text-rose-700 shrink-0" />,
                dotClass: 'bg-rose-700',
              },
              {
                label: 'Tablet Readers',
                count: analytics.devices.tablet || 0,
                icon: <Tablet className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
                dotClass: 'bg-amber-600',
              },
            ].map((dev) => {
              const pct = Math.round((dev.count / deviceTotal) * 1000) / 10;
              return (
                <div
                  key={dev.label}
                  className="flex items-center gap-2 text-xs whitespace-nowrap border-l border-stone-200 dark:border-stone-800 pl-4 first:border-l-0 first:pl-0"
                >
                  {dev.icon}
                  <span className="font-semibold text-stone-700 dark:text-stone-300">
                    {dev.label}:
                  </span>
                  <span className="font-bold tabular-nums text-stone-900 dark:text-stone-100">
                    {formatNum(dev.count)}
                  </span>
                  <span className="text-[11px] font-semibold text-stone-500 tabular-nums">
                    ({pct}%)
                  </span>
                  <span className="hidden xl:inline-block w-14 h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                    <span
                      className={`block h-full ${dev.dotClass} rounded-full`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </span>
                </div>
              );
            })}
          </div>

          <span className="text-[11px] font-bold text-stone-500 tabular-nums whitespace-nowrap shrink-0 border-l border-stone-200 dark:border-stone-800 pl-4">
            {formatNum(rawDeviceTotal)} total sessions
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
          {
            label: 'Total Articles',
            value: formatNum(allArticles.length),
            icon: <FileText className="w-3.5 h-3.5 text-rose-700" />,
            tab: 'articles' as AdminTab,
          },
          {
            label: 'Total Views',
            value: formatNum(totalViews),
            icon: <BarChart3 className="w-3.5 h-3.5 text-amber-600" />,
            tab: 'articles' as AdminTab,
          },
          {
            label: 'News Alerts',
            value: `${activeBreakingCount}/${breakingNews.length}`,
            icon: <Zap className="w-3.5 h-3.5 text-red-600" />,
            tab: 'breaking' as AdminTab,
          },
          {
            label: 'Categories',
            value: formatNum(categories.length),
            icon: <FolderTree className="w-3.5 h-3.5 text-emerald-600" />,
            tab: 'categories' as AdminTab,
          },
          {
            label: 'Active Ad Slots',
            value: `${enabledAdsCount}/${adSlots.length}`,
            icon: <Megaphone className="w-3.5 h-3.5 text-blue-600" />,
            tab: 'ads' as AdminTab,
          },
          {
            label: 'Comments',
            value: formatNum(comments.length),
            icon: <MessageSquare className="w-3.5 h-3.5 text-purple-600" />,
            tab: 'comments' as AdminTab,
          },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => setActiveTab(kpi.tab)}
            className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-2.5 text-left hover:border-rose-700 transition-colors cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                {kpi.label}
              </span>
              {kpi.icon}
            </div>
            <p className="text-xl font-bold font-serif tabular-nums leading-tight">{kpi.value}</p>
          </button>
        ))}
      </div>

      {/* Total Views · Ad Impressions and Clicks (Total / Today / This Week / This Month / This Year) */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <div>
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-600" />
              <span>Total views · Ad impressions and clicks</span>
            </h2>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Timeframe breakdown across Total, Today, This Week, This Month, and This Year · {enabledAdsCount} active ad slots
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('ads')}
            className="text-xs font-bold text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
          >
            Manage Ad Slots →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/70">
                <th className="py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Metric
                </th>
                {timeframes.map((tf) => (
                  <th
                    key={tf.key}
                    className={`py-2.5 px-3 text-right ${
                      tf.highlight
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-300'
                        : 'text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    <span className="block text-[11px] font-bold uppercase tracking-wider">
                      {tf.label}
                    </span>
                    <span className="block text-[10px] font-normal text-stone-400">
                      {tf.sub}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              <tr className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                <td className="py-1.5 px-2.5 font-bold text-stone-800 dark:text-stone-200">
                  Story Views
                </td>
                {timeframes.map((tf) => (
                  <td
                    key={tf.key}
                    className={`py-1.5 px-2.5 text-right font-serif font-bold text-xs tabular-nums ${
                      tf.highlight ? 'bg-rose-50/40 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300' : ''
                    }`}
                  >
                    {formatNum(tf.views)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                <td className="py-1.5 px-2.5 font-bold text-stone-800 dark:text-stone-200">
                  Ad Impressions
                </td>
                {timeframes.map((tf) => (
                  <td
                    key={tf.key}
                    className={`py-1.5 px-2.5 text-right font-serif font-bold text-xs tabular-nums ${
                      tf.highlight ? 'bg-rose-50/40 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300' : ''
                    }`}
                  >
                    {formatNum(tf.imp)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                <td className="py-1.5 px-2.5 font-bold text-stone-800 dark:text-stone-200">
                  Ad Clicks
                </td>
                {timeframes.map((tf) => (
                  <td
                    key={tf.key}
                    className={`py-1.5 px-2.5 text-right font-serif font-bold text-xs tabular-nums ${
                      tf.highlight ? 'bg-rose-50/40 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300' : ''
                    }`}
                  >
                    {formatNum(tf.clicks)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                <td className="py-1.5 px-2.5 font-bold text-stone-800 dark:text-stone-200">
                  Click-Through Rate (CTR)
                </td>
                {timeframes.map((tf) => (
                  <td
                    key={tf.key}
                    className={`py-1.5 px-2.5 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400 ${
                      tf.highlight ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''
                    }`}
                  >
                    {fmtCtr(tf.clicks, tf.imp)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Traffic Sources & Story Coverage Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              <span>Where visitors are coming from — full details</span>
            </h2>
            <span className="text-[11px] font-semibold text-stone-500 tabular-nums">
              {formatNum(rawSourceTotal)} referrals
            </span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800 text-xs">
            {[
              {
                channel: 'Google Organic Search',
                detail: 'google.com & international search queries',
                count: analytics.sources.googleSearch,
                color: 'bg-blue-600',
              },
              {
                channel: 'Direct & Bookmarks',
                detail: 'Direct alamivo.com visits & typed URLs',
                count: analytics.sources.direct,
                color: 'bg-stone-700',
              },
              {
                channel: 'Google News & Discover',
                detail: 'news.google.com, Discover cards & Top Stories',
                count: analytics.sources.googleNews,
                color: 'bg-rose-700',
              },
              {
                channel: 'Social Media Networks',
                detail: 'Facebook, X, LinkedIn, WhatsApp & Telegram',
                count: analytics.sources.social,
                color: 'bg-emerald-600',
              },
              {
                channel: 'Other Partner Referrals',
                detail: 'Email newsletters, syndication & external links',
                count: analytics.sources.other,
                color: 'bg-amber-600',
              },
            ].map((src) => {
              const pct = Math.round(((src.count || 0) / sourceTotal) * 1000) / 10;
              return (
                <div key={src.channel} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${src.color}`} />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{src.channel}</p>
                      <p className="text-[11px] text-stone-500 truncate">{src.detail}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-bold">{formatNum(src.count || 0)}</p>
                    <p className="text-[10px] text-stone-400">{pct}%</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>Detailed coverage of all news stories</span>
            </h2>
            <span className="text-[11px] font-semibold text-stone-500 tabular-nums">
              {categories.length} sections
            </span>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-stone-50 dark:bg-stone-800 text-[10px] uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2 text-right">Stories</th>
                  <th className="py-2 px-2 text-right">Published</th>
                  <th className="py-2 px-2 text-right">Alerts</th>
                  <th className="py-2 px-2 text-right">Videos</th>
                  <th className="py-2 px-2 text-right">Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                {categoryCoverage.map((row) => (
                  <tr key={row.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                    <td className="py-2 px-2 font-semibold flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate max-w-[130px]">{row.name}</span>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums font-bold">{row.total}</td>
                    <td className="py-2 px-2 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                      {row.published}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-red-600">
                      {row.breaking}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-blue-600">
                      {row.videos}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums font-semibold">
                      {formatNum(row.views)}{' '}
                      <span className="text-[10px] text-stone-400">({row.viewShare}%)</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Country-Wise Visitors Breakdown */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <div>
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-800" />
              <span>Country-Wise Visitors</span>
            </h2>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Real-time readership distribution across {countryList.length} countries (
              {formatNum(rawCountryTotal)} total tracked visits)
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder="Filter by country or ISO code..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
        </div>

        {countryList.length === 0 ? (
          <p className="text-xs text-stone-500 py-4 text-center">
            No visitor country sessions recorded yet. Real geographic data will appear as readers visit.
          </p>
        ) : filteredCountries.length === 0 ? (
          <p className="text-xs text-stone-500 py-4 text-center">
            No matching countries found.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {filteredCountries.map((country, idx) => {
              const pct = Math.round(((country.count || 0) / countryTotal) * 1000) / 10;
              return (
                <div
                  key={country.code}
                  className="p-2 rounded border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-rose-900 text-white font-mono font-bold text-[10px] shrink-0">
                        {country.code}
                      </span>
                      <span className="font-bold truncate text-stone-900 dark:text-stone-100">
                        {country.name}
                      </span>
                    </div>
                    <span className="tabular-nums font-bold shrink-0">
                      {formatNum(country.count || 0)}{' '}
                      <span className="text-stone-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-rose-800'
                          : idx === 1
                          ? 'bg-emerald-600'
                          : idx === 2
                          ? 'bg-amber-600'
                          : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-base">Top Read &amp; Recent Stories</h2>
            <button
              type="button"
              onClick={() => setActiveTab('articles')}
              className="text-xs font-bold text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {topReadArticles.map((art) => (
              <div key={art.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400 uppercase">
                    {art.categoryName}
                  </span>
                  <p className="text-xs sm:text-sm font-serif font-bold leading-snug wrap-break-word">
                    {art.title}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {art.authorName} · {formatNum(art.viewCount)} views
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditArticle(art)}
                    className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-xs cursor-pointer"
                    title="Edit"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewsCardGenerator(art)}
                    className="p-1.5 rounded bg-rose-900 text-white text-xs cursor-pointer"
                    title="News Card"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-2.5">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-1.5">
              <h2 className="font-serif font-bold text-base flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Active News Alerts</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('breaking')}
                className="text-xs font-bold text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="space-y-2">
              {breakingNews.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium leading-snug wrap-break-word">{b.title}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void toggleBreakingItem(b.id);
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 cursor-pointer ${
                      b.isActive ? 'bg-emerald-700 text-white' : 'bg-stone-300 text-stone-800'
                    }`}
                  >
                    {b.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-1.5">
              <h2 className="font-serif font-bold text-base">Recent Reader Comments</h2>
              <button
                type="button"
                onClick={() => setActiveTab('comments')}
                className="text-xs font-bold text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Moderate
              </button>
            </div>
            <div className="space-y-2">
              {comments.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{c.name}</span>
                    <span className="text-[10px] text-stone-400">
                      {formatRelativeTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-stone-600 dark:text-stone-300 line-clamp-2">{c.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
