import React, { useState } from 'react';
import { BudgetConfig, Expense, CategoryInfo } from '../types/expense';
import { CategoryIcon } from './CategoryIcon';
import { Target, AlertTriangle, CheckCircle2, ShieldCheck, Edit3, PlusCircle, Copy, Trash2, Plus } from 'lucide-react';

interface BudgetPlannerProps {
  currentMonth: string;
  currencySymbol: string;
  expenses: Expense[];
  budgets: Record<string, BudgetConfig>;
  onSaveBudget: (month: string, config: BudgetConfig) => void;
  salary: number;
  savingsTarget: number;
  onSaveMonthlySettings: (salary: number, savingsTarget: number) => void;
  categories: CategoryInfo[];
  onCreateCategory: (name: string) => void;
  onRenameCategory: (id: string, name: string) => void;
  onDeleteCategory: (id: string) => void;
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
}) => {
  const currentConfig: BudgetConfig = budgets[currentMonth] || {
    month: currentMonth,
    totalBudget: 0,
    categoryBudgets: {},
  };

  const hasBudgetSet = Object.keys(currentConfig.categoryBudgets || {}).length > 0;
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingSetup, setIsEditingSetup] = useState(salary === 0 && savingsTarget === 0);
  
  const [inputSalary, setInputSalary] = useState(salary > 0 ? salary.toString() : '');
  const [inputTarget, setInputTarget] = useState(savingsTarget > 0 ? savingsTarget.toString() : '');

  const [catLimits, setCatLimits] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(currentConfig.categoryBudgets || {}).map(([k, v]) => [k, v.toString()])
    )
  );

  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Calculate actual spending this month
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

  const handleSaveBudgetLimits = () => {
    const parsedCatBudgets: Record<string, number> = {};
    Object.entries(catLimits).forEach(([catId, val]) => {
      const num = parseFloat(val);
      if (!isNaN(num) && num > 0) {
        parsedCatBudgets[catId] = num;
      }
    });

    onSaveBudget(currentMonth, {
      month: currentMonth,
      totalBudget: totalBudgeted,
      categoryBudgets: parsedCatBudgets,
    });
    setIsEditing(false);
  };

  const handleSaveSetup = () => {
    const sal = parseFloat(inputSalary) || 0;
    const tgt = parseFloat(inputTarget) || 0;
    onSaveMonthlySettings(sal, tgt);
    setIsEditingSetup(false);
  };

  const handleCopyPreviousMonth = () => {
    const [y, m] = currentMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevConfig = budgets[prevMonthStr];

    if (!prevConfig || !prevConfig.categoryBudgets || Object.keys(prevConfig.categoryBudgets).length === 0) {
      alert('No budget found for the previous month.');
      return;
    }

    if (window.confirm(`Copy budget limits from ${prevMonthStr} to ${currentMonth}? This will overwrite current limits.`)) {
      setCatLimits(
        Object.fromEntries(
          Object.entries(prevConfig.categoryBudgets).map(([k, v]) => [k, v.toString()])
        )
      );
      onSaveBudget(currentMonth, {
        month: currentMonth,
        totalBudget: prevConfig.totalBudget,
        categoryBudgets: prevConfig.categoryBudgets,
      });
      alert('Budgets copied successfully!');
    }
  };

  return (
    <div className="space-y-6">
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
            <span>{isEditingSetup ? 'Cancel' : 'Edit Setup'}</span>
          </button>
        </div>

        {isEditingSetup ? (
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

        {/* Category Management & Limits Editor */}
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
                  onClick={() => {
                    if (newCatName.trim()) {
                      onCreateCategory(newCatName.trim());
                      setNewCatName('');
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
                const limit = parseFloat(catLimits[cat.id] || '0');

                return (
                  <div key={cat.id} className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${cat.bgLight} ${cat.textColor}`}>
                        <CategoryIcon categoryId={cat.id} className="w-3.5 h-3.5" />
                      </div>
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
                              onClick={() => {
                                if (editingCatName.trim()) {
                                  onRenameCategory(cat.id, editingCatName.trim());
                                  setEditingCatId(null);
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
                        onChange={(e) => setCatLimits({ ...catLimits, [cat.id]: e.target.value })}
                        className="w-20 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={() => onDeleteCategory(cat.id)}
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
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${cat.bgLight} ${cat.textColor}`}>
                      <CategoryIcon categoryId={cat.id} className="w-4 h-4" />
                    </div>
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
                            <AlertTriangle className="w-3 h-3" /> Over by {currencySymbol}{(spent - budget).toLocaleString()}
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
