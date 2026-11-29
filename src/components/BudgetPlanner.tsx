import React, { useState, useEffect } from 'react';
import { BudgetConfig, Expense, CategoryInfo } from '../types/expense';
import { Target, AlertTriangle, CheckCircle2, Edit3, Copy, Trash2, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface BudgetPlannerProps {
  currentMonth: string;
  currencySymbol: string;
  expenses: Expense[];
  budgets: Record<string, BudgetConfig>;
  onSaveBudget: (month: string, config: BudgetConfig) => Promise<void>;
  salary: number;
  savingsTarget: number;
  onSaveMonthlySettings: (salary: number, savingsTarget: number) => Promise<void>;
  categories: CategoryInfo[];
  onCreateCategory: (name: string) => Promise<CategoryInfo | void>;
  onRenameCategory: (id: string, name: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  userId: string;
  onRefreshData: () => Promise<void>;
}

export const BudgetPlanner: React.FC<BudgetPlannerProps> = ({
  currentMonth,
  currencySymbol,
  expenses,
  budgets,
  onSaveBudget,
  salary,
  savingsTarget,
  onSaveMonthlySettings,
  categories,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  userId,
  onRefreshData,
}) => {
  const currentConfig: BudgetConfig = budgets[currentMonth] || {
    month: currentMonth,
    totalBudget: 0,
    categoryBudgets: {},
  };

  const [isEditing, setIsEditing] = useState(false);
  const [isEditingSetup, setIsEditingSetup] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [inputSalary, setInputSalary] = useState(salary > 0 ? salary.toString() : '');
  const [inputTarget, setInputTarget] = useState(savingsTarget > 0 ? savingsTarget.toString() : '');

  const [catLimits, setCatLimits] = useState<Record<string, string>>({});
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Reset inputs when month or loaded props change
  useEffect(() => {
    setInputSalary(salary > 0 ? salary.toString() : '');
    setInputTarget(savingsTarget > 0 ? savingsTarget.toString() : '');
    setCatLimits(
      Object.fromEntries(
        Object.entries(currentConfig.categoryBudgets || {}).map(([k, v]) => [k, v > 0 ? v.toString() : ''])
      )
    );
    setErrorMessage(null);
  }, [currentMonth, salary, savingsTarget, budgets]);

  const monthlyExpenses = expenses.filter((e) => e.date.startsWith(currentMonth));
  const totalSpent = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  const categorySpentMap: Record<string, number> = {};
  monthlyExpenses.forEach((e) => {
    if (e.categoryId) {
      categorySpentMap[e.categoryId] = (categorySpentMap[e.categoryId] || 0) + e.amount;
    }
  });

  const totalBudgeted = Object.entries(catLimits).reduce((sum, [_, val]) => {
    const num = parseFloat(val) || 0;
    return sum + num;
  }, 0);

  const availableToSpend = (parseFloat(inputSalary) || 0) - (parseFloat(inputTarget) || 0);
  const exceedsAvailable = totalBudgeted > availableToSpend && availableToSpend > 0;

  const handleSaveBudgetLimits = async () => {
    setErrorMessage(null);
    try {
      const parsedCatBudgets: Record<string, number> = {};
      Object.entries(catLimits).forEach(([catId, val]) => {
        const num = parseFloat(val);
        if (!isNaN(num) && num > 0) {
          parsedCatBudgets[catId] = num;
        }
      });

      await onSaveBudget(currentMonth, {
        month: currentMonth,
        totalBudget: totalBudgeted,
        categoryBudgets: parsedCatBudgets,
      });
      setIsEditing(false);
      await onRefreshData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save budget limits.');
    }
  };

  const handleSaveSetup = async () => {
    setErrorMessage(null);
    try {
      const sal = parseFloat(inputSalary) || 0;
      const tgt = parseFloat(inputTarget) || 0;
      await onSaveMonthlySettings(sal, tgt);
      setIsEditingSetup(false);
      await onRefreshData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save monthly setup.');
    }
  };

  const handleCopyPreviousMonth = async () => {
    setErrorMessage(null);
    try {
      const [y, m] = currentMonth.split('-').map(Number);
      const prevDate = new Date(y, m - 2, 1);
      const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

      if (!supabase) return;
      const { data, error } = await supabase
        .from('category_budgets')
        .select('*')
        .eq('user_id', userId)
        .eq('month', prevMonthStr);

      if (error) throw error;

      if (!data || data.length === 0) {
        alert(`No budget found for previous month (${prevMonthStr}).`);
        return;
      }

      if (window.confirm(`Copy budget limits from ${prevMonthStr} to ${currentMonth}? This will replace current limits.`)) {
        const fetchedBudgets: Record<string, number> = {};
        const newLimits: Record<string, string> = {};
        let totalB = 0;

        data.forEach((row: any) => {
          const val = row.budget_limit / 100;
          fetchedBudgets[row.category_id] = val;
          newLimits[row.category_id] = val.toString();
          totalB += val;
        });

        setCatLimits(newLimits);
        await onSaveBudget(currentMonth, {
          month: currentMonth,
          totalBudget: totalB,
          categoryBudgets: fetchedBudgets,
        });
        await onRefreshData();
        alert('Budgets successfully copied from previous month!');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to copy previous month budgets.');
    }
  };

  const handleLimitChange = async (catId: string, val: string) => {
    const updated = { ...catLimits, [catId]: val };
    setCatLimits(updated);

    // If cleared (empty or 0), delete/unset immediately in Supabase
    const num = parseFloat(val);
    if (!val || isNaN(num) || num <= 0) {
      setErrorMessage(null);
      try {
        const currentCatBudgets = { ...(currentConfig.categoryBudgets || {}) };
        delete currentCatBudgets[catId];
        await onSaveBudget(currentMonth, {
          month: currentMonth,
          totalBudget: Object.values(currentCatBudgets).reduce((a, b) => a + b, 0),
          categoryBudgets: currentCatBudgets,
        });
        await onRefreshData();
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to clear budget limit.');
      }
    }
  };

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="p-3 text-xs font-semibold text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Monthly Setup (Salary & Savings Target) Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Monthly Income & Savings Target</h3>
              <p className="text-xs text-slate-400">{currentMonth} Setup</p>
            </div>
          </div>
          <button
            onClick={() => setIsEditingSetup(!isEditingSetup)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{isEditingSetup ? 'Cancel' : salary === 0 && savingsTarget === 0 ? 'Set Up Now' : 'Edit Setup'}</span>
          </button>
        </div>

        {isEditingSetup || (salary === 0 && savingsTarget === 0) ? (
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500">Monthly Salary ({currencySymbol})</label>
                <input
                  type="number"
                  placeholder="e.g. 50000"
                  value={inputSalary}
                  onChange={(e) => setInputSalary(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 text-sm font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">Savings Target ({currencySymbol})</label>
                <input
                  type="number"
                  placeholder="e.g. 15000"
                  value={inputTarget}
                  onChange={(e) => setInputTarget(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 text-sm font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <button
              onClick={handleSaveSetup}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md"
            >
              Save Monthly Setup
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-xs text-slate-400">Salary</div>
              <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {currencySymbol}{salary.toLocaleString()}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-xs text-slate-400">Savings Target</div>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {currencySymbol}{savingsTarget.toLocaleString()}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-xs text-slate-400">Available to Spend</div>
              <div className="text-lg font-black text-teal-600 dark:text-teal-400 mt-0.5">
                {currencySymbol}{Math.max(0, salary - savingsTarget).toLocaleString()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Category Budget Limits Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Category Budget Planner</h3>
            <p className="text-xs text-slate-400">Set independent limits for each category</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyPreviousMonth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
              title="Copy previous month's budgets"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Previous Month</span>
            </button>

            <button
              onClick={() => setIsEditing(!isEditing)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Close Editor' : 'Edit Budgets'}</span>
            </button>
          </div>
        </div>

        {exceedsAvailable && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex items-start gap-2.5 text-amber-500 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Warning: Total category budgets exceed your available to spend (Salary minus Savings Target).</span>
          </div>
        )}

        {isEditing && (
          <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Manage Categories & Limits</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="New Category Name"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (newCatName.trim()) {
                      try {
                        await onCreateCategory(newCatName.trim());
                        setNewCatName('');
                        await onRefreshData();
                      } catch (err: any) {
                        setErrorMessage(err.message);
                      }
                    }
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto p-1">
              {categories.map((cat) => {
                const spent = categorySpentMap[cat.id] || 0;

                return (
                  <div key={cat.id} className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="min-w-0 flex-1">
                        {editingCatId === cat.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              className="w-full px-2 py-1 text-xs bg-white dark:bg-slate-900 border rounded-lg"
                            />
                            <button
                              onClick={async () => {
                                if (editingCatName.trim()) {
                                  try {
                                    await onRenameCategory(cat.id, editingCatName.trim());
                                    setEditingCatId(null);
                                    await onRefreshData();
                                  } catch (err: any) {
                                    setErrorMessage(err.message);
                                  }
                                }
                              }}
                              className="text-xs text-emerald-500 font-bold px-1"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{cat.name}</span>
                            <button
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatName(cat.name);
                              }}
                              className="text-slate-400 hover:text-slate-200 text-[10px]"
                            >
                              Rename
                            </button>
                          </div>
                        )}
                        <span className="text-[10px] text-slate-400">Spent: {currencySymbol}{spent.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        placeholder="Limit"
                        value={catLimits[cat.id] || ''}
                        onChange={(e) => handleLimitChange(cat.id, e.target.value)}
                        className="w-20 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={async () => {
                          try {
                            await onDeleteCategory(cat.id);
                            await onRefreshData();
                          } catch (err: any) {
                            setErrorMessage(err.message);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        title="Delete category (blocked if used)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleSaveBudgetLimits}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md"
            >
              Save All Budget Limits
            </button>
          </div>
        )}

        {/* Category Budget Breakdown List */}
        <div className="space-y-3 pt-2">
          {categories.map((cat) => {
            const budget = (currentConfig.categoryBudgets && currentConfig.categoryBudgets[cat.id]) || 0;
            const spent = categorySpentMap[cat.id] || 0;
            const percentage = budget > 0 ? (spent / budget) * 100 : 0;
            const isOver = budget > 0 && spent > budget;
            const isNear = budget > 0 && percentage >= 80 && !isOver;

            return (
              <div key={cat.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">{cat.name}</h4>
                      <p className="text-[11px] text-slate-400">
                        {budget > 0 ? `Limit: ${currencySymbol}${budget.toLocaleString()}` : 'No limit set'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      {currencySymbol}{spent.toLocaleString()}
                    </div>
                    {budget > 0 && (
                      <div className="text-[10px] font-semibold flex items-center justify-end gap-1">
                        {isOver ? (
                          <span className="text-rose-600 dark:text-rose-400 flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> Over budget by {currencySymbol}{(spent - budget).toLocaleString()}
                          </span>
                        ) : isNear ? (
                          <span className="text-amber-600 dark:text-amber-400">
                            {percentage.toFixed(0)}% used (Warning 80%+)
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> {currencySymbol}{(budget - spent).toLocaleString()} left
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {budget > 0 && (
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOver ? 'bg-rose-500' : isNear ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
