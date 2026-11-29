import React, { useState } from 'react';
import { Expense, UserSettings, BudgetConfig } from '../types/expense';
import {
  downloadCSVFile,
  getTodayDateString,
} from '../services/storage';
import {
  FileSpreadsheet,
  Download,
  Database,
} from 'lucide-react';

interface SheetsExportViewProps {
  expenses: Expense[];
  settings: UserSettings;
  budgets: Record<string, BudgetConfig>;
  currencySymbol: string;
}

export const SheetsExportView: React.FC<SheetsExportViewProps> = ({
  expenses,
  currencySymbol,
}) => {
  const [exportScope, setExportScope] = useState<'selected' | 'all'>('selected');
  const [selectedExportMonth, setSelectedExportMonth] = useState<string>(getTodayDateString().slice(0, 7));

  const filteredExpenses = exportScope === 'selected'
    ? expenses.filter(e => e.date.startsWith(selectedExportMonth))
    : expenses;

  const handleDownloadCSV = () => {
    downloadCSVFile(filteredExpenses, currencySymbol, `spendwise-expenses-${exportScope === 'selected' ? selectedExportMonth : 'all'}.csv`);
  };

  return (
    <div className="space-y-6">
      {/* Cloud Database Banner */}
      <div className="p-6 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-slate-800 dark:text-slate-200">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
            <Database className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
              Supabase Cloud Database & CSV Export
            </h3>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
              Export your transactions to CSV with automatic formula-injection protection.
            </p>
          </div>
        </div>
      </div>

      {/* CSV Export Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                CSV Spreadsheet Export
              </h3>
              <p className="text-xs text-slate-400">
                Choose scope (selected month or all months) with formula injection protection
              </p>
            </div>
          </div>
        </div>

        {/* Scope Selector */}
        <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Export Scope:</span>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="radio"
              name="exportScope"
              checked={exportScope === 'selected'}
              onChange={() => setExportScope('selected')}
              className="text-emerald-600 focus:ring-emerald-500"
            />
            <span>Selected Month</span>
          </label>
          {exportScope === 'selected' && (
            <input
              type="month"
              value={selectedExportMonth}
              onChange={(e) => setSelectedExportMonth(e.target.value)}
              className="px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
            />
          )}
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer ml-3">
            <input
              type="radio"
              name="exportScope"
              checked={exportScope === 'all'}
              onChange={() => setExportScope('all')}
              className="text-emerald-600 focus:ring-emerald-500"
            />
            <span>All Months</span>
          </label>
        </div>

        <div className="pt-1">
          <button
            onClick={handleDownloadCSV}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download .CSV Spreadsheet ({filteredExpenses.length} records)</span>
          </button>
        </div>

        <div className="pt-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center justify-between">
            <span>Export Preview ({filteredExpenses.length} records)</span>
          </div>
          <div className="overflow-x-auto max-h-48 border border-slate-200 dark:border-slate-800 rounded-2xl">
            {filteredExpenses.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No matching transactions for export.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Title</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                    <th className="py-2 px-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
                  {filteredExpenses.slice(0, 5).map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2 px-3 font-mono text-[11px]">{e.date}</td>
                      <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{e.title}</td>
                      <td className="py-2 px-3 capitalize">{e.category}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {currencySymbol}{e.amount.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 uppercase text-[10px]">{e.paymentMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
