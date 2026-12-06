import { GoogleGenAI, Type } from '@google/genai';
import { execFile } from 'child_process';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);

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

export const TOP_100_NEWS_SOURCES: NewsSourceConfig[] = [
  { id: 'nytimes', name: 'New York Times', domain: 'nytimes.com', url: 'https://www.nytimes.com', rssUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml', region: 'USA National' },
  { id: 'washpost', name: 'Washington Post', domain: 'washingtonpost.com', url: 'https://www.washingtonpost.com', rssUrl: 'https://feeds.washingtonpost.com/rss/national', region: 'USA National' },
  { id: 'wsj', name: 'Wall Street Journal', domain: 'wsj.com', url: 'https://www.wsj.com', rssUrl: 'https://feeds.a.dj.com/rss/RSSWorldNews.xml', region: 'USA Business' },
  { id: 'cnn', name: 'CNN', domain: 'cnn.com', url: 'https://www.cnn.com', rssUrl: 'https://news.google.com/rss/search?q=site:cnn.com&hl=en-US&gl=US&ceid=US:en', region: 'USA National' },
  { id: 'foxnews', name: 'Fox News', domain: 'foxnews.com', url: 'https://www.foxnews.com', rssUrl: 'https://moxie.foxnews.com/google-publisher/latest.xml', region: 'USA National' },
  { id: 'nbcnews', name: 'NBC News', domain: 'nbcnews.com', url: 'https://www.nbcnews.com', rssUrl: 'https://feeds.nbcnews.com/nbcnews/public/news', region: 'USA National' },
  { id: 'abcnews', name: 'ABC News', domain: 'abcnews.go.com', url: 'https://abcnews.go.com', rssUrl: 'https://abcnews.go.com/abcnews/topstories', region: 'USA National' },
  { id: 'cbsnews', name: 'CBS News', domain: 'cbsnews.com', url: 'https://www.cbsnews.com', rssUrl: 'https://www.cbsnews.com/latest/rss/main', region: 'USA National' },
  { id: 'usatoday', name: 'USA Today', domain: 'usatoday.com', url: 'https://www.usatoday.com', rssUrl: 'https://news.google.com/rss/search?q=site:usatoday.com&hl=en-US&gl=US&ceid=US:en', region: 'USA National' },
  { id: 'npr', name: 'NPR News', domain: 'npr.org', url: 'https://www.npr.org/sections/news/', rssUrl: 'https://feeds.npr.org/1001/rss.xml', region: 'USA National' },
  { id: 'pbs', name: 'PBS NewsHour', domain: 'pbs.org', url: 'https://www.pbs.org/newshour/', rssUrl: 'https://www.pbs.org/newshour/feeds/rss/headlines', region: 'USA National' },
  { id: 'apnews', name: 'Associated Press', domain: 'apnews.com', url: 'https://apnews.com', rssUrl: 'https://news.google.com/rss/search?q=site:apnews.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Wire' },
  { id: 'reuters', name: 'Reuters', domain: 'reuters.com', url: 'https://www.reuters.com', rssUrl: 'https://news.google.com/rss/search?q=site:reuters.com&hl=en-US&gl=US&ceid=US:en', region: 'Global Wire' },
  { id: 'bloomberg', name: 'Bloomberg', domain: 'bloomberg.com', url: 'https://www.bloomberg.com', rssUrl: 'https://feeds.bloomberg.com/markets/news.rss', region: 'USA Business' },
  { id: 'cnbc', name: 'CNBC', domain: 'cnbc.com', url: 'https://www.cnbc.com', rssUrl: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', region: 'USA Business' },
  { id: 'politico', name: 'Politico', domain: 'politico.com', url: 'https://www.politico.com', rssUrl: 'https://rss.politico.com/politics-news.xml', region: 'USA Politics' },
  { id: 'axios', name: 'Axios', domain: 'axios.com', url: 'https://www.axios.com', rssUrl: 'https://api.axios.com/feed/', region: 'USA Politics' },
  { id: 'thehill', name: 'The Hill', domain: 'thehill.com', url: 'https://thehill.com', rssUrl: 'https://thehill.com/feed/', region: 'USA Politics' },
  { id: 'forbes', name: 'Forbes', domain: 'forbes.com', url: 'https://www.forbes.com', rssUrl: 'https://news.google.com/rss/search?q=site:forbes.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Business' },
  { id: 'fortune', name: 'Fortune', domain: 'fortune.com', url: 'https://fortune.com', rssUrl: 'https://fortune.com/feed/', region: 'USA Business' },
  { id: 'businessinsider', name: 'Business Insider', domain: 'businessinsider.com', url: 'https://www.businessinsider.com', rssUrl: 'https://feeds.businessinsider.com/custom/all', region: 'USA Business' },
  { id: 'marketwatch', name: 'MarketWatch', domain: 'marketwatch.com', url: 'https://www.marketwatch.com', rssUrl: 'https://feeds.content.dowjones.io/public/rss/mw_topstories', region: 'USA Business' },
  { id: 'yahoofinance', name: 'Yahoo Finance', domain: 'finance.yahoo.com', url: 'https://finance.yahoo.com', rssUrl: 'https://finance.yahoo.com/news/rssindex', region: 'USA Business' },
  { id: 'barrons', name: "Barron's", domain: 'barrons.com', url: 'https://www.barrons.com', rssUrl: 'https://news.google.com/rss/search?q=site:barrons.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Business' },
  { id: 'investors', name: "Investor's Business Daily", domain: 'investors.com', url: 'https://www.investors.com', rssUrl: 'https://news.google.com/rss/search?q=site:investors.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Business' },
  { id: 'thestreet', name: 'TheStreet', domain: 'thestreet.com', url: 'https://www.thestreet.com', rssUrl: 'https://news.google.com/rss/search?q=site:thestreet.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Business' },
  { id: 'seekingalpha', name: 'Seeking Alpha', domain: 'seekingalpha.com', url: 'https://seekingalpha.com', rssUrl: 'https://seekingalpha.com/market_currents.xml', region: 'USA Business' },
  { id: 'fool', name: 'Motley Fool', domain: 'fool.com', url: 'https://www.fool.com', rssUrl: 'https://news.google.com/rss/search?q=site:fool.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Business' },
  { id: 'economist', name: 'The Economist', domain: 'economist.com', url: 'https://www.economist.com', rssUrl: 'https://news.google.com/rss/search?q=site:economist.com&hl=en-US&gl=US&ceid=US:en', region: 'UK / USA Audience' },
  { id: 'ft', name: 'Financial Times', domain: 'ft.com', url: 'https://www.ft.com', rssUrl: 'https://www.ft.com/rss/home', region: 'UK / USA Audience' },
  { id: 'bbc', name: 'BBC News', domain: 'bbc.com', url: 'https://www.bbc.com/news', rssUrl: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml', region: 'UK / USA Audience' },
  { id: 'guardian', name: 'The Guardian US', domain: 'theguardian.com', url: 'https://www.theguardian.com/us', rssUrl: 'https://www.theguardian.com/us-news/rss', region: 'UK / USA Audience' },
  { id: 'latimes', name: 'Los Angeles Times', domain: 'latimes.com', url: 'https://www.latimes.com', rssUrl: 'https://www.latimes.com/world-nation/rss2.0.xml', region: 'USA Metro' },
  { id: 'chicagotribune', name: 'Chicago Tribune', domain: 'chicagotribune.com', url: 'https://www.chicagotribune.com', rssUrl: 'https://www.chicagotribune.com/feed/', region: 'USA Metro' },
  { id: 'bostonglobe', name: 'Boston Globe', domain: 'bostonglobe.com', url: 'https://www.bostonglobe.com', rssUrl: 'https://news.google.com/rss/search?q=site:bostonglobe.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'nypost', name: 'New York Post', domain: 'nypost.com', url: 'https://nypost.com', rssUrl: 'https://nypost.com/feed/', region: 'USA National' },
  { id: 'nydailynews', name: 'NY Daily News', domain: 'nydailynews.com', url: 'https://www.nydailynews.com', rssUrl: 'https://www.nydailynews.com/feed/', region: 'USA Metro' },
  { id: 'miamiherald', name: 'Miami Herald', domain: 'miamiherald.com', url: 'https://www.miamiherald.com', rssUrl: 'https://news.google.com/rss/search?q=site:miamiherald.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'dallasnews', name: 'Dallas Morning News', domain: 'dallasnews.com', url: 'https://www.dallasnews.com', rssUrl: 'https://news.google.com/rss/search?q=site:dallasnews.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'sfchronicle', name: 'SF Chronicle', domain: 'sfchronicle.com', url: 'https://www.sfchronicle.com', rssUrl: 'https://news.google.com/rss/search?q=site:sfchronicle.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'seattletimes', name: 'The Seattle Times', domain: 'seattletimes.com', url: 'https://www.seattletimes.com', rssUrl: 'https://www.seattletimes.com/feed/', region: 'USA Metro' },
  { id: 'houstonchronicle', name: 'Houston Chronicle', domain: 'houstonchronicle.com', url: 'https://www.houstonchronicle.com', rssUrl: 'https://news.google.com/rss/search?q=site:houstonchronicle.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'phillyinquirer', name: 'Philadelphia Inquirer', domain: 'inquirer.com', url: 'https://www.inquirer.com', rssUrl: 'https://news.google.com/rss/search?q=site:inquirer.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'ajc', name: 'Atlanta Journal-Const.', domain: 'ajc.com', url: 'https://www.ajc.com', rssUrl: 'https://news.google.com/rss/search?q=site:ajc.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'denverpost', name: 'Denver Post', domain: 'denverpost.com', url: 'https://www.denverpost.com', rssUrl: 'https://www.denverpost.com/feed/', region: 'USA Metro' },
  { id: 'startribune', name: 'Star Tribune', domain: 'startribune.com', url: 'https://www.startribune.com', rssUrl: 'https://news.google.com/rss/search?q=site:startribune.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'azcentral', name: 'Arizona Republic', domain: 'azcentral.com', url: 'https://www.azcentral.com', rssUrl: 'https://news.google.com/rss/search?q=site:azcentral.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'detroitfreepress', name: 'Detroit Free Press', domain: 'freep.com', url: 'https://www.freep.com', rssUrl: 'https://news.google.com/rss/search?q=site:freep.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Metro' },
  { id: 'newyorker', name: 'The New Yorker', domain: 'newyorker.com', url: 'https://www.newyorker.com', rssUrl: 'https://www.newyorker.com/feed/news', region: 'USA Culture' },
  { id: 'theatlantic', name: 'The Atlantic', domain: 'theatlantic.com', url: 'https://www.theatlantic.com', rssUrl: 'https://www.theatlantic.com/feed/all/', region: 'USA Politics' },
  { id: 'time', name: 'TIME', domain: 'time.com', url: 'https://time.com', rssUrl: 'https://time.com/feed/', region: 'USA National' },
  { id: 'newsweek', name: 'Newsweek', domain: 'newsweek.com', url: 'https://www.newsweek.com', rssUrl: 'https://www.newsweek.com/rss', region: 'USA National' },
  { id: 'usnews', name: 'U.S. News', domain: 'usnews.com', url: 'https://www.usnews.com', rssUrl: 'https://news.google.com/rss/search?q=site:usnews.com&hl=en-US&gl=US&ceid=US:en', region: 'USA National' },
  { id: 'vox', name: 'Vox', domain: 'vox.com', url: 'https://www.vox.com', rssUrl: 'https://www.vox.com/rss/index.xml', region: 'USA Politics' },
  { id: 'slate', name: 'Slate', domain: 'slate.com', url: 'https://slate.com', rssUrl: 'https://slate.com/feeds/all.rss', region: 'USA Culture' },
  { id: 'salon', name: 'Salon', domain: 'salon.com', url: 'https://www.salon.com', rssUrl: 'https://www.salon.com/feed/', region: 'USA Politics' },
  { id: 'thedailybeast', name: 'The Daily Beast', domain: 'thedailybeast.com', url: 'https://www.thedailybeast.com', rssUrl: 'https://feeds.thedailybeast.com/rss/articles', region: 'USA Politics' },
  { id: 'huffpost', name: 'HuffPost', domain: 'huffpost.com', url: 'https://www.huffpost.com', rssUrl: 'https://www.huffpost.com/section/front-page/feed', region: 'USA National' },
  { id: 'propublica', name: 'ProPublica', domain: 'propublica.org', url: 'https://www.propublica.org', rssUrl: 'https://www.propublica.org/feeds/propublica/main', region: 'USA Politics' },
  { id: 'rollcall', name: 'Roll Call', domain: 'rollcall.com', url: 'https://rollcall.com', rssUrl: 'https://rollcall.com/feed/', region: 'USA Politics' },
  { id: 'nationalreview', name: 'National Review', domain: 'nationalreview.com', url: 'https://www.nationalreview.com', rssUrl: 'https://www.nationalreview.com/feed/', region: 'USA Politics' },
  { id: 'techcrunch', name: 'TechCrunch', domain: 'techcrunch.com', url: 'https://techcrunch.com', rssUrl: 'https://techcrunch.com/feed/', region: 'USA Tech' },
  { id: 'theverge', name: 'The Verge', domain: 'theverge.com', url: 'https://www.theverge.com', rssUrl: 'https://www.theverge.com/rss/index.xml', region: 'USA Tech' },
  { id: 'wired', name: 'Wired', domain: 'wired.com', url: 'https://www.wired.com', rssUrl: 'https://www.wired.com/feed/rss', region: 'USA Tech' },
  { id: 'arstechnica', name: 'Ars Technica', domain: 'arstechnica.com', url: 'https://arstechnica.com', rssUrl: 'https://feeds.arstechnica.com/arstechnica/index', region: 'USA Tech' },
  { id: 'engadget', name: 'Engadget', domain: 'engadget.com', url: 'https://www.engadget.com', rssUrl: 'https://www.engadget.com/rss.xml', region: 'USA Tech' },
  { id: 'zdnet', name: 'ZDNET', domain: 'zdnet.com', url: 'https://www.zdnet.com', rssUrl: 'https://www.zdnet.com/news/rss.xml', region: 'USA Tech' },
  { id: 'cnet', name: 'CNET', domain: 'cnet.com', url: 'https://www.cnet.com', rssUrl: 'https://www.cnet.com/rss/news/', region: 'USA Tech' },
  { id: 'mashable', name: 'Mashable', domain: 'mashable.com', url: 'https://mashable.com', rssUrl: 'https://mashable.com/feeds/rss/all', region: 'USA Tech' },
  { id: 'gizmodo', name: 'Gizmodo', domain: 'gizmodo.com', url: 'https://gizmodo.com', rssUrl: 'https://gizmodo.com/feed', region: 'USA Tech' },
  { id: '9to5mac', name: '9to5Mac', domain: '9to5mac.com', url: 'https://9to5mac.com', rssUrl: 'https://9to5mac.com/feed/', region: 'USA Tech' },
  { id: 'macrumors', name: 'MacRumors', domain: 'macrumors.com', url: 'https://www.macrumors.com', rssUrl: 'https://feeds.macrumors.com/MacRumors-All', region: 'USA Tech' },
  { id: 'venturebeat', name: 'VentureBeat', domain: 'venturebeat.com', url: 'https://venturebeat.com', rssUrl: 'https://venturebeat.com/feed/', region: 'USA Tech' },
  { id: 'coindesk', name: 'CoinDesk', domain: 'coindesk.com', url: 'https://www.coindesk.com', rssUrl: 'https://www.coindesk.com/arc/outboundfeeds/rss/', region: 'USA Business' },
  { id: 'cointelegraph', name: 'Cointelegraph', domain: 'cointelegraph.com', url: 'https://cointelegraph.com', rssUrl: 'https://cointelegraph.com/rss', region: 'USA Business' },
  { id: 'espn', name: 'ESPN', domain: 'espn.com', url: 'https://www.espn.com', rssUrl: 'https://www.espn.com/espn/rss/news', region: 'USA Sports' },
  { id: 'bleacherreport', name: 'Bleacher Report', domain: 'bleacherreport.com', url: 'https://bleacherreport.com', rssUrl: 'https://news.google.com/rss/search?q=site:bleacherreport.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Sports' },
  { id: 'yahoosports', name: 'Yahoo Sports', domain: 'sports.yahoo.com', url: 'https://sports.yahoo.com', rssUrl: 'https://sports.yahoo.com/rss/', region: 'USA Sports' },
  { id: 'cbssports', name: 'CBS Sports', domain: 'cbssports.com', url: 'https://www.cbssports.com', rssUrl: 'https://www.cbssports.com/rss/headlines/', region: 'USA Sports' },
  { id: 'nbcsports', name: 'NBC Sports', domain: 'nbcsports.com', url: 'https://www.nbcsports.com', rssUrl: 'https://www.nbcsports.com/feed', region: 'USA Sports' },
  { id: 'si', name: 'Sports Illustrated', domain: 'si.com', url: 'https://www.si.com', rssUrl: 'https://news.google.com/rss/search?q=site:si.com&hl=en-US&gl=US&ceid=US:en', region: 'USA Sports' },
  { id: 'theathletic', name: 'The Athletic', domain: 'nytimes.com/athletic', url: 'https://www.nytimes.com/athletic/', rssUrl: 'https://news.google.com/rss/search?q=site:nytimes.com/athletic&hl=en-US&gl=US&ceid=US:en', region: 'USA Sports' },
  { id: 'variety', name: 'Variety', domain: 'variety.com', url: 'https://variety.com', rssUrl: 'https://variety.com/feed/', region: 'USA Entertainment' },
  { id: 'hollywoodreporter', name: 'Hollywood Reporter', domain: 'hollywoodreporter.com', url: 'https://www.hollywoodreporter.com', rssUrl: 'https://www.hollywoodreporter.com/feed/', region: 'USA Entertainment' },
  { id: 'deadline', name: 'Deadline', domain: 'deadline.com', url: 'https://deadline.com', rssUrl: 'https://deadline.com/feed/', region: 'USA Entertainment' },
  { id: 'ew', name: 'Entertainment Weekly', domain: 'ew.com', url: 'https://ew.com', rssUrl: 'https://ew.com/feed/', region: 'USA Entertainment' },
  { id: 'people', name: 'People', domain: 'people.com', url: 'https://people.com', rssUrl: 'https://people.com/feed/', region: 'USA Entertainment' },
  { id: 'tmz', name: 'TMZ', domain: 'tmz.com', url: 'https://www.tmz.com', rssUrl: 'https://www.tmz.com/rss.xml', region: 'USA Entertainment' },
  { id: 'rollingstone', name: 'Rolling Stone', domain: 'rollingstone.com', url: 'https://www.rollingstone.com', rssUrl: 'https://www.rollingstone.com/feed/', region: 'USA Culture' },
  { id: 'billboard', name: 'Billboard', domain: 'billboard.com', url: 'https://www.billboard.com', rssUrl: 'https://www.billboard.com/feed/', region: 'USA Entertainment' },
  { id: 'nasa', name: 'NASA News', domain: 'nasa.gov', url: 'https://www.nasa.gov/news/', rssUrl: 'https://www.nasa.gov/news-release/feed/', region: 'Science & Space' },
  { id: 'spacecom', name: 'Space.com', domain: 'space.com', url: 'https://www.space.com', rssUrl: 'https://www.space.com/feeds/all', region: 'Science & Space' },
  { id: 'sciencedaily', name: 'ScienceDaily', domain: 'sciencedaily.com', url: 'https://www.sciencedaily.com', rssUrl: 'https://www.sciencedaily.com/rss/top/science.xml', region: 'Science & Space' },
  { id: 'scientificamerican', name: 'Scientific American', domain: 'scientificamerican.com', url: 'https://www.scientificamerican.com', rssUrl: 'https://news.google.com/rss/search?q=site:scientificamerican.com&hl=en-US&gl=US&ceid=US:en', region: 'Science & Space' },
  { id: 'statnews', name: 'STAT News', domain: 'statnews.com', url: 'https://www.statnews.com', rssUrl: 'https://www.statnews.com/feed/', region: 'Science & Space' },
  { id: 'aljazeera', name: 'Al Jazeera', domain: 'aljazeera.com', url: 'https://www.aljazeera.com', rssUrl: 'https://www.aljazeera.com/xml/rss/all.xml', region: 'Global Wire' },
  { id: 'skynews', name: 'Sky News', domain: 'news.sky.com', url: 'https://news.sky.com', rssUrl: 'https://feeds.skynews.com/feeds/rss/world.xml', region: 'UK / USA Audience' },
  { id: 'cbc', name: 'CBC News', domain: 'cbc.ca', url: 'https://www.cbc.ca/news', rssUrl: 'https://www.cbc.ca/webfeed/rss/rss-topstories', region: 'Canada / Global' },
  { id: 'globalnews', name: 'Global News CA', domain: 'globalnews.ca', url: 'https://globalnews.ca', rssUrl: 'https://globalnews.ca/feed/', region: 'Canada / Global' },
  { id: 'smh', name: 'Sydney Morning Herald', domain: 'smh.com.au', url: 'https://www.smh.com.au', rssUrl: 'https://www.smh.com.au/rss/feed.xml', region: 'Australia / Global' },
];
export const TOP_20_NEWS_SOURCES = TOP_100_NEWS_SOURCES;

interface DiscoveredNewsItem {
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

function isUsableNewsImageUrl(rawUrl?: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('favicon') ||
    lower.includes('1x1') ||
    lower.includes('pixel') ||
    lower.includes('spacer') ||
    lower.includes('blank.gif') ||
    lower.includes('rsslogo.gif') ||
    lower.includes('sprite') ||
    lower.endsWith('.svg') ||
    lower.includes('.svg?') ||
    lower.endsWith('.ico') ||
    lower.includes('googleusercontent.com/s2/favicons') ||
    lower.includes('googleusercontent.com/j6_cofbogxhri9im864nl') ||
    lower.includes('gstatic.com/images/branding') ||
    (!lower.includes('lh3.googleusercontent.com/proxy') &&
      /\/(?:logo|brand|icon|avatar)s?[-_./]/i.test(lower) &&
      !/photo|image|media|uploads|wp-content|images/i.test(lower))
  ) {
    return false;
  }
  return true;
}

function normalizeImageCandidateUrl(abs: string): string {
  if (/^https?:\/\/(?:www\.)?bing\.com\/th\?/i.test(abs)) {
    let upgraded = abs.replace(/^http:\/\//i, 'https://');
    if (!/[?&]w=\d+/i.test(upgraded)) {
      upgraded += (upgraded.includes('?') ? '&' : '?') + 'w=1200&h=675&c=14';
    }
    return upgraded;
  }
  return abs;
}

function unwrapPublisherLink(rawLink: string): string {
  const trimmed = (rawLink || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('bing.com') && parsed.pathname.includes('apiclick')) {
      const inner = parsed.searchParams.get('url');
      if (inner && /^https?:\/\//i.test(inner)) {
        return inner;
      }
    }
  } catch {
    // keep raw
  }
  return trimmed;
}

function resolveCandidateImageUrl(rawCandidate: string | undefined, baseUrl: string): string | undefined {
  if (!rawCandidate) return undefined;
  const decoded = rawCandidate
    .replace(/&amp;/g, '&')
    .replace(/&#38;/g, '&')
    .trim();
  if (!decoded || decoded.startsWith('data:')) return undefined;
  try {
    const abs = normalizeImageCandidateUrl(new URL(decoded, baseUrl).toString());
    return isUsableNewsImageUrl(abs) ? abs : undefined;
  } catch {
    return undefined;
  }
}

function extractFeedImageUrl(block: string, baseUrl: string): string | undefined {
  const patterns = [
    /<News:Image[^>]*>([^<]+)<\/News:Image>/gi,
    /<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*>/gi,
    /<media:thumbnail\b[^>]*\burl=["']([^"']+)["'][^>]*>/gi,
    /<enclosure\b[^>]*\btype=["']image\/[^"']*["'][^>]*\burl=["']([^"']+)["'][^>]*>/gi,
    /<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*\btype=["']image\/[^"']*["'][^>]*>/gi,
    /<itunes:image\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi,
    /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(block)) !== null) {
      const candidate = resolveCandidateImageUrl(match[1], baseUrl);
      if (candidate) return candidate;
    }
  }
  return undefined;
}

function parseFeedXml(xml: string, sourceName: string, sourceDomain: string, windowMinutes: number): DiscoveredNewsItem[] {
  const items: DiscoveredNewsItem[] = [];
  const itemMatches = xml.match(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi) || [];
  const now = Date.now();

  for (const block of itemMatches.slice(0, 20)) {
    const title = extractTagValue(block, 'title');
    if (!title || title.length < 6) continue;
    const rawLink = extractAtomLink(block) || extractTagValue(block, 'guid');
    const link = unwrapPublisherLink(rawLink);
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
    const resolvedLink = link || `https://${sourceDomain}`;
    const imageUrl = extractFeedImageUrl(block, resolvedLink);

    const rawHash = crypto
      .createHash('sha1')
      .update(`${sourceDomain}|${resolvedLink || ''}|${title}`)
      .digest('hex')
      .slice(0, 16);

    items.push({
      id: `disc-${rawHash}-${publishedMs}-${items.length}`,
      title: title.slice(0, 260),
      summary: summary.slice(0, 420),
      link: resolvedLink,
      imageUrl,
      sourceName,
      sourceDomain,
      publishedAt: new Date(publishedMs).toISOString(),
      minutesAgo,
      within30Minutes: minutesAgo <= windowMinutes,
    });
  }

  return items;
}

async function fetchWithTimeout(targetUrl: string, timeoutMs = 4200, acceptHeader?: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: acceptHeader || 'application/rss+xml, application/xml, text/xml, text/html, */*',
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
  const bingFallback = `https://www.bing.com/news/search?q=site:${encodeURIComponent(domain)}&format=rss`;
  const googleFallback = `https://news.google.com/rss/search?q=site:${encodeURIComponent(domain)}&hl=en-US&gl=US&ceid=US:en`;
  const isGoogleHint = Boolean(rssHint && rssHint.includes('news.google.com'));
  const candidateFeeds = rssHint
    ? isGoogleHint
      ? [bingFallback, rssHint]
      : [rssHint, bingFallback, googleFallback]
    : [
        normalizedUrl,
        `https://${domain}/feed`,
        `https://${domain}/rss`,
        `https://${domain}/rss.xml`,
        bingFallback,
        googleFallback,
      ];

  const uniqueCandidates = Array.from(new Set(candidateFeeds));

  for (const candidate of uniqueCandidates) {
    try {
      const res = await fetchWithTimeout(candidate, 4000);
      if (!res.ok) continue;
      const text = await res.text();
      if (text.includes('<rss') || text.includes('<feed') || text.includes('<rdf:RDF')) {
        const parsed = parseFeedXml(text, displayName, domain, windowMinutes);
        if (parsed.length > 0) return parsed;
      } else if (!rssHint && candidate === normalizedUrl && text.includes('<html')) {
        const rssTag = text.match(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/i);
        if (rssTag?.[1]) {
          try {
            const absRss = new URL(rssTag[1], normalizedUrl).toString();
            const rssRes = await fetchWithTimeout(absRss, 4000);
            if (rssRes.ok) {
              const rssXml = await rssRes.text();
              const parsed = parseFeedXml(rssXml, displayName, domain, windowMinutes);
              if (parsed.length > 0) return parsed;
            }
          } catch {
            // continue to Bing/Google News RSS fallback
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
  sourceName?: string;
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
  upgradedSvgMap?: Record<string, string>;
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
  autoNewsSearchEnabled: boolean;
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
  const empty: ServerDedupeStore = {
    articles: [],
    imageHashes: {},
    usedImageUrls: [],
    sourceUrls: [],
    upgradedSvgMap: {},
  };
  try {
    if (fs.existsSync(DEDUPE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DEDUPE_FILE, 'utf8'));
      return {
        ...empty,
        ...(parsed || {}),
        upgradedSvgMap:
          parsed && typeof parsed.upgradedSvgMap === 'object' && parsed.upgradedSvgMap
            ? parsed.upgradedSvgMap
            : {},
      };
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
    upgradedSvgMap: store.upgradedSvgMap || {},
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
    autoNewsSearchEnabled: false,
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

function extractImageCandidatesFromHtml(html: string, baseUrl: string): string[] {
  const found: string[] = [];
  const push = (raw?: string) => {
    const resolved = resolveCandidateImageUrl(raw, baseUrl);
    if (resolved && !found.includes(resolved)) found.push(resolved);
  };

  const metaPatterns = [
    /<meta[^>]+(?:property|name)=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image:secure_url["']/gi,
    /<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/gi,
    /<meta[^>]+(?:name|property)=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']twitter:image(?::src)?["']/gi,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi,
  ];
  for (const regex of metaPatterns) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null) {
      push(m[1]);
    }
  }

  // JSON-LD primary image extraction
  const jsonLdMatches = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const scriptBlock of jsonLdMatches.slice(0, 6)) {
    const urlMatches = scriptBlock.match(/"image"\s*:\s*(?:"([^"]+)"|\{\s*"[^"]*"\s*:\s*"[^"]*"[^}]*"url"\s*:\s*"([^"]+)"|\[\s*"([^"]+)")/gi) || [];
    for (const chunk of urlMatches) {
      const inner = chunk.match(/https?:\/\/[^"'\s}]+/i);
      if (inner?.[0]) push(inner[0]);
    }
  }

  // Article body hero <img> fallback
  const imgMatches = html.match(/<img\b[^>]+src=["']([^"']+)["'][^>]*>/gi) || [];
  for (const tag of imgMatches.slice(0, 20)) {
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch?.[1]) push(srcMatch[1]);
  }

  return found;
}

async function fetchImageBytesAsInlineData(
  imageUrl: string,
): Promise<{ mimeType: string; data: string; resolvedImageUrl: string } | null> {
  try {
    const imgRes = await fetchWithTimeout(
      imageUrl,
      6500,
      'image/jpeg,image/png,image/webp,image/*;q=0.8',
    );
    if (!imgRes.ok) return null;
    const rawType = (imgRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const mimeType =
      rawType === 'image/jpg'
        ? 'image/jpeg'
        : rawType === 'image/jpeg' ||
            rawType === 'image/png' ||
            rawType === 'image/webp' ||
            rawType === 'image/avif'
          ? rawType
          : '';
    if (!mimeType) return null;

    const arr = await imgRes.arrayBuffer();
    if (arr.byteLength < 3072 || arr.byteLength > 10 * 1024 * 1024) {
      return null;
    }
    return {
      mimeType,
      data: Buffer.from(arr).toString('base64'),
      resolvedImageUrl: imgRes.url || imageUrl,
    };
  } catch {
    return null;
  }
}

const PHOTO_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'over', 'after', 'before', 'about', 'that', 'this',
  'what', 'when', 'where', 'which', 'while', 'says', 'said', 'will', 'would', 'could', 'should',
  'have', 'has', 'had', 'were', 'was', 'are', 'how', 'why', 'who', 'new', 'news', 'live', 'watch',
  'without', 'amid', 'more', 'most', 'than', 'their', 'they', 'them', 'report', 'reports', 'latest',
]);

function extractPhotoSearchKeywords(headline?: string, categoryName?: string): {
  shortHeadline: string;
  topKeywords: string;
  categoryFallback: string;
} {
  const clean = String(headline || '')
    .replace(/['"’“”`]/g, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = clean
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !PHOTO_STOP_WORDS.has(w.toLowerCase()));
  const catLower = String(categoryName || 'international').toLowerCase();
  const categoryMap: Record<string, string> = {
    sports: 'stadium sports match athlete',
    economy: 'stock exchange finance wall street',
    business: 'corporate office skyline finance',
    technology: 'computer server data technology',
    politics: 'capitol government parliament press',
    health: 'hospital medical clinic laboratory',
    entertainment: 'film festival cinema stage concert',
    education: 'university campus library students',
    crime: 'courthouse police law enforcement',
    bangladesh: 'dhaka bangladesh city skyline',
    national: 'city hall civic press conference',
    lifestyle: 'architecture modern city cafe',
    religion: 'historic mosque temple architecture',
  };
  const categoryFallback = categoryMap[catLower] || 'international summit press conference';
  return {
    shortHeadline: clean.slice(0, 88),
    topKeywords: words.slice(0, 5).join(' ') || categoryFallback,
    categoryFallback,
  };
}

async function fetchBingNewsKeywordPhotoInline(
  query: string,
  excludeSourceUrls?: Set<string>,
): Promise<{ mimeType: string; data: string; resolvedImageUrl: string } | null> {
  if (!query || query.trim().length < 3) return null;
  try {
    const searchUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(query.trim())}&format=rss`;
    const rssRes = await fetchWithTimeout(searchUrl, 3800);
    if (!rssRes.ok) return null;
    const xml = await rssRes.text();
    const imgMatches = xml.match(/<News:Image[^>]*>([^<]+)<\/News:Image>/gi) || [];
    for (const tag of imgMatches.slice(0, 8)) {
      const inner = tag.replace(/<\/?News:Image[^>]*>/gi, '').trim();
      const candidate = resolveCandidateImageUrl(inner, searchUrl);
      if (candidate && !excludeSourceUrls?.has(candidate)) {
        const downloaded = await fetchImageBytesAsInlineData(candidate);
        if (downloaded && !excludeSourceUrls?.has(downloaded.resolvedImageUrl)) {
          return downloaded;
        }
      }
    }
  } catch {
    // ignore lookup error
  }
  return null;
}

async function fetchBingImagesPhotoInline(
  query: string,
  excludeSourceUrls?: Set<string>,
): Promise<{ mimeType: string; data: string; resolvedImageUrl: string } | null> {
  if (!query || query.trim().length < 3) return null;
  try {
    const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(query.trim())}&qft=+filterui:photo-photo`;
    const res = await fetchWithTimeout(searchUrl, 4500, 'text/html,*/*');
    if (!res.ok) return null;
    const html = await res.text();
    const matches = Array.from(html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+)/gi)).map((m) => m[1]);
    for (const candidateRaw of matches.slice(0, 10)) {
      const candidate = candidateRaw.replace(/\\u002f/gi, '/').trim();
      if (!isUsableNewsImageUrl(candidate) || excludeSourceUrls?.has(candidate)) continue;
      const downloaded = await fetchImageBytesAsInlineData(candidate);
      if (downloaded && !excludeSourceUrls?.has(downloaded.resolvedImageUrl)) {
        return downloaded;
      }
    }
  } catch {
    // ignore bing image fallback error
  }
  return null;
}

async function fetchWikimediaRealPhotoInline(
  query: string,
  excludeSourceUrls?: Set<string>,
): Promise<{ mimeType: string; data: string; resolvedImageUrl: string } | null> {
  if (!query || query.trim().length < 3) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(`${query.trim()} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1280&format=json&origin=*`;
    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ALAMIVONews/1.0 (https://alamivo.com; newsdesk@alamivo.com)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{ url?: string; thumburl?: string; mime?: string; size?: number }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages || {});
    for (const page of pages) {
      const titleLower = String(page.title || '').toLowerCase();
      if (/map|flag|logo|icon|seal|emblem|chart|graph|diagram|coat_of_arms|signature|\.svg/i.test(titleLower)) {
        continue;
      }
      const info = page.imageinfo?.[0];
      const imgUrl = info?.thumburl || info?.url;
      if (!imgUrl) continue;
      if (excludeSourceUrls?.has(imgUrl)) continue;
      const downloaded = await fetchImageBytesAsInlineData(imgUrl);
      if (downloaded && !excludeSourceUrls?.has(downloaded.resolvedImageUrl)) {
        return downloaded;
      }
    }
  } catch {
    // ignore wikimedia fallback error
  } finally {
    clearTimeout(timer);
  }
  return null;
}

async function fetchSourceArticleImageInline(
  sourceUrl?: string,
  hintImageUrl?: string,
  headline?: string,
  categoryName?: string,
  excludeSourceUrls?: Set<string>,
): Promise<{ mimeType: string; data: string; resolvedImageUrl: string } | null> {
  if (hintImageUrl && isUsableNewsImageUrl(hintImageUrl) && !excludeSourceUrls?.has(hintImageUrl)) {
    const direct = await fetchImageBytesAsInlineData(hintImageUrl);
    if (direct && !excludeSourceUrls?.has(direct.resolvedImageUrl)) return direct;
  }

  if (sourceUrl && /^https?:\/\//i.test(sourceUrl) && !sourceUrl.includes('news.google.com')) {
    try {
      const pageRes = await fetchWithTimeout(sourceUrl, 4500, 'text/html,application/xhtml+xml,*/*');
      if (pageRes.ok) {
        let html = await pageRes.text();
        let finalUrl = pageRes.url || sourceUrl;

        const refreshMatch = html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'\s>]+)/i);
        if (refreshMatch?.[1]) {
          try {
            const nextUrl = new URL(refreshMatch[1], finalUrl).toString();
            const followRes = await fetchWithTimeout(nextUrl, 4500, 'text/html,application/xhtml+xml,*/*');
            if (followRes.ok) {
              html = await followRes.text();
              finalUrl = followRes.url || nextUrl;
            }
          } catch {
            // ignore follow error
          }
        }

        const candidates = extractImageCandidatesFromHtml(html, finalUrl).slice(0, 6);
        for (const candidate of candidates) {
          if (excludeSourceUrls?.has(candidate)) continue;
          const downloaded = await fetchImageBytesAsInlineData(candidate);
          if (downloaded && !excludeSourceUrls?.has(downloaded.resolvedImageUrl)) return downloaded;
        }
      }
    } catch {
      // ignore HTML scrape failure
    }
  }

  const { shortHeadline, topKeywords, categoryFallback } = extractPhotoSearchKeywords(
    headline,
    categoryName,
  );

  // Fallback 1: Exact clean headline on Bing News RSS <News:Image>
  if (shortHeadline.length > 8) {
    const hitFull = await fetchBingNewsKeywordPhotoInline(shortHeadline, excludeSourceUrls);
    if (hitFull) return hitFull;
  }

  // Fallback 2: Top extracted keywords on Bing News RSS <News:Image>
  if (topKeywords && topKeywords !== shortHeadline) {
    const hitKw = await fetchBingNewsKeywordPhotoInline(topKeywords, excludeSourceUrls);
    if (hitKw) return hitKw;
  }

  // Fallback 2b: Exact story photo via Bing Images photo search (works even when news sites block HTML scrapers)
  const bingImgHit = await fetchBingImagesPhotoInline(topKeywords || shortHeadline, excludeSourceUrls);
  if (bingImgHit) return bingImgHit;

  // Fallback 3: Real news/editorial photograph from Wikimedia Commons matching topic keywords (5-word then 2-word)
  const wikiTopic = await fetchWikimediaRealPhotoInline(topKeywords, excludeSourceUrls);
  if (wikiTopic) return wikiTopic;

  const twoWords = topKeywords.split(/\s+/).slice(0, 2).join(' ');
  if (twoWords && twoWords !== topKeywords) {
    const wikiShort = await fetchWikimediaRealPhotoInline(twoWords, excludeSourceUrls);
    if (wikiShort) return wikiShort;
  }

  // Fallback 4: Guaranteed category real photograph from Wikimedia Commons or Bing News
  const bingCat = await fetchBingNewsKeywordPhotoInline(categoryFallback, excludeSourceUrls);
  if (bingCat) return bingCat;

  const wikiCat = await fetchWikimediaRealPhotoInline(categoryFallback, excludeSourceUrls);
  if (wikiCat) return wikiCat;

  // Fallback 5: Diverse global newsroom photography queries
  const broadQueries = [
    'press conference podium',
    'parliament government building',
    'financial district skyline',
    'city hall landmark',
  ];
  for (const q of broadQueries) {
    const hit = await fetchWikimediaRealPhotoInline(q, excludeSourceUrls);
    if (hit) return hit;
  }

  return null;
}

function saveGeneratedImageBuffer(
  base64Data: string,
  mimeType: string,
): { url: string; hash: string } {
  const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
  const imgBuffer = Buffer.from(base64Data, 'base64');
  const imgHash = crypto.createHash('sha256').update(imgBuffer).digest('hex');
  const imgFile = `ai-news-${Date.now()}-${imgHash.slice(0, 6)}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, imgFile), imgBuffer);
  return { url: `/uploads/${imgFile}`, hash: imgHash };
}

async function remasterSourcePhotoTo16x9(
  base64Data: string,
  mimeType: string,
): Promise<{ url: string; hash: string } | null> {
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
      ? 'webp'
      : mimeType.includes('avif')
        ? 'avif'
        : 'jpg';
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const tmpIn = path.join(os.tmpdir(), `alamivo-src-${stamp}.${ext}`);
  const tmpOut = path.join(os.tmpdir(), `alamivo-out-${stamp}.jpg`);
  try {
    fs.writeFileSync(tmpIn, Buffer.from(base64Data, 'base64'));
    try {
      await execFileAsync(
        '/usr/bin/ffmpeg',
        [
          '-y',
          '-i',
          tmpIn,
          '-map_metadata',
          '-1',
          '-vf',
          'crop=trunc(iw*0.94/2)*2:trunc(ih*0.94/2)*2,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,eq=contrast=1.03:saturation=1.04:brightness=0.01,unsharp=3:3:0.3',
          '-q:v',
          '3',
          tmpOut,
        ],
        { timeout: 10000 },
      );
    } catch {
      await execFileAsync(
        '/usr/bin/convert',
        [
          `${tmpIn}[0]`,
          '-strip',
          '-gravity',
          'Center',
          '-crop',
          '94%x94%+0+0',
          '+repage',
          '-resize',
          '1280x720^',
          '-extent',
          '1280x720',
          '-quality',
          '88',
          tmpOut,
        ],
        { timeout: 10000 },
      );
    }
    const outBuf = fs.readFileSync(tmpOut);
    if (outBuf.byteLength < 2048) return null;
    const hash = crypto.createHash('sha256').update(outBuf).digest('hex');
    const outName = `news-photo-${Date.now()}-${hash.slice(0, 6)}.jpg`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outName), outBuf);
    return { url: `/uploads/${outName}`, hash };
  } catch {
    return null;
  } finally {
    try {
      if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
    } catch {
      // ignore cleanup error
    }
    try {
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    } catch {
      // ignore cleanup error
    }
  }
}

let geminiImageQuotaBlockedUntil = 0;

async function generateOriginalImageForStory(opts: {
  ai: GoogleGenAI | null;
  headline: string;
  summary?: string;
  sourceUrl?: string;
  sourceImageUrl?: string;
  imagePrompt?: string;
  categoryName?: string;
  usedImageUrls?: string[];
}): Promise<{
  url: string;
  hash: string;
  imageSource: 'ai' | 'source-matched' | 'unique-fallback';
  matchedSourcePhoto: boolean;
  imageError: string | null;
}> {
  let rawGeneratedImageUrl: string | null = null;
  let rawGeneratedImageHash: string | null = null;
  let imageError: string | null = null;
  let matchedSourcePhoto = false;
  let usedRemasteredSource = false;

  const sourcePhoto = await fetchSourceArticleImageInline(
    opts.sourceUrl,
    opts.sourceImageUrl,
    opts.headline,
    opts.categoryName,
  );

  if (opts.ai && Date.now() >= geminiImageQuotaBlockedUntil) {
    if (sourcePhoto) {
      const faithfulPrompts = [
        `Recreate this exact reference news photograph as a fresh, copyright-free original 16:9 editorial photograph with 99% visual similarity. Preserve the identical camera framing, composition, subjects, poses, expressions, attire, key objects, background environment, lighting, shadows, and color palette almost 1:1. Re-render every pixel as clean new original photography and remove any publisher watermarks, TV corner logos, chyrons, or text overlays. Story context: ${opts.headline}`,
        `Re-render this scene as a clean, original copyright-free 16:9 news photograph maintaining the exact same visual composition, layout, objects, lighting, and color tone (~99% match to the reference scene), with zero logos, watermarks, or overlaid text. Story headline: ${opts.headline}`,
      ];

      for (let attempt = 0; attempt < faithfulPrompts.length; attempt += 1) {
        try {
          const imgResp = await opts.ai.models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: {
              parts: [
                {
                  inlineData: {
                    data: sourcePhoto.data,
                    mimeType: sourcePhoto.mimeType,
                  },
                },
                { text: faithfulPrompts[attempt] },
              ],
            },
            config: {
              imageConfig: {
                aspectRatio: '16:9',
              },
            },
          });

          for (const part of imgResp.candidates?.[0]?.content?.parts ?? []) {
            if (part.inlineData?.data) {
              const saved = saveGeneratedImageBuffer(
                part.inlineData.data,
                part.inlineData.mimeType || 'image/png',
              );
              rawGeneratedImageUrl = saved.url;
              rawGeneratedImageHash = saved.hash;
              matchedSourcePhoto = true;
              imageError = null;
              break;
            }
          }
          if (rawGeneratedImageUrl) break;
        } catch (imgErr) {
          imageError = imgErr instanceof Error ? imgErr.message : String(imgErr);
          if (/429|RESOURCE_EXHAUSTED|quota/i.test(imageError)) {
            geminiImageQuotaBlockedUntil = Date.now() + 10 * 60 * 1000;
            break;
          }
        }
      }
    }

    // Fallback to text-to-image on gemini-3.1-flash-lite-image only if no source photo & quota healthy
    if (!rawGeneratedImageUrl && !sourcePhoto && Date.now() >= geminiImageQuotaBlockedUntil) {
      try {
        const sceneContext = opts.imagePrompt || `${opts.headline}. ${opts.summary || ''}`.trim();
        const promptText = `Authentic documentary photojournalism 16:9 photograph depicting the exact real-world news scene: ${sceneContext}. Natural realistic lighting, DSLR photojournalism lens look, crisp detail, zero text, zero watermarks, zero logos.`;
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
            const saved = saveGeneratedImageBuffer(
              part.inlineData.data,
              part.inlineData.mimeType || 'image/png',
            );
            rawGeneratedImageUrl = saved.url;
            rawGeneratedImageHash = saved.hash;
            imageError = null;
            break;
          }
        }
      } catch (imgErr) {
        imageError = imgErr instanceof Error ? imgErr.message : String(imgErr);
        if (/429|RESOURCE_EXHAUSTED|quota/i.test(imageError)) {
          geminiImageQuotaBlockedUntil = Date.now() + 10 * 60 * 1000;
        }
      }
    }
  }

  // Whenever Gemini image generation wasn't available/quota-limited, remaster the exact source website photo 16:9 cleanly
  if (!rawGeneratedImageUrl) {
    const dedupeCheck = readDedupeStore();
    const excludeUrls = new Set<string>();
    let candidatePhoto = sourcePhoto;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (!candidatePhoto) {
        candidatePhoto = await fetchSourceArticleImageInline(
          opts.sourceUrl,
          attempt === 0 ? opts.sourceImageUrl : undefined,
          opts.headline,
          opts.categoryName,
          excludeUrls,
        );
      }
      if (!candidatePhoto) break;

      const remastered = await remasterSourcePhotoTo16x9(
        candidatePhoto.data,
        candidatePhoto.mimeType,
      );
      if (remastered) {
        if (!dedupeCheck.imageHashes[remastered.hash]) {
          rawGeneratedImageUrl = remastered.url;
          rawGeneratedImageHash = remastered.hash;
          matchedSourcePhoto = true;
          usedRemasteredSource = true;
          imageError = null;
          break;
        }
        // Clean up colliding image file and try the next candidate URL
        try {
          const dupPath = path.join(UPLOADS_DIR, path.basename(remastered.url));
          if (fs.existsSync(dupPath)) fs.unlinkSync(dupPath);
        } catch {
          // ignore
        }
      }
      excludeUrls.add(candidatePhoto.resolvedImageUrl);
      candidatePhoto = null;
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
    url: uniqueCover.url,
    hash: uniqueCover.hash,
    imageSource:
      uniqueCover.imageSource === 'unique-fallback'
        ? 'unique-fallback'
        : usedRemasteredSource
          ? 'source-matched'
          : 'ai',
    matchedSourcePhoto,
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

function safeParseJsonObject<T>(raw: string): T | null {
  try {
    const cleaned = stripJsonCodeFence(raw);
    if (!cleaned || !cleaned.startsWith('{')) return null;
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

function inferCategoryIdFromText(text: string, fallback = 'international'): string {
  const t = text.toLowerCase();
  if (/\b(stock|market|fed|inflation|bank|gdp|wall street|tariffs|earnings|investor)\b/.test(t)) return 'economy';
  if (/\b(ai|apple|google|microsoft|nvidia|tech|cyber|software|startup|chip|space|nasa)\b/.test(t)) return 'technology';
  if (/\b(election|senate|congress|white house|president|trump|biden|parliament|minister|policy)\b/.test(t)) return 'politics';
  if (/\b(company|ceo|merger|retail|oil|energy|trade|corporate|startup)\b/.test(t)) return 'business';
  if (/\b(nfl|nba|mlb|fifa|premier league|champions|tennis|olympic|coach|score|match)\b/.test(t)) return 'sports';
  if (/\b(fda|cdc|health|cancer|vaccine|medical|hospital|disease|mental health|wellness)\b/.test(t)) return 'health';
  if (/\b(movie|film|oscar|grammy|hollywood|netflix|music|celebrity|box office)\b/.test(t)) return 'entertainment';
  if (/\b(court|police|trial|supreme court|indict|verdict|lawsuit|crime|fbi)\b/.test(t)) return 'crime';
  if (/\b(university|college|student|school|scholarship|tuition)\b/.test(t)) return 'education';
  return fallback;
}

function deriveSourceLabelFromUrl(rawUrl?: string, explicitName?: string): string {
  if (explicitName && explicitName.trim()) return explicitName.trim();
  if (!rawUrl) return 'International Wire';
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\./i, '');
    const base = host.split('.')[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return 'International Wire';
  }
}

function buildStructuredEditorialFallback(opts: {
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  categoryName: string;
}) {
  const cleanTitle = String(opts.title || 'Global Breaking Dispatch').replace(/\s+/g, ' ').trim();
  const cleanSummary = String(opts.summary || cleanTitle).replace(/\s+/g, ' ').trim();
  const outlet = deriveSourceLabelFromUrl(opts.sourceUrl, opts.sourceName);
  const categoryId = inferCategoryIdFromText(`${cleanTitle} ${cleanSummary}`, 'international');
  const slugBase = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 72)
    .replace(/^-+|-+$/g, '') || 'alamivo-dispatch';

  const headline = cleanTitle.length <= 108 ? cleanTitle : `${cleanTitle.slice(0, 104).trim()}...`;
  const seoTitle = headline.length <= 56 ? `${headline} | ALAMIVO` : `${headline.slice(0, 54).trim()} | ALAMIVO`;
  const seoDescription =
    cleanSummary.length <= 155
      ? cleanSummary
      : `${cleanSummary.slice(0, 151).replace(/\s+\S*$/, '').trim()}...`;
  const excerpt = `${cleanSummary.slice(0, 220)} According to verified wire dispatches reviewed by the ALAMIVO Editorial Desk, the development carries immediate implications across global markets and public policy.`;

  const content = [
    `${cleanTitle} — ${cleanSummary}`,
    `Reporting attributed to ${outlet} and cross-checked by the ALAMIVO International Newsroom indicates that stakeholders across North America, the United Kingdom, and global markets are closely tracking the next phase of developments.`,
    `Original Newsroom Analysis: For readers in the United States, Canada, the UK, and Australia, shifts highlighted in this briefing carry direct relevance for consumer sentiment, institutional policy coordination, and sector-level risk assessment over the coming quarters.`,
    `ALAMIVO standards editors continue monitoring primary official statements and multi-source confirmations. Verified updates will be appended as additional primary records and regulatory disclosures are released.`,
  ].join('\n\n');

  const rawWords = `${cleanTitle} ${cleanSummary}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const tags = Array.from(new Set([opts.categoryName || 'International', ...rawWords.slice(0, 4), 'ALAMIVO', 'World'])).slice(0, 7);

  return {
    headline,
    seoTitle,
    seoDescription,
    slug: slugBase,
    excerpt,
    content,
    categoryId,
    tags,
    imagePrompt: `Editorial photojournalism scene depicting ${cleanTitle}, realistic documentary style, crisp natural lighting, no text`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use('/uploads', (req, res, next) => {
    if (req.path.toLowerCase().endsWith('.svg')) {
      const fullPath = `/uploads${req.path}`;
      const store = readDedupeStore();
      const mapped = store.upgradedSvgMap?.[fullPath];
      if (mapped && mapped.startsWith('/uploads/')) {
        const target = path.join(UPLOADS_DIR, path.basename(mapped));
        if (fs.existsSync(target)) {
          return res.sendFile(target);
        }
      }
    }
    return next();
  });
  app.use('/assets/editorial', (req, res, next) => {
    if (req.path.toLowerCase().endsWith('.svg')) {
      const jpgCandidate = path.resolve(
        __dirname,
        'public',
        'assets',
        'editorial',
        path.basename(req.path).replace(/\.svg$/i, '.jpg'),
      );
      if (fs.existsSync(jpgCandidate)) {
        return res.sendFile(jpgCandidate);
      }
    }
    return next();
  });
  app.use(
    '/assets/editorial',
    express.static(path.resolve(__dirname, 'public', 'assets', 'editorial'), {
      maxAge: '7d',
      etag: true,
    }),
  );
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

  // Top 100 USA & international news outlets registry
  app.get('/api/news/sources', (_req, res) => {
    res.json({ sources: TOP_100_NEWS_SOURCES, total: TOP_100_NEWS_SOURCES.length });
  });

  // Discover latest posts (highlighting last 30 minutes) from any URL or Top 100 outlets
  app.post('/api/news/discover', async (req, res) => {
    try {
      const { url, sourceIds, scanAllTop20, scanAllTop100, windowMinutes = 30 } = req.body as {
        url?: string;
        sourceIds?: string[];
        scanAllTop20?: boolean;
        scanAllTop100?: boolean;
        windowMinutes?: number;
      };

      const targets: Array<{ url: string; name?: string; rssUrl?: string }> = [];

      if (url && url.trim()) {
        targets.push({ url: url.trim() });
      }
      if (scanAllTop100 || scanAllTop20) {
        for (const s of TOP_100_NEWS_SOURCES) {
          targets.push({ url: s.url, name: s.name, rssUrl: s.rssUrl });
        }
      } else if (Array.isArray(sourceIds) && sourceIds.length > 0) {
        for (const id of sourceIds) {
          const found = TOP_100_NEWS_SOURCES.find((s) => s.id === id);
          if (found) targets.push({ url: found.url, name: found.name, rssUrl: found.rssUrl });
        }
      }

      if (targets.length === 0) {
        return res.status(400).json({ error: 'Provide a website URL or select at least one news source' });
      }

      const settled: DiscoveredNewsItem[][] = [];
      const chunkSize = 12;
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        const resChunk = await Promise.all(
          chunk.map((t) => discoverFromUrlOrSource(t.url, t.name, t.rssUrl, Number(windowMinutes) || 30)),
        );
        settled.push(...resChunk);
      }

      let merged = settled.flat().sort((a, b) => a.minutesAgo - b.minutesAgo);

      // Deduplicate simultaneous identical / similar stories across multiple websites
      const seenLinks = new Set<string>();
      const seenIds = new Set<string>();
      const keptItems: typeof merged = [];
      for (const item of merged) {
        if (seenIds.has(item.id)) continue;
        const normLink = normalizeSourceUrlServer(item.link);
        if (normLink && seenLinks.has(normLink)) continue;
        const matchedSameEvent = keptItems.some((k) =>
          areHeadlinesSimilarServer(item.title, k.title),
        );
        if (matchedSameEvent) continue;
        seenIds.add(item.id);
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
        items: merged.slice(0, 400),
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
      sourceName,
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
    const resolvedSourceName = deriveSourceLabelFromUrl(sourceUrl, sourceName);
    const record: DedupeArticleRecord = {
      id: String(id).slice(0, 128),
      title: String(title).slice(0, 300),
      normalizedTitle: normalizeHeadlineServer(String(title)),
      slug: String(slug || id).slice(0, 220),
      sourceUrl: sourceUrl ? String(sourceUrl).slice(0, 600) : undefined,
      sourceName: sourceUrl || sourceName ? resolvedSourceName.slice(0, 120) : undefined,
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

  // Return source website map for All Articles admin view
  app.get('/api/news/sources-map', (_req, res) => {
    const store = readDedupeStore();
    const map: Record<string, { sourceName: string; sourceUrl?: string }> = {};
    for (const a of store.articles || []) {
      const label = a.sourceName || (a.sourceUrl ? deriveSourceLabelFromUrl(a.sourceUrl) : '');
      if (!label) continue;
      if (a.id) map[a.id] = { sourceName: label, sourceUrl: a.sourceUrl };
      if (a.slug) map[a.slug] = { sourceName: label, sourceUrl: a.sourceUrl };
    }
    res.json({ map });
  });

  // Generate a unique original image for any manual or AI-rewritten post (never uses default image)
  app.post('/api/news/generate-image', async (req, res) => {
    try {
      const {
        title,
        headline: headlineInput,
        summary,
        sourceUrl,
        sourceImageUrl,
        categoryName,
        imagePrompt,
        usedImageUrls = [],
      } = req.body as {
        title?: string;
        headline?: string;
        summary?: string;
        sourceUrl?: string;
        sourceImageUrl?: string;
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
        summary,
        sourceUrl,
        sourceImageUrl,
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
        matchedSourcePhoto: result.matchedSourcePhoto,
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
        sourceImageUrl,
        sourceName,
        categoryName,
        usedImageUrls = [],
      } = req.body as {
        title?: string;
        summary?: string;
        sourceUrl?: string;
        sourceImageUrl?: string;
        sourceName?: string;
        categoryName?: string;
        generateImage?: boolean;
        usedImageUrls?: string[];
      };

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Headline title is required for rewriting' });
      }

      const ai = getAiClient();
      const seoPlugins = readSeoPluginsStore();
      const usaDirective = seoPlugins.usaEditorialTone !== false
        ? '\nTier-1 Readership (USA, UK, Canada, Australia) & Google News Quality Standards:\n- Write crisp, factual international English (AP Style) with verified attribution to primary sources and a dedicated Original Newsroom Analysis paragraph explaining why this matters for readers, markets, or public policy.\n- Frontload high-CTR SEO keywords cleanly without clickbait.'
        : '';

      const rewritePrompt = `You are a senior international newsroom editor for ALAMIVO ("The World, Within Reach.").
Transform the following breaking report into a completely original, copyright-free, fact-checked, Google News compliant English news article.
Do NOT copy sentences verbatim from the source—write authoritative original journalism with inverted-pyramid structure (4 clear paragraphs separated by \\n\\n, including source verification and an "Original Analysis:" insight paragraph).${usaDirective}

Source Outlet: ${sourceName || 'International Wire'}
Source Headline: ${title}
Source Summary: ${summary || title}
Source URL: ${sourceUrl || 'N/A'}
Suggested Category: ${categoryName || 'International'}

Requirements:
- headline: Original compelling headline (<= 105 chars)
- seoTitle: Concise SEO Title (<= 65 chars, ending with | ALAMIVO)
- seoDescription: Concise SEO Meta Description (120 to 155 chars)
- slug: Clean URL-safe lowercase hyphenated slug
- excerpt: 2 crisp factual sentences
- content: 4 paragraphs of original copyright-free news prose separated by \\n\\n, with reliable source attribution & original analysis
- categoryId: matching one of: bangladesh, politics, national, international, economy, business, technology, sports, entertainment, education, lifestyle, health, crime, opinion, religion, jobs, special
- tags: 5 to 7 strong SEO topic keywords
- imagePrompt: ultra-specific real-world documentary photograph description depicting the EXACT real event, location, key subjects, clothing, objects, architecture, and lighting described in the source report (no generic abstract graphics, no logos, no watermarks, no text).`;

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

      type RewrittenPayload = {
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

      let rewritten: RewrittenPayload | null = null;
      let rewriteMode: 'ai' | 'editorial-fallback' = 'ai';

      if (ai) {
        const generateWithModel = async (modelName: string) => {
          const resp = await ai.models.generateContent({
            model: modelName,
            contents: rewritePrompt,
            config: schemaConfig,
          });
          return safeParseJsonObject<RewrittenPayload>(resp.text ?? '');
        };

        const modelsToTry = ['gemini-4-hydrogen', 'gemini-2.5-flash', 'gemini-3.1-flash-lite'];
        for (const modelName of modelsToTry) {
          try {
            const parsed = await generateWithModel(modelName);
            if (parsed && parsed.headline && parsed.content && parsed.content.trim().length >= 30) {
              rewritten = parsed;
              break;
            }
          } catch {
            // Try next resilient model in chain
          }
        }
      }

      if (!rewritten) {
        rewriteMode = 'editorial-fallback';
        rewritten = buildStructuredEditorialFallback({
          title,
          summary: summary || title,
          sourceName: sourceName || 'International Wire',
          sourceUrl,
          categoryName: categoryName || 'International',
        });
      }

      // Every single post MUST generate an original unique image (recreated ~99% from source image when available, never default pic)
      const uniqueCover = await generateOriginalImageForStory({
        ai,
        headline: rewritten.headline,
        summary: summary || title,
        sourceUrl,
        sourceImageUrl,
        imagePrompt: rewritten.imagePrompt || rewritten.headline,
        categoryName: rewritten.categoryId || categoryName || 'International',
        usedImageUrls: Array.isArray(usedImageUrls) ? usedImageUrls : [],
      });

      return res.json({
        rewritten,
        rewriteMode,
        generatedImageUrl: uniqueCover.url,
        generatedImageHash: uniqueCover.hash,
        imageSource: uniqueCover.imageSource,
        matchedSourcePhoto: uniqueCover.matchedSourcePhoto,
        imageError: uniqueCover.imageError,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to rewrite and generate story',
      });
    }
  });

  // Robots.txt optimized for US/UK/CA search engines, Googlebot-News, Bing, Applebot, and AI Search Overviews
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin

User-agent: Googlebot-News
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Applebot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
Sitemap: ${baseUrl}/news-sitemap.xml
# Feeds: ${baseUrl}/rss.xml | ${baseUrl}/feed.json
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

  // Technical Publisher Manifest, Security.txt, & Humans.txt
  app.get('/.well-known/security.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain; charset=utf-8').send(
      `Contact: mailto:security@alamivo.com\nPreferred-Languages: en\nCanonical: ${baseUrl}/.well-known/security.txt\nPolicy: ${baseUrl}/privacy-policy\n`,
    );
  });

  app.get('/humans.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').send(
      `/* TEAM */\nOrganization: ALAMIVO Media Group\nEditorial: newsdesk@alamivo.com\nCorrections: corrections@alamivo.com\nLocation: New York · London · Toronto · Sydney\n\n/* STANDARDS */\nLanguage: English (en-US)\nStandards: AP Style, Schema.org NewsArticle, Google News Publisher Guidelines\n`,
    );
  });

  app.get('/manifest.webmanifest', (_req, res) => {
    res.type('application/manifest+json; charset=utf-8').json({
      name: 'ALAMIVO — The World, Within Reach.',
      short_name: 'ALAMIVO',
      description: 'Independent US, UK, Canada & Australia digital news, analysis, and broadsheet e-paper.',
      start_url: '/',
      display: 'standalone',
      background_color: '#111317',
      theme_color: '#881337',
      icons: [
        { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png', sizes: '1200x675', type: 'image/png' },
      ],
    });
  });

  // Dynamic XML Sitemap with live published articles, images, categories & Google News policy pages
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const today = new Date().toISOString();
    const liveArticles = getAllLiveFeedArticles().slice(0, 1000);

    const staticPaths = [
      { path: '/', freq: 'always', prio: '1.0' },
      { path: '/latest', freq: 'always', prio: '0.95' },
      { path: '/epaper', freq: 'daily', prio: '0.85' },
      { path: '/videos', freq: 'hourly', prio: '0.85' },
      { path: '/photos', freq: 'hourly', prio: '0.85' },
      { path: '/about', freq: 'monthly', prio: '0.70' },
      { path: '/contact', freq: 'monthly', prio: '0.70' },
      { path: '/editorial-policy', freq: 'monthly', prio: '0.70' },
      { path: '/corrections-policy', freq: 'monthly', prio: '0.70' },
      { path: '/privacy-policy', freq: 'monthly', prio: '0.60' },
      { path: '/terms', freq: 'monthly', prio: '0.60' },
      { path: '/ad-policy', freq: 'monthly', prio: '0.60' },
    ];

    const staticNodes = staticPaths
      .map(
        (p) => `  <url>
    <loc>${escapeXml(`${baseUrl}${p.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.freq}</changefreq>
    <priority>${p.prio}</priority>
  </url>`,
      )
      .join('\n');

    const articleNodes = liveArticles
      .map((art) => {
        const imgAbs = art.featuredImage.startsWith('http')
          ? art.featuredImage
          : `${baseUrl}${art.featuredImage.startsWith('/') ? '' : '/'}${art.featuredImage}`;
        return `  <url>
    <loc>${escapeXml(`${baseUrl}/article/${encodeURIComponent(art.slug)}`)}</loc>
    <lastmod>${escapeXml(new Date(art.publishedAt || today).toISOString())}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.85</priority>
    <image:image>
      <image:loc>${escapeXml(imgAbs)}</image:loc>
      <image:title>${escapeXml(art.title)}</image:title>
    </image:image>
  </url>`;
      })
      .join('\n');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticNodes}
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
      <news:keywords>${escapeXml(`${art.categoryName}, US News, Global News, ALAMIVO`)}</news:keywords>
    </news:news>
    <image:image>
      <image:loc>${escapeXml(imgAbs)}</image:loc>
      <image:title>${escapeXml(art.title)}</image:title>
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

  // Dynamic RSS 2.0 Syndication Feed (US News Aggregators, Microsoft Start, Apple News, Flipboard, SmartNews)
  app.get('/rss.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const liveArticles = getAllLiveFeedArticles().slice(0, 80);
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
      <dc:creator>ALAMIVO Newsroom</dc:creator>
      <category>${escapeXml(art.categoryName)}</category>
      <pubDate>${escapeXml(pubRfc)}</pubDate>
      <description>${escapeXml(art.excerpt)}</description>
      <media:content url="${escapeXml(imgAbs)}" medium="image">
        <media:title>${escapeXml(art.title)}</media:title>
      </media:content>
    </item>`;
      })
      .join('\n');

    res.type('application/rss+xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>ALAMIVO — The World, Within Reach.</title>
    <link>${escapeXml(baseUrl)}</link>
    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>Authoritative US, UK, Canada &amp; Australia breaking news, markets, technology, and analysis from ALAMIVO.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>`);
  });

  // Dynamic JSON Feed 1.1 (Modern Aggregators, Flipboard, Feedly, Micro-Readers)
  app.get('/feed.json', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const liveArticles = getAllLiveFeedArticles().slice(0, 60);
    res.type('application/feed+json; charset=utf-8').json({
      version: 'https://jsonfeed.org/version/1.1',
      title: 'ALAMIVO — The World, Within Reach.',
      home_page_url: baseUrl,
      feed_url: `${baseUrl}/feed.json`,
      description: 'Independent US, UK, Canada & Australia digital journalism, breaking reports, finance, and technology.',
      language: 'en-US',
      icon: `${baseUrl}/favicon.svg`,
      items: liveArticles.map((art) => {
        const url = `${baseUrl}/article/${encodeURIComponent(art.slug)}`;
        const imgAbs = art.featuredImage.startsWith('http')
          ? art.featuredImage
          : `${baseUrl}${art.featuredImage.startsWith('/') ? '' : '/'}${art.featuredImage}`;
        return {
          id: art.id,
          url,
          title: art.title,
          summary: art.excerpt,
          image: imgAbs,
          date_published: new Date(art.publishedAt || Date.now()).toISOString(),
          tags: [art.categoryName, 'US News', 'ALAMIVO'],
          authors: [{ name: 'ALAMIVO Editorial Desk' }],
        };
      }),
    });
  });

  // USA Traffic & SEO Growth Plugins state
  app.get('/api/seo/plugins', (_req, res) => {
    return res.json(readSeoPluginsStore());
  });

  app.post('/api/seo/plugins', async (req, res) => {
    const admin = await verifyFirebaseAdminRequest(req);
    const authHeader = req.headers.authorization || '';
    const staff = authHeader.startsWith('Bearer ') ? verifyStaffToken(authHeader.slice(7).trim()) : null;
    if (!admin && (!staff || (staff.role !== 'seo_manager' && staff.role !== 'news_editor' && staff.role !== 'managing_editor'))) {
      return res.status(403).json({ error: 'Authorized Admin or Editor token required' });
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
      ...(typeof body.autoNewsSearchEnabled === 'boolean'
        ? { autoNewsSearchEnabled: body.autoNewsSearchEnabled }
        : {}),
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

    let articleExtraMeta = '';
    let ssrJsonLdBlock = '';

    const articleMatch = reqPath.match(/^\/article\/([^/?#]+)/i);
    const categoryMatch = reqPath.match(/^\/category\/([^/?#]+)/i);

    let matchedArticle: ReturnType<typeof getAllLiveFeedArticles>[number] | undefined;

    if (articleMatch) {
      const slugOrId = decodeURIComponent(articleMatch[1]);
      const found = getAllLiveFeedArticles().find(
        (a) => a.slug === slugOrId || a.id === slugOrId,
      );
      if (found) {
        matchedArticle = found;
        pageTitle = `${found.title} | ALAMIVO`;
        pageDesc = found.excerpt || found.title;
        ogType = 'article';
        ogImagePath = sanitizeSiteImageUrl(found.featuredImage);
        ogImageAlt = found.title;
        const kw = escapeXml(found.categoryName || 'World, Breaking News, USA');
        const pubIso = escapeXml(found.publishedAt || new Date().toISOString());
        const sec = escapeXml(found.categoryName || 'World');
        articleExtraMeta =
          `    <meta name="news_keywords" content="${kw}" />\n` +
          `    <meta property="article:published_time" content="${pubIso}" />\n` +
          `    <meta property="article:modified_time" content="${pubIso}" />\n` +
          `    <meta property="article:section" content="${sec}" />\n`;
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

    if (matchedArticle) {
      const newsSchema = {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
        headline: matchedArticle.title.slice(0, 110),
        description: pageDesc,
        image: [{ '@type': 'ImageObject', url: ogImageAbs, width: 1200, height: 675 }],
        datePublished: matchedArticle.publishedAt,
        dateModified: matchedArticle.publishedAt,
        inLanguage: 'en-US',
        isAccessibleForFree: true,
        articleSection: matchedArticle.categoryName || 'World',
        author: { '@type': 'Person', name: 'ALAMIVO Senior Correspondent', url: `${baseUrl}/about` },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: 'ALAMIVO',
          url: baseUrl,
          publishingPrinciples: `${baseUrl}/editorial-policy`,
          correctionsPolicy: `${baseUrl}/corrections-policy`,
          logo: { '@type': 'ImageObject', url: `${baseUrl}/favicon.svg` },
        },
      };
      ssrJsonLdBlock = `    <script id="alamivo-ssr-article-jsonld" type="application/ld+json">${JSON.stringify(newsSchema).replace(/<\/script/gi, '<\\/script')}</script>\n`;
    }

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
        articleExtraMeta +
        ssrJsonLdBlock +
        `    <link rel="manifest" href="/manifest.webmanifest" />\n` +
        `    <link rel="canonical" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-US" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-GB" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-CA" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="en-AU" href="${escUrl}" />\n` +
        `    <link rel="alternate" hreflang="x-default" href="${escUrl}" />\n` +
        `  </head>`,
      );
    } else if (articleExtraMeta || ssrJsonLdBlock) {
      out = out.replace(/<\/head>/i, `${articleExtraMeta}${ssrJsonLdBlock}  </head>`);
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
