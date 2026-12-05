import { Check, Copy, Eye, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Article, PageRoute, SiteSettings } from '../../types/news';

export function AdminEpaperTab({
  settingsForm,
  setSettingsForm,
  onNavigate,
  onEditArticle,
}: {
  settingsForm: SiteSettings;
  setSettingsForm: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onNavigate: (route: PageRoute, param?: string) => void;
  onEditArticle: (art: Article) => void;
}) {
  const { allArticles, savePortalSettings } = useApp();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await savePortalSettings(settingsForm);
        }}
        className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5"
      >
        <h2 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          Print &amp; Digital E-Paper Metadata
        </h2>
        <div>
          <label className="font-bold block mb-1">Edition Name</label>
          <input
            type="text"
            value={settingsForm.epaperEdition}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, epaperEdition: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="font-bold block mb-1">Volume</label>
            <input
              type="text"
              value={settingsForm.epaperVolume}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, epaperVolume: e.target.value })
              }
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Issue</label>
            <input
              type="text"
              value={settingsForm.epaperIssue}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, epaperIssue: e.target.value })
              }
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
        </div>
        <div>
          <label className="font-bold block mb-1">Cover Price</label>
          <input
            type="text"
            value={settingsForm.epaperPrice}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, epaperPrice: e.target.value })
            }
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div className="flex items-center gap-2 pt-2">
          <button
            type="submit"
            className="flex-1 py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
          >
            Save E-Paper Config
          </button>
          <button
            type="button"
            onClick={() => onNavigate('epaper')}
            className="px-4 py-2.5 bg-stone-800 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Open Broadsheet</span>
          </button>
        </div>
      </form>

      <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          Today&apos;s Front-Page Stories Ready for Print
        </h3>
        <div className="space-y-1.5">
          {allArticles.slice(0, 6).map((art, i) => (
            <div
              key={art.id}
              className="p-2 rounded border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-rose-800">
                  Column Slot #{i + 1} · {art.categoryName}
                </span>
                <p className="font-serif font-bold text-sm leading-snug wrap-break-word">{art.title}</p>
              </div>
              <button
                type="button"
                onClick={() => onEditArticle(art)}
                className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 rounded font-bold shrink-0 cursor-pointer"
              >
                Edit Copy
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminMediaTab({
  onSelectFeaturedImage,
}: {
  onSelectFeaturedImage: (url: string) => void;
}) {
  const { allArticles, adSlots, showToast } = useApp();
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const mediaUrls = useMemo(() => {
    const map = new Map<string, { url: string; label: string; source: string }>();
    for (const art of allArticles) {
      if (art.featuredImage && !map.has(art.featuredImage)) {
        map.set(art.featuredImage, {
          url: art.featuredImage,
          label: art.title,
          source: `Article (${art.categoryName})`,
        });
      }
    }
    for (const slot of adSlots) {
      if (slot.imageUrl && !map.has(slot.imageUrl)) {
        map.set(slot.imageUrl, {
          url: slot.imageUrl,
          label: slot.name,
          source: `Ad ${slot.id}`,
        });
      }
    }
    return Array.from(map.values());
  }, [allArticles, adSlots]);

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
        <h2 className="font-serif font-bold text-sm">
          Newsroom Media Library ({mediaUrls.length} Assets)
        </h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {mediaUrls.map((m) => (
          <div
            key={m.url}
            className="border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden flex flex-col justify-between bg-stone-50 dark:bg-stone-950"
          >
            <div className="aspect-16/10 bg-stone-200 dark:bg-stone-800 overflow-hidden">
              <img src={m.url} alt={m.label} className="w-full h-full object-cover" />
            </div>
            <div className="p-2 space-y-1">
              <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400 block">
                {m.source}
              </span>
              <p className="font-semibold leading-snug wrap-break-word">{m.label}</p>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(m.url).catch(() => {});
                    setCopiedUrl(m.url);
                    showToast('Image URL copied');
                    setTimeout(() => setCopiedUrl(null), 2000);
                  }}
                  className="flex-1 py-1 px-2 rounded bg-stone-200 dark:bg-stone-800 font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedUrl === m.url ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedUrl === m.url ? 'Copied' : 'Copy URL'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectFeaturedImage(m.url)}
                  className="py-1 px-2 rounded bg-rose-900 text-white font-bold cursor-pointer"
                >
                  Use
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPhotocardTab({
  onOpenNewsCardGenerator,
}: {
  onOpenNewsCardGenerator: (article: Article) => void;
}) {
  const { allArticles } = useApp();

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-2">
        <h2 className="font-serif font-bold text-sm">
          Branded Social News Card Studio
        </h2>
        <p className="text-[11px] text-stone-500 mt-0.5">
          Select any story below to generate and download square, Facebook landscape, or
          Instagram portrait news cards with custom sponsor bars.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {allArticles.slice(0, 18).map((art) => (
          <div
            key={art.id}
            className="border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-16/10 bg-stone-100 dark:bg-stone-800 overflow-hidden">
                <img
                  src={art.featuredImage}
                  alt={art.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2 space-y-1">
                <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400">
                  {art.categoryName}
                </span>
                <h3 className="font-serif font-bold text-xs leading-snug wrap-break-word">{art.title}</h3>
              </div>
            </div>
            <div className="px-2 pb-2">
              <button
                type="button"
                onClick={() => onOpenNewsCardGenerator(art)}
                className="w-full py-2 bg-gradient-to-r from-rose-700 to-amber-600 text-white text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Launch Card Designer</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
