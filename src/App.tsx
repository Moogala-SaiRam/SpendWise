/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  getCurrentMonthString,
  getTodayDateString,
  downloadJSONBackup,
  generateGoogleSheetsClipboardText,
  downloadCSVFile,
} from './services/storage';
import {
  dbFetchCategories,
  dbCreateCategory,
  dbRenameCategory,
  dbDeleteCategory,
  dbFetchExpenses,
  dbSaveExpense,
  dbDeleteExpense,
  dbFetchMonthlySettings,
  dbSaveMonthlySettings,
  dbFetchCategoryBudgets,
  dbSaveCategoryBudgets,
} from './services/supabaseData';
import { Expense, BudgetConfig, UserSettings, CategoryInfo } from './types/expense';
import { ExpenseList } from './components/ExpenseList';
import { AnalyticsView } from './components/AnalyticsView';
import { BudgetPlanner } from './components/BudgetPlanner';
import { SheetsAndBackupView } from './components/SheetsAndBackupView';
import { ExpenseModal } from './components/ExpenseModal';
import { Sidebar } from './components/Sidebar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthScreen } from './components/AuthScreen';
import { ResetPasswordScreen } from './components/ResetPasswordScreen';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { SetupNeededScreen } from './components/SetupNeededScreen';
import { useAuth } from './hooks/useAuth';
import { missingEnvVars } from './lib/supabase';
import {
  TrendingDown,
  Calendar,
  PiggyBank,
  Plus,
  PieChart,
  Target,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  Menu,
  AlertTriangle,
} from 'lucide-react';

export default function App() {
  if (missingEnvVars.length > 0) {
    return <SetupNeededScreen missingVars={missingEnvVars} />;
  }

  const {
    session,
    user,
    loading: authLoading,
    passwordRecoveryMode,
    signUp,
    signIn,
    signOut,
    resetPasswordForEmail,
    updatePassword,
  } = useAuth();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [settings, setSettings] = useState<UserSettings>({
    currency: '₹',
    monthlyBudget: 0,
    userName: 'User',
    viewMode: 'all',
  });
  const [budgets, setBudgets] = useState<Record<string, BudgetConfig>>({});
  const [monthlySettings, setMonthlySettings] = useState<Record<string, { salary: number; savingsTarget: number }>>({});
  
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthString());
  const [activeTab, setActiveTab] = useState<'expenses' | 'analytics' | 'budgets' | 'sheets'>('expenses');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const userId = session?.user?.id;

  // Load user data from Supabase
  const loadUserData = useCallback(async () => {
    if (!userId) return;
    setLoadingData(true);
    setErrorMessage(null);
    try {
      const cats = await dbFetchCategories(userId);
      setCategories(cats);

      const catsMap = new Map<string, string>();
      cats.forEach((c) => catsMap.set(c.id, c.name));

      const exps = await dbFetchExpenses(userId, catsMap);
      setExpenses(exps);

      // Load monthly settings and budgets for current selected month
      const mSettings = await dbFetchMonthlySettings(userId, selectedMonth);
      setMonthlySettings((prev) => ({ ...prev, [selectedMonth]: mSettings }));

      const catBudgets = await dbFetchCategoryBudgets(userId, selectedMonth);
      const totalB = Object.values(catBudgets).reduce((a, b) => a + b, 0);
      setBudgets((prev) => ({
        ...prev,
        [selectedMonth]: {
          month: selectedMonth,
          totalBudget: totalB,
          categoryBudgets: catBudgets,
        },
      }));
    } catch (err: any) {
      console.error('Failed to load user data from Supabase:', err);
      setErrorMessage(err.message || 'Failed to load data from Supabase.');
    } finally {
      setLoadingData(false);
    }
  }, [userId, selectedMonth]);

  useEffect(() => {
    if (userId) {
      loadUserData();
    }
  }, [userId, selectedMonth, loadUserData]);

  // Expense Handlers
  const handleSaveExpense = async (
    data: Omit<Expense, 'id' | 'createdAt'> & { categoryId: string },
    existingId?: string
  ) => {
    if (!userId) return;
    try {
      const saved = await dbSaveExpense(userId, data, existingId);
      // Refresh
      await loadUserData();
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'Failed to save expense.');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!userId) return;
    if (!window.confirm('Are you sure you want to delete this expense?')) return;
    try {
      await dbDeleteExpense(userId, id);
      await loadUserData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense.');
    }
  };

  // Category Handlers
  const handleCreateCategory = async (name: string) => {
    if (!userId) return;
    try {
      await dbCreateCategory(userId, name);
      await loadUserData();
    } catch (err: any) {
      alert(err.message || 'Failed to create category.');
    }
  };

  const handleRenameCategory = async (categoryId: string, newName: string) => {
    if (!userId) return;
    try {
      await dbRenameCategory(userId, categoryId, newName);
      await loadUserData();
    } catch (err: any) {
      alert(err.message || 'Failed to rename category.');
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!userId) return;
    try {
      await dbDeleteCategory(userId, categoryId);
      await loadUserData();
    } catch (err: any) {
      alert(err.message || 'Cannot delete category (may have expenses linked).');
    }
  };

  // Monthly Settings (Salary & Target)
  const currentMonthSettings = monthlySettings[selectedMonth] || { salary: 0, savingsTarget: 0 };
  const handleSaveMonthlySettings = async (salary: number, savingsTarget: number) => {
    if (!userId) return;
    try {
      await dbSaveMonthlySettings(userId, selectedMonth, salary, savingsTarget);
      setMonthlySettings((prev) => ({ ...prev, [selectedMonth]: { salary, savingsTarget } }));
    } catch (err: any) {
      alert(err.message || 'Failed to save monthly settings.');
    }
  };

  // Budget Handlers
  const handleSaveBudget = async (month: string, config: BudgetConfig) => {
    if (!userId) return;
    try {
      await dbSaveCategoryBudgets(userId, month, config.categoryBudgets);
      setBudgets((prev) => ({ ...prev, [month]: config }));
    } catch (err: any) {
      alert(err.message || 'Failed to save budgets.');
    }
  };

  const handleCurrencyChange = (newCurrency: string) => {
    setSettings((prev) => ({ ...prev, currency: newCurrency }));
  };

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const newMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(newMonth);
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    const newMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(newMonth);
  };

  const formatMonthTitle = (monthStr: string) => {
    const [year, month] = monthStr.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <p className="text-sm">Loading SpendWise...</p>
        </div>
      </div>
    );
  }

  if (passwordRecoveryMode) {
    return <ResetPasswordScreen onUpdatePassword={updatePassword} />;
  }

  if (!session) {
    return <AuthScreen onSignIn={signIn} onSignUp={signUp} onResetPassword={resetPasswordForEmail} />;
  }

  // Calculations
  const todayStr = getTodayDateString();
  const currentMonthExpenses = expenses.filter((e) => e.date.startsWith(selectedMonth));
  const todayExpenses = expenses.filter((e) => e.date === todayStr);

  const totalSpentThisMonth = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalSpentToday = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const monthBudgetConfig = budgets[selectedMonth] || {
    month: selectedMonth,
    totalBudget: 0,
    categoryBudgets: {},
  };
  const totalBudgeted = Object.values(monthBudgetConfig.categoryBudgets).reduce((a, b) => a + b, 0);

  const salary = currentMonthSettings.salary;
  const savingsTarget = currentMonthSettings.savingsTarget;
  const availableToSpend = salary - savingsTarget;
  const notYetBudgeted = availableToSpend - totalBudgeted;
  const salaryRemaining = salary - totalSpentThisMonth;
  const leftToSpendMeetingTarget = salary - savingsTarget - totalSpentThisMonth;
  const isShortfall = totalSpentThisMonth > salary;
  const shortfallAmount = totalSpentThisMonth - salary;

  return (
    <div className="min-h-screen bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans antialiased selection:bg-emerald-500 selection:text-white">
      <OfflineIndicator />

      {/* Side Panel */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenAddModal={() => {
          setEditingExpense(null);
          setIsModalOpen(true);
        }}
        expensesCount={currentMonthExpenses.length}
        currencySymbol={settings.currency}
        totalBudget={totalBudgeted}
        totalSpentThisMonth={totalSpentThisMonth}
        selectedMonth={formatMonthTitle(selectedMonth)}
        settings={settings}
        onCurrencyChange={handleCurrencyChange}
        userEmail={user?.email}
        onChangePasswordClick={() => setIsChangePasswordOpen(true)}
        onSignOut={signOut}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-10">
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="md:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Open Menu"
              >
                <Menu className="w-6 h-6" />
              </button>

              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                  {activeTab === 'expenses' && 'Daily Expenses'}
                  {activeTab === 'analytics' && 'Analytics & Spending Trends'}
                  {activeTab === 'budgets' && 'Monthly Budget Planner'}
                  {activeTab === 'sheets' && 'Google Sheets & Backup'}
                </h2>
                <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
                  {formatMonthTitle(selectedMonth)} • {currentMonthExpenses.length} transactions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Today:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {settings.currency}{totalSpentToday.toLocaleString()}
                </span>
              </div>

              <button
                onClick={() => {
                  setEditingExpense(null);
                  setIsModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 active:scale-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Log Expense</span>
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-5 pb-8 space-y-6 flex-1">
          {errorMessage && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-red-400 text-sm flex items-center space-x-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Month Selector Bar */}
          <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Previous Month"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {formatMonthTitle(selectedMonth)}
              </span>
              {selectedMonth !== getCurrentMonthString() && (
                <button
                  onClick={() => setSelectedMonth(getCurrentMonthString())}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg ml-1 hover:underline"
                >
                  Go to Current
                </button>
              )}
            </div>

            <button
              onClick={handleNextMonth}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Next Month"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Dashboard Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-600/20 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-emerald-100 text-xs font-semibold uppercase tracking-wider">
                  <span>Month Spent</span>
                  <TrendingDown className="w-4 h-4 text-emerald-200" />
                </div>
                <div className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
                  {settings.currency}{totalSpentThisMonth.toLocaleString()}
                </div>
              </div>
              <div className="mt-3 text-[11px] text-emerald-100 font-medium flex justify-between">
                <span>Salary: {settings.currency}{salary.toLocaleString()}</span>
                <span>Target: {settings.currency}{savingsTarget.toLocaleString()}</span>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Salary Remaining</span>
                  <PiggyBank className="w-4 h-4 text-teal-500" />
                </div>
                <div className={`mt-2 text-2xl sm:text-3xl font-black ${salaryRemaining >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'}`}>
                  {salaryRemaining < 0 && '-'}{settings.currency}{Math.abs(salaryRemaining).toLocaleString()}
                </div>
              </div>
              <div className="mt-3 text-[11px] text-slate-400 font-medium">
                {isShortfall ? <span className="text-rose-500 font-bold">Shortfall: {settings.currency}{shortfallAmount.toLocaleString()}</span> : `Left to meet target: ${settings.currency}${leftToSpendMeetingTarget.toLocaleString()}`}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Not Yet Budgeted</span>
                  <Target className="w-4 h-4 text-indigo-500" />
                </div>
                <div className={`mt-2 text-2xl sm:text-3xl font-black ${notYetBudgeted >= 0 ? 'text-slate-900 dark:text-white' : 'text-amber-500'}`}>
                  {settings.currency}{notYetBudgeted.toLocaleString()}
                </div>
              </div>
              <div className="mt-3 text-[11px] text-slate-400 font-medium flex justify-between">
                <span>Total Budgeted: {settings.currency}{totalBudgeted.toLocaleString()}</span>
                <button onClick={() => setActiveTab('budgets')} className="text-emerald-600 font-bold hover:underline">
                  Configure
                </button>
              </div>
            </div>
          </div>

          {activeTab === 'expenses' && (
            <ExpenseList
              expenses={currentMonthExpenses}
              categories={categories}
              currentMonth={selectedMonth}
              currencySymbol={settings.currency}
              onEditExpense={(item) => {
                setEditingExpense(item);
                setIsModalOpen(true);
              }}
              onDeleteExpense={handleDeleteExpense}
              onOpenAddModal={() => {
                setEditingExpense(null);
                setIsModalOpen(true);
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              expenses={expenses}
              currentMonth={selectedMonth}
              currencySymbol={settings.currency}
              categories={categories}
              salary={salary}
              savingsTarget={savingsTarget}
              budgets={budgets}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetPlanner
              currentMonth={selectedMonth}
              currencySymbol={settings.currency}
              expenses={expenses}
              budgets={budgets}
              onSaveBudget={handleSaveBudget}
              salary={salary}
              savingsTarget={savingsTarget}
              onSaveMonthlySettings={handleSaveMonthlySettings}
              categories={categories}
              onCreateCategory={handleCreateCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
            />
          )}

          {activeTab === 'sheets' && (
            <SheetsAndBackupView
              expenses={expenses}
              settings={settings}
              budgets={budgets}
              currencySymbol={settings.currency}
              userId={userId || ''}
              onRefreshData={loadUserData}
            />
          )}
        </main>

        <button
          onClick={() => {
            setEditingExpense(null);
            setIsModalOpen(true);
          }}
          className="md:hidden fixed bottom-20 right-5 z-40 w-14 h-14 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-xl shadow-emerald-600/30 active:scale-90 transition"
          title="Add Expense"
        >
          <Plus className="w-7 h-7" />
        </button>

        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-around">
          <button
            onClick={() => setActiveTab('expenses')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              activeTab === 'expenses'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span>Expenses</span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              activeTab === 'analytics'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span>Analytics</span>
          </button>

          <button
            onClick={() => setActiveTab('budgets')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              activeTab === 'budgets'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
          >
            <Target className="w-5 h-5" />
            <span>Budgets</span>
          </button>

          <button
            onClick={() => setActiveTab('sheets')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
              activeTab === 'sheets'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" />
            <span>Sheets</span>
          </button>
        </nav>
      </div>

      <ExpenseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
        initialExpense={editingExpense}
        currencySymbol={settings.currency}
        categories={categories}
        onCreateCategory={handleCreateCategory}
      />

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
}
