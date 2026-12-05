import {
  Bell,
  Edit3,
  Film,
  Power,
  Search,
  ToggleLeft,
  ToggleRight,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AdSlot } from '../../types/news';
import { formatNum } from '../../utils/dateAndFormat';
import { uploadMediaFromDevice } from './adminTypes';

const SPECIAL_ENTRY_SLOTS = new Set(['AD-VIDEO-INTRO', 'AD-NOTIF-1', 'AD-NOTIF-2']);

export function AdminAdsTab() {
  const {
    adSlots,
    settings,
    analytics,
    saveAdSlot,
    toggleAllAdsEnabled,
    setAllAdSlotsEnabled,
    showToast,
  } = useApp();

  const [adSearch, setAdSearch] = useState('');
  const [adFilter, setAdFilter] = useState<
    'all' | 'entry_formats' | 'banners' | 'enabled' | 'disabled'
  >('all');
  const [editingAd, setEditingAd] = useState<AdSlot | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const allAdsMasterEnabled = settings.allAdsEnabled !== false;
  const activeCount = useMemo(() => adSlots.filter((s) => s.isEnabled).length, [adSlots]);

  const filteredAds = useMemo(() => {
    const q = adSearch.trim().toLowerCase();
    return adSlots.filter((slot) => {
      if (adFilter === 'enabled' && !slot.isEnabled) return false;
      if (adFilter === 'disabled' && slot.isEnabled) return false;
      if (adFilter === 'entry_formats' && !SPECIAL_ENTRY_SLOTS.has(slot.id)) return false;
      if (adFilter === 'banners' && SPECIAL_ENTRY_SLOTS.has(slot.id)) return false;
      if (q) {
        const hit =
          slot.id.toLowerCase().includes(q) ||
          slot.name.toLowerCase().includes(q) ||
          slot.position.toLowerCase().includes(q) ||
          (slot.adText || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [adSlots, adSearch, adFilter]);

  const handleBulkToggleSlots = async (enabled: boolean) => {
    setBulkBusy(true);
    try {
      await setAllAdSlotsEnabled(enabled);
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Master Global All-Ads On / Off Control */}
      <div
        className={`rounded-xs border p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
          allAdsMasterEnabled
            ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/70'
            : 'bg-red-50/80 dark:bg-red-950/25 border-red-200 dark:border-red-900/70'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Power
              className={`w-4 h-4 ${
                allAdsMasterEnabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
              }`}
            />
            <h2 className="font-serif font-bold text-base text-stone-900 dark:text-stone-100">
              Global Website Ads Control (Master Switch)
            </h2>
          </div>
          <p className="text-[11px] text-stone-600 dark:text-stone-400">
            Status:{' '}
            <strong className={allAdsMasterEnabled ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}>
              {allAdsMasterEnabled
                ? `ALL ADS ON (${activeCount}/${adSlots.length} individual slots active)`
                : 'ALL WEBSITE ADS PAUSED (Master OFF)'}
            </strong>{' '}
            — Toggle all ads across the website at once or manage each slot individually below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => {
              void toggleAllAdsEnabled(!allAdsMasterEnabled);
            }}
            className={`px-3.5 py-2 rounded font-bold text-xs flex items-center gap-2 shadow-xs cursor-pointer transition-colors ${
              allAdsMasterEnabled
                ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                : 'bg-red-700 hover:bg-red-600 text-white'
            }`}
          >
            {allAdsMasterEnabled ? (
              <ToggleRight className="w-4 h-4" />
            ) : (
              <ToggleLeft className="w-4 h-4" />
            )}
            <span>{allAdsMasterEnabled ? 'All Ads: ON (Click to Turn Off)' : 'All Ads: OFF (Click to Turn On)'}</span>
          </button>

          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => {
              void handleBulkToggleSlots(true);
            }}
            className="px-3 py-2 rounded bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            Enable All Slots
          </button>

          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => {
              void handleBulkToggleSlots(false);
            }}
            className="px-3 py-2 rounded bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-900 dark:text-stone-100 font-bold cursor-pointer disabled:opacity-50"
          >
            Pause All Slots
          </button>
        </div>
      </div>

      {/* Edit Ad Slot Form */}
      {editingAd && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveAdSlot(editingAd);
            setEditingAd(null);
          }}
          className="bg-white dark:bg-stone-900 border-2 border-rose-800 rounded-xs p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-sm">
              Configure Ad Slot: {editingAd.id} ({editingAd.position})
            </h3>
            <button
              type="button"
              onClick={() => setEditingAd(null)}
              className="text-stone-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold block mb-1">Slot Name / Headline</label>
              <input
                type="text"
                required
                value={editingAd.name}
                onChange={(e) => setEditingAd({ ...editingAd, name: e.target.value })}
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Ad Copy / Description</label>
              <input
                type="text"
                value={editingAd.adText || ''}
                onChange={(e) => setEditingAd({ ...editingAd, adText: e.target.value })}
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Creative Image / Poster URL</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editingAd.imageUrl || ''}
                  onChange={(e) => setEditingAd({ ...editingAd, imageUrl: e.target.value })}
                  className="flex-1 px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
                <label className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingImage(true);
                      try {
                        const uploaded = await uploadMediaFromDevice(file, 'general', showToast);
                        if (uploaded) {
                          setEditingAd({ ...editingAd, imageUrl: uploaded.url });
                          showToast('Ad image uploaded');
                        }
                      } finally {
                        setUploadingImage(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">Target Click URL</label>
              <input
                type="text"
                value={editingAd.targetUrl || ''}
                onChange={(e) => setEditingAd({ ...editingAd, targetUrl: e.target.value })}
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>

            {(editingAd.adType === 'video' || editingAd.id === 'AD-VIDEO-INTRO') && (
              <div className="sm:col-span-2">
                <label className="font-bold block mb-1">
                  Video URL (MP4 / YouTube / Vimeo) or Upload Video from Device
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingAd.videoUrl || ''}
                    onChange={(e) => setEditingAd({ ...editingAd, videoUrl: e.target.value })}
                    placeholder="Paste MP4/YouTube URL or upload from device..."
                    className="flex-1 px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <label className="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                    <Film className="w-3.5 h-3.5" />
                    <span>{uploadingVideo ? 'Uploading...' : 'Upload Video'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingVideo(true);
                        try {
                          const uploaded = await uploadMediaFromDevice(file, 'general', showToast);
                          if (uploaded) {
                            setEditingAd({ ...editingAd, videoUrl: uploaded.url });
                            showToast('Video ad creative uploaded');
                          }
                        } finally {
                          setUploadingVideo(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editingAd.isEnabled}
                onChange={(e) =>
                  setEditingAd({ ...editingAd, isEnabled: e.target.checked })
                }
                className="accent-rose-800"
              />
              <span className="font-bold">Ad Slot Enabled</span>
            </label>
            <button
              type="submit"
              className="px-4 py-1.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
            >
              Save Ad Placement
            </button>
          </div>
        </form>
      )}

      {/* Individual Ad Slots List */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2" />
              <input
                type="text"
                value={adSearch}
                onChange={(e) => setAdSearch(e.target.value)}
                placeholder="Search AD slot ID, position, or copy..."
                className="w-full pl-9 pr-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <select
              value={adFilter}
              onChange={(e) => setAdFilter(e.target.value as typeof adFilter)}
              className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            >
              <option value="all">All Slots ({adSlots.length})</option>
              <option value="entry_formats">Entry Video &amp; 2 Notification Ads</option>
              <option value="banners">Banner &amp; Sticky Slots</option>
              <option value="enabled">Active Only ({activeCount})</option>
              <option value="disabled">Paused Only ({adSlots.length - activeCount})</option>
            </select>
          </div>
          <span className="font-semibold text-stone-500 tabular-nums">
            Showing {filteredAds.length} of {adSlots.length} slots
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {filteredAds.map((slot) => {
            const isVideo = slot.id === 'AD-VIDEO-INTRO' || slot.adType === 'video';
            const isNotif = slot.id.startsWith('AD-NOTIF') || slot.adType === 'notification';
            const stats = analytics.slotStats[slot.id] || { impressions: 0, clicks: 0 };
            return (
              <div
                key={slot.id}
                className={`p-2 rounded border flex items-center justify-between gap-2 ${
                  isVideo || isNotif
                    ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/15'
                    : 'border-stone-200 dark:border-stone-800'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-stone-100 dark:bg-stone-800 font-mono font-bold rounded text-[10px]">
                      {slot.id}
                    </span>
                    {isVideo && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                        <Film className="w-3 h-3" /> Video Ad
                      </span>
                    )}
                    {isNotif && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                        <Bell className="w-3 h-3" /> Notification Ad
                      </span>
                    )}
                    <span className="text-[10px] text-stone-500">
                      {slot.position}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatNum(stats.impressions || 0)} imp · {formatNum(stats.clicks || 0)} clicks
                    </span>
                  </div>
                  <p className="font-bold text-sm leading-snug wrap-break-word">{slot.name}</p>
                  <p className="text-[11px] text-stone-500 line-clamp-2">
                    {slot.adText || 'No banner copy set'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void saveAdSlot({ ...slot, isEnabled: !slot.isEnabled });
                    }}
                    className={`px-2.5 py-1 rounded font-bold cursor-pointer transition-colors ${
                      slot.isEnabled
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-stone-300 hover:bg-stone-400 text-stone-800'
                    }`}
                  >
                    {slot.isEnabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingAd(slot)}
                    className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 cursor-pointer"
                    title="Edit Ad"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
