import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/dateAndFormat';

export function AdminCommentsTab() {
  const { comments, updateCommentStatus, deleteComment } = useApp();
  const [commentFilter, setCommentFilter] = useState<'all' | 'approved' | 'pending'>('all');

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-5 space-y-4 text-xs">
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
        <h2 className="font-serif font-bold text-base">
          Reader Comments Moderation ({comments.length})
        </h2>
        <select
          value={commentFilter}
          onChange={(e) => setCommentFilter(e.target.value as typeof commentFilter)}
          className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
        >
          <option value="all">All Comments</option>
          <option value="approved">Approved</option>
          <option value="pending">On Hold / Pending</option>
        </select>
      </div>
      <div className="space-y-2.5">
        {comments
          .filter((c) => commentFilter === 'all' || (c.status || 'approved') === commentFilter)
          .map((c) => {
            const isApproved = c.status !== 'pending';
            return (
              <div
                key={c.id}
                className="p-3.5 rounded border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{c.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        isApproved
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {isApproved ? 'Approved' : 'On Hold'}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {formatDate(c.createdAt)}
                    </span>
                  </div>
                  {c.articleTitle && (
                    <p className="text-[11px] font-semibold text-rose-800 dark:text-rose-400 truncate">
                      Story: {c.articleTitle}
                    </p>
                  )}
                  <p className="text-stone-700 dark:text-stone-300">{c.content}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void updateCommentStatus(c.id, isApproved ? 'pending' : 'approved');
                    }}
                    className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                      isApproved
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-emerald-700 text-white hover:bg-emerald-600'
                    }`}
                  >
                    {isApproved ? 'Hold' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteComment(c.id);
                    }}
                    className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    title="Delete Comment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
