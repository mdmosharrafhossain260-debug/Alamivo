import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns,
  FileText,
  Home,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Printer,
  Scissors,
  Search,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useState } from 'react';
import { Article, PageRoute, SiteSettings } from '../types/news';
import { EPAPER_PAGES, formatDate, formatNum } from '../utils/dateAndFormat';
import { AlamivoLogo } from './AlamivoLogo';
import { NewsImage } from './NewsImage';

interface EPaperPageProps {
  articles: Article[];
  settings: SiteSettings;
  onNavigate: (route: PageRoute, param?: string) => void;
}

export function EPaperPage({ articles, settings, onNavigate }: EPaperPageProps) {
  const [pageNum, setPageNum] = useState(1);
  const [edition, setEdition] = useState(settings.epaperEdition || 'Global Edition');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [viewMode, setViewMode] = useState<'single' | 'double'>('single');
  const [zoom, setZoom] = useState(1);
  const [newsprint, setNewsprint] = useState(true);
  const [pagesBarOpen, setPagesBarOpen] = useState(false);
  const [clippingMode, setClippingMode] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [speaking, setSpeaking] = useState(false);

  const curPage = EPAPER_PAGES[pageNum - 1] || EPAPER_PAGES[0];
  const nextPage = EPAPER_PAGES[pageNum];

  const getArticlesForPage = (categorySlug: string, offset: number) => {
    const catArts = articles.filter((a) => a.categoryId === categorySlug);
    const pool = catArts.length >= 6 ? catArts : [...catArts, ...articles];
    const start = offset % Math.max(1, pool.length - 6);
    const slice = pool.slice(start, start + 6);
    return slice.length >= 6 ? slice : articles.slice(0, 6);
  };

  const pageArts = getArticlesForPage(curPage.categorySlug, (pageNum - 1) * 3);
  const nextPageArts = nextPage ? getArticlesForPage(nextPage.categorySlug, pageNum * 3) : [];

  const curDate = new Date(dateStr);
  const formattedDate = formatDate(curDate);

  const shiftDate = (delta: number) => {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + delta);
    setDateStr(d.toISOString().slice(0, 10));
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    }
  };

  const handleListen = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const searchResults = searchTerm.trim()
    ? articles
        .filter(
          (a) =>
            a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.excerpt.toLowerCase().includes(searchTerm.toLowerCase()),
        )
        .slice(0, 12)
    : [];

  const renderBroadsheet = (pNo: number, meta: (typeof EPAPER_PAGES)[0], list: Article[]) => {
    const lead = list[0];
    const feature = list[1];
    const sideList = list.slice(2, 5);
    const bottomRow = list.slice(4, 6);

    return (
      <div
        className={`w-full max-w-[1040px] border-2 border-stone-900 shadow-2xl p-5 sm:p-8 text-stone-950 transition-colors ${
          newsprint ? 'bg-[#f6f1e6]' : 'bg-white'
        }`}
      >
        <div className="border-b-4 border-double border-stone-900 pb-3 mb-4">
          <div className="flex flex-wrap items-center justify-between text-[11px] font-serif border-b border-stone-400 pb-1.5 mb-3 gap-2">
            <span>
              {settings.epaperVolume || 'Vol. 27'} · {settings.epaperIssue || 'Issue 318'} · {edition}
            </span>
            <span>{formattedDate}</span>
            <span>
              Page {formatNum(pNo)} / {formatNum(EPAPER_PAGES.length)} · Price: {settings.epaperPrice || '$2.50'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="hidden sm:block text-xs font-serif border border-stone-700 px-2.5 py-1">
              {meta.pageTitle}
            </div>
            <div className="flex-1 flex justify-center">
              <AlamivoLogo variant="light" size="epaper" showTagline />
            </div>
            <div className="hidden sm:block text-xs font-serif text-right">
              <div>The World, Within Reach.</div>
              <div className="text-[10px] text-stone-600">alamivo.com</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5">
          {lead && (
            <div className="col-span-12 lg:col-span-8 space-y-4">
              <article
                onClick={() => setSelectedArticle(lead)}
                className={`p-3 border transition-all cursor-pointer group ${
                  clippingMode
                    ? 'border-dashed border-rose-600 bg-rose-50/60 hover:ring-2 hover:ring-rose-500'
                    : 'border-transparent hover:border-dashed hover:border-rose-400'
                }`}
              >
                <span className="text-[11px] font-bold text-rose-800 block mb-1">
                  {lead.categoryName}
                </span>
                <h1 className="text-2xl sm:text-4xl font-bold font-serif text-stone-950 leading-tight mb-3 group-hover:text-rose-900">
                  {lead.title}
                </h1>
                <div className="aspect-16/9 w-full overflow-hidden border border-stone-800 mb-3 bg-stone-200">
                  <NewsImage
                    src={lead.featuredImage}
                    alt={lead.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="columns-1 sm:columns-2 gap-5 text-xs sm:text-sm font-serif leading-relaxed text-stone-800 space-y-2 text-justify">
                  <p className="first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2 first-letter:leading-none first-letter:text-rose-900">
                    {lead.excerpt || lead.content.slice(0, 320)}
                  </p>
                  <p>{lead.content.slice(0, 520)}</p>
                </div>
                <div className="mt-2 text-right">
                  <span className="text-[11px] font-serif font-bold text-rose-800 group-hover:underline">
                    (Click to view details &amp; clipping) »
                  </span>
                </div>
              </article>

              {bottomRow.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t-2 border-stone-800">
                  {bottomRow.map((item) => (
                    <article
                      key={`bot-${item.id}`}
                      onClick={() => setSelectedArticle(item)}
                      className="p-2.5 border border-stone-300 hover:border-dashed hover:border-rose-600 cursor-pointer space-y-1.5"
                    >
                      <span className="text-[10px] font-bold text-rose-800">
                        {item.categoryName}
                      </span>
                      <h3 className="text-base font-bold font-serif text-stone-950 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs font-serif text-stone-700 line-clamp-3">
                        {item.excerpt}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="col-span-12 lg:col-span-4 space-y-4 border-t lg:border-t-0 lg:border-l border-stone-400 lg:pl-5 pt-4 lg:pt-0">
            {feature && (
              <section
                onClick={() => setSelectedArticle(feature)}
                className="p-3 border border-stone-900 bg-stone-50/70 hover:border-dashed hover:border-rose-600 cursor-pointer space-y-2"
              >
                <span className="text-[10px] font-bold text-rose-800 block">
                  Special Report · {feature.categoryName}
                </span>
                <h2 className="text-lg font-bold font-serif text-stone-950 leading-snug">
                  {feature.title}
                </h2>
                <div className="aspect-16/10 overflow-hidden border border-stone-700">
                  <NewsImage
                    src={feature.featuredImage}
                    alt={feature.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-serif text-stone-700 line-clamp-4">{feature.excerpt}</p>
              </section>
            )}

            <div className="divide-y divide-stone-400">
              {sideList.map((item) => (
                <article
                  key={`ep-side-${item.id}`}
                  onClick={() => setSelectedArticle(item)}
                  className="py-3 first:pt-0 cursor-pointer hover:bg-rose-50/40 px-1.5 transition-colors space-y-1"
                >
                  <span className="text-[10px] font-bold text-rose-800">
                    {item.categoryName}
                  </span>
                  <h4 className="text-sm font-bold font-serif text-stone-950 leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs font-serif text-stone-700 line-clamp-2">{item.excerpt}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-stone-200 dark:bg-stone-950 flex flex-col">
      {/* Top Bar */}
      <div className="bg-white border-b border-stone-300 px-4 sm:px-6 py-2.5 text-stone-800 print:hidden">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={edition}
              onChange={(e) => setEdition(e.target.value)}
              className="text-xs font-sans font-bold bg-stone-100 border border-stone-300 rounded px-2.5 py-1.5 text-stone-900"
            >
              <option value="Global Edition">Global Edition</option>
              <option value="Americas Edition">Americas Edition</option>
              <option value="Asia-Pacific Edition">Asia-Pacific Edition</option>
            </select>

            <div className="flex items-center gap-1 bg-stone-100 border border-stone-300 rounded px-1.5 py-1">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="p-1 hover:bg-stone-200 text-stone-600 rounded cursor-pointer"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="text-xs font-mono bg-transparent text-stone-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="p-1 hover:bg-stone-200 text-stone-600 rounded cursor-pointer"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              className="hidden md:flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-rose-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded cursor-pointer"
              title="Search in E-Paper"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print Edition</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Main Portal</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub Toolbar */}
      <div className="bg-[#f8f9fa] border-b border-stone-300 px-4 sm:px-6 py-1.5 text-stone-700 print:hidden">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white border border-stone-300 rounded">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="relative">
                <select
                  value={pageNum}
                  onChange={(e) => setPageNum(Number(e.target.value))}
                  className="appearance-none bg-transparent text-xs font-sans font-bold text-stone-900 pl-3 pr-7 py-1 cursor-pointer focus:outline-none"
                >
                  {EPAPER_PAGES.map((p) => (
                    <option key={p.pageNumber} value={p.pageNumber}>
                      Page {formatNum(p.pageNumber)}: {p.pageTitle}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-stone-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <button
                type="button"
                disabled={pageNum >= EPAPER_PAGES.length}
                onClick={() => setPageNum((p) => Math.min(EPAPER_PAGES.length, p + 1))}
                className="p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPagesBarOpen((o) => !o)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 border cursor-pointer ${
                pagesBarOpen
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Pages</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setClippingMode((m) => !m)}
              className={`px-2.5 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 border cursor-pointer ${
                clippingMode
                  ? 'bg-rose-700 text-white border-rose-800'
                  : 'bg-white text-stone-800 border-stone-300 hover:bg-rose-50'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{clippingMode ? 'Clipping Active' : 'Clipping Tool'}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'single' ? 'double' : 'single'))}
              className="hidden md:flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border bg-white border-stone-300 text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{viewMode === 'double' ? 'Two Pages' : 'Single Page'}</span>
            </button>

            <div className="flex items-center bg-white border border-stone-300 rounded">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(1)))}
                className="p-1.5 hover:bg-stone-100 text-stone-600 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-2 text-xs font-mono font-semibold text-stone-700 border-x border-stone-200 cursor-pointer tabular-nums"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))}
                className="p-1.5 hover:bg-stone-100 text-stone-600 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewsprint((n) => !n)}
              className={`p-1.5 rounded border cursor-pointer ${
                newsprint ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-white border-stone-300 text-stone-600'
              }`}
              title="Newsprint Paper Mode"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 bg-white hover:bg-stone-100 text-stone-600 border border-stone-300 rounded cursor-pointer"
              title="Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Pages Strip */}
      {pagesBarOpen && (
        <div className="bg-white border-b border-stone-300 px-4 py-3 print:hidden">
          <div className="max-w-[1520px] mx-auto flex items-center gap-3 overflow-x-auto no-scrollbar">
            {EPAPER_PAGES.map((p) => (
              <button
                key={p.pageNumber}
                type="button"
                onClick={() => {
                  setPageNum(p.pageNumber);
                  setPagesBarOpen(false);
                }}
                className={`px-3 py-2 rounded border text-xs font-sans font-bold shrink-0 cursor-pointer transition-colors ${
                  p.pageNumber === pageNum
                    ? 'bg-rose-800 text-white border-rose-900'
                    : 'bg-stone-50 text-stone-800 border-stone-300 hover:bg-stone-100'
                }`}
              >
                Page {formatNum(p.pageNumber)}: {p.pageTitle}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Broadsheet Canvas */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start">
        <div
          className={`flex gap-6 justify-center transition-transform origin-top ${
            viewMode === 'double' && nextPage ? 'flex-col xl:flex-row' : ''
          }`}
          style={{ transform: `scale(${zoom})` }}
        >
          {renderBroadsheet(pageNum, curPage, pageArts)}
          {viewMode === 'double' && nextPage && renderBroadsheet(pageNum + 1, nextPage, nextPageArts)}
        </div>
      </div>

      {/* Article Clipping Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-[#fdfbf7] dark:bg-stone-900 border-2 border-stone-800 rounded-xs shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-stone-300 dark:border-stone-800 flex items-center justify-between bg-stone-100 dark:bg-stone-950">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-400">
                <Scissors className="w-4 h-4" />
                <span>E-Paper Clipping View</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleListen(`${selectedArticle.title}. ${selectedArticle.content}`)}
                  className="px-2.5 py-1 rounded text-xs font-semibold bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 flex items-center gap-1 cursor-pointer"
                >
                  {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{speaking ? 'Stop' : 'Listen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('article', selectedArticle.slug);
                    setSelectedArticle(null);
                  }}
                  className="px-2.5 py-1 rounded text-xs font-semibold bg-rose-800 text-white hover:bg-rose-700 cursor-pointer"
                >
                  Full Story
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArticle(null);
                    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                    setSpeaking(false);
                  }}
                  className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <span className="text-xs font-bold text-rose-800 dark:text-rose-400">
                {selectedArticle.categoryName} · {formattedDate}
              </span>
              <h2 className="text-2xl font-bold font-serif text-stone-950 dark:text-stone-50 leading-snug">
                {selectedArticle.title}
              </h2>
              <div className="aspect-16/9 rounded-xs overflow-hidden border border-stone-300">
                <NewsImage
                  src={selectedArticle.featuredImage}
                  alt={selectedArticle.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-sm font-serif text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                {selectedArticle.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base">Search in E-Paper</h3>
              <button type="button" onClick={() => setSearchOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Type headline or keyword..."
              className="w-full px-3 py-2 text-sm border border-stone-300 dark:border-stone-700 rounded bg-stone-50 dark:bg-stone-800"
              autoFocus
            />
            <div className="max-h-64 overflow-y-auto divide-y divide-stone-200 dark:divide-stone-800">
              {searchResults.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedArticle(a);
                    setSearchOpen(false);
                  }}
                  className="w-full text-left py-2.5 hover:text-rose-800 text-xs font-serif font-bold cursor-pointer"
                >
                  {a.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Archive Modal */}
      {archiveOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base">Archive Editions</h3>
              <button type="button" onClick={() => setArchiveOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                const d = new Date();
                d.setDate(d.getDate() - offset);
                const iso = d.toISOString().slice(0, 10);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setDateStr(iso);
                      setArchiveOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded border border-stone-200 dark:border-stone-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-sans font-semibold cursor-pointer flex justify-between"
                  >
                    <span>{formatDate(d)}</span>
                    <span className="text-stone-400 font-mono">{iso}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
