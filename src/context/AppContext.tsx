import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import rawSeedData from '../data/seedData.json';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
} from '../firebase';
import {
  AdSlot,
  AffiliateProduct,
  Article,
  AuditLogEntry,
  BreakingItem,
  Category,
  CommentItem,
  HomepageSection,
  PageRoute,
  ReaderProfile,
  Reporter,
  SeoSubmission,
  SiteSettings,
  StaffRole,
  StaffSession,
  UsaSeoPluginsConfig,
} from '../types/news';
import { enrichArticleWithAutoOnPageSeo } from '../utils/autoOnPageSeo';
import { ALERT_TTL_MS, STAFF_ROLE_META } from '../utils/dateAndFormat';
import {
  areHeadlinesSimilar,
  findDuplicateArticle,
  findDuplicateImageArticle,
  normalizeImageKey,
  normalizeSourceUrlKey,
} from '../utils/dedupe';
import { applyDynamicSeoAndSchema } from '../utils/seoPlugin';

export interface DiscoveredWirePost {
  id: string;
  title: string;
  summary: string;
  link: string;
  imageUrl?: string;
  sourceName: string;
  sourceDomain: string;
  publishedAt: string;
  minutesAgo: number;
  within30Minutes: boolean;
}

export type BatchJobStatus =
  | 'queued'
  | 'checking'
  | 'rewriting'
  | 'publishing'
  | 'posted'
  | 'skipped'
  | 'failed';

export interface BatchPostJobItem {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  status: BatchJobStatus;
  reason: string;
  publishedTitle?: string;
  publishedSlug?: string;
  imageUrl?: string;
  imageSource?: 'ai' | 'source-matched' | 'unique-fallback';
  updatedAt: string;
}

export interface BatchAutoPostState {
  running: boolean;
  total: number;
  completed: number;
  succeeded: number;
  skipped: number;
  failed: number;
  currentTitle: string;
  jobs: BatchPostJobItem[];
}

export interface AutoSearchProgressState {
  active: boolean;
  total: number;
  completed: number;
  activeNames: string[];
  foundTotal: number;
  within30Count: number;
  sourceStates: Record<string, { status: 'queued' | 'scanning' | 'done' | 'error'; count: number }>;
}

export interface SaveReporterInput extends Reporter {
  password?: string;
}

interface StaffWorkspaceSnapshot {
  articles: Record<string, Article>;
  deletedArticleIds: string[];
  breakingNews: Record<string, BreakingItem>;
  deletedBreakingIds: string[];
  categories: Record<string, Category>;
  deletedCategoryIds: string[];
  adSlots: Record<string, AdSlot>;
  homepageSections: Record<string, HomepageSection>;
  affiliateLinks: Record<string, AffiliateProduct>;
  deletedAffiliateIds: string[];
  commentStatuses: Record<string, 'approved' | 'pending'>;
  deletedCommentIds: string[];
  seoSubmissions: Record<string, SeoSubmission>;
  deletedSeoIds: string[];
  portalSettings: Partial<SiteSettings>;
}

const EMPTY_STAFF_WORKSPACE: StaffWorkspaceSnapshot = {
  articles: {},
  deletedArticleIds: [],
  breakingNews: {},
  deletedBreakingIds: [],
  categories: {},
  deletedCategoryIds: [],
  adSlots: {},
  homepageSections: {},
  affiliateLinks: {},
  deletedAffiliateIds: [],
  commentStatuses: {},
  deletedCommentIds: [],
  seoSubmissions: {},
  deletedSeoIds: [],
  portalSettings: {},
};

interface SeedDataShape {
  articles: Article[];
  categories: Category[];
  breakingNews: BreakingItem[];
  adSlots: AdSlot[];
  settings: SiteSettings;
  comments: CommentItem[];
  homepageSections: HomepageSection[];
}

const seedData = rawSeedData as unknown as SeedDataShape;

export interface CountryVisitorStat {
  code: string;
  name: string;
  count: number;
}

export interface PeriodMetricSet {
  views: number;
  adImpressions: number;
  adClicks: number;
}

export interface AnalyticsPeriods {
  todayKey: string;
  weekKey: string;
  monthKey: string;
  yearKey: string;
  today: PeriodMetricSet;
  week: PeriodMetricSet;
  month: PeriodMetricSet;
  year: PeriodMetricSet;
}

export interface AnalyticsSnapshot {
  devices: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
  sources: {
    direct: number;
    googleSearch: number;
    googleNews: number;
    social: number;
    other: number;
  };
  countries: Record<string, CountryVisitorStat>;
  adImpressions: number;
  adClicks: number;
  periods: AnalyticsPeriods;
  slotStats: Record<string, { impressions: number; clicks: number }>;
}

const DEFAULT_PERIODS: AnalyticsPeriods = {
  todayKey: '',
  weekKey: '',
  monthKey: '',
  yearKey: '',
  today: { views: 0, adImpressions: 0, adClicks: 0 },
  week: { views: 0, adImpressions: 0, adClicks: 0 },
  month: { views: 0, adImpressions: 0, adClicks: 0 },
  year: { views: 0, adImpressions: 0, adClicks: 0 },
};

const DEFAULT_ANALYTICS: AnalyticsSnapshot = {
  devices: { desktop: 0, mobile: 0, tablet: 0 },
  sources: { direct: 0, googleSearch: 0, googleNews: 0, social: 0, other: 0 },
  countries: {},
  adImpressions: 0,
  adClicks: 0,
  periods: DEFAULT_PERIODS,
  slotStats: {},
};

function detectClientCountry(): { code: string; name: string } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const tzMap: Record<string, { code: string; name: string }> = {
      'Asia/Dhaka': { code: 'BD', name: 'Bangladesh' },
      'Asia/Kolkata': { code: 'IN', name: 'India' },
      'Asia/Calcutta': { code: 'IN', name: 'India' },
      'Asia/Dubai': { code: 'AE', name: 'United Arab Emirates' },
      'Asia/Riyadh': { code: 'SA', name: 'Saudi Arabia' },
      'Asia/Qatar': { code: 'QA', name: 'Qatar' },
      'Asia/Singapore': { code: 'SG', name: 'Singapore' },
      'Asia/Kuala_Lumpur': { code: 'MY', name: 'Malaysia' },
      'Asia/Tokyo': { code: 'JP', name: 'Japan' },
      'Europe/London': { code: 'GB', name: 'United Kingdom' },
      'Europe/Berlin': { code: 'DE', name: 'Germany' },
      'Europe/Paris': { code: 'FR', name: 'France' },
      'Europe/Rome': { code: 'IT', name: 'Italy' },
      'America/New_York': { code: 'US', name: 'United States' },
      'America/Chicago': { code: 'US', name: 'United States' },
      'America/Denver': { code: 'US', name: 'United States' },
      'America/Los_Angeles': { code: 'US', name: 'United States' },
      'America/Toronto': { code: 'CA', name: 'Canada' },
      'America/Vancouver': { code: 'CA', name: 'Canada' },
      'Australia/Sydney': { code: 'AU', name: 'Australia' },
      'Australia/Melbourne': { code: 'AU', name: 'Australia' },
    };
    if (tzMap[tz]) return tzMap[tz];
    if (tz.startsWith('America/')) return { code: 'US', name: 'United States' };
    if (tz.startsWith('Europe/')) return { code: 'GB', name: 'United Kingdom' };
    if (tz.startsWith('Australia/')) return { code: 'AU', name: 'Australia' };

    const lang = navigator.language || '';
    const regionPart = lang.includes('-') ? lang.split('-')[1]?.toUpperCase() : '';
    if (regionPart && /^[A-Z]{2}$/.test(regionPart)) {
      const dn = new Intl.DisplayNames(['en'], { type: 'region' });
      return { code: regionPart, name: dn.of(regionPart) || regionPart };
    }
  } catch {
    // ignore
  }
  return { code: 'US', name: 'United States' };
}

const DEFAULT_REPORTERS: Reporter[] = [
  {
    id: 'rep-desk-1',
    name: 'ALAMIVO Senior Correspondent',
    designation: 'Chief Political & Global Affairs Editor',
    beat: 'International & Politics',
    email: 'politics@alamivo.com',
    photoUrl: '/assets/images/politics_parliament_1795069582288.jpg',
    bio: 'Leads ALAMIVO international diplomacy, governance, and parliamentary coverage.',
    isActive: true,
  },
  {
    id: 'rep-desk-2',
    name: 'Sarah Vance',
    designation: 'Senior Economics & Markets Correspondent',
    beat: 'Economy & Business',
    email: 'markets@alamivo.com',
    photoUrl: '/assets/images/business_chattogram_port_1795069583082.jpg',
    bio: 'Covers sovereign bond markets, supply chains, maritime trade, and central bank policy.',
    isActive: true,
  },
  {
    id: 'rep-desk-3',
    name: 'Daniel Vance',
    designation: 'Technology & Science Editor',
    beat: 'Technology',
    email: 'tech@alamivo.com',
    photoUrl: '/assets/images/tech_dhaka_lab_1795069582524.jpg',
    bio: 'Investigates frontier AI, digital infrastructure, cybersecurity, and clean energy.',
    isActive: true,
  },
];

const DEFAULT_AFFILIATES: AffiliateProduct[] = [
  {
    id: 'aff-1',
    title: 'Daraz Seasonal Mega Deal — Up to 70% Off Leading Global & Local Brands',
    platform: 'Daraz',
    productUrl: 'https://www.daraz.com.bd/',
    imageUrl: '/assets/images/business_chattogram_port_1795069583082.jpg',
    badgeText: 'Up to 70% Off',
    priceText: 'Best Price Guarantee',
    ctaText: 'View Offer on Daraz',
    shareTitle: 'Daraz Seasonal Mega Deal — Up to 70% Off Global & Local Favorites',
    shareDescription:
      'Limited-time Daraz seasonal savings curated with ALAMIVO Lifestyle & Markets Desk.',
    targetCategories: ['economy', 'business', 'technology', 'lifestyle'],
    keywords: ['Deals', 'Shopping', 'Electronics', 'Fashion'],
    isActive: true,
    clicksCount: 0,
  },
  {
    id: 'aff-alamivo-briefing',
    title: 'ALAMIVO Global Markets & Policy Annual Intelligence Digest',
    platform: 'ALAMIVO Store',
    productUrl: 'https://alamivo.com/epaper',
    imageUrl: '/assets/images/business_chattogram_port_1795069583082.jpg',
    badgeText: 'Editor Choice',
    priceText: '$19 / year',
    ctaText: 'Explore Edition',
    shareTitle: 'ALAMIVO Global Markets & Policy Intelligence Digest — Annual Access',
    shareDescription:
      'Executive intelligence briefings covering diplomacy, trade, and macro trends worldwide.',
    targetCategories: ['international', 'politics'],
    keywords: ['Global Affairs', 'Markets', 'Digest'],
    isActive: true,
    clicksCount: 0,
  },
];

interface AppContextValue {
  darkMode: boolean;
  toggleDarkMode: () => void;
  articles: Article[];
  allArticles: Article[];
  categories: Category[];
  breakingNews: BreakingItem[];
  adSlots: AdSlot[];
  homepageSections: HomepageSection[];
  settings: SiteSettings;
  comments: CommentItem[];
  reporters: Reporter[];
  affiliateLinks: AffiliateProduct[];
  seoSubmissions: SeoSubmission[];
  auditLogs: AuditLogEntry[];
  analytics: AnalyticsSnapshot;
  savedIds: string[];
  toggleBookmark: (articleId: string) => void;
  addComment: (articleId: string, articleTitle: string, name: string, content: string) => void;
  updateCommentStatus: (commentId: string, status: 'approved' | 'pending') => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  incrementView: (articleId: string) => void;
  recordAdImpression: (slotId: string) => void;
  recordAdClick: (slotId: string) => void;
  recordAffiliateClick: (affiliateId: string) => void;
  authUser: FirebaseUser | null;
  authReady: boolean;
  authLoading: boolean;
  isAdmin: boolean;
  staffSession: StaffSession | null;
  staffAuthLoading: boolean;
  canAccessWorkspace: boolean;
  loginStaff: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutStaff: () => void;
  reader: ReaderProfile | null;
  signInWithGoogle: () => Promise<void>;
  updateReader: (profile: Partial<ReaderProfile>) => Promise<void>;
  logoutReader: () => Promise<void>;
  publishArticle: (
    article: Article,
    addToBreaking?: boolean,
  ) => Promise<void | { ok: boolean; reason?: string }>;
  deleteArticle: (articleId: string) => Promise<void>;
  addBreakingItem: (title: string, articleId?: string, articleSlug?: string) => Promise<void>;
  toggleBreakingItem: (itemId: string) => Promise<void>;
  updateBreakingItem: (item: BreakingItem) => Promise<void>;
  deleteBreakingItem: (itemId: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (catId: string) => Promise<void>;
  saveAdSlot: (slot: AdSlot) => Promise<void>;
  toggleAllAdsEnabled: (enabled: boolean) => Promise<void>;
  setAllAdSlotsEnabled: (enabled: boolean) => Promise<void>;
  saveHomepageSection: (section: HomepageSection) => Promise<void>;
  saveReporter: (reporter: SaveReporterInput) => Promise<boolean>;
  deleteReporter: (reporterId: string) => Promise<void>;
  saveAffiliateLink: (affiliate: AffiliateProduct) => Promise<void>;
  deleteAffiliateLink: (affiliateId: string) => Promise<void>;
  submitSeoUrl: (
    target: string,
    url: string,
    mode: 'auto' | 'manual',
    articleId?: string,
    articleTitle?: string,
  ) => Promise<void>;
  deleteSeoSubmission: (subId: string) => Promise<void>;
  logAuditEvent: (action: string, target: string, details?: string) => Promise<void>;
  savePortalSettings: (nextSettings: SiteSettings) => Promise<void>;
  usaSeoPlugins: UsaSeoPluginsConfig;
  saveUsaSeoPluginSettings: (patch: Partial<UsaSeoPluginsConfig>) => Promise<void>;
  triggerIndexNowPing: (urls?: string[]) => Promise<{ ok: boolean; status: string }>;
  discoveredWireItems: DiscoveredWirePost[];
  setDiscoveredWireItems: React.Dispatch<React.SetStateAction<DiscoveredWirePost[]>>;
  batchAutoPostState: BatchAutoPostState;
  startBackgroundBatchPost: (
    items: DiscoveredWirePost[],
    options?: {
      fallbackCategoryId?: string;
      authorName?: string;
      authorDesignation?: string;
      generateAiImages?: boolean;
    },
  ) => void;
  clearBatchLog: () => void;
  autoNewsSearchEnabled: boolean;
  toggleAutoNewsSearch: (enabled: boolean) => Promise<void>;
  autoSearchCountdownSec: number;
  autoSearchProgress: AutoSearchProgressState;
  runTop100DiscoveryCycle: (options?: { autoPostAfter?: boolean }) => Promise<void>;
  isSubscribed: boolean;
  subscribeEmail: (email: string) => void;
  route: PageRoute;
  routeParam: string;
  navigate: (nextRoute: PageRoute, param?: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
  return (cleaned || `${fallbackPrefix}-${Date.now()}`).slice(0, 128);
}

function readLocalArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeLocalArray(key: string, items: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function parseRouteFromPath(): { route: PageRoute; param: string } {
  if (typeof window === 'undefined') return { route: 'home', param: '' };
  const path = window.location.pathname || '/';
  if (path === '/' || path === '') return { route: 'home', param: '' };
  if (path === '/latest') return { route: 'latest', param: '' };
  if (path === '/epaper') return { route: 'epaper', param: '' };
  if (path === '/photos') return { route: 'photo-gallery', param: '' };
  if (path === '/videos') return { route: 'video', param: '' };
  if (path === '/breaking') return { route: 'breaking', param: '' };
  if (path === '/admin') return { route: 'admin', param: '' };
  if (path.startsWith('/category/')) {
    const catSlug = decodeURIComponent(path.replace('/category/', ''));
    const sub = new URLSearchParams(window.location.search).get('sub');
    return { route: 'category', param: sub ? `${catSlug}::${sub}` : catSlug };
  }
  if (path.startsWith('/article/')) {
    return { route: 'article', param: decodeURIComponent(path.replace('/article/', '')) };
  }
  if (path.startsWith('/search')) {
    const q = new URLSearchParams(window.location.search).get('q') || '';
    return { route: 'search', param: q };
  }
  const slug = path.replace(/^\//, '') as PageRoute;
  const staticPages: PageRoute[] = [
    'about',
    'contact',
    'editorial-policy',
    'corrections-policy',
    'privacy-policy',
    'terms',
    'ad-policy',
  ];
  if (staticPages.includes(slug)) return { route: slug, param: '' };
  return { route: 'home', param: '' };
}

function sendBrowserAlert(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/favicon.svg',
      });
    } catch {
      // ignore Notification constructor errors in restricted frames
    }
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('alamivo_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  const [viewIncrements, setViewIncrements] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('alamivo_view_increments');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [analytics, setAnalytics] = useState<AnalyticsSnapshot>(() => {
    try {
      const raw = localStorage.getItem('alamivo_analytics_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          devices: { ...DEFAULT_ANALYTICS.devices, ...(parsed.devices || {}) },
          sources: { ...DEFAULT_ANALYTICS.sources, ...(parsed.sources || {}) },
          countries: { ...DEFAULT_ANALYTICS.countries, ...(parsed.countries || {}) },
          adImpressions: Number(parsed.adImpressions || DEFAULT_ANALYTICS.adImpressions),
          adClicks: Number(parsed.adClicks || DEFAULT_ANALYTICS.adClicks),
          periods: {
            ...DEFAULT_PERIODS,
            ...(parsed.periods || {}),
            today: { ...DEFAULT_PERIODS.today, ...(parsed.periods?.today || {}) },
            week: { ...DEFAULT_PERIODS.week, ...(parsed.periods?.week || {}) },
            month: { ...DEFAULT_PERIODS.month, ...(parsed.periods?.month || {}) },
            year: { ...DEFAULT_PERIODS.year, ...(parsed.periods?.year || {}) },
          },
          slotStats: parsed.slotStats || {},
        };
      }
    } catch {
      // fallback
    }
    return DEFAULT_ANALYTICS;
  });

  const [localComments, setLocalComments] = useState<CommentItem[]>(() => {
    try {
      const saved = localStorage.getItem('alamivo_comments');
      return saved ? JSON.parse(saved) : seedData.comments;
    } catch {
      return seedData.comments;
    }
  });

  const [hiddenArticleIds, setHiddenArticleIds] = useState<string[]>(() =>
    readLocalArray('alamivo_hidden_articles'),
  );
  const [hiddenBreakingIds, setHiddenBreakingIds] = useState<string[]>(() =>
    readLocalArray('alamivo_hidden_breaking'),
  );
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<string[]>(() =>
    readLocalArray('alamivo_hidden_categories'),
  );
  const [hiddenAffiliateIds, setHiddenAffiliateIds] = useState<string[]>(() =>
    readLocalArray('alamivo_hidden_affiliates'),
  );

  const [cloudComments, setCloudComments] = useState<CommentItem[]>([]);
  const [cloudArticles, setCloudArticles] = useState<Article[]>([]);
  const [cloudBreaking, setCloudBreaking] = useState<BreakingItem[]>([]);
  const [cloudCategories, setCloudCategories] = useState<Category[]>([]);
  const [cloudAdSlots, setCloudAdSlots] = useState<AdSlot[]>([]);
  const [cloudSections, setCloudSections] = useState<HomepageSection[]>([]);
  const [cloudReporters, setCloudReporters] = useState<Reporter[]>([]);
  const [cloudAffiliates, setCloudAffiliates] = useState<AffiliateProduct[]>([]);
  const [firestoreAuditLogs, setFirestoreAuditLogs] = useState<AuditLogEntry[]>([]);
  const [staffAuditLogs, setStaffAuditLogs] = useState<AuditLogEntry[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<Reporter[]>([]);
  const [staffWorkspace, setStaffWorkspace] = useState<StaffWorkspaceSnapshot>(EMPTY_STAFF_WORKSPACE);
  const [cloudSettings, setCloudSettings] = useState<Partial<SiteSettings> | null>(null);

  const [savedIds, setSavedIds] = useState<string[]>(() => readLocalArray('alamivo_saved_ids'));

  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [reader, setReader] = useState<ReaderProfile | null>(null);

  // Staff Reporter session & token kept strictly in JS memory (never localStorage)
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [staffAuthLoading, setStaffAuthLoading] = useState<boolean>(false);

  // Shared Wire Search & Background Batch Auto-Post State (continues even when exiting Admin)
  const [discoveredWireItems, setDiscoveredWireItems] = useState<DiscoveredWirePost[]>([]);
  const [batchAutoPostState, setBatchAutoPostState] = useState<BatchAutoPostState>({
    running: false,
    total: 0,
    completed: 0,
    succeeded: 0,
    skipped: 0,
    failed: 0,
    currentTitle: '',
    jobs: [],
  });
  const batchRunningRef = useRef(false);
  const autoSearchRunningRef = useRef(false);
  const autoSearchAbortRef = useRef(false);
  const [autoSearchCountdownSec, setAutoSearchCountdownSec] = useState<number>(0);
  const [autoSearchProgress, setAutoSearchProgress] = useState<AutoSearchProgressState>({
    active: false,
    total: 0,
    completed: 0,
    activeNames: [],
    foundTotal: 0,
    within30Count: 0,
    sourceStates: {},
  });

  const [usaSeoPlugins, setUsaSeoPlugins] = useState<UsaSeoPluginsConfig>({
    usaGeoTargeting: true,
    googleDiscoverLargeImages: true,
    googleNewsSitemap: true,
    rssSyndicationFeed: true,
    indexNowInstantPing: true,
    schemaNewsArticleJsonLd: true,
    usaEditorialTone: true,
    autoNewsSearchEnabled: false,
  });

  const [isSubscribed, setIsSubscribed] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem('alamivo_subscribed_email'));
    } catch {
      return false;
    }
  });

  const initialRoute = useMemo(() => parseRouteFromPath(), []);
  const [route, setRoute] = useState<PageRoute>(initialRoute.route);
  const [routeParam, setRouteParam] = useState<string>(initialRoute.param);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAdmin = useMemo(
    () => isAdminEmail(authUser?.email, authUser?.emailVerified),
    [authUser?.email, authUser?.emailVerified],
  );
  const canAccessWorkspace = isAdmin || Boolean(staffSession);

  const applyWorkspaceResponse = useCallback((ws: Partial<StaffWorkspaceSnapshot> | null | undefined) => {
    if (!ws || typeof ws !== 'object') return;
    setStaffWorkspace({
      articles: ws.articles || {},
      deletedArticleIds: Array.isArray(ws.deletedArticleIds) ? ws.deletedArticleIds : [],
      breakingNews: ws.breakingNews || {},
      deletedBreakingIds: Array.isArray(ws.deletedBreakingIds) ? ws.deletedBreakingIds : [],
      categories: ws.categories || {},
      deletedCategoryIds: Array.isArray(ws.deletedCategoryIds) ? ws.deletedCategoryIds : [],
      adSlots: ws.adSlots || {},
      homepageSections: ws.homepageSections || {},
      affiliateLinks: ws.affiliateLinks || {},
      deletedAffiliateIds: Array.isArray(ws.deletedAffiliateIds) ? ws.deletedAffiliateIds : [],
      commentStatuses: ws.commentStatuses || {},
      deletedCommentIds: Array.isArray(ws.deletedCommentIds) ? ws.deletedCommentIds : [],
      seoSubmissions: ws.seoSubmissions || {},
      deletedSeoIds: Array.isArray(ws.deletedSeoIds) ? ws.deletedSeoIds : [],
      portalSettings: ws.portalSettings || {},
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) applyWorkspaceResponse(data);
      })
      .catch(() => {});
    fetch('/api/seo/plugins')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data === 'object') {
          setUsaSeoPlugins((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyWorkspaceResponse]);

  // Track real session device + referrer source + country once per browser session and sync server-wide
  useEffect(() => {
    let active = true;
    const syncAnalytics = async () => {
      try {
        const alreadyTracked = Boolean(sessionStorage.getItem('alamivo_session_tracked'));
        if (!alreadyTracked) {
          sessionStorage.setItem('alamivo_session_tracked', '1');
          const w = window.innerWidth;
          const ua = navigator.userAgent.toLowerCase();
          const deviceKey: keyof AnalyticsSnapshot['devices'] =
            /ipad|tablet/.test(ua) || (w >= 768 && w < 1024)
              ? 'tablet'
              : /mobi|android|iphone/.test(ua) || w < 768
              ? 'mobile'
              : 'desktop';

          const ref = (document.referrer || '').toLowerCase();
          let sourceKey: keyof AnalyticsSnapshot['sources'] = 'direct';
          if (ref.includes('news.google')) sourceKey = 'googleNews';
          else if (ref.includes('google.')) sourceKey = 'googleSearch';
          else if (/facebook|t\.co|twitter|x\.com|linkedin|whatsapp|telegram|instagram|reddit/.test(ref))
            sourceKey = 'social';
          else if (ref) sourceKey = 'other';

          const clientGeo = detectClientCountry();

          setAnalytics((prev) => {
            const curCountry = prev.countries[clientGeo.code] || {
              code: clientGeo.code,
              name: clientGeo.name,
              count: 0,
            };
            const next: AnalyticsSnapshot = {
              ...prev,
              devices: { ...prev.devices, [deviceKey]: (prev.devices[deviceKey] || 0) + 1 },
              sources: { ...prev.sources, [sourceKey]: (prev.sources[sourceKey] || 0) + 1 },
              countries: {
                ...prev.countries,
                [clientGeo.code]: { ...curCountry, count: curCountry.count + 1 },
              },
            };
            try {
              localStorage.setItem('alamivo_analytics_v2', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });

          const trackRes = await fetch('/api/analytics/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'visit',
              device: deviceKey,
              source: sourceKey,
              countryCode: clientGeo.code,
              countryName: clientGeo.name,
            }),
          });
          if (trackRes.ok && active) {
            const serverData = await trackRes.json();
            if (serverData?.countries) {
              setAnalytics(serverData as AnalyticsSnapshot);
              try {
                localStorage.setItem('alamivo_analytics_v2', JSON.stringify(serverData));
              } catch {
                // ignore
              }
            }
          }
        } else {
          const getRes = await fetch('/api/analytics');
          if (getRes.ok && active) {
            const serverData = await getRes.json();
            if (serverData?.countries) {
              setAnalytics(serverData as AnalyticsSnapshot);
            }
          }
        }
      } catch {
        // ignore network/sessionStorage failure
      }
    };

    void syncAnalytics();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('alamivo_dark_mode', String(darkMode));
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPath();
      setRoute(parsed.route);
      setRouteParam(parsed.param);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen to Firebase Auth state & sync users/{uid}
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setReader(null);
        setAuthReady(true);
        return;
      }

      const verifiedAdmin = isAdminEmail(user.email, user.emailVerified);
      const baseProfile: ReaderProfile = {
        uid: user.uid,
        displayName: user.displayName || user.email?.split('@')[0] || 'ALAMIVO Reader',
        email: user.email || '',
        photoURL: user.photoURL || '',
        isAdmin: verifiedAdmin,
        emailVerified: user.emailVerified,
      };

      const userPath = `users/${user.uid}`;
      try {
        const ref = doc(db, 'users', user.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          setReader({
            ...baseProfile,
            displayName:
              typeof data.displayName === 'string' && data.displayName
                ? data.displayName
                : baseProfile.displayName,
            phone: typeof data.phone === 'string' ? data.phone : '',
            location: typeof data.location === 'string' ? data.location : '',
            photoURL: user.photoURL || (typeof data.photoURL === 'string' ? data.photoURL : ''),
          });
          if (Array.isArray(data.savedIds)) {
            setSavedIds((prev) => Array.from(new Set([...data.savedIds, ...prev])).slice(0, 100));
          }
        } else {
          setReader(baseProfile);
          if (user.emailVerified && user.email) {
            await setDoc(ref, {
              uid: user.uid,
              displayName: baseProfile.displayName.slice(0, 120),
              email: user.email.slice(0, 200),
              photoURL: (user.photoURL || '').slice(0, 500),
              phone: '',
              location: '',
              savedIds: savedIds.slice(0, 100),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        setReader(baseProfile);
        console.warn('Profile sync warning:', err instanceof Error ? err.message : String(err));
        void userPath;
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Subscribe to public Firestore collections
  useEffect(() => {
    const unsubArticles = onSnapshot(
      collection(db, 'articles'),
      (snap) => {
        const list: Article[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            title: String(x.title || ''),
            slug: String(x.slug || d.id),
            excerpt: String(x.excerpt || ''),
            content: String(x.content || ''),
            categoryId: String(x.categoryId || 'bangladesh'),
            categoryName: String(x.categoryName || 'Bangladesh'),
            authorId: String(x.authorId || 'admin'),
            authorName: String(x.authorName || 'ALAMIVO Desk'),
            authorDesignation: x.authorDesignation ? String(x.authorDesignation) : undefined,
            featuredImage: (() => {
              const rawImg = String(x.featuredImage || '').trim();
              const lower = rawImg.toLowerCase();
              if (
                !rawImg ||
                lower.includes('hero_dhaka_metro_1795069583224') ||
                lower.includes('bangladesh_news_banner_with_river_sunrise')
              ) {
                return '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';
              }
              if (lower.startsWith('/assets/editorial/') && lower.endsWith('.svg')) {
                return rawImg.replace(/\.svg$/i, '.jpg');
              }
              return rawImg;
            })(),
            videoUrl: x.videoUrl ? String(x.videoUrl) : undefined,
            affiliateId: x.affiliateId ? String(x.affiliateId) : undefined,
            imageAlt: x.imageAlt ? String(x.imageAlt) : undefined,
            imageCaption: x.imageCaption ? String(x.imageCaption) : undefined,
            imagePhotographer: x.imagePhotographer ? String(x.imagePhotographer) : undefined,
            status: x.status === 'draft' ? 'draft' : 'published',
            isBreaking: Boolean(x.isBreaking),
            isFeatured: Boolean(x.isFeatured),
            isTrending: Boolean(x.isTrending),
            isPinned: Boolean(x.isPinned),
            viewCount: Number(x.viewCount || 0),
            readingTimeMinutes: Number(x.readingTimeMinutes || 2),
            tags: Array.isArray(x.tags) ? x.tags.map(String) : [],
            seoTitle: x.seoTitle ? String(x.seoTitle) : undefined,
            seoDescription: x.seoDescription ? String(x.seoDescription) : undefined,
            publishedAt: tsToIso(x.publishedAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        });
        setCloudArticles(list);
      },
      (err) => {
        console.warn('Articles listener:', err.message);
      },
    );

    const unsubBreaking = onSnapshot(
      collection(db, 'breaking_news'),
      (snap) => {
        const list: BreakingItem[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            title: String(x.title || ''),
            articleId: x.articleId ? String(x.articleId) : undefined,
            articleSlug: x.articleSlug ? String(x.articleSlug) : undefined,
            priority: Number(x.priority || 1),
            isActive: Boolean(x.isActive),
            createdAt: tsToIso(x.createdAt),
            expiresAt: x.expiresAt ? tsToIso(x.expiresAt) : undefined,
          };
        });
        setCloudBreaking(list);
      },
      (err) => {
        console.warn('Breaking listener:', err.message);
      },
    );

    const unsubComments = onSnapshot(
      collection(db, 'comments'),
      (snap) => {
        const list: CommentItem[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            articleId: String(x.articleId || ''),
            articleTitle: x.articleTitle ? String(x.articleTitle) : undefined,
            name: String(x.name || 'Reader'),
            content: String(x.content || ''),
            status: String(x.status || 'approved'),
            createdAt: tsToIso(x.createdAt),
          };
        });
        setCloudComments(list);
      },
      (err) => {
        console.warn('Comments listener:', err.message);
      },
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        const list: Category[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            name: String(x.name || d.id),
            slug: String(x.slug || d.id),
            order: Number(x.order || 99),
            color: String(x.color || '#881337'),
            isActive: x.isActive !== false,
            description: x.description ? String(x.description) : undefined,
          };
        });
        setCloudCategories(list);
      },
      (err) => {
        console.warn('Categories listener:', err.message);
      },
    );

    const unsubAdSlots = onSnapshot(
      collection(db, 'ad_slots'),
      (snap) => {
        const list: AdSlot[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            name: String(x.name || d.id),
            position: String(x.position || 'banner'),
            isEnabled: x.isEnabled !== false,
            adType: x.adType ? String(x.adType) : 'banner',
            priority: x.priority !== undefined ? Number(x.priority) : 1,
            adText: x.adText ? String(x.adText) : '',
            imageUrl: (() => {
              const rawAdImg = x.imageUrl ? String(x.imageUrl).trim() : '';
              const lower = rawAdImg.toLowerCase();
              if (
                lower.includes('hero_dhaka_metro_1795069583224') ||
                lower.includes('bangladesh_news_banner_with_river_sunrise')
              ) {
                return '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';
              }
              return rawAdImg;
            })(),
            videoUrl: x.videoUrl ? String(x.videoUrl) : undefined,
            targetUrl: x.targetUrl ? String(x.targetUrl) : '',
          };
        });
        setCloudAdSlots(list);
      },
      (err) => {
        console.warn('Ad slots listener:', err.message);
      },
    );

    const unsubSections = onSnapshot(
      collection(db, 'homepage_sections'),
      (snap) => {
        const list: HomepageSection[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            title: String(x.title || d.id),
            type: (x.type as HomepageSection['type']) || 'category_grid',
            categoryId: x.categoryId ? String(x.categoryId) : undefined,
            postCount: x.postCount !== undefined ? Number(x.postCount) : 4,
            order: Number(x.order || 1),
            isEnabled: x.isEnabled !== false,
            adEnabled: Boolean(x.adEnabled),
            adSlotId: x.adSlotId ? String(x.adSlotId) : undefined,
            adTitle: x.adTitle ? String(x.adTitle) : undefined,
          };
        });
        setCloudSections(list);
      },
      (err) => {
        console.warn('Sections listener:', err.message);
      },
    );

    const unsubReporters = onSnapshot(
      collection(db, 'reporters'),
      (snap) => {
        const list: Reporter[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            name: String(x.name || ''),
            designation: String(x.designation || 'Staff Reporter'),
            beat: x.beat ? String(x.beat) : undefined,
            email: x.email ? String(x.email) : undefined,
            photoUrl: x.photoUrl ? String(x.photoUrl) : undefined,
            bio: x.bio ? String(x.bio) : undefined,
            username: x.username ? String(x.username) : undefined,
            role: x.role ? (String(x.role) as StaffRole) : undefined,
            hasPassword: Boolean(x.hasPassword),
            isActive: x.isActive !== false,
            updatedAt: tsToIso(x.updatedAt),
          };
        });
        setCloudReporters(list);
      },
      (err) => {
        console.warn('Reporters listener:', err.message);
      },
    );

    const unsubAffiliates = onSnapshot(
      collection(db, 'affiliate_links'),
      (snap) => {
        const list: AffiliateProduct[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            title: String(x.title || ''),
            platform: String(x.platform || 'Partner'),
            productUrl: String(x.productUrl || ''),
            imageUrl: x.imageUrl ? String(x.imageUrl) : undefined,
            badgeText: x.badgeText ? String(x.badgeText) : undefined,
            priceText: x.priceText ? String(x.priceText) : undefined,
            ctaText: x.ctaText ? String(x.ctaText) : undefined,
            shareTitle: x.shareTitle ? String(x.shareTitle) : undefined,
            shareDescription: x.shareDescription ? String(x.shareDescription) : undefined,
            targetCategories: Array.isArray(x.targetCategories)
              ? x.targetCategories.map(String)
              : undefined,
            keywords: Array.isArray(x.keywords) ? x.keywords.map(String) : undefined,
            isActive: x.isActive !== false,
            clicksCount: Number(x.clicksCount || 0),
          };
        });
        setCloudAffiliates(list);
      },
      (err) => {
        console.warn('Affiliates listener:', err.message);
      },
    );

    const unsubSettings = onSnapshot(
      doc(db, 'portal_settings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setCloudSettings(snap.data() as Partial<SiteSettings>);
        }
      },
      (err) => {
        console.warn('Settings listener:', err.message);
      },
    );

    return () => {
      unsubArticles();
      unsubBreaking();
      unsubComments();
      unsubCategories();
      unsubAdSlots();
      unsubSections();
      unsubReporters();
      unsubAffiliates();
      unsubSettings();
    };
  }, []);

  // Admin-only listeners for SEO Submissions, Audit Logs & Server Staff Accounts (gated by authReady && isAdmin)
  const [firestoreSeoSubmissions, setFirestoreSeoSubmissions] = useState<SeoSubmission[]>([]);

  useEffect(() => {
    if (!authReady || !isAdmin || !authUser) {
      setFirestoreSeoSubmissions([]);
      setFirestoreAuditLogs([]);
      setStaffAccounts([]);
      setStaffAuditLogs([]);
      return;
    }

    const unsubSeo = onSnapshot(
      collection(db, 'seo_submissions'),
      (snap) => {
        const list: SeoSubmission[] = snap.docs
          .map((d) => {
            const x = d.data();
            return {
              id: String(x.id || d.id),
              target: String(x.target || 'Google Search Console'),
              url: String(x.url || ''),
              status: String(x.status || 'Submitted'),
              mode: x.mode === 'auto' ? ('auto' as const) : ('manual' as const),
              articleId: x.articleId ? String(x.articleId) : undefined,
              articleTitle: x.articleTitle ? String(x.articleTitle) : undefined,
              submittedAt: tsToIso(x.submittedAt),
            };
          })
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
        setFirestoreSeoSubmissions(list);
      },
      (err) => {
        console.warn('SEO submissions listener:', err.message);
      },
    );

    const unsubAudit = onSnapshot(
      collection(db, 'audit_logs'),
      (snap) => {
        const list: AuditLogEntry[] = snap.docs
          .map((d) => {
            const x = d.data();
            return {
              id: String(x.id || d.id),
              action: String(x.action || ''),
              target: String(x.target || ''),
              details: x.details ? String(x.details) : undefined,
              actorUid: String(x.actorUid || ''),
              actorEmail: String(x.actorEmail || ''),
              createdAt: tsToIso(x.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setFirestoreAuditLogs(list);
      },
      (err) => {
        console.warn('Audit logs listener:', err.message);
      },
    );

    let active = true;
    authUser
      .getIdToken()
      .then(async (idToken) => {
        const headers = { Authorization: `Bearer ${idToken}` };
        const [accRes, audRes] = await Promise.all([
          fetch('/api/staff/accounts', { headers }),
          fetch('/api/staff/audit', { headers }),
        ]);
        if (active && accRes.ok) {
          const data = await accRes.json();
          if (Array.isArray(data.accounts)) setStaffAccounts(data.accounts as Reporter[]);
        }
        if (active && audRes.ok) {
          const data = await audRes.json();
          if (Array.isArray(data.auditLogs)) setStaffAuditLogs(data.auditLogs as AuditLogEntry[]);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubSeo();
      unsubAudit();
    };
  }, [authReady, isAdmin, authUser]);

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const reporters = useMemo(() => {
    const map = new Map<string, Reporter>();
    for (const r of DEFAULT_REPORTERS) map.set(r.id, r);
    for (const r of cloudReporters) map.set(r.id, r);
    for (const sa of staffAccounts) {
      const existing = map.get(sa.id);
      map.set(sa.id, {
        ...(existing || {
          id: sa.id,
          name: sa.name,
          designation: sa.designation,
          isActive: sa.isActive,
        }),
        username: sa.username,
        role: sa.role,
        hasPassword: sa.hasPassword,
        isActive: sa.isActive,
      });
    }
    return Array.from(map.values());
  }, [cloudReporters, staffAccounts]);

  const affiliateLinks = useMemo(() => {
    const hiddenSet = new Set([
      ...hiddenAffiliateIds,
      ...staffWorkspace.deletedAffiliateIds,
    ]);
    const map = new Map<string, AffiliateProduct>();
    for (const a of DEFAULT_AFFILIATES) {
      if (!hiddenSet.has(a.id)) map.set(a.id, a);
    }
    for (const a of cloudAffiliates) {
      if (!hiddenSet.has(a.id)) map.set(a.id, a);
    }
    for (const a of Object.values(staffWorkspace.affiliateLinks)) {
      if (a && a.id && !hiddenSet.has(a.id)) {
        map.set(a.id, a);
      }
    }
    return Array.from(map.values());
  }, [cloudAffiliates, staffWorkspace.affiliateLinks, staffWorkspace.deletedAffiliateIds, hiddenAffiliateIds]);

  const allArticles = useMemo(() => {
    const hiddenSet = new Set([...hiddenArticleIds, ...staffWorkspace.deletedArticleIds]);
    const mergedMap = new Map<string, Article>();
    for (const art of seedData.articles) {
      if (!hiddenSet.has(art.id)) mergedMap.set(art.id, art);
    }
    for (const art of cloudArticles) {
      if (!hiddenSet.has(art.id)) mergedMap.set(art.id, art);
    }
    for (const art of Object.values(staffWorkspace.articles)) {
      if (art && art.id && !hiddenSet.has(art.id)) mergedMap.set(art.id, art);
    }

    const catLookup = new Map<string, { id: string; slug: string; name: string }>();
    for (const c of [...seedData.categories, ...cloudCategories, ...Object.values(staffWorkspace.categories)]) {
      if (c && c.id) {
        catLookup.set(c.id.toLowerCase(), {
          id: c.id.toLowerCase(),
          slug: (c.slug || c.id).toLowerCase(),
          name: (c.name || '').toLowerCase(),
        });
      }
    }

    const activeAffs = affiliateLinks.filter((af) => af.isActive !== false);
    const defaultAffIds = new Set(DEFAULT_AFFILIATES.map((d) => d.id));
    const prioritizedAffs = [
      ...activeAffs.filter((af) => !defaultAffIds.has(af.id)),
      ...activeAffs.filter((af) => defaultAffIds.has(af.id)),
    ];

    const bannedImgKeys = new Set<string>([
      '/assets/aistudio/alamivo_global_news_horizon_ad7a4263.png',
      '/assets/images/hero_dhaka_metro_1795069583224.jpg',
      '/assets/aistudio/bangladesh_news_banner_with_river_sunrise_aa821fe4.png',
    ]);

    const sortedCandidates = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );

    const deduped: Article[] = [];
    const seenImgKeys = new Set<string>(bannedImgKeys);

    for (const rawArt of sortedCandidates) {
      const dup = findDuplicateArticle(
        {
          id: rawArt.id,
          title: rawArt.title,
          slug: rawArt.slug,
          sourceUrl: rawArt.sourceUrl,
        },
        deduped,
      );
      if (dup.isDuplicate) continue;

      let resolvedImage = String(rawArt.featuredImage || '').trim();
      const imgKey = normalizeImageKey(resolvedImage);
      if (!imgKey || seenImgKeys.has(imgKey)) {
        resolvedImage = `/api/news/unique-cover/${encodeURIComponent(rawArt.id)}.svg?title=${encodeURIComponent(
          rawArt.title.slice(0, 90),
        )}&cat=${encodeURIComponent(rawArt.categoryName || 'International')}`;
      } else {
        seenImgKeys.add(imgKey);
      }

      const catInfo = catLookup.get((rawArt.categoryId || '').toLowerCase());
      const matchTokens = new Set(
        [
          (rawArt.categoryId || '').toLowerCase(),
          (rawArt.categoryName || '').toLowerCase(),
          catInfo?.id || '',
          catInfo?.slug || '',
          catInfo?.name || '',
        ].filter(Boolean),
      );

      let resolvedAff: AffiliateProduct | undefined;
      if (rawArt.affiliateId) {
        resolvedAff = activeAffs.find((af) => af.id === rawArt.affiliateId);
      }
      if (!resolvedAff) {
        resolvedAff =
          prioritizedAffs.find(
            (af) =>
              Array.isArray(af.targetCategories) &&
              af.targetCategories.some((tc) => matchTokens.has(tc.toLowerCase())),
          ) ||
          prioritizedAffs.find(
            (af) =>
              Array.isArray(af.targetCategories) &&
              af.targetCategories.some((tc) => tc.toLowerCase() === 'all'),
          );
      }

      deduped.push({
        ...rawArt,
        featuredImage: resolvedImage,
        affiliateProduct: resolvedAff,
        viewCount: (rawArt.viewCount || 0) + (viewIncrements[rawArt.id] || 0),
      });
    }

    return deduped;
  }, [
    cloudArticles,
    cloudCategories,
    staffWorkspace.articles,
    staffWorkspace.categories,
    staffWorkspace.deletedArticleIds,
    viewIncrements,
    hiddenArticleIds,
    affiliateLinks,
  ]);

  const articles = useMemo(
    () => allArticles.filter((a) => a.status !== 'draft'),
    [allArticles],
  );

  const categories = useMemo(() => {
    const hiddenSet = new Set([...hiddenCategoryIds, ...staffWorkspace.deletedCategoryIds]);
    const seedById = new Map(seedData.categories.map((c) => [c.id, c]));
    const mergedMap = new Map<string, Category>();

    for (const c of seedData.categories) {
      if (!hiddenSet.has(c.id)) mergedMap.set(c.id, c);
    }
    for (const c of cloudCategories) {
      if (hiddenSet.has(c.id)) continue;
      const base = seedById.get(c.id);
      mergedMap.set(c.id, {
        ...(base || {}),
        ...c,
        subCategories: c.subCategories || base?.subCategories,
      });
    }
    for (const c of Object.values(staffWorkspace.categories)) {
      if (!c || !c.id || hiddenSet.has(c.id)) continue;
      const base = mergedMap.get(c.id) || seedById.get(c.id);
      mergedMap.set(c.id, {
        ...(base || {}),
        ...c,
        subCategories: c.subCategories || base?.subCategories,
      });
    }

    return Array.from(mergedMap.values())
      .map((c) => ({
        ...c,
        postCount: allArticles.filter(
          (a) => a.categoryId === c.id || a.categoryId === c.slug || a.categoryName === c.name,
        ).length,
      }))
      .sort((a, b) => (a.order || 99) - (b.order || 99));
  }, [cloudCategories, staffWorkspace.categories, staffWorkspace.deletedCategoryIds, hiddenCategoryIds, allArticles]);

  const breakingNews = useMemo(() => {
    const hiddenSet = new Set([...hiddenBreakingIds, ...staffWorkspace.deletedBreakingIds]);
    const mergedMap = new Map<string, BreakingItem>();
    for (const b of seedData.breakingNews) {
      if (!hiddenSet.has(b.id)) mergedMap.set(b.id, b);
    }
    for (const b of cloudBreaking) {
      if (!hiddenSet.has(b.id)) mergedMap.set(b.id, b);
    }
    for (const b of Object.values(staffWorkspace.breakingNews)) {
      if (b && b.id && !hiddenSet.has(b.id)) mergedMap.set(b.id, b);
    }

    const nowMs = Date.now();
    const linkedArticleIds = new Set(
      Array.from(mergedMap.values())
        .map((b) => b.articleId)
        .filter((id): id is string => Boolean(id)),
    );
    for (const art of allArticles) {
      if (art.status === 'draft' || !art.isBreaking) continue;
      if (linkedArticleIds.has(art.id)) continue;
      const autoId = `auto-brk-${art.id}`;
      if (hiddenSet.has(autoId)) continue;
      const pubMs = Date.parse(art.publishedAt || '');
      if (Number.isFinite(pubMs) && nowMs - pubMs < ALERT_TTL_MS && nowMs >= pubMs - 60000) {
        mergedMap.set(autoId, {
          id: autoId,
          title: art.title,
          articleId: art.id,
          articleSlug: art.slug,
          priority: 1,
          isActive: true,
          createdAt: art.publishedAt,
          startTime: art.publishedAt,
          expiresAt: new Date(pubMs + ALERT_TTL_MS).toISOString(),
        });
      }
    }

    return Array.from(mergedMap.values()).sort((a, b) => {
      const tA = Date.parse(a.createdAt || a.startTime || a.expiresAt || '0') || 0;
      const tB = Date.parse(b.createdAt || b.startTime || b.expiresAt || '0') || 0;
      if (tB !== tA) return tB - tA;
      return (a.priority || 1) - (b.priority || 1);
    });
  }, [cloudBreaking, staffWorkspace.breakingNews, staffWorkspace.deletedBreakingIds, hiddenBreakingIds, allArticles]);

  const adSlots = useMemo(() => {
    const mergedMap = new Map<string, AdSlot>();
    for (const slot of seedData.adSlots) {
      mergedMap.set(slot.id, slot);
    }
    for (const slot of cloudAdSlots) {
      const existing = mergedMap.get(slot.id);
      mergedMap.set(slot.id, { ...(existing || {}), ...slot });
    }
    for (const slot of Object.values(staffWorkspace.adSlots)) {
      if (!slot || !slot.id) continue;
      const existing = mergedMap.get(slot.id);
      mergedMap.set(slot.id, { ...(existing || {}), ...slot });
    }
    return Array.from(mergedMap.values()).sort(
      (a, b) => (a.priority ?? 99) - (b.priority ?? 99),
    );
  }, [cloudAdSlots, staffWorkspace.adSlots]);

  const homepageSections = useMemo(() => {
    const mergedMap = new Map<string, HomepageSection>();
    for (const sec of seedData.homepageSections) {
      mergedMap.set(sec.id, sec);
    }
    for (const sec of cloudSections) {
      const existing = mergedMap.get(sec.id);
      mergedMap.set(sec.id, { ...(existing || {}), ...sec });
    }
    for (const sec of Object.values(staffWorkspace.homepageSections)) {
      if (!sec || !sec.id) continue;
      const existing = mergedMap.get(sec.id);
      mergedMap.set(sec.id, { ...(existing || {}), ...sec });
    }
    return Array.from(mergedMap.values()).sort((a, b) => (a.order || 99) - (b.order || 99));
  }, [cloudSections, staffWorkspace.homepageSections]);

  const settings = useMemo<SiteSettings>(() => {
    const defaults: SiteSettings = {
      ...seedData.settings,
      allAdsEnabled: seedData.settings.allAdsEnabled !== false,
      autoSeoSubmit: false,
      googleNewsEnabled: true,
      gscVerificationTag: '',
      sitemapUrl: '/sitemap.xml',
    };
    return {
      ...defaults,
      ...(cloudSettings || {}),
      ...(staffWorkspace.portalSettings || {}),
    };
  }, [cloudSettings, staffWorkspace.portalSettings]);

  const allArticlesRef = useRef(allArticles);
  allArticlesRef.current = allArticles;
  const usaSeoPluginsRef = useRef(usaSeoPlugins);
  usaSeoPluginsRef.current = usaSeoPlugins;

  useEffect(() => {
    applyDynamicSeoAndSchema({
      route,
      routeParam,
      settings,
      articles,
      usaPlugins: usaSeoPlugins,
    });
  }, [route, routeParam, settings, articles, usaSeoPlugins]);

  const comments = useMemo(() => {
    const deletedSet = new Set(staffWorkspace.deletedCommentIds);
    const mergedMap = new Map<string, CommentItem>();
    for (const c of [...cloudComments, ...localComments]) {
      if (!deletedSet.has(c.id) && !mergedMap.has(c.id)) {
        const overrideStatus = staffWorkspace.commentStatuses[c.id];
        mergedMap.set(c.id, overrideStatus ? { ...c, status: overrideStatus } : c);
      }
    }
    return Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [cloudComments, localComments, staffWorkspace.commentStatuses, staffWorkspace.deletedCommentIds]);

  const seoSubmissions = useMemo(() => {
    const deletedSet = new Set(staffWorkspace.deletedSeoIds);
    const merged = new Map<string, SeoSubmission>();
    for (const s of firestoreSeoSubmissions) {
      if (!deletedSet.has(s.id)) merged.set(s.id, s);
    }
    for (const s of Object.values(staffWorkspace.seoSubmissions)) {
      if (s && s.id && !deletedSet.has(s.id)) merged.set(s.id, s);
    }
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    );
  }, [firestoreSeoSubmissions, staffWorkspace.seoSubmissions, staffWorkspace.deletedSeoIds]);

  const auditLogs = useMemo(() => {
    return [...firestoreAuditLogs, ...staffAuditLogs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [firestoreAuditLogs, staffAuditLogs]);

  const navigate = (nextRoute: PageRoute, param = '') => {
    setRoute(nextRoute);
    setRouteParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      let url = '/';
      if (nextRoute === 'epaper') url = '/epaper';
      else if (nextRoute === 'latest') url = '/latest';
      else if (nextRoute === 'photo-gallery') url = '/photos';
      else if (nextRoute === 'video') url = '/videos';
      else if (nextRoute === 'breaking') url = '/breaking';
      else if (nextRoute === 'admin') url = '/admin';
      else if (nextRoute === 'category') {
        const [catSlug, subPart] = param.split('::');
        url = subPart
          ? `/category/${encodeURIComponent(catSlug)}?sub=${encodeURIComponent(subPart)}`
          : `/category/${encodeURIComponent(catSlug)}`;
      }
      else if (nextRoute === 'article') url = `/article/${encodeURIComponent(param)}`;
      else if (nextRoute === 'search')
        url = param ? `/search?q=${encodeURIComponent(param)}` : '/search';
      else if (nextRoute !== 'home') url = `/${nextRoute}`;

      if (window.location.pathname + window.location.search !== url) {
        window.history.pushState(null, '', url);
      }
    } catch {
      // ignore history errors
    }
  };

  const callStaffAction = useCallback(
    async (action: string, payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> => {
      if (!staffToken || !staffSession) {
        return { ok: false, error: 'Staff session required' };
      }
      try {
        const res = await fetch('/api/staff/action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify({ action, payload }),
        });
        const data = await res.json();
        if (res.status === 401) {
          setStaffToken(null);
          setStaffSession(null);
          showToast('Staff session expired. Please sign in again.');
          return { ok: false, error: data.error || 'Session expired' };
        }
        if (!res.ok) {
          showToast(data.error || 'Permission denied for your staff role');
          return { ok: false, error: data.error || 'Permission denied' };
        }
        if (data.workspace) {
          applyWorkspaceResponse(data.workspace);
        }
        return { ok: true };
      } catch {
        showToast('Network error communicating with newsroom server');
        return { ok: false, error: 'Network error' };
      }
    },
    [staffToken, staffSession, applyWorkspaceResponse, showToast],
  );

  const hasStaffTabAccess = useCallback(
    (tab: string) => {
      if (!staffSession || !staffToken) return false;
      return Boolean(STAFF_ROLE_META[staffSession.role]?.allowedTabs.includes(tab));
    },
    [staffSession, staffToken],
  );

  const loginStaff = async (
    username: string,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    setStaffAuthLoading(true);
    try {
      const res = await fetch('/api/staff/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.token || !data.staff) {
        return { ok: false, error: data.error || 'Invalid username or password' };
      }
      setStaffToken(String(data.token));
      setStaffSession(data.staff as StaffSession);
      const roleLabel = STAFF_ROLE_META[(data.staff as StaffSession).role]?.label || 'Staff';
      showToast(`Signed in as ${data.staff.name} (${roleLabel})`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach newsroom authentication server' };
    } finally {
      setStaffAuthLoading(false);
    }
  };

  const logoutStaff = useCallback(() => {
    setStaffToken(null);
    setStaffSession(null);
    if (route === 'admin' && !isAdmin) {
      navigate('home');
    }
    showToast('Signed out from staff workspace');
  }, [route, isAdmin, showToast]);

  const logAuditEvent = useCallback(
    async (action: string, target: string, details?: string) => {
      if (!authUser || !isAdmin) return;
      const logId = sanitizeId(`log-${Date.now()}-${Math.floor(Math.random() * 1000)}`, 'log');
      const path = `audit_logs/${logId}`;
      try {
        await setDoc(doc(db, 'audit_logs', logId), {
          id: logId,
          action: action.slice(0, 120),
          target: target.slice(0, 240),
          ...(details ? { details: details.slice(0, 600) } : {}),
          actorUid: authUser.uid,
          actorEmail: (authUser.email || 'admin@alamivo.com').slice(0, 200),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log write warning:', path, err);
      }
    },
    [authUser, isAdmin],
  );

  const submitSeoUrl = useCallback(
    async (
      target: string,
      url: string,
      mode: 'auto' | 'manual',
      articleId?: string,
      articleTitle?: string,
    ) => {
      const canStaffSeo = hasStaffTabAccess('seo');
      if ((!authUser || !isAdmin) && !canStaffSeo) {
        if (mode === 'manual') showToast('Permission denied: GSC & SEO access required');
        return;
      }

      let statusLabel = 'Submitted & Indexed';
      try {
        const resp = await fetch('/api/seo/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target, url, articleTitle }),
        });
        if (resp.ok) {
          const json = await resp.json();
          if (json.status) statusLabel = String(json.status);
        }
      } catch {
        statusLabel = 'Queued for Crawl';
      }

      const subId = sanitizeId(`seo-${Date.now()}-${Math.floor(Math.random() * 1000)}`, 'seo');
      if (canStaffSeo && !isAdmin) {
        const res = await callStaffAction('save_seo_submission', {
          id: subId,
          target: target.slice(0, 80),
          url: url.slice(0, 500),
          status: statusLabel.slice(0, 60),
          mode,
          ...(articleId ? { articleId: articleId.slice(0, 128) } : {}),
          ...(articleTitle ? { articleTitle: articleTitle.slice(0, 300) } : {}),
          submittedAt: new Date().toISOString(),
        });
        if (res.ok && mode === 'manual') showToast(`Submitted to ${target}`);
        return;
      }

      const path = `seo_submissions/${subId}`;
      try {
        await setDoc(doc(db, 'seo_submissions', subId), {
          id: subId,
          target: target.slice(0, 80),
          url: url.slice(0, 500),
          status: statusLabel.slice(0, 60),
          mode,
          ...(articleId ? { articleId: articleId.slice(0, 128) } : {}),
          ...(articleTitle ? { articleTitle: articleTitle.slice(0, 300) } : {}),
          submittedAt: serverTimestamp(),
        });
        if (mode === 'manual') {
          showToast(`Submitted to ${target}`);
          void logAuditEvent('SEO_SUBMIT', target, `${url} (${statusLabel})`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [authUser, isAdmin, hasStaffTabAccess, callStaffAction, logAuditEvent, showToast],
  );

  const deleteSeoSubmission = async (subId: string) => {
    const canStaffSeo = hasStaffTabAccess('seo');
    if ((!authUser || !isAdmin) && !canStaffSeo) {
      showToast('Permission denied');
      return;
    }
    const cleanId = sanitizeId(subId, 'seo');
    if (canStaffSeo && !isAdmin) {
      const res = await callStaffAction('delete_seo_submission', { id: cleanId });
      if (res.ok) showToast('SEO submission record removed');
      return;
    }
    const path = `seo_submissions/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'seo_submissions', cleanId));
      showToast('SEO submission record removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const toggleBookmark = (articleId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(articleId);
      const next = exists ? prev.filter((id) => id !== articleId) : [articleId, ...prev];
      const bounded = next.slice(0, 100);
      writeLocalArray('alamivo_saved_ids', bounded);
      if (authUser && authUser.emailVerified) {
        updateDoc(doc(db, 'users', authUser.uid), {
          savedIds: bounded,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast(exists ? 'Removed from saved articles' : 'Article saved to your bookmarks');
      return bounded;
    });
  };

  const addComment = (articleId: string, articleTitle: string, name: string, content: string) => {
    const id = sanitizeId(`comm-${Date.now()}`, 'comm');
    const cleanName = name.trim().slice(0, 100);
    const cleanContent = content.trim().slice(0, 2000);
    if (!cleanName || !cleanContent) return;

    if (authUser && authUser.emailVerified) {
      const path = `comments/${id}`;
      setDoc(doc(db, 'comments', id), {
        id,
        articleId: articleId.slice(0, 128),
        articleTitle: articleTitle.slice(0, 300),
        authorUid: authUser.uid,
        name: cleanName,
        content: cleanContent,
        status: 'approved',
        createdAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, path);
      });
      return;
    }

    const item: CommentItem = {
      id,
      articleId,
      articleTitle,
      name: cleanName,
      content: cleanContent,
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
    setLocalComments((prev) => {
      const next = [item, ...prev];
      try {
        localStorage.setItem('alamivo_comments', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const updateCommentStatus = async (commentId: string, status: 'approved' | 'pending') => {
    const canStaffMod = hasStaffTabAccess('comments');
    if ((!authUser || !isAdmin) && !canStaffMod) {
      showToast('Permission denied: Comments Moderator access required');
      return;
    }
    if (canStaffMod && !isAdmin) {
      const res = await callStaffAction('update_comment', { id: commentId, status });
      if (res.ok) showToast(status === 'approved' ? 'Comment approved' : 'Comment placed on hold');
      return;
    }
    const isCloud = cloudComments.some((c) => c.id === commentId);
    if (isCloud) {
      const path = `comments/${commentId}`;
      try {
        await updateDoc(doc(db, 'comments', commentId), { status });
        void logAuditEvent('COMMENT_STATUS', commentId, `Status set to ${status}`);
        showToast(status === 'approved' ? 'Comment approved' : 'Comment placed on hold');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      return;
    }
    setLocalComments((prev) => {
      const next = prev.map((c) => (c.id === commentId ? { ...c, status } : c));
      try {
        localStorage.setItem('alamivo_comments', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    showToast(status === 'approved' ? 'Comment approved' : 'Comment placed on hold');
  };

  const deleteComment = async (commentId: string) => {
    const canStaffMod = hasStaffTabAccess('comments');
    if ((!authUser || !isAdmin) && !canStaffMod) {
      showToast('Permission denied: Comments Moderator access required');
      return;
    }
    if (canStaffMod && !isAdmin) {
      const res = await callStaffAction('delete_comment', { id: commentId });
      if (res.ok) showToast('Comment deleted');
      return;
    }
    const isCloud = cloudComments.some((c) => c.id === commentId);
    if (isCloud) {
      const path = `comments/${commentId}`;
      try {
        await deleteDoc(doc(db, 'comments', commentId));
        void logAuditEvent('COMMENT_DELETE', commentId);
        showToast('Comment deleted');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      return;
    }
    setLocalComments((prev) => {
      const next = prev.filter((c) => c.id !== commentId);
      try {
        localStorage.setItem('alamivo_comments', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    showToast('Comment deleted');
  };

  const incrementView = useCallback((articleId: string) => {
    setViewIncrements((prev) => {
      const next = { ...prev, [articleId]: (prev[articleId] || 0) + 1 };
      try {
        localStorage.setItem('alamivo_view_increments', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setAnalytics((prev) => {
      const p = prev.periods || DEFAULT_PERIODS;
      const next: AnalyticsSnapshot = {
        ...prev,
        periods: {
          ...p,
          today: { ...p.today, views: (p.today?.views || 0) + 1 },
          week: { ...p.week, views: (p.week?.views || 0) + 1 },
          month: { ...p.month, views: (p.month?.views || 0) + 1 },
          year: { ...p.year, views: (p.year?.views || 0) + 1 },
        },
      };
      try {
        localStorage.setItem('alamivo_analytics_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'view' }),
    }).catch(() => {});
  }, []);

  const recordAdImpression = useCallback((slotId: string) => {
    setAnalytics((prev) => {
      const slotCur = prev.slotStats[slotId] || { impressions: 0, clicks: 0 };
      const p = prev.periods || DEFAULT_PERIODS;
      const next: AnalyticsSnapshot = {
        ...prev,
        adImpressions: prev.adImpressions + 1,
        periods: {
          ...p,
          today: { ...p.today, adImpressions: (p.today?.adImpressions || 0) + 1 },
          week: { ...p.week, adImpressions: (p.week?.adImpressions || 0) + 1 },
          month: { ...p.month, adImpressions: (p.month?.adImpressions || 0) + 1 },
          year: { ...p.year, adImpressions: (p.year?.adImpressions || 0) + 1 },
        },
        slotStats: {
          ...prev.slotStats,
          [slotId]: { ...slotCur, impressions: slotCur.impressions + 1 },
        },
      };
      try {
        localStorage.setItem('alamivo_analytics_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'ad_impression', slotId }),
    }).catch(() => {});
  }, []);

  const recordAdClick = useCallback((slotId: string) => {
    setAnalytics((prev) => {
      const slotCur = prev.slotStats[slotId] || { impressions: 0, clicks: 0 };
      const p = prev.periods || DEFAULT_PERIODS;
      const next: AnalyticsSnapshot = {
        ...prev,
        adClicks: prev.adClicks + 1,
        periods: {
          ...p,
          today: { ...p.today, adClicks: (p.today?.adClicks || 0) + 1 },
          week: { ...p.week, adClicks: (p.week?.adClicks || 0) + 1 },
          month: { ...p.month, adClicks: (p.month?.adClicks || 0) + 1 },
          year: { ...p.year, adClicks: (p.year?.adClicks || 0) + 1 },
        },
        slotStats: {
          ...prev.slotStats,
          [slotId]: { ...slotCur, clicks: slotCur.clicks + 1 },
        },
      };
      try {
        localStorage.setItem('alamivo_analytics_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'ad_click', slotId }),
    }).catch(() => {});
  }, []);

  const recordAffiliateClick = useCallback((affiliateId: string) => {
    setCloudAffiliates((prev) =>
      prev.map((a) =>
        a.id === affiliateId ? { ...a, clicksCount: (a.clicksCount || 0) + 1 } : a,
      ),
    );
    setStaffWorkspace((prev) => {
      const existing = prev.affiliateLinks[affiliateId];
      if (!existing) return prev;
      return {
        ...prev,
        affiliateLinks: {
          ...prev.affiliateLinks,
          [affiliateId]: { ...existing, clicksCount: (existing.clicksCount || 0) + 1 },
        },
      };
    });
    fetch('/api/workspace/affiliate-click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ affiliateId }),
    }).catch(() => {});
  }, []);

  const signInWithGoogle = async () => {
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const adminFlag = isAdminEmail(user.email, user.emailVerified);
      showToast(
        adminFlag ? 'Signed in as ALAMIVO Admin' : `Welcome, ${user.displayName || 'Reader'}!`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not complete Google Sign-In');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const updateReader = async (partial: Partial<ReaderProfile>) => {
    setReader((prev) => (prev ? { ...prev, ...partial } : prev));
    if (authUser && authUser.emailVerified) {
      const userPath = `users/${authUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', authUser.uid), {
          ...(partial.displayName !== undefined
            ? { displayName: partial.displayName.slice(0, 120) }
            : {}),
          ...(partial.phone !== undefined ? { phone: partial.phone.slice(0, 40) } : {}),
          ...(partial.location !== undefined ? { location: partial.location.slice(0, 120) } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    }
  };

  const logoutReader = async () => {
    try {
      await signOut(auth);
      setReader(null);
      setStaffToken(null);
      setStaffSession(null);
      if (route === 'admin') {
        navigate('home');
      }
      showToast('Signed out successfully');
    } catch {
      showToast('Sign out failed');
    }
  };

  const saveUsaSeoPluginSettings = useCallback(
    async (patch: Partial<UsaSeoPluginsConfig>) => {
      const canStaffSeo = hasStaffTabAccess('seo') || hasStaffTabAccess('editor');
      if ((!authUser || !isAdmin) && !canStaffSeo) {
        showToast('Permission denied: Admin or authorized Editor access required');
        return;
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isAdmin && authUser) {
        const idToken = await authUser.getIdToken();
        headers.Authorization = `Bearer ${idToken}`;
      } else if (staffToken) {
        headers.Authorization = `Bearer ${staffToken}`;
      }
      try {
        const res = await fetch('/api/seo/plugins', {
          method: 'POST',
          headers,
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = (await res.json()) as UsaSeoPluginsConfig;
          setUsaSeoPlugins((prev) => ({ ...prev, ...updated }));
          if (typeof patch.autoNewsSearchEnabled === 'boolean') {
            showToast(
              patch.autoNewsSearchEnabled
                ? 'Automatic Top-100 News Search ON (30m cycle)'
                : 'Automatic News Search turned OFF',
            );
          } else {
            showToast('USA Traffic & SEO Plugin settings saved');
          }
        }
      } catch {
        showToast('Failed to update SEO & Automation settings');
      }
    },
    [authUser, isAdmin, staffToken, hasStaffTabAccess, showToast],
  );

  const triggerIndexNowPing = useCallback(
    async (urls?: string[]): Promise<{ ok: boolean; status: string }> => {
      try {
        const res = await fetch('/api/seo/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls }),
        });
        const data = await res.json();
        if (res.ok) {
          setUsaSeoPlugins((prev) => ({
            ...prev,
            lastIndexNowPingAt: data.timestamp || new Date().toISOString(),
            lastIndexNowStatus: data.status || 'Dispatched',
          }));
          return { ok: true, status: String(data.status || 'Dispatched') };
        }
        return { ok: false, status: String(data.error || 'Ping failed') };
      } catch {
        return { ok: false, status: 'Network error' };
      }
    },
    [],
  );

  const publishArticle = useCallback(
    async (
      article: Article,
      addToBreaking = false,
    ): Promise<{ ok: boolean; reason?: string }> => {
      const canStaffEdit = hasStaffTabAccess('editor');
      if ((!authUser || !isAdmin) && !canStaffEdit) {
        const reason = 'Editorial authorization required to publish articles';
        showToast(reason);
        return { ok: false, reason };
      }

      const cleanId = sanitizeId(article.id, 'art');
      const existingById = allArticlesRef.current.some((a) => a.id === cleanId);

      // Zero Duplicate Posts & Zero Duplicate Images Enforcement
      if (!existingById) {
        const dupPost = findDuplicateArticle(
          {
            id: cleanId,
            title: article.title,
            slug: article.slug,
            sourceUrl: article.sourceUrl,
          },
          allArticlesRef.current,
        );
        if (dupPost.isDuplicate) {
          const reason = dupPost.reason || 'Duplicate story already published on ALAMIVO';
          showToast(`Blocked duplicate post: ${reason}`);
          return { ok: false, reason };
        }
      }

      if (!existingById) {
        const trimmedImg = (article.featuredImage || '').trim();
        const normImg = normalizeImageKey(trimmedImg);
        if (
          !trimmedImg ||
          normImg === normalizeImageKey('/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png') ||
          normImg.includes('hero_dhaka_metro_1795069583224') ||
          normImg.includes('bangladesh_news_banner_with_river_sunrise')
        ) {
          const reason = 'Original generated or uploaded cover image is required (default image blocked)';
          showToast(reason);
          return { ok: false, reason };
        }
      }

      if (article.featuredImage) {
        const dupImgArt = findDuplicateImageArticle(
          article.featuredImage,
          allArticlesRef.current,
          cleanId,
        );
        if (dupImgArt) {
          const reason = `Duplicate image blocked: already used in "${dupImgArt.title.slice(0, 55)}"`;
          showToast(reason);
          return { ok: false, reason };
        }
      }

      const matchedCategoryForSeo = categoriesRef.current.find(
        (c) => c.id === article.categoryId || c.name === article.categoryName,
      );
      const seoArticle = enrichArticleWithAutoOnPageSeo(article, matchedCategoryForSeo);

      const safeContent =
        seoArticle.content.trim().length >= 10
          ? seoArticle.content.trim().slice(0, 50000)
          : `${seoArticle.content.trim()} — ALAMIVO editorial report.`.slice(0, 50000);

      const basePayload = {
        id: cleanId,
        title: seoArticle.title.trim().slice(0, 300),
        slug: (seoArticle.slug || cleanId).slice(0, 220),
        excerpt: (seoArticle.excerpt || safeContent.slice(0, 160)).slice(0, 800),
        content: safeContent,
        categoryId: (seoArticle.categoryId || 'bangladesh').slice(0, 80),
        categoryName: (seoArticle.categoryName || 'Bangladesh').slice(0, 80),
        authorId: (authUser?.uid || staffSession?.id || 'staff').slice(0, 128),
        authorName: (seoArticle.authorName || staffSession?.name || 'ALAMIVO Desk').slice(0, 120),
        ...(seoArticle.authorDesignation
          ? { authorDesignation: seoArticle.authorDesignation.slice(0, 120) }
          : {}),
        featuredImage: seoArticle.featuredImage.trim().slice(0, 600),
        ...(seoArticle.videoUrl ? { videoUrl: seoArticle.videoUrl.slice(0, 600) } : {}),
        ...(seoArticle.affiliateId ? { affiliateId: seoArticle.affiliateId.slice(0, 128) } : {}),
        ...(seoArticle.imageAlt ? { imageAlt: seoArticle.imageAlt.slice(0, 300) } : {}),
        ...(seoArticle.imageCaption ? { imageCaption: seoArticle.imageCaption.slice(0, 400) } : {}),
        ...(seoArticle.imagePhotographer
          ? { imagePhotographer: seoArticle.imagePhotographer.slice(0, 120) }
          : {}),
        status: (seoArticle.status === 'draft' ? 'draft' : 'published') as 'published' | 'draft',
        isBreaking: Boolean(seoArticle.isBreaking),
        isFeatured: Boolean(seoArticle.isFeatured),
        isTrending: Boolean(seoArticle.isTrending),
        isPinned: Boolean(seoArticle.isPinned),
        viewCount: Math.max(0, Number(seoArticle.viewCount || 1)),
        readingTimeMinutes: Math.max(1, Number(seoArticle.readingTimeMinutes || 1)),
        tags: (seoArticle.tags || [])
          .map((t) => t.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 10),
        ...(seoArticle.seoTitle ? { seoTitle: seoArticle.seoTitle.slice(0, 300) } : {}),
        ...(seoArticle.seoDescription ? { seoDescription: seoArticle.seoDescription.slice(0, 500) } : {}),
      };

      const nowIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + ALERT_TTL_MS).toISOString();

      const syncDedupeAndIndexNow = (publishedSlug: string) => {
        fetch('/api/news/register-published', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: cleanId,
            title: basePayload.title,
            slug: publishedSlug,
            sourceUrl: article.sourceUrl,
            sourceName: article.sourceName,
            imageUrl: basePayload.featuredImage,
            imageHash: article.imageHash,
            categoryId: basePayload.categoryId,
            categoryName: basePayload.categoryName,
            excerpt: basePayload.excerpt,
            videoUrl: basePayload.videoUrl,
            publishedAt: nowIso,
          }),
        }).catch(() => {});

        if (
          settings.autoSeoSubmit === true &&
          usaSeoPluginsRef.current.indexNowInstantPing &&
          basePayload.status === 'published'
        ) {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://alamivo.com';
          void triggerIndexNowPing([`${origin}/article/${encodeURIComponent(publishedSlug)}`]);
        }
      };

      // Staff Editor Path (Server Role Enforced)
      if (canStaffEdit && !isAdmin) {
        const isExisting = Boolean(staffWorkspace.articles[cleanId]) || existingById;
        const res = await callStaffAction('save_article', {
          ...basePayload,
          publishedAt: article.publishedAt || nowIso,
          updatedAt: nowIso,
        });
        if (!res.ok) return { ok: false, reason: res.error || 'Staff save failed' };

        if (basePayload.status === 'published' && (!isExisting || addToBreaking)) {
          const alertId = sanitizeId(`brk-${cleanId.slice(-24)}-${Date.now()}`, 'brk');
          await callStaffAction('save_breaking', {
            id: alertId,
            title: basePayload.title,
            articleId: cleanId,
            articleSlug: basePayload.slug,
            priority: 1,
            isActive: true,
            createdAt: nowIso,
            expiresAt: expiresAtIso,
          });
        }

        if (basePayload.status === 'published' && (!isExisting || addToBreaking || basePayload.isBreaking)) {
          sendBrowserAlert('ALAMIVO News Alert', basePayload.title);
        }

        syncDedupeAndIndexNow(basePayload.slug);

        if (settings.autoSeoSubmit && basePayload.status === 'published') {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://alamivo.com';
          const articleUrl = `${origin}/article/${encodeURIComponent(basePayload.slug)}`;
          fetch('/api/seo/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              target: settings.googleNewsEnabled !== false ? 'Google Search Console & Google News (US)' : 'Google Search Console',
              url: articleUrl,
              articleTitle: basePayload.title,
            }),
          }).catch(() => {});
        }

        showToast(isExisting ? 'Article updated live' : 'Article published live (12h Alert active)');
        return { ok: true };
      }

      // Primary Admin Firestore Path
      const artPath = `articles/${cleanId}`;
      try {
        const ref = doc(db, 'articles', cleanId);
        const snap = await getDoc(ref);
        const isUpdate = snap.exists();
        if (isUpdate) {
          await updateDoc(ref, {
            ...basePayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...basePayload,
            publishedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (hiddenArticleIds.includes(cleanId)) {
          const nextHidden = hiddenArticleIds.filter((id) => id !== cleanId);
          setHiddenArticleIds(nextHidden);
          writeLocalArray('alamivo_hidden_articles', nextHidden);
        }

        if (basePayload.status === 'published' && (!isUpdate || addToBreaking)) {
          const alertId = sanitizeId(`brk-${Date.now()}-${Math.floor(Math.random() * 1000)}`, 'brk');
          const brkPath = `breaking_news/${alertId}`;
          try {
            await setDoc(doc(db, 'breaking_news', alertId), {
              id: alertId,
              title: article.title.trim().slice(0, 300),
              articleId: cleanId,
              articleSlug: basePayload.slug,
              priority: 1,
              isActive: true,
              expiresAt: Timestamp.fromMillis(Date.now() + ALERT_TTL_MS),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (brkErr) {
            handleFirestoreError(brkErr, OperationType.CREATE, brkPath);
          }
        }

        if (basePayload.status === 'published' && (!isUpdate || addToBreaking || basePayload.isBreaking)) {
          sendBrowserAlert('ALAMIVO News Alert', basePayload.title);
        }

        syncDedupeAndIndexNow(basePayload.slug);

        void logAuditEvent(
          isUpdate ? 'ARTICLE_UPDATE' : 'ARTICLE_PUBLISH',
          basePayload.title,
          `Category: ${basePayload.categoryName} · Status: ${basePayload.status}`,
        );

        if (settings.autoSeoSubmit && basePayload.status === 'published') {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://alamivo.com';
          const articleUrl = `${origin}/article/${encodeURIComponent(basePayload.slug)}`;
          void submitSeoUrl(
            settings.googleNewsEnabled !== false
              ? 'Google Search Console & Google News (US)'
              : 'Google Search Console',
            articleUrl,
            'auto',
            cleanId,
            basePayload.title,
          );
        }

        showToast(isUpdate ? 'Article updated live' : 'Article published live (12h Alert active)');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, artPath);
      }
    },
    [
      authUser,
      isAdmin,
      staffSession,
      staffWorkspace.articles,
      hiddenArticleIds,
      settings.autoSeoSubmit,
      settings.googleNewsEnabled,
      hasStaffTabAccess,
      callStaffAction,
      logAuditEvent,
      submitSeoUrl,
      triggerIndexNowPing,
      showToast,
    ],
  );

  const publishArticleRef = useRef(publishArticle);
  publishArticleRef.current = publishArticle;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const logAuditEventRef = useRef(logAuditEvent);
  logAuditEventRef.current = logAuditEvent;

  const clearBatchLog = useCallback(() => {
    if (batchRunningRef.current) return;
    setBatchAutoPostState({
      running: false,
      total: 0,
      completed: 0,
      succeeded: 0,
      skipped: 0,
      failed: 0,
      currentTitle: '',
      jobs: [],
    });
  }, []);

  const startBackgroundBatchPost = useCallback(
    (
      items: DiscoveredWirePost[],
      options?: {
        fallbackCategoryId?: string;
        authorName?: string;
        authorDesignation?: string;
        generateAiImages?: boolean;
      },
    ) => {
      if (items.length === 0) {
        showToast('No posts available to publish');
        return;
      }
      if (batchRunningRef.current) {
        showToast('Background auto-posting is already running');
        return;
      }

      batchRunningRef.current = true;
      const initialJobs: BatchPostJobItem[] = items.map((item) => ({
        id: item.id,
        title: item.title,
        sourceName: item.sourceName,
        sourceUrl: item.link,
        status: 'queued',
        reason: 'Waiting in queue',
        updatedAt: new Date().toISOString(),
      }));

      setBatchAutoPostState({
        running: true,
        total: items.length,
        completed: 0,
        succeeded: 0,
        skipped: 0,
        failed: 0,
        currentTitle: items[0].title,
        jobs: initialJobs,
      });
      showToast(`Started auto-posting ${items.length} stories in the background`);

      void (async () => {
        let succeeded = 0;
        let skipped = 0;
        let failed = 0;
        let jobsState: BatchPostJobItem[] = [...initialJobs];

        const cats = categoriesRef.current;
        const fallbackCat =
          cats.find((c) => c.id === options?.fallbackCategoryId) || cats[0];

        // Track every existing image & title/source in this batch + site so zero duplicates slip through
        const sessionUsedImages = new Set<string>(
          allArticlesRef.current.map((a) => normalizeImageKey(a.featuredImage)).filter(Boolean),
        );
        const sessionTitles: Article[] = [...allArticlesRef.current];

        const patchJob = (
          index: number,
          completedCount: number,
          currentTitle: string,
          patch: Partial<BatchPostJobItem>,
        ) => {
          jobsState = jobsState.map((j, idx) =>
            idx === index ? { ...j, ...patch, updatedAt: new Date().toISOString() } : j,
          );
          setBatchAutoPostState({
            running: true,
            total: items.length,
            completed: completedCount,
            succeeded,
            skipped,
            failed,
            currentTitle,
            jobs: jobsState,
          });
        };

        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          patchJob(i, i, item.title, {
            status: 'checking',
            reason: 'Checking for duplicate headline, source URL & archive match...',
          });

          // Step 1: Local duplicate check before calling AI
          const localDup = findDuplicateArticle(
            { title: item.title, sourceUrl: item.link },
            sessionTitles,
          );
          if (localDup.isDuplicate) {
            skipped += 1;
            patchJob(i, i + 1, item.title, {
              status: 'skipped',
              reason: `Skipped: ${localDup.reason}`,
            });
            continue;
          }

          // Step 2: Server dedupe registry check
          try {
            const chkRes = await fetch('/api/news/check-duplicate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: item.title,
                sourceUrl: item.link,
                clientArticles: sessionTitles.slice(0, 60).map((a) => ({
                  id: a.id,
                  title: a.title,
                  sourceUrl: a.sourceUrl,
                  featuredImage: a.featuredImage,
                })),
              }),
            });
            if (chkRes.ok) {
              const chkJson = (await chkRes.json()) as { isDuplicatePost?: boolean; reason?: string };
              if (chkJson.isDuplicatePost) {
                skipped += 1;
                patchJob(i, i + 1, item.title, {
                  status: 'skipped',
                  reason: `Skipped: ${chkJson.reason || 'Already published on server'}`,
                });
                continue;
              }
            }
          } catch {
            // proceed if check fails transiently
          }

          patchJob(i, i, item.title, {
            status: 'rewriting',
            reason: 'Rewriting copyright-free US SEO story & generating unique cover image...',
          });

          try {
            // Resilient AI rewrite with automatic exponential backoff (3 attempts)
            let json: Record<string, unknown> | null = null;
            let lastErr = '';
            for (let attempt = 1; attempt <= 3; attempt += 1) {
              try {
                const res = await fetch('/api/news/rewrite-and-publish', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    title: item.title,
                    summary: item.summary,
                    sourceUrl: item.link,
                    sourceImageUrl: item.imageUrl,
                    sourceName: item.sourceName,
                    categoryName: fallbackCat?.name || 'International',
                    generateImage: true,
                    usedImageUrls: Array.from(sessionUsedImages),
                  }),
                });
                const parsed = (await res.json()) as Record<string, unknown>;
                if (res.ok && parsed.rewritten) {
                  json = parsed;
                  break;
                }
                lastErr = String(parsed.error || `HTTP ${res.status}`);
              } catch (netErr) {
                lastErr = netErr instanceof Error ? netErr.message : 'Network error';
              }
              if (attempt < 3) {
                patchJob(i, i, item.title, {
                  status: 'rewriting',
                  reason: `Retrying rewrite attempt ${attempt + 1} (${lastErr})...`,
                });
                await new Promise((resolve) => setTimeout(resolve, 900 * attempt));
              }
            }

            if (!json || !json.rewritten) {
              failed += 1;
              patchJob(i, i + 1, item.title, {
                status: 'failed',
                reason: `Dropped: ${lastErr || 'AI rewrite returned empty content'}`,
              });
              continue;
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

            // Check rewritten headline as well against published headlines
            const rewrittenDup = findDuplicateArticle(
              { title: rw.headline, slug: rw.slug, sourceUrl: item.link },
              sessionTitles,
            );
            if (rewrittenDup.isDuplicate) {
              skipped += 1;
              patchJob(i, i + 1, item.title, {
                status: 'skipped',
                reason: `Skipped after rewrite: ${rewrittenDup.reason}`,
              });
              continue;
            }

            const matchedCat =
              cats.find(
                (c) =>
                  c.id.toLowerCase() === (rw.categoryId || '').toLowerCase() ||
                  c.name.toLowerCase() === (rw.categoryId || '').toLowerCase(),
              ) || fallbackCat;

            const chosenImage = String(json.generatedImageUrl || '').trim();
            const chosenNorm = normalizeImageKey(chosenImage);
            if (
              !chosenImage ||
              chosenNorm ===
                normalizeImageKey('/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png') ||
              chosenNorm.includes('hero_dhaka_metro_1795069583224') ||
              chosenNorm.includes('bangladesh_news_banner_with_river_sunrise') ||
              sessionUsedImages.has(chosenNorm)
            ) {
              skipped += 1;
              patchJob(i, i + 1, item.title, {
                status: 'skipped',
                reason: 'Skipped: Original unique cover image could not be verified without duplication',
              });
              continue;
            }

            patchJob(i, i, item.title, {
              status: 'publishing',
              reason: `Publishing "${rw.headline.slice(0, 50)}"...`,
            });

            const now = new Date().toISOString();
            const newArt: Article = {
              id: `art-wire-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
              title: rw.headline,
              slug: `${(rw.slug || 'story').slice(0, 56)}-${Date.now()}-${i}`,
              excerpt: rw.excerpt || rw.content.slice(0, 160),
              content: rw.content,
              categoryId: matchedCat?.id || 'international',
              categoryName: matchedCat?.name || 'International',
              authorId: 'admin',
              authorName: options?.authorName || 'ALAMIVO Newsroom Wire',
              authorDesignation: options?.authorDesignation || 'Global Desk',
              featuredImage: chosenImage,
              sourceUrl: item.link,
              sourceName: item.sourceName,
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

            const pubResult = await publishArticleRef.current(newArt, true);
            if (pubResult && !pubResult.ok) {
              skipped += 1;
              patchJob(i, i + 1, item.title, {
                status: 'skipped',
                reason: `Skipped on publish: ${pubResult.reason || 'Validation guard'}`,
              });
              continue;
            }

            sessionTitles.unshift(newArt);
            sessionUsedImages.add(normalizeImageKey(chosenImage));
            void logAuditEventRef.current(
              'AI_REWRITE_PUBLISH',
              newArt.title,
              `Auto-Post from ${item.sourceName}`,
            );
            succeeded += 1;
            const imgNote =
              json.imageSource === 'ai'
                ? 'Original AI image + SEO published'
                : json.imageSource === 'source-matched'
                  ? 'Source-matched photo + SEO published'
                  : `Published with unique editorial graphic (${json.imageError ? 'AI image quota fallback' : 'unique fallback'})`;
            patchJob(i, i + 1, item.title, {
              status: 'posted',
              reason: imgNote,
              publishedTitle: newArt.title,
              publishedSlug: newArt.slug,
              imageUrl: chosenImage,
              imageSource:
                (json.imageSource as 'ai' | 'source-matched' | 'unique-fallback') ||
                'source-matched',
            });
          } catch (err) {
            failed += 1;
            patchJob(i, i + 1, item.title, {
              status: 'failed',
              reason: `Dropped: ${err instanceof Error ? err.message : 'Unexpected processing error'}`,
            });
          }
        }

        batchRunningRef.current = false;
        setBatchAutoPostState({
          running: false,
          total: items.length,
          completed: items.length,
          succeeded,
          skipped,
          failed,
          currentTitle: '',
          jobs: jobsState,
        });
        showToast(
          `Auto-post finished: ${succeeded} posted · ${skipped} skipped · ${failed} failed`,
        );
      })();
    },
    [showToast],
  );

  const deleteArticle = async (articleId: string) => {
    const canStaffDel = hasStaffTabAccess('articles');
    if ((!authUser || !isAdmin) && !canStaffDel) {
      showToast('Permission denied to delete articles');
      return;
    }
    const cleanId = sanitizeId(articleId, 'art');
    if (canStaffDel && !isAdmin) {
      const res = await callStaffAction('delete_article', { id: cleanId });
      if (res.ok) showToast('Article deleted');
      return;
    }
    const path = `articles/${cleanId}`;
    try {
      const ref = doc(db, 'articles', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      if (seedData.articles.some((a) => a.id === articleId)) {
        const nextHidden = Array.from(new Set([...hiddenArticleIds, articleId]));
        setHiddenArticleIds(nextHidden);
        writeLocalArray('alamivo_hidden_articles', nextHidden);
      }
      void logAuditEvent('ARTICLE_DELETE', cleanId);
      showToast('Article deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const addBreakingItem = async (title: string, articleId?: string, articleSlug?: string) => {
    const canStaffBrk = hasStaffTabAccess('breaking');
    if ((!authUser || !isAdmin) && !canStaffBrk) {
      showToast('Permission denied: News Alerts Editor required');
      return;
    }
    const cleanTitle = title.trim().slice(0, 300);
    if (cleanTitle.length < 3) return;
    const alertId = sanitizeId(`brk-${Date.now()}`, 'brk');

    if (canStaffBrk && !isAdmin) {
      const nowIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + ALERT_TTL_MS).toISOString();
      const res = await callStaffAction('save_breaking', {
        id: alertId,
        title: cleanTitle,
        ...(articleId ? { articleId: sanitizeId(articleId, 'art') } : {}),
        ...(articleSlug ? { articleSlug: articleSlug.slice(0, 220) } : {}),
        priority: 1,
        isActive: true,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
      });
      if (res.ok) {
        sendBrowserAlert('ALAMIVO News Alert', cleanTitle);
        showToast('News Alert added (12-hour window)');
      }
      return;
    }

    const path = `breaking_news/${alertId}`;
    try {
      await setDoc(doc(db, 'breaking_news', alertId), {
        id: alertId,
        title: cleanTitle,
        ...(articleId ? { articleId: sanitizeId(articleId, 'art') } : {}),
        ...(articleSlug ? { articleSlug: articleSlug.slice(0, 220) } : {}),
        priority: 1,
        isActive: true,
        expiresAt: Timestamp.fromMillis(Date.now() + ALERT_TTL_MS),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      sendBrowserAlert('ALAMIVO News Alert', cleanTitle);
      void logAuditEvent('ALERT_CREATE', cleanTitle);
      showToast('News Alert added (12-hour window)');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const toggleBreakingItem = async (itemId: string) => {
    const canStaffBrk = hasStaffTabAccess('breaking');
    if ((!authUser || !isAdmin) && !canStaffBrk) {
      showToast('Permission denied: News Alerts Editor required');
      return;
    }
    const existing = breakingNews.find((b) => b.id === itemId);
    if (!existing) return;
    const nextActive = !existing.isActive;

    if (canStaffBrk && !isAdmin) {
      const res = await callStaffAction('toggle_breaking', {
        id: itemId,
        isActive: nextActive,
        item: existing,
      });
      if (res.ok) showToast(nextActive ? 'News Alert activated' : 'News Alert paused');
      return;
    }

    const brkPath = `breaking_news/${itemId}`;
    try {
      const ref = doc(db, 'breaking_news', itemId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          isActive: nextActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: existing.id.slice(0, 128),
          title: existing.title.slice(0, 300),
          ...(existing.articleId ? { articleId: existing.articleId.slice(0, 128) } : {}),
          ...(existing.articleSlug ? { articleSlug: existing.articleSlug.slice(0, 220) } : {}),
          ...(existing.expiresAt ? { expiresAt: existing.expiresAt.slice(0, 64) } : {}),
          priority: Number(existing.priority || 1),
          isActive: nextActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void logAuditEvent('ALERT_TOGGLE', existing.title, `Active: ${nextActive}`);
      showToast(nextActive ? 'News Alert activated' : 'News Alert paused');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, brkPath);
    }
  };

  const updateBreakingItem = async (item: BreakingItem) => {
    const canStaffBrk = hasStaffTabAccess('breaking');
    if ((!authUser || !isAdmin) && !canStaffBrk) {
      showToast('Permission denied: News Alerts Editor required');
      return;
    }
    const cleanId = sanitizeId(item.id, 'brk');

    if (canStaffBrk && !isAdmin) {
      const res = await callStaffAction('save_breaking', {
        ...item,
        id: cleanId,
        title: item.title.trim().slice(0, 300),
      });
      if (res.ok) showToast('News Alert updated');
      return;
    }

    const path = `breaking_news/${cleanId}`;
    try {
      const ref = doc(db, 'breaking_news', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          title: item.title.trim().slice(0, 300),
          priority: Number(item.priority || 1),
          isActive: Boolean(item.isActive),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: cleanId,
          title: item.title.trim().slice(0, 300),
          ...(item.articleId ? { articleId: item.articleId.slice(0, 128) } : {}),
          ...(item.articleSlug ? { articleSlug: item.articleSlug.slice(0, 220) } : {}),
          ...(item.expiresAt ? { expiresAt: item.expiresAt.slice(0, 64) } : {}),
          priority: Number(item.priority || 1),
          isActive: Boolean(item.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      void logAuditEvent('ALERT_UPDATE', item.title);
      showToast('News Alert updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteBreakingItem = async (itemId: string) => {
    const canStaffBrk = hasStaffTabAccess('breaking');
    if ((!authUser || !isAdmin) && !canStaffBrk) {
      showToast('Permission denied: News Alerts Editor required');
      return;
    }
    const cleanId = sanitizeId(itemId, 'brk');

    if (canStaffBrk && !isAdmin) {
      const res = await callStaffAction('delete_breaking', { id: cleanId });
      if (res.ok) showToast('News Alert removed');
      return;
    }

    const path = `breaking_news/${cleanId}`;
    try {
      const ref = doc(db, 'breaking_news', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      if (seedData.breakingNews.some((b) => b.id === itemId)) {
        const nextHidden = Array.from(new Set([...hiddenBreakingIds, itemId]));
        setHiddenBreakingIds(nextHidden);
        writeLocalArray('alamivo_hidden_breaking', nextHidden);
      }
      void logAuditEvent('ALERT_DELETE', cleanId);
      showToast('News Alert removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const saveCategory = async (category: Category) => {
    const canStaffCat = hasStaffTabAccess('categories');
    if ((!authUser || !isAdmin) && !canStaffCat) {
      showToast('Permission denied: Layout Editor access required');
      return;
    }
    const cleanId = sanitizeId(category.id || category.slug, 'cat');
    if (canStaffCat && !isAdmin) {
      const res = await callStaffAction('save_category', {
        id: cleanId,
        name: category.name.trim().slice(0, 80),
        slug: (category.slug || cleanId).trim().slice(0, 80),
        order: Number(category.order || 1),
        color: (category.color || '#881337').slice(0, 40),
        isActive: Boolean(category.isActive),
        ...(category.description ? { description: category.description.slice(0, 300) } : {}),
      });
      if (res.ok) showToast(`Category "${category.name}" saved`);
      return;
    }

    const path = `categories/${cleanId}`;
    try {
      await setDoc(doc(db, 'categories', cleanId), {
        id: cleanId,
        name: category.name.trim().slice(0, 80),
        slug: (category.slug || cleanId).trim().slice(0, 80),
        order: Number(category.order || 1),
        color: (category.color || '#881337').slice(0, 40),
        isActive: Boolean(category.isActive),
        ...(category.description ? { description: category.description.slice(0, 300) } : {}),
        updatedAt: serverTimestamp(),
      });
      if (hiddenCategoryIds.includes(cleanId)) {
        const nextHidden = hiddenCategoryIds.filter((id) => id !== cleanId);
        setHiddenCategoryIds(nextHidden);
        writeLocalArray('alamivo_hidden_categories', nextHidden);
      }
      void logAuditEvent('CATEGORY_SAVE', category.name);
      showToast(`Category "${category.name}" saved`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteCategory = async (catId: string) => {
    const canStaffCat = hasStaffTabAccess('categories');
    if ((!authUser || !isAdmin) && !canStaffCat) {
      showToast('Permission denied: Layout Editor access required');
      return;
    }
    const cleanId = sanitizeId(catId, 'cat');
    if (canStaffCat && !isAdmin) {
      const res = await callStaffAction('delete_category', { id: cleanId });
      if (res.ok) showToast('Category removed');
      return;
    }
    const path = `categories/${cleanId}`;
    try {
      const ref = doc(db, 'categories', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      if (seedData.categories.some((c) => c.id === catId)) {
        const nextHidden = Array.from(new Set([...hiddenCategoryIds, catId]));
        setHiddenCategoryIds(nextHidden);
        writeLocalArray('alamivo_hidden_categories', nextHidden);
      }
      void logAuditEvent('CATEGORY_DELETE', cleanId);
      showToast('Category removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const saveAdSlot = async (slot: AdSlot) => {
    const canStaffAds = hasStaffTabAccess('ads');
    if ((!authUser || !isAdmin) && !canStaffAds) {
      showToast('Permission denied: Ad Manager access required');
      return;
    }
    const cleanId = sanitizeId(slot.id, 'AD');
    if (canStaffAds && !isAdmin) {
      const res = await callStaffAction('save_ad_slot', {
        id: cleanId,
        name: (slot.name || cleanId).slice(0, 120),
        position: (slot.position || 'banner').slice(0, 80),
        isEnabled: Boolean(slot.isEnabled),
        ...(slot.adType ? { adType: slot.adType.slice(0, 60) } : {}),
        ...(slot.priority !== undefined ? { priority: Number(slot.priority) } : {}),
        ...(slot.adText !== undefined ? { adText: slot.adText.slice(0, 300) } : {}),
        ...(slot.imageUrl !== undefined ? { imageUrl: slot.imageUrl.slice(0, 600) } : {}),
        ...(slot.videoUrl !== undefined ? { videoUrl: slot.videoUrl.slice(0, 600) } : {}),
        ...(slot.targetUrl !== undefined ? { targetUrl: slot.targetUrl.slice(0, 600) } : {}),
      });
      if (res.ok) showToast(`Ad slot ${cleanId} saved`);
      return;
    }

    const path = `ad_slots/${cleanId}`;
    try {
      await setDoc(doc(db, 'ad_slots', cleanId), {
        id: cleanId,
        name: (slot.name || cleanId).slice(0, 120),
        position: (slot.position || 'banner').slice(0, 80),
        isEnabled: Boolean(slot.isEnabled),
        ...(slot.adType ? { adType: slot.adType.slice(0, 60) } : {}),
        ...(slot.priority !== undefined ? { priority: Number(slot.priority) } : {}),
        ...(slot.adText !== undefined ? { adText: slot.adText.slice(0, 300) } : {}),
        ...(slot.imageUrl !== undefined ? { imageUrl: slot.imageUrl.slice(0, 600) } : {}),
        ...(slot.videoUrl !== undefined ? { videoUrl: slot.videoUrl.slice(0, 600) } : {}),
        ...(slot.targetUrl !== undefined ? { targetUrl: slot.targetUrl.slice(0, 600) } : {}),
        updatedAt: serverTimestamp(),
      });
      void logAuditEvent('AD_SLOT_UPDATE', cleanId, `Enabled: ${slot.isEnabled}`);
      showToast(`Ad slot ${cleanId} saved`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const toggleAllAdsEnabled = async (enabled: boolean) => {
    const canStaffAds = hasStaffTabAccess('ads');
    if ((!authUser || !isAdmin) && !canStaffAds) {
      showToast('Permission denied: Ad Manager access required');
      return;
    }
    if (canStaffAds && !isAdmin) {
      const res = await callStaffAction('toggle_all_ads', { allAdsEnabled: enabled });
      if (res.ok) {
        showToast(enabled ? 'All website ads turned ON' : 'All website ads turned OFF');
      }
      return;
    }
    const nextSettings: SiteSettings = { ...settings, allAdsEnabled: enabled };
    await savePortalSettings(nextSettings);
    showToast(enabled ? 'All website ads turned ON' : 'All website ads turned OFF');
  };

  const setAllAdSlotsEnabled = async (enabled: boolean) => {
    const canStaffAds = hasStaffTabAccess('ads');
    if ((!authUser || !isAdmin) && !canStaffAds) {
      showToast('Permission denied: Ad Manager access required');
      return;
    }
    const updatedSlots = adSlots.map((slot) => ({ ...slot, isEnabled: enabled }));
    if (canStaffAds && !isAdmin) {
      const res = await callStaffAction('set_all_ad_slots', {
        slots: updatedSlots.map((slot) => ({
          id: sanitizeId(slot.id, 'AD'),
          name: (slot.name || slot.id).slice(0, 120),
          position: (slot.position || 'banner').slice(0, 80),
          isEnabled: enabled,
          ...(slot.adType ? { adType: slot.adType.slice(0, 60) } : {}),
          ...(slot.priority !== undefined ? { priority: Number(slot.priority) } : {}),
          ...(slot.adText !== undefined ? { adText: slot.adText.slice(0, 300) } : {}),
          ...(slot.imageUrl !== undefined ? { imageUrl: slot.imageUrl.slice(0, 600) } : {}),
          ...(slot.videoUrl !== undefined ? { videoUrl: slot.videoUrl.slice(0, 600) } : {}),
          ...(slot.targetUrl !== undefined ? { targetUrl: slot.targetUrl.slice(0, 600) } : {}),
        })),
      });
      if (res.ok) {
        showToast(
          enabled
            ? `All ${updatedSlots.length} ad slots enabled`
            : `All ${updatedSlots.length} ad slots paused`,
        );
      }
      return;
    }

    const path = 'ad_slots';
    try {
      await Promise.all(
        updatedSlots.map((slot) => {
          const cleanId = sanitizeId(slot.id, 'AD');
          return setDoc(doc(db, 'ad_slots', cleanId), {
            id: cleanId,
            name: (slot.name || cleanId).slice(0, 120),
            position: (slot.position || 'banner').slice(0, 80),
            isEnabled: enabled,
            ...(slot.adType ? { adType: slot.adType.slice(0, 60) } : {}),
            ...(slot.priority !== undefined ? { priority: Number(slot.priority) } : {}),
            ...(slot.adText !== undefined ? { adText: slot.adText.slice(0, 300) } : {}),
            ...(slot.imageUrl !== undefined ? { imageUrl: slot.imageUrl.slice(0, 600) } : {}),
            ...(slot.videoUrl !== undefined ? { videoUrl: slot.videoUrl.slice(0, 600) } : {}),
            ...(slot.targetUrl !== undefined ? { targetUrl: slot.targetUrl.slice(0, 600) } : {}),
            updatedAt: serverTimestamp(),
          });
        }),
      );
      void logAuditEvent(
        'AD_SLOTS_BULK_TOGGLE',
        `${updatedSlots.length} slots`,
        `All slots set to ${enabled ? 'ON' : 'OFF'}`,
      );
      showToast(
        enabled
          ? `All ${updatedSlots.length} ad slots enabled`
          : `All ${updatedSlots.length} ad slots paused`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const saveHomepageSection = async (section: HomepageSection) => {
    const canStaffSec = hasStaffTabAccess('sections');
    if ((!authUser || !isAdmin) && !canStaffSec) {
      showToast('Permission denied: Layout Editor access required');
      return;
    }
    const cleanId = sanitizeId(section.id, 'sec');
    if (canStaffSec && !isAdmin) {
      const res = await callStaffAction('save_section', {
        id: cleanId,
        title: (section.title || cleanId).slice(0, 120),
        type: (section.type || 'category_grid').slice(0, 60),
        ...(section.categoryId ? { categoryId: section.categoryId.slice(0, 80) } : {}),
        ...(section.postCount !== undefined ? { postCount: Number(section.postCount) } : {}),
        order: Number(section.order || 1),
        isEnabled: Boolean(section.isEnabled),
        ...(section.adEnabled !== undefined ? { adEnabled: Boolean(section.adEnabled) } : {}),
        ...(section.adSlotId ? { adSlotId: section.adSlotId.slice(0, 80) } : {}),
        ...(section.adTitle ? { adTitle: section.adTitle.slice(0, 160) } : {}),
      });
      if (res.ok) showToast(`Homepage section "${section.title}" updated`);
      return;
    }

    const path = `homepage_sections/${cleanId}`;
    try {
      await setDoc(doc(db, 'homepage_sections', cleanId), {
        id: cleanId,
        title: (section.title || cleanId).slice(0, 120),
        type: (section.type || 'category_grid').slice(0, 60),
        ...(section.categoryId ? { categoryId: section.categoryId.slice(0, 80) } : {}),
        ...(section.postCount !== undefined ? { postCount: Number(section.postCount) } : {}),
        order: Number(section.order || 1),
        isEnabled: Boolean(section.isEnabled),
        ...(section.adEnabled !== undefined ? { adEnabled: Boolean(section.adEnabled) } : {}),
        ...(section.adSlotId ? { adSlotId: section.adSlotId.slice(0, 80) } : {}),
        ...(section.adTitle ? { adTitle: section.adTitle.slice(0, 160) } : {}),
        updatedAt: serverTimestamp(),
      });
      void logAuditEvent('HOMEPAGE_SECTION_UPDATE', section.title);
      showToast(`Homepage section "${section.title}" updated`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const saveReporter = async (reporter: SaveReporterInput): Promise<boolean> => {
    if (!authUser || !isAdmin) {
      showToast('Admin Gmail required to manage reporters & staff logins');
      return false;
    }
    const cleanId = sanitizeId(reporter.id || reporter.name, 'rep');
    const cleanUsername = (reporter.username || '').trim().toLowerCase();
    const assignedRole: StaffRole = reporter.role || 'news_editor';

    let hasLoginCredentials = Boolean(reporter.hasPassword);
    if (cleanUsername) {
      try {
        const idToken = await authUser.getIdToken();
        const credRes = await fetch('/api/staff/accounts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            id: cleanId,
            username: cleanUsername,
            password: reporter.password || undefined,
            role: assignedRole,
            name: reporter.name.trim(),
            designation: (reporter.designation || 'Staff Reporter').trim(),
            isActive: reporter.isActive !== false,
          }),
        });
        const credJson = await credRes.json();
        if (!credRes.ok) {
          showToast(credJson.error || 'Could not save reporter login credentials');
          return false;
        }
        hasLoginCredentials = true;
        if (credJson.account) {
          setStaffAccounts((prev) => {
            const idx = prev.findIndex((a) => a.id === cleanId);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = credJson.account as Reporter;
              return copy;
            }
            return [...prev, credJson.account as Reporter];
          });
        }
      } catch {
        showToast('Failed to store staff login credentials');
        return false;
      }
    }

    const path = `reporters/${cleanId}`;
    try {
      await setDoc(doc(db, 'reporters', cleanId), {
        id: cleanId,
        name: reporter.name.trim().slice(0, 120),
        designation: (reporter.designation || 'Staff Correspondent').trim().slice(0, 120),
        ...(reporter.beat ? { beat: reporter.beat.trim().slice(0, 80) } : {}),
        ...(reporter.email ? { email: reporter.email.trim().slice(0, 200) } : {}),
        ...(reporter.photoUrl ? { photoUrl: reporter.photoUrl.trim().slice(0, 600) } : {}),
        ...(reporter.bio ? { bio: reporter.bio.trim().slice(0, 500) } : {}),
        ...(cleanUsername ? { username: cleanUsername.slice(0, 60) } : {}),
        ...(cleanUsername ? { role: assignedRole.slice(0, 60) } : {}),
        hasPassword: hasLoginCredentials,
        isActive: reporter.isActive !== false,
        updatedAt: serverTimestamp(),
      });
      void logAuditEvent(
        'REPORTER_SAVE',
        reporter.name,
        cleanUsername ? `Username: ${cleanUsername} · Role: ${assignedRole}` : reporter.designation,
      );
      showToast(
        cleanUsername
          ? `Reporter "${reporter.name}" & login (@${cleanUsername}) saved`
          : `Reporter "${reporter.name}" saved`,
      );
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
      return false;
    }
  };

  const deleteReporter = async (reporterId: string) => {
    if (!authUser || !isAdmin) {
      showToast('Admin Gmail required');
      return;
    }
    const cleanId = sanitizeId(reporterId, 'rep');
    try {
      const idToken = await authUser.getIdToken();
      await fetch(`/api/staff/accounts/${encodeURIComponent(cleanId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      setStaffAccounts((prev) => prev.filter((a) => a.id !== cleanId));
    } catch {
      // continue removing Firestore profile
    }

    const path = `reporters/${cleanId}`;
    try {
      const ref = doc(db, 'reporters', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      void logAuditEvent('REPORTER_DELETE', cleanId);
      showToast('Reporter & credentials removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const saveAffiliateLink = async (affiliate: AffiliateProduct) => {
    const canStaffAff = hasStaffTabAccess('affiliates');
    if ((!authUser || !isAdmin) && !canStaffAff) {
      showToast('Permission denied: Affiliate Manager access required');
      return;
    }
    const cleanId = sanitizeId(affiliate.id || affiliate.title, 'aff');
    const cleanCats = Array.isArray(affiliate.targetCategories)
      ? affiliate.targetCategories.map((c) => c.trim().slice(0, 80)).filter(Boolean).slice(0, 30)
      : [];
    const cleanKw = Array.isArray(affiliate.keywords)
      ? affiliate.keywords.map((k) => k.trim().slice(0, 60)).filter(Boolean).slice(0, 20)
      : [];

    if (canStaffAff && !isAdmin) {
      const res = await callStaffAction('save_affiliate', {
        id: cleanId,
        title: affiliate.title.trim().slice(0, 240),
        platform: (affiliate.platform || 'Partner').trim().slice(0, 80),
        productUrl: affiliate.productUrl.trim().slice(0, 600),
        ...(affiliate.imageUrl ? { imageUrl: affiliate.imageUrl.trim().slice(0, 600) } : {}),
        ...(affiliate.badgeText ? { badgeText: affiliate.badgeText.trim().slice(0, 80) } : {}),
        ...(affiliate.priceText ? { priceText: affiliate.priceText.trim().slice(0, 80) } : {}),
        ...(affiliate.ctaText ? { ctaText: affiliate.ctaText.trim().slice(0, 80) } : {}),
        ...(affiliate.shareTitle ? { shareTitle: affiliate.shareTitle.trim().slice(0, 240) } : {}),
        ...(affiliate.shareDescription
          ? { shareDescription: affiliate.shareDescription.trim().slice(0, 500) }
          : {}),
        targetCategories: cleanCats,
        keywords: cleanKw,
        isActive: affiliate.isActive !== false,
        clicksCount: Math.max(0, Number(affiliate.clicksCount || 0)),
      });
      if (res.ok) showToast(`Affiliate link "${affiliate.title}" saved`);
      return;
    }

    const path = `affiliate_links/${cleanId}`;
    try {
      await setDoc(doc(db, 'affiliate_links', cleanId), {
        id: cleanId,
        title: affiliate.title.trim().slice(0, 240),
        platform: (affiliate.platform || 'Partner').trim().slice(0, 80),
        productUrl: affiliate.productUrl.trim().slice(0, 600),
        ...(affiliate.imageUrl ? { imageUrl: affiliate.imageUrl.trim().slice(0, 600) } : {}),
        ...(affiliate.badgeText ? { badgeText: affiliate.badgeText.trim().slice(0, 80) } : {}),
        ...(affiliate.priceText ? { priceText: affiliate.priceText.trim().slice(0, 80) } : {}),
        ...(affiliate.ctaText ? { ctaText: affiliate.ctaText.trim().slice(0, 80) } : {}),
        ...(affiliate.shareTitle ? { shareTitle: affiliate.shareTitle.trim().slice(0, 240) } : {}),
        ...(affiliate.shareDescription
          ? { shareDescription: affiliate.shareDescription.trim().slice(0, 500) }
          : {}),
        ...(cleanCats.length > 0 ? { targetCategories: cleanCats } : {}),
        ...(cleanKw.length > 0 ? { keywords: cleanKw } : {}),
        isActive: affiliate.isActive !== false,
        clicksCount: Math.max(0, Number(affiliate.clicksCount || 0)),
        updatedAt: serverTimestamp(),
      });
      if (hiddenAffiliateIds.includes(cleanId)) {
        const nextHidden = hiddenAffiliateIds.filter((id) => id !== cleanId);
        setHiddenAffiliateIds(nextHidden);
        writeLocalArray('alamivo_hidden_affiliates', nextHidden);
      }
      void logAuditEvent(
        'AFFILIATE_SAVE',
        affiliate.title,
        `${affiliate.platform} · Categories: ${cleanCats.length > 0 ? cleanCats.join(', ') : 'None'}`,
      );
      showToast(`Affiliate link "${affiliate.title}" saved`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteAffiliateLink = async (affiliateId: string) => {
    const canStaffAff = hasStaffTabAccess('affiliates');
    if ((!authUser || !isAdmin) && !canStaffAff) {
      showToast('Permission denied: Affiliate Manager access required');
      return;
    }
    const cleanId = sanitizeId(affiliateId, 'aff');
    if (canStaffAff && !isAdmin) {
      const res = await callStaffAction('delete_affiliate', { id: cleanId });
      if (res.ok) showToast('Affiliate link deleted');
      return;
    }

    const path = `affiliate_links/${cleanId}`;
    try {
      const ref = doc(db, 'affiliate_links', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
      if (DEFAULT_AFFILIATES.some((a) => a.id === affiliateId || a.id === cleanId)) {
        const nextHidden = Array.from(new Set([...hiddenAffiliateIds, affiliateId]));
        setHiddenAffiliateIds(nextHidden);
        writeLocalArray('alamivo_hidden_affiliates', nextHidden);
      }
      void logAuditEvent('AFFILIATE_DELETE', cleanId);
      showToast('Affiliate link deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const savePortalSettings = async (nextSettings: SiteSettings) => {
    const canStaffSettings = hasStaffTabAccess('seo') || hasStaffTabAccess('epaper');
    if ((!authUser || !isAdmin) && !canStaffSettings) {
      showToast('Permission denied: Admin or authorized editor access required');
      return;
    }

    if (canStaffSettings && !isAdmin) {
      const actionName = hasStaffTabAccess('seo') ? 'save_seo_settings' : 'save_epaper_settings';
      const payload =
        actionName === 'save_seo_settings'
          ? {
              autoSeoSubmit: Boolean(nextSettings.autoSeoSubmit),
              googleNewsEnabled: nextSettings.googleNewsEnabled !== false,
              gscVerificationTag: (nextSettings.gscVerificationTag || '').slice(0, 200),
              sitemapUrl: (nextSettings.sitemapUrl || '/sitemap.xml').slice(0, 300),
            }
          : {
              epaperPrice: (nextSettings.epaperPrice || '$2.50').slice(0, 40),
              epaperEdition: (nextSettings.epaperEdition || 'Global Edition').slice(0, 80),
              epaperVolume: (nextSettings.epaperVolume || 'Vol. 27').slice(0, 60),
              epaperIssue: (nextSettings.epaperIssue || 'Issue 318').slice(0, 60),
            };
      const res = await callStaffAction(actionName, payload);
      if (res.ok) showToast('Settings saved');
      return;
    }

    const path = 'portal_settings/main';
    try {
      await setDoc(doc(db, 'portal_settings', 'main'), {
        siteName: (nextSettings.siteName || 'ALAMIVO').slice(0, 120),
        siteNameEn: (nextSettings.siteNameEn || nextSettings.siteName || 'ALAMIVO').slice(0, 120),
        tagline: (nextSettings.tagline || 'The World, Within Reach.').slice(0, 200),
        siteDescription: (nextSettings.siteDescription || '').slice(0, 600),
        epaperPrice: (nextSettings.epaperPrice || '$2.50').slice(0, 40),
        epaperEdition: (nextSettings.epaperEdition || 'Global Edition').slice(0, 80),
        epaperVolume: (nextSettings.epaperVolume || 'Vol. 27').slice(0, 60),
        epaperIssue: (nextSettings.epaperIssue || 'Issue 318').slice(0, 60),
        contactEmail: (nextSettings.contactEmail || 'contact@alamivo.com').slice(0, 200),
        contactPhone: (nextSettings.contactPhone || '').slice(0, 60),
        officeAddress: (nextSettings.officeAddress || '').slice(0, 300),
        editorName: (nextSettings.editorName || '').slice(0, 120),
        publisherName: (nextSettings.publisherName || '').slice(0, 160),
        facebookUrl: (nextSettings.facebookUrl || '').slice(0, 400),
        xUrl: (nextSettings.xUrl || '').slice(0, 400),
        youtubeUrl: (nextSettings.youtubeUrl || '').slice(0, 400),
        instagramUrl: (nextSettings.instagramUrl || '').slice(0, 400),
        tiktokUrl: (nextSettings.tiktokUrl || '').slice(0, 400),
        linkedinUrl: (nextSettings.linkedinUrl || '').slice(0, 400),
        redditUrl: (nextSettings.redditUrl || '').slice(0, 400),
        threadsUrl: (nextSettings.threadsUrl || '').slice(0, 400),
        blueskyUrl: (nextSettings.blueskyUrl || '').slice(0, 400),
        snapchatUrl: (nextSettings.snapchatUrl || '').slice(0, 400),
        pinterestUrl: (nextSettings.pinterestUrl || '').slice(0, 400),
        telegramUrl: (nextSettings.telegramUrl || '').slice(0, 400),
        whatsappChannelUrl: (nextSettings.whatsappChannelUrl || '').slice(0, 400),
        allAdsEnabled: nextSettings.allAdsEnabled !== false,
        autoSeoSubmit: Boolean(nextSettings.autoSeoSubmit),
        googleNewsEnabled: nextSettings.googleNewsEnabled !== false,
        gscVerificationTag: (nextSettings.gscVerificationTag || '').slice(0, 200),
        sitemapUrl: (nextSettings.sitemapUrl || '/sitemap.xml').slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      void logAuditEvent(
        'SETTINGS_UPDATE',
        'portal_settings',
        `Auto SEO: ${Boolean(nextSettings.autoSeoSubmit)}`,
      );
      showToast('Portal & SEO settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const subscribeEmail = (email: string) => {
    try {
      localStorage.setItem('alamivo_subscribed_email', email);
    } catch {
      // ignore
    }
    setIsSubscribed(true);
    showToast('Subscribed to the ALAMIVO daily briefing!');
  };

  const autoNewsSearchEnabled = Boolean(usaSeoPlugins.autoNewsSearchEnabled);
  const autoNewsSearchEnabledRef = useRef(autoNewsSearchEnabled);
  autoNewsSearchEnabledRef.current = autoNewsSearchEnabled;

  const mergeDiscoveredPostsList = useCallback((incoming: DiscoveredWirePost[]): DiscoveredWirePost[] => {
    const seenUrls = new Set<string>();
    const seenIds = new Set<string>();
    const kept: DiscoveredWirePost[] = [];
    for (const item of [...incoming].sort((a, b) => a.minutesAgo - b.minutesAgo)) {
      if (seenIds.has(item.id)) continue;
      const urlKey = normalizeSourceUrlKey(item.link);
      if (urlKey && seenUrls.has(urlKey)) continue;
      const isHeadlineDup = kept.some((existing) => areHeadlinesSimilar(item.title, existing.title));
      if (isHeadlineDup) continue;
      seenIds.add(item.id);
      if (urlKey) seenUrls.add(urlKey);
      kept.push(item);
      if (kept.length >= 400) break;
    }
    return kept;
  }, []);

  const startBackgroundBatchPostRef = useRef(startBackgroundBatchPost);
  startBackgroundBatchPostRef.current = startBackgroundBatchPost;

  const runTop100DiscoveryCycle = useCallback(
    async (options?: { autoPostAfter?: boolean }) => {
      if (autoSearchRunningRef.current) return;
      autoSearchRunningRef.current = true;
      autoSearchAbortRef.current = false;

      try {
        const srcRes = await fetch('/api/news/sources');
        const srcJson = srcRes.ok
          ? ((await srcRes.json()) as {
              sources?: Array<{ id: string; name: string; domain: string; url: string; rssUrl: string; region: string }>;
            })
          : {};
        const sources = Array.isArray(srcJson.sources) ? srcJson.sources : [];
        if (sources.length === 0) {
          showToast('Could not load Top 100 news portals list');
          return;
        }

        const initStates: Record<string, { status: 'queued' | 'scanning' | 'done' | 'error'; count: number }> = {};
        for (const s of sources) {
          initStates[s.id] = { status: 'queued', count: 0 };
        }
        setDiscoveredWireItems([]);
        setAutoSearchProgress({
          active: true,
          total: sources.length,
          completed: 0,
          activeNames: [],
          foundTotal: 0,
          within30Count: 0,
          sourceStates: initStates,
        });

        let accumulated: DiscoveredWirePost[] = [];
        let completedCount = 0;
        const batchSize = 8;

        for (let i = 0; i < sources.length; i += batchSize) {
          if (autoSearchAbortRef.current) break;
          const chunk = sources.slice(i, i + batchSize);
          const chunkIds = chunk.map((c) => c.id);
          const chunkNames = chunk.map((c) => c.name);

          setAutoSearchProgress((prev) => {
            const nextStates = { ...prev.sourceStates };
            for (const id of chunkIds) {
              nextStates[id] = { status: 'scanning', count: 0 };
            }
            return { ...prev, activeNames: chunkNames, sourceStates: nextStates };
          });

          let chunkItems: DiscoveredWirePost[] = [];
          let chunkOk = false;
          try {
            const res = await fetch('/api/news/discover', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sourceIds: chunkIds, windowMinutes: 30 }),
            });
            if (res.ok) {
              const json = (await res.json()) as { items?: DiscoveredWirePost[] };
              chunkItems = Array.isArray(json.items) ? json.items : [];
              chunkOk = true;
            }
          } catch {
            chunkOk = false;
          }

          accumulated = mergeDiscoveredPostsList([...accumulated, ...chunkItems]);
          completedCount += chunk.length;
          const within30Total = accumulated.filter((item) => item.within30Minutes).length;
          setDiscoveredWireItems(accumulated);

          setAutoSearchProgress((prev) => {
            const nextStates = { ...prev.sourceStates };
            for (const src of chunk) {
              const srcCount = chunkItems.filter(
                (it) => it.sourceDomain === src.domain || it.sourceName === src.name,
              ).length;
              nextStates[src.id] = {
                status: chunkOk ? 'done' : 'error',
                count: srcCount,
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

        const finalWithin30 = accumulated.filter((item) => item.within30Minutes);
        showToast(
          `Scanned ${sources.length} portals: ${accumulated.length} stories (${finalWithin30.length} in last 30m)`,
        );

        // Start 30:00 (1800s) countdown as soon as search completes when Auto Search is ON
        if (autoNewsSearchEnabledRef.current && !autoSearchAbortRef.current) {
          setAutoSearchCountdownSec(1800);
        }

        // Display all discovered posts below first, then auto-publish ALL fresh non-duplicate stories (no 10-post cap)
        const shouldAutoPost = Boolean(options?.autoPostAfter) && autoNewsSearchEnabledRef.current && !autoSearchAbortRef.current;
        if (shouldAutoPost && accumulated.length > 0 && !batchRunningRef.current) {
          const freshNonDup = (finalWithin30.length > 0 ? finalWithin30 : accumulated)
            .filter(
              (item) =>
                !findDuplicateArticle(
                  { title: item.title, sourceUrl: item.link },
                  allArticlesRef.current,
                ).isDuplicate,
            );

          if (freshNonDup.length > 0) {
            setTimeout(() => {
              if (!autoSearchAbortRef.current && autoNewsSearchEnabledRef.current && !batchRunningRef.current) {
                startBackgroundBatchPostRef.current(freshNonDup, {
                  fallbackCategoryId: 'international',
                  authorName: 'ALAMIVO Newsroom Wire',
                  authorDesignation: 'Global Desk',
                  generateAiImages: true,
                });
              }
            }, 700);
          }
        }
      } finally {
        autoSearchRunningRef.current = false;
        setAutoSearchProgress((prev) => ({ ...prev, active: false, activeNames: [] }));
      }
    },
    [mergeDiscoveredPostsList, showToast],
  );

  const runTop100DiscoveryCycleRef = useRef(runTop100DiscoveryCycle);
  runTop100DiscoveryCycleRef.current = runTop100DiscoveryCycle;

  const toggleAutoNewsSearch = useCallback(
    async (enabled: boolean) => {
      autoSearchAbortRef.current = !enabled;
      if (!enabled) {
        setAutoSearchCountdownSec(0);
      }
      setUsaSeoPlugins((prev) => ({ ...prev, autoNewsSearchEnabled: enabled }));
      await saveUsaSeoPluginSettings({ autoNewsSearchEnabled: enabled });
      if (enabled) {
        setAutoSearchCountdownSec(1800);
        void runTop100DiscoveryCycleRef.current({ autoPostAfter: true });
      }
    },
    [saveUsaSeoPluginSettings],
  );

  // Initialize countdown if Admin opens dashboard while Auto Search is already ON
  useEffect(() => {
    if (!canAccessWorkspace) return;
    if (autoNewsSearchEnabled) {
      setAutoSearchCountdownSec((prev) => (prev > 0 ? prev : 1800));
    } else {
      setAutoSearchCountdownSec(0);
    }
  }, [autoNewsSearchEnabled, canAccessWorkspace]);

  // 1-second 30-minute countdown loop (only active when Admin enabled Auto Search & not currently scanning)
  useEffect(() => {
    if (!autoNewsSearchEnabled || !canAccessWorkspace) return;
    const timer = window.setInterval(() => {
      if (autoSearchRunningRef.current) return;
      setAutoSearchCountdownSec((prev) => {
        if (prev <= 1) {
          void runTop100DiscoveryCycleRef.current({ autoPostAfter: true });
          return 1800;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoNewsSearchEnabled, canAccessWorkspace]);

  return (
    <AppContext.Provider
      value={{
        darkMode,
        toggleDarkMode,
        articles,
        allArticles,
        categories,
        breakingNews,
        adSlots,
        homepageSections,
        settings,
        comments,
        reporters,
        affiliateLinks,
        seoSubmissions,
        auditLogs,
        analytics,
        savedIds,
        toggleBookmark,
        addComment,
        updateCommentStatus,
        deleteComment,
        incrementView,
        recordAdImpression,
        recordAdClick,
        recordAffiliateClick,
        authUser,
        authReady,
        authLoading,
        isAdmin,
        staffSession,
        staffAuthLoading,
        canAccessWorkspace,
        loginStaff,
        logoutStaff,
        reader,
        signInWithGoogle,
        updateReader,
        logoutReader,
        publishArticle,
        deleteArticle,
        addBreakingItem,
        toggleBreakingItem,
        updateBreakingItem,
        deleteBreakingItem,
        saveCategory,
        deleteCategory,
        saveAdSlot,
        toggleAllAdsEnabled,
        setAllAdSlotsEnabled,
        saveHomepageSection,
        saveReporter,
        deleteReporter,
        saveAffiliateLink,
        deleteAffiliateLink,
        submitSeoUrl,
        deleteSeoSubmission,
        logAuditEvent,
        savePortalSettings,
        usaSeoPlugins,
        saveUsaSeoPluginSettings,
        triggerIndexNowPing,
        discoveredWireItems,
        setDiscoveredWireItems,
        batchAutoPostState,
        startBackgroundBatchPost,
        clearBatchLog,
        autoNewsSearchEnabled,
        toggleAutoNewsSearch,
        autoSearchCountdownSec,
        autoSearchProgress,
        runTop100DiscoveryCycle,
        isSubscribed,
        subscribeEmail,
        route,
        routeParam,
        navigate,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
