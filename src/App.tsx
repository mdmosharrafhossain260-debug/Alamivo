import {
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  X,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { StickyBottomBanner } from './components/AdBanner';
import { BreakingTicker } from './components/BreakingTicker';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { AppProvider, BatchPostJobItem, useApp } from './context/AppContext';
import { Article, PageRoute } from './types/news';

const ArticleDetailPage = lazy(() =>
  import('./components/ArticleDetailPage').then((m) => ({ default: m.ArticleDetailPage })),
);
const BreakingPage = lazy(() =>
  import('./components/CategoryAndFeedPages').then((m) => ({ default: m.BreakingPage })),
);
const CategoryPage = lazy(() =>
  import('./components/CategoryAndFeedPages').then((m) => ({ default: m.CategoryPage })),
);
const LatestPage = lazy(() =>
  import('./components/CategoryAndFeedPages').then((m) => ({ default: m.LatestPage })),
);
const SearchPage = lazy(() =>
  import('./components/CategoryAndFeedPages').then((m) => ({ default: m.SearchPage })),
);
const EPaperPage = lazy(() =>
  import('./components/EPaperPage').then((m) => ({ default: m.EPaperPage })),
);
const PhotoGalleryPage = lazy(() =>
  import('./components/MediaPages').then((m) => ({ default: m.PhotoGalleryPage })),
);
const VideoPage = lazy(() =>
  import('./components/MediaPages').then((m) => ({ default: m.VideoPage })),
);
const PhotocardModal = lazy(() =>
  import('./components/PhotocardModal').then((m) => ({ default: m.PhotocardModal })),
);
const AccountModal = lazy(() =>
  import('./components/account/AccountModal').then((m) => ({ default: m.AccountModal })),
);
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);
const StaticInfoPage = lazy(() =>
  import('./components/pages/StaticInfoPage').then((m) => ({ default: m.StaticInfoPage })),
);
const EntryAdsOverlay = lazy(() =>
  import('./components/EntryAdsOverlay').then((m) => ({ default: m.EntryAdsOverlay })),
);

function RouteSkeletonFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 animate-pulse space-y-6">
      <div className="h-8 w-56 bg-stone-200 dark:bg-stone-800 rounded" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 h-72 bg-stone-200 dark:bg-stone-800 rounded" />
        <div className="h-72 bg-stone-200 dark:bg-stone-800 rounded" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-44 bg-stone-200 dark:bg-stone-800 rounded" />
        <div className="h-44 bg-stone-200 dark:bg-stone-800 rounded" />
        <div className="h-44 bg-stone-200 dark:bg-stone-800 rounded" />
      </div>
    </div>
  );
}

function getJobBadgeMeta(status: BatchPostJobItem['status']) {
  switch (status) {
    case 'posted':
      return {
        label: 'Posted',
        cls: 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40',
      };
    case 'skipped':
      return {
        label: 'Skipped',
        cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      };
    case 'failed':
      return {
        label: 'Dropped',
        cls: 'bg-red-500/20 text-red-300 border-red-500/40',
      };
    case 'rewriting':
      return {
        label: 'Rewriting',
        cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      };
    case 'publishing':
      return {
        label: 'Publishing',
        cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
      };
    case 'checking':
      return {
        label: 'Checking',
        cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
      };
    default:
      return {
        label: 'Queued',
        cls: 'bg-stone-700 text-stone-300 border-stone-600',
      };
  }
}

function FloatingAutoPostMonitor({
  bottomOffsetClass,
  onNavigate,
}: {
  bottomOffsetClass: string;
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { batchAutoPostState, clearBatchLog } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (!batchAutoPostState.running && batchAutoPostState.jobs.length === 0) {
    return null;
  }

  return (
    <div
      className={`fixed ${bottomOffsetClass} left-4 z-[93] w-[calc(100vw-2rem)] max-w-md bg-stone-950/95 backdrop-blur-md text-white rounded-lg shadow-2xl border border-rose-800/80 overflow-hidden print:hidden`}
    >
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-rose-950/90 border-b border-rose-900/80">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          {batchAutoPostState.running ? (
            <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate">
              {batchAutoPostState.running
                ? `Auto-Posting (${batchAutoPostState.completed}/${batchAutoPostState.total})`
                : `Auto-Post Complete (${batchAutoPostState.succeeded} posted)`}
            </div>
            <div className="text-[11px] text-rose-200/90 leading-snug wrap-break-word">
              {batchAutoPostState.running
                ? batchAutoPostState.currentTitle || 'Processing story...'
                : `${batchAutoPostState.succeeded} posted · ${batchAutoPostState.skipped} skipped · ${batchAutoPostState.failed} dropped`}
            </div>
          </div>
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-rose-200 shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-rose-200 shrink-0" />
          )}
        </button>

        {!batchAutoPostState.running && (
          <button
            type="button"
            onClick={clearBatchLog}
            className="p-1 rounded text-rose-200 hover:text-white hover:bg-rose-900 transition-colors cursor-pointer shrink-0"
            title="Clear auto-post log"
            aria-label="Clear auto-post log"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {expanded && (
        <div className="max-h-72 overflow-y-auto divide-y divide-stone-800/80 p-2 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1.5 text-[11px] text-stone-300">
            <span>
              <strong className="text-emerald-400">{batchAutoPostState.succeeded}</strong> Posted
              {' · '}
              <strong className="text-amber-300">{batchAutoPostState.skipped}</strong> Skipped
              {' · '}
              <strong className="text-red-400">{batchAutoPostState.failed}</strong> Dropped
            </span>
            {!batchAutoPostState.running && (
              <button
                type="button"
                onClick={clearBatchLog}
                className="text-[11px] font-semibold text-rose-300 hover:text-white underline cursor-pointer"
              >
                Clear Log
              </button>
            )}
          </div>

          {batchAutoPostState.jobs.map((job) => {
            const badge = getJobBadgeMeta(job.status);
            return (
              <div key={job.id} className="py-2 px-1.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-stone-100 leading-snug wrap-break-word">
                      {job.publishedTitle || job.title}
                    </p>
                    <p className="text-[10px] text-stone-400">
                      {job.sourceName} · {job.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {job.status === 'posted' && job.publishedSlug && (
                      <button
                        type="button"
                        onClick={() => onNavigate('article', job.publishedSlug)}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-semibold text-stone-200 cursor-pointer"
                        title="Open published story"
                      >
                        View <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PortalShell() {
  const {
    darkMode,
    toggleDarkMode,
    articles,
    categories,
    breakingNews,
    adSlots,
    homepageSections,
    settings,
    isSubscribed,
    route,
    routeParam,
    navigate,
    toastMessage,
    showToast,
  } = useApp();

  const [authOpen, setAuthOpen] = useState(false);
  const [photocardArticle, setPhotocardArticle] = useState<Article | null>(null);
  const [notifBannerOpen, setNotifBannerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    try {
      if (localStorage.getItem('alamivo_notif_dismissed') === 'true') return false;
    } catch {
      // ignore
    }
    return Notification.permission === 'default';
  });

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifBannerOpen(false);
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        try {
          new Notification('ALAMIVO Breaking Alerts Enabled', {
            body: 'You will receive real-time breaking news alerts from ALAMIVO.',
          });
        } catch {
          // ignore
        }
        showToast('Browser news alerts enabled!');
        setNotifBannerOpen(false);
      } else {
        try {
          localStorage.setItem('alamivo_notif_dismissed', 'true');
        } catch {
          // ignore
        }
        setNotifBannerOpen(false);
        showToast('Browser notification request closed');
      }
    } catch {
      setNotifBannerOpen(false);
    }
  };

  const handleDismissNotifBanner = () => {
    try {
      localStorage.setItem('alamivo_notif_dismissed', 'true');
    } catch {
      // ignore
    }
    setNotifBannerOpen(false);
  };

  if (route === 'admin') {
    return (
      <>
        <Suspense fallback={<RouteSkeletonFallback />}>
          <AdminDashboard
            onNavigate={navigate}
            onOpenNewsCardGenerator={(art) => setPhotocardArticle(art)}
          />
        </Suspense>
        <FloatingAutoPostMonitor bottomOffsetClass="bottom-6" onNavigate={navigate} />
        {toastMessage && (
          <div className="fixed bottom-6 right-4 z-[92] bg-stone-900 dark:bg-stone-800 text-white px-3.5 py-2 rounded shadow-xl border border-stone-700 flex items-center gap-2 text-xs font-semibold">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
        {photocardArticle && (
          <Suspense fallback={null}>
            <PhotocardModal
              article={photocardArticle}
              onClose={() => setPhotocardArticle(null)}
            />
          </Suspense>
        )}
      </>
    );
  }

  const renderMain = () => {
    if (route === 'home') {
      return (
        <HomePage
          articles={articles}
          categories={categories}
          adSlots={adSlots}
          sections={homepageSections}
          onNavigate={navigate}
        />
      );
    }

    if (route === 'epaper') {
      return <EPaperPage articles={articles} settings={settings} onNavigate={navigate} />;
    }

    if (route === 'latest') {
      return <LatestPage articles={articles} adSlots={adSlots} onNavigate={navigate} />;
    }

    if (route === 'article') {
      const article =
        articles.find((a) => a.slug === routeParam || a.id === routeParam) || articles[0];
      let related = articles.filter(
        (a) =>
          a.id !== article.id &&
          (a.categoryId === article.categoryId || a.categoryName === article.categoryName),
      );
      if (related.length < 6) {
        const extra = articles.filter(
          (a) => a.id !== article.id && !related.some((r) => r.id === a.id),
        );
        related = [...related, ...extra];
      }
      return (
        <ArticleDetailPage
          article={article}
          relatedArticles={related.slice(0, 16)}
          adSlots={adSlots}
          onNavigate={navigate}
          onOpenNewsCardGenerator={(art) => setPhotocardArticle(art)}
          onOpenAuth={() => setAuthOpen(true)}
        />
      );
    }

    if (route === 'category') {
      const [catKey, subKey] = (routeParam || '').split('::');
      const cat =
        categories.find((c) => c.slug === catKey || c.id === catKey) || categories[0];
      const catArticles = articles.filter(
        (a) => a.categoryId === cat.id || a.categoryName === cat.name,
      );
      return (
        <CategoryPage
          category={cat}
          initialSubFilter={subKey || 'all'}
          articles={catArticles}
          adSlots={adSlots}
          onNavigate={navigate}
        />
      );
    }

    if (route === 'search') {
      return (
        <SearchPage
          initialQuery={routeParam}
          articles={articles}
          categories={categories}
          adSlots={adSlots}
          onNavigate={navigate}
        />
      );
    }

    if (route === 'photo-gallery') {
      return <PhotoGalleryPage articles={articles} adSlots={adSlots} />;
    }

    if (route === 'video') {
      return <VideoPage articles={articles} adSlots={adSlots} onNavigate={navigate} />;
    }

    if (route === 'breaking') {
      return <BreakingPage items={breakingNews} adSlots={adSlots} onNavigate={navigate} />;
    }

    const staticMap: Record<string, string> = {
      about: 'about',
      contact: 'contact',
      'editorial-policy': 'editorial',
      'corrections-policy': 'corrections',
      'privacy-policy': 'privacy',
      terms: 'terms',
      'ad-policy': 'ad-policy',
    };
    return <StaticInfoPage type={staticMap[route] || 'about'} />;
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#FDFBF7] dark:bg-[#0f1115] text-[#1c1917] dark:text-[#f3f4f6] overflow-x-clip">
      <div>
        {notifBannerOpen && route !== 'epaper' && (
          <div className="w-full bg-rose-950 text-white border-b border-rose-800/80 px-3 sm:px-6 py-2 text-xs print:hidden">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-amber-300 shrink-0" />
                <p className="font-sans font-medium truncate sm:whitespace-normal">
                  Enable browser notifications from <strong className="font-bold">ALAMIVO</strong> for instant breaking news alerts.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void handleEnableNotifications();
                  }}
                  className="px-3 py-1 rounded bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Allow
                </button>
                <button
                  type="button"
                  onClick={handleDismissNotifBanner}
                  className="px-2 py-1 rounded text-stone-300 hover:text-white hover:bg-rose-900 transition-colors cursor-pointer"
                  aria-label="Dismiss notification prompt"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
        {route !== 'epaper' && (
          <>
            <Header
              categories={categories}
              activeCategory={route === 'category' ? (routeParam || '').split('::')[0] : route}
              onNavigate={navigate}
              darkMode={darkMode}
              onToggleDarkMode={toggleDarkMode}
              adSlots={adSlots}
              settings={settings}
              onOpenAuth={() => setAuthOpen(true)}
              isSubscribed={isSubscribed}
              onQuickSubscribe={() => {
                window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
              }}
            />
            <BreakingTicker items={breakingNews} articles={articles} onNavigate={navigate} />
          </>
        )}
        <main>
          <Suspense fallback={<RouteSkeletonFallback />}>{renderMain()}</Suspense>
        </main>
      </div>

      {route !== 'epaper' && (
        <>
          <StickyBottomBanner
            adSlots={adSlots}
            onNavigateContact={() => navigate('contact')}
          />
          <Footer
            settings={settings}
            adSlots={adSlots}
            onNavigate={navigate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        </>
      )}

      <FloatingAutoPostMonitor bottomOffsetClass="bottom-16" onNavigate={navigate} />

      {route !== 'epaper' && (
        <Suspense fallback={null}>
          <EntryAdsOverlay />
        </Suspense>
      )}

      {toastMessage && (
        <div className="fixed bottom-16 right-4 z-[92] bg-stone-900 dark:bg-stone-800 text-white px-3.5 py-2 rounded shadow-xl border border-stone-700 flex items-center gap-2 text-xs font-semibold">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {authOpen && (
        <Suspense fallback={null}>
          <AccountModal
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onNavigate={navigate}
          />
        </Suspense>
      )}

      {photocardArticle && (
        <Suspense fallback={null}>
          <PhotocardModal
            article={photocardArticle}
            onClose={() => setPhotocardArticle(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <PortalShell />
    </AppProvider>
  );
}

