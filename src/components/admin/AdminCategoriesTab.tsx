import { Edit3, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Category } from '../../types/news';
import { formatNum } from '../../utils/dateAndFormat';

export function AdminCategoriesTab() {
  const { categories, saveCategory, deleteCategory } = useApp();

  const [catFormId, setCatFormId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catColor, setCatColor] = useState('#881337');
  const [catOrder, setCatOrder] = useState(categories.length + 1);
  const [catDesc, setCatDesc] = useState('');
  const [catActive, setCatActive] = useState(true);

  const handleSaveCategoryForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const slugVal =
      catSlug.trim() ||
      catName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const cat: Category = {
      id: catFormId || slugVal || `cat-${Date.now()}`,
      name: catName.trim(),
      slug: slugVal || `cat-${Date.now()}`,
      color: catColor,
      order: Number(catOrder || categories.length + 1),
      isActive: catActive,
      description: catDesc.trim() || undefined,
    };
    await saveCategory(cat);
    setCatFormId(null);
    setCatName('');
    setCatSlug('');
    setCatDesc('');
    setCatOrder(categories.length + 2);
    setCatActive(true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
      <form
        onSubmit={handleSaveCategoryForm}
        className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2 h-fit"
      >
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="font-serif font-bold text-sm">
            {catFormId ? 'Edit Category' : 'Add Category'}
          </h2>
          {catFormId && (
            <button
              type="button"
              onClick={() => {
                setCatFormId(null);
                setCatName('');
                setCatSlug('');
                setCatDesc('');
              }}
              className="text-rose-800 font-bold cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
        <div>
          <label className="font-bold block mb-1">Category Name *</label>
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="e.g. Climate & Science"
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Slug</label>
          <input
            type="text"
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            placeholder="climate-science"
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="font-bold block mb-1">Accent Color</label>
            <input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              className="w-full h-9 rounded border border-stone-300 dark:border-stone-700 cursor-pointer"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Menu Order</label>
            <input
              type="number"
              min={1}
              value={catOrder}
              onChange={(e) => setCatOrder(Number(e.target.value))}
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
        </div>
        <div>
          <label className="font-bold block mb-1">Description</label>
          <textarea
            rows={2}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            className="w-full p-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={catActive}
            onChange={(e) => setCatActive(e.target.checked)}
            className="accent-rose-800"
          />
          <span className="font-semibold">Show in Navigation Bar</span>
        </label>
        <button
          type="submit"
          className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer"
        >
          {catFormId ? 'Update Category' : 'Save Category'}
        </button>
      </form>

      <div className="lg:col-span-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          All Portal Categories ({categories.length})
        </h3>
        <div className="divide-y divide-stone-200 dark:divide-stone-800">
          {categories.map((cat) => (
            <div key={cat.id} className="py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 text-center font-mono text-stone-400">#{cat.order}</span>
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color || '#881337' }}
                />
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{cat.name}</p>
                  <p className="text-[11px] text-stone-500">
                    /{cat.slug} · {formatNum(cat.postCount || 0)} posts
                    {cat.subCategories?.length
                      ? ` · ${cat.subCategories.length} subtopics`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void saveCategory({ ...cat, isActive: !cat.isActive });
                  }}
                  className={`px-2 py-1 rounded font-bold cursor-pointer ${
                    cat.isActive
                      ? 'bg-emerald-700 text-white'
                      : 'bg-stone-300 text-stone-800'
                  }`}
                >
                  {cat.isActive ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCatFormId(cat.id);
                    setCatName(cat.name);
                    setCatSlug(cat.slug);
                    setCatColor(cat.color || '#881337');
                    setCatOrder(cat.order);
                    setCatDesc(cat.description || '');
                    setCatActive(cat.isActive);
                  }}
                  className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 cursor-pointer"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void deleteCategory(cat.id);
                  }}
                  className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
