import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Plus, Trash2, Save } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT } from '../utils/formatters';
import { PageBanner, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

const UNITS = ['kg', 'gram', 'litre', 'ml', 'pieces', 'pack', 'dozen', 'bottle'];

export default function RecipesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [foods, setFoods] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [selectedFoodId, setSelectedFoodId] = useState('');
  const [recipeLines, setRecipeLines] = useState([]);
  const [packagingCost, setPackagingCost] = useState(0);
  const [overheadCost, setOverheadCost] = useState(0);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const selectFood = useCallback((food) => {
    setSelectedFoodId(food._id);
    setPackagingCost(food.packagingCost || 0);
    setOverheadCost(food.overheadCost || 0);
    setRecipeLines(
      (food.recipe || []).map((r) => ({
        ingredientId: r.ingredientId?._id || r.ingredientId,
        quantity: r.quantity,
        unit: r.unit,
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [foodRes, ingRes] = await Promise.all([
        api.get('/menu/items'),
        api.get('/inventory/ingredients'),
      ]);
      const itemList = foodRes.items || [];
      setFoods(itemList);
      setIngredients(ingRes.items || []);
      if (itemList.length > 0 && !selectedFoodId) {
        selectFood(itemList[0]);
      } else if (selectedFoodId) {
        const refreshed = itemList.find((f) => f._id === selectedFoodId);
        if (refreshed) selectFood(refreshed);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [selectedFoodId, selectFood]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const selectedFood = foods.find((f) => f._id === selectedFoodId);

  const handleSaveRecipe = async () => {
    if (!selectedFood) return;
    try {
      const cleanLines = recipeLines.filter((r) => r.ingredientId && Number(r.quantity) > 0);
      await api.put(`/menu/items/${selectedFood._id}/recipe`, {
        recipe: cleanLines,
        packagingCost: Number(packagingCost) || 0,
        overheadCost: Number(overheadCost) || 0,
      });
      setNotice({ type: 'success', text: `Recipe and food cost updated for ${selectedFood.name}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const cardClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-5 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <PageBanner
        icon={BookOpen}
        title="Recipes & Food Cost Management"
        description="Link menu items to inventory ingredients to calculate real production costs, gross margins, and enable automatic stock deduction."
        theme={theme}
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Menu Items List */}
        <div className={`rounded-xl border p-4 shadow-xs lg:col-span-4 ${cardClass}`}>
          <h2 className="text-sm font-bold mb-3">Select Menu Item</h2>
          <div className="max-h-[540px] overflow-y-auto space-y-2 pr-1">
            {foods.map((food) => {
              const active = food._id === selectedFoodId;
              return (
                <button
                  key={food._id}
                  type="button"
                  onClick={() => selectFood(food)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                    active ? 'shadow-xs' : 'border-stone-200'
                  }`}
                  style={
                    active
                      ? { borderColor: theme.primary, backgroundColor: isDark ? '#1B2138' : theme.panelBg }
                      : undefined
                  }
                >
                  <div>
                    <p className="font-semibold">{food.name}</p>
                    <p className="text-[11px] opacity-70">
                      {(food.recipe || []).length} ingredient(s) • Price: {formatBDT(food.discountedPrice)}
                    </p>
                  </div>
                  <StatusBadge
                    label={`${food.foodCostPercentage || 0}% cost`}
                    tone={(food.foodCostPercentage || 0) > 45 ? 'red' : 'green'}
                    isDark={isDark}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Recipe Editor & Cost Breakdown */}
        <div className={`rounded-xl border p-5 shadow-xs lg:col-span-8 space-y-5 ${cardClass}`}>
          {!selectedFood ? (
            <p className="py-12 text-center text-xs opacity-60">Select a food item to manage its recipe.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold">{selectedFood.name} — Recipe & Costing</h2>
                  <p className="text-xs opacity-70">{selectedFood.categoryName}</p>
                </div>
                {hasPermission('recipes:manage') && (
                  <button
                    type="button"
                    onClick={handleSaveRecipe}
                    className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: theme.primary }}
                  >
                    <Save className="h-4 w-4" /> Save Recipe & Recalculate
                  </button>
                )}
              </div>

              {/* Cost Metrics KPI Row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="opacity-70">Ingredient Cost</p>
                  <p className="mt-1 text-base font-bold">{formatBDT(selectedFood.ingredientCost || 0)}</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="opacity-70">Production Cost</p>
                  <p className="mt-1 text-base font-bold">{formatBDT(selectedFood.productionCost || 0)}</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="opacity-70">Selling Price</p>
                  <p className="mt-1 text-base font-bold">{formatBDT(selectedFood.discountedPrice || 0)}</p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="opacity-70">Gross Profit</p>
                  <p className="mt-1 text-base font-bold text-emerald-600">
                    {formatBDT(selectedFood.grossProfitPerItem || 0)}
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 p-3">
                  <p className="opacity-70">Food Cost %</p>
                  <p className="mt-1 text-base font-bold" style={{ color: theme.primary }}>
                    {selectedFood.foodCostPercentage || 0}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Packaging Cost (BDT)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={packagingCost}
                    onChange={(e) => setPackagingCost(e.target.value)}
                    className="w-full rounded border border-stone-300 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kitchen Overhead Cost (BDT)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={overheadCost}
                    onChange={(e) => setOverheadCost(e.target.value)}
                    className="w-full rounded border border-stone-300 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider">Recipe Ingredients (Per 1 Serving)</h3>
                  {hasPermission('recipes:manage') && (
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeLines((prev) => [
                          ...prev,
                          { ingredientId: ingredients[0]?._id || '', quantity: 100, unit: 'gram' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                      style={{ color: theme.primary }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Ingredient
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {recipeLines.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-stone-300 py-6 text-center text-xs opacity-60">
                      No ingredients mapped yet. Add ingredients so selling this dish deducts stock automatically.
                    </p>
                  ) : (
                    recipeLines.map((line, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                        <select
                          value={line.ingredientId}
                          onChange={(e) => {
                            const next = [...recipeLines];
                            next[idx].ingredientId = e.target.value;
                            setRecipeLines(next);
                          }}
                          className="col-span-6 rounded border border-stone-300 bg-transparent px-2.5 py-2"
                        >
                          <option value="">Select ingredient...</option>
                          {ingredients.map((ing) => (
                            <option key={ing._id} value={ing._id}>
                              {ing.name} ({formatBDT(ing.purchasePrice)}/{ing.unit})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          value={line.quantity}
                          onChange={(e) => {
                            const next = [...recipeLines];
                            next[idx].quantity = Number(e.target.value);
                            setRecipeLines(next);
                          }}
                          className="col-span-3 rounded border border-stone-300 bg-transparent px-2.5 py-2"
                        />
                        <select
                          value={line.unit}
                          onChange={(e) => {
                            const next = [...recipeLines];
                            next[idx].unit = e.target.value;
                            setRecipeLines(next);
                          }}
                          className="col-span-2 rounded border border-stone-300 bg-transparent px-2 py-2"
                        >
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                        <button
                          type="button"
                          onClick={() => setRecipeLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 flex justify-center text-red-500 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
