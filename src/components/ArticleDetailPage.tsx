import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Copy,
  Eye,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Newspaper,
  Play,
  Printer,
  Share2,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AdSlot, Article, PageRoute } from '../types/news';
import {
  buildSeoSocialShare,
  formatDate,
  formatNum,
  formatRelativeTime,
} from '../utils/dateAndFormat';
import { normalizeImageKey } from '../utils/dedupe';
import { AdBanner } from './AdBanner';
import { NewsImage } from './NewsImage';

interface ArticleDetailPageProps {
  article: Article;
  relatedArticles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenNewsCardGenerator: (article: Article) => void;
  onOpenAuth: () => void;
}

export function ArticleDetailPage({
  article,
  relatedArticles,
  adSlots,
  onNavigate,
  onOpenNewsCardGenerator,
  onOpenAuth,
}: ArticleDetailPageProps) {
  const {
    articles,
    affiliateLinks,
    settings,
    comments,
    reporters,
    addComment,
    savedIds,
    toggleBookmark,
    incrementView,
    recordAffiliateClick,
    reader,
    showToast,
  } = useApp();

  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [copied, setCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(false);
  const [commentName, setCommentName] = useState(reader?.displayName || '');
  const [commentBody, setCommentBody] = useState('');
  const [commentSuccess, setCommentSuccess] = useState(false);
  const shareRef = useRef<HTMLDivElement | null>(null);

  const isSaved = savedIds.includes(article.id);
  const articleComments = comments.filter(
    (c) => c.articleId === article.id && c.status !== 'pending',
  );

  const seoShare = useMemo(() => buildSeoSocialShare(article), [article]);

  const sidebarData = useMemo(() => {
    const usedIds = new Set<string>([article.id]);
    const usedImgs = new Set<string>();
    const mainImgKey = normalizeImageKey(article.featuredImage);
    if (mainImgKey) usedImgs.add(mainImgKey);

    // Reserve the 6 grid stories shown below the article body so sidebar stories stay unique
    for (const rel of relatedArticles.slice(0, 6)) {
      usedIds.add(rel.id);
      const rk = normalizeImageKey(rel.featuredImage);
      if (rk) usedImgs.add(rk);
    }

    const takeUnique = (pool: Article[], limit: number): Article[] => {
      const picked: Article[] = [];
      for (const item of pool) {
        if (usedIds.has(item.id)) continue;
        const imgKey = normalizeImageKey(item.featuredImage);
        if (imgKey && usedImgs.has(imgKey)) continue;
        usedIds.add(item.id);
        if (imgKey) usedImgs.add(imgKey);
        picked.push(item);
        if (picked.length >= limit) break;
      }
      return picked;
    };

    const readMoreList = takeUnique(
      [...relatedArticles.slice(6), ...articles.filter((a) => a.categoryId === article.categoryId)],
      3,
    );
    const trendingList = takeUnique(
      [...articles].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0)),
      4,
    );

    const matchingAffiliates = affiliateLinks
      .filter((affItem) => {
        if (affItem.isActive === false) return false;
        if (article.affiliateProduct && affItem.id === article.affiliateProduct.id) return false;
        const targets = (affItem.targetCategories || []).map((t) => t.toLowerCase());
        if (targets.length === 0 || targets.includes('all')) return true;
        return (
          targets.includes(article.categoryId.toLowerCase()) ||
          targets.includes(article.categoryName.toLowerCase())
        );
      })
      .slice(0, 1);

    return {
      readMoreList,
      trendingList,
      matchingAffiliates,
    };
  }, [article, relatedArticles, articles, affiliateLinks]);

  // Dynamically update document SEO & OpenGraph tags for clean social link cards
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${seoShare.seoTitle} | ALAMIVO`;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };

    const rawImg = (article.featuredImage || '').trim();
    const isLegacyDefault =
      !rawImg ||
      rawImg.toLowerCase().includes('hero_dhaka_metro_1795069583224') ||
      rawImg.toLowerCase().includes('bangladesh_news_banner_with_river_sunrise');
    const resolvedPath = isLegacyDefault
      ? '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png'
      : rawImg;
    const ogImgAbs = resolvedPath.startsWith('http')
      ? resolvedPath
      : `${window.location.origin}${resolvedPath.startsWith('/') ? '' : '/'}${resolvedPath}`;

    setMeta('meta[name="description"]', seoShare.seoDescription);
    setMeta('meta[property="og:title"]', seoShare.seoTitle);
    setMeta('meta[property="og:description"]', seoShare.seoDescription);
    setMeta('meta[property="og:image"]', ogImgAbs);
    setMeta('meta[name="twitter:title"]', seoShare.seoTitle);
    setMeta('meta[name="twitter:description"]', seoShare.seoDescription);
    setMeta('meta[name="twitter:image"]', ogImgAbs);

    let kwMeta = document.querySelector('meta[name="keywords"]');
    if (!kwMeta) {
      kwMeta = document.createElement('meta');
      kwMeta.setAttribute('name', 'keywords');
      document.head.appendChild(kwMeta);
    }
    kwMeta.setAttribute('content', seoShare.keywords.join(', '));

    return () => {
      document.title = prevTitle;
    };
  }, [seoShare]);

  useEffect(() => {
    if (reader?.displayName && !commentName) {
      setCommentName(reader.displayName);
    }
  }, [reader?.displayName]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
    };
    window.addEventListener('click', onDocClick);
    return () => window.removeEventListener('click', onDocClick);
  }, []);

  useEffect(() => {
    incrementView(article.id);
    setPlayingVideo(false);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSpeaking(false);
    };
  }, [article.id, incrementView]);

  const paragraphs = article.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const encodedUrl = encodeURIComponent(seoShare.url);
  const encodedTitle = encodeURIComponent(seoShare.seoTitle);
  const encodedPost = encodeURIComponent(seoShare.fullPost);
  const encodedHashtags = encodeURIComponent(
    seoShare.hashtags.map((h) => h.replace(/^#/, '')).join(','),
  );

  // Auto-copy full SEO Title + Description + Hashtags + Keywords whenever a social channel is clicked
  const handleSocialShareClick = (platformName: string) => {
    navigator.clipboard?.writeText(seoShare.fullPost).catch(() => {});
    setCopied(true);
    setShareMenuOpen(false);
    showToast(`SEO post copied for ${platformName}! Just paste & post.`);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(seoShare.fullPost).catch(() => {});
    setCopied(true);
    setShareMenuOpen(false);
    showToast('Link & SEO caption copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleListen = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${article.title}. ${article.excerpt}. ${article.content}`);
    utter.lang = 'en-US';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentName.trim() || !commentBody.trim()) return;
    addComment(article.id, article.title, commentName.trim(), commentBody.trim());
    setCommentBody('');
    setCommentSuccess(true);
    setTimeout(() => setCommentSuccess(false), 3500);
  };

  const aff = article.affiliateProduct;

  const socialIconLinks = [
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedPost}`,
      bg: 'bg-[#1877F2] hover:bg-[#166fe5] text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.7v3h2.6v8h3.2z" />
        </svg>
      ),
    },
    {
      name: 'X',
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent(`${seoShare.seoTitle}\n${seoShare.seoDescription}`)}&hashtags=${encodedHashtags}`,
      bg: 'bg-stone-950 hover:bg-black text-white dark:bg-stone-800',
      svg: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      name: 'WhatsApp',
      href: `https://wa.me/?text=${encodedPost}`,
      bg: 'bg-[#25D366] hover:bg-[#1ebe5d] text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.02c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.93-4.36-.14-.19-1.18-1.57-1.18-2.99s.75-2.12 1.01-2.41c.26-.29.58-.36.77-.36h.55c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
        </svg>
      ),
    },
    {
      name: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(`${seoShare.seoTitle}\n\n${seoShare.seoDescription}\n\n${seoShare.hashtags.join(' ')}`)}`,
      bg: 'bg-[#229ED9] hover:bg-[#1c8ec4] text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
        </svg>
      ),
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      bg: 'bg-[#0A66C2] hover:bg-[#0958a8] text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      ),
    },
    {
      name: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
      bg: 'bg-[#FF4500] hover:bg-[#e63e00] text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm5.8 11.4a1.5 1.5 0 0 1-.6 1.2c0 2-2.3 3.6-5.2 3.6s-5.2-1.6-5.2-3.6a1.5 1.5 0 0 1-.6-1.2 1.5 1.5 0 0 1 2.5-1.1 7.2 7.2 0 0 1 3-.8l.6-2.8a.4.4 0 0 1 .5-.3l2 .4a1.1 1.1 0 1 1-.1.8l-1.6-.3-.5 2.3a7.2 7.2 0 0 1 3 .8 1.5 1.5 0 0 1 2.2 1.3zM9.8 13.2a1 1 0 1 0 1 1 1 1 0 0 0-1-1zm4.4 0a1 1 0 1 0 1 1 1 1 0 0 0-1-1zm-4.1 2.8a.3.3 0 0 0-.4.4 3 3 0 0 0 4.6 0 .3.3 0 0 0-.4-.4 2.4 2.4 0 0 1-3.8 0z" />
        </svg>
      ),
    },
    {
      name: 'Threads',
      href: `https://www.threads.net/intent/post?text=${encodedPost}`,
      bg: 'bg-neutral-900 hover:bg-black text-white',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.2 4.5c-4.3 0-7.5 3-7.5 7.5 0 4.6 3.1 7.5 7.7 7.5 2.1 0 3.9-.6 5.2-1.8l-1.1-1.3c-1 .9-2.4 1.4-4 1.4-3.4 0-5.8-2.2-5.8-5.8s2.4-5.8 5.6-5.8c3.3 0 5.1 2 5.1 4.9 0 2.1-1 3.4-2.4 3.4-.8 0-1.3-.5-1.2-1.4l.4-4.1h-1.8l-.1.9c-.6-.6-1.4-1-2.4-1-2 0-3.5 1.6-3.5 3.7 0 2.2 1.4 3.6 3.3 3.6 1.1 0 2-.5 2.5-1.3.4.9 1.3 1.4 2.4 1.4 2.3 0 4-1.9 4-5.1 0-3.9-2.6-6.7-6.5-6.7zm-.4 8.9c-1 0-1.7-.7-1.7-1.9 0-1.2.7-2 1.8-2s1.7.8 1.6 2c-.1 1.2-.7 1.9-1.7 1.9z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-10 space-y-6">
      <AdBanner slotId="AD-SINGLE-TOP" adSlots={adSlots} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Reading Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Headline & Meta Header with Category directly above Headline (no Home > breadcrumb, tight gap) */}
          <header className="space-y-2 border-b border-stone-200 dark:border-stone-800 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('category', article.categoryId)}
                className="text-xs text-rose-800 dark:text-rose-400 font-bold uppercase tracking-wide hover:underline cursor-pointer"
              >
                {article.categoryName}
              </button>
              {article.isBreaking && (
                <span className="inline-flex items-center px-2 py-0.5 bg-rose-700 text-white text-[11px] font-bold rounded-xs">
                  News Alert
                </span>
              )}
            </div>
            <h1 className="w-full wrap-break-word text-2xl sm:text-3xl md:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50 leading-tight">
              {article.title}
            </h1>

            {(() => {
              const matchedReporter = reporters.find(
                (r) =>
                  r.name.trim().toLowerCase() === (article.authorName || '').trim().toLowerCase(),
              );
              const authorRole =
                (article.authorDesignation || '').trim() ||
                matchedReporter?.designation ||
                'Senior Staff Reporter';
              return (
                <div className="flex items-center justify-between gap-4 pt-1 text-xs text-stone-500 dark:text-stone-400 flex-nowrap overflow-x-auto no-scrollbar whitespace-nowrap">
                  <p className="whitespace-nowrap">
                    <span className="font-bold text-stone-800 dark:text-stone-200">
                      {article.authorName} · {authorRole}
                    </span>
                    <span className="mx-1.5 text-stone-300 dark:text-stone-700">|</span>
                    <time dateTime={article.publishedAt}>
                      Published: {formatDate(article.publishedAt, true)}
                    </time>
                    {article.updatedAt && article.updatedAt !== article.publishedAt && (
                      <>
                        <span className="mx-1.5 text-stone-300 dark:text-stone-700">·</span>
                        <time dateTime={article.updatedAt} className="text-stone-400">
                          Updated: {formatDate(article.updatedAt, true)}
                        </time>
                      </>
                    )}
                  </p>
                  <div className="flex items-center gap-3 tabular-nums shrink-0 whitespace-nowrap">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatNum(article.readingTimeMinutes)} min read
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {formatNum(article.viewCount)} views
                    </span>
                  </div>
                </div>
              );
            })()}

            <AdBanner slotId="AD-SINGLE-TITLE" adSlots={adSlots} className="pt-2" />

            {/* Single-Line Action & Minimal Social-Logos-Only Share Toolbar */}
            <div className="flex items-center justify-between gap-1.5 sm:gap-2 pt-2 print:hidden flex-nowrap">
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="relative" ref={shareRef}>
                  <button
                    type="button"
                    onClick={() => setShareMenuOpen((o) => !o)}
                    aria-label="Share story"
                    title="Share"
                    className={`h-8 w-8 flex items-center justify-center rounded border transition-colors cursor-pointer ${
                      shareMenuOpen || copied
                        ? 'bg-rose-900 text-white border-rose-900'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                  </button>

                  {shareMenuOpen && (
                    <div className="absolute left-0 top-full mt-2 z-50 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg shadow-2xl p-2 flex items-center gap-1.5 flex-wrap w-max max-w-[280px] sm:max-w-none">
                      {socialIconLinks.map((platform) => (
                        <a
                          key={platform.name}
                          href={platform.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleSocialShareClick(platform.name)}
                          title={platform.name}
                          aria-label={platform.name}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-xs ${platform.bg}`}
                        >
                          {platform.svg}
                        </a>
                      ))}
                      <a
                        href={`mailto:?subject=${encodedTitle}&body=${encodedPost}`}
                        onClick={() => handleSocialShareClick('Email')}
                        title="Email"
                        aria-label="Email"
                        className="w-8 h-8 rounded-full bg-rose-700 hover:bg-rose-600 text-white flex items-center justify-center transition-transform hover:scale-110 shadow-xs"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        title="Copy Link"
                        aria-label="Copy Link"
                        className="w-8 h-8 rounded-full bg-stone-200 dark:bg-stone-800 hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenNewsCardGenerator(article)}
                  className="h-8 flex items-center gap-1.5 text-xs font-semibold px-2.5 sm:px-3 bg-gradient-to-r from-rose-700 to-amber-600 text-white rounded hover:opacity-95 transition-opacity shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>News Card</span>
                </button>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 text-stone-600 dark:text-stone-300 shrink-0">
                <button
                  type="button"
                  onClick={handleListen}
                  className={`h-8 flex items-center gap-1 px-2 sm:px-2.5 rounded text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    speaking
                      ? 'bg-rose-800 text-white border-rose-900'
                      : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                  title={speaking ? 'Stop' : 'Listen'}
                >
                  {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{speaking ? 'Stop' : 'Listen'}</span>
                </button>

                <div className="h-8 flex items-center border border-stone-200 dark:border-stone-700 rounded overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setFontSize('normal')}
                    className={`h-full px-2 cursor-pointer ${fontSize === 'normal' ? 'bg-stone-200 dark:bg-stone-700 font-bold' : ''}`}
                  >
                    A
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontSize('large')}
                    className={`h-full px-2 text-sm cursor-pointer ${fontSize === 'large' ? 'bg-stone-200 dark:bg-stone-700 font-bold' : ''}`}
                  >
                    A+
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => toggleBookmark(article.id)}
                  className="h-8 w-8 flex items-center justify-center rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  title="Bookmark"
                  aria-label="Bookmark"
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-rose-700 text-rose-700' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8 w-8 flex items-center justify-center rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  title="Print"
                  aria-label="Print"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Featured Cover Photo (and Inline Click-to-Play Video if attached — never displayed separately) */}
          <figure className="space-y-2">
            <div className="w-full aspect-16/9 rounded-xs overflow-hidden relative bg-stone-950">
              {article.videoUrl && playingVideo ? (
                <video
                  controls
                  autoPlay
                  playsInline
                  poster={article.featuredImage}
                  src={article.videoUrl}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <>
                  <NewsImage
                    src={article.featuredImage}
                    alt={article.imageAlt || article.imageCaption || article.title}
                    priority
                    className="w-full h-full object-cover"
                  />
                  {article.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setPlayingVideo(true)}
                      aria-label="Play embedded video"
                      className="absolute inset-0 bg-black/25 hover:bg-black/35 flex items-center justify-center transition-colors cursor-pointer group"
                    >
                      <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-rose-700/95 group-hover:bg-rose-600 text-white flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                        <Play className="w-8 h-8 fill-current ml-1" />
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
            <figcaption className="flex items-center justify-between text-xs text-stone-500 italic px-1">
              <span>{article.imageCaption || article.title}</span>
              <span>Photo: {article.imagePhotographer || 'ALAMIVO Archive'}</span>
            </figcaption>
          </figure>

          {/* Prose Body */}
          <article
            className={`space-y-5 text-stone-800 dark:text-stone-200 font-sans max-w-prose ${
              fontSize === 'large' ? 'text-lg sm:text-xl leading-relaxed' : 'text-base sm:text-lg leading-relaxed'
            }`}
          >
            <p className="article-excerpt first-letter:text-5xl first-letter:font-serif first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-rose-900 dark:first-letter:text-rose-400">
              {article.excerpt}
            </p>

            {paragraphs.length > 0 && (
              <div className="article-takeaways p-3.5 bg-stone-50 dark:bg-stone-900/70 border-l-4 border-rose-800 dark:border-rose-500 rounded-xs space-y-1.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-rose-800 dark:text-rose-400">
                  Key Takeaways · {article.categoryName}
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-stone-700 dark:text-stone-300 list-disc pl-4">
                  <li>{article.excerpt}</li>
                  {paragraphs[0] && (
                    <li className="line-clamp-2">
                      {paragraphs[0].split(/(?<=[.!?])\s+/)[0] || paragraphs[0]}
                    </li>
                  )}
                </ul>
              </div>
            )}

            {paragraphs.map((para, idx) => {
              const colAdSlots = ['AD-10', 'AD-12', 'AD-13', 'AD-14', 'AD-15'];
              return (
                <React.Fragment key={idx}>
                  <p className="leading-relaxed">{para}</p>
                  <AdBanner
                    slotId={colAdSlots[idx % colAdSlots.length]}
                    adSlots={adSlots}
                    className="-mt-1!"
                  />
                  {idx === 1 && (
                  <blockquote className="my-6 py-4 px-5 bg-stone-50 dark:bg-stone-900/60 border-y border-stone-200 dark:border-stone-800 font-serif text-lg sm:text-xl italic text-stone-900 dark:text-stone-100 text-center">
                    &ldquo;Through accurate reporting and responsible policymaking, enduring solutions come within reach.&rdquo;
                  </blockquote>
                )}
                {idx === 1 && aff && (
                  <div className="my-6 p-4 sm:p-5 bg-gradient-to-r from-amber-50/70 via-rose-50/40 to-stone-50 dark:from-amber-950/25 dark:via-rose-950/20 dark:to-stone-900 border border-amber-200 dark:border-amber-900/60 rounded-xs flex flex-col sm:flex-row items-center gap-4 shadow-2xs">
                    {aff.imageUrl && (
                      <div className="w-full sm:w-36 h-24 rounded overflow-hidden shrink-0 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                        <img
                          src={aff.imageUrl}
                          alt={aff.shareTitle || aff.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex-1 space-y-1 text-center sm:text-left min-w-0">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200 font-black uppercase tracking-wider text-[10px]">
                          Sponsored Content
                        </span>
                        <span className="font-bold text-rose-800 dark:text-rose-400">
                          {aff.platform} Partner Offer
                        </span>
                        {aff.badgeText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              {aff.badgeText}
                            </span>
                          </>
                        )}
                      </div>
                      <h4 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 leading-snug">
                        {aff.shareTitle || aff.title}
                      </h4>
                      {aff.shareDescription && (
                        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                          {aff.shareDescription}
                        </p>
                      )}
                      {aff.priceText && (
                        <p className="text-xs font-semibold text-rose-800 dark:text-rose-400 tabular-nums">
                          {aff.priceText}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={aff.productUrl}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => recordAffiliateClick(aff.id)}
                        className="px-4 py-2.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1.5 shrink-0 transition-colors shadow-xs"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{aff.ctaText || 'View Offer'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          const sharePayload = [
                            aff.shareTitle || aff.title,
                            aff.shareDescription || '',
                            aff.productUrl,
                          ]
                            .filter(Boolean)
                            .join('\n');
                          try {
                            await navigator.clipboard.writeText(sharePayload);
                            showToast('Offer link & promo text copied');
                          } catch {
                            showToast('Copy not supported in this browser');
                          }
                        }}
                        title="Copy offer share text & link"
                        aria-label="Copy offer share text and link"
                        className="p-2.5 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:border-rose-700 text-stone-700 dark:text-stone-200 transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
              );
            })}
          </article>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
              <span className="text-xs font-bold text-stone-500 block mb-2">Related Topics:</span>
              <div className="flex flex-wrap gap-2">
                {article.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onNavigate('search', tag)}
                    className="px-2.5 py-1 text-xs bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-900 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* Author Profile & Google News Editorial Verification Box */}
          {(() => {
            const matchedRep = reporters.find(
              (r) =>
                r.name.trim().toLowerCase() === (article.authorName || '').trim().toLowerCase(),
            );
            const roleLabel =
              (article.authorDesignation || '').trim() ||
              matchedRep?.designation ||
              'Senior Staff Reporter';
            const repBio =
              matchedRep?.bio ||
              `${article.authorName || 'ALAMIVO Senior Correspondent'} covers global policy, markets, technology, and breaking international developments under AP Style verification standards.`;
            return (
              <section className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-3">
                <div className="p-4 rounded-xs border border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {matchedRep?.photoUrl ? (
                      <img
                        src={matchedRep.photoUrl}
                        alt={article.authorName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-stone-300 dark:border-stone-700 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-rose-900 text-white flex items-center justify-center font-serif font-bold text-base shrink-0">
                        {(article.authorName || 'A').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100">
                          {article.authorName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                          {roleLabel}
                        </span>
                      </div>
                      <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
                        {repBio}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xs border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Fact-Checking, Reliable Sources &amp; Original Newsroom Analysis</span>
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => onNavigate('editorial-policy')}
                        className="text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Editorial Policy
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('corrections-policy')}
                        className="text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Report a Correction
                      </button>
                    </div>
                  </div>
                  <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
                    This report reflects original ALAMIVO editorial synthesis and multi-source verification reviewed by the Standards Desk.
                    {article.sourceUrl && (
                      <>
                        {' '}Primary wire reference:{' '}
                        <a
                          href={article.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="text-sky-800 dark:text-sky-400 hover:underline font-semibold"
                        >
                          {article.sourceName || 'Verified External Source'}
                        </a>.
                      </>
                    )}
                  </p>
                </div>
              </section>
            );
          })()}

          {/* Related Stories Grid directly below Tags with zero empty gap */}
          {relatedArticles.length > 0 && (
            <section className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-4">
              <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
                More from this section
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {relatedArticles.slice(0, 6).map((rel, idx) => (
                  <article
                    key={`rel-${rel.id}`}
                    onClick={() => onNavigate('article', rel.slug)}
                    className={`${idx >= 3 ? 'lg:hidden ' : ''}group bg-white dark:bg-stone-900/60 border border-stone-200/90 dark:border-stone-800 rounded-xs overflow-hidden flex flex-col justify-between hover:shadow-md hover:border-rose-400 dark:hover:border-rose-800/80 transition-all duration-300 cursor-pointer`}
                  >
                    <div>
                      <div className="relative aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
                        <NewsImage
                          src={rel.featuredImage}
                          alt={rel.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        />
                      </div>
                      <div className="p-3.5 space-y-2">
                        <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-400 block">
                          {rel.categoryName}
                        </span>
                        <h4 className="text-base font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug transition-colors">
                          {rel.title}
                        </h4>
                      </div>
                    </div>
                    <div className="px-3.5 pb-3 pt-2 border-t border-stone-100 dark:border-stone-800/60 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                      <span className="truncate max-w-[120px]">{rel.authorName}</span>
                      <span>{formatRelativeTime(rel.publishedAt)}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <AdBanner slotId="AD-16" adSlots={adSlots} className="-mt-2!" />

          {/* Reader Comments */}
          <section className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-6 print:hidden">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-rose-800" />
                <span>Reader Comments ({formatNum(articleComments.length)})</span>
              </h3>
              {!reader && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-xs text-rose-800 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>

            <form
              onSubmit={handleCommentSubmit}
              className="space-y-3 bg-white dark:bg-stone-900/60 p-4 border border-stone-200 dark:border-stone-800 rounded-xs"
            >
              <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                Write your thoughtful comment
              </h4>
              {commentSuccess && (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs rounded border border-emerald-200">
                  Thank you! Your comment has been saved and published.
                </div>
              )}
              <input
                type="text"
                required
                placeholder="Your Name *"
                value={commentName}
                onChange={(e) => setCommentName(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded focus:outline-none focus:ring-1 focus:ring-rose-800"
              />
              <textarea
                required
                rows={3}
                placeholder="Write a respectful and constructive comment..."
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded focus:outline-none focus:ring-1 focus:ring-rose-800"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
              >
                Post Comment
              </button>
            </form>

            <div className="space-y-3">
              {articleComments.length === 0 ? (
                <p className="text-xs text-stone-500 italic text-center py-4">
                  No comments on this article yet. Be the first to share your thoughts.
                </p>
              ) : (
                articleComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 bg-stone-50 dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-800 dark:text-stone-200">{c.name}</span>
                      <span className="text-[11px] text-stone-400">{formatDate(c.createdAt)}</span>
                    </div>
                    <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      {c.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <AdBanner slotId="AD-17" adSlots={adSlots} className="-mt-2!" />
        </div>

        {/* Continuous Right Sidebar (Stretches full column height so sticky 3-ad 300:250 block rides alongside More from this section & Comments) */}
        <aside className="lg:col-span-4 space-y-4">
          <AdBanner slotId="AD-11" adSlots={adSlots} variant="sidebar" />

          {sidebarData.readMoreList.length > 0 && (
            <div className="bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-3.5 space-y-2.5 shadow-2xs">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <Newspaper className="w-4 h-4 text-rose-800 dark:text-rose-400" />
                  <span>Read More: {article.categoryName}</span>
                </h3>
              </div>
              <div className="divide-y divide-stone-200 dark:divide-stone-800">
                {sidebarData.readMoreList.map((item) => (
                  <article
                    key={`side-more-${item.id}`}
                    onClick={() => onNavigate('article', item.slug)}
                    className="py-2 first:pt-0 last:pb-0 group cursor-pointer flex gap-2.5 items-start"
                  >
                    <div className="w-20 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
                      <NewsImage src={item.featuredImage} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-stone-400 block mt-0.5">
                        {formatRelativeTime(item.publishedAt)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          <AdBanner slotId="AD-22" adSlots={adSlots} variant="sidebar" />

          {sidebarData.trendingList.length > 0 && (
            <div className="bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-3.5 space-y-2.5 shadow-2xs">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-rose-800 dark:text-rose-400" />
                  <span>Trending &amp; Most Read</span>
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  Top
                </span>
              </div>
              <div className="divide-y divide-stone-200 dark:divide-stone-800">
                {sidebarData.trendingList.map((item, idx) => (
                  <article
                    key={`side-trend-${item.id}`}
                    onClick={() => onNavigate('article', item.slug)}
                    className="py-2 first:pt-0 last:pb-0 group cursor-pointer flex gap-2.5 items-start"
                  >
                    <span className="w-6 h-6 rounded-xs bg-stone-100 dark:bg-stone-800 text-rose-900 dark:text-amber-300 font-serif font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                        {item.title}
                      </h4>
                      <div className="flex items-center gap-2 text-[10px] text-stone-400 mt-0.5">
                        <span className="text-rose-800/90 dark:text-rose-400 font-semibold">
                          {item.categoryName}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-0.5">
                          <Eye className="w-3 h-3" />
                          {formatNum(item.viewCount || 0)}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {sidebarData.matchingAffiliates.length > 0 && (
            <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 rounded-xs p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-amber-200/80 dark:border-amber-900/50 pb-1.5">
                <span className="text-[11px] font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Recommended Partner Offer</span>
                </span>
                <span className="text-[9px] uppercase tracking-wider text-stone-500 font-semibold">
                  Sponsored
                </span>
              </div>
              {sidebarData.matchingAffiliates.map((item) => (
                <div
                  key={`side-aff-${item.id}`}
                  className="p-2.5 rounded bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-rose-800 dark:text-rose-400 truncate">
                      {item.platform}
                    </span>
                    {item.priceText && (
                      <span className="font-bold text-stone-900 dark:text-stone-100 shrink-0">
                        {item.priceText}
                      </span>
                    )}
                  </div>
                  <p className="font-serif font-bold text-xs text-stone-900 dark:text-stone-100 leading-snug">
                    {item.title}
                  </p>
                  <a
                    href={item.productUrl}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={() => recordAffiliateClick(item.id)}
                    className="w-full py-1.5 px-2.5 rounded bg-rose-900 hover:bg-rose-800 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>{item.ctaText || 'Explore Offer'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="bg-stone-900 text-stone-100 border border-stone-800 rounded-xs p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-amber-400 font-bold">
              <span>Daily Digital Broadsheet</span>
              <span>{settings.epaperVolume || 'ALAMIVO Print'}</span>
            </div>
            <p className="font-serif font-bold text-xs leading-snug">
              {settings.epaperEdition || 'International Print Edition'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('epaper')}
                className="py-1.5 px-2.5 bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold rounded flex items-center justify-center gap-1 cursor-pointer"
              >
                <Newspaper className="w-3.5 h-3.5" />
                <span>Read E-Paper</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('latest')}
                className="py-1.5 px-2.5 bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-bold rounded flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Latest 100</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {relatedArticles.length > 0 && (
            <div
              aria-label="More from this section sticky sponsor sidebar"
              className="hidden lg:flex lg:flex-col lg:items-center lg:sticky lg:top-16 space-y-3"
            >
              <AdBanner slotId="AD-21" adSlots={adSlots} variant="sidebar" className="mb-0!" />
              <AdBanner slotId="AD-31" adSlots={adSlots} variant="sidebar" className="mb-0!" />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
