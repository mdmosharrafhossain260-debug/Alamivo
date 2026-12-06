import { Edit3, Globe, Image as ImageIcon, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Article, PageRoute } from '../../types/news';
import { formatDate, formatNum } from '../../utils/dateAndFormat';

interface AdminArticlesTabProps {
  onNavigate: (route: PageRoute, param?: string) => void;
  onEditArticle: (art: Article) => void;
  onOpenNewsCardGenerator: (art: Article) => void;
}

function getHostnameLabel(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\./i, '');
    const root = host.split('.')[0] || host;
    return root.charAt(0).toUpperCase() + root.slice(1);
  } catch {
    return '';
  }
}

export function AdminArticlesTab({
  onNavigate,
  onEditArticle,
  onOpenNewsCardGenerator,
}: AdminArticlesTabProps) {
  const { allArticles, categories, publishArticle, deleteArticle } = useApp();

  const [artSearch, setArtSearch] = useState('');
  const [artCatFilter, setArtCatFilter] = useState('all');
  const [artStatusFilter, setArtStatusFilter] = useState<
    'all' | 'published' | 'draft' | 'breaking' | 'featured'
  >('all');
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<string | null>(null);
  const [sourcesMap, setSourcesMap] = useState<
    Record<string, { sourceName: string; sourceUrl?: string }>
  >({});

  useEffect(() => {
    let active = true;
    fetch('/api/news/sources-map')
      .then((r) => (r.ok ? r.json() : {}))
      .then((json: { map?: Record<string, { sourceName: string; sourceUrl?: string }> }) => {
        if (active && json.map) setSourcesMap(json.map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [allArticles.length]);

  const resolveSourceLabel = (art: Article): string => {
    const fromServer = sourcesMap[art.id]?.sourceName || sourcesMap[art.slug]?.sourceName;
    if (fromServer) return fromServer;
    if (art.sourceName && art.sourceName.trim()) return art.sourceName.trim();
    const fromUrl = getHostnameLabel(art.sourceUrl || sourcesMap[art.id]?.sourceUrl);
    if (fromUrl) return fromUrl;
    return 'ALAMIVO Original';
  };

  const filteredArticles = useMemo(() => {
    const q = artSearch.trim().toLowerCase();
    return allArticles.filter((a) => {
      if (artCatFilter !== 'all' && a.categoryId !== artCatFilter) return false;
      if (artStatusFilter === 'published' && a.status === 'draft') return false;
      if (artStatusFilter === 'draft' && a.status !== 'draft') return false;
      if (artStatusFilter === 'breaking' && !a.isBreaking) return false;
      if (artStatusFilter === 'featured' && !a.isFeatured) return false;
      if (q) {
        const srcName = (
          sourcesMap[a.id]?.sourceName ||
          sourcesMap[a.slug]?.sourceName ||
          a.sourceName ||
          getHostnameLabel(a.sourceUrl) ||
          'ALAMIVO Original'
        ).toLowerCase();
        const match =
          a.title.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q) ||
          a.categoryName.toLowerCase().includes(q) ||
          srcName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allArticles, artSearch, artCatFilter, artStatusFilter, sourcesMap]);

  const handleToggleArticleFlag = async (
    art: Article,
    field: 'isBreaking' | 'isFeatured' | 'status',
  ) => {
    const next: Article = {
      ...art,
      isBreaking: field === 'isBreaking' ? !art.isBreaking : art.isBreaking,
      isFeatured: field === 'isFeatured' ? !art.isFeatured : art.isFeatured,
      status:
        field === 'status'
          ? art.status === 'draft'
            ? 'published'
            : 'draft'
          : art.status || 'published',
    };
    await publishArticle(next, false);
  };

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={artSearch}
              onChange={(e) => setArtSearch(e.target.value)}
              placeholder="Filter articles by headline, author, or source website..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <select
            value={artCatFilter}
            onChange={(e) => setArtCatFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={artStatusFilter}
            onChange={(e) =>
              setArtStatusFilter(e.target.value as typeof artStatusFilter)
            }
            className="px-2.5 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="breaking">News Alerts</option>
            <option value="featured">Featured</option>
          </select>
        </div>
        <span className="text-xs text-stone-500 font-semibold tabular-nums">
          {filteredArticles.length} stories
        </span>
      </div>

      <div className="divide-y divide-stone-200 dark:divide-stone-800">
        {filteredArticles.map((art) => {
          const sourceLabel = resolveSourceLabel(art);
          const sourceHref = art.sourceUrl || sourcesMap[art.id]?.sourceUrl || sourcesMap[art.slug]?.sourceUrl;
          return (
          <div
            key={art.id}
            className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <img
                src={art.featuredImage}
                alt={art.title}
                className="w-16 h-11 object-cover rounded-xs border border-stone-200 dark:border-stone-800 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="font-bold text-rose-800 dark:text-rose-400 uppercase">
                    {art.categoryName}
                  </span>
                  <span>·</span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      art.status === 'draft'
                        ? 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {art.status === 'draft' ? 'Draft' : 'Published'}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 font-bold"
                    title={sourceHref || 'Original ALAMIVO reporting'}
                  >
                    <Globe className="w-2.5 h-2.5" />
                    <span>Source: {sourceLabel}</span>
                  </span>
                  {art.isBreaking && (
                    <span className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-bold">
                      Alert
                    </span>
                  )}
                  {art.isFeatured && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold">
                      Featured
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('article', art.slug)}
                  className="block text-left text-sm font-serif font-bold hover:text-rose-800 leading-snug wrap-break-word cursor-pointer"
                >
                  {art.title}
                </button>
                <p className="text-[11px] text-stone-500">
                  {art.authorName} · {formatDate(art.publishedAt)} · {formatNum(art.viewCount)} views · SEO: {art.seoTitle ? 'Auto-Ready' : 'Standard'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  void handleToggleArticleFlag(art, 'isBreaking');
                }}
                className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                  art.isBreaking
                    ? 'bg-red-600 text-white border-red-700'
                    : 'border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                }`}
                title="Toggle News Alert"
              >
                Alert
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleToggleArticleFlag(art, 'status');
                }}
                className="px-2 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold cursor-pointer"
              >
                {art.status === 'draft' ? 'Publish' : 'Set Draft'}
              </button>
              <button
                type="button"
                onClick={() => onEditArticle(art)}
                className="px-2.5 py-1 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenNewsCardGenerator(art)}
                className="px-2.5 py-1 rounded bg-gradient-to-r from-rose-700 to-amber-600 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <ImageIcon className="w-3 h-3" />
                <span>Card</span>
              </button>
              {confirmDeleteArtId === art.id ? (
                <button
                  type="button"
                  onClick={() => {
                    void deleteArticle(art.id);
                    setConfirmDeleteArtId(null);
                  }}
                  className="px-2.5 py-1 rounded bg-red-700 text-white font-bold cursor-pointer"
                >
                  Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteArtId(art.id)}
                  className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  title="Delete Article"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
