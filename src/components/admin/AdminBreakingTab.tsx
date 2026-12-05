import { Edit3, Trash2, Zap } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatAlertRemaining, isBreakingItemLive } from '../../utils/dateAndFormat';

export function AdminBreakingTab() {
  const {
    allArticles,
    breakingNews,
    addBreakingItem,
    toggleBreakingItem,
    updateBreakingItem,
    deleteBreakingItem,
  } = useApp();

  const [newBreakingTitle, setNewBreakingTitle] = useState('');
  const [newBreakingArticleId, setNewBreakingArticleId] = useState('');
  const [editingBreakingId, setEditingBreakingId] = useState<string | null>(null);
  const [editingBreakingTitle, setEditingBreakingTitle] = useState('');

  const liveCount = breakingNews.filter((item) => isBreakingItemLive(item)).length;

  return (
    <div className="space-y-3 text-xs">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newBreakingTitle.trim()) return;
          const linked = allArticles.find((a) => a.id === newBreakingArticleId);
          await addBreakingItem(newBreakingTitle, linked?.id, linked?.slug);
          setNewBreakingTitle('');
          setNewBreakingArticleId('');
        }}
        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2"
      >
        <h2 className="font-serif font-bold text-sm flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-rose-700" />
          <span>Add New Ticker Alert (12-Hour Auto-Expire Window)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <input
            type="text"
            required
            minLength={3}
            value={newBreakingTitle}
            onChange={(e) => setNewBreakingTitle(e.target.value)}
            placeholder="Enter News Alert headline..."
            className="md:col-span-7 px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
          <select
            value={newBreakingArticleId}
            onChange={(e) => setNewBreakingArticleId(e.target.value)}
            className="md:col-span-3 px-2 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          >
            <option value="">Optional: Link to Article</option>
            {allArticles.slice(0, 20).map((a) => (
              <option key={a.id} value={a.id}>
                {a.title.slice(0, 50)}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="md:col-span-2 py-1.5 px-3 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
          >
            Add Alert
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <h3 className="font-serif font-bold text-sm">
            Ticker Queue ({liveCount} Live / {breakingNews.length} Total)
          </h3>
          <span className="text-[11px] text-stone-500">
            Alerts show in News Alerts strictly for 12 hours, then automatically expire so only fresh alerts appear.
          </span>
        </div>
        <div className="space-y-1.5">
          {breakingNews.map((item) => {
            const isLive = isBreakingItemLive(item);
            return (
            <div
              key={item.id}
              className={`p-2 rounded border flex flex-wrap items-center justify-between gap-2 ${
                isLive
                  ? 'border-stone-200 dark:border-stone-800'
                  : 'border-stone-200/60 dark:border-stone-800/60 opacity-65'
              }`}
            >
              {editingBreakingId === item.id ? (
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={editingBreakingTitle}
                    onChange={(e) => setEditingBreakingTitle(e.target.value)}
                    className="flex-1 px-2.5 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await updateBreakingItem({ ...item, title: editingBreakingTitle });
                      setEditingBreakingId(null);
                    }}
                    className="px-2.5 py-1 bg-emerald-700 text-white font-bold rounded cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBreakingId(null)}
                    className="px-2 py-1 bg-stone-200 dark:bg-stone-800 rounded cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-xs leading-snug wrap-break-word">{item.title}</p>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        isLive
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      {formatAlertRemaining(item)}
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-500">
                    Priority #{item.priority}
                    {item.articleSlug ? ` · Linked: ${item.articleSlug.slice(0, 32)}...` : ''}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void toggleBreakingItem(item.id);
                  }}
                  className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                    item.isActive
                      ? 'bg-emerald-700 text-white'
                      : 'bg-stone-300 text-stone-800'
                  }`}
                >
                  {item.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBreakingId(item.id);
                    setEditingBreakingTitle(item.title);
                  }}
                  className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 cursor-pointer"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void deleteBreakingItem(item.id);
                  }}
                  className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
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
