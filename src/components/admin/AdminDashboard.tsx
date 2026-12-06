import {
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  History,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Newspaper,
  PenSquare,
  Plus,
  Settings,
  Sparkles,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Article, PageRoute, SiteSettings } from '../../types/news';
import { isBreakingItemLive, STAFF_ROLE_META } from '../../utils/dateAndFormat';
import { AlamivoLogo } from '../AlamivoLogo';
import { GoogleGIcon } from '../account/GoogleGIcon';
import { AdminAdsTab } from './AdminAdsTab';
import { AdminAffiliatesTab } from './AdminAffiliatesTab';
import { AdminArticlesTab } from './AdminArticlesTab';
import { AdminAuditTab, AdminSettingsTab } from './AdminAuditSettingsTabs';
import { AdminBreakingTab } from './AdminBreakingTab';
import { AdminCategoriesTab } from './AdminCategoriesTab';
import { AdminCommentsTab } from './AdminCommentsTab';
import { AdminEditorTab, EditorDraftState } from './AdminEditorTab';
import { AdminEpaperTab, AdminMediaTab, AdminPhotocardTab } from './AdminMediaTabs';
import { AdminMarketingTab } from './AdminMarketingTab';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminReportersTab } from './AdminReportersTab';
import { AdminSectionsTab } from './AdminSectionsTab';
import { AdminSeoTab } from './AdminSeoTab';
import { AdminTab, ALL_ADMIN_TABS, ExternalNewsSource } from './adminTypes';

export function AdminDashboard({
  onNavigate,
  onOpenNewsCardGenerator,
}: {
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenNewsCardGenerator: (article: Article) => void;
}) {
  const {
    isAdmin,
    canAccessWorkspace,
    staffSession,
    staffAuthLoading,
    loginStaff,
    logoutStaff,
    reader,
    authLoading,
    signInWithGoogle,
    logoutReader,
    allArticles,
    categories,
    breakingNews,
    adSlots,
    homepageSections,
    settings,
    comments,
    reporters,
    affiliateLinks,
    auditLogs,
    showToast,
  } = useApp();

  const allowedTabs = useMemo<AdminTab[]>(() => {
    if (isAdmin) return ALL_ADMIN_TABS;
    if (staffSession) {
      return (STAFF_ROLE_META[staffSession.role]?.allowedTabs || []) as AdminTab[];
    }
    return [];
  }, [isAdmin, staffSession]);

  const [activeTab, setActiveTab] = useState<AdminTab>(() => allowedTabs[0] || 'overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeTab]);

  // Restricted Gate Staff Login State
  const [gateUsername, setGateUsername] = useState('');
  const [gatePassword, setGatePassword] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);

  // Shared Editor Draft State
  const [editorState, setEditorState] = useState<EditorDraftState>(() => ({
    editingArticleId: null,
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    categoryId: categories[0]?.id || 'bangladesh',
    authorName: 'ALAMIVO Senior Correspondent',
    authorDesignation: 'Senior Staff Reporter',
    featuredImage: '',
    featuredImageHash: undefined,
    videoUrl: '',
    affiliateId: '',
    imageAlt: '',
    imageCaption: '',
    imagePhotographer: 'ALAMIVO Photo Archive',
    tagsText: 'ALAMIVO, World, Latest',
    seoTitle: '',
    seoDescription: '',
    artStatus: 'published',
    isBreakingFlag: false,
    isFeaturedFlag: true,
    isTrendingFlag: true,
    isPinnedFlag: false,
    addToBreakingTicker: false,
  }));

  const resetEditor = () => {
    setEditorState({
      editingArticleId: null,
      title: '',
      slug: '',
      excerpt: '',
      content: '',
      categoryId: categories[0]?.id || 'bangladesh',
      authorName: reporters[0]?.name || 'ALAMIVO Senior Correspondent',
      authorDesignation: reporters[0]?.designation || 'Senior Staff Reporter',
      featuredImage: '',
      featuredImageHash: undefined,
      videoUrl: '',
      affiliateId: '',
      imageAlt: '',
      imageCaption: '',
      imagePhotographer: 'ALAMIVO Photo Archive',
      tagsText: 'ALAMIVO, World, Latest',
      seoTitle: '',
      seoDescription: '',
      artStatus: 'published',
      isBreakingFlag: false,
      isFeaturedFlag: true,
      isTrendingFlag: true,
      isPinnedFlag: false,
      addToBreakingTicker: false,
    });
  };

  const loadArticleIntoEditor = (art: Article) => {
    setEditorState({
      editingArticleId: art.id,
      title: art.title,
      slug: art.slug,
      excerpt: art.excerpt,
      content: art.content,
      categoryId: art.categoryId,
      authorName: art.authorName,
      authorDesignation: art.authorDesignation || 'Senior Staff Reporter',
      featuredImage: art.featuredImage,
      featuredImageHash: art.imageHash,
      videoUrl: art.videoUrl || '',
      affiliateId: art.affiliateId || '',
      imageAlt: art.imageAlt || '',
      imageCaption: art.imageCaption || '',
      imagePhotographer: art.imagePhotographer || 'ALAMIVO Photo Archive',
      tagsText: (art.tags || []).join(', '),
      seoTitle: art.seoTitle || '',
      seoDescription: art.seoDescription || '',
      artStatus: art.status === 'draft' ? 'draft' : 'published',
      isBreakingFlag: Boolean(art.isBreaking),
      isFeaturedFlag: Boolean(art.isFeatured),
      isTrendingFlag: Boolean(art.isTrending),
      isPinnedFlag: Boolean(art.isPinned),
      addToBreakingTicker: false,
    });
    setActiveTab('editor');
  };

  const [topSources, setTopSources] = useState<ExternalNewsSource[]>([]);
  useEffect(() => {
    fetch('/api/news/sources')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.sources && Array.isArray(data.sources)) {
          setTopSources(data.sources);
        }
      })
      .catch(() => {});
  }, []);

  const [settingsForm, setSettingsForm] = useState<SiteSettings>(settings);
  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const activeBreakingCount = useMemo(
    () => breakingNews.filter((b) => isBreakingItemLive(b)).length,
    [breakingNews],
  );
  const enabledAdsCount = useMemo(
    () => adSlots.filter((a) => a.isEnabled).length,
    [adSlots],
  );

  if (!canAccessWorkspace || allowedTabs.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-[#0f1115] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-6 space-y-4 shadow-xl">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-serif font-bold text-xl text-stone-900 dark:text-stone-100">
              Newsroom &amp; Admin Access
            </h1>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              {reader
                ? `Signed in as ${reader.email}. Sign in with the primary administrator Google account or use your assigned Staff / Reporter credentials below.`
                : 'Sign in with the authorized administrator Google account or your assigned Staff Username & Password.'}
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setGateError(null);
              if (!gateUsername.trim() || !gatePassword) {
                setGateError('Username and password are required');
                return;
              }
              const res = await loginStaff(gateUsername.trim(), gatePassword);
              if (!res.ok) {
                setGateError(res.error || 'Invalid credentials');
                return;
              }
              setGatePassword('');
              setGateUsername('');
            }}
            className="space-y-2.5 text-xs border-t border-stone-200 dark:border-stone-800 pt-4"
          >
            <p className="font-bold text-stone-800 dark:text-stone-200">
              Staff / Reporter Login (Role-Restricted)
            </p>
            {gateError && (
              <div className="p-2 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 font-semibold">
                {gateError}
              </div>
            )}
            <input
              type="text"
              required
              autoComplete="username"
              value={gateUsername}
              onChange={(e) => setGateUsername(e.target.value)}
              placeholder="Staff Username"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={gatePassword}
              onChange={(e) => setGatePassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
            <button
              type="submit"
              disabled={staffAuthLoading}
              className="w-full py-2.5 px-4 bg-stone-900 dark:bg-amber-600 hover:opacity-90 text-white font-bold text-xs rounded cursor-pointer disabled:opacity-60"
            >
              {staffAuthLoading ? 'Signing in...' : 'Sign In as Assigned Staff / Reporter'}
            </button>
          </form>

          <div className="flex flex-col gap-2 pt-1 border-t border-stone-200 dark:border-stone-800">
            {!reader && (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  void signInWithGoogle();
                }}
                className="w-full py-2.5 px-4 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <GoogleGIcon />
                <span>Admin Google Sign-In</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="w-full py-2.5 px-4 bg-rose-900 hover:bg-rose-800 text-white font-bold text-xs rounded cursor-pointer"
            >
              Return to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allNavItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: string | number }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'articles',
      label: 'All Articles',
      icon: <FileText className="w-4 h-4" />,
      badge: allArticles.length,
    },
    {
      id: 'editor',
      label: editorState.editingArticleId ? 'Edit Article' : 'Write Article',
      icon: <PenSquare className="w-4 h-4" />,
    },
    {
      id: 'breaking',
      label: 'News Alerts',
      icon: <Zap className="w-4 h-4" />,
      badge: activeBreakingCount,
    },
    {
      id: 'reporters',
      label: 'Reporters',
      icon: <Users className="w-4 h-4" />,
      badge: reporters.length,
    },
    {
      id: 'affiliates',
      label: 'Affiliate Links',
      icon: <Link2 className="w-4 h-4" />,
      badge: affiliateLinks.length,
    },
    {
      id: 'categories',
      label: 'Categories',
      icon: <FolderTree className="w-4 h-4" />,
      badge: categories.length,
    },
    {
      id: 'sections',
      label: 'Homepage Layout',
      icon: <Layers className="w-4 h-4" />,
      badge: homepageSections.length,
    },
    {
      id: 'ads',
      label: 'Ad Manager',
      icon: <Megaphone className="w-4 h-4" />,
      badge: `${enabledAdsCount}/${adSlots.length}`,
    },
    {
      id: 'comments',
      label: 'Comments',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: comments.length,
    },
    { id: 'epaper', label: 'E-Paper Edition', icon: <Newspaper className="w-4 h-4" /> },
    { id: 'media', label: 'Media Library', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'photocard', label: 'Photocard Studio', icon: <Sparkles className="w-4 h-4" /> },
    {
      id: 'seo',
      label: 'GSC & SEO',
      icon: <Globe className="w-4 h-4" />,
      badge: settings.autoSeoSubmit === true ? 'AUTO' : 'MAN',
    },
    {
      id: 'marketing',
      label: 'Marketing & Traffic',
      icon: <TrendingUp className="w-4 h-4" />,
      badge: 'US/UK',
    },
    {
      id: 'audit',
      label: 'Audit Log',
      icon: <History className="w-4 h-4" />,
      badge: auditLogs.length,
    },
    { id: 'settings', label: 'Site Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const navItems = allNavItems.filter((item) => allowedTabs.includes(item.id));
  const currentNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-[#0d1016] text-stone-900 dark:text-stone-100 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-56 bg-[#11141c] text-stone-200 border-r border-stone-800 flex flex-col justify-between transition-transform duration-200 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="px-3 py-2.5 border-b border-stone-800 flex items-center justify-between">
            <div className="space-y-0.5">
              <AlamivoLogo variant="dark" size="sm" showTagline={false} />
              <p className="text-[9px] uppercase tracking-[0.14em] text-amber-400 font-bold">
                Editorial CMS Studio
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-stone-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-1.5 space-y-0.5 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xs text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-rose-800 text-white shadow-xs'
                      : 'text-stone-300 hover:bg-stone-800/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className={active ? 'text-amber-300' : 'text-stone-400'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums shrink-0 ${
                        active
                          ? 'bg-rose-950/70 text-amber-200'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-2.5 border-t border-stone-800 space-y-2 bg-[#0c0e14]">
          <div className="flex items-center gap-2.5">
            {isAdmin && reader?.photoURL ? (
              <img
                src={reader.photoURL}
                alt={reader.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-stone-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-rose-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                {(isAdmin ? reader?.displayName : staffSession?.name || 'S')?.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {isAdmin ? reader?.displayName || 'Admin' : staffSession?.name || 'Staff Member'}
              </p>
              <p className="text-[10px] text-amber-300/90 truncate">
                {isAdmin
                  ? reader?.email
                  : staffSession
                  ? `${STAFF_ROLE_META[staffSession.role]?.label || staffSession.role} (@${staffSession.username})`
                  : ''}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="py-1.5 px-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Home className="w-3 h-3" />
              <span>Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isAdmin && staffSession) {
                  logoutStaff();
                } else {
                  void logoutReader();
                }
              }}
              className="py-1.5 px-2 bg-stone-800 hover:bg-rose-900 text-stone-200 rounded font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white dark:bg-[#12151b] border-b border-stone-200 dark:border-stone-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1 rounded border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-base sm:text-lg text-stone-900 dark:text-stone-100 truncate leading-tight">
                {currentNav?.label}
              </h1>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 hidden sm:block truncate">
                ALAMIVO — {settings.tagline} ·{' '}
                {isAdmin
                  ? 'Full Administrator CMS'
                  : staffSession
                  ? `Role Desk: ${STAFF_ROLE_META[staffSession.role]?.label}`
                  : 'Live Cloud Newsroom CMS'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {allowedTabs.includes('editor') && (
              <button
                type="button"
                onClick={() => {
                  resetEditor();
                  setActiveTab('editor');
                }}
                className="px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[11px] font-bold rounded flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Article</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-[11px] font-bold rounded flex items-center gap-1 cursor-pointer border border-stone-200 dark:border-stone-700"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Live Portal</span>
            </button>
          </div>
        </header>

        <main className="p-2 sm:p-3 space-y-2.5 w-full">
          {activeTab === 'overview' && (
            <AdminOverviewTab
              setActiveTab={setActiveTab}
              onEditArticle={loadArticleIntoEditor}
              onOpenNewsCardGenerator={onOpenNewsCardGenerator}
            />
          )}

          {activeTab === 'articles' && (
            <AdminArticlesTab
              onNavigate={onNavigate}
              onEditArticle={loadArticleIntoEditor}
              onOpenNewsCardGenerator={onOpenNewsCardGenerator}
            />
          )}

          {activeTab === 'editor' && (
            <AdminEditorTab
              editorState={editorState}
              setEditorState={setEditorState}
              resetEditor={resetEditor}
              topSources={topSources}
              onNavigate={onNavigate}
              onArticleSaved={() => setActiveTab('articles')}
            />
          )}

          {activeTab === 'breaking' && <AdminBreakingTab />}

          {activeTab === 'categories' && <AdminCategoriesTab />}

          {activeTab === 'sections' && <AdminSectionsTab />}

          {activeTab === 'ads' && <AdminAdsTab />}

          {activeTab === 'comments' && <AdminCommentsTab />}

          {activeTab === 'epaper' && (
            <AdminEpaperTab
              settingsForm={settingsForm}
              setSettingsForm={setSettingsForm}
              onNavigate={onNavigate}
              onEditArticle={loadArticleIntoEditor}
            />
          )}

          {activeTab === 'media' && (
            <AdminMediaTab
              onSelectFeaturedImage={(url) => {
                setEditorState((prev) => ({
                  ...prev,
                  featuredImage: url,
                  featuredImageHash: undefined,
                }));
                setActiveTab('editor');
                showToast('Selected image in Article Editor');
              }}
            />
          )}

          {activeTab === 'photocard' && (
            <AdminPhotocardTab onOpenNewsCardGenerator={onOpenNewsCardGenerator} />
          )}

          {activeTab === 'reporters' && (
            <AdminReportersTab
              allowedTabs={allowedTabs}
              onUseBylineInEditor={(name, designation) => {
                setEditorState((prev) => ({
                  ...prev,
                  authorName: name,
                  authorDesignation: designation,
                }));
                setActiveTab('editor');
                showToast(`Assigned ${name} in Article Editor`);
              }}
            />
          )}

          {activeTab === 'affiliates' && (
            <AdminAffiliatesTab
              allowedTabs={allowedTabs}
              onAttachAffiliateInEditor={(affId, title) => {
                setEditorState((prev) => ({ ...prev, affiliateId: affId }));
                setActiveTab('editor');
                showToast(`Attached affiliate "${title}" in Editor`);
              }}
            />
          )}

          {activeTab === 'seo' && (
            <AdminSeoTab settingsForm={settingsForm} setSettingsForm={setSettingsForm} />
          )}

          {activeTab === 'marketing' && <AdminMarketingTab onNavigate={onNavigate} />}

          {activeTab === 'audit' && <AdminAuditTab />}

          {activeTab === 'settings' && (
            <AdminSettingsTab settingsForm={settingsForm} setSettingsForm={setSettingsForm} />
          )}
        </main>
      </div>
    </div>
  );
}
