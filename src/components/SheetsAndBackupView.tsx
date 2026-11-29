import React, { useState, useRef } from 'react';
import { Expense, UserSettings, BudgetConfig } from '../types/expense';
import {
  downloadCSVFile,
  downloadJSONBackup,
  generateGoogleSheetsClipboardText,
  getTodayDateString,
  loadCustomCategories,
} from '../services/storage';
import { dbSaveExpense, dbCreateCategory } from '../services/supabaseData';
import {
  FileSpreadsheet,
  Copy,
  Download,
  Upload,
  Check,
  ShieldCheck,
  Database,
  Sparkles,
  HardDrive,
  AlertCircle,
} from 'lucide-react';

interface SheetsAndBackupViewProps {
  expenses: Expense[];
  settings: UserSettings;
  budgets: Record<string, BudgetConfig>;
  currencySymbol: string;
  userId: string;
  onRefreshData: () => void;
}

export const SheetsAndBackupView: React.FC<SheetsAndBackupViewProps> = ({
  expenses,
  settings,
  budgets,
  currencySymbol,
  userId,
  onRefreshData,
}) => {
  const [copied, setCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<any[] | null>(null);
  const [previewSource, setPreviewSource] = useState<'json' | 'local' | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopyForGoogleSheets = async () => {
    try {
      const text = generateGoogleSheetsClipboardText(expenses, currencySymbol);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadCSV = () => {
    downloadCSVFile(expenses, currencySymbol, `spendwise-expenses-${getTodayDateString()}.csv`);
  };

  const handleDownloadBackup = () => {
    downloadJSONBackup(expenses, settings, budgets, loadCustomCategories());
  };

  // Preview JSON File
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        const expList = Array.isArray(parsed.expenses) ? parsed.expenses : Array.isArray(parsed) ? parsed : [];
        setPreviewData(expList);
        setPreviewSource('json');
        setImportStatus(`Previewing ${expList.length} records from backup file.`);
      } catch {
        setImportStatus('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Preview LocalStorage
  const handlePreviewLocalStorage = () => {
    try {
      const raw = localStorage.getItem('spendwise_expenses_v2');
      if (!raw) {
        setImportStatus('No existing localStorage expenses found.');
        return;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setImportStatus('LocalStorage is empty.');
        return;
      }
      setPreviewData(parsed);
      setPreviewSource('local');
      setImportStatus(`Previewing ${parsed.length} records from localStorage.`);
    } catch (err: any) {
      setImportStatus('Failed to read localStorage: ' + err.message);
    }
  };

  // Confirm Import into Supabase (No overwrite, duplicate prevention, rupees to paise once)
  const handleConfirmImport = async () => {
    if (!previewData || previewData.length === 0) return;
    setImporting(true);
    try {
      let importedCount = 0;
      let duplicateCount = 0;

      // Existing expense titles + dates for duplicate detection
      const existingSignatures = new Set(expenses.map((e) => `${e.date}_${e.title}_${e.amount}`));

      for (const exp of previewData) {
        if (exp && exp.title && typeof exp.amount === 'number' && exp.date) {
          const sig = `${exp.date}_${exp.title}_${exp.amount}`;
          if (existingSignatures.has(sig)) {
            duplicateCount++;
            continue;
          }

          // Ensure category exists or create it
          let categoryId = exp.categoryId || '';
          if (!categoryId && exp.category) {
            try {
              const newCat = await dbCreateCategory(userId, exp.category);
              categoryId = newCat.id;
            } catch {
              // fallback to general or first available
            }
          }

          await dbSaveExpense(userId, {
            title: exp.title,
            amount: exp.amount, // amount in rupees; dbSaveExpense multiplies by 100 once for paise
            category: exp.category || 'General',
            categoryId: categoryId || expenses[0]?.categoryId || '',
            date: exp.date,
            paymentMethod: exp.paymentMethod || 'upi',
            notes: exp.notes,
          });
          existingSignatures.add(sig);
          importedCount++;
        }
      }

      setImportStatus(
        `Import complete! Imported: ${importedCount}, Skipped duplicates: ${duplicateCount}, Total in preview: ${previewData.length}. LocalStorage was NOT modified.`
      );
      setPreviewData(null);
      setPreviewSource(null);
      onRefreshData();
    } catch (err: any) {
      setImportStatus('Import failed: ' + (err.message || ''));
    } finally {
      setImporting(false);
    }
  };

  const previewTotalAmount = previewData ? previewData.reduce((s, e) => s + (e.amount || 0), 0) : 0;

  return (
    <div className="space-y-6">
      {/* Cloud Database Banner */}
      <div className="p-6 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-slate-800 dark:text-slate-200">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
            <Database className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
              Supabase Cloud Database & Secure Migration
            </h3>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
              Import existing local data or JSON backups into your Supabase account. LocalStorage is kept strictly read-only and is never modified or deleted.
            </p>
          </div>
        </div>
      </div>

      {/* Google Sheets Integration Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Google Sheets & Excel Integration
              </h3>
              <p className="text-xs text-slate-400">
                Formula-injection protected exports for Google Sheets
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            onClick={handleCopyForGoogleSheets}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-sm active:scale-98"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied to Clipboard!' : 'Copy for Google Sheets (1-Click)'}</span>
          </button>

          <button
            onClick={handleDownloadCSV}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs transition active:scale-98"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Download .CSV Spreadsheet</span>
          </button>
        </div>
      </div>

      {/* Migration & Import Wizard Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              One-Time Data Import into Supabase
            </h3>
            <p className="text-xs text-slate-400">
              Preview and import records from JSON backup or existing browser localStorage without duplicates
            </p>
          </div>
        </div>

        {importStatus && (
          <div className="p-3 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
            {importStatus}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs transition"
            >
              <Upload className="w-4 h-4 text-blue-500" />
              <span>Upload JSON Backup for Preview</span>
            </button>
          </div>

          <button
            onClick={handlePreviewLocalStorage}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs transition"
          >
            <HardDrive className="w-4 h-4 text-emerald-500" />
            <span>Read Existing LocalStorage for Preview</span>
          </button>
        </div>

        {/* Import Preview Modal / Card */}
        {previewData && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-900 dark:text-white">
                Import Preview ({previewSource === 'json' ? 'JSON File' : 'LocalStorage'})
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">
                Count: {previewData.length} records | Total: {currencySymbol}{previewTotalAmount.toLocaleString()}
              </span>
            </div>

            <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 p-2 text-xs space-y-1">
              {previewData.slice(0, 10).map((item, idx) => (
                <div key={idx} className="flex justify-between py-1 px-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{item.title}</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{currencySymbol}{item.amount}</span>
                </div>
              ))}
              {previewData.length > 10 && (
                <div className="text-center text-[10px] text-slate-400 py-1">
                  ...and {previewData.length - 10} more records
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => {
                  setPreviewData(null);
                  setPreviewSource(null);
                  setImportStatus(null);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmImport}
                disabled={importing}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                {importing ? 'Importing...' : 'Confirm & Import into Supabase'}
              </button>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
          <button
            onClick={handleDownloadBackup}
            disabled={expenses.length === 0}
            className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON Backup Snapshot</span>
          </button>
        </div>
      </div>
    </div>
  );
};
