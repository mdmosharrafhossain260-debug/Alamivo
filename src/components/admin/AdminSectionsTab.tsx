import { ArrowDown, ArrowUp, Edit3, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { HomepageSection } from '../../types/news';

export function AdminSectionsTab() {
  const { homepageSections, categories, saveHomepageSection } = useApp();
  const [editingSection, setEditingSection] = useState<HomepageSection | null>(null);

  const handleMoveSection = async (index: number, direction: -1 | 1) => {
    const sorted = [...homepageSections].sort((a, b) => a.order - b.order);
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const current = sorted[index];
    const swap = sorted[targetIdx];
    await saveHomepageSection({ ...current, order: swap.order });
    await saveHomepageSection({ ...swap, order: current.order });
  };

  return (
    <div className="space-y-2.5 text-xs">
      {editingSection && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveHomepageSection(editingSection);
            setEditingSection(null);
          }}
          className="bg-white dark:bg-stone-900 border-2 border-rose-800 rounded-xs p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-sm">
              Edit Section: {editingSection.id}
            </h3>
            <button
              type="button"
              onClick={() => setEditingSection(null)}
              className="text-stone-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="font-bold block mb-1">Section Title</label>
              <input
                type="text"
                required
                value={editingSection.title}
                onChange={(e) =>
                  setEditingSection({ ...editingSection, title: e.target.value })
                }
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Layout Type</label>
              <select
                value={editingSection.type}
                onChange={(e) =>
                  setEditingSection({
                    ...editingSection,
                    type: e.target.value as HomepageSection['type'],
                  })
                }
                className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              >
                <option value="hero">Hero Lead</option>
                <option value="category_grid">Category Grid</option>
                <option value="category_split">Category Split</option>
                <option value="two_column_cards">Two-Column Cards</option>
                <option value="trending">Trending Strip</option>
                <option value="opinion">Opinion Columns</option>
                <option value="photo_gallery">Photo Gallery</option>
                <option value="video">Video Showcase</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Category</label>
              <select
                value={editingSection.categoryId || ''}
                onChange={(e) =>
                  setEditingSection({
                    ...editingSection,
                    categoryId: e.target.value || undefined,
                  })
                }
                className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              >
                <option value="">All / Latest</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Post Count</label>
              <input
                type="number"
                min={1}
                max={12}
                value={editingSection.postCount || 4}
                onChange={(e) =>
                  setEditingSection({
                    ...editingSection,
                    postCount: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingSection.isEnabled}
                  onChange={(e) =>
                    setEditingSection({ ...editingSection, isEnabled: e.target.checked })
                  }
                  className="accent-rose-800"
                />
                <span className="font-semibold">Section Enabled</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingSection.adEnabled)}
                  onChange={(e) =>
                    setEditingSection({ ...editingSection, adEnabled: e.target.checked })
                  }
                  className="accent-rose-800"
                />
                <span className="font-semibold">Show Banner Ad Below</span>
              </label>
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 bg-rose-900 text-white font-bold rounded cursor-pointer"
            >
              Save Section
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-1.5">
        <h2 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          Homepage Sections Order &amp; Layout ({homepageSections.length})
        </h2>
        {homepageSections.map((sec, idx) => (
          <div
            key={sec.id}
            className="p-2 rounded border border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-7 text-center font-mono font-bold text-stone-400">
                #{sec.order}
              </span>
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{sec.title}</p>
                <p className="text-[11px] text-stone-500">
                  Type: {sec.type} · Posts: {sec.postCount || 4}
                  {sec.adSlotId ? ` · Ad: ${sec.adSlotId}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => {
                  void handleMoveSection(idx, -1);
                }}
                className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 disabled:opacity-40 cursor-pointer"
                title="Move Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === homepageSections.length - 1}
                onClick={() => {
                  void handleMoveSection(idx, 1);
                }}
                className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 disabled:opacity-40 cursor-pointer"
                title="Move Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void saveHomepageSection({ ...sec, isEnabled: !sec.isEnabled });
                }}
                className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                  sec.isEnabled
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-300 text-stone-800'
                }`}
              >
                {sec.isEnabled ? 'Active' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => setEditingSection(sec)}
                className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 cursor-pointer"
                title="Configure"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
