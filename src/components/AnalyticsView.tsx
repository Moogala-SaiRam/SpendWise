import React, { useState } from 'react';
import { Expense, CategoryInfo, BudgetConfig } from '../types/expense';
import { CategoryIcon } from './CategoryIcon';
import { PieChart, TrendingUp, Calendar, BarChart3, ArrowLeftRight } from 'lucide-react';

interface AnalyticsViewProps {
  expenses: Expense[];
  currentMonth: string; // YYYY-MM
  currencySymbol: string;
  categories: CategoryInfo[];
  salary: number;
  savingsTarget: number;
  budgets: Record<string, BudgetConfig>;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  expenses,
  currentMonth,
  currencySymbol,
  categories,
  salary,
  savingsTarget,
  budgets,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'trend'>('monthly');

  // Filter for the selected month
  const monthlyExpenses = expenses.filter((e) => e.date.startsWith(currentMonth));
  const totalSpent = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Group by categoryId for monthly view
  const categoryMap: Record<string, { total: number; count: number; name: string }> = {};
  monthlyExpenses.forEach((e) => {
    const catId = e.categoryId || 'other';
    const catObj = categories.find((c) => c.id === catId);
    const catName = catObj ? catObj.name : e.category || 'General';

    if (!categoryMap[catId]) {
      categoryMap[catId] = { total: 0, count: 0, name: catName };
    }
    categoryMap[catId].total += e.amount;
    categoryMap[catId].count += 1;
  });

  const categoryStats = Object.keys(categoryMap)
    .map((catId) => {
      const catInfo = categories.find((c) => c.id === catId);
      const total = categoryMap[catId].total;
      const percentage = salary > 0 ? (total / salary) * 100 : 0;
      return {
        id: catId,
        name: categoryMap[catId].name,
        color: catInfo ? catInfo.color : '#10b981',
        textColor: catInfo ? catInfo.textColor : 'text-emerald-600',
        bgLight: catInfo ? catInfo.bgLight : 'bg-emerald-500/10',
        total,
        count: categoryMap[catId].count,
        percentage,
      };
    })
    .sort((a, b) => b.total - a.total);

  const remainingSalary = Math.max(0, salary - totalSpent);
  const remainingPercentage = salary > 0 ? (remainingSalary / salary) * 100 : 0;

  // Budget vs Actual for current month
  const currentBudgetConfig = budgets[currentMonth] || { totalBudget: 0, categoryBudgets: {} };

  // 6-Month Trend Data
  const getPastSixMonths = () => {
    const result: string[] = [];
    const [y, m] = currentMonth.split('-').map(Number);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      result.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    return result;
  };

  const sixMonths = getPastSixMonths();
  const trendData = sixMonths.map((mStr) => {
    const mExps = expenses.filter((e) => e.date.startsWith(mStr));
    const spent = mExps.reduce((s, e) => s + e.amount, 0);
    const mConfig = budgets[mStr] || { totalBudget: 0 };
    return {
      month: mStr,
      spent,
      savings: Math.max(0, mConfig.totalBudget - spent),
      isInProgress: mStr === currentMonth,
    };
  });

  return (
    <div className="space-y-6">
      {/* Top Toggle Bar */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {viewMode === 'monthly' ? `Monthly Breakdown (${currentMonth})` : '6-Month Trend Analysis'}
        </div>
        <div className="flex gap-2">
          {viewMode === 'monthly' ? (
            <button
              onClick={() => setViewMode('trend')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>6-Month Trend</span>
            </button>
          ) : (
            <button
              onClick={() => setViewMode('monthly')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Monthly View</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'monthly' ? (
        <div className="space-y-6">
          {/* Salary Distribution by Category plus Remaining */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieChart className="w-4 h-4 text-emerald-600" />
                Salary Distribution by Category & Remaining
              </h3>
              <p className="text-xs text-slate-400">Total Salary: {currencySymbol}{salary.toLocaleString()}</p>
            </div>

            <div className="space-y-3.5">
              {categoryStats.map((cat) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center ${cat.bgLight} ${cat.textColor}`}>
                        <CategoryIcon categoryId={cat.id} className="w-3 h-3" />
                      </div>
                      <span>{cat.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {currencySymbol}{cat.total.toLocaleString()}
                      </span>
                      <span className="ml-1.5 text-[11px] font-semibold text-slate-400">
                        {salary > 0 ? ((cat.total / salary) * 100).toFixed(1) : '0'}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(salary > 0 ? (cat.total / salary) * 100 : 0, 100)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}

              {/* Remaining Salary Bar */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-bold text-teal-600 dark:text-teal-400">
                    <span>Unspent Salary Remaining</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-teal-600 dark:text-teal-400">
                      {currencySymbol}{remainingSalary.toLocaleString()}
                    </span>
                    <span className="ml-1.5 text-[11px] font-semibold text-slate-400">
                      {remainingPercentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-500 transition-all duration-500"
                    style={{ width: `${Math.min(remainingPercentage, 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Budget vs Actual Comparison */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-emerald-600" />
              Budget vs Actual Spending ({currentMonth})
            </h3>

            <div className="space-y-3">
              {categories.map((cat) => {
                const budgetLimit = currentBudgetConfig.categoryBudgets?.[cat.id] || 0;
                const actualSpent = categoryMap[cat.id]?.total || 0;
                const diff = budgetLimit - actualSpent;

                if (budgetLimit === 0 && actualSpent === 0) return null;

                return (
                  <div key={cat.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${cat.bgLight} ${cat.textColor}`}>
                        <CategoryIcon categoryId={cat.id} className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{cat.name}</h4>
                        <p className="text-[10px] text-slate-400">Budget: {currencySymbol}{budgetLimit.toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Actual: {currencySymbol}{actualSpent.toLocaleString()}
                      </div>
                      <div className={`text-[10px] font-bold ${diff >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {diff >= 0 ? `${currencySymbol}${diff.toLocaleString()} under` : `${currencySymbol}${Math.abs(diff).toLocaleString()} over`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* 6-Month Trend View */
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">6-Month Spending & Savings Trend</h3>
            <p className="text-xs text-slate-400">Overview ending with {currentMonth}</p>
          </div>

          <div className="space-y-3">
            {trendData.map((item) => (
              <div key={item.month} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{item.month}</span>
                    {item.isInProgress && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 font-bold uppercase">
                        In Progress
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Spent: {currencySymbol}{item.spent.toLocaleString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    Savings: {currencySymbol}{item.savings.toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
