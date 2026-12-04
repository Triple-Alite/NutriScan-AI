import React, { useEffect, useState } from 'react';
import { Calendar, Check, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { GroceryItem } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface GroceryListPageProps {
  onNavigate: (route: AppRoute) => void;
}

const CATEGORIES = [
  'Produce & Vegetables',
  'Grains & Tubers',
  'Proteins & Fish',
  'Oils, Spices & Soup Bases',
  'Pantry & Packaged',
];

export function GroceryListPage({ onNavigate }: GroceryListPageProps) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('1 unit');
  const [newCategory, setNewCategory] = useState(CATEGORIES[0]);
  const [adding, setAdding] = useState(false);

  const loadList = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getGroceryList();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load grocery list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 text-center space-y-5">
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Smart Grocery List
          </h1>
          <p className="text-sm text-[#777B73] max-w-md mx-auto">
            Sign in to manage your shopping checklist, add ingredients from your meal plans, and
            track purchased items across sessions.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || adding) return;
    setAdding(true);
    setError(null);
    try {
      const res = await api.addGroceryItems({
        items: [
          {
            name: newName.trim(),
            quantity: newQty.trim() || '1 unit',
            category: newCategory,
          },
        ],
      });
      setItems((prev) => [...res.items, ...prev]);
      setNewName('');
      setNewQty('1 unit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add grocery item.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (item: GroceryItem) => {
    const nextChecked = !item.checked;
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, checked: nextChecked } : it))
    );
    try {
      await api.toggleGroceryItem(item.id, nextChecked);
    } catch {
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, checked: item.checked } : it))
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteGroceryItem(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove item.');
    }
  };

  const handleClearChecked = async () => {
    try {
      await api.clearCheckedGrocery();
      setItems((prev) => prev.filter((it) => !it.checked));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear completed items.');
    }
  };

  const grouped = items.reduce<Record<string, GroceryItem[]>>((acc, item) => {
    const cat = item.category || 'Pantry & Packaged';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  const remainingCount = items.filter((i) => !i.checked).length;
  const checkedCount = items.length - remainingCount;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-medium text-[#777B73]">
            Shopping Companion · <span className="font-mono tabular-nums">{remainingCount}</span>{' '}
            remaining, <span className="font-mono tabular-nums">{checkedCount}</span> purchased
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Smart Grocery List
          </h1>
          <p className="text-sm text-[#777B73]">
            Check off market staples as you shop, or import ingredient lists directly from your
            meal plans and food recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Import from Meal Planner
          </button>
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={handleClearChecked}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#7A2721] bg-[#FFFFFF] border border-[#9E3B33]/30 rounded-lg cursor-pointer"
            >
              Clear Purchased ({checkedCount})
            </button>
          )}
        </div>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleAdd}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-5 space-y-1">
          <label htmlFor="grocery-name" className="block text-xs font-medium text-[#777B73]">
            Ingredient or Item
          </label>
          <input
            id="grocery-name"
            type="text"
            required
            maxLength={120}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Ground Egusi, Ripe Plantains, Ugwu Leaves..."
            className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2 text-sm text-[#34443A]"
          />
        </div>
        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="grocery-qty" className="block text-xs font-medium text-[#777B73]">
            Quantity
          </label>
          <input
            id="grocery-qty"
            type="text"
            maxLength={60}
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            placeholder="500 g"
            className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3 py-2 text-sm text-[#34443A]"
          />
        </div>
        <div className="sm:col-span-3 space-y-1">
          <label htmlFor="grocery-cat" className="block text-xs font-medium text-[#777B73]">
            Category
          </label>
          <select
            id="grocery-cat"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3 py-2 text-sm text-[#34443A]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={adding || !newName.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg disabled:opacity-45 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-10 text-center text-sm text-[#777B73]">
          Loading grocery list...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#EAE6DC]/55 rounded-2xl border border-[#34443A]/10 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#34443A]">Your grocery list is empty</p>
          <p className="text-xs text-[#777B73] max-w-md mx-auto">
            Add items manually above or generate a complete market list directly from a daily or
            weekly meal plan.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, groupItems]) => (
            <section
              key={category}
              className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 overflow-hidden"
            >
              <div className="px-6 py-3.5 bg-[#EAE6DC]/55 border-b border-[#34443A]/10 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#34443A]">{category}</h2>
                <span className="text-xs font-mono tabular-nums text-[#777B73]">
                  {groupItems.filter((i) => !i.checked).length} / {groupItems.length}
                </span>
              </div>
              <ul className="divide-y divide-[#34443A]/10">
                {groupItems.map((item) => (
                  <li
                    key={item.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F7F6F0]/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.checked
                            ? 'bg-[#34443A] border-[#34443A] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] border-[#34443A]/30'
                        }`}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          item.checked ? 'line-through text-[#777B73]' : 'text-[#34443A] font-medium'
                        }`}
                      >
                        {item.name}
                      </span>
                    </button>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-[#777B73]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 text-[#777B73] hover:text-[#7A2721] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
