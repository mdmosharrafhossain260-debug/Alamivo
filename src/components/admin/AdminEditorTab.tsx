import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Globe,
  Loader2,
  RefreshCw,
  Rss,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Video,
  XCircle,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BatchJobStatus, DiscoveredWirePost, useApp } from '../../context/AppContext';
import { Article, PageRoute } from '../../types/news';
import {
  areHeadlinesSimilar,
  findDuplicateArticle,
  findDuplicateImageArticle,
  normalizeSourceUrlKey,
} from '../../utils/dedupe';
import { ExternalNewsSource, isDefaultCoverUrl, uploadMediaFromDevice } from './adminTypes';

export interface EditorDraftState {
  editingArticleId: string | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  categoryId: string;
  authorName: string;
  authorDesignation: string;
  featuredImage: string;
  featuredImageHash?: string;
  videoUrl: string;
  affiliateId: string;
  imageAlt: string;
  imageCaption: string;
  imagePhotographer: string;
  tagsText: string;
  seoTitle: string;
  seoDescription: string;
  artStatus: 'published' | 'draft';
  isBreakingFlag: boolean;
  isFeaturedFlag: boolean;
  isTrendingFlag: boolean;
  isPinnedFlag: boolean;
  addToBreakingTicker: boolean;
}

interface AdminEditorTabProps {
  editorState: EditorDraftState;
  setEditorState: React.Dispatch<React.SetStateAction<EditorDraftState>>;
  resetEditor: () => void;
  topSources: ExternalNewsSource[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onArticleSaved: () => void;
}

function getJobBadgeStyle(status: BatchJobStatus) {
  switch (status) {
    case 'posted':
      return {
        pill: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        label: 'POSTED',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      };
    case 'skipped':
      return {
        pill: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        label: 'SKIPPED',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      };
    case 'failed':
      return {
        pill: 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
        label: 'DROPPED',
        icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
      };
    case 'checking':
    case 'rewriting':
    case 'publishing':
      return {
        pill: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        label: status.toUpperCase(),
        icon: <Loader2 className="w-3.5 h-3.5 text-rose-700 animate-spin shrink-0" />,
      };
    default:
      return {
        pill: 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700',
        label: 'QUEUED',
        icon: <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />,
      };
  }
}

export function AdminEditorTab({
  editorState,
  setEditorState,
  resetEditor,
  topSources,
  onNavigate,
  onArticleSaved,
}: AdminEditorTabProps) {
  const {
    reader,
    staffSession,
    allArticles,
    categories,
    reporters,
    affiliateLinks,
    publishArticle,
    logAuditEvent,
    discoveredWireItems,
    setDiscoveredWireItems,
    batchAutoPostState,
    startBackgroundBatchPost,
    clearBatchLog,
    showToast,
  } = useApp();

  const [discoverUrl, setDiscoverUrl] = useState('');
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    active: boolean;
    mode: 'top20' | 'single' | 'url' | null;
    total: number;
    completed: number;
    activeNames: string[];
    foundTotal: number;
    within30Count: number;
    sourceStates: Record<string, { status: 'queued' | 'scanning' | 'done' | 'error'; count: number }>;
  }>({
    active: false,
    mode: null,
    total: 0,
    completed: 0,
    activeNames: [],
    foundTotal: 0,
    within30Count: 0,
    sourceStates: {},
  });
  const [showOnly30Min, setShowOnly30Min] = useState(true);
  const [selectedDiscoveredIds, setSelectedDiscoveredIds] = useState<string[]>([]);
  const [rewritingItemId, setRewritingItemId] = useState<string | null>(null);

  const [savingArticle, setSavingArticle] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const requestOriginalImageForDraft = async (headlineText: string, categoryName: string) => {
    setGeneratingImage(true);
    try {
      const usedImageUrls = allArticles.map((a) => a.featuredImage).filter(Boolean);
      const res = await fetch('/api/news/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline: headlineText || 'Global Breaking News Briefing',
          categoryName,
          usedImageUrls,
        }),
      });
      const json = (await res.json()) as {
        generatedImageUrl?: string;
        generatedImageHash?: string;
        imageSource?: string;
        error?: string;
      };
      if (!res.ok || !json.generatedImageUrl || isDefaultCoverUrl(json.generatedImageUrl)) {
        showToast(json.error || 'Could not generate original cover image');
        return null;
      }
      setEditorState((p) => ({
        ...p,
        featuredImage: json.generatedImageUrl!,
        featuredImageHash: json.generatedImageHash,
        imageAlt: p.imageAlt || headlineText || p.title,
        imagePhotographer:
          json.imageSource === 'ai' ? 'ALAMIVO Visual Desk' : 'ALAMIVO Editorial Graphics',
      }));
      return {
        url: json.generatedImageUrl,
        hash: json.generatedImageHash,
        photographer:
          json.imageSource === 'ai' ? 'ALAMIVO Visual Desk' : 'ALAMIVO Editorial Graphics',
      };
    } catch {
      showToast('Failed to generate original cover image');
      return null;
    } finally {
      setGeneratingImage(false);
    }
  };

  const visibleDiscovered = useMemo(
    () =>
      showOnly30Min
        ? discoveredWireItems.filter((i) => i.within30Minutes)
        : discoveredWireItems,
    [discoveredWireItems, showOnly30Min],
  );

  const mergeDiscoveredPosts = (incoming: DiscoveredWirePost[]): DiscoveredWirePost[] => {
    const seenUrls = new Set<string>();
    const kept: DiscoveredWirePost[] = [];
    for (const item of [...incoming].sort((a, b) => a.minutesAgo - b.minutesAgo)) {
      const urlKey = normalizeSourceUrlKey(item.link);
      if (urlKey && seenUrls.has(urlKey)) continue;
      const isHeadlineDup = kept.some((existing) => areHeadlinesSimilar(item.title, existing.title));
      if (isHeadlineDup) continue;
      if (urlKey) seenUrls.add(urlKey);
      kept.push(item);
      if (kept.length >= 120) break;
    }
    return kept;
  };

  const handleDiscoverNews = async (opts: {
    url?: string;
    sourceIds?: string[];
    scanAllTop20?: boolean;
  }) => {
    setDiscoverLoading(true);
    setSelectedDiscoveredIds([]);

    if (opts.scanAllTop20 && topSources.length > 0) {
      const initialStates: Record<string, { status: 'queued' | 'scanning' | 'done' | 'error'; count: number }> = {};
      for (const s of topSources) {
        initialStates[s.id] = { status: 'queued', count: 0 };
      }
      setDiscoveredWireItems([]);
      setScanProgress({
        active: true,
        mode: 'top20',
        total: topSources.length,
        completed: 0,
        activeNames: [],
        foundTotal: 0,
        within30Count: 0,
        sourceStates: initialStates,
      });

      let accumulated: DiscoveredWirePost[] = [];
      let completedCount = 0;
      const batchSize = 4;

      try {
        for (let i = 0; i < topSources.length; i += batchSize) {
          const batch = topSources.slice(i, i + batchSize);
          const batchIds = batch.map((b) => b.id);
          const batchNames = batch.map((b) => b.name);

          setScanProgress((prev) => {
            const nextStates = { ...prev.sourceStates };
            for (const id of batchIds) {
              nextStates[id] = { status: 'scanning', count: 0 };
            }
            return {
              ...prev,
              activeNames: batchNames,
              sourceStates: nextStates,
            };
          });

          const batchResults = await Promise.all(
            batch.map(async (src) => {
              try {
                const res = await fetch('/api/news/discover', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ sourceIds: [src.id], windowMinutes: 30 }),
                });
                const json = await res.json();
                if (!res.ok) {
                  return { id: src.id, ok: false, items: [] as DiscoveredWirePost[] };
                }
                const items: DiscoveredWirePost[] = Array.isArray(json.items) ? json.items : [];
                return { id: src.id, ok: true, items };
              } catch {
                return { id: src.id, ok: false, items: [] as DiscoveredWirePost[] };
              }
            }),
          );

          for (const result of batchResults) {
            accumulated = mergeDiscoveredPosts([...accumulated, ...result.items]);
          }
          completedCount += batch.length;
          const within30Total = accumulated.filter((item) => item.within30Minutes).length;
          setDiscoveredWireItems(accumulated);

          setScanProgress((prev) => {
            const nextStates = { ...prev.sourceStates };
            for (const result of batchResults) {
              nextStates[result.id] = {
                status: result.ok ? 'done' : 'error',
                count: result.items.length,
              };
            }
            return {
              ...prev,
              completed: completedCount,
              foundTotal: accumulated.length,
              within30Count: within30Total,
              sourceStates: nextStates,
            };
          });
        }

        const finalWithin30 = accumulated.filter((item) => item.within30Minutes).length;
        showToast(
          `Scanned all ${topSources.length} outlets: fetched ${accumulated.length} posts (${finalWithin30} within last 30 min)`,
        );
      } finally {
        setScanProgress((prev) => ({ ...prev, active: false, activeNames: [] }));
        setDiscoverLoading(false);
      }
      return;
    }

    const singleSource = opts.sourceIds?.length === 1
      ? topSources.find((s) => s.id === opts.sourceIds![0])
      : undefined;

    setScanProgress({
      active: true,
      mode: singleSource ? 'single' : 'url',
      total: 1,
      completed: 0,
      activeNames: [singleSource ? singleSource.name : opts.url || 'Website URL'],
      foundTotal: 0,
      within30Count: 0,
      sourceStates: singleSource ? { [singleSource.id]: { status: 'scanning', count: 0 } } : {},
    });

    try {
      const res = await fetch('/api/news/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...opts, windowMinutes: 30 }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Failed to fetch news from source');
        return;
      }
      const items: DiscoveredWirePost[] = Array.isArray(json.items) ? json.items : [];
      const within30 = Number(json.within30MinCount || items.filter((i) => i.within30Minutes).length);
      setDiscoveredWireItems(items);
      setScanProgress((prev) => ({
        ...prev,
        active: false,
        completed: 1,
        activeNames: [],
        foundTotal: items.length,
        within30Count: within30,
        sourceStates: singleSource
          ? { [singleSource.id]: { status: 'done', count: items.length } }
          : {},
      }));
      showToast(
        `Fetched ${items.length} posts (${within30} published within last 30 min)`,
      );
    } catch {
      showToast('Could not reach external news crawler');
    } finally {
      setScanProgress((prev) => ({ ...prev, active: false, activeNames: [] }));
      setDiscoverLoading(false);
    }
  };

  const handleRewriteAndPublishSingle = async (item: DiscoveredWirePost, loadOnly = false) => {
    setRewritingItemId(item.id);
    try {
      if (!loadOnly) {
        const localDup = findDuplicateArticle(
          { title: item.title, sourceUrl: item.link },
          allArticles,
        );
        if (localDup.isDuplicate) {
          showToast(`Skipped duplicate: ${localDup.reason}`);
          return false;
        }
      }

      const usedImageUrls = allArticles.map((a) => a.featuredImage).filter(Boolean);
      const res = await fetch('/api/news/rewrite-and-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: item.title,
          summary: item.summary,
          sourceUrl: item.link,
          sourceName: item.sourceName,
          categoryName: categories.find((c) => c.id === editorState.categoryId)?.name || 'International',
          generateImage: true,
          usedImageUrls,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.rewritten) {
        showToast(json.error || 'AI rewrite failed');
        return false;
      }

      const rw = json.rewritten as {
        headline: string;
        seoTitle: string;
        seoDescription: string;
        slug: string;
        excerpt: string;
        content: string;
        categoryId: string;
        tags: string[];
      };
      const matchedCat =
        categories.find(
          (c) =>
            c.id.toLowerCase() === (rw.categoryId || '').toLowerCase() ||
            c.name.toLowerCase() === (rw.categoryId || '').toLowerCase(),
        ) || categories[0];
      const coverUrl = String(json.generatedImageUrl || '').trim();
      if (isDefaultCoverUrl(coverUrl)) {
        showToast('Original unique image could not be generated for this story');
        return false;
      }

      if (loadOnly) {
        setEditorState((prev) => ({
          ...prev,
          editingArticleId: null,
          title: rw.headline,
          slug: rw.slug,
          excerpt: rw.excerpt,
          content: rw.content,
          categoryId: matchedCat?.id || prev.categoryId,
          tagsText: (rw.tags || []).join(', '),
          seoTitle: rw.seoTitle,
          seoDescription: rw.seoDescription,
          featuredImage: coverUrl,
          featuredImageHash: json.generatedImageHash ? String(json.generatedImageHash) : undefined,
          imageAlt: rw.headline,
          imageCaption: `${rw.headline} — ALAMIVO Desk`,
          imagePhotographer:
            json.imageSource === 'ai' ? 'ALAMIVO Visual Desk' : 'ALAMIVO Editorial Graphics',
        }));
        showToast(
          json.imageSource === 'ai'
            ? 'Rewritten SEO article & original image loaded into editor'
            : 'Rewritten SEO article & unique editorial image loaded into editor',
        );
        return true;
      }

      const now = new Date().toISOString();
      const newArt: Article = {
        id: `art-wire-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: rw.headline,
        slug: `${(rw.slug || 'story').slice(0, 56)}-${Date.now()}`,
        excerpt: rw.excerpt || rw.content.slice(0, 160),
        content: rw.content,
        categoryId: matchedCat?.id || editorState.categoryId,
        categoryName: matchedCat?.name || 'International',
        authorId: reader?.uid || staffSession?.id || 'admin',
        authorName: editorState.authorName.trim() || 'ALAMIVO Newsroom Wire',
        authorDesignation: editorState.authorDesignation.trim() || 'Global Desk',
        featuredImage: coverUrl,
        sourceUrl: item.link,
        imageHash: json.generatedImageHash ? String(json.generatedImageHash) : undefined,
        imageAlt: rw.headline,
        imageCaption: `${rw.headline} — ALAMIVO`,
        imagePhotographer:
          json.imageSource === 'ai' ? 'ALAMIVO Visual Desk' : 'ALAMIVO Editorial Graphics',
        status: 'published',
        isBreaking: false,
        isFeatured: true,
        isTrending: true,
        isPinned: false,
        viewCount: 1,
        readingTimeMinutes: Math.max(1, Math.ceil(rw.content.split(/\s+/).length / 180)),
        tags: Array.isArray(rw.tags) && rw.tags.length > 0 ? rw.tags : ['ALAMIVO', 'World'],
        seoTitle: rw.seoTitle || `${rw.headline} | ALAMIVO`,
        seoDescription: rw.seoDescription || rw.excerpt,
        publishedAt: now,
        updatedAt: now,
      };
      const pubRes = await publishArticle(newArt, true);
      if (pubRes && !pubRes.ok) {
        return false;
      }
      await logAuditEvent('AI_REWRITE_PUBLISH', newArt.title, `From ${item.sourceName}`);
      return true;
    } catch {
      showToast('Failed to process external article');
      return false;
    } finally {
      setRewritingItemId(null);
    }
  };

  const handleBatchRewriteAndPublish = (postAll = false) => {
    const queue = postAll
      ? visibleDiscovered
      : discoveredWireItems.filter((item) => selectedDiscoveredIds.includes(item.id));
    if (queue.length === 0) {
      showToast(postAll ? 'No discovered posts available' : 'Select at least one discovered post first');
      return;
    }
    startBackgroundBatchPost(queue, {
      fallbackCategoryId: editorState.categoryId,
      authorName: editorState.authorName.trim() || 'ALAMIVO Newsroom Wire',
      authorDesignation: editorState.authorDesignation.trim() || 'Global Desk',
      generateAiImages: true,
    });
    if (!postAll) setSelectedDiscoveredIds([]);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorState.title.trim() || editorState.content.trim().length < 10) {
      showToast('Headline and minimum 10 characters of article body are required');
      return;
    }

    if (!editorState.editingArticleId) {
      const dupStory = findDuplicateArticle(
        {
          title: editorState.title.trim(),
          slug: editorState.slug.trim(),
        },
        allArticles,
      );
      if (dupStory.isDuplicate) {
        showToast(dupStory.reason || 'A story with this headline already exists');
        return;
      }
    }

    setSavingArticle(true);
    try {
      const cat = categories.find((c) => c.id === editorState.categoryId) || categories[0];
      let finalFeaturedImage = editorState.featuredImage.trim();
      let finalImageHash = editorState.featuredImageHash;
      let finalPhotographer = editorState.imagePhotographer.trim();

      if (isDefaultCoverUrl(finalFeaturedImage)) {
        const gen = await requestOriginalImageForDraft(
          editorState.title.trim(),
          cat?.name || 'International',
        );
        if (!gen) {
          showToast('Original generated or uploaded cover image is required (cannot post default image)');
          return;
        }
        finalFeaturedImage = gen.url;
        finalImageHash = gen.hash;
        if (!finalPhotographer || finalPhotographer === 'ALAMIVO Photo Archive') {
          finalPhotographer = gen.photographer;
        }
      }

      const dupImg = findDuplicateImageArticle(
        finalFeaturedImage,
        allArticles,
        editorState.editingArticleId || undefined,
      );
      if (dupImg) {
        showToast(
          `Duplicate cover image blocked: already used in "${dupImg.title.slice(0, 50)}". Generating a fresh unique image or upload another.`,
        );
        return;
      }

      const existing = editorState.editingArticleId
        ? allArticles.find((a) => a.id === editorState.editingArticleId)
        : undefined;
      const now = new Date().toISOString();
      const id = existing ? existing.id : `art-user-${Date.now()}`;
      const generatedSlug =
        editorState.slug.trim() ||
        `${editorState.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60)}-${Date.now()}`;
      const parsedTags = editorState.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      const payload: Article = {
        id,
        title: editorState.title.trim(),
        slug: generatedSlug,
        excerpt: editorState.excerpt.trim() || editorState.content.trim().slice(0, 160),
        content: editorState.content.trim(),
        categoryId: cat?.id || editorState.categoryId,
        categoryName: cat?.name || 'General',
        authorId: reader?.uid || staffSession?.id || 'admin',
        authorName: editorState.authorName.trim() || 'ALAMIVO Desk',
        authorDesignation: editorState.authorDesignation.trim() || undefined,
        featuredImage: finalFeaturedImage,
        imageHash: finalImageHash,
        videoUrl: editorState.videoUrl.trim() || undefined,
        affiliateId: editorState.affiliateId.trim() || undefined,
        imageAlt: editorState.imageAlt.trim() || editorState.title.trim(),
        imageCaption: editorState.imageCaption.trim() || editorState.title.trim(),
        imagePhotographer: finalPhotographer || 'ALAMIVO Visual Desk',
        status: editorState.artStatus,
        isBreaking: editorState.isBreakingFlag,
        isFeatured: editorState.isFeaturedFlag,
        isTrending: editorState.isTrendingFlag,
        isPinned: editorState.isPinnedFlag,
        viewCount: existing ? existing.viewCount : 1,
        readingTimeMinutes: Math.max(1, Math.ceil(editorState.content.split(/\s+/).length / 180)),
        tags: parsedTags.length > 0 ? parsedTags : [cat?.name || 'ALAMIVO', 'News'],
        seoTitle: editorState.seoTitle.trim() || `${editorState.title.trim()} | ALAMIVO`,
        seoDescription:
          editorState.seoDescription.trim() ||
          editorState.excerpt.trim() ||
          editorState.content.trim().slice(0, 155),
        publishedAt: existing?.publishedAt || now,
        updatedAt: now,
      };
      const res = await publishArticle(payload, editorState.addToBreakingTicker);
      if (res && !res.ok) return;
      resetEditor();
      onArticleSaved();
    } finally {
      setSavingArticle(false);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Top Panel: External Website Last-30-Min News Search & Top 20 Global Outlets */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <div>
            <h2 className="font-serif font-bold text-base flex items-center gap-2">
              <Rss className="w-4 h-4 text-rose-800" />
              <span>Global News Wire Search (Last 30 Minutes) &amp; AI SEO Rewrite</span>
            </h2>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Enter any news website URL or pick from the Top 20 international news portals below
              to pull breaking stories and auto-rewrite 100% copyright-free US SEO articles &amp; original unique images.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded border border-emerald-200 dark:border-emerald-800 font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Original Image Auto-Generated per Story</span>
          </span>
        </div>

        {/* URL Search Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={discoverUrl}
              onChange={(e) => setDiscoverUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (discoverUrl.trim()) {
                    void handleDiscoverNews({ url: discoverUrl.trim() });
                  }
                }
              }}
              placeholder="Paste any news website link (e.g. https://www.bbc.com/news or reuters.com)..."
              className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <button
            type="button"
            disabled={discoverLoading || !discoverUrl.trim()}
            onClick={() => {
              void handleDiscoverNews({ url: discoverUrl.trim() });
            }}
            className="px-4 py-2 bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {discoverLoading && scanProgress.mode === 'url' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>
              {discoverLoading && scanProgress.mode === 'url'
                ? 'Scanning Website...'
                : 'Fetch Last 30 Min Posts'}
            </span>
          </button>
          <button
            type="button"
            disabled={discoverLoading}
            onClick={() => {
              void handleDiscoverNews({ scanAllTop20: true });
            }}
            className="px-4 py-2 bg-stone-900 dark:bg-amber-600 hover:opacity-90 disabled:opacity-70 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {discoverLoading && scanProgress.mode === 'top20' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {discoverLoading && scanProgress.mode === 'top20'
                ? `Searching Top 20 (${scanProgress.completed}/${scanProgress.total})...`
                : 'Search All Top 20'}
            </span>
          </button>
        </div>

        {/* Live News Wire Search Progress Panel */}
        {(discoverLoading || (scanProgress.total > 0 && scanProgress.mode === 'top20')) && (
          <div className="p-2.5 rounded bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {discoverLoading ? (
                  <Loader2 className="w-4 h-4 text-rose-700 dark:text-amber-400 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span className="font-serif font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                  {discoverLoading
                    ? scanProgress.mode === 'top20'
                      ? `Live Scanning Top 20 Outlets (${scanProgress.completed}/${scanProgress.total} completed)`
                      : `Fetching latest articles from ${scanProgress.activeNames[0] || 'source'}...`
                    : `Top 20 Scan Finished (${scanProgress.completed}/${scanProgress.total} outlets scanned)`}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums">
                <span className="px-2 py-0.5 rounded bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200">
                  Found: {scanProgress.foundTotal}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  Last 30m: {scanProgress.within30Count}
                </span>
              </div>
            </div>

            {scanProgress.total > 1 && (
              <div className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 via-amber-500 to-emerald-600 transition-all duration-300"
                  style={{
                    width: `${Math.round((scanProgress.completed / Math.max(1, scanProgress.total)) * 100)}%`,
                  }}
                />
              </div>
            )}

            {discoverLoading && scanProgress.activeNames.length > 0 && (
              <p className="text-[11px] text-stone-700 dark:text-stone-300 font-medium">
                Currently checking:{' '}
                <strong className="text-rose-800 dark:text-amber-300">
                  {scanProgress.activeNames.join(', ')}
                </strong>
              </p>
            )}
          </div>
        )}

        {/* Top 20 International News Websites List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Top 20 International News Websites (Click any outlet to fetch posts)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {topSources.map((src) => {
              const st = scanProgress.sourceStates[src.id];
              const isScanning = st?.status === 'scanning';
              const isDone = st?.status === 'done';
              return (
                <button
                  key={src.id}
                  type="button"
                  disabled={discoverLoading}
                  onClick={() => {
                    void handleDiscoverNews({ sourceIds: [src.id] });
                  }}
                  className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                    isScanning
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-400'
                      : isDone && st.count > 0
                        ? 'border-emerald-400 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 hover:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-bold text-[11px] truncate text-stone-900 dark:text-stone-100">
                      {src.name}
                    </p>
                    {isScanning && (
                      <Loader2 className="w-3 h-3 text-amber-600 animate-spin shrink-0" />
                    )}
                    {isDone && (
                      <span
                        className={`text-[9px] font-bold px-1 rounded tabular-nums shrink-0 ${
                          st.count > 0
                            ? 'bg-emerald-700 text-white'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {st.count}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-stone-500 truncate">{src.domain} · {src.region}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Auto-Post Execution Activity & Outcome Log */}
        {(batchAutoPostState.running || batchAutoPostState.jobs.length > 0) && (
          <div className="border-t border-stone-200 dark:border-stone-800 pt-2.5 space-y-2">
            <div className="p-2.5 rounded bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {batchAutoPostState.running ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <h3 className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                    {batchAutoPostState.running
                      ? `Auto-Post Live Progress (${batchAutoPostState.completed}/${batchAutoPostState.total})`
                      : `Auto-Post Run Complete (${batchAutoPostState.completed}/${batchAutoPostState.total})`}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                    Posted: {batchAutoPostState.succeeded}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                    Skipped (Dup): {batchAutoPostState.skipped}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300">
                    Dropped: {batchAutoPostState.failed}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200">
                    Remaining: {Math.max(0, batchAutoPostState.total - batchAutoPostState.completed)}
                  </span>
                  {!batchAutoPostState.running && (
                    <button
                      type="button"
                      onClick={clearBatchLog}
                      className="px-2.5 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear Log</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2 bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 to-emerald-600 transition-all duration-300"
                  style={{
                    width: `${
                      batchAutoPostState.total > 0
                        ? Math.round((batchAutoPostState.completed / batchAutoPostState.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>

              {/* Per-Story Execution Feed */}
              <div className="max-h-72 overflow-y-auto divide-y divide-stone-200 dark:divide-stone-700 border border-stone-200 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                {batchAutoPostState.jobs.map((job, idx) => {
                  const style = getJobBadgeStyle(job.status);
                  return (
                    <div
                      key={`${job.id}-${idx}`}
                      className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <div className="mt-0.5">{style.icon}</div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${style.pill}`}
                            >
                              {style.label}
                            </span>
                            <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400">
                              {job.sourceName}
                            </span>
                          </div>
                          <p className="font-serif font-bold text-xs text-stone-900 dark:text-stone-100 leading-snug wrap-break-word">
                            {job.publishedTitle || job.title}
                          </p>
                          <p className="text-[11px] text-stone-600 dark:text-stone-400">
                            {job.reason}
                          </p>
                        </div>
                      </div>

                      {job.status === 'posted' && job.publishedSlug && (
                        <button
                          type="button"
                          onClick={() => onNavigate('article', job.publishedSlug)}
                          className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>View Story</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Discovered Posts Results */}
        {discoveredWireItems.length > 0 && (
          <div className="border-t border-stone-200 dark:border-stone-800 pt-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm">
                  Found {visibleDiscovered.length} Posts
                </span>
                <button
                  type="button"
                  onClick={() => setShowOnly30Min((prev) => !prev)}
                  className={`px-2.5 py-1 rounded font-bold text-[11px] cursor-pointer ${
                    showOnly30Min
                      ? 'bg-emerald-700 text-white'
                      : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {showOnly30Min ? 'Filter: Last 30 Min Only' : 'Showing All Recent'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedDiscoveredIds.length === visibleDiscovered.length) {
                      setSelectedDiscoveredIds([]);
                    } else {
                      setSelectedDiscoveredIds(visibleDiscovered.map((i) => i.id));
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 font-bold text-[11px] cursor-pointer"
                >
                  {selectedDiscoveredIds.length === visibleDiscovered.length &&
                  visibleDiscovered.length > 0
                    ? 'Deselect All'
                    : 'Select All Visible'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={visibleDiscovered.length === 0 || batchAutoPostState.running}
                  onClick={() => {
                    handleBatchRewriteAndPublish(true);
                  }}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>Post All ({visibleDiscovered.length})</span>
                </button>
                <button
                  type="button"
                  disabled={selectedDiscoveredIds.length === 0 || batchAutoPostState.running}
                  onClick={() => {
                    handleBatchRewriteAndPublish(false);
                  }}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-rose-800 to-amber-600 disabled:opacity-50 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    Rewrite &amp; Post Selected ({selectedDiscoveredIds.length})
                  </span>
                </button>
              </div>
            </div>

            {visibleDiscovered.length === 0 ? (
              <div className="p-4 rounded bg-stone-50 dark:bg-stone-800/50 text-center text-stone-500">
                No posts strictly under 30 minutes from this batch. Click &ldquo;Filter: Last 30 Min Only&rdquo;
                above to view all latest stories fetched.
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded">
                {visibleDiscovered.map((item) => {
                  const checked = selectedDiscoveredIds.includes(item.id);
                  const isBusy = rewritingItemId === item.id;
                  const alreadyPublished = findDuplicateArticle(
                    { title: item.title, sourceUrl: item.link },
                    allArticles,
                  ).isDuplicate;
                  return (
                    <div
                      key={item.id}
                      className="p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-stone-900"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedDiscoveredIds((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((id) => id !== item.id)
                                : [...prev, item.id],
                            );
                          }}
                          className="mt-1 accent-rose-800 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[10px]">
                            <span className="font-bold text-rose-800 dark:text-rose-400">
                              {item.sourceName}
                            </span>
                            <span className="flex items-center gap-1 text-stone-500">
                              <Clock className="w-3 h-3" />
                              <span>{item.minutesAgo} min ago</span>
                            </span>
                            {item.within30Minutes && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                                &lt; 30 min
                              </span>
                            )}
                            {alreadyPublished && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold">
                                Already Posted
                              </span>
                            )}
                          </div>
                          <p className="font-serif font-bold text-sm leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-stone-500 line-clamp-1">
                            {item.summary}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy || batchAutoPostState.running}
                          onClick={() => {
                            void handleRewriteAndPublishSingle(item, true);
                          }}
                          className="px-2.5 py-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 font-bold cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? 'Working...' : 'Load to Editor'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || batchAutoPostState.running}
                          onClick={() => {
                            void handleRewriteAndPublishSingle(item, false);
                          }}
                          className="px-2.5 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" />
                          <span>{isBusy ? 'Posting...' : 'AI Rewrite & Post'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manual / Loaded Article Composer */}
      <form
        onSubmit={handleSaveArticle}
        className="grid grid-cols-1 lg:grid-cols-12 gap-3"
      >
        <div className="lg:col-span-8 space-y-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3">
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-base">
              {editorState.editingArticleId ? 'Edit Existing Article' : 'Compose New Article'}
            </h2>
            {editorState.editingArticleId && (
              <button
                type="button"
                onClick={resetEditor}
                className="text-xs font-bold text-rose-800 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Switch to New Story</span>
              </button>
            )}
          </div>

          <div>
            <label className="font-bold block mb-1">Headline *</label>
            <input
              type="text"
              required
              minLength={3}
              value={editorState.title}
              onChange={(e) => setEditorState((p) => ({ ...p, title: e.target.value }))}
              placeholder="Enter compelling news headline..."
              className="w-full px-3 py-2.5 text-sm font-serif font-bold bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>

          <div>
            <label className="font-bold block mb-1">URL Slug (optional — auto-generated)</label>
            <input
              type="text"
              value={editorState.slug}
              onChange={(e) => setEditorState((p) => ({ ...p, slug: e.target.value }))}
              placeholder="custom-url-slug"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
            />
          </div>

          <div>
            <label className="font-bold block mb-1">Lead Summary / Excerpt</label>
            <textarea
              rows={2}
              value={editorState.excerpt}
              onChange={(e) => setEditorState((p) => ({ ...p, excerpt: e.target.value }))}
              placeholder="Concise two-sentence summary for cards and social shares..."
              className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold">Full Article Body *</label>
              <span className="text-[11px] text-stone-500">
                {editorState.content.trim() ? editorState.content.trim().split(/\s+/).length : 0} words
              </span>
            </div>
            <textarea
              rows={10}
              required
              minLength={10}
              value={editorState.content}
              onChange={(e) => setEditorState((p) => ({ ...p, content: e.target.value }))}
              placeholder="Write full article paragraphs separated by blank lines..."
              className="w-full p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded leading-relaxed"
            />
          </div>

          {/* SEO Optimization Box */}
          <div className="p-3 rounded bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-amber-300">
              <Globe className="w-4 h-4" />
              <span>SEO Meta &amp; Social Ranking Settings</span>
            </div>
            <div>
              <label className="font-bold block mb-1">SEO Title</label>
              <input
                type="text"
                value={editorState.seoTitle}
                onChange={(e) => setEditorState((p) => ({ ...p, seoTitle: e.target.value }))}
                placeholder={editorState.title ? `${editorState.title} | ALAMIVO` : 'Custom SEO headline...'}
                className="w-full px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">SEO Meta Description</label>
              <textarea
                rows={2}
                value={editorState.seoDescription}
                onChange={(e) => setEditorState((p) => ({ ...p, seoDescription: e.target.value }))}
                placeholder="155-character search snippet description..."
                className="w-full p-2.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Keywords / Tags (comma-separated)</label>
              <input
                type="text"
                value={editorState.tagsText}
                onChange={(e) => setEditorState((p) => ({ ...p, tagsText: e.target.value }))}
                className="w-full px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
            <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
              Publishing Controls
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="font-bold block mb-1">Category</label>
                <select
                  value={editorState.categoryId}
                  onChange={(e) => setEditorState((p) => ({ ...p, categoryId: e.target.value }))}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Status</label>
                <select
                  value={editorState.artStatus}
                  onChange={(e) =>
                    setEditorState((p) => ({ ...p, artStatus: e.target.value as 'published' | 'draft' }))
                  }
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            {reporters.length > 0 && (
              <div>
                <label className="font-bold block mb-1">Assign Reporter (Protibedok)</label>
                <select
                  value=""
                  onChange={(e) => {
                    const rep = reporters.find((r) => r.id === e.target.value);
                    if (rep) {
                      setEditorState((p) => ({
                        ...p,
                        authorName: rep.name,
                        authorDesignation: rep.designation,
                      }));
                    }
                  }}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  <option value="">-- Select Registered Reporter --</option>
                  {reporters
                    .filter((r) => r.isActive)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.designation})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="font-bold block mb-1">Reporter / Byline</label>
              <input
                type="text"
                value={editorState.authorName}
                onChange={(e) => setEditorState((p) => ({ ...p, authorName: e.target.value }))}
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Reporter Designation</label>
              <input
                type="text"
                value={editorState.authorDesignation}
                onChange={(e) =>
                  setEditorState((p) => ({ ...p, authorDesignation: e.target.value }))
                }
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>

            <div>
              <label className="font-bold block mb-1">Attach Affiliate Link (Optional)</label>
              <select
                value={editorState.affiliateId}
                onChange={(e) => setEditorState((p) => ({ ...p, affiliateId: e.target.value }))}
                className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              >
                <option value="">None</option>
                {affiliateLinks
                  .filter((a) => a.isActive !== false)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.platform})
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-2 pt-1">
              {[
                { label: 'Mark as Featured Story', key: 'isFeaturedFlag' as const },
                { label: 'Mark as Trending', key: 'isTrendingFlag' as const },
                { label: 'Pin as Lead Story', key: 'isPinnedFlag' as const },
                { label: 'Breaking News Flag', key: 'isBreakingFlag' as const },
                { label: 'Push to News Alert Ticker', key: 'addToBreakingTicker' as const },
              ].map((opt) => (
                <label key={opt.label} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editorState[opt.key])}
                    onChange={(e) =>
                      setEditorState((p) => ({ ...p, [opt.key]: e.target.checked }))
                    }
                    className="accent-rose-800"
                  />
                  <span className="font-semibold">{opt.label}</span>
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingArticle}
              className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingArticle
                  ? 'Saving...'
                  : editorState.editingArticleId
                  ? 'Update Article Live'
                  : 'Publish Article Live'}
              </span>
            </button>
          </div>

          {/* Cover Image & Device Video Attachment */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
            <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
              Original Cover Image &amp; Video Upload
            </h3>
            <div className="relative aspect-16/9 w-full rounded overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center">
              {editorState.featuredImage && !isDefaultCoverUrl(editorState.featuredImage) ? (
                <img
                  src={editorState.featuredImage}
                  alt={editorState.imageAlt || editorState.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-4 text-center space-y-1.5 text-stone-500">
                  <Sparkles className="w-6 h-6 mx-auto text-rose-800 dark:text-rose-400" />
                  <p className="font-semibold text-[11px] text-stone-700 dark:text-stone-300">
                    Original Image Required (Auto-Generated on Publish)
                  </p>
                  <p className="text-[10px]">
                    Click Generate Original Image below or upload a photo from your device. Default images are disabled.
                  </p>
                </div>
              )}
              {editorState.videoUrl && (
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold flex items-center gap-1">
                  <Film className="w-3 h-3 text-rose-400" />
                  <span>Video Attached (Plays on Cover Image inside Article)</span>
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={generatingImage}
              onClick={() => {
                const catName =
                  categories.find((c) => c.id === editorState.categoryId)?.name || 'International';
                void requestOriginalImageForDraft(editorState.title.trim(), catName);
              }}
              className="w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {generatingImage ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {generatingImage ? 'Generating Original Image...' : 'Generate Original Cover Image'}
              </span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="py-2 px-3 rounded bg-rose-900 hover:bg-rose-800 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer text-center">
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImage}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingImage(true);
                    try {
                      const uploaded = await uploadMediaFromDevice(file, 'article', showToast);
                      if (uploaded?.url) {
                        setEditorState((p) => ({
                          ...p,
                          featuredImage: uploaded.url,
                          featuredImageHash: uploaded.fileHash,
                        }));
                        showToast('Unique cover image uploaded from device');
                      }
                    } finally {
                      setUploadingImage(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>

              <label className="py-2 px-3 rounded bg-stone-900 dark:bg-stone-700 hover:opacity-90 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer text-center">
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {uploadingVideo
                    ? 'Uploading...'
                    : editorState.videoUrl
                    ? 'Replace Video'
                    : 'Upload Video'}
                </span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  disabled={uploadingVideo}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingVideo(true);
                    try {
                      const uploaded = await uploadMediaFromDevice(file, 'general', showToast);
                      if (uploaded?.url) {
                        setEditorState((p) => ({ ...p, videoUrl: uploaded.url }));
                        showToast('Video uploaded — plays on cover image inside article');
                      }
                    } finally {
                      setUploadingVideo(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>

            {editorState.videoUrl && (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px]">
                <span className="truncate font-medium text-emerald-800 dark:text-emerald-300">
                  Video linked to Video Gallery &amp; this post
                </span>
                <button
                  type="button"
                  onClick={() => setEditorState((p) => ({ ...p, videoUrl: '' }))}
                  className="text-red-600 font-bold ml-2 shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            <div>
              <label className="font-bold block mb-1">Image Caption</label>
              <input
                type="text"
                value={editorState.imageCaption}
                onChange={(e) => setEditorState((p) => ({ ...p, imageCaption: e.target.value }))}
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Photographer Credit</label>
              <input
                type="text"
                value={editorState.imagePhotographer}
                onChange={(e) =>
                  setEditorState((p) => ({ ...p, imagePhotographer: e.target.value }))
                }
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
