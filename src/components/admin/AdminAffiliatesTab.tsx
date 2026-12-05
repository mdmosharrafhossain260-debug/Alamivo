import { Copy, Edit3, Link2, Save, Share2, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AffiliateProduct } from '../../types/news';
import { formatNum } from '../../utils/dateAndFormat';
import { AdminTab, uploadMediaFromDevice } from './adminTypes';

export function AdminAffiliatesTab({
  allowedTabs,
  onAttachAffiliateInEditor,
}: {
  allowedTabs: AdminTab[];
  onAttachAffiliateInEditor: (affId: string, title: string) => void;
}) {
  const { affiliateLinks, categories, saveAffiliateLink, deleteAffiliateLink, showToast } = useApp();

  const [affFormId, setAffFormId] = useState<string | null>(null);
  const [affTitle, setAffTitle] = useState('');
  const [affPlatform, setAffPlatform] = useState('Partner Store');
  const [affUrl, setAffUrl] = useState('');
  const [affImageUrl, setAffImageUrl] = useState('');
  const [affBadge, setAffBadge] = useState('Recommended');
  const [affPrice, setAffPrice] = useState('');
  const [affCta, setAffCta] = useState('View Offer');
  const [affShareTitle, setAffShareTitle] = useState('');
  const [affShareDescription, setAffShareDescription] = useState('');
  const [affTargetCategories, setAffTargetCategories] = useState<string[]>(['all']);
  const [affActive, setAffActive] = useState(true);
  const [uploadingAffImage, setUploadingAffImage] = useState(false);

  const [sharingAffId, setSharingAffId] = useState<string | null>(null);
  const [shareEditTitle, setShareEditTitle] = useState('');
  const [shareEditDesc, setShareEditDesc] = useState('');
  const [shareEditUrl, setShareEditUrl] = useState('');
  const [shareEditPlatform, setShareEditPlatform] = useState('');
  const [shareEditCta, setShareEditCta] = useState('');
  const [shareEditBadge, setShareEditBadge] = useState('');
  const [shareEditPrice, setShareEditPrice] = useState('');
  const [shareEditCategories, setShareEditCategories] = useState<string[]>(['all']);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!affTitle.trim() || !affUrl.trim()) return;
            const payload: AffiliateProduct = {
              id: affFormId || `aff-${Date.now()}`,
              title: affTitle.trim(),
              platform: affPlatform.trim() || 'Partner Store',
              productUrl: affUrl.trim(),
              imageUrl: affImageUrl.trim() || undefined,
              badgeText: affBadge.trim() || undefined,
              priceText: affPrice.trim() || undefined,
              ctaText: affCta.trim() || 'View Offer',
              shareTitle: affShareTitle.trim() || undefined,
              shareDescription: affShareDescription.trim() || undefined,
              targetCategories:
                affTargetCategories.length > 0 ? affTargetCategories : ['all'],
              isActive: affActive,
            };
            await saveAffiliateLink(payload);
            setAffFormId(null);
            setAffTitle('');
            setAffPlatform('Partner Store');
            setAffUrl('');
            setAffImageUrl('');
            setAffBadge('Recommended');
            setAffPrice('');
            setAffCta('View Offer');
            setAffShareTitle('');
            setAffShareDescription('');
            setAffTargetCategories(['all']);
            setAffActive(true);
          }}
          className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2 h-fit"
        >
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
            <h2 className="font-serif font-bold text-sm flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-rose-800" />
              <span>{affFormId ? 'Edit Affiliate Link' : 'Add Any Website Affiliate Link'}</span>
            </h2>
            {affFormId && (
              <button
                type="button"
                onClick={() => {
                  setAffFormId(null);
                  setAffTitle('');
                  setAffPlatform('Partner Store');
                  setAffUrl('');
                  setAffImageUrl('');
                  setAffPrice('');
                  setAffShareTitle('');
                  setAffShareDescription('');
                  setAffTargetCategories(['all']);
                }}
                className="text-rose-800 font-bold cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div>
            <label className="font-bold block mb-1">Offer / Product Title *</label>
            <input
              type="text"
              required
              value={affTitle}
              onChange={(e) => setAffTitle(e.target.value)}
              placeholder="e.g. Global Market Intelligence Report"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold block mb-1">Website / Partner *</label>
              <input
                type="text"
                required
                value={affPlatform}
                onChange={(e) => setAffPlatform(e.target.value)}
                placeholder="Amazon / Custom Site"
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Price / Deal Label</label>
              <input
                type="text"
                value={affPrice}
                onChange={(e) => setAffPrice(e.target.value)}
                placeholder="$49 / Free Trial"
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
          <div>
            <label className="font-bold block mb-1">Affiliate URL (Any Website) *</label>
            <input
              type="url"
              required
              value={affUrl}
              onChange={(e) => setAffUrl(e.target.value)}
              placeholder="https://any-website.com/offer?ref=alamivo"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold block mb-1">Badge Text</label>
              <input
                type="text"
                value={affBadge}
                onChange={(e) => setAffBadge(e.target.value)}
                placeholder="Recommended"
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Button CTA</label>
              <input
                type="text"
                value={affCta}
                onChange={(e) => setAffCta(e.target.value)}
                placeholder="View Offer"
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>

          <div className="p-3 rounded bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-stone-800 dark:text-stone-200">
                Show Automatically In Categories
              </label>
              <button
                type="button"
                onClick={() => setAffTargetCategories(['all'])}
                className={`px-2 py-0.5 rounded font-bold text-[10px] cursor-pointer ${
                  affTargetCategories.includes('all')
                    ? 'bg-rose-900 text-white'
                    : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
                }`}
              >
                All Categories
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              Every post in selected categories automatically displays this affiliate offer card.
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
              {categories.map((cat) => {
                const selected =
                  !affTargetCategories.includes('all') &&
                  affTargetCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setAffTargetCategories((prev) => {
                        const withoutAll = prev.filter((id) => id !== 'all');
                        return withoutAll.includes(cat.id)
                          ? withoutAll.filter((id) => id !== cat.id)
                          : [...withoutAll, cat.id];
                      });
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-rose-900 text-white border-rose-900'
                        : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-rose-700'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3 rounded bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2">
            <p className="font-bold text-stone-800 dark:text-stone-200">
              Custom Share Copy (Editable Before Sharing)
            </p>
            <input
              type="text"
              value={affShareTitle}
              onChange={(e) => setAffShareTitle(e.target.value)}
              placeholder="Custom share headline (defaults to Offer Title)"
              className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
            />
            <textarea
              rows={2}
              value={affShareDescription}
              onChange={(e) => setAffShareDescription(e.target.value)}
              placeholder="Custom promo caption shown inside articles and social shares..."
              className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>

          <div>
            <label className="font-bold block mb-1">Product Image (Upload from Device)</label>
            <div className="flex items-center gap-3">
              {affImageUrl && (
                <img
                  src={affImageUrl}
                  alt={affTitle || 'Product'}
                  className="w-12 h-12 rounded object-cover border border-stone-300 dark:border-stone-700 shrink-0"
                />
              )}
              <label className="flex-1 py-2 px-3 rounded bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingAffImage ? 'Uploading...' : 'Upload Product Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingAffImage(true);
                    try {
                      const uploaded = await uploadMediaFromDevice(file, 'affiliate', showToast);
                      if (uploaded?.url) setAffImageUrl(uploaded.url);
                    } finally {
                      setUploadingAffImage(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={affActive}
              onChange={(e) => setAffActive(e.target.checked)}
              className="accent-rose-800"
            />
            <span className="font-semibold">Active on Portal</span>
          </label>
          <button
            type="submit"
            className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
          >
            {affFormId ? 'Update Affiliate Link' : 'Save Affiliate Link'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
          <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
            Managed Affiliate Links &amp; Category Assignments ({affiliateLinks.length})
          </h3>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {affiliateLinks.map((aff) => {
              const assignedCats = aff.targetCategories || [];
              return (
                <div key={aff.id} className="py-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {aff.imageUrl ? (
                        <img
                          src={aff.imageUrl}
                          alt={aff.title}
                          className="w-14 h-12 rounded object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-12 rounded bg-stone-100 dark:bg-stone-800 flex items-center justify-center shrink-0">
                          <Link2 className="w-5 h-5 text-stone-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-sm leading-snug wrap-break-word">{aff.title}</p>
                          {aff.badgeText && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              {aff.badgeText}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 truncate">
                          {aff.platform} · {aff.priceText || 'Partner Offer'} ·{' '}
                          <strong className="text-rose-800 dark:text-rose-400">
                            {formatNum(aff.clicksCount || 0)} clicks
                          </strong>
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {assignedCats.includes('all') ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                              All Categories
                            </span>
                          ) : assignedCats.length > 0 ? (
                            assignedCats.map((catId) => {
                              const cObj = categories.find((c) => c.id === catId);
                              return (
                                <span
                                  key={catId}
                                  className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 text-[10px] font-bold"
                                >
                                  {cObj?.name || catId}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] text-stone-400">
                              No category auto-assign (manual attach only)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (sharingAffId === aff.id) {
                            setSharingAffId(null);
                          } else {
                            setSharingAffId(aff.id);
                            setShareEditTitle(aff.shareTitle || aff.title);
                            setShareEditDesc(
                              aff.shareDescription ||
                                `${aff.platform} — ${aff.badgeText || 'Special Offer'} (${aff.priceText || 'Limited Deal'})`,
                            );
                            setShareEditUrl(aff.productUrl);
                            setShareEditPlatform(aff.platform);
                            setShareEditCta(aff.ctaText || 'View Offer');
                            setShareEditBadge(aff.badgeText || '');
                            setShareEditPrice(aff.priceText || '');
                            setShareEditCategories(
                              aff.targetCategories && aff.targetCategories.length > 0
                                ? aff.targetCategories
                                : ['all'],
                            );
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Share &amp; Edit</span>
                      </button>
                      {allowedTabs.includes('editor') && (
                        <button
                          type="button"
                          onClick={() => onAttachAffiliateInEditor(aff.id, aff.title)}
                          className="px-2.5 py-1 rounded bg-rose-900 text-white font-bold cursor-pointer"
                        >
                          Attach
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void saveAffiliateLink({
                            ...aff,
                            isActive: aff.isActive === false,
                          });
                        }}
                        className={`px-2 py-1 rounded font-bold cursor-pointer ${
                          aff.isActive !== false
                            ? 'bg-emerald-700 text-white'
                            : 'bg-stone-300 text-stone-800'
                        }`}
                      >
                        {aff.isActive !== false ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAffFormId(aff.id);
                          setAffTitle(aff.title);
                          setAffPlatform(aff.platform);
                          setAffUrl(aff.productUrl);
                          setAffImageUrl(aff.imageUrl || '');
                          setAffBadge(aff.badgeText || '');
                          setAffPrice(aff.priceText || '');
                          setAffCta(aff.ctaText || 'View Offer');
                          setAffShareTitle(aff.shareTitle || '');
                          setAffShareDescription(aff.shareDescription || '');
                          setAffTargetCategories(
                            aff.targetCategories && aff.targetCategories.length > 0
                              ? aff.targetCategories
                              : ['all'],
                          );
                          setAffActive(aff.isActive !== false);
                        }}
                        className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 cursor-pointer"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void deleteAffiliateLink(aff.id);
                        }}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {sharingAffId === aff.id && (
                    <div className="p-3.5 rounded bg-stone-50 dark:bg-stone-800/80 border border-amber-300 dark:border-amber-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-rose-900 dark:text-amber-300 flex items-center gap-1.5">
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Customize Affiliate Offer &amp; Share Package</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSharingAffId(null)}
                          className="text-stone-500 hover:text-stone-900 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={shareEditTitle}
                          onChange={(e) => setShareEditTitle(e.target.value)}
                          placeholder="Share headline..."
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded font-semibold"
                        />
                        <input
                          type="url"
                          value={shareEditUrl}
                          onChange={(e) => setShareEditUrl(e.target.value)}
                          placeholder="Affiliate URL..."
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded font-mono"
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={shareEditPlatform}
                          onChange={(e) => setShareEditPlatform(e.target.value)}
                          placeholder="Website / Partner"
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                        <input
                          type="text"
                          value={shareEditPrice}
                          onChange={(e) => setShareEditPrice(e.target.value)}
                          placeholder="Price"
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                        <input
                          type="text"
                          value={shareEditBadge}
                          onChange={(e) => setShareEditBadge(e.target.value)}
                          placeholder="Badge"
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                        <input
                          type="text"
                          value={shareEditCta}
                          onChange={(e) => setShareEditCta(e.target.value)}
                          placeholder="CTA Button"
                          className="px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={shareEditDesc}
                        onChange={(e) => setShareEditDesc(e.target.value)}
                        placeholder="Editable share caption / description..."
                        className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                      />
                      <div className="flex flex-wrap gap-1 items-center">
                        <span className="font-bold mr-1">Categories:</span>
                        <button
                          type="button"
                          onClick={() => setShareEditCategories(['all'])}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            shareEditCategories.includes('all')
                              ? 'bg-rose-900 text-white'
                              : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700'
                          }`}
                        >
                          All
                        </button>
                        {categories.slice(0, 10).map((c) => {
                          const sel =
                            !shareEditCategories.includes('all') &&
                            shareEditCategories.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setShareEditCategories((prev) => {
                                  const clean = prev.filter((id) => id !== 'all');
                                  return clean.includes(c.id)
                                    ? clean.filter((id) => id !== c.id)
                                    : [...clean, c.id];
                                });
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                sel
                                  ? 'bg-rose-900 text-white'
                                  : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700'
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await saveAffiliateLink({
                              ...aff,
                              title: shareEditTitle.trim() || aff.title,
                              shareTitle: shareEditTitle.trim(),
                              shareDescription: shareEditDesc.trim(),
                              productUrl: shareEditUrl.trim() || aff.productUrl,
                              platform: shareEditPlatform.trim() || aff.platform,
                              priceText: shareEditPrice.trim(),
                              badgeText: shareEditBadge.trim(),
                              ctaText: shareEditCta.trim() || 'View Offer',
                              targetCategories:
                                shareEditCategories.length > 0 ? shareEditCategories : ['all'],
                            });
                          }}
                          className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-1 cursor-pointer"
                        >
                          <Save className="w-3 h-3" />
                          <span>Save Edits</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const text = `${shareEditTitle}\n\n${shareEditDesc}\n\n${shareEditUrl}`;
                            try {
                              await navigator.clipboard.writeText(text);
                              showToast('Customized affiliate share package copied!');
                            } catch {
                              showToast('Copy not available');
                            }
                          }}
                          className="px-3 py-1.5 bg-stone-900 dark:bg-stone-700 text-white font-bold rounded flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Share Post</span>
                        </button>
                        <a
                          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                            shareEditUrl,
                          )}&quote=${encodeURIComponent(`${shareEditTitle} — ${shareEditDesc}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-blue-600 text-white font-bold rounded"
                        >
                          Facebook
                        </a>
                        <a
                          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                            `${shareEditTitle}\n${shareEditDesc}`,
                          )}&url=${encodeURIComponent(shareEditUrl)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-black text-white font-bold rounded"
                        >
                          X
                        </a>
                        <a
                          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                            `${shareEditTitle}\n${shareEditDesc}\n${shareEditUrl}`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-emerald-600 text-white font-bold rounded"
                        >
                          WhatsApp
                        </a>
                        <a
                          href={`https://t.me/share/url?url=${encodeURIComponent(
                            shareEditUrl,
                          )}&text=${encodeURIComponent(`${shareEditTitle}\n${shareEditDesc}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-sky-600 text-white font-bold rounded"
                        >
                          Telegram
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
