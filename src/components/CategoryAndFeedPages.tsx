import { Clock, Filter, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdSlot, Article, BreakingItem, Category, PageRoute } from '../types/news';
import {
  formatAlertRemaining,
  formatNum,
  formatRelativeTime,
  isBreakingItemLive,
} from '../utils/dateAndFormat';
import { areHeadlinesSimilar, normalizeImageKey } from '../utils/dedupe';
import { AdBanner } from './AdBanner';
import { NewsImage } from './NewsImage';

function dedupeFeedList(list: Article[]): Article[] {
  const seenIds = new Set<string>();
  const seenImgs = new Set<string>();
  const kept: Article[] = [];
  for (const item of list) {
    if (seenIds.has(item.id)) continue;
    const imgKey = normalizeImageKey(item.featuredImage);
    if (imgKey && seenImgs.has(imgKey)) continue;
    if (kept.some((k) => areHeadlinesSimilar(item.title, k.title))) continue;
    seenIds.add(item.id);
    if (imgKey) seenImgs.add(imgKey);
    kept.push(item);
  }
  return kept;
}

function ArticleGridCard({
  article,
  onClick,
  showExcerpt = true,
}: {
  article: Article;
  onClick: () => void;
  showExcerpt?: boolean;
}) {
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all duration-200 hover:shadow-sm flex flex-col h-full"
    >
      <div className="relative aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
        <NewsImage
          src={article.featuredImage}
          alt={article.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
        />
      </div>
      <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 mb-1.5">
            <span className="text-rose-800 dark:text-rose-400 font-semibold">
              {article.categoryName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(article.publishedAt)}</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-snug mb-2">
            {article.title}
          </h3>
          {showExcerpt && (
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed mb-3">
              {article.excerpt}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between text-[11px] text-stone-400 pt-2 border-t border-stone-100 dark:border-stone-800/60 tabular-nums">
          <span>{article.authorName}</span>
          <span>{formatNum(article.viewCount)} views</span>
        </div>
      </div>
    </article>
  );
}

export function ArticleRowCard({
  article,
  onClick,
  showExcerpt = true,
}: {
  article: Article;
  onClick: () => void;
  showExcerpt?: boolean;
}) {
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-3 flex gap-3 sm:gap-4 transition-all hover:bg-stone-50/70 dark:hover:bg-stone-800/40"
    >
      <div className="w-28 sm:w-36 md:w-44 shrink-0 aspect-16/10 rounded-xs overflow-hidden bg-stone-100 dark:bg-stone-800">
        <NewsImage
          src={article.featuredImage}
          alt={article.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
        />
      </div>
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-rose-800 dark:text-rose-400 font-semibold">
              {article.categoryName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(article.publishedAt)}</span>
          </div>
          <h3 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-snug mb-1">
            {article.title}
          </h3>
          {showExcerpt && (
            <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 hidden sm:block">
              {article.excerpt}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between text-[11px] text-stone-400 mt-1.5">
          <span>{article.authorName}</span>
          <span className="tabular-nums">{formatNum(article.viewCount)} views</span>
        </div>
      </div>
    </article>
  );
}

export function CategoryPage({
  category,
  initialSubFilter,
  articles,
  adSlots,
  onNavigate,
}: {
  category: Category;
  initialSubFilter?: string;
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const [subFilter, setSubFilter] = useState(initialSubFilter || 'all');

  useEffect(() => {
    setSubFilter(initialSubFilter || 'all');
  }, [category.id, initialSubFilter]);

  const subTokens =
    subFilter === 'all'
      ? []
      : subFilter
          .toLowerCase()
          .split(/[\s&,/]+/)
          .filter((w) => w.length >= 3);

  const filtered =
    subFilter === 'all'
      ? articles
      : articles.filter((a) => {
          const hay = `${a.title} ${a.excerpt} ${a.content} ${a.tags.join(' ')}`.toLowerCase();
          if (hay.includes(subFilter.toLowerCase())) return true;
          return subTokens.some((tok) => hay.includes(tok));
        });

  const displayList = dedupeFeedList(filtered.length > 0 ? filtered : articles);
  const lead = displayList[0];
  const rest = displayList.slice(1);
  const catChunks: Article[][] = [];
  for (let i = 0; i < rest.length; i += 6) catChunks.push(rest.slice(i, i + 6));
  const CAT_ROW_AD_SLOTS = ['AD-CAT-ROW', 'AD-12', 'AD-13', 'AD-03', 'AD-04', 'AD-05'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1.5 pb-8 space-y-4">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b-2 border-stone-200 dark:border-stone-800 pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-rose-800 dark:text-rose-400 block mb-1">
            News Section{subFilter !== 'all' ? ` · ${subFilter}` : ''}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50">
            {category.name}
          </h1>
        </div>
        {category.subCategories && category.subCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubFilter('all')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                subFilter === 'all'
                  ? 'bg-rose-900 text-white'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
              }`}
            >
              All News
            </button>
            {category.subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubFilter(sub.name)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  subFilter === sub.name
                    ? 'bg-rose-900 text-white'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <AdBanner slotId="AD-CAT-TOP" adSlots={adSlots} />

      {lead ? (
        <div className="space-y-6">
          <article
            onClick={() => onNavigate('article', lead.slug)}
            className="group cursor-pointer bg-white dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all duration-200 hover:shadow-md flex flex-col"
          >
            <div className="relative aspect-16/9 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
              <NewsImage
                src={lead.featuredImage}
                alt={lead.title}
                priority
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
              />
            </div>
            <div className="p-4 sm:p-6">
              <div className="flex items-center gap-2 text-xs text-rose-800 dark:text-rose-400 font-semibold mb-2">
                <span>{lead.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-stone-500 font-normal">{formatRelativeTime(lead.publishedAt)}</span>
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-tight mb-2">
                {lead.title}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 line-clamp-3 leading-relaxed">
                {lead.excerpt}
              </p>
            </div>
          </article>

          {catChunks.map((group, idx) => (
            <div key={`cat-chunk-${idx}`} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {group.map((item) => (
                  <ArticleGridCard
                    key={item.id}
                    article={item}
                    onClick={() => onNavigate('article', item.slug)}
                  />
                ))}
              </div>
              <AdBanner
                slotId={CAT_ROW_AD_SLOTS[idx % CAT_ROW_AD_SLOTS.length]}
                adSlots={adSlots}
                className="-mt-1!"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs">
          <p className="text-sm text-stone-500">
            No articles have been published in this section yet.
          </p>
        </div>
      )}
    </div>
  );
}

export function LatestPage({
  articles,
  adSlots,
  onNavigate,
}: {
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const [page, setPage] = useState(1);
  const perPage = 100;

  const sorted = dedupeFeedList(
    [...articles].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    ),
  );
  const lead = sorted[0];
  const headlines = sorted.slice(1, 5);
  const feedPool = sorted.slice(5);
  const totalPages = Math.max(1, Math.ceil(feedPool.length / perPage));
  const curItems = feedPool.slice((page - 1) * perPage, page * perPage);
  const latestChunks: Article[][] = [];
  for (let i = 0; i < curItems.length; i += 8) latestChunks.push(curItems.slice(i, i + 8));
  const LATEST_ROW_AD_SLOTS = [
    'AD-LATEST-ROW',
    'AD-12',
    'AD-13',
    'AD-03',
    'AD-04',
    'AD-05',
    'AD-06',
    'AD-14',
    'AD-15',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-LATEST-TOP" adSlots={adSlots} />

      <div className="border-b border-stone-200 dark:border-stone-800 pb-3 flex items-center justify-between">
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          Latest News
        </h1>
        <span className="text-xs text-stone-500 tabular-nums">
          Total Reports: {formatNum(sorted.length)}
        </span>
      </div>

      {lead && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <div
              onClick={() => onNavigate('article', lead.slug)}
              className="group cursor-pointer bg-white dark:bg-stone-900/50 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden p-4 space-y-3"
            >
              <div className="relative aspect-16/9 rounded-xs overflow-hidden bg-stone-100 dark:bg-stone-800">
                <NewsImage
                  src={lead.featuredImage}
                  alt={lead.title}
                  priority
                  className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                />
                <span className="absolute bottom-2 left-2 bg-black/75 text-white text-[11px] px-2.5 py-0.5 rounded">
                  Published: {formatRelativeTime(lead.publishedAt)}
                </span>
              </div>
              <div>
                <span className="text-xs font-bold text-rose-700 dark:text-rose-400 block mb-1">
                  {lead.categoryName}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                  {lead.title}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 line-clamp-3 mt-2">
                  {lead.excerpt}
                </p>
                <div className="text-[11px] text-stone-400 pt-2 flex items-center gap-3 tabular-nums">
                  <span>{lead.authorName}</span>
                  <span>·</span>
                  <span>{formatNum(lead.readingTimeMinutes)} min read</span>
                  <span>·</span>
                  <span>{formatNum(lead.viewCount)} views</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3 divide-y divide-stone-200 dark:divide-stone-800">
            <h3 className="text-xs font-bold text-stone-500 pb-1">Top Headlines</h3>
            {headlines.map((item) => (
              <div
                key={`side-${item.id}`}
                onClick={() => onNavigate('article', item.slug)}
                className="pt-3 first:pt-0 group cursor-pointer space-y-1.5"
              >
                <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold block">
                  {item.categoryName} · {formatRelativeTime(item.publishedAt)}
                </span>
                <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                  {item.title}
                </h4>
                <p className="text-xs text-stone-500 line-clamp-2">{item.excerpt}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <AdBanner slotId="AD-02" adSlots={adSlots} className="-mt-1!" />

      <div className="space-y-6 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
            Chronological News Feed (Up to 100 Posts / Page)
          </h3>
          <span className="text-xs text-stone-500 tabular-nums">
            Showing {formatNum(curItems.length)} posts on page {formatNum(page)}
          </span>
        </div>
        {latestChunks.map((group, idx) => (
          <div key={`latest-chunk-${page}-${idx}`} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {group.map((item) => (
                <ArticleGridCard
                  key={item.id}
                  article={item}
                  onClick={() => onNavigate('article', item.slug)}
                />
              ))}
            </div>
            <AdBanner
              slotId={LATEST_ROW_AD_SLOTS[idx % LATEST_ROW_AD_SLOTS.length]}
              adSlots={adSlots}
              className="-mt-1!"
            />
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-8 border-t border-stone-200 dark:border-stone-800">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            className="px-3 py-1.5 text-xs bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded disabled:opacity-40 hover:bg-stone-200 cursor-pointer"
          >
            Previous Page
          </button>
          <span className="text-xs text-stone-600 dark:text-stone-400 px-3 tabular-nums">
            Page {formatNum(page)} / {formatNum(totalPages)}
          </span>
          <button
            type="button"
            disabled={page === totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            className="px-3 py-1.5 text-xs bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded disabled:opacity-40 hover:bg-stone-200 cursor-pointer"
          >
            Next Page
          </button>
        </div>
      )}
    </div>
  );
}

export function SearchPage({
  initialQuery = '',
  articles,
  categories,
  adSlots,
  onNavigate,
}: {
  initialQuery?: string;
  articles: Article[];
  categories: Category[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const popularTopics = ['Metro Rail', 'Parliament', 'Cricket', 'Chattogram Port', 'Economy', 'AI', 'Climate'];

  const results = articles.filter((a) => {
    const q = query.toLowerCase().trim();
    const matchesQ =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.excerpt.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q)) ||
      a.authorName.toLowerCase().includes(q) ||
      a.categoryName.toLowerCase().includes(q);
    const matchesCat = catFilter === 'all' || a.categoryId === catFilter;
    return matchesQ && matchesCat;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 mb-4">
          Search News
        </h1>
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-5 h-5 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines, keywords, topics, or reporter names..."
            className="w-full pl-11 pr-10 py-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-3.5 text-stone-400 hover:text-stone-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-stone-500">
          <span className="font-semibold text-stone-700 dark:text-stone-300">Trending Topics:</span>
          {popularTopics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setQuery(topic)}
              className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-900 rounded transition-colors cursor-pointer"
            >
              #{topic}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <span className="text-xs font-semibold text-stone-500 flex items-center gap-1 shrink-0">
          <Filter className="w-3.5 h-3.5" />
          <span>Section:</span>
        </span>
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            catFilter === 'all'
              ? 'bg-rose-900 text-white'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCatFilter(cat.id)}
            className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              catFilter === cat.id
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-stone-500 pb-2">
        <span>
          Results:{' '}
          <strong className="text-stone-800 dark:text-stone-200 tabular-nums">
            {formatNum(results.length)}
          </strong>{' '}
          articles found
        </span>
      </div>

      <div className="space-y-4">
        {results.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs">
            <p className="text-stone-500 text-sm">
              No articles found matching &ldquo;{query}&rdquo;.
            </p>
          </div>
        ) : (
          results.map((item) => (
            <ArticleRowCard
              key={item.id}
              article={item}
              onClick={() => onNavigate('article', item.slug)}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function BreakingPage({
  items,
  adSlots,
  onNavigate,
}: {
  items: BreakingItem[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const liveItems = items.filter((item) => isBreakingItemLive(item, nowMs));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b border-stone-200 dark:border-stone-800 pb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          News Alerts
        </h1>
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
          Live 12-Hour News Bulletin
        </span>
      </div>

      {liveItems.length === 0 ? (
        <div className="p-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs text-center text-sm text-stone-500">
          No active News Alerts in the current 12-hour bulletin window.
        </div>
      ) : (
        <div className="space-y-4">
          {liveItems.map((item) => (
            <div
              key={item.id}
              onClick={() => item.articleSlug && onNavigate('article', item.articleSlug)}
              className="p-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs cursor-pointer hover:border-rose-800 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-rose-800 dark:text-rose-400">News Alert</span>
                <div className="flex items-center gap-3 text-[11px] text-stone-500 font-mono">
                  {item.expiresAt && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-sans font-semibold">
                      <Clock className="w-3 h-3" />
                      {formatAlertRemaining(item, nowMs)}
                    </span>
                  )}
                  {(item.createdAt || item.startTime) && (
                    <span>
                      {new Date(item.createdAt || item.startTime || '').toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
              </div>
              <h2 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
                {item.title}
              </h2>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
