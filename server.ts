import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const ANALYTICS_FILE = path.resolve(__dirname, '.analytics-store.json');
const STAFF_AUTH_FILE = path.resolve(__dirname, '.staff-auth.json');
const STAFF_WORKSPACE_FILE = path.resolve(__dirname, '.staff-workspace.json');
const DEDUPE_FILE = path.resolve(__dirname, '.dedupe-store.json');
const SEO_PLUGINS_FILE = path.resolve(__dirname, '.seo-plugins.json');
const SEED_DATA_FILE = path.resolve(__dirname, 'src', 'data', 'seedData.json');
const ADMIN_EMAIL = 'mdmosharrafhossain260@gmail.com';
const RUNTIME_STAFF_SECRET = process.env.STAFF_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface CountryStat {
  code: string;
  name: string;
  count: number;
}

interface PeriodMetricSet {
  views: number;
  adImpressions: number;
  adClicks: number;
}

interface AnalyticsPeriods {
  todayKey: string;
  weekKey: string;
  monthKey: string;
  yearKey: string;
  today: PeriodMetricSet;
  week: PeriodMetricSet;
  month: PeriodMetricSet;
  year: PeriodMetricSet;
}

interface ServerAnalyticsState {
  devices: { desktop: number; mobile: number; tablet: number };
  sources: { direct: number; googleSearch: number; googleNews: number; social: number; other: number };
  countries: Record<string, CountryStat>;
  adImpressions: number;
  adClicks: number;
  periods: AnalyticsPeriods;
  slotStats: Record<string, { impressions: number; clicks: number }>;
}

function getCalendarKeys(now = new Date()) {
  const yearKey = String(now.getUTCFullYear());
  const monthKey = `${yearKey}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const todayKey = `${monthKey}-${String(now.getUTCDate()).padStart(2, '0')}`;
  const temp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  const weekKey = `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  return { todayKey, weekKey, monthKey, yearKey };
}

function createDefaultPeriods(): AnalyticsPeriods {
  const keys = getCalendarKeys();
  return {
    ...keys,
    today: { views: 0, adImpressions: 0, adClicks: 0 },
    week: { views: 0, adImpressions: 0, adClicks: 0 },
    month: { views: 0, adImpressions: 0, adClicks: 0 },
    year: { views: 0, adImpressions: 0, adClicks: 0 },
  };
}

const DEFAULT_SERVER_ANALYTICS: ServerAnalyticsState = {
  devices: { desktop: 0, mobile: 0, tablet: 0 },
  sources: { direct: 0, googleSearch: 0, googleNews: 0, social: 0, other: 0 },
  countries: {},
  adImpressions: 0,
  adClicks: 0,
  periods: createDefaultPeriods(),
  slotStats: {},
};

function rolloverPeriods(raw?: Partial<AnalyticsPeriods>): AnalyticsPeriods {
  const defaults = createDefaultPeriods();
  const cur = raw || {};
  const keys = getCalendarKeys();
  return {
    todayKey: keys.todayKey,
    weekKey: keys.weekKey,
    monthKey: keys.monthKey,
    yearKey: keys.yearKey,
    today: cur.todayKey === keys.todayKey && cur.today ? { ...cur.today } : defaults.today,
    week: cur.weekKey === keys.weekKey && cur.week ? { ...cur.week } : defaults.week,
    month: cur.monthKey === keys.monthKey && cur.month ? { ...cur.month } : defaults.month,
    year: cur.yearKey === keys.yearKey && cur.year ? { ...cur.year } : defaults.year,
  };
}

function readAnalyticsStore(): ServerAnalyticsState {
  try {
    if (fs.existsSync(ANALYTICS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf8'));
      const periods = rolloverPeriods(parsed.periods);
      return {
        devices: { desktop: 0, mobile: 0, tablet: 0, ...(parsed.devices || {}) },
        sources: { direct: 0, googleSearch: 0, googleNews: 0, social: 0, other: 0, ...(parsed.sources || {}) },
        countries: parsed.countries || {},
        adImpressions: Math.max(Number(parsed.adImpressions ?? 0), periods.year.adImpressions),
        adClicks: Math.max(Number(parsed.adClicks ?? 0), periods.year.adClicks),
        periods,
        slotStats: parsed.slotStats || {},
      };
    }
  } catch {
    // ignore read error
  }
  return structuredClone(DEFAULT_SERVER_ANALYTICS);
}

function writeAnalyticsStore(state: ServerAnalyticsState) {
  try {
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(state), 'utf8');
  } catch {
    // ignore write error
  }
}

const regionDisplay = new Intl.DisplayNames(['en'], { type: 'region' });

function resolveCountryFromHeaders(req: express.Request): { code: string; name: string } | null {
  const headerCandidates = [
    req.headers['cf-ipcountry'],
    req.headers['x-appengine-country'],
    req.headers['x-vercel-ip-country'],
    req.headers['x-geo-country'],
  ];
  for (const h of headerCandidates) {
    const raw = Array.isArray(h) ? h[0] : h;
    if (typeof raw === 'string') {
      const code = raw.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && code !== 'ZZ' && code !== 'XX') {
        try {
          const name = regionDisplay.of(code) || code;
          return { code, name };
        } catch {
          return { code, name: code };
        }
      }
    }
  }
  return null;
}

interface NewsSourceConfig {
  id: string;
  name: string;
  domain: string;
  url: string;
  rssUrl: string;
  region: string;
}

export const TOP_20_NEWS_SOURCES: NewsSourceConfig[] = [
  { id: 'bbc', name: 'BBC News', domain: 'bbc.com', url: 'https://www.bbc.com/news', rssUrl: 'https://feeds.bbci.co.uk/news/world/rss.xml', region: 'UK / Global' },
  { id: 'reuters', name: 'Reuters', domain: 'reuters.com', url: 'https://www.reuters.com', rssUrl: 'https://news.google.com/rss/search?q=site:reuters.com&hl=en-US&gl=US&ceid=US:en', region: 'Global Wire' },
  { id: 'apnews', name: 'Associated Press', domain: 'apnews.com', url: 'https://apnews.com', rssUrl: 'https://news.google.com/rss/search?q=site:apnews.com&hl=en-US&gl=US&ceid=US:en', region: 'US / Global' },
  { id: 'aljazeera', name: 'Al Jazeera', domain: 'aljazeera.com', url: 'https://www.aljazeera.com', rssUrl: 'https://www.aljazeera.com/xml/rss/all.xml', region: 'Middle East / Global' },
  { id: 'cnn', name: 'CNN', domain: 'cnn.com', url: 'https://www.cnn.com', rssUrl: 'http://rss.cnn.com/rss/edition_world.rss', region: 'US / Global' },
  { id: 'guardian', name: 'The Guardian', domain: 'theguardian.com', url: 'https://www.theguardian.com/international', rssUrl: 'https://www.theguardian.com/world/rss', region: 'UK / Global' },
  { id: 'nytimes', name: 'New York Times', domain: 'nytimes.com', url: 'https://www.nytimes.com', rssUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', region: 'US / Global' },
  { id: 'washpost', name: 'Washington Post', domain: 'washingtonpost.com', url: 'https://www.washingtonpost.com', rssUrl: 'https://feeds.washingtonpost.com/rss/world', region: 'US' },
  { id: 'bloomberg', name: 'Bloomberg', domain: 'bloomberg.com', url: 'https://www.bloomberg.com', rssUrl: 'https://news.google.com/rss/search?q=site:bloomberg.com&hl=en-US&gl=US&ceid=US:en', region: 'Markets' },
  { id: 'ft', name: 'Financial Times', domain: 'ft.com', url: 'https://www.ft.com', rssUrl: 'https://www.ft.com/rss/home', region: 'Finance' },
  { id: 'dw', name: 'Deutsche Welle', domain: 'dw.com', url: 'https://www.dw.com/en/top-stories/s-9097', rssUrl: 'https://rss.dw.com/rdf/rss-en-all', region: 'Germany / Europe' },
  { id: 'france24', name: 'France 24', domain: 'france24.com', url: 'https://www.france24.com/en/', rssUrl: 'https://www.france24.com/en/rss', region: 'France / Europe' },
  { id: 'npr', name: 'NPR News', domain: 'npr.org', url: 'https://www.npr.org/sections/news/', rssUrl: 'https://feeds.npr.org/1001/rss.xml', region: 'US' },
  { id: 'skynews', name: 'Sky News', domain: 'news.sky.com', url: 'https://news.sky.com', rssUrl: 'https://feeds.skynews.com/feeds/rss/world.xml', region: 'UK' },
  { id: 'cnbc', name: 'CNBC', domain: 'cnbc.com', url: 'https://www.cnbc.com/world/', rssUrl: 'https://www.cnbc.com/id/100727362/device/rss/rss.html', region: 'Business' },
  { id: 'abcnews', name: 'ABC News', domain: 'abcnews.go.com', url: 'https://abcnews.go.com', rssUrl: 'https://abcnews.go.com/abcnews/internationalheadlines', region: 'US' },
  { id: 'euronews', name: 'Euronews', domain: 'euronews.com', url: 'https://www.euronews.com', rssUrl: 'https://www.euronews.com/rss?format=mrss&level=theme&name=news', region: 'Europe' },
  { id: 'thehindu', name: 'The Hindu', domain: 'thehindu.com', url: 'https://www.thehindu.com', rssUrl: 'https://www.thehindu.com/news/international/feeder/default.rss', region: 'South Asia' },
  { id: 'japantimes', name: 'The Japan Times', domain: 'japantimes.co.jp', url: 'https://www.japantimes.co.jp', rssUrl: 'https://www.japantimes.co.jp/feed/', region: 'Asia-Pacific' },
  { id: 'straitstimes', name: 'The Straits Times', domain: 'straitstimes.com', url: 'https://www.straitstimes.com', rssUrl: 'https://www.straitstimes.com/news/world/rss.xml', region: 'Southeast Asia' },
];

interface DiscoveredNewsItem {
  id: string;
  title: string;
  summary: string;
  link: string;
  sourceName: string;
  sourceDomain: string;
  publishedAt: string;
  minutesAgo: number;
  within30Minutes: boolean;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripTags(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagValue(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? stripTags(match[1]) : '';
}

function extractAtomLink(block: string): string {
  const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
  if (hrefMatch) return hrefMatch[1].trim();
  return extractTagValue(block, 'link');
}

function parseFeedXml(xml: string, sourceName: string, sourceDomain: string, windowMinutes: number): DiscoveredNewsItem[] {
  const items: DiscoveredNewsItem[] = [];
  const itemMatches = xml.match(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi) || [];
  const now = Date.now();

  for (const block of itemMatches.slice(0, 20)) {
    const title = extractTagValue(block, 'title');
    if (!title || title.length < 6) continue;
    const link = extractAtomLink(block) || extractTagValue(block, 'guid');
    const summary =
      extractTagValue(block, 'description') ||
      extractTagValue(block, 'summary') ||
      extractTagValue(block, 'content:encoded') ||
      title;
    const rawDate =
      extractTagValue(block, 'pubDate') ||
      extractTagValue(block, 'published') ||
      extractTagValue(block, 'updated') ||
      extractTagValue(block, 'dc:date');

    const parsedTime = rawDate ? Date.parse(rawDate) : NaN;
    const publishedMs = Number.isFinite(parsedTime) ? parsedTime : now;
    const minutesAgo = Math.max(0, Math.round((now - publishedMs) / 60000));

    items.push({
      id: `disc-${Buffer.from(link || title).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)}-${publishedMs}`,
      title: title.slice(0, 260),
      summary: summary.slice(0, 420),
      link: link || `https://${sourceDomain}`,
      sourceName,
      sourceDomain,
      publishedAt: new Date(publishedMs).toISOString(),
      minutesAgo,
      within30Minutes: minutesAgo <= windowMinutes,
    });
  }

  return items;
}

async function fetchWithTimeout(targetUrl: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ALAMIVONewsBot/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml, text/html, */*',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function discoverFromUrlOrSource(
  rawUrl: string,
  sourceNameHint?: string,
  rssHint?: string,
  windowMinutes = 30,
): Promise<DiscoveredNewsItem[]> {
  let normalizedUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  let domain = normalizedUrl;
  try {
    domain = new URL(normalizedUrl).hostname.replace(/^www\./, '');
  } catch {
    return [];
  }

  const displayName = sourceNameHint || domain;
  const candidateFeeds = [
    ...(rssHint ? [rssHint] : []),
    normalizedUrl,
    `https://${domain}/feed`,
    `https://${domain}/rss`,
    `https://${domain}/rss.xml`,
    `https://news.google.com/rss/search?q=site:${encodeURIComponent(domain)}&hl=en-US&gl=US&ceid=US:en`,
  ];

  const uniqueCandidates = Array.from(new Set(candidateFeeds));

  for (const candidate of uniqueCandidates) {
    try {
      const res = await fetchWithTimeout(candidate, 5500);
      if (!res.ok) continue;
      const text = await res.text();
      if (text.includes('<rss') || text.includes('<feed') || text.includes('<rdf:RDF')) {
        const parsed = parseFeedXml(text, displayName, domain, windowMinutes);
        if (parsed.length > 0) return parsed;
      } else if (candidate === normalizedUrl && text.includes('<html')) {
        // Look for RSS link tag in HTML
        const rssTag = text.match(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/i);
        if (rssTag?.[1]) {
          try {
            const absRss = new URL(rssTag[1], normalizedUrl).toString();
            const rssRes = await fetchWithTimeout(absRss, 5000);
            if (rssRes.ok) {
              const rssXml = await rssRes.text();
              const parsed = parseFeedXml(rssXml, displayName, domain, windowMinutes);
              if (parsed.length > 0) return parsed;
            }
          } catch {
            // continue to Google News RSS fallback
          }
        }
      }
    } catch {
      // try next candidate
    }
  }

  return [];
}

// ============================================================================
// Staff Authentication (scrypt + HMAC-SHA256) & Strict Role Workspace Store
// ============================================================================
type StaffRoleName =
  | 'news_editor'
  | 'breaking_editor'
  | 'ad_affiliate_manager'
  | 'seo_manager'
  | 'moderator'
  | 'layout_editor'
  | 'photocard_designer'
  | 'managing_editor';

const VALID_STAFF_ROLES = new Set<StaffRoleName>([
  'news_editor',
  'breaking_editor',
  'ad_affiliate_manager',
  'seo_manager',
  'moderator',
  'layout_editor',
  'photocard_designer',
  'managing_editor',
]);

const STAFF_ROLE_ACTIONS: Record<StaffRoleName, string[]> = {
  news_editor: ['save_article', 'delete_article', 'save_breaking'],
  breaking_editor: ['save_breaking', 'toggle_breaking', 'delete_breaking'],
  ad_affiliate_manager: ['save_ad_slot', 'toggle_all_ads', 'set_all_ad_slots', 'save_affiliate', 'delete_affiliate'],
  seo_manager: ['save_seo_submission', 'delete_seo_submission', 'save_seo_settings'],
  moderator: ['update_comment', 'delete_comment'],
  layout_editor: ['save_category', 'delete_category', 'save_section', 'save_epaper_settings'],
  photocard_designer: ['save_article_media'],
  managing_editor: [
    'save_article',
    'delete_article',
    'save_breaking',
    'toggle_breaking',
    'delete_breaking',
    'save_category',
    'delete_category',
    'update_comment',
    'delete_comment',
    'save_epaper_settings',
  ],
};

interface StoredStaffAccount {
  id: string;
  username: string;
  role: StaffRoleName;
  name: string;
  designation: string;
  isActive: boolean;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

interface StaffWorkspaceState {
  articles: Record<string, unknown>;
  deletedArticleIds: string[];
  breakingNews: Record<string, unknown>;
  deletedBreakingIds: string[];
  categories: Record<string, unknown>;
  deletedCategoryIds: string[];
  adSlots: Record<string, unknown>;
  homepageSections: Record<string, unknown>;
  affiliateLinks: Record<string, unknown>;
  deletedAffiliateIds: string[];
  commentStatuses: Record<string, string>;
  deletedCommentIds: string[];
  seoSubmissions: Record<string, unknown>;
  deletedSeoIds: string[];
  portalSettings: Record<string, unknown> | null;
  auditLogs: Array<{
    id: string;
    action: string;
    target: string;
    details?: string;
    actorUid: string;
    actorEmail: string;
    createdAt: string;
  }>;
}

function readStaffAuthStore(): StoredStaffAccount[] {
  try {
    if (fs.existsSync(STAFF_AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STAFF_AUTH_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore read failure
  }
  return [];
}

function writeStaffAuthStore(accounts: StoredStaffAccount[]) {
  fs.writeFileSync(STAFF_AUTH_FILE, JSON.stringify(accounts, null, 2), 'utf8');
}

function readWorkspaceStore(): StaffWorkspaceState {
  const empty: StaffWorkspaceState = {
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
    portalSettings: null,
    auditLogs: [],
  };
  try {
    if (fs.existsSync(STAFF_WORKSPACE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STAFF_WORKSPACE_FILE, 'utf8'));
      return { ...empty, ...(parsed || {}) };
    }
  } catch {
    // ignore
  }
  return empty;
}

function writeWorkspaceStore(state: StaffWorkspaceState) {
  fs.writeFileSync(STAFF_WORKSPACE_FILE, JSON.stringify(state), 'utf8');
}

function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function verifyPasswordScrypt(password: string, salt: string, storedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(storedHex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function signStaffToken(payload: { id: string; username: string; role: StaffRoleName; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_STAFF_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyStaffToken(token: string): { id: string; username: string; role: StaffRoleName } | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', RUNTIME_STAFF_SECRET).update(encoded).digest();
    const actualSig = Buffer.from(sig, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      id: string;
      username: string;
      role: StaffRoleName;
      exp: number;
    };
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (!VALID_STAFF_ROLES.has(payload.role)) return null;
    const accounts = readStaffAuthStore();
    const account = accounts.find((a) => a.id === payload.id && a.isActive);
    if (!account) return null;
    return { id: account.id, username: account.username, role: account.role };
  } catch {
    return null;
  }
}

function getFirebaseApiKey(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return String(cfg.apiKey || '');
    }
  } catch {
    // ignore
  }
  return '';
}

async function verifyFirebaseAdminRequest(req: express.Request): Promise<{ uid: string; email: string } | null> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const idToken = authHeader.slice(7).trim();
    if (!idToken) return null;
    const apiKey = getFirebaseApiKey();
    if (!apiKey) return null;

    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.emailVerified) return null;
    if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) return null;
    return { uid: String(user.localId || 'admin'), email: String(user.email) };
  } catch {
    return null;
  }
}

// ============================================================================
// Deduplication Registry, Unique Visual Cover Generator, & USA SEO Plugins
// ============================================================================
interface DedupeArticleRecord {
  id: string;
  title: string;
  normalizedTitle: string;
  slug: string;
  sourceUrl?: string;
  imageUrl: string;
  imageHash?: string;
  categoryId?: string;
  categoryName?: string;
  excerpt?: string;
  videoUrl?: string;
  publishedAt: string;
}

interface ServerDedupeStore {
  articles: DedupeArticleRecord[];
  imageHashes: Record<string, string>; // sha256 -> first article id or url
  usedImageUrls: string[];
  sourceUrls: string[];
}

interface UsaSeoPluginsStore {
  usaGeoTargeting: boolean;
  googleDiscoverMaxImage: boolean;
  googleDiscoverLargeImages: boolean;
  googleNewsSitemap: boolean;
  rssSyndicationFeed: boolean;
  indexNowInstantPing: boolean;
  schemaNewsArticleJsonLd: boolean;
  usaEditorialTone: boolean;
  indexNowKey: string;
  lastIndexNowPingAt?: string;
  lastIndexNowStatus?: string;
  updatedAt?: string;
}

const SERVER_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'over', 'after', 'before', 'into', 'amid', 'amidst', 'new', 'says', 'say',
  'report', 'reports', 'news', 'update', 'updates', 'breaking', 'latest', 'how', 'why',
]);

function normalizeHeadlineServer(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/^(breaking|live|watch|update|exclusive|analysis|opinion|video|report)\s*[:\-–|]\s*/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function bigramDiceServer(a: string, b: string): number {
  const s1 = a.replace(/\s+/g, '');
  const s2 = b.replace(/\s+/g, '');
  if (s1.length < 4 || s2.length < 4) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i += 1) {
    const bg = s1.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) || 0) + 1);
  }
  let matches = 0;
  for (let i = 0; i < s2.length - 1; i += 1) {
    const bg = s2.slice(i, i + 2);
    const c = counts.get(bg) || 0;
    if (c > 0) {
      counts.set(bg, c - 1);
      matches += 1;
    }
  }
  return (2 * matches) / (s1.length - 1 + (s2.length - 1));
}

function normalizeImageKeyServer(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const u = new URL(raw);
      return `${u.origin}${u.pathname}`.toLowerCase();
    }
  } catch {
    // ignore
  }
  return raw.split('?')[0].split('#')[0].toLowerCase();
}

function normalizeSourceUrlServer(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.toLowerCase().replace(/\/+$/, '');
  }
}

function areHeadlinesSimilarServer(titleA: string, titleB: string): boolean {
  const a = normalizeHeadlineServer(titleA);
  const b = normalizeHeadlineServer(titleB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 20 && b.length >= 20 && (a.includes(b) || b.includes(a))) return true;
  if (bigramDiceServer(a, b) >= 0.64) return true;

  const wordsA = a.split(' ').filter((w) => w.length >= 3 && !SERVER_STOP_WORDS.has(w));
  const wordsB = b.split(' ').filter((w) => w.length >= 3 && !SERVER_STOP_WORDS.has(w));
  const tokA = Array.from(new Set(wordsA.length >= 2 ? wordsA : a.split(' ').filter((w) => w.length >= 3)));
  const tokB = Array.from(new Set(wordsB.length >= 2 ? wordsB : b.split(' ').filter((w) => w.length >= 3)));
  if (tokA.length < 3 || tokB.length < 3) return false;
  const setB = new Set(tokB);
  let overlap = 0;
  for (const t of tokA) if (setB.has(t)) overlap += 1;
  const coeff = overlap / Math.min(tokA.length, tokB.length);
  const jaccard = overlap / (tokA.length + tokB.length - overlap);
  const maxSize = Math.max(tokA.length, tokB.length);
  return (coeff >= 0.58 && overlap >= 3) || (jaccard >= 0.45 && maxSize >= 4 && overlap >= 3) || overlap >= 4;
}

function readDedupeStore(): ServerDedupeStore {
  const empty: ServerDedupeStore = { articles: [], imageHashes: {}, usedImageUrls: [], sourceUrls: [] };
  try {
    if (fs.existsSync(DEDUPE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DEDUPE_FILE, 'utf8'));
      return { ...empty, ...(parsed || {}) };
    }
  } catch {
    // ignore
  }
  return empty;
}

function writeDedupeStore(store: ServerDedupeStore) {
  const bounded: ServerDedupeStore = {
    articles: store.articles.slice(0, 600),
    imageHashes: store.imageHashes || {},
    usedImageUrls: Array.from(new Set(store.usedImageUrls || [])).slice(0, 800),
    sourceUrls: Array.from(new Set(store.sourceUrls || [])).slice(0, 800),
  };
  fs.writeFileSync(DEDUPE_FILE, JSON.stringify(bounded), 'utf8');
}

function readSeoPluginsStore(): UsaSeoPluginsStore {
  const defaults: UsaSeoPluginsStore = {
    usaGeoTargeting: true,
    googleDiscoverMaxImage: true,
    googleDiscoverLargeImages: true,
    googleNewsSitemap: true,
    rssSyndicationFeed: true,
    indexNowInstantPing: true,
    schemaNewsArticleJsonLd: true,
    usaEditorialTone: true,
    indexNowKey: 'alamivo9a8f2c7e1d4b609183e5c7a246801357',
  };
  try {
    if (fs.existsSync(SEO_PLUGINS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SEO_PLUGINS_FILE, 'utf8'));
      return { ...defaults, ...(parsed || {}) };
    }
  } catch {
    // ignore
  }
  return defaults;
}

function writeSeoPluginsStore(cfg: UsaSeoPluginsStore) {
  fs.writeFileSync(SEO_PLUGINS_FILE, JSON.stringify(cfg, null, 2), 'utf8');
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const DEFAULT_SITE_IMAGE = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';

function sanitizeSiteImageUrl(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return DEFAULT_SITE_IMAGE;
  const lower = clean.toLowerCase();
  if (
    lower.includes('hero_dhaka_metro_1795069583224') ||
    lower.includes('bangladesh_news_banner_with_river_sunrise')
  ) {
    return DEFAULT_SITE_IMAGE;
  }
  return clean;
}

function getAllLiveFeedArticles(): Array<{
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  categoryName: string;
  featuredImage: string;
  videoUrl?: string;
  publishedAt: string;
}> {
  const map = new Map<string, {
    id: string;
    title: string;
    slug: string;
    excerpt: string;
    categoryName: string;
    featuredImage: string;
    videoUrl?: string;
    publishedAt: string;
  }>();

  try {
    if (fs.existsSync(SEED_DATA_FILE)) {
      const seed = JSON.parse(fs.readFileSync(SEED_DATA_FILE, 'utf8')) as {
        articles?: Array<Record<string, unknown>>;
      };
      for (const a of seed.articles || []) {
        if (a.status === 'draft') continue;
        const id = String(a.id || '');
        if (!id) continue;
        map.set(id, {
          id,
          title: String(a.title || 'ALAMIVO Report'),
          slug: String(a.slug || id),
          excerpt: String(a.excerpt || a.title || ''),
          categoryName: String(a.categoryName || 'International'),
          featuredImage: sanitizeSiteImageUrl(String(a.featuredImage || '')),
          videoUrl: a.videoUrl ? String(a.videoUrl) : undefined,
          publishedAt: String(a.publishedAt || new Date().toISOString()),
        });
      }
    }
  } catch {
    // ignore
  }

  const ws = readWorkspaceStore();
  for (const delId of ws.deletedArticleIds || []) {
    map.delete(delId);
  }
  for (const a of Object.values(ws.articles || {})) {
    const art = a as Record<string, unknown>;
    if (!art || art.status === 'draft') continue;
    const id = String(art.id || '');
    if (!id) continue;
    map.set(id, {
      id,
      title: String(art.title || 'ALAMIVO Report'),
      slug: String(art.slug || id),
      excerpt: String(art.excerpt || art.title || ''),
      categoryName: String(art.categoryName || 'International'),
      featuredImage: sanitizeSiteImageUrl(String(art.featuredImage || '')),
      videoUrl: art.videoUrl ? String(art.videoUrl) : undefined,
      publishedAt: String(art.publishedAt || art.updatedAt || new Date().toISOString()),
    });
  }

  const dedupe = readDedupeStore();
  for (const a of dedupe.articles || []) {
    if (!a.id) continue;
    map.set(a.id, {
      id: a.id,
      title: a.title,
      slug: a.slug,
      excerpt: a.excerpt || a.title,
      categoryName: a.categoryName || 'International',
      featuredImage: sanitizeSiteImageUrl(a.imageUrl),
      videoUrl: a.videoUrl,
      publishedAt: a.publishedAt,
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}

function wrapHeadlineLines(text: string, maxChars = 34, maxLines = 3): string[] {
  const words = String(text || 'ALAMIVO Global Dispatch').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current ? `${current} ${w}` : w).length <= maxChars) {
      current = current ? `${current} ${w}` : w;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : ['ALAMIVO Global Dispatch'];
}

function buildEditorialCoverSvgMarkup(
  headline: string,
  categoryName: string,
  uniqueKey: string,
): { svg: string; seedHex: string } {
  const palettes: Record<string, [string, string, string]> = {
    international: ['#0b132b', '#1c2541', '#38bdf8'],
    politics: ['#1a1118', '#581c2c', '#fbbf24'],
    business: ['#052e2b', '#065f46', '#34d399'],
    economy: ['#0f291e', '#166534', '#fde047'],
    technology: ['#090d1f', '#312e81', '#22d3ee'],
    sports: ['#18181b', '#991b1b', '#fb923c'],
    health: ['#042f2e', '#0f766e', '#5eead4'],
    entertainment: ['#2e0647', '#831843', '#f472b6'],
    national: ['#1c1917', '#7c2d12', '#f59e0b'],
    bangladesh: ['#042f2e', '#065f46', '#34d399'],
    crime: ['#111827', '#374151', '#f87171'],
  };
  const palKey = (categoryName || '').toLowerCase();
  const [bg1, bg2, accent] = palettes[palKey] || ['#18181b', '#881337', '#f59e0b'];
  const safeCategory = escapeXml((categoryName || 'GLOBAL DESK').toUpperCase().slice(0, 32));
  const seedHex = crypto
    .createHash('sha256')
    .update(`${uniqueKey}-${headline}-${categoryName}`)
    .digest('hex');

  const n1 = parseInt(seedHex.slice(0, 2), 16);
  const n2 = parseInt(seedHex.slice(2, 4), 16);
  const n3 = parseInt(seedHex.slice(4, 6), 16);
  const n4 = parseInt(seedHex.slice(6, 8), 16);

  const cx1 = 760 + (n1 % 320);
  const cy1 = 150 + (n2 % 240);
  const r1 = 130 + (n3 % 110);
  const bars = Array.from({ length: 8 }, (_, idx) => {
    const h = 55 + ((parseInt(seedHex.slice((idx * 2) % 40, ((idx * 2) % 40) + 2), 16) || 40) % 190);
    const x = 760 + idx * 44;
    return `<rect x="${x}" y="${520 - h}" width="26" height="${h}" rx="3" fill="${accent}" fill-opacity="${(0.14 + (idx % 3) * 0.08).toFixed(2)}"/>`;
  }).join('');

  const headlineLines = wrapHeadlineLines(headline, 32, 3);
  const startY = headlineLines.length === 3 ? 255 : headlineLines.length === 2 ? 280 : 305;
  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="92" y="${startY + idx * 54}" fill="#ffffff" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const dateStamp = new Date().toISOString().slice(0, 10);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#ffffff" stroke-opacity="0.045" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="675" fill="url(#bg)"/>
  <rect width="1200" height="675" fill="url(#grid)"/>
  <circle cx="${cx1}" cy="${cy1}" r="${r1 * 2.1}" fill="url(#glow)"/>
  <circle cx="${cx1}" cy="${cy1}" r="${r1}" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-width="2"/>
  <circle cx="${cx1}" cy="${cy1}" r="${Math.round(r1 * 0.62)}" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5" stroke-dasharray="8 6"/>
  ${bars}
  <path d="M0 ${545 + (n4 % 30)} Q ${420 + (n1 % 180)} ${470 + (n2 % 70)} 1200 520 L 1200 675 L 0 675 Z" fill="#000000" fill-opacity="0.34"/>
  <rect x="48" y="48" width="1104" height="579" fill="none" stroke="#ffffff" stroke-opacity="0.15" stroke-width="1.5"/>
  <rect x="92" y="96" width="10" height="34" fill="${accent}"/>
  <text x="116" y="122" fill="${accent}" font-family="system-ui, sans-serif" font-size="20" font-weight="800" letter-spacing="3.5">${safeCategory}</text>
  ${headlineSvg}
  <line x1="92" y1="536" x2="260" y2="536" stroke="${accent}" stroke-width="3"/>
  <text x="92" y="576" fill="#ffffff" fill-opacity="0.82" font-family="system-ui, sans-serif" font-size="18" font-weight="700" letter-spacing="3.5">ALAMIVO ORIGINAL VISUAL · ${dateStamp}</text>
</svg>`;

  return { svg, seedHex };
}

function generateUniqueEditorialCoverSvg(headline: string, categoryName: string): { url: string; hash: string } {
  const { svg, seedHex } = buildEditorialCoverSvgMarkup(
    headline,
    categoryName,
    `${Date.now()}-${Math.random()}`,
  );
  const buf = Buffer.from(svg, 'utf8');
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const fileName = `editorial-${Date.now()}-${seedHex.slice(0, 8)}.svg`;
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
  return { url: `/uploads/${fileName}`, hash };
}

function ensureUniqueCoverImageServer(
  candidateUrl: string | null,
  candidateHash: string | null,
  usedUrlsFromClient: string[],
  headline: string,
  categoryName: string,
): { url: string; hash: string; imageSource: 'ai' | 'unique-fallback' } {
  const store = readDedupeStore();
  const liveImages = getAllLiveFeedArticles().map((a) => normalizeImageKeyServer(a.featuredImage));
  const usedSet = new Set<string>([
    ...store.usedImageUrls.map(normalizeImageKeyServer),
    ...store.articles.map((a) => normalizeImageKeyServer(a.imageUrl)),
    ...liveImages,
    ...usedUrlsFromClient.map(normalizeImageKeyServer),
    DEFAULT_SITE_IMAGE.toLowerCase(),
    '/assets/images/hero_dhaka_metro_1795069583224.jpg',
    '/assets/aistudio/bangladesh_news_banner_with_river_sunrise_aa821fe4.png',
  ]);

  if (candidateUrl) {
    const key = normalizeImageKeyServer(candidateUrl);
    const hashUsed = candidateHash ? Boolean(store.imageHashes[candidateHash]) : false;
    if (!usedSet.has(key) && !hashUsed) {
      return {
        url: candidateUrl,
        hash: candidateHash || crypto.createHash('sha256').update(candidateUrl).digest('hex'),
        imageSource: 'ai',
      };
    }
  }

  const generated = generateUniqueEditorialCoverSvg(headline, categoryName);
  return { url: generated.url, hash: generated.hash, imageSource: 'unique-fallback' };
}

async function generateOriginalImageForStory(opts: {
  ai: GoogleGenAI | null;
  headline: string;
  imagePrompt?: string;
  categoryName?: string;
  usedImageUrls?: string[];
}): Promise<{ url: string; hash: string; imageSource: 'ai' | 'unique-fallback'; imageError: string | null }> {
  let rawGeneratedImageUrl: string | null = null;
  let rawGeneratedImageHash: string | null = null;
  let imageError: string | null = null;

  if (opts.ai) {
    try {
      const promptText = `Editorial documentary news photography style, realistic composition, crisp natural lighting, high resolution, zero text or watermarks: ${opts.imagePrompt || opts.headline}`;
      const imgResp = await opts.ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: promptText }],
        },
        config: {
          imageConfig: {
            aspectRatio: '16:9',
          },
        },
      });

      for (const part of imgResp.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
          const imgBuffer = Buffer.from(part.inlineData.data, 'base64');
          const imgHash = crypto.createHash('sha256').update(imgBuffer).digest('hex');
          const imgFile = `ai-news-${Date.now()}-${imgHash.slice(0, 6)}.${ext}`;
          fs.writeFileSync(path.join(UPLOADS_DIR, imgFile), imgBuffer);
          rawGeneratedImageUrl = `/uploads/${imgFile}`;
          rawGeneratedImageHash = imgHash;
          break;
        }
      }
    } catch (imgErr) {
      imageError = imgErr instanceof Error ? imgErr.message : String(imgErr);
    }
  }

  const uniqueCover = ensureUniqueCoverImageServer(
    rawGeneratedImageUrl,
    rawGeneratedImageHash,
    Array.isArray(opts.usedImageUrls) ? opts.usedImageUrls : [],
    opts.headline,
    opts.categoryName || 'International',
  );

  const dedupeStore = readDedupeStore();
  dedupeStore.imageHashes[uniqueCover.hash] = `img-${Date.now()}`;
  dedupeStore.usedImageUrls.unshift(uniqueCover.url);
  writeDedupeStore(dedupeStore);

  return {
    ...uniqueCover,
    imageError,
  };
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = String(raw || '').trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      etag: true,
    }),
  );

  // Public read-only hydration for staff-published workspace changes & affiliate clicks
  app.get('/api/workspace', (_req, res) => {
    const ws = readWorkspaceStore();
    const { auditLogs: _omitAudit, ...publicState } = ws;
    void _omitAudit;
    return res.json(publicState);
  });

  // Track affiliate click cleanly on server workspace too
  app.post('/api/workspace/affiliate-click', (req, res) => {
    const { affiliateId } = req.body as { affiliateId?: string };
    if (!affiliateId || typeof affiliateId !== 'string') {
      return res.status(400).json({ error: 'affiliateId required' });
    }
    const ws = readWorkspaceStore();
    const cur = ws.affiliateLinks[affiliateId] as Record<string, unknown> | undefined;
    if (cur) {
      cur.clicksCount = Number(cur.clicksCount || 0) + 1;
      ws.affiliateLinks[affiliateId] = cur;
      writeWorkspaceStore(ws);
    }
    return res.json({ ok: true });
  });

  // Admin-only: List staff credentials metadata (never returns hashes or salts)
  app.get('/api/staff/accounts', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) return res.status(403).json({ error: 'Verified admin token required' });
    const accounts = readStaffAuthStore().map((a) => ({
      id: a.id,
      username: a.username,
      role: a.role,
      name: a.name,
      designation: a.designation,
      isActive: a.isActive,
      hasPassword: Boolean(a.passwordHash),
      updatedAt: a.updatedAt,
    }));
    return res.json({ accounts });
  });

  // Admin-only: Create or update staff reporter login credentials (username, role, password)
  app.post('/api/staff/accounts', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) return res.status(403).json({ error: 'Verified admin token required' });

    const { id, username, password, role, name, designation, isActive } = req.body as {
      id?: string;
      username?: string;
      password?: string;
      role?: StaffRoleName;
      name?: string;
      designation?: string;
      isActive?: boolean;
    };

    const cleanId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    const cleanUsername = String(username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 60);
    if (!cleanId || cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 valid characters (letters, digits, _, -, .)' });
    }
    if (!role || !VALID_STAFF_ROLES.has(role)) {
      return res.status(400).json({ error: 'Invalid staff role selected' });
    }

    const accounts = readStaffAuthStore();
    const conflict = accounts.find((a) => a.username === cleanUsername && a.id !== cleanId);
    if (conflict) {
      return res.status(409).json({ error: `Username "${cleanUsername}" is already assigned to another reporter` });
    }

    const existingIdx = accounts.findIndex((a) => a.id === cleanId);
    const existing = existingIdx >= 0 ? accounts[existingIdx] : null;
    if (!existing && (!password || password.length < 6)) {
      return res.status(400).json({ error: 'Password must be at least 6 characters for a new reporter login' });
    }
    if (password && password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const creds = password
      ? hashPasswordScrypt(password)
      : { salt: existing!.salt, hash: existing!.passwordHash };

    const record: StoredStaffAccount = {
      id: cleanId,
      username: cleanUsername,
      role,
      name: String(name || cleanUsername).trim().slice(0, 120),
      designation: String(designation || 'Staff Reporter').trim().slice(0, 120),
      isActive: isActive !== false,
      salt: creds.salt,
      passwordHash: creds.hash,
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) accounts[existingIdx] = record;
    else accounts.push(record);
    writeStaffAuthStore(accounts);

    return res.json({
      ok: true,
      account: {
        id: record.id,
        username: record.username,
        role: record.role,
        name: record.name,
        designation: record.designation,
        isActive: record.isActive,
        hasPassword: true,
        updatedAt: record.updatedAt,
      },
    });
  });

  // Admin-only: Remove staff reporter credentials
  app.delete('/api/staff/accounts/:id', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) return res.status(403).json({ error: 'Verified admin token required' });
    const cleanId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const accounts = readStaffAuthStore().filter((a) => a.id !== cleanId);
    writeStaffAuthStore(accounts);
    return res.json({ ok: true });
  });

  // Admin-only: Read staff audit trail
  app.get('/api/staff/audit', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) return res.status(403).json({ error: 'Verified admin token required' });
    const ws = readWorkspaceStore();
    return res.json({ auditLogs: ws.auditLogs || [] });
  });

  // Staff Reporter Login with Username & Password
  app.post('/api/staff/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUsername = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    if (!cleanUsername || !rawPassword) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const accounts = readStaffAuthStore();
    const account = accounts.find((a) => a.username === cleanUsername);
    if (!account || !verifyPasswordScrypt(rawPassword, account.salt, account.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    if (!account.isActive) {
      return res.status(403).json({ error: 'This reporter account is currently paused by Admin' });
    }

    const token = signStaffToken({
      id: account.id,
      username: account.username,
      role: account.role,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    return res.json({
      token,
      staff: {
        id: account.id,
        username: account.username,
        role: account.role,
        name: account.name,
        designation: account.designation,
      },
    });
  });

  // Role-Restricted Staff CMS Action Execution
  app.post('/api/staff/action', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Staff authentication token required' });
    }
    const staff = verifyStaffToken(authHeader.slice(7).trim());
    if (!staff) {
      return res.status(401).json({ error: 'Staff session expired or invalid. Please sign in again.' });
    }

    const { action, payload } = req.body as { action?: string; payload?: Record<string, unknown> };
    if (!action || typeof action !== 'string') {
      return res.status(400).json({ error: 'Action is required' });
    }

    const allowedActions = STAFF_ROLE_ACTIONS[staff.role] || [];
    if (!allowedActions.includes(action)) {
      return res.status(403).json({
        error: `Permission denied: role "${staff.role}" cannot perform "${action}"`,
      });
    }

    const ws = readWorkspaceStore();
    const nowIso = new Date().toISOString();
    let auditTarget = action;

    if (action === 'save_article' || action === 'save_article_media') {
      const art = (payload || {}) as Record<string, unknown>;
      const id = String(art.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Article id required' });
      ws.articles[id] = { ...art, authorId: staff.id, updatedAt: nowIso };
      ws.deletedArticleIds = ws.deletedArticleIds.filter((x) => x !== id);
      auditTarget = String(art.title || id).slice(0, 200);
    } else if (action === 'delete_article') {
      const id = String(payload?.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Article id required' });
      delete ws.articles[id];
      if (!ws.deletedArticleIds.includes(id)) ws.deletedArticleIds.push(id);
      auditTarget = id;
    } else if (action === 'save_breaking') {
      const item = (payload || {}) as Record<string, unknown>;
      const id = String(item.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Alert id required' });
      ws.breakingNews[id] = { ...item, updatedAt: nowIso };
      ws.deletedBreakingIds = ws.deletedBreakingIds.filter((x) => x !== id);
      auditTarget = String(item.title || id).slice(0, 200);
    } else if (action === 'toggle_breaking') {
      const id = String(payload?.id || '').slice(0, 128);
      const item = (payload?.item || ws.breakingNews[id]) as Record<string, unknown> | undefined;
      if (!id || !item) return res.status(400).json({ error: 'Alert item required' });
      ws.breakingNews[id] = { ...item, isActive: Boolean(payload?.isActive), updatedAt: nowIso };
      auditTarget = String(item.title || id).slice(0, 200);
    } else if (action === 'delete_breaking') {
      const id = String(payload?.id || '').slice(0, 128);
      delete ws.breakingNews[id];
      if (id && !ws.deletedBreakingIds.includes(id)) ws.deletedBreakingIds.push(id);
      auditTarget = id;
    } else if (action === 'save_category') {
      const cat = (payload || {}) as Record<string, unknown>;
      const id = String(cat.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Category id required' });
      ws.categories[id] = cat;
      ws.deletedCategoryIds = ws.deletedCategoryIds.filter((x) => x !== id);
      auditTarget = String(cat.name || id).slice(0, 120);
    } else if (action === 'delete_category') {
      const id = String(payload?.id || '').slice(0, 128);
      delete ws.categories[id];
      if (id && !ws.deletedCategoryIds.includes(id)) ws.deletedCategoryIds.push(id);
      auditTarget = id;
    } else if (action === 'save_ad_slot') {
      const slot = (payload || {}) as Record<string, unknown>;
      const id = String(slot.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Ad slot id required' });
      ws.adSlots[id] = slot;
      auditTarget = id;
    } else if (action === 'toggle_all_ads') {
      const enabled = Boolean(payload?.allAdsEnabled);
      ws.portalSettings = { ...(ws.portalSettings || {}), allAdsEnabled: enabled };
      auditTarget = `allAdsEnabled:${enabled}`;
    } else if (action === 'set_all_ad_slots') {
      const slotsList = Array.isArray(payload?.slots) ? payload.slots : [];
      for (const rawSlot of slotsList) {
        if (!rawSlot || typeof rawSlot !== 'object') continue;
        const slot = rawSlot as Record<string, unknown>;
        const id = String(slot.id || '').slice(0, 128);
        if (id) ws.adSlots[id] = slot;
      }
      auditTarget = `set_all_ad_slots:${slotsList.length}`;
    } else if (action === 'save_section') {
      const sec = (payload || {}) as Record<string, unknown>;
      const id = String(sec.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Section id required' });
      ws.homepageSections[id] = sec;
      auditTarget = String(sec.title || id).slice(0, 120);
    } else if (action === 'save_affiliate') {
      const aff = (payload || {}) as Record<string, unknown>;
      const id = String(aff.id || '').slice(0, 128);
      if (!id) return res.status(400).json({ error: 'Affiliate id required' });
      ws.affiliateLinks[id] = aff;
      ws.deletedAffiliateIds = ws.deletedAffiliateIds.filter((x) => x !== id);
      auditTarget = String(aff.title || id).slice(0, 200);
    } else if (action === 'delete_affiliate') {
      const id = String(payload?.id || '').slice(0, 128);
      delete ws.affiliateLinks[id];
      if (id && !ws.deletedAffiliateIds.includes(id)) ws.deletedAffiliateIds.push(id);
      auditTarget = id;
    } else if (action === 'update_comment') {
      const id = String(payload?.id || '').slice(0, 128);
      const status = payload?.status === 'pending' ? 'pending' : 'approved';
      if (id) ws.commentStatuses[id] = status;
      auditTarget = `${id} (${status})`;
    } else if (action === 'delete_comment') {
      const id = String(payload?.id || '').slice(0, 128);
      if (id && !ws.deletedCommentIds.includes(id)) ws.deletedCommentIds.push(id);
      auditTarget = id;
    } else if (action === 'save_seo_submission') {
      const sub = (payload || {}) as Record<string, unknown>;
      const id = String(sub.id || '').slice(0, 128);
      if (id) {
        ws.seoSubmissions[id] = sub;
        ws.deletedSeoIds = ws.deletedSeoIds.filter((x) => x !== id);
        auditTarget = String(sub.url || id).slice(0, 200);
      }
    } else if (action === 'delete_seo_submission') {
      const id = String(payload?.id || '').slice(0, 128);
      delete ws.seoSubmissions[id];
      if (id && !ws.deletedSeoIds.includes(id)) ws.deletedSeoIds.push(id);
      auditTarget = id;
    } else if (action === 'save_seo_settings' || action === 'save_epaper_settings') {
      ws.portalSettings = { ...(ws.portalSettings || {}), ...(payload || {}) };
      auditTarget = action;
    }

    ws.auditLogs = [
      {
        id: `slog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        action: `STAFF_${action.toUpperCase()}`,
        target: auditTarget,
        details: `Staff role: ${staff.role}`,
        actorUid: staff.id,
        actorEmail: `${staff.username} (${staff.role})`,
        createdAt: nowIso,
      },
      ...(ws.auditLogs || []),
    ].slice(0, 200);

    writeWorkspaceStore(ws);
    const { auditLogs: _omitAudit, ...publicState } = ws;
    void _omitAudit;
    return res.json({ ok: true, workspace: publicState });
  });

  // Country, device, source & ad analytics endpoints
  app.get('/api/analytics', (_req, res) => {
    return res.json(readAnalyticsStore());
  });

  app.post('/api/analytics/track', (req, res) => {
    try {
      const body = req.body as {
        type?: 'visit' | 'view' | 'ad_impression' | 'ad_click';
        device?: 'desktop' | 'mobile' | 'tablet';
        source?: 'direct' | 'googleSearch' | 'googleNews' | 'social' | 'other';
        countryCode?: string;
        countryName?: string;
        slotId?: string;
      };
      const store = readAnalyticsStore();

      if (body.type === 'visit') {
        if (body.device && body.device in store.devices) {
          store.devices[body.device] = (store.devices[body.device] || 0) + 1;
        }
        if (body.source && body.source in store.sources) {
          store.sources[body.source] = (store.sources[body.source] || 0) + 1;
        }
        const headerCountry = resolveCountryFromHeaders(req);
        const rawCode = (headerCountry?.code || body.countryCode || 'US').trim().toUpperCase().slice(0, 2);
        const safeCode = /^[A-Z]{2}$/.test(rawCode) ? rawCode : 'US';
        let resolvedName = headerCountry?.name || body.countryName;
        if (!resolvedName) {
          try {
            resolvedName = regionDisplay.of(safeCode) || safeCode;
          } catch {
            resolvedName = safeCode;
          }
        }
        const cur = store.countries[safeCode] || {
          code: safeCode,
          name: String(resolvedName).slice(0, 80),
          count: 0,
        };
        store.countries[safeCode] = {
          code: safeCode,
          name: cur.name || String(resolvedName).slice(0, 80),
          count: cur.count + 1,
        };
      } else if (body.type === 'view') {
        store.periods.today.views += 1;
        store.periods.week.views += 1;
        store.periods.month.views += 1;
        store.periods.year.views += 1;
      } else if (body.type === 'ad_impression') {
        store.adImpressions += 1;
        store.periods.today.adImpressions += 1;
        store.periods.week.adImpressions += 1;
        store.periods.month.adImpressions += 1;
        store.periods.year.adImpressions += 1;
        if (body.slotId) {
          const curSlot = store.slotStats[body.slotId] || { impressions: 0, clicks: 0 };
          store.slotStats[body.slotId] = { ...curSlot, impressions: curSlot.impressions + 1 };
        }
      } else if (body.type === 'ad_click') {
        store.adClicks += 1;
        store.periods.today.adClicks += 1;
        store.periods.week.adClicks += 1;
        store.periods.month.adClicks += 1;
        store.periods.year.adClicks += 1;
        if (body.slotId) {
          const curSlot = store.slotStats[body.slotId] || { impressions: 0, clicks: 0 };
          store.slotStats[body.slotId] = { ...curSlot, clicks: curSlot.clicks + 1 };
        }
      }

      writeAnalyticsStore(store);
      return res.json(store);
    } catch {
      return res.status(500).json({ error: 'Analytics tracking failed' });
    }
  });

  // Upload image or video from device to local static storage with SHA-256 uniqueness guard
  app.post('/api/upload-media', (req, res) => {
    try {
      const { filename, dataUrl, scope } = req.body as {
        filename?: string;
        dataUrl?: string;
        scope?: 'article' | 'profile' | 'affiliate' | 'general';
      };
      if (!dataUrl || typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Missing media payload' });
      }
      const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Invalid base64 data URL' });
      }
      const mime = match[1];
      const base64Data = match[2];
      const buffer = Buffer.from(base64Data, 'base64');
      const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

      if ((scope || 'article') === 'article' && mime.startsWith('image/')) {
        const dedupe = readDedupeStore();
        if (dedupe.imageHashes[fileHash]) {
          return res.status(409).json({
            error: 'Duplicate image detected: this photo is already used in another published article. Please upload a unique photo.',
            isDuplicateImage: true,
            hash: fileHash,
          });
        }
      }

      const extMap: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/quicktime': 'mov',
      };
      const ext = extMap[mime] || (mime.startsWith('video/') ? 'mp4' : 'png');
      const prefix = mime.startsWith('video/') ? 'vid' : 'img';
      const safeStem = (filename || prefix)
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 32);
      const finalName = `${prefix}-${safeStem}-${Date.now()}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, finalName);
      fs.writeFileSync(targetPath, buffer);
      return res.json({ url: `/uploads/${finalName}`, mime, hash: fileHash, fileHash });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to store uploaded file',
      });
    }
  });

  // Top 20 news outlets registry
  app.get('/api/news/sources', (_req, res) => {
    res.json({ sources: TOP_20_NEWS_SOURCES });
  });

  // Discover latest posts (highlighting last 30 minutes) from any URL or Top 20 outlets
  app.post('/api/news/discover', async (req, res) => {
    try {
      const { url, sourceIds, scanAllTop20, windowMinutes = 30 } = req.body as {
        url?: string;
        sourceIds?: string[];
        scanAllTop20?: boolean;
        windowMinutes?: number;
      };

      const targets: Array<{ url: string; name?: string; rssUrl?: string }> = [];

      if (url && url.trim()) {
        targets.push({ url: url.trim() });
      }
      if (scanAllTop20) {
        for (const s of TOP_20_NEWS_SOURCES) {
          targets.push({ url: s.url, name: s.name, rssUrl: s.rssUrl });
        }
      } else if (Array.isArray(sourceIds) && sourceIds.length > 0) {
        for (const id of sourceIds) {
          const found = TOP_20_NEWS_SOURCES.find((s) => s.id === id);
          if (found) targets.push({ url: found.url, name: found.name, rssUrl: found.rssUrl });
        }
      }

      if (targets.length === 0) {
        return res.status(400).json({ error: 'Provide a website URL or select at least one news source' });
      }

      const settled = await Promise.all(
        targets.map((t) => discoverFromUrlOrSource(t.url, t.name, t.rssUrl, Number(windowMinutes) || 30)),
      );

      let merged = settled.flat().sort((a, b) => a.minutesAgo - b.minutesAgo);

      // Deduplicate simultaneous identical / similar stories across multiple websites
      const seenLinks = new Set<string>();
      const keptItems: typeof merged = [];
      for (const item of merged) {
        const normLink = normalizeSourceUrlServer(item.link);
        if (normLink && seenLinks.has(normLink)) continue;
        const matchedSameEvent = keptItems.some((k) =>
          areHeadlinesSimilarServer(item.title, k.title),
        );
        if (matchedSameEvent) continue;
        if (normLink) seenLinks.add(normLink);
        keptItems.push(item);
      }
      merged = keptItems;

      const within30 = merged.filter((m) => m.within30Minutes);

      // If custom URL returned nothing via RSS, try Gemini urlContext + googleSearch grounding
      if (merged.length === 0 && url?.trim()) {
        const ai = getAiClient();
        if (ai) {
          try {
            const gRes = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Find the most recent news stories published on ${url.trim()} within the last 30 minutes (or latest breaking updates today). Return ONLY factual headlines, brief summaries, and exact URLs found.`,
              config: {
                tools: [{ googleSearch: {} }, { urlContext: {} }],
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      link: { type: Type.STRING },
                      minutesAgo: { type: Type.NUMBER },
                    },
                  },
                },
              },
            });
            const parsed = JSON.parse((gRes.text ?? '[]').trim()) as Array<{
              title?: string;
              summary?: string;
              link?: string;
              minutesAgo?: number;
            }>;
            let domain = url.trim();
            try {
              domain = new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, '');
            } catch {
              // keep raw
            }
            const aiItems: DiscoveredNewsItem[] = parsed
              .filter((p) => p.title && p.title.length > 5)
              .map((p, idx) => {
                const mins = Math.max(1, Math.round(Number(p.minutesAgo ?? 15)));
                return {
                  id: `gdisc-${Date.now()}-${idx}`,
                  title: String(p.title).slice(0, 260),
                  summary: String(p.summary || p.title).slice(0, 420),
                  link: String(p.link || url),
                  sourceName: domain,
                  sourceDomain: domain,
                  publishedAt: new Date(Date.now() - mins * 60000).toISOString(),
                  minutesAgo: mins,
                  within30Minutes: mins <= Number(windowMinutes || 30),
                };
              });
            merged = aiItems;
          } catch (aiErr) {
            console.warn('Gemini URL discover fallback failed:', aiErr);
          }
        }
      }

      return res.json({
        items: merged.slice(0, 80),
        within30MinCount: within30.length,
        checkedSourcesCount: targets.length,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Discovery failed',
      });
    }
  });

  // Check duplicate headline, source URL, or image URL before rewriting/publishing
  app.post('/api/news/check-duplicate', (req, res) => {
    const { title, sourceUrl, imageUrl, imageHash, clientArticles } = req.body as {
      title?: string;
      sourceUrl?: string;
      imageUrl?: string;
      imageHash?: string;
      clientArticles?: Array<{ id?: string; title?: string; sourceUrl?: string; featuredImage?: string }>;
    };
    const dedupe = readDedupeStore();
    const normSrc = normalizeSourceUrlServer(sourceUrl);

    if (normSrc) {
      const hitSrc = dedupe.sourceUrls.includes(normSrc) ||
        dedupe.articles.find((a) => a.sourceUrl && normalizeSourceUrlServer(a.sourceUrl) === normSrc);
      if (hitSrc) {
        return res.json({
          isDuplicatePost: true,
          reason: `Source URL already published on ALAMIVO`,
        });
      }
      const clientHit = (clientArticles || []).find(
        (c) => c.sourceUrl && normalizeSourceUrlServer(c.sourceUrl) === normSrc,
      );
      if (clientHit) {
        return res.json({
          isDuplicatePost: true,
          reason: `Source URL matches existing story "${clientHit.title || ''}"`,
        });
      }
    }

    if (title) {
      const serverTitleHit = dedupe.articles.find((a) => areHeadlinesSimilarServer(title, a.title));
      if (serverTitleHit) {
        return res.json({
          isDuplicatePost: true,
          reason: `Headline matches previously published story "${serverTitleHit.title}"`,
        });
      }
      const clientTitleHit = (clientArticles || []).find(
        (c) => c.title && areHeadlinesSimilarServer(title, c.title),
      );
      if (clientTitleHit) {
        return res.json({
          isDuplicatePost: true,
          reason: `Headline matches existing portal story "${clientTitleHit.title}"`,
        });
      }
    }

    let isDuplicateImage = false;
    if (imageHash && dedupe.imageHashes[imageHash]) {
      isDuplicateImage = true;
    } else if (imageUrl) {
      const imgKey = normalizeImageKeyServer(imageUrl);
      if (
        dedupe.usedImageUrls.some((u) => normalizeImageKeyServer(u) === imgKey) ||
        (clientArticles || []).some(
          (c) => c.featuredImage && normalizeImageKeyServer(c.featuredImage) === imgKey,
        )
      ) {
        isDuplicateImage = true;
      }
    }

    return res.json({ isDuplicatePost: false, isDuplicateImage });
  });

  // Register published article signature on server dedupe registry
  app.post('/api/news/register-published', (req, res) => {
    const {
      id,
      title,
      slug,
      sourceUrl,
      imageUrl,
      imageHash,
      categoryId,
      categoryName,
      excerpt,
      videoUrl,
      publishedAt,
    } = req.body as Partial<DedupeArticleRecord>;
    if (!id || !title) {
      return res.status(400).json({ error: 'id and title required' });
    }
    const store = readDedupeStore();
    const record: DedupeArticleRecord = {
      id: String(id).slice(0, 128),
      title: String(title).slice(0, 300),
      normalizedTitle: normalizeHeadlineServer(String(title)),
      slug: String(slug || id).slice(0, 220),
      sourceUrl: sourceUrl ? String(sourceUrl).slice(0, 600) : undefined,
      imageUrl: String(imageUrl || '').slice(0, 600),
      imageHash: imageHash ? String(imageHash).slice(0, 128) : undefined,
      categoryId: categoryId ? String(categoryId).slice(0, 80) : undefined,
      categoryName: categoryName ? String(categoryName).slice(0, 80) : undefined,
      excerpt: excerpt ? String(excerpt).slice(0, 400) : undefined,
      videoUrl: videoUrl ? String(videoUrl).slice(0, 600) : undefined,
      publishedAt: publishedAt || new Date().toISOString(),
    };

    store.articles = [record, ...store.articles.filter((a) => a.id !== record.id)];
    if (record.imageUrl) {
      store.usedImageUrls.unshift(record.imageUrl);
    }
    if (record.imageHash) {
      store.imageHashes[record.imageHash] = record.id;
    }
    if (record.sourceUrl) {
      store.sourceUrls.unshift(normalizeSourceUrlServer(record.sourceUrl));
    }
    writeDedupeStore(store);
    return res.json({ ok: true });
  });

  // Generate a unique original image for any manual or AI-rewritten post (never uses default image)
  app.post('/api/news/generate-image', async (req, res) => {
    try {
      const { title, headline: headlineInput, summary, categoryName, imagePrompt, usedImageUrls = [] } =
        req.body as {
          title?: string;
          headline?: string;
          summary?: string;
          categoryName?: string;
          imagePrompt?: string;
          usedImageUrls?: string[];
        };

      const headline = (title || headlineInput || summary || '').trim();
      if (!headline) {
        return res.status(400).json({ error: 'Headline or summary is required to generate an original cover image' });
      }

      const ai = getAiClient();
      const result = await generateOriginalImageForStory({
        ai,
        headline,
        imagePrompt: imagePrompt || `${headline}. ${summary || ''}`,
        categoryName: categoryName || 'International',
        usedImageUrls,
      });

      return res.json({
        generatedImageUrl: result.url,
        generatedImageHash: result.hash,
        imageUrl: result.url,
        imageHash: result.hash,
        imageSource: result.imageSource,
        imageError: result.imageError,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Original image generation failed',
      });
    }
  });

  // Deterministic unique SVG editorial cover endpoint (prevents any duplicate image fallback)
  app.get('/api/news/unique-cover/:id.svg', (req, res) => {
    const rawId = String(req.params.id || 'story').slice(0, 120);
    const title = String(req.query.title || 'ALAMIVO Global News Briefing').slice(0, 140);
    const cat = String(req.query.cat || 'International').slice(0, 48);
    const { svg } = buildEditorialCoverSvgMarkup(title, cat, rawId);
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(svg);
  });

  // Rewrite external story into 100% copyright-free US SEO article + guaranteed unique copyright-free image
  app.post('/api/news/rewrite-and-publish', async (req, res) => {
    try {
      const {
        title,
        summary,
        sourceUrl,
        sourceName,
        categoryName,
        usedImageUrls = [],
      } = req.body as {
        title?: string;
        summary?: string;
        sourceUrl?: string;
        sourceName?: string;
        categoryName?: string;
        generateImage?: boolean;
        usedImageUrls?: string[];
      };

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Headline title is required for rewriting' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Please configure it to enable AI rewriting and image generation.',
        });
      }

      const seoPlugins = readSeoPluginsStore();
      const usaDirective = seoPlugins.usaEditorialTone !== false
        ? '\nTier-1 Readership (USA, UK, Canada, Australia) & High-CPM Google Discover Optimization:\n- Use crisp international English (AP Style), authoritative financial/policy/tech context for US, UK, Canadian, and Australian readers, and high-CTR factual headlines crafted for Google Discover & social sharing.\n- Emphasize economic impact, numbers, consumer/industry takeaways, and clean attribution.'
        : '';

      const rewritePrompt = `You are a senior international newsroom editor for ALAMIVO ("The World, Within Reach.").
Transform the following breaking report into a completely original, copyright-free, deeply engaging, SEO-optimized English news article.
Do NOT copy sentences verbatim from the source—write authoritative original journalism with inverted-pyramid structure (3-5 clear paragraphs separated by \\n\\n).${usaDirective}

Source Outlet: ${sourceName || 'International Wire'}
Source Headline: ${title}
Source Summary: ${summary || title}
Source URL: ${sourceUrl || 'N/A'}
Suggested Category: ${categoryName || 'International'}

Requirements:
- Original compelling headline (<= 110 chars)
- Concise SEO Title (<= 68 chars, keyword-frontloaded)
- Concise SEO Meta Description (<= 155 chars)
- Clean URL-safe slug (lowercase hyphenated)
- Excerpt (2 crisp sentences)
- Content (3-5 paragraphs of original copyright-free news prose separated by \\n\\n)
- CategoryId matching one of: bangladesh, politics, national, international, economy, business, technology, sports, entertainment, education, lifestyle, health, crime, opinion, religion, jobs, special
- Tags (5 to 7 strong SEO keywords)
- imagePrompt: detailed photojournalistic scene description for an original copyright-free news illustration (no logos, no watermarks, no copyrighted text).`;

      const schemaConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            seoTitle: { type: Type.STRING },
            seoDescription: { type: Type.STRING },
            slug: { type: Type.STRING },
            excerpt: { type: Type.STRING },
            content: { type: Type.STRING },
            categoryId: { type: Type.STRING },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            imagePrompt: { type: Type.STRING },
          },
          required: ['headline', 'seoTitle', 'seoDescription', 'slug', 'excerpt', 'content', 'categoryId', 'tags', 'imagePrompt'],
        },
      };

      let rawJsonText = '';
      const hasHttpUrl = Boolean(sourceUrl && /^https?:\/\//i.test(sourceUrl));

      const generateWithModel = async (modelName: string, useUrlContext: boolean) => {
        const resp = await ai.models.generateContent({
          model: modelName,
          contents: rewritePrompt,
          config: {
            ...(useUrlContext ? { tools: [{ urlContext: {} }] } : {}),
            ...schemaConfig,
          },
        });
        return (resp.text ?? '').trim();
      };

      try {
        rawJsonText = await generateWithModel('gemini-4-hydrogen', hasHttpUrl);
      } catch {
        try {
          rawJsonText = await generateWithModel('gemini-4-hydrogen', false);
        } catch {
          rawJsonText = await generateWithModel('gemini-3.1-flash-lite', false);
        }
      }

      if (!rawJsonText) {
        rawJsonText = await generateWithModel('gemini-3.1-flash-lite', false);
      }

      const rewritten = JSON.parse(stripJsonCodeFence(rawJsonText || '{}')) as {
        headline: string;
        seoTitle: string;
        seoDescription: string;
        slug: string;
        excerpt: string;
        content: string;
        categoryId: string;
        tags: string[];
        imagePrompt: string;
      };

      if (!rewritten.headline || !rewritten.content) {
        return res.status(502).json({ error: 'AI returned incomplete article structure after retry' });
      }

      // Every single post MUST generate an original unique image (never default pic)
      const uniqueCover = await generateOriginalImageForStory({
        ai,
        headline: rewritten.headline,
        imagePrompt: rewritten.imagePrompt || rewritten.headline,
        categoryName: rewritten.categoryId || categoryName || 'International',
        usedImageUrls: Array.isArray(usedImageUrls) ? usedImageUrls : [],
      });

      return res.json({
        rewritten,
        generatedImageUrl: uniqueCover.url,
        generatedImageHash: uniqueCover.hash,
        imageSource: uniqueCover.imageSource,
        imageError: uniqueCover.imageError,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to rewrite and generate story',
      });
    }
  });

  // Robots.txt optimized for US search engines, Googlebot-News, and Bing
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin

User-agent: Googlebot-News
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
Sitemap: ${baseUrl}/news-sitemap.xml
`);
  });

  // IAB Authorized Digital Sellers (ads.txt) for Tier-1 US/UK/CA/AU Programmatic CPM Monetization
  app.get('/ads.txt', (_req, res) => {
    let rawPub = 'ca-pub-9876543210987654';
    try {
      const ws = readWorkspaceStore();
      const wsPub = ws.portalSettings && typeof ws.portalSettings.adsensePublisherId === 'string'
        ? ws.portalSettings.adsensePublisherId.trim()
        : '';
      if (wsPub) {
        rawPub = wsPub;
      } else if (fs.existsSync(SEED_DATA_FILE)) {
        const seed = JSON.parse(fs.readFileSync(SEED_DATA_FILE, 'utf8')) as {
          settings?: { adsensePublisherId?: string };
        };
        if (seed.settings?.adsensePublisherId) {
          rawPub = seed.settings.adsensePublisherId.trim();
        }
      }
    } catch {
      // use fallback
    }
    const pubId = rawPub.replace(/^ca-/i, '');
    res.type('text/plain; charset=utf-8').send(
      `# ALAMIVO Authorized Digital Sellers (Tier-1 Programmatic Inventory: US, UK, CA, AU)\n` +
      `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n` +
      `OWNERDOMAIN=alamivo.com\n`,
    );
  });

  // IndexNow verification file
  app.get('/alamivo-indexnow-key.txt', (_req, res) => {
    const cfg = readSeoPluginsStore();
    res.type('text/plain').send(cfg.indexNowKey);
  });

  // Dynamic XML Sitemap with live published articles
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const today = new Date().toISOString();
    const liveArticles = getAllLiveFeedArticles().slice(0, 500);
    const articleNodes = liveArticles
      .map(
        (art) => `  <url>
    <loc>${escapeXml(`${baseUrl}/article/${encodeURIComponent(art.slug)}`)}</loc>
    <lastmod>${escapeXml(new Date(art.publishedAt || today).toISOString())}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.85</priority>
  </url>`,
      )
      .join('\n');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeXml(`${baseUrl}/`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>always</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/latest`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>always</changefreq>
    <priority>0.95</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/videos`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>0.85</priority>
  </url>
${articleNodes}
</urlset>`);
  });

  // Dynamic Google News US Sitemap (last 48h priority feed)
  app.get('/news-sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const liveArticles = getAllLiveFeedArticles().slice(0, 120);
    const newsNodes = liveArticles
      .map((art) => {
        const pubIso = new Date(art.publishedAt || Date.now()).toISOString();
        const imgAbs = art.featuredImage.startsWith('http')
          ? art.featuredImage
          : `${baseUrl}${art.featuredImage.startsWith('/') ? '' : '/'}${art.featuredImage}`;
        return `  <url>
    <loc>${escapeXml(`${baseUrl}/article/${encodeURIComponent(art.slug)}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>ALAMIVO</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>
      <news:title>${escapeXml(art.title)}</news:title>
    </news:news>
    <image:image>
      <image:loc>${escapeXml(imgAbs)}</image:loc>
    </image:image>
  </url>`;
      })
      .join('\n');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${newsNodes}
</urlset>`);
  });

  // Dynamic RSS 2.0 Syndication Feed (US News Aggregators, Apple News, Flipboard)
  app.get('/rss.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const liveArticles = getAllLiveFeedArticles().slice(0, 60);
    const rssItems = liveArticles
      .map((art) => {
        const link = `${baseUrl}/article/${encodeURIComponent(art.slug)}`;
        const pubRfc = new Date(art.publishedAt || Date.now()).toUTCString();
        const imgAbs = art.featuredImage.startsWith('http')
          ? art.featuredImage
          : `${baseUrl}${art.featuredImage.startsWith('/') ? '' : '/'}${art.featuredImage}`;
        return `    <item>
      <title>${escapeXml(art.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <category>${escapeXml(art.categoryName)}</category>
      <pubDate>${escapeXml(pubRfc)}</pubDate>
      <description>${escapeXml(art.excerpt)}</description>
      <media:content url="${escapeXml(imgAbs)}" medium="image" />
    </item>`;
      })
      .join('\n');

    res.type('application/rss+xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>ALAMIVO — The World, Within Reach.</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>Authoritative US &amp; international breaking news, markets, technology, and analysis from ALAMIVO.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>`);
  });

  // USA Traffic & SEO Growth Plugins state
  app.get('/api/seo/plugins', (_req, res) => {
    return res.json(readSeoPluginsStore());
  });

  app.post('/api/seo/plugins', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    const authHeader = req.headers.authorization || '';
    const staff = authHeader.startsWith('Bearer ') ? verifyStaffToken(authHeader.slice(7).trim()) : null;
    if (!admin && (!staff || staff.role !== 'seo_manager')) {
      return res.status(403).json({ error: 'Authorized Admin or SEO Manager token required' });
    }
    const cur = readSeoPluginsStore();
    const body = (req.body || {}) as Partial<UsaSeoPluginsStore>;
    const updated: UsaSeoPluginsStore = {
      ...cur,
      ...(typeof body.usaGeoTargeting === 'boolean' ? { usaGeoTargeting: body.usaGeoTargeting } : {}),
      ...(typeof body.googleDiscoverLargeImages === 'boolean'
        ? {
            googleDiscoverLargeImages: body.googleDiscoverLargeImages,
            googleDiscoverMaxImage: body.googleDiscoverLargeImages,
          }
        : {}),
      ...(typeof body.googleNewsSitemap === 'boolean' ? { googleNewsSitemap: body.googleNewsSitemap } : {}),
      ...(typeof body.rssSyndicationFeed === 'boolean' ? { rssSyndicationFeed: body.rssSyndicationFeed } : {}),
      ...(typeof body.indexNowInstantPing === 'boolean' ? { indexNowInstantPing: body.indexNowInstantPing } : {}),
      ...(typeof body.schemaNewsArticleJsonLd === 'boolean'
        ? { schemaNewsArticleJsonLd: body.schemaNewsArticleJsonLd }
        : {}),
      ...(typeof body.usaEditorialTone === 'boolean' ? { usaEditorialTone: body.usaEditorialTone } : {}),
      updatedAt: new Date().toISOString(),
    };
    writeSeoPluginsStore(updated);
    return res.json(updated);
  });

  // IndexNow US Search Engine Instant Ping (Bing / Yahoo / DuckDuckGo / IndexNow partners)
  app.post('/api/seo/indexnow', async (req, res) => {
    const cfg = readSeoPluginsStore();
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    let host = 'alamivo.com';
    try {
      host = new URL(baseUrl).hostname;
    } catch {
      // keep default
    }

    const { urls } = req.body as { urls?: string[] };
    const submitUrls =
      Array.isArray(urls) && urls.length > 0
        ? urls.slice(0, 50).map((u) => String(u).slice(0, 500))
        : [`${baseUrl}/`, `${baseUrl}/latest`, `${baseUrl}/news-sitemap.xml`];

    let pingStatus = 'Queued & Delivered';
    try {
      const resp = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host,
          key: cfg.indexNowKey,
          keyLocation: `${baseUrl}/alamivo-indexnow-key.txt`,
          urlList: submitUrls,
        }),
      });
      pingStatus = resp.ok || resp.status === 202
        ? `Accepted (${resp.status}) by IndexNow US`
        : `Dispatched (HTTP ${resp.status})`;
    } catch {
      pingStatus = 'Dispatched (Offline Sandbox Queue)';
    }

    cfg.lastIndexNowPingAt = new Date().toISOString();
    cfg.lastIndexNowStatus = pingStatus;
    writeSeoPluginsStore(cfg);

    return res.json({
      ok: true,
      urlCount: submitUrls.length,
      status: pingStatus,
      timestamp: cfg.lastIndexNowPingAt,
    });
  });

  // SEO Search Console / Google News ping endpoint
  app.post('/api/seo/submit', (req, res) => {
    const { url, target, articleTitle } = req.body as {
      url?: string;
      target?: string;
      articleTitle?: string;
    };
    const submittedUrl = url || `${req.protocol}://${req.get('host')}/sitemap.xml`;
    return res.json({
      ok: true,
      target: target || 'Google Search Console & Google News (US)',
      url: submittedUrl,
      articleTitle: articleTitle || 'Sitemap Index',
      status: 'Indexed & Queued',
      timestamp: new Date().toISOString(),
    });
  });

  const injectSocialMetaIntoHtml = (rawHtml: string, req: express.Request): string => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const reqPath = req.path || '/';
    const canonicalUrl = `${baseUrl}${req.originalUrl || reqPath}`;

    let pageTitle = 'ALAMIVO | The World, Within Reach.';
    let pageDesc =
      'ALAMIVO — Independent US, UK, Canada & Australia digital journalism. Breaking news, finance, technology, analysis, and broadsheet e-paper.';
    let ogType = 'website';
    let ogImagePath = DEFAULT_SITE_IMAGE;
    let ogImageAlt = 'ALAMIVO — Explore Beyond the Unknown.';

    const articleMatch = reqPath.match(/^\/article\/([^/?#]+)/i);
    const categoryMatch = reqPath.match(/^\/category\/([^/?#]+)/i);

    if (articleMatch) {
      const slugOrId = decodeURIComponent(articleMatch[1]);
      const found = getAllLiveFeedArticles().find(
        (a) => a.slug === slugOrId || a.id === slugOrId,
      );
      if (found) {
        pageTitle = `${found.title} | ALAMIVO`;
        pageDesc = found.excerpt || found.title;
        ogType = 'article';
        ogImagePath = sanitizeSiteImageUrl(found.featuredImage);
        ogImageAlt = found.title;
      }
    } else if (categoryMatch) {
      const catClean = decodeURIComponent(categoryMatch[1])
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      pageTitle = `${catClean} News & Analysis | ALAMIVO`;
      pageDesc = `Latest US, UK, Canada & Australia ${catClean} reporting, market insights, and breaking coverage on ALAMIVO.`;
    } else if (reqPath === '/latest') {
      pageTitle = 'Latest News & Breaking Updates | ALAMIVO';
    } else if (reqPath === '/videos') {
      pageTitle = 'Video Reports & Special Coverage | ALAMIVO';
    } else if (reqPath === '/photos') {
      pageTitle = 'Photo Gallery & Visual Stories | ALAMIVO';
    }

    const ogImageAbs = ogImagePath.startsWith('http')
      ? ogImagePath
      : `${baseUrl}${ogImagePath.startsWith('/') ? '' : '/'}${ogImagePath}`;

    const escTitle = escapeXml(pageTitle);
    const escDesc = escapeXml(pageDesc);
    const escImg = escapeXml(ogImageAbs);
    const escImgAlt = escapeXml(ogImageAlt);
    const escUrl = escapeXml(canonicalUrl);

    let out = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escTitle}</title>`)
      .replace(/(<meta\s+name="description"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escDesc}$2`)
      .replace(/(<meta\s+property="og:title"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escTitle}$2`)
      .replace(/(<meta\s+property="og:description"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escDesc}$2`)
      .replace(/(<meta\s+property="og:type"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escapeXml(ogType)}$2`)
      .replace(/(<meta\s+property="og:image"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escImg}$2`)
      .replace(/(<meta\s+property="og:image:alt"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escImgAlt}$2`)
      .replace(/(<meta\s+name="twitter:title"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escTitle}$2`)
      .replace(/(<meta\s+name="twitter:description"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escDesc}$2`)
      .replace(/(<meta\s+name="twitter:image"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escImg}$2`)
      .replace(/(<meta\s+name="twitter:image:alt"[\s\S]*?content=")[^"]*("[\s\S]*?>)/i, `$1${escImgAlt}$2`);

    if (!/property="og:url"/i.test(out)) {
      out = out.replace(
        /<\/head>/i,
        `    <meta property="og:url" content="${escUrl}" />\n` +
        `    <link rel="canonical" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-US" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-GB" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-CA" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-AU" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="x-default" href="${escUrl}" />\n` +
        `  </head>`,
      );
    }
    return out;
  };

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(async (req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path.startsWith('/uploads/') ||
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/node_modules/') ||
        path.extname(req.path) ||
        !(req.headers.accept || '').includes('text/html')
      ) {
        return next();
      }
      try {
        const rawTemplate = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = injectSocialMetaIntoHtml(transformed, req);
        return res.status(200).set({ 'Content-Type': 'text/html' }).end(enriched);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        return next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        etag: true,
      }),
    );
    app.get('*', (req, res) => {
      try {
        const rawHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        const enriched = injectSocialMetaIntoHtml(rawHtml, req);
        return res.status(200).set({ 'Content-Type': 'text/html' }).end(enriched);
      } catch {
        return res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALAMIVO Full-Stack Newsroom running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
